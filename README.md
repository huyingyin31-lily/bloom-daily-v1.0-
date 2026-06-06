# Bloom daily

Bloom daily 是一个治愈、成长、陪伴风格的每日记录 Web 应用，包含登录注册、Todo、体重、日记、照片和 5 套可切换 UI 主题。

## 功能

- 登录 / 注册
- 账号数据隔离
- 今日 Todo
- 今日体重
- 今日日记
- 今日照片
- 5 套 UI 风格自由切换
- 本地 JSON 数据持久化

## 本地运行

```bash
npm start
```

打开：

```text
http://127.0.0.1:3000
```

## 部署说明

这个项目包含 Node.js 后端，所以不能只用 GitHub Pages 部署。可以把代码上传到 GitHub，然后部署到支持 Node.js 的平台，比如 Render、Railway、Vercel 或 Fly.io。

启动命令：

```bash
npm start
```

默认端口：

```text
3000
```

也可以通过环境变量指定：

```bash
PORT=3000 npm start
```

## 不要上传的数据

`data/db.json` 是本地用户数据文件，已经被 `.gitignore` 忽略。部署时后端会自动创建新的数据文件。
