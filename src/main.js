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
const guideCard = document.getElementById('guide-card');
const guideDots = document.getElementById('guide-dots');
const guideTitle = document.getElementById('guide-title');
const guideSub = document.getElementById('guide-sub');
const btnGuideSkip = document.getElementById('btn-guide-skip');
const btnGuideDone = document.getElementById('btn-guide-done');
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
// Design principle: "Calm & unobtrusive when left alone; rich & lively when actively played with"
// ─────────────────────────────────────────────────────────────────────────────
const AUTO_SLEEP_AFTER_SEC = 180; // Auto-nap peacefully after 3 minutes of no interaction

const state = {
  time: 0,
  mode: 'idle', // idle | walk | study | sleep | pochette | happy | pet | cry | brave | eat | celebrate | pomodoro
  modeTimer: 38, // Start calm & quiet
  facing: -1,
  skinIndex: 0,
  roamEnabled: prefs.roamEnabled !== false,
  powerSave: Boolean(prefs.powerSave),
  isDragging: false,
  guideTarget: null, // 'head' | 'belly' | null
  treat: 'cake',
  petLevel: 1,
  isBlinking: false,
  blinkTimer: 3.4,
  squish: 0,
  squishPhase: 0,
  talking: false,
  lastActivePlaySec: 0,
};

function markActivePlay() {
  state.lastActivePlaySec = state.time;
}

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

desktop.getInitialConfig().then((cfg) => {
  if (!cfg) return;
  state.roamEnabled = Boolean(cfg.roam_enabled);
  state.powerSave = Boolean(cfg.power_save);
  audio.setEnabled(Boolean(cfg.sound_enabled));
  syncRoamButtonUI();
  syncSoundButtonUI(Boolean(cfg.sound_enabled));
  if (state.powerSave) {
    setMode('sleep', 99999, null);
  }
});

// Speech bubble helper (ONLY used during active user interaction!)
let bubbleTimeout = null;
function say(text, durationMs = 2000) {
  if (!text) return;
  bubbleEl.textContent = text;
  bubbleEl.classList.remove('hidden');
  state.talking = true;
  clearTimeout(bubbleTimeout);
  bubbleTimeout = setTimeout(() => {
    bubbleEl.classList.add('hidden');
    state.talking = false;
  }, durationMs);
}

function triggerSquish(amount = 0.75) {
  state.squish = Math.min(1.15, state.squish + amount);
  state.squishPhase = 0;
}

function syncRustWalk() {
  const walking =
    state.mode === 'walk' &&
    state.roamEnabled &&
    !state.powerSave &&
    !state.isDragging;
  desktop.setWalkState(walking, state.facing);
}

function setMode(nextMode, durationSec = 35, speech = null) {
  state.mode = nextMode;
  state.modeTimer = durationSec;
  if (nextMode !== 'pet') {
    state.petLevel = 1;
  }
  syncRustWalk();
  if (speech) {
    say(speech, Math.min(2400, Math.max(1500, durationSec * 800)));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CALM, UNOBTRUSIVE PASSIVE AUTONOMOUS PACE (ZERO AUTO SPEECH BUBBLES!)
// ─────────────────────────────────────────────────────────────────────────────
const QUIET_COMPANION_MODES = [
  { mode: 'idle', dur: [32, 55] },
  { mode: 'idle', dur: [30, 50] },
  { mode: 'study', dur: [45, 75] },
  { mode: 'pochette', dur: [40, 65] },
  { mode: 'sleep', dur: [55, 95] },
];

let focusRemainingSec = 0;
let focusInterval = null;

function pickNextQuietMode() {
  if (state.powerSave) {
    setMode('sleep', 99999, null);
    return;
  }
  if (focusRemainingSec > 0) {
    setMode('pomodoro', 60, null);
    return;
  }

  // After 3 minutes untouched -> settle peacefully into quiet nap (zero visual noise & lower CPU!)
  const untouchedSec = state.time - state.lastActivePlaySec;
  if (untouchedSec >= AUTO_SLEEP_AFTER_SEC) {
    setMode('sleep', 90 + Math.random() * 60, null);
    return;
  }

  // After a brief stroll, always settle calmly for a long rest (35-60s)
  if (state.mode === 'walk') {
    const rest = Math.random() < 0.6
      ? { mode: 'idle', dur: [35, 60] }
      : { mode: 'study', dur: [45, 75] };
    setMode(rest.mode, rest.dur[0] + Math.random() * (rest.dur[1] - rest.dur[0]), null);
    return;
  }

  // After an active play reaction finishes, gently settle into calm idle (no abrupt running off!)
  if (
    state.mode === 'pet' ||
    state.mode === 'happy' ||
    state.mode === 'celebrate' ||
    state.mode === 'eat' ||
    state.mode === 'cry' ||
    state.mode === 'brave'
  ) {
    setMode('idle', 32 + Math.random() * 24, null);
    return;
  }

  // Occasional gentle short walk in Roam mode (~22% chance, silent, no random stumbling)
  if (state.roamEnabled && Math.random() < 0.22) {
    state.facing = Math.random() > 0.5 ? 1 : -1;
    setMode('walk', 4.0 + Math.random() * 2.5, null);
    return;
  }

  // Otherwise choose a serene, long-duration quiet pose (avoiding repeating the exact same non-idle pose)
  let pick = QUIET_COMPANION_MODES[Math.floor(Math.random() * QUIET_COMPANION_MODES.length)];
  if (pick.mode === state.mode && pick.mode !== 'idle') {
    pick = QUIET_COMPANION_MODES[0];
  }
  const dur = pick.dur[0] + Math.random() * (pick.dur[1] - pick.dur[0]);
  setMode(pick.mode, dur, null);
}

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVE-PLAY INTERACTIONS (RICH WHEN PLAYING, ZERO ACCIDENTAL PASS-BY TRIGGERS!)
// ─────────────────────────────────────────────────────────────────────────────
const PET_LINES_L1 = ['嗯~♪', '嘿嘿♪', '贴贴♪', '好舒服~'];
const PET_LINES_L2 = ['最喜欢你了♪', '好开心呀♪', '嗯嗯~♪'];

let pokeCount = 0;
let lastPokeMs = 0;

// Back-and-forth head stroking tracker (prevents single pass-by false triggers!)
let petStrokeAccum = 0;
let petReversals = 0;
let lastPetSign = 0;
let lastPetX = 0;
let lastPetStrokeMs = 0;
let petCombo = 0;
let lastPetRewardMs = 0;

// Deliberate rapid shake tracker (only directly on Chiikawa!)
let rapidShakeAccum = 0;
let shakeReversals = 0;
let lastShakeSign = 0;
let lastShakeMs = 0;

// Pointer drag & head double-click tracking
let pointerDown = false;
let dragStarted = false;
let downX = 0;
let downY = 0;
let modeBeforeDrag = 'idle';
let lastHeadClickMs = 0;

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

// ─────────────────────────────────────────────────────────────────────────────
// INTERACTIVE 4-STEP MICRO-ONBOARDING (First launch + replayable from menu)
// ─────────────────────────────────────────────────────────────────────────────
const ONBOARDING_KEY = 'chiikawa-onboarding-v1';
let guideStep = -1; // -1 inactive | 0 head pet | 1 belly poke | 2 drag | 3 dock overview
let guideLocked = false; // prevents double-advancing during brief success feedback
let guideAdvanceTimer = null;

function isGuideActive() {
  return guideStep >= 0;
}

function updateGuideDots() {
  const dots = guideDots.querySelectorAll('.g-dot');
  dots.forEach((dot, idx) => {
    dot.classList.toggle('is-active', idx === guideStep);
    dot.classList.toggle('is-done', idx < guideStep);
  });
}

function renderGuideStep(step) {
  guideStep = step;
  guideLocked = false;
  clearTimeout(guideAdvanceTimer);

  stageEl.classList.add('has-guide');
  stageEl.classList.toggle('guide-highlight-dock', step === 3);
  guideCard.classList.remove('hidden');
  btnGuideSkip.style.display = step === 3 ? 'none' : 'inline-block';
  btnGuideDone.classList.toggle('hidden', step !== 3);
  updateGuideDots();

  if (step === 0) {
    state.guideTarget = 'head';
    guideTitle.textContent = '① 摸摸吉伊的头';
    guideSub.textContent = '轻点或在头顶轻抚试试♪';
  } else if (step === 1) {
    state.guideTarget = 'belly';
    pokeCount = 0;
    guideTitle.textContent = '② 戳戳小肚子';
    guideSub.textContent = '连点小肚子 3 下试试 (0/3)';
  } else if (step === 2) {
    state.guideTarget = null;
    guideTitle.textContent = '③ 按住拖一下';
    guideSub.textContent = '拖到任意处，近底边自动贴边♪';
  } else if (step === 3) {
    state.guideTarget = null;
    guideTitle.textContent = '④ 更多玩法在这里';
    guideSub.textContent = '双击头顶看彩蛋 · 右键/底部栏更多玩法';
  }

  updateOverlayLock();
}

function startOnboarding() {
  if (state.powerSave) setPowerSave(false);
  treatMenu.classList.add('hidden');
  fortuneCard.classList.add('hidden');
  setMode('idle', 999, null);
  renderGuideStep(0);
}

function finishOnboarding(celebrate = true) {
  clearTimeout(guideAdvanceTimer);
  guideStep = -1;
  guideLocked = false;
  state.guideTarget = null;
  guideCard.classList.add('hidden');
  stageEl.classList.remove('has-guide', 'guide-highlight-dock');
  try {
    localStorage.setItem(ONBOARDING_KEY, 'done');
  } catch {
    // ignore
  }
  updateOverlayLock();

  if (celebrate) {
    markActivePlay();
    setMode('celebrate', 3.6, '以后请多关照啦♪');
    renderer.spawnBurst('heart', 5, 0, -100);
    renderer.spawnBurst('sparkle', 6, 0, -104);
    audio.playChristmasChime();
  } else {
    setMode('idle', 38, null);
  }
}

function advanceGuideWithFeedback(doneTitle, doneSub, delayMs = 1100) {
  if (guideLocked || !isGuideActive()) return;
  guideLocked = true;
  state.guideTarget = null;
  const dots = guideDots.querySelectorAll('.g-dot');
  if (dots[guideStep]) {
    dots[guideStep].classList.remove('is-active');
    dots[guideStep].classList.add('is-done');
  }
  guideTitle.textContent = doneTitle;
  guideSub.textContent = doneSub;
  const next = guideStep + 1;
  guideAdvanceTimer = setTimeout(() => {
    if (isGuideActive()) {
      renderGuideStep(next);
    }
  }, delayMs);
}

function rewardHeadPet(isStroke = false) {
  markActivePlay();
  const now = performance.now();
  const wasCrying = state.mode === 'cry';
  pokeCount = 0;

  if (now - lastPetRewardMs < 4200) {
    petCombo = Math.min(3, petCombo + 1);
  } else {
    petCombo = 1;
  }
  lastPetRewardMs = now;

  if (guideStep === 0 && !guideLocked) {
    state.petLevel = 1;
    setMode('pet', 4.0, null);
    renderer.spawnBurst('heart', 4, 0, -98);
    audio.playHappyChirp();
    advanceGuideWithFeedback('✓ 摸头成功！吉伊好开心♪', '接下来试试逗逗它的小肚子吧…', 1100);
    return;
  }

  if (wasCrying) {
    state.petLevel = 1;
    setMode('pet', 4.5, '抽泣…谢谢摸摸♪');
    renderer.spawnBurst('heart', 4, 0, -98);
    audio.playHappyChirp();
    return;
  }

  // Progressive affection: keep petting -> ecstatic bounce & double hearts/sparkles!
  if (petCombo >= 2 && (isStroke || petCombo >= 3)) {
    state.petLevel = 2;
    const line = PET_LINES_L2[Math.floor(Math.random() * PET_LINES_L2.length)];
    setMode('celebrate', 4.2, line);
    renderer.spawnBurst('heart', 5, 0, -100);
    renderer.spawnBurst('sparkle', 5, 0, -106);
    audio.playChristmasChime();
  } else {
    state.petLevel = 1;
    const line = PET_LINES_L1[Math.floor(Math.random() * PET_LINES_L1.length)];
    setMode('pet', 4.2, line);
    renderer.spawnBurst('heart', 3, 0, -98);
    audio.playHappyChirp();
  }
}

function triggerDoubleClickSurprise() {
  markActivePlay();
  pokeCount = 0;
  const surprises = [
    () => {
      setMode('celebrate', 4.4, '好耶!! 一起加油♪');
      renderer.spawnBurst('sparkle', 6, 0, -104);
      renderer.spawnBurst('heart', 4, 0, -96);
      audio.playChristmasChime();
    },
    () => {
      setMode('pochette', 7.5, '看我的粉色小熊包♪');
      renderer.spawnBurst('sparkle', 5, 0, -94);
      audio.playHappyChirp();
    },
    () => {
      state.treat = 'cake';
      setMode('eat', 5.2, '偷偷吃一口草莓蛋糕♪');
      renderer.spawnBurst('heart', 4, 0, -96);
      audio.playMunch();
    },
    () => {
      setMode('brave', 4.0, '哼哼！粉色讨伐棒♪');
      renderer.spawnBurst('sparkle', 5, state.facing * 24, -64);
      audio.playBraveSqueak();
    },
  ];
  surprises[Math.floor(Math.random() * surprises.length)]();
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
  // 1. Silent, unobtrusive drag repositioning (NO crying, NO "放我下来" bubble!)
  if (pointerDown && !dragStarted) {
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist > 6) {
      dragStarted = true;
      pointerDown = false;
      modeBeforeDrag = state.mode === 'walk' ? 'idle' : state.mode;
      state.isDragging = true;
      canvasEl.classList.add('is-lifted');
      syncRustWalk();

      if (isDesktop) {
        desktop.startLiftDrag();
      } else {
        setTimeout(() => handlePetDropped(), 900);
      }
      return;
    }
  }

  const dx = e.clientX - lastPetX;
  lastPetX = e.clientX;
  const now = performance.now();

  // 2. Genuine Back-and-Forth Head Petting (requires >= 2 direction reversals on head!)
  if (
    !pointerDown &&
    !state.isDragging &&
    !state.powerSave &&
    isPointOnHead(e.clientX, e.clientY) &&
    Math.abs(dx) > 1.8 &&
    Math.abs(dx) < 26
  ) {
    if (now - lastPetStrokeMs > 900) {
      petStrokeAccum = 0;
      petReversals = 0;
      lastPetSign = 0;
    }
    lastPetStrokeMs = now;
    const sign = dx > 0 ? 1 : -1;
    if (lastPetSign !== 0 && sign !== lastPetSign) {
      petReversals += 1;
    }
    lastPetSign = sign;
    petStrokeAccum += Math.abs(dx);

    if (petReversals >= 2 && petStrokeAccum >= 68 && now - lastPetRewardMs > 1200) {
      petStrokeAccum = 0;
      petReversals = 0;
      rewardHeadPet(true);
    }
  } else if (now - lastPetStrokeMs > 600) {
    petStrokeAccum = 0;
    petReversals = 0;
    lastPetSign = 0;
  }

  // 3. Deliberate Rapid Shake RIGHT ON Chiikawa -> Brave Pink Sasumata!
  const onBody = isPointOnChiikawa(e.clientX, e.clientY);
  const shakeSign = dx > 7 ? 1 : dx < -7 ? -1 : 0;
  if (onBody && shakeSign !== 0 && !pointerDown && !state.isDragging && !state.powerSave) {
    if (lastShakeSign !== 0 && shakeSign !== lastShakeSign) {
      shakeReversals += 1;
      rapidShakeAccum += Math.abs(dx);
    }
    lastShakeSign = shakeSign;
    if (shakeReversals >= 4 && rapidShakeAccum > 210 && now - lastShakeMs > 3500) {
      rapidShakeAccum = 0;
      shakeReversals = 0;
      lastShakeMs = now;
      triggerBravePose('呀——!! 粉色讨伐棒出击!');
    }
  } else {
    rapidShakeAccum *= 0.88;
    if (rapidShakeAccum < 12) {
      shakeReversals = 0;
      lastShakeSign = 0;
    }
  }
});

window.addEventListener('pointerup', (e) => {
  if (!pointerDown) return;
  pointerDown = false;
  if (dragStarted) {
    dragStarted = false;
    state.isDragging = false;
    canvasEl.classList.remove('is-lifted');
    return;
  }

  if (!isPointOnChiikawa(e.clientX, e.clientY)) return;
  markActivePlay();
  triggerSquish(0.85);

  if (state.powerSave) {
    say('省电打盹中…（右键可唤醒）', 1700);
    return;
  }

  const now = performance.now();

  // Head clicks: single click = affectionate pat; quick double-click = random surprise show!
  if (isPointOnHead(e.clientX, e.clientY)) {
    if (now - lastHeadClickMs < 320) {
      lastHeadClickMs = 0;
      triggerDoubleClickSurprise();
    } else {
      lastHeadClickMs = now;
      rewardHeadPet(false);
    }
    return;
  }

  // Belly pokes: full comedic escalation chain (1 curious -> 2 ticklish -> 3 cry -> 4-5 brave counterattack!)
  if (now - lastPokeMs < 3200) {
    pokeCount += 1;
  } else {
    pokeCount = 1;
  }
  lastPokeMs = now;

  if (pokeCount >= 4) {
    pokeCount = 0;
    triggerBravePose('呀——!! 不准欺负我！');
  } else if (pokeCount === 3) {
    setMode('cry', 5.2, isGuideActive() ? null : '哇…哇哇…别戳了…');
    audio.playCryWhimper();
    if (guideStep === 1 && !guideLocked) {
      advanceGuideWithFeedback(
        '✓ 逗哭啦！摸摸头就能哄好',
        '小提示：哭的时候再戳第 4 下会掏讨伐棒反击哦',
        1650
      );
    }
  } else if (pokeCount === 2) {
    setMode('idle', 3.0, isGuideActive() ? null : '咿…痒痒的！');
    audio.playLiftSqueak();
    if (guideStep === 1 && !guideLocked) {
      guideSub.textContent = '连点小肚子 3 下试试 (2/3) 咿…痒痒的！';
    }
  } else {
    setMode('idle', 3.2, isGuideActive() ? null : '嗯？');
    audio.playHappyChirp();
    if (guideStep === 1 && !guideLocked) {
      guideSub.textContent = '连点小肚子 3 下试试 (1/3) 嗯？';
    }
  }
});

window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (isDesktop && isPointOnChiikawa(e.clientX, e.clientY)) {
    desktop.showContextMenu();
  }
});

// Quiet, natural drop landing — ZERO speech bubbles, preserves previous calm activity!
function handlePetDropped() {
  state.isDragging = false;
  dragStarted = false;
  pointerDown = false;
  canvasEl.classList.remove('is-lifted');
  triggerSquish(0.42);

  if (guideStep === 2 && !guideLocked) {
    setMode('idle', 999, null);
    advanceGuideWithFeedback('✓ 挪位置超顺滑！', '最后认识一下底部小功能栏…', 950);
    return;
  }

  if (state.powerSave) {
    setMode('sleep', 99999, null);
  } else if (focusRemainingSec > 0) {
    setMode('pomodoro', 60, null);
  } else {
    const resumeMode = modeBeforeDrag || 'idle';
    setMode(resumeMode, Math.max(25, state.modeTimer), null);
  }
}

desktop.onDropped(() => {
  if (state.isDragging) {
    handlePetDropped();
  }
});

desktop.onEdgeTurn((dir) => {
  state.facing = dir < 0 ? -1 : 1;
});

// ─────────────────────────────────────────────────────────────────────────────
// HOVER DOCK (250ms anti-flash delay!), OVERLAYS, FEEDS, DAILY FORTUNE & POMODORO
// ─────────────────────────────────────────────────────────────────────────────
function hasOpenOverlay() {
  return (
    isGuideActive() ||
    !treatMenu.classList.contains('hidden') ||
    !fortuneCard.classList.contains('hidden')
  );
}

function updateOverlayLock() {
  const fortuneOpen = !fortuneCard.classList.contains('hidden');
  const open = isGuideActive() || !treatMenu.classList.contains('hidden') || fortuneOpen;
  stageEl.classList.toggle('has-fortune', fortuneOpen);
  desktop.setOverlayOpen(open);
  if (open && !isGuideActive()) {
    stageEl.classList.add('show-dock');
  }
}

let showDockTimer = null;
let hideDockTimer = null;
desktop.onHoverChange((hovering) => {
  clearTimeout(showDockTimer);
  clearTimeout(hideDockTimer);
  if (isGuideActive()) {
    // Keep dock hidden during Steps 1-3; Step 4 reveals it with a soft highlight ring!
    stageEl.classList.remove('show-dock');
    return;
  }
  const hasPopover =
    !treatMenu.classList.contains('hidden') || !fortuneCard.classList.contains('hidden');
  if (hovering || hasPopover) {
    if (hasPopover) {
      stageEl.classList.add('show-dock');
    } else {
      // Wait 250ms before fading dock in so quick cursor pass-bys never flash UI!
      showDockTimer = setTimeout(() => {
        stageEl.classList.add('show-dock');
      }, 250);
    }
  } else {
    hideDockTimer = setTimeout(() => {
      if (!hasOpenOverlay()) {
        stageEl.classList.remove('show-dock');
      }
    }, 240);
  }
});

function triggerBravePose(line = '呀——!! 粉色讨伐棒出击!') {
  markActivePlay();
  setMode('brave', 4.2, line);
  renderer.spawnBurst('sparkle', 5, state.facing * 24, -64);
  audio.playBraveSqueak();
}

function feedTreat(treatKey) {
  markActivePlay();
  const labels = {
    cake: '草莓奶油蛋糕♪ 嚼嚼…',
    gingerbread: '脆脆姜饼人♪ 嗯！',
    milk: '咕嘟咕嘟…暖呼呼♪',
    ramen: '吸溜吸溜…郎拉面太香了！',
  };
  state.treat = treatKey;
  treatMenu.classList.add('hidden');
  updateOverlayLock();
  setMode('eat', 5.8, labels[treatKey] || '嚼嚼…好吃♪');
  renderer.spawnBurst('heart', 4, 0, -96);
  audio.playMunch();
}

function openDailyFortune(forceRedraw = false) {
  markActivePlay();
  treatMenu.classList.add('hidden');
  const f = getOrDrawDailyFortune(forceRedraw);
  fortuneRank.textContent = f.rank;
  fortuneStamp.textContent = f.stamp;
  fortuneTitle.textContent = f.title;
  fortuneDesc.textContent = f.desc;
  fortuneCard.classList.remove('hidden');
  updateOverlayLock();

  setMode('celebrate', 4.2, null);
  renderer.spawnBurst('sparkle', 7, 0, -104);
  renderer.spawnBurst('heart', 3, 0, -96);
  audio.playChristmasChime();
}

function toggleRoam(forcedValue) {
  markActivePlay();
  state.roamEnabled = typeof forcedValue === 'boolean' ? forcedValue : !state.roamEnabled;
  savePrefs({ roamEnabled: state.roamEnabled });
  syncRoamButtonUI();

  if (state.roamEnabled && !state.powerSave) {
    state.facing = Math.random() > 0.5 ? 1 : -1;
    setMode('walk', 4.5, '偶尔出去逛逛♪');
  } else {
    setMode(state.powerSave ? 'sleep' : 'idle', 45, '乖乖呆在这里♪');
  }
  desktop.syncState({ roam_enabled: state.roamEnabled });
}

function toggleSound(forcedValue) {
  markActivePlay();
  const next = typeof forcedValue === 'boolean' ? forcedValue : !audio.enabled;
  audio.setEnabled(next);
  savePrefs({ soundEnabled: next });
  if (next) audio.playHappyChirp();
  syncSoundButtonUI(next);
  say(next ? '声音打开啦♪' : '已静音', 1400);
  desktop.syncState({ sound_enabled: next });
}

function setPowerSave(enabled) {
  state.powerSave = Boolean(enabled);
  savePrefs({ powerSave: state.powerSave });
  syncRoamButtonUI();
  if (state.powerSave) {
    setMode('sleep', 99999, '省电休眠…zZz');
  } else {
    markActivePlay();
    setMode('idle', 38, '睡醒啦！嗯♪');
    triggerSquish(0.7);
  }
  desktop.syncState({ power_save: state.powerSave });
}

function startFocusPomodoro() {
  markActivePlay();
  if (focusRemainingSec > 0) {
    stopFocusPomodoro(false);
    return;
  }
  if (state.powerSave) setPowerSave(false);
  focusRemainingSec = 25 * 60;
  focusPill.classList.remove('hidden');
  stageEl.classList.add('is-focusing');
  btnFocus.classList.add('is-active');
  desktop.syncState({ focus_active: true });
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
  stageEl.classList.remove('is-focusing');
  btnFocus.classList.remove('is-active');
  desktop.syncState({ focus_active: false });
  if (completed) {
    markActivePlay();
    setMode('celebrate', 5.2, '打工完成！辛苦啦♪');
    renderer.spawnBurst('sparkle', 8, 0, -104);
    renderer.spawnBurst('heart', 5, 0, -96);
    audio.playChristmasChime();
  } else {
    setMode('idle', 38, '休息一下吧♪');
  }
}

function updateFocusText() {
  const m = Math.floor(focusRemainingSec / 60);
  const s = focusRemainingSec % 60;
  focusTimeEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Dock & Popover Listeners
btnBrave.addEventListener('click', () => triggerBravePose());
btnTreat.addEventListener('click', () => {
  markActivePlay();
  fortuneCard.classList.add('hidden');
  treatMenu.classList.toggle('hidden');
  updateOverlayLock();
});
treatMenu.querySelectorAll('.treat-item').forEach((btn) => {
  btn.addEventListener('click', () => feedTreat(btn.dataset.treat));
});
btnFortune.addEventListener('click', () => openDailyFortune(false));
btnFortuneRedraw.addEventListener('click', () => openDailyFortune(true));
const closeFortune = (e) => {
  e.preventDefault();
  e.stopPropagation();
  fortuneCard.classList.add('hidden');
  updateOverlayLock();
};
btnFortuneClose.addEventListener('pointerdown', closeFortune);
btnFortuneClose.addEventListener('click', closeFortune);
btnRoam.addEventListener('click', () => toggleRoam());
btnFocus.addEventListener('click', startFocusPomodoro);
const closeFocus = (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (focusRemainingSec > 0) {
    stopFocusPomodoro(false);
  }
};
btnFocusStop.addEventListener('pointerdown', closeFocus);
btnFocusStop.addEventListener('click', closeFocus);
btnSound.addEventListener('click', () => toggleSound());

// Onboarding buttons (pointerdown + click for instant single-tap response!)
const handleGuideSkip = (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (isGuideActive()) finishOnboarding(false);
};
const handleGuideDone = (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (isGuideActive()) finishOnboarding(true);
};
btnGuideSkip.addEventListener('pointerdown', handleGuideSkip);
btnGuideSkip.addEventListener('click', handleGuideSkip);
btnGuideDone.addEventListener('pointerdown', handleGuideDone);
btnGuideDone.addEventListener('click', handleGuideDone);

// System Tray & Right-Click Menu Commands
desktop.onCommand((cmd, payload) => {
  switch (cmd) {
    case 'pose': {
      markActivePlay();
      const p = String(payload || 'idle');
      if (state.powerSave && p !== 'sleep') setPowerSave(false);
      if (p === 'happy') {
        setMode('happy', 5.0, '好开心呀♪');
        renderer.spawnBurst('heart', 4, 0, -98);
        audio.playHappyChirp();
      } else if (p === 'pochette') {
        setMode('pochette', 45, '背上最喜欢的小熊包♪');
        renderer.spawnBurst('sparkle', 4, 0, -94);
        audio.playHappyChirp();
      } else if (p === 'study') {
        setMode('study', 55, '嗯…认真复习除草检定5级！');
      } else if (p === 'sleep') {
        setMode('sleep', 75, '呼…打个小盹 zZz');
      } else if (p === 'cry') {
        setMode('cry', 5.0, '哇…哇哇…好委屈…');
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
    case 'guide':
      startOnboarding();
      break;
    case 'lock-changed':
      if (payload) {
        stageEl.classList.remove('show-dock');
        treatMenu.classList.add('hidden');
        fortuneCard.classList.add('hidden');
      }
      say(payload ? '穿透锁定中（托盘解锁）' : '解除锁定啦♪', 1800);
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

function tick(now) {
  requestAnimationFrame(tick);

  if (document.hidden) {
    lastFrameMs = now;
    return;
  }

  const isActive =
    !state.powerSave &&
    (Boolean(state.guideTarget) ||
      state.mode === 'walk' ||
      state.mode === 'cry' ||
      state.mode === 'brave' ||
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

  // Natural zero-jitter eye blinking during calm idle
  if (state.mode === 'idle' && !state.isDragging) {
    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0) {
      if (state.isBlinking) {
        state.isBlinking = false;
        state.blinkTimer = 3.0 + Math.random() * 3.5;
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

  // Slow, unobtrusive autonomous transitions (paused while onboarding is open!)
  if (!isGuideActive() && !state.isDragging && state.mode !== 'pomodoro' && !state.powerSave) {
    state.modeTimer -= dt;
    if (state.modeTimer <= 0) {
      pickNextQuietMode();
    }
  }

  renderer.updateParticles(dt, state);
  renderer.render(state);
}

// Automatically greet brand-new users with the 10-second interactive micro-onboarding once!
try {
  if (!localStorage.getItem(ONBOARDING_KEY)) {
    setTimeout(() => {
      if (!state.powerSave) startOnboarding();
    }, 550);
  }
} catch {
  // ignore
}

requestAnimationFrame(tick);
