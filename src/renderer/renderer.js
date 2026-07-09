const body = document.querySelector('#body');
const bubble = document.querySelector('#bubble');
const petSprite = document.querySelector('#petSprite');
const statusDot = document.querySelector('#statusDot');
const statusLabel = document.querySelector('#statusLabel');
const statusDetail = document.querySelector('#statusDetail');
const statusBar = document.querySelector('#statusBar');
const statusTime = document.querySelector('#statusTime');
const statusState = document.querySelector('#statusState');
const talkButton = document.querySelector('#talk');
const modeButton = document.querySelector('#mode');
const topButton = document.querySelector('#top');
const closeButton = document.querySelector('#close');

const sleepAfterMs = 90_000;
const spriteByState = {
  idle: '../../assets/pet-idle.png',
  thinking: '../../assets/pet-wave.png',
  running: '../../assets/pet-laptop.png',
  checking: '../../assets/pet-laptop.png',
  done: '../../assets/pet-idle.png',
  error: '../../assets/pet-idle.png',
  sleep: '../../assets/pet-sleep.png',
};

const stateText = {
  idle: '待命',
  thinking: '思考中',
  running: '执行中',
  checking: '验证中',
  done: '完成',
  error: '需要处理',
};

const lines = [
  '我在盯着 Codex 状态。',
  '小步推进，也是真进度。',
  'Codex 忙起来时，我会亮起来。',
  '先跑检查，再相信直觉。',
  '先看上下文，再动手改。',
  '如果没人理我，我会自己睡一会儿。',
];

const demoStatuses = [
  { state: 'thinking', label: '思考中', detail: '正在阅读上下文并规划下一步', progress: 18 },
  { state: 'running', label: '执行中', detail: '正在修改文件或运行命令', progress: 54 },
  { state: 'checking', label: '验证中', detail: '正在检查结果', progress: 82 },
  { state: 'done', label: '完成', detail: '任务已完成', progress: 100 },
  { state: 'idle', label: '待命', detail: '等待 Codex 接到任务', progress: 0 },
];

let demoIndex = 0;
let bubbleTimer;
let sleepTimer;
let lastStatus = null;
let isSleeping = false;

function say(text) {
  bubble.textContent = text;
  bubble.classList.add('show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.remove('show'), 3000);
}

function randomLine() {
  return lines[Math.floor(Math.random() * lines.length)];
}

function isBusyState(state) {
  return ['thinking', 'running', 'checking'].includes(state);
}

function canSleep(status) {
  return !status || ['idle', 'done'].includes(status.state);
}

function formatRelativeTime(value) {
  const timestamp = value ? new Date(value).getTime() : Date.now();
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 8) return '刚刚';
  if (seconds < 60) return `${seconds} 秒前`;
  return `${Math.round(seconds / 60)} 分钟前`;
}

function updateSprite(state) {
  const sleeping = isSleeping && canSleep(lastStatus);
  petSprite.src = sleeping ? spriteByState.sleep : spriteByState[state] || spriteByState.idle;
  body.classList.toggle('sleeping', sleeping);
}

function enterSleep() {
  if (!canSleep(lastStatus)) return;
  isSleeping = true;
  updateSprite(lastStatus?.state || 'idle');
}

function resetSleepTimer() {
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(enterSleep, sleepAfterMs);
}

function wakePet({ talk = false } = {}) {
  const wasSleeping = isSleeping;
  isSleeping = false;
  resetSleepTimer();
  updateSprite(lastStatus?.state || 'idle');

  if (talk && wasSleeping) {
    say('我醒啦。');
  }
}

function applyStatus(status, { fromUser = false } = {}) {
  lastStatus = status;
  const state = stateText[status.state] ? status.state : 'idle';
  const label = status.label || stateText[state];

  if (fromUser || isBusyState(state)) {
    isSleeping = false;
    resetSleepTimer();
  }

  body.className = `body ${state}${isSleeping && canSleep(status) ? ' sleeping' : ''}`;
  statusDot.className = `status-dot ${state}`;
  statusLabel.textContent = label;
  statusDetail.textContent = status.detail || '暂无细节';
  statusBar.style.width = `${status.progress || 0}%`;
  statusTime.textContent = formatRelativeTime(status.updatedAt);
  statusState.textContent = stateText[state];
  updateSprite(state);

  if (['thinking', 'running', 'checking', 'done', 'error'].includes(state)) {
    say(`${label}：${status.detail || '状态已更新'}`);
  }
}

async function cycleDemoStatus() {
  wakePet();
  const nextStatus = demoStatuses[demoIndex];
  demoIndex = (demoIndex + 1) % demoStatuses.length;
  await window.petApi.setStatus({
    ...nextStatus,
    updatedAt: new Date().toISOString(),
  });
}

document.addEventListener('pointerdown', () => wakePet({ talk: true }));
document.addEventListener('mousemove', () => wakePet());
document.addEventListener('keydown', () => wakePet());

body.addEventListener('dblclick', cycleDemoStatus);
talkButton.addEventListener('click', () => {
  wakePet({ talk: true });
  say(randomLine());
});
modeButton.addEventListener('click', cycleDemoStatus);
topButton.addEventListener('click', async () => {
  wakePet();
  const isTop = await window.petApi.toggleTop();
  topButton.textContent = isTop ? '^' : '-';
  say(isTop ? '我会保持在最前面。' : '我先回到普通窗口层级。');
});
closeButton.addEventListener('click', () => window.petApi.close());

window.petApi.onSay((text) => {
  wakePet();
  say(text);
});
window.petApi.onMode((nextMode) => {
  const mapped = nextMode === 'coding' ? demoStatuses[1] : demoStatuses[4];
  window.petApi.setStatus({ ...mapped, updatedAt: new Date().toISOString() });
});
window.petApi.onStatus((status) => {
  applyStatus(status);
});

window.petApi.getStatus().then((status) => {
  applyStatus(status);
  resetSleepTimer();
});

setInterval(() => {
  if (lastStatus) {
    statusTime.textContent = formatRelativeTime(lastStatus.updatedAt);
  }
}, 1000);

setTimeout(() => say('我会自动观察项目变化，也支持 Codex 状态桥。'), 450);
setInterval(() => {
  if (!isSleeping) {
    say(randomLine());
  }
}, 24000);
