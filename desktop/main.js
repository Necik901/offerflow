'use strict';

/* OfferFlow 桌面壳
   - 内置本地静态服务器（固定端口，保证 localStorage 来源稳定）
   - 无边框干扰的原生窗口 + 窗口尺寸记忆
   - 外部链接交给系统浏览器
*/

const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const WEB_DIR = path.join(ROOT, 'app');
const BASE_PORT = 47831;
const PORT_TRIES = 10;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

let win = null;
let server = null;
let port = 0;

/* ---------------- 静态文件服务 ---------------- */

function serve(req, res) {
  let rel;
  try {
    rel = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch (_) {
    rel = '/';
  }
  if (!rel || rel === '/') rel = '/index.html';

  const file = path.normalize(path.join(WEB_DIR, rel));
  if (!file.startsWith(WEB_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('forbidden');
    return;
  }

  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(buf);
  });
}

function listen(p) {
  return new Promise((resolve, reject) => {
    const s = http.createServer(serve);
    s.once('error', reject);
    s.listen(p, '127.0.0.1', () => resolve(s));
  });
}

async function startServer() {
  for (let i = 0; i < PORT_TRIES; i += 1) {
    const p = BASE_PORT + i;
    try {
      server = await listen(p);
      port = p;
      return;
    } catch (e) {
      if (e.code !== 'EADDRINUSE') throw e;
    }
  }
  throw new Error('本地端口被占用，无法启动（已尝试 ' + PORT_TRIES + ' 个端口）');
}

/* ---------------- 窗口状态 ---------------- */

function statePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(statePath(), 'utf8')) || {};
  } catch (_) {
    return {};
  }
}

function saveState() {
  if (!win || win.isDestroyed()) return;
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(
      statePath(),
      JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, maximized: win.isMaximized() })
    );
  } catch (_) {
    /* 忽略写入失败 */
  }
}

/* ---------------- 菜单 ---------------- */

function showAbout() {
  dialog.showMessageBox(win, {
    type: 'info',
    title: '关于 OfferFlow',
    message: 'OfferFlow · 校招投递管理',
    detail:
      '版本 ' + app.getVersion() + '\n\n' +
      '本地记录校招投递与招聘流程，支持 DeepSeek 辅助分析。\n' +
      '所有数据保存在这台电脑上：' + app.getPath('userData') + '\n' +
      '（数据不会上传，卸载前请先在「设置」中导出 JSON 备份）',
    buttons: ['好'],
    noLink: true,
  });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [];

  // macOS 的第一个子菜单必须是应用菜单，否则「关于/隐藏/退出」没地方放
  if (isMac) {
    template.push({
      label: app.name,
      submenu: [
        { label: '关于 OfferFlow', click: showAbout },
        { type: 'separator' },
        { role: 'hide', label: '隐藏 OfferFlow' },
        { role: 'hideOthers', label: '隐藏其他' },
        { role: 'unhide', label: '显示全部' },
        { type: 'separator' },
        { role: 'quit', label: '退出 OfferFlow' },
      ],
    });
  }

  template.push({
    label: '文件',
    submenu: [
      {
        label: '打开数据目录',
        click() {
          shell.openPath(app.getPath('userData'));
        },
      },
      { type: 'separator' },
      isMac ? { role: 'close', label: '关闭窗口' } : { role: 'quit', label: '退出' },
    ],
  });

  // 编辑菜单在 macOS 上是必需的：没有它 Cmd+C / Cmd+V 在输入框里完全没反应
  template.push({
    label: '编辑',
    submenu: [
      { role: 'undo', label: '撤销' },
      { role: 'redo', label: '重做' },
      { type: 'separator' },
      { role: 'cut', label: '剪切' },
      { role: 'copy', label: '复制' },
      { role: 'paste', label: '粘贴' },
      { role: 'selectAll', label: '全选' },
    ],
  });

  template.push({
    label: '视图',
    submenu: [
      { role: 'reload', label: '重新加载' },
      { role: 'forceReload', label: '强制重新加载' },
      { type: 'separator' },
      { role: 'resetZoom', label: '实际大小' },
      { role: 'zoomIn', label: '放大' },
      { role: 'zoomOut', label: '缩小' },
      { type: 'separator' },
      { role: 'togglefullscreen', label: '全屏' },
      { role: 'toggleDevTools', label: '开发者工具' },
    ],
  });

  // macOS 的「关于」已经在应用菜单里，这里不再重复
  if (!isMac) {
    template.push({
      label: '帮助',
      submenu: [{ label: '关于 OfferFlow', click: showAbout }],
    });
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------------- 主窗口 ---------------- */

function createWindow() {
  const st = loadState();

  win = new BrowserWindow({
    width: st.width || 1440,
    height: st.height || 940,
    x: st.x,
    y: st.y,
    minWidth: 1024,
    minHeight: 660,
    show: false,
    backgroundColor: '#f7f8fa',
    title: 'OfferFlow · 校招投递管理',
    icon: path.join(ROOT, 'build', process.platform === 'darwin' ? 'icon.icns' : 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  win.loadURL('http://127.0.0.1:' + port + '/index.html');

  win.once('ready-to-show', () => {
    if (st.maximized) win.maximize();
    win.show();
  });

  // 外部链接走系统浏览器，不在应用内开新窗
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('http://127.0.0.1:' + port)) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  // F12 / Ctrl+Shift+I（macOS 用 Cmd+Opt+I）打开调试
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    const isDevTools =
      input.key === 'F12' ||
      (input.control && input.shift && key === 'i') ||
      (input.meta && input.alt && key === 'i');
    if (isDevTools) {
      win.webContents.toggleDevTools();
      e.preventDefault();
    }
  });

  win.on('close', saveState);
  win.on('closed', () => {
    win = null;
  });
}

/* ---------------- 生命周期 ---------------- */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.offerflow.desktop');
    try {
      await startServer();
    } catch (e) {
      dialog.showErrorBox('OfferFlow 启动失败', String(e && e.message ? e.message : e));
      app.quit();
      return;
    }
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  // macOS 关窗不退出应用（点 Dock 图标重新开窗），符合平台习惯
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('will-quit', () => {
    if (server) {
      server.close();
      server = null;
    }
  });
}
