import './styles.css';
import { ChiikawaRenderer } from './pet/ChiikawaRenderer.js';
import { getOrDrawDailyFortune } from './pet/fortunes.js';
import { PetAudio } from './pet/audio.js';
import { createDesktopBridge } from './desktopBridge.js';

const desktop = createDesktopBridge();
const isDesktop = desktop.isDesktop;
if (isDesktop) {
  document.documentElement.classList.add('is-desktop');
  document.body.classList.add('is-desktop');
}

// Persistent local preferences (hydrated with Rust config on Tauri launch)
const PREFS_KEY = 'chiikawa-classic-pet-v2';
function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
  } catch {
    return {};
  }
}
function savePrefs(patch) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...loadPrefs(), ...patch }));
  } catch {
    // ignore
  }
}

const prefs = loadPrefs();

// DOM elements
const stageEl = document.getElementById('pet-stage');
const canvasEl = document.getElementById('pet-canvas');
const bubbleEl = document.getElementById('speech-bubble');
const fortuneCard = document.getElementById('fortune-card');
const fortuneRank = document.getElementById('fortune-rank');
const fortuneStamp = document.getElementById('fortune-stamp');
const fortuneTitle = document.getElementById('fortune-title');
const fortuneDesc = document.getElementById('fortune-desc');
const btnFortuneClose = document.getElementById('btn-fortune-close');
const btnFortuneRedraw = document.getElementById('btn-fortune-redraw');
const focusPill = document.getElementById('focus-pill');
const focusTimeEl = document.getElementById('focus-time');
const btnFocusStop = document.getElementById('btn-focus-stop');
const treatMenu = document.getElementById('treat-menu');
const btnBrave = document.getElementById('btn-brave');
const btnTreat = document.getElementById('btn-treat');
const btnFortune = document.getElementById('btn-fortune');
const btnRoam = document.getElementById('btn-roam');
const btnFocus = document.getElementById('btn-focus');
const btnSound = document.getElementById('btn-sound');

const renderer = new ChiikawaRenderer(canvasEl);
const audio = new PetAudio(); // Default MUTED on fresh install!

// ─────────────────────────────────────────────────────────────────────────────
// CHIIKAWA PET STATE MACHINE
// ─────────────────────────────────────────────────────────────────────────────
const state = {
  time: 0,
  mode: 'idle', // idle | walk | trip | study | sleep | pochette | happy | pet | cry | brave | lifted | eat | celebrate | pomodoro
  modeTimer: 3.8,
  facing: -1, // -1 left, +1 right
  skinIndex: 0,
  roamEnabled: prefs.roamEnabled !== false,
  powerSave: Boolean(prefs.powerSave),
  treat: 'cake',
  isBlinking: false,
  blinkTimer: 2.8,
  squish: 0,
  squishPhase: 0,
  talking: false,
};

function syncRoamButtonUI() {
  btnRoam.classList.toggle('is-active', state.roamEnabled && !state.powerSave);
  btnRoam.textContent = state.roamEnabled ? '🐾' : '🏠';
  btnRoam.title = state.roamEnabled
    ? '当前：自由漫步（点击切换安静蹲角）'
    : '当前：安静蹲角（点击切换自由漫步）';
}

function syncSoundButtonUI(enabled) {
  btnSound.textContent = enabled ? '🔊' : '🔇';
  btnSound.classList.toggle('is-active', enabled);
  btnSound.title = enabled ? '声音已开启（点击静音）' : '声音已静音（点击开启）';
}

syncRoamButtonUI();
if (prefs.soundEnabled === true) {
  audio.setEnabled(true);
  syncSoundButtonUI(true);
} else {
  syncSoundButtonUI(false);
}

// Hydrate exact saved config from Rust on startup
desktop.getInitialConfig().then((cfg) => {
  if (!cfg) return;
  state.roamEnabled = Boolean(cfg.roam_enabled);
  state.powerSave = Boolean(cfg.power_save);
  audio.setEnabled(Boolean(cfg.sound_enabled));
  syncRoamButtonUI();
  syncSoundButtonUI(Boolean(cfg.sound_enabled));
  if (state.powerSave) {
    setMode('sleep', 99999, '省电打盹中…zZz');
  }
});

// Speech bubble helper
let bubbleTimeout = null;
function say(text, durationMs = 2000) {
  bubbleEl.textContent = text;
  bubbleEl.classList.remove('hidden');
  state.talking = true;
  clearTimeout(bubbleTimeout);
  bubbleTimeout = setTimeout(() => {
    bubbleEl.classList.add('hidden');
    state.talking = false;
  }, durationMs);
}

function triggerSquish(amount = 0.85) {
  state.squish = Math.min(1.2, state.squish + amount);
  state.squishPhase = 0;
}

function syncRustWalk() {
  const walking = state.mode === 'walk' && state.roamEnabled && !state.powerSave;
  desktop.setWalkState(walking, state.facing);
}

function setMode(nextMode, durationSec = 5.0, speech = null) {
  state.mode = nextMode;
  state.modeTimer = durationSec;
  syncRustWalk();
  if (speech) {
    say(speech, Math.min(2600, durationSec * 900));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTONOMOUS DAILY LIFE BEHAVIORS
// ─────────────────────────────────────────────────────────────────────────────
const COZY_ACTIVITIES = [
  { mode: 'study', dur: [6, 10], speech: '嗯…除草检定5级…' },
  { mode: 'pochette', dur: [5, 8], speech: '背上小熊包♪' },
  { mode: 'happy', dur: [3.5, 5.5], speech: '嗯~♪ 今天也元气满满' },
  { mode: 'sleep', dur: [7, 12], speech: '呼…zZz' },
  { mode: 'idle', dur: [3.5, 6], speech: null },
];

let focusRemainingSec = 0;
let focusInterval = null;

function pickNextAutonomousMode() {
  if (state.powerSave) {
    setMode('sleep', 99999, null);
    return;
  }
  if (focusRemainingSec > 0) {
    setMode('pomodoro', 30, null);
    return;
  }

  if (state.mode === 'walk') {
    if (Math.random() < 0.45) {
      setMode('idle', 3.0 + Math.random() * 2.6);
    } else {
      const act = COZY_ACTIVITIES[Math.floor(Math.random() * COZY_ACTIVITIES.length)];
      const dur = act.dur[0] + Math.random() * (act.dur[1] - act.dur[0]);
      setMode(act.mode, dur, act.speech);
    }
    return;
  }

  // Roam mode: smooth Rust-driven 2-frame alternating stride walks!
  if (state.roamEnabled && Math.random() < 0.55) {
    state.facing = Math.random() > 0.5 ? 1 : -1;
    setMode('walk', 3.6 + Math.random() * 4.4, Math.random() < 0.35 ? '哒哒哒…♪' : null);
    return;
  }

  const act = COZY_ACTIVITIES[Math.floor(Math.random() * COZY_ACTIVITIES.length)];
  const dur = act.dur[0] + Math.random() * (act.dur[1] - act.dur[0]);
  setMode(act.mode, dur, act.speech);
}

// ─────────────────────────────────────────────────────────────────────────────
// INTERACTIONS: PET HEAD, POKE TO CRY, EXACT LIFT-DROP, RIGHT-CLICK MENU, BRAVE
// ─────────────────────────────────────────────────────────────────────────────
let pokeCount = 0;
let lastPokeMs = 0;
let petStrokeAccum = 0;
let lastPetX = 0;
let rapidShakeAccum = 0;
let lastShakeSign = 0;
let lastShakeMs = 0;
let pointerDown = false;
let dragStarted = false;
let downX = 0;
let downY = 0;

function isPointOnChiikawa(clientX, clientY) {
  const rect = canvasEl.getBoundingClientRect();
  const nx = (clientX - rect.left) / rect.width;
  const ny = (clientY - rect.top) / rect.height;
  return nx >= 0.2 && nx <= 0.8 && ny >= 0.2 && ny <= 0.86;
}

function isPointOnHead(clientX, clientY) {
  const rect = canvasEl.getBoundingClientRect();
  const nx = (clientX - rect.left) / rect.width;
  const ny = (clientY - rect.top) / rect.height;
  return nx >= 0.24 && nx <= 0.76 && ny >= 0.22 && ny <= 0.54;
}

canvasEl.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    e.preventDefault();
    if (isDesktop) {
      desktop.showContextMenu();
    }
    return;
  }
  if (e.button !== 0) return;
  if (!isPointOnChiikawa(e.clientX, e.clientY)) return;

  pointerDown = true;
  dragStarted = false;
  downX = e.clientX;
  downY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  // 1. Grab & Lift Dragging (Rust accurately detects release + snaps to bottom edge!)
  if (pointerDown && !dragStarted) {
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist > 6) {
      dragStarted = true;
      pointerDown = false;
      canvasEl.classList.add('is-lifted');
      setMode('lifted', 999, '哇哇!! 放我下来…!');
      audio.playLiftSqueak();
      if (isDesktop) {
        desktop.startLiftDrag();
      } else {
        setTimeout(() => handlePetDropped(false), 1200);
      }
      return;
    }
  }

  // 2. Gentle Head Petting
  const dx = e.clientX - lastPetX;
  lastPetX = e.clientX;
  if (
    !pointerDown &&
    !state.powerSave &&
    isPointOnHead(e.clientX, e.clientY) &&
    Math.abs(dx) > 1.5 &&
    Math.abs(dx) < 28
  ) {
    petStrokeAccum += Math.abs(dx);
    if (petStrokeAccum > 52) {
      petStrokeAccum = 0;
      const wasCrying = state.mode === 'cry';
      setMode('pet', 2.8, wasCrying ? '抽泣…谢谢摸摸♪' : '嗯~♪ 好舒服');
      renderer.spawnBurst('heart', 3, 0, -98);
      audio.playHappyChirp();
      pokeCount = 0;
    }
  } else {
    petStrokeAccum = Math.max(0, petStrokeAccum - 2);
  }

  // 3. Sudden Vigorous Shake Nearby -> Brave Pink Sasumata Defense!
  const sign = dx > 6 ? 1 : dx < -6 ? -1 : 0;
  if (sign !== 0 && !pointerDown && !state.powerSave) {
    if (lastShakeSign !== 0 && sign !== lastShakeSign) {
      rapidShakeAccum += Math.abs(dx);
    }
    lastShakeSign = sign;
    const now = performance.now();
    if (rapidShakeAccum > 135 && now - lastShakeMs > 2600 && state.mode !== 'lifted') {
      rapidShakeAccum = 0;
      lastShakeMs = now;
      triggerBravePose();
    }
  } else {
    rapidShakeAccum *= 0.92;
  }
});

window.addEventListener('pointerup', (e) => {
  if (!pointerDown) return;
  pointerDown = false;
  if (dragStarted) {
    dragStarted = false;
    canvasEl.classList.remove('is-lifted');
    return;
  }

  if (!isPointOnChiikawa(e.clientX, e.clientY)) return;
  triggerSquish(0.95);

  // Wake gently if tapped while in power-save sleep
  if (state.powerSave) {
    say('呼…省电打盹中（右键可唤醒）', 1800);
    return;
  }

  if (isPointOnHead(e.clientX, e.clientY)) {
    const wasCrying = state.mode === 'cry';
    pokeCount = 0;
    setMode('pet', 2.6, wasCrying ? '嗯…不哭了♪' : '嗯~♪');
    renderer.spawnBurst('heart', 3, 0, -98);
    audio.playHappyChirp();
    return;
  }

  const now = performance.now();
  if (now - lastPokeMs < 2400) {
    pokeCount += 1;
  } else {
    pokeCount = 1;
  }
  lastPokeMs = now;

  if (pokeCount >= 3) {
    pokeCount = 0;
    setMode('cry', 4.6, '哇…哇哇…别戳了…');
    audio.playCryWhimper();
  } else if (pokeCount === 2) {
    setMode('idle', 2.2, '咿…痒痒的！');
    audio.playLiftSqueak();
  } else {
    setMode('idle', 2.4, '嗯？');
    audio.playHappyChirp();
  }
});

window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (isDesktop && isPointOnChiikawa(e.clientX, e.clientY)) {
    desktop.showContextMenu();
  }
});

// Exact drop landing handler triggered by Rust right when OS drag finishes!
function handlePetDropped(snappedToBottom) {
  canvasEl.classList.remove('is-lifted');
  dragStarted = false;
  pointerDown = false;
  triggerSquish(1.05);
  if (state.powerSave) {
    setMode('sleep', 99999, snappedToBottom ? '贴边继续睡…zZz' : '继续睡…zZz');
  } else if (focusRemainingSec > 0) {
    setMode('pomodoro', 30, '继续一起打工！');
  } else {
    setMode('idle', 2.8, snappedToBottom ? '呼…稳稳落地啦♪' : '呼…着陆了');
  }
}

desktop.onDropped((snapped) => {
  if (state.mode === 'lifted') {
    handlePetDropped(snapped);
  }
});

desktop.onEdgeTurn((dir) => {
  state.facing = dir < 0 ? -1 : 1;
});

// ─────────────────────────────────────────────────────────────────────────────
// HOVER DOCK, OVERLAYS, FEEDS, DAILY FORTUNE STAMP & POMODORO
// ─────────────────────────────────────────────────────────────────────────────
function hasOpenOverlay() {
  return (
    !treatMenu.classList.contains('hidden') ||
    !fortuneCard.classList.contains('hidden')
  );
}

function updateOverlayLock() {
  const open = hasOpenOverlay();
  desktop.setOverlayOpen(open);
  if (open) {
    stageEl.classList.add('show-dock');
  }
}

let hideDockTimer = null;
desktop.onHoverChange((hovering) => {
  clearTimeout(hideDockTimer);
  if (hovering || hasOpenOverlay()) {
    stageEl.classList.add('show-dock');
  } else {
    hideDockTimer = setTimeout(() => {
      if (!hasOpenOverlay()) {
        stageEl.classList.remove('show-dock');
      }
    }, 260);
  }
});

function triggerBravePose() {
  setMode('brave', 3.8, '呀——!! 粉色讨伐棒出击!');
  renderer.spawnBurst('sparkle', 5, state.facing * 24, -64);
  audio.playBraveSqueak();
}

function feedTreat(treatKey) {
  const labels = {
    cake: '草莓奶油蛋糕♪ 嚼嚼…',
    gingerbread: '脆脆姜饼人♪ 嗯！',
    milk: '咕嘟咕嘟…暖呼呼♪',
    ramen: '吸溜吸溜…郎拉面太香了！',
  };
  state.treat = treatKey;
  treatMenu.classList.add('hidden');
  updateOverlayLock();
  setMode('eat', 5.0, labels[treatKey] || '嚼嚼…好吃♪');
  renderer.spawnBurst('heart', 4, 0, -96);
  audio.playMunch();
}

function openDailyFortune(forceRedraw = false) {
  treatMenu.classList.add('hidden');
  const f = getOrDrawDailyFortune(forceRedraw);
  fortuneRank.textContent = f.rank;
  fortuneStamp.textContent = f.stamp;
  fortuneTitle.textContent = f.title;
  fortuneDesc.textContent = f.desc;
  fortuneCard.classList.remove('hidden');
  updateOverlayLock();

  setMode('celebrate', 3.4, null);
  renderer.spawnBurst('sparkle', 7, 0, -104);
  renderer.spawnBurst('heart', 3, 0, -96);
  audio.playChristmasChime();
}

function toggleRoam(forcedValue) {
  state.roamEnabled = typeof forcedValue === 'boolean' ? forcedValue : !state.roamEnabled;
  savePrefs({ roamEnabled: state.roamEnabled });
  syncRoamButtonUI();

  if (state.roamEnabled && !state.powerSave) {
    state.facing = Math.random() > 0.5 ? 1 : -1;
    setMode('walk', 4.2, '出去逛逛♪');
  } else {
    setMode(state.powerSave ? 'sleep' : 'idle', 4.5, '乖乖呆在这里♪');
  }
  desktop.syncState({ roam_enabled: state.roamEnabled });
}

function toggleSound(forcedValue) {
  const next = typeof forcedValue === 'boolean' ? forcedValue : !audio.enabled;
  audio.setEnabled(next);
  savePrefs({ soundEnabled: next });
  if (next) audio.playHappyChirp();
  syncSoundButtonUI(next);
  say(next ? '声音打开啦♪' : '已静音', 1500);
  desktop.syncState({ sound_enabled: next });
}

function setPowerSave(enabled) {
  state.powerSave = Boolean(enabled);
  savePrefs({ powerSave: state.powerSave });
  syncRoamButtonUI();
  if (state.powerSave) {
    setMode('sleep', 99999, '开启省电休眠…zZz');
  } else {
    setMode('idle', 3.2, '睡醒啦！嗯♪');
    triggerSquish(0.8);
  }
  desktop.syncState({ power_save: state.powerSave });
}

function startFocusPomodoro() {
  if (focusRemainingSec > 0) {
    stopFocusPomodoro(false);
    return;
  }
  if (state.powerSave) setPowerSave(false);
  focusRemainingSec = 25 * 60;
  focusPill.classList.remove('hidden');
  btnFocus.classList.add('is-active');
  updateFocusText();
  setMode('pomodoro', 9999, '一起打工加油！嗯！');
  audio.playHappyChirp();

  clearInterval(focusInterval);
  focusInterval = setInterval(() => {
    focusRemainingSec -= 1;
    updateFocusText();
    if (focusRemainingSec <= 0) {
      stopFocusPomodoro(true);
    }
  }, 1000);
}

function stopFocusPomodoro(completed) {
  clearInterval(focusInterval);
  focusInterval = null;
  focusRemainingSec = 0;
  focusPill.classList.add('hidden');
  btnFocus.classList.remove('is-active');
  if (completed) {
    setMode('celebrate', 5.0, '打工完成！辛苦啦♪');
    renderer.spawnBurst('sparkle', 8, 0, -104);
    renderer.spawnBurst('heart', 5, 0, -96);
    audio.playChristmasChime();
  } else {
    setMode('idle', 3.0, '休息一下吧♪');
  }
}

function updateFocusText() {
  const m = Math.floor(focusRemainingSec / 60);
  const s = focusRemainingSec % 60;
  focusTimeEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Dock & Popover Listeners
btnBrave.addEventListener('click', triggerBravePose);
btnTreat.addEventListener('click', () => {
  fortuneCard.classList.add('hidden');
  treatMenu.classList.toggle('hidden');
  updateOverlayLock();
});
treatMenu.querySelectorAll('.treat-item').forEach((btn) => {
  btn.addEventListener('click', () => feedTreat(btn.dataset.treat));
});
btnFortune.addEventListener('click', () => openDailyFortune(false));
btnFortuneRedraw.addEventListener('click', () => openDailyFortune(true));
btnFortuneClose.addEventListener('click', () => {
  fortuneCard.classList.add('hidden');
  updateOverlayLock();
});
btnRoam.addEventListener('click', () => toggleRoam());
btnFocus.addEventListener('click', startFocusPomodoro);
btnFocusStop.addEventListener('click', () => stopFocusPomodoro(false));
btnSound.addEventListener('click', () => toggleSound());

// System Tray & Right-Click Menu Commands
desktop.onCommand((cmd, payload) => {
  switch (cmd) {
    case 'pose': {
      const p = String(payload || 'idle');
      if (state.powerSave && p !== 'sleep') setPowerSave(false);
      if (p === 'happy') {
        setMode('happy', 4.5, '好开心呀♪');
        renderer.spawnBurst('heart', 4, 0, -98);
        audio.playHappyChirp();
      } else if (p === 'pochette') {
        setMode('pochette', 7.0, '背上最喜欢的小熊包♪');
        renderer.spawnBurst('sparkle', 4, 0, -94);
        audio.playHappyChirp();
      } else if (p === 'study') {
        setMode('study', 8.0, '嗯…认真复习除草检定5级！');
      } else if (p === 'sleep') {
        setMode('sleep', 9.0, '呼…打个小盹 zZz');
      } else if (p === 'cry') {
        setMode('cry', 4.6, '哇…哇哇…好委屈…');
        audio.playCryWhimper();
      }
      break;
    }
    case 'feed':
      feedTreat(String(payload || 'cake'));
      break;
    case 'fortune':
      openDailyFortune(false);
      break;
    case 'brave':
      triggerBravePose();
      break;
    case 'roam':
      toggleRoam(Boolean(payload));
      break;
    case 'sound':
      toggleSound(Boolean(payload));
      break;
    case 'power-save':
      setPowerSave(Boolean(payload));
      break;
    case 'focus':
      startFocusPomodoro();
      break;
    case 'lock-changed':
      if (payload) {
        stageEl.classList.remove('show-dock');
        treatMenu.classList.add('hidden');
        fortuneCard.classList.add('hidden');
      }
      say(payload ? '穿透锁定中（托盘解锁）' : '解除锁定啦♪', 1900);
      break;
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ULTRA-LOW-CPU ADAPTIVE 2D LOOP (8 FPS POWER-SAVE / 16 FPS CALM / 45 FPS ACTIVE)
// ─────────────────────────────────────────────────────────────────────────────
window.addEventListener('resize', () => renderer.resize());

const POWER_SAVE_MS = 1000 / 8;
const CALM_INTERVAL_MS = 1000 / 16;
const ACTIVE_INTERVAL_MS = 1000 / 45;
let lastFrameMs = performance.now();

// Warm welcome greeting on launch
setTimeout(() => {
  if (!state.powerSave) {
    say('嗯~♪ 吉伊来陪你啦', 2500);
    renderer.spawnBurst('heart', 3, 0, -96);
  }
}, 450);

function tick(now) {
  requestAnimationFrame(tick);

  if (document.hidden) {
    lastFrameMs = now;
    return;
  }

  const isActive =
    !state.powerSave &&
    (state.mode === 'walk' ||
      state.mode === 'cry' ||
      state.mode === 'brave' ||
      state.mode === 'lifted' ||
      state.mode === 'pet' ||
      state.mode === 'eat' ||
      state.mode === 'celebrate' ||
      state.squish > 0.02 ||
      renderer.particles.length > 0);

  const minInterval = state.powerSave
    ? POWER_SAVE_MS
    : isActive
      ? ACTIVE_INTERVAL_MS
      : CALM_INTERVAL_MS;

  const elapsedMs = now - lastFrameMs;
  if (elapsedMs < minInterval) return;

  lastFrameMs = now;
  const dt = Math.min(elapsedMs / 1000, 0.14);
  state.time += dt;

  // Natural zero-jitter eye blinking during idle
  if (state.mode === 'idle') {
    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0) {
      if (state.isBlinking) {
        state.isBlinking = false;
        state.blinkTimer = 2.6 + Math.random() * 3.2;
      } else {
        state.isBlinking = true;
        state.blinkTimer = 0.135;
      }
    }
  } else {
    state.isBlinking = false;
  }

  // Elastic squish decay
  if (state.squish > 0.004) {
    state.squishPhase += dt * 24;
    state.squish *= Math.exp(-dt * 6.5);
  } else {
    state.squish = 0;
  }

  // Autonomous mode transitions
  if (state.mode !== 'lifted' && state.mode !== 'pomodoro' && !state.powerSave) {
    state.modeTimer -= dt;
    if (state.modeTimer <= 0) {
      pickNextAutonomousMode();
    }
  }

  // Rare adorable stumble while walking!
  if (state.mode === 'walk' && state.roamEnabled && Math.random() < dt * 0.04) {
    setMode('trip', 1.9, '呜哇…摔倒了…');
    triggerSquish(1.0);
  }

  renderer.updateParticles(dt, state);
  renderer.render(state);
}

requestAnimationFrame(tick);
