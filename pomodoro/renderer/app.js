// ── DOM refs ──
const timerDisplay = document.getElementById('timer-display');
const phaseLabel = document.getElementById('phase-label');
const sessionInfo = document.getElementById('session-info');
const progressCircle = document.getElementById('progress-circle');
const btnStart = document.getElementById('btn-start');
const btnReset = document.getElementById('btn-reset');
const statToday = document.getElementById('stat-today');
const statWeek = document.getElementById('stat-week');
const settingsModal = document.getElementById('settings-modal');

// ── Settings (from localStorage) ──
const CIRCUMFERENCE = 2 * Math.PI * 105; // ≈ 659.73

function loadSettings() {
  const defaults = { focus: 25, shortBreak: 5, longBreak: 15, interval: 4 };
  try {
    const saved = JSON.parse(localStorage.getItem('pomodoro-settings'));
    return saved ? { ...defaults, ...saved } : defaults;
  } catch {
    return defaults;
  }
}

function saveSettings(s) {
  localStorage.setItem('pomodoro-settings', JSON.stringify(s));
}

let settings = loadSettings();

// ── State ──
const MODE = { FOCUS: 'focus', SHORT_BREAK: 'shortBreak', LONG_BREAK: 'longBreak' };

let state = {
  mode: MODE.FOCUS,
  status: 'idle',       // idle | running | paused
  remaining: settings.focus * 60,
  total: settings.focus * 60,
  completedSessions: 0, // count in current cycle
  intervalId: null,
};

// ── Sound (Web Audio API) ──
function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';

    // Three short beeps
    const now = ctx.currentTime;
    [0, 0.2, 0.4].forEach((t, i) => {
      osc.frequency.setValueAtTime(i === 0 ? 880 : 660, now + t);
      gain.gain.setValueAtTime(0.3, now + t);
      gain.gain.setValueAtTime(0, now + t + 0.12);
    });

    osc.start(now);
    osc.stop(now + 0.6);
  } catch {}
}

// ── Notification ──
function notify(title, body) {
  if (Notification.permission === 'granted') {
    new Notification(title, { body, silent: true });
  } else if (Notification.permission === 'default') {
    Notification.requestPermission().then(p => {
      if (p === 'granted') new Notification(title, { body, silent: true });
    });
  }
}

// ── Stats (via IPC or localStorage fallback) ──
function getDateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getWeekStart(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.getFullYear(), d.getMonth(), diff);
}

async function loadStats() {
  if (window.pomodoroAPI) {
    return await window.pomodoroAPI.getStats();
  }
  try {
    return JSON.parse(localStorage.getItem('pomodoro-stats')) || {};
  } catch {
    return {};
  }
}

async function recordPomodoro() {
  const today = getDateKey(new Date());
  if (window.pomodoroAPI) {
    const stats = await window.pomodoroAPI.getStats();
    stats[today] = (stats[today] || 0) + 1;
    await window.pomodoroAPI.saveStats(stats);
  } else {
    const stats = JSON.parse(localStorage.getItem('pomodoro-stats') || '{}');
    stats[today] = (stats[today] || 0) + 1;
    localStorage.setItem('pomodoro-stats', JSON.stringify(stats));
  }
}

async function updateStatsDisplay() {
  const stats = await loadStats();
  const today = getDateKey(new Date());
  const weekStart = getWeekStart(new Date());

  let todayCount = stats[today] || 0;
  let weekCount = 0;
  for (const [date, count] of Object.entries(stats)) {
    const d = new Date(date);
    if (d >= weekStart) weekCount += count;
  }

  statToday.textContent = todayCount;
  statWeek.textContent = weekCount;
}

// ── Timer logic ──
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateDisplay() {
  timerDisplay.textContent = formatTime(state.remaining);

  // Progress ring
  const progress = state.remaining / state.total;
  progressCircle.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  // Phase label
  const labels = {
    [MODE.FOCUS]: '专注中',
    [MODE.SHORT_BREAK]: '短休息',
    [MODE.LONG_BREAK]: '长休息',
  };
  phaseLabel.textContent = labels[state.mode] || '准备开始';

  // Session count
  if (state.mode === MODE.FOCUS && state.status === 'idle' && state.remaining === state.total) {
    sessionInfo.textContent = `第 ${state.completedSessions + 1} 个番茄`;
  } else if (state.mode === MODE.FOCUS) {
    sessionInfo.textContent = `第 ${state.completedSessions + 1} 个番茄`;
  } else {
    sessionInfo.textContent = `已完成 ${state.completedSessions} 个番茄`;
  }

  // Button state
  if (state.status === 'running') {
    btnStart.textContent = '暂停';
    btnStart.classList.add('pause');
  } else {
    btnStart.textContent = '开始';
    btnStart.classList.remove('pause');
  }
}

function switchMode() {
  if (state.mode === MODE.FOCUS) {
    state.completedSessions++;
    recordPomodoro();
    updateStatsDisplay();

    if (state.completedSessions % settings.interval === 0) {
      state.mode = MODE.LONG_BREAK;
      state.total = settings.longBreak * 60;
      notify('长休息时间！', `完成了 ${settings.interval} 个番茄，休息 ${settings.longBreak} 分钟吧`);
    } else {
      state.mode = MODE.SHORT_BREAK;
      state.total = settings.shortBreak * 60;
      notify('休息时间！', `完成了一个番茄，休息 ${settings.shortBreak} 分钟吧`);
    }
  } else {
    state.mode = MODE.FOCUS;
    state.total = settings.focus * 60;
    notify('开始专注！', `下一个番茄，专注 ${settings.focus} 分钟`);
  }
  state.remaining = state.total;
  state.status = 'idle';
  playBeep();
  updateDisplay();
}

function tick() {
  if (state.status !== 'running') return;
  state.remaining--;
  updateDisplay();

  if (state.remaining <= 0) {
    stopTimer();
    switchMode();
  }
}

function startTimer() {
  state.status = 'running';
  state.intervalId = setInterval(tick, 1000);
  updateDisplay();
}

function stopTimer() {
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  state.status = 'idle';
  updateDisplay();
}

function pauseTimer() {
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  state.status = 'paused';
  updateDisplay();
}

function resetTimer() {
  stopTimer();
  state.mode = MODE.FOCUS;
  state.completedSessions = 0;
  state.total = settings.focus * 60;
  state.remaining = state.total;
  updateDisplay();
}

// ── Event handlers ──
btnStart.addEventListener('click', () => {
  if (state.status === 'running') {
    pauseTimer();
  } else {
    startTimer();
  }
});

btnReset.addEventListener('click', () => {
  if (confirm('确定要重置当前计时吗？')) {
    resetTimer();
  }
});

// ── Settings modal ──
document.getElementById('btn-settings').addEventListener('click', () => {
  document.getElementById('set-focus').value = settings.focus;
  document.getElementById('set-short-break').value = settings.shortBreak;
  document.getElementById('set-long-break').value = settings.longBreak;
  document.getElementById('set-interval').value = settings.interval;
  settingsModal.classList.add('show');
});

document.getElementById('btn-close-settings').addEventListener('click', () => {
  settingsModal.classList.remove('show');
});

document.getElementById('btn-save-settings').addEventListener('click', () => {
  settings.focus = Math.max(1, parseInt(document.getElementById('set-focus').value) || 25);
  settings.shortBreak = Math.max(1, parseInt(document.getElementById('set-short-break').value) || 5);
  settings.longBreak = Math.max(1, parseInt(document.getElementById('set-long-break').value) || 15);
  settings.interval = Math.max(1, parseInt(document.getElementById('set-interval').value) || 4);
  saveSettings(settings);

  // Reset timer to apply new focus duration
  resetTimer();
  settingsModal.classList.remove('show');
});

settingsModal.addEventListener('click', (e) => {
  if (e.target === settingsModal) {
    settingsModal.classList.remove('show');
  }
});

// ── Init ──
updateDisplay();
updateStatsDisplay();
Notification.requestPermission();
