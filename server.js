const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const defaultDb = {
  users: [],
  sessions: {},
  todos: [],
  weights: {},
  diaries: {},
  photos: {},
  settings: { theme: 'rose' }
};

async function ensureDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify(defaultDb, null, 2));
  }
}

async function readDb() {
  await ensureDb();
  const raw = await fs.readFile(DB_FILE, 'utf8');
  return { ...defaultDb, ...JSON.parse(raw) };
}

async function writeDb(db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2));
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function parseCookies(req) {
  return Object.fromEntries(
    String(req.headers.cookie || '')
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf('=');
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      })
  );
}

function setSessionCookie(res, sessionId) {
  res.setHeader('set-cookie', `bloom_session=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`);
}

function clearSessionCookie(res) {
  res.setHeader('set-cookie', 'bloom_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = hashPassword(password, salt).split(':')[1];
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, theme: user.theme || 'rose' };
}

function normalizeTheme(value) {
  const theme = String(value || '').trim();
  return ['rose', 'sage', 'linen', 'mist', 'plum'].includes(theme) ? theme : 'rose';
}

function getUserFromSession(db, req) {
  const sessionId = parseCookies(req).bloom_session;
  const session = sessionId ? db.sessions[sessionId] : null;
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    delete db.sessions[sessionId];
    return null;
  }
  return db.users.find((user) => user.id === session.userId) || null;
}

function requireUser(db, req, res) {
  const user = getUserFromSession(db, req);
  if (!user) {
    sendError(res, 401, '请先登录');
    return null;
  }
  return user;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error('请求体必须是 JSON');
    error.status = 400;
    throw error;
  }
}

function todayISO() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' });
}

function normalizeDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : todayISO();
}

function scopedDateKey(userId, date) {
  return `${userId}:${date}`;
}

function summaryFor(db, user, date) {
  const todos = db.todos.filter((todo) => todo.userId === user.id && todo.date === date);
  const done = todos.filter((todo) => todo.completed).length;
  const key = scopedDateKey(user.id, date);
  const diary = db.diaries[key] || null;
  const weight = db.weights[key] || null;
  const photo = db.photos[key] || null;

  return {
    date,
    todoDone: done,
    todoTotal: todos.length,
    weight: weight ? weight.weight : null,
    diaryPreview: diary ? diary.content.slice(0, 42) : '',
    hasPhoto: Boolean(photo && photo.dataUrl)
  };
}

async function handleApi(req, res, url) {
  const db = await readDb();
  const method = req.method || 'GET';
  const parts = url.pathname.split('/').filter(Boolean);

  if (method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, app: 'Bloom daily' });
  }

  if (method === 'GET' && url.pathname === '/api/auth/me') {
    const user = getUserFromSession(db, req);
    await writeDb(db);
    return sendJson(res, 200, { user: user ? publicUser(user) : null });
  }

  if (method === 'POST' && url.pathname === '/api/auth/register') {
    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const theme = normalizeTheme(body.theme);
    if (!name || !email || password.length < 6) return sendError(res, 400, '请填写姓名、邮箱和至少 6 位密码');
    if (db.users.some((user) => user.email === email)) return sendError(res, 409, '这个邮箱已注册');

    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: hashPassword(password),
      theme,
      createdAt: new Date().toISOString()
    };
    const sessionId = crypto.randomUUID();
    db.users.push(user);
    db.sessions[sessionId] = {
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    };
    await writeDb(db);
    setSessionCookie(res, sessionId);
    return sendJson(res, 201, { user: publicUser(user) });
  }

  if (method === 'POST' && url.pathname === '/api/auth/login') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const theme = body.theme ? normalizeTheme(body.theme) : null;
    const user = db.users.find((item) => item.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) return sendError(res, 401, '邮箱或密码不正确');
    if (theme) user.theme = theme;

    const sessionId = crypto.randomUUID();
    db.sessions[sessionId] = {
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    };
    await writeDb(db);
    setSessionCookie(res, sessionId);
    return sendJson(res, 200, { user: publicUser(user) });
  }

  if (method === 'POST' && url.pathname === '/api/auth/logout') {
    const sessionId = parseCookies(req).bloom_session;
    if (sessionId) delete db.sessions[sessionId];
    await writeDb(db);
    clearSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }

  const user = requireUser(db, req, res);
  if (!user) return;

  if (method === 'GET' && url.pathname === '/api/summary') {
    const date = normalizeDate(url.searchParams.get('date'));
    return sendJson(res, 200, summaryFor(db, user, date));
  }

  if (method === 'GET' && url.pathname === '/api/settings') {
    return sendJson(res, 200, { theme: user.theme || 'rose' });
  }

  if (method === 'PUT' && url.pathname === '/api/settings') {
    const body = await readBody(req);
    user.theme = normalizeTheme(body.theme || user.theme);
    await writeDb(db);
    return sendJson(res, 200, { theme: user.theme });
  }

  if (parts[1] === 'todos') {
    if (method === 'GET' && parts.length === 2) {
      const date = normalizeDate(url.searchParams.get('date'));
      return sendJson(res, 200, db.todos.filter((todo) => todo.userId === user.id && todo.date === date));
    }

    if (method === 'POST' && parts.length === 2) {
      const body = await readBody(req);
      const text = String(body.text || '').trim();
      if (!text) return sendError(res, 400, '任务内容不能为空');
      const item = {
        id: crypto.randomUUID(),
        userId: user.id,
        date: normalizeDate(body.date),
        text,
        completed: false,
        createdAt: new Date().toISOString()
      };
      db.todos.unshift(item);
      await writeDb(db);
      return sendJson(res, 201, item);
    }

    if (method === 'PATCH' && parts.length === 3) {
      const todo = db.todos.find((item) => item.id === parts[2] && item.userId === user.id);
      if (!todo) return sendError(res, 404, '任务不存在');
      const body = await readBody(req);
      if ('completed' in body) todo.completed = Boolean(body.completed);
      if ('text' in body) todo.text = String(body.text || '').trim() || todo.text;
      await writeDb(db);
      return sendJson(res, 200, todo);
    }

    if (method === 'DELETE' && parts.length === 3) {
      const before = db.todos.length;
      db.todos = db.todos.filter((item) => item.id !== parts[2] || item.userId !== user.id);
      if (db.todos.length === before) return sendError(res, 404, '任务不存在');
      await writeDb(db);
      return sendJson(res, 200, { ok: true });
    }
  }

  if (parts[1] === 'weight' && parts.length === 3) {
    const date = normalizeDate(parts[2]);
    const key = scopedDateKey(user.id, date);
    if (method === 'GET') return sendJson(res, 200, db.weights[key] || null);
    if (method === 'PUT') {
      const body = await readBody(req);
      const weight = Number(body.weight);
      if (!Number.isFinite(weight) || weight <= 0) return sendError(res, 400, '请输入有效体重');
      db.weights[key] = {
        date,
        userId: user.id,
        weight,
        note: String(body.note || '').trim(),
        updatedAt: new Date().toISOString()
      };
      await writeDb(db);
      return sendJson(res, 200, db.weights[key]);
    }
  }

  if (parts[1] === 'diary' && parts.length === 3) {
    const date = normalizeDate(parts[2]);
    const key = scopedDateKey(user.id, date);
    if (method === 'GET') return sendJson(res, 200, db.diaries[key] || null);
    if (method === 'PUT') {
      const body = await readBody(req);
      db.diaries[key] = {
        date,
        userId: user.id,
        content: String(body.content || '').trim(),
        updatedAt: new Date().toISOString()
      };
      await writeDb(db);
      return sendJson(res, 200, db.diaries[key]);
    }
  }

  if (parts[1] === 'photo' && parts.length === 3) {
    const date = normalizeDate(parts[2]);
    const key = scopedDateKey(user.id, date);
    if (method === 'GET') return sendJson(res, 200, db.photos[key] || null);
    if (method === 'PUT') {
      const body = await readBody(req);
      const dataUrl = String(body.dataUrl || '');
      if (!dataUrl.startsWith('data:image/')) return sendError(res, 400, '请上传图片');
      db.photos[key] = {
        date,
        userId: user.id,
        dataUrl,
        name: String(body.name || 'photo'),
        updatedAt: new Date().toISOString()
      };
      await writeDb(db);
      return sendJson(res, 200, db.photos[key]);
    }
    if (method === 'DELETE') {
      delete db.photos[key];
      await writeDb(db);
      return sendJson(res, 200, { ok: true });
    }
  }

  return sendError(res, 404, '接口不存在');
}

async function serveStatic(req, res, url) {
  const requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const filePath = path.normalize(path.join(PUBLIC_DIR, requested));
  if (!filePath.startsWith(PUBLIC_DIR)) return sendError(res, 403, '禁止访问');

  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  } catch {
    const data = await fs.readFile(path.join(PUBLIC_DIR, 'index.html'));
    res.writeHead(200, { 'content-type': MIME['.html'] });
    res.end(data);
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      await serveStatic(req, res, url);
    }
  } catch (error) {
    sendError(res, error.status || 500, error.message || '服务器错误');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Bloom daily is running at http://${HOST}:${PORT}`);
});
