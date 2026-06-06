const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const themes = {
  rose: {
    name: '柔粉陪伴',
    tone: '温柔、治愈、亲近',
    motif: 'flower',
    mark: '✿',
    note: '今天也可以慢慢盛开',
    values: {
      '--bg': '#fff9f8',
      '--surface': '#ffffff',
      '--surface-soft': '#fff0f2',
      '--surface-tint': '#fff6f4',
      '--accent': '#f5b6c4',
      '--accent-soft': '#fff7dc',
      '--text': '#30292b',
      '--muted': '#8b7679',
      '--primary': '#df6f81',
      '--primary-strong': '#c84d62',
      '--line': '#f1dde0',
      '--shadow': '0 22px 60px rgba(120, 72, 82, 0.13)',
      '--glow': 'rgba(223, 111, 129, 0.16)'
    }
  },
  sage: {
    name: '青植成长',
    tone: '清新、成长、稳定',
    motif: 'leaf',
    mark: '⌁',
    note: '小小生长也值得被看见',
    values: {
      '--bg': '#f7fbf7',
      '--surface': '#ffffff',
      '--surface-soft': '#eaf5ed',
      '--surface-tint': '#f2f8f0',
      '--accent': '#b7d8a9',
      '--accent-soft': '#fff4cc',
      '--text': '#25342d',
      '--muted': '#6f8176',
      '--primary': '#5d9f75',
      '--primary-strong': '#3f7f58',
      '--line': '#dbe9df',
      '--shadow': '0 22px 60px rgba(59, 95, 71, 0.12)',
      '--glow': 'rgba(93, 159, 117, 0.16)'
    }
  },
  linen: {
    name: '米白晨光',
    tone: '简洁、明亮、松弛',
    motif: 'sun',
    mark: '☼',
    note: '把今天过得轻一点',
    values: {
      '--bg': '#fdfaf4',
      '--surface': '#ffffff',
      '--surface-soft': '#f6efdf',
      '--surface-tint': '#fff8eb',
      '--accent': '#f2cf77',
      '--accent-soft': '#f4ead3',
      '--text': '#332f28',
      '--muted': '#837866',
      '--primary': '#c89a4a',
      '--primary-strong': '#a7772f',
      '--line': '#eadfca',
      '--shadow': '0 22px 60px rgba(123, 99, 62, 0.12)',
      '--glow': 'rgba(200, 154, 74, 0.16)'
    }
  },
  mist: {
    name: '雾蓝静心',
    tone: '克制、高级、安静',
    motif: 'mist',
    mark: '◐',
    note: '安静记录，也是一种照顾',
    values: {
      '--bg': '#f7fafc',
      '--surface': '#ffffff',
      '--surface-soft': '#eaf2f7',
      '--surface-tint': '#f2f7fa',
      '--accent': '#a8c7d7',
      '--accent-soft': '#edf0ff',
      '--text': '#25313a',
      '--muted': '#687b87',
      '--primary': '#5e95b4',
      '--primary-strong': '#3f7392',
      '--line': '#dce8ee',
      '--shadow': '0 22px 60px rgba(53, 82, 98, 0.12)',
      '--glow': 'rgba(94, 149, 180, 0.16)'
    }
  },
  plum: {
    name: '豆沙夜读',
    tone: '陪伴、沉静、温暖',
    motif: 'bookmark',
    mark: '✦',
    note: '给今天留一盏温柔的小灯',
    values: {
      '--bg': '#fbf7f8',
      '--surface': '#ffffff',
      '--surface-soft': '#f3e9ec',
      '--surface-tint': '#fff4f4',
      '--accent': '#d5a1ad',
      '--accent-soft': '#f7e8c7',
      '--text': '#332b31',
      '--muted': '#81727b',
      '--primary': '#9d6b7d',
      '--primary-strong': '#7c4f60',
      '--line': '#e8dbe0',
      '--shadow': '0 22px 60px rgba(87, 61, 72, 0.13)',
      '--glow': 'rgba(157, 107, 125, 0.16)'
    }
  }
};

const state = {
  date: new Date().toLocaleDateString('en-CA'),
  view: 'home',
  settings: { theme: localStorage.getItem('bloom_theme') || 'rose' },
  user: null,
  authMode: 'login'
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'content-type': 'application/json' },
    ...options
  });
  const data = await response.json();
  if (response.status === 401 && !path.startsWith('/api/auth/')) {
    showAuth();
  }
  if (!response.ok) throw new Error(data.error || '请求失败');
  return data;
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 1800);
}

function formatChineseDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(date);
}

function setGreeting() {
  const hour = new Date().getHours();
  $('#greeting').textContent = hour < 11 ? '早上好' : hour < 18 ? '下午好' : '晚上好';
}

function applyTheme(themeId) {
  const theme = themes[themeId] || themes.rose;
  document.documentElement.dataset.theme = themeId;
  Object.entries(theme.values).forEach(([key, value]) => {
    document.documentElement.style.setProperty(key, value);
  });
  $$('.theme-mark').forEach((el) => {
    el.textContent = theme.mark;
  });
  $$('.theme-note').forEach((el) => {
    el.textContent = theme.note;
  });
  $$('.theme-option').forEach((button) => {
    button.classList.toggle('active', button.dataset.theme === themeId);
  });
}

async function chooseTheme(themeId) {
  state.settings.theme = themeId;
  applyTheme(themeId);
  localStorage.setItem('bloom_theme', themeId);
  if (state.user) {
    await api('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ theme: themeId })
    });
    toast('主题已切换');
  }
}

function showAuth() {
  state.user = null;
  $('#authScreen').classList.remove('hidden');
  $('#appShell').classList.add('hidden');
}

function showApp(user) {
  state.user = user;
  $('#userName').textContent = user.name;
  $('#authScreen').classList.add('hidden');
  $('#appShell').classList.remove('hidden');
}

function setAuthMode(mode) {
  state.authMode = mode;
  const isRegister = mode === 'register';
  $('#nameField').classList.toggle('hidden', !isRegister);
  $('#authSubmit').textContent = isRegister ? '注册并进入' : '登录';
  $('#loginTab').classList.toggle('active', !isRegister);
  $('#registerTab').classList.toggle('active', isRegister);
  $('#authPassword').setAttribute('autocomplete', isRegister ? 'new-password' : 'current-password');
}

function navigate(view) {
  state.view = view;
  $$('.view').forEach((el) => el.classList.toggle('active', el.id === view));
  $$('.nav-item').forEach((el) => el.classList.toggle('active', el.dataset.view === view));
  loadView(view);
}

async function loadSummary() {
  const summary = await api(`/api/summary?date=${state.date}`);
  $('#todoSummary').textContent = summary.todoTotal
    ? `${summary.todoDone}/${summary.todoTotal}`
    : '待添加';
  $('#weightSummary').textContent = summary.weight ? `${summary.weight} kg` : '待记录';
  $('#diarySummary').textContent = summary.diaryPreview || '写下今天';
  $('#photoSummary').textContent = summary.hasPhoto ? '已记录' : '未上传';
}

async function loadTodos() {
  const todos = await api(`/api/todos?date=${state.date}`);
  $('#todoCount').textContent = `${todos.length} 项`;
  if (!todos.length) {
    $('#todoList').innerHTML = '<div class="empty">今天还没有任务，添加一个吧</div>';
    return;
  }
  $('#todoList').innerHTML = todos
    .map(
      (todo) => `
        <div class="todo-item ${todo.completed ? 'done' : ''}" data-id="${todo.id}">
          <input class="todo-check" type="checkbox" ${todo.completed ? 'checked' : ''} aria-label="完成任务" />
          <span class="todo-text">${escapeHtml(todo.text)}</span>
          <button class="todo-delete" type="button" aria-label="删除任务">删除</button>
        </div>
      `
    )
    .join('');
}

async function loadWeight() {
  const record = await api(`/api/weight/${state.date}`);
  $('#weightInput').value = record ? record.weight : '';
  $('#weightNote').value = record ? record.note : '';
}

async function loadDiary() {
  const entry = await api(`/api/diary/${state.date}`);
  $('#diaryInput').value = entry ? entry.content : '';
  updateDiaryCount();
}

async function loadPhoto() {
  const photo = await api(`/api/photo/${state.date}`);
  renderPhoto(photo);
}

function renderPhoto(photo) {
  $('#photoStatus').textContent = photo ? '已上传' : '未上传';
  $('#photoPreview').innerHTML = photo
    ? `<img src="${photo.dataUrl}" alt="今日照片" />`
    : '<span>选择一张照片记录今天</span>';
}

function updateDiaryCount() {
  $('#diaryCount').textContent = `${$('#diaryInput').value.length} 字`;
}

async function loadView(view) {
  $('#dateTitle').textContent = formatChineseDate(state.date);
  if (view === 'home') await loadSummary();
  if (view === 'todos') await loadTodos();
  if (view === 'weight') await loadWeight();
  if (view === 'diary') await loadDiary();
  if (view === 'photo') await loadPhoto();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function bindEvents() {
  $('#loginTab').addEventListener('click', () => setAuthMode('login'));
  $('#registerTab').addEventListener('click', () => setAuthMode('register'));
  $('#authForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const payload = {
      name: $('#authName').value,
      email: $('#authEmail').value,
      password: $('#authPassword').value,
      theme: state.settings.theme
    };
    const result = await api(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    $('#authForm').reset();
    showApp(result.user);
    state.settings = { theme: result.user.theme || state.settings.theme || 'rose' };
    localStorage.setItem('bloom_theme', state.settings.theme);
    applyTheme(state.settings.theme);
    await loadView(state.view);
    toast(state.authMode === 'register' ? '注册成功' : '欢迎回来');
  });

  $('#logoutButton').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    showAuth();
    toast('已退出登录');
  });

  $$('.nav-item').forEach((button) => {
    button.addEventListener('click', () => navigate(button.dataset.view));
  });
  $$('.summary-card').forEach((button) => {
    button.addEventListener('click', () => navigate(button.dataset.jump));
  });

  $('#datePicker').addEventListener('change', async (event) => {
    state.date = event.target.value || state.date;
    await loadView(state.view);
  });

  $('#todoForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('#todoInput');
    const text = input.value.trim();
    if (!text) return;
    await api('/api/todos', {
      method: 'POST',
      body: JSON.stringify({ date: state.date, text })
    });
    input.value = '';
    await loadTodos();
    toast('任务已添加');
  });

  $('#todoList').addEventListener('click', async (event) => {
    const item = event.target.closest('.todo-item');
    if (!item) return;
    if (event.target.matches('.todo-check')) {
      await api(`/api/todos/${item.dataset.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: event.target.checked })
      });
      await loadTodos();
    }
    if (event.target.matches('.todo-delete')) {
      await api(`/api/todos/${item.dataset.id}`, { method: 'DELETE' });
      await loadTodos();
      toast('任务已删除');
    }
  });

  $('#weightForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    await api(`/api/weight/${state.date}`, {
      method: 'PUT',
      body: JSON.stringify({
        weight: $('#weightInput').value,
        note: $('#weightNote').value
      })
    });
    toast('体重已保存');
  });

  $('#diaryInput').addEventListener('input', updateDiaryCount);
  $('#diaryForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    await api(`/api/diary/${state.date}`, {
      method: 'PUT',
      body: JSON.stringify({ content: $('#diaryInput').value })
    });
    toast('日记已保存');
  });

  $('#photoInput').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const photo = await api(`/api/photo/${state.date}`, {
      method: 'PUT',
      body: JSON.stringify({ dataUrl, name: file.name })
    });
    renderPhoto(photo);
    event.target.value = '';
    toast('照片已保存');
  });

  $('#deletePhoto').addEventListener('click', async () => {
    await api(`/api/photo/${state.date}`, { method: 'DELETE' });
    renderPhoto(null);
    toast('照片已删除');
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderThemeOptions() {
  const markup = Object.entries(themes)
    .map(([id, theme]) => {
      const swatch = theme.values['--primary'];
      const soft = theme.values['--surface-soft'];
      return `
        <button class="theme-option" data-theme="${id}" type="button">
          <span class="swatch-pair">
            <span class="swatch" style="background:${swatch}"></span>
            <span class="swatch" style="background:${soft}"></span>
          </span>
          <span>
            <strong>${theme.name}</strong>
            <small>${theme.tone}</small>
          </span>
        </button>
      `;
    })
    .join('');
  $('#themeGrid').innerHTML = markup;
  $('#authThemeGrid').innerHTML = markup;

  $$('.theme-option').forEach((button) => {
    button.addEventListener('click', () => chooseTheme(button.dataset.theme).catch((error) => toast(error.message)));
  });
}

async function init() {
  bindEvents();
  renderThemeOptions();
  setGreeting();
  $('#datePicker').value = state.date;
  setAuthMode('login');
  applyTheme(state.settings.theme);
  const session = await api('/api/auth/me');
  if (!session.user) {
    showAuth();
    return;
  }
  showApp(session.user);
  state.settings = await api('/api/settings');
  localStorage.setItem('bloom_theme', state.settings.theme);
  applyTheme(state.settings.theme);
  await loadSummary();
}

init().catch((error) => {
  console.error(error);
  toast(error.message || '加载失败');
});
