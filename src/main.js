const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, screen } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

let petWindow;
let tray;
let bridgeServer;
let fileActivityTimer;
let lastActivityAt = 0;
let lastStatusFileMtime = 0;
let autoState = 'idle';

const appRoot = app.getAppPath();
const statusPath = path.join(appRoot, 'codex-status.json');
const bridgePort = 38761;
const windowSize = { width: 238, height: 182 };
let statusSnapshot = {
  state: 'idle',
  label: '待命',
  detail: '等待 Codex 接到任务',
  progress: 0,
  updatedAt: new Date().toISOString(),
  source: 'file',
};

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

function createTrayIcon() {
  const image = nativeImage.createFromDataURL(
    'data:image/svg+xml;utf8,' +
      encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
          <rect width="32" height="32" rx="4" fill="#0b0908"/>
          <rect x="7" y="9" width="18" height="12" fill="#df744d"/>
          <rect x="4" y="13" width="3" height="5" fill="#df744d"/>
          <rect x="25" y="13" width="3" height="5" fill="#df744d"/>
          <rect x="11" y="13" width="2" height="4" fill="#050505"/>
          <rect x="20" y="13" width="2" height="4" fill="#050505"/>
          <rect x="10" y="21" width="2" height="4" fill="#df744d"/>
          <rect x="20" y="21" width="2" height="4" fill="#df744d"/>
        </svg>
      `),
  );
  image.setTemplateImage(false);
  return image;
}

function statusLabelFor(state) {
  return {
    idle: '待命',
    thinking: '思考中',
    running: '执行中',
    checking: '验证中',
    done: '完成',
    error: '需要处理',
  }[state];
}

function normalizeStatus(input = {}) {
  const state = ['idle', 'thinking', 'running', 'checking', 'done', 'error'].includes(input.state)
    ? input.state
    : 'idle';
  const progress = Number.isFinite(Number(input.progress))
    ? Math.min(Math.max(Number(input.progress), 0), 100)
    : state === 'done'
      ? 100
      : 0;

  return {
    state,
    label: String(input.label || statusLabelFor(state)),
    detail: String(input.detail || ''),
    progress,
    updatedAt: input.updatedAt || new Date().toISOString(),
    source: input.source || 'file',
  };
}

function sendStatus() {
  petWindow?.webContents.send('pet:status', statusSnapshot);
}

function writeStatus(nextStatus) {
  statusSnapshot = normalizeStatus(nextStatus);
  fs.writeFileSync(statusPath, `${JSON.stringify(statusSnapshot, null, 2)}\n`, 'utf8');
  sendStatus();
}

function readStatus() {
  try {
    if (!fs.existsSync(statusPath)) {
      writeStatus(statusSnapshot);
      return;
    }

    const stat = fs.statSync(statusPath);
    lastStatusFileMtime = stat.mtimeMs;
    statusSnapshot = normalizeStatus(JSON.parse(fs.readFileSync(statusPath, 'utf8')));
    sendStatus();
  } catch (error) {
    statusSnapshot = normalizeStatus({
      state: 'error',
      label: '状态读取失败',
      detail: error.message,
      progress: 0,
      source: 'file',
    });
    sendStatus();
  }
}

function watchStatusFile() {
  readStatus();
  fs.watchFile(statusPath, { interval: 800 }, readStatus);
}

function isIgnoredPath(filePath) {
  const normalized = filePath.replaceAll('\\', '/');
  return (
    normalized.includes('/node_modules/') ||
    normalized.includes('/assets/') ||
    normalized.endsWith('/codex-status.json') ||
    normalized.endsWith('/package-lock.json')
  );
}

function newestWorkspaceChange(dir, depth = 0) {
  if (depth > 3) return 0;
  let newest = 0;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (isIgnoredPath(fullPath)) continue;

    try {
      const stat = fs.statSync(fullPath);
      newest = Math.max(newest, stat.mtimeMs);
      if (entry.isDirectory()) {
        newest = Math.max(newest, newestWorkspaceChange(fullPath, depth + 1));
      }
    } catch {
      // Ignore files that disappear while scanning.
    }
  }

  return newest;
}

function startActivityMonitor() {
  lastActivityAt = newestWorkspaceChange(appRoot);
  fileActivityTimer = setInterval(() => {
    const newest = newestWorkspaceChange(appRoot);
    const now = Date.now();

    if (newest > lastActivityAt + 500 && newest > lastStatusFileMtime + 500) {
      lastActivityAt = newest;
      autoState = 'running';
      statusSnapshot = normalizeStatus({
        state: 'running',
        label: '执行中',
        detail: '检测到项目文件正在变化',
        progress: 55,
        updatedAt: new Date().toISOString(),
        source: 'auto',
      });
      sendStatus();
      return;
    }

    if (autoState === 'running' && now - lastActivityAt > 12_000) {
      autoState = 'checking';
      statusSnapshot = normalizeStatus({
        state: 'checking',
        label: '验证中',
        detail: '文件变化已停止，等待最终结果',
        progress: 82,
        updatedAt: new Date().toISOString(),
        source: 'auto',
      });
      sendStatus();
      return;
    }

    if (['running', 'checking'].includes(autoState) && now - lastActivityAt > 26_000) {
      autoState = 'idle';
      readStatus();
    }
  }, 2500);
}

function startBridgeServer() {
  bridgeServer = http.createServer((request, response) => {
    if (request.method !== 'POST' || request.url !== '/status') {
      response.writeHead(404).end();
      return;
    }

    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
    });
    request.on('end', () => {
      try {
        const payload = normalizeStatus({ ...JSON.parse(body || '{}'), source: 'bridge' });
        writeStatus(payload);
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify(payload));
      } catch (error) {
        response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ error: error.message }));
      }
    });
  });

  bridgeServer.listen(bridgePort, '127.0.0.1');
}

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  const { width, height } = windowSize;

  petWindow = new BrowserWindow({
    width,
    height,
    x: workArea.x + workArea.width - width - 30,
    y: workArea.y + workArea.height - height - 30,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  petWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  petWindow.setAlwaysOnTop(true, 'screen-saver');
  petWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: 'Claude Code 桌宠', enabled: false },
    { type: 'separator' },
    {
      label: '打招呼',
      click: () => petWindow?.webContents.send('pet:say', '我在盯着 Codex 状态。'),
    },
    {
      label: '标记为执行中',
      click: () =>
        writeStatus({
          state: 'running',
          label: '执行中',
          detail: 'Codex 正在工作',
          progress: 45,
        }),
    },
    {
      label: '标记为完成',
      click: () =>
        writeStatus({
          state: 'done',
          label: '完成',
          detail: '任务已完成',
          progress: 100,
        }),
    },
    {
      label: '回到待命',
      click: () =>
        writeStatus({
          state: 'idle',
          label: '待命',
          detail: '等待 Codex 接到任务',
          progress: 0,
        }),
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ]);
}

app.whenReady().then(() => {
  createWindow();
  watchStatusFile();
  startActivityMonitor();
  startBridgeServer();

  tray = new Tray(createTrayIcon());
  tray.setToolTip('Claude Code 桌宠');
  tray.setContextMenu(buildMenu());
  tray.on('click', () => {
    if (!petWindow) return;
    petWindow.isVisible() ? petWindow.hide() : petWindow.show();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  fs.unwatchFile(statusPath);
  clearInterval(fileActivityTimer);
  bridgeServer?.close();
});

app.on('second-instance', () => {
  if (!petWindow) return;
  petWindow.show();
  petWindow.focus();
  petWindow.webContents.send('pet:say', '我已经在这里了，继续写吧。');
});

app.on('window-all-closed', (event) => {
  event.preventDefault();
});

ipcMain.handle('window:close', () => {
  app.quit();
});

ipcMain.handle('window:toggle-top', () => {
  if (!petWindow) return false;
  const next = !petWindow.isAlwaysOnTop();
  petWindow.setAlwaysOnTop(next, 'screen-saver');
  return next;
});

ipcMain.handle('status:get', () => statusSnapshot);

ipcMain.handle('status:set', (_event, nextStatus) => {
  writeStatus(nextStatus);
  return statusSnapshot;
});
