import './styles.css';
import { applyDomI18n, getLang, setLang, t } from './i18n.js';
import { ChiikawaRenderer } from './pet/ChiikawaRenderer.js';
import { DeskStage } from './pet/DeskStage.js';
import { getOrDrawDailyFortune } from './pet/fortunes.js';
import {
  addTodayTodo,
  deleteTodayTodo,
  flushWorkerStats,
  getDiarySummary,
  getOffworkStatus,
  loadTodayTodos,
  recordDiaryEvent,
  recordWorkerClick,
  recordWorkerKey,
  toggleTodayTodo,
  touchDiaryToday,
} from './pet/diary.js';
import {
  APP_VERSION,
  detectStartupExperience,
  getLatestRelease,
  markCurrentVersionSeen,
} from './pet/releases.js';
import {
  checkForAppUpdate,
  getCachedUpdateInfo,
  RELEASES_PAGE_URL,
} from './pet/updateChecker.js';
import {
  DECIDE_PRESETS,
  loadDecideCustom,
  parseDecideOptions,
  saveDecideCustom,
} from './pet/decideCard.js';
import { createRemindersController } from './pet/reminders.js';
import {
  XMAS_ROAM_THEMES,
  XMAS_SPRITES,
  buildGlobeFlurryHtml,
  buildSnowLayerHtml,
  buildSnowMoundSvg,
  getChristmasCountdown,
  hasOpenedTodayAdvent,
  loadAdventState,
  normalizeXmasRoamTheme,
  unwrapTodayAdventGift,
} from './pet/christmas.js';
import { PetAudio } from './pet/audio.js';
import { createDesktopBridge } from './desktopBridge.js';

const desktop = createDesktopBridge();
const isDesktop = desktop.isDesktop;
if (isDesktop) {
  document.documentElement.classList.add('is-desktop');
  document.body.classList.add('is-desktop');
}

const viewParam =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('view')
    : null;

if (viewParam === 'panel') {
  import('./panelView.js').then((m) => m.initPanelView(desktop));
} else if (viewParam === 'ambient') {
  import('./ambientView.js').then((m) => m.initAmbientView());
} else {
  initPetApp();
}

function initPetApp() {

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
touchDiaryToday();

// DOM elements
const stageEl = document.getElementById('pet-stage');
const petVisualEl = document.getElementById('pet-visual');
const deskStageRoot = document.getElementById('desk-stage-root');
const canvasEl = document.getElementById('pet-canvas');
const bubbleEl = document.getElementById('speech-bubble');
const fortuneCard = document.getElementById('fortune-card');
const fortuneRank = document.getElementById('fortune-rank');
const fortuneStamp = document.getElementById('fortune-stamp');
const fortuneTitle = document.getElementById('fortune-title');
const fortuneDesc = document.getElementById('fortune-desc');
const fortuneTip = document.getElementById('fortune-tip');
const btnFortuneClose = document.getElementById('btn-fortune-close');
const btnFortuneRedraw = document.getElementById('btn-fortune-redraw');

const diaryCard = document.getElementById('diary-card');
const tabDiaryStats = document.getElementById('tab-diary-stats');
const tabDiaryTodos = document.getElementById('tab-diary-todos');
const todoCountBadge = document.getElementById('todo-count-badge');
const diaryPaneStats = document.getElementById('diary-pane-stats');
const diaryPaneTodos = document.getElementById('diary-pane-todos');
const diaryTopTitle = document.getElementById('diary-top-title');
const dsDays = document.getElementById('ds-days');
const dsPets = document.getElementById('ds-pets');
const dsTreats = document.getElementById('ds-treats');
const dsWork = document.getElementById('ds-work');
const dsKeys = document.getElementById('ds-keys');
const dsClicks = document.getElementById('ds-clicks');
const dsApm = document.getElementById('ds-apm');
const diaryOffwork = document.getElementById('diary-offwork');
const diaryBadges = document.getElementById('diary-badges');
const diaryBadgeHint = document.getElementById('diary-badge-hint');
const btnDiaryClose = document.getElementById('btn-diary-close');

const todoListEl = document.getElementById('todo-list');
const todoForm = document.getElementById('todo-form');
const todoInput = document.getElementById('todo-input');
const todoFullHint = document.getElementById('todo-full-hint');

const decideCard = document.getElementById('decide-card');
const btnDecideClose = document.getElementById('btn-decide-close');
const decideInput = document.getElementById('decide-input');
const decideResult = document.getElementById('decide-result');
const btnDecideSpin = document.getElementById('btn-decide-spin');

const offworkCard = document.getElementById('offwork-card');
const offworkInput = document.getElementById('offwork-input');
const offworkStatus = document.getElementById('offwork-status');
const btnOffworkClose = document.getElementById('btn-offwork-close');
const btnOffworkSave = document.getElementById('btn-offwork-save');
const btnOffworkClear = document.getElementById('btn-offwork-clear');

const weedPill = document.getElementById('weed-pill');
const weedProgressEl = document.getElementById('weed-progress');
const btnWeedStop = document.getElementById('btn-weed-stop');

const focusPill = document.getElementById('focus-pill');
const focusDot = document.getElementById('focus-dot');
const focusTimeEl = document.getElementById('focus-time');
const btnFocusToggle = document.getElementById('btn-focus-toggle');
const btnFocusStop = document.getElementById('btn-focus-stop');

const guideCard = document.getElementById('guide-card');
const guideDots = document.getElementById('guide-dots');
const guideSlimText = document.getElementById('guide-slim-text');
const guideTitle = document.getElementById('guide-title');
const guideSub = document.getElementById('guide-sub');
const btnGuideSkip = document.getElementById('btn-guide-skip');
const btnGuideNext = document.getElementById('btn-guide-next');
const btnGuideDone = document.getElementById('btn-guide-done');

// Grouped dock & popovers (5-button everyday / 4-button pure Christmas!)
const playMenu = document.getElementById('play-menu');
const treatMenu = document.getElementById('treat-menu');
const xmasGiftMenu = document.getElementById('xmas-gift-menu');
const toolsMenu = document.getElementById('tools-menu');
const prefsMenu = document.getElementById('prefs-menu');

const btnDockPlay = document.getElementById('btn-dock-play');
const btnDockTreat = document.getElementById('btn-dock-treat');
const btnDockTools = document.getElementById('btn-dock-tools');
const btnDockDiary = document.getElementById('btn-dock-diary');
const btnDockPrefs = document.getElementById('btn-dock-prefs');

const treatMenuLabel = document.getElementById('treat-menu-label');
const treatNormalGrid = document.getElementById('treat-normal-grid');
const treatXmasGrid = document.getElementById('treat-xmas-grid');

const xmasGiftBadge = document.getElementById('xmas-gift-badge');
const xmasGiftGreeting = document.getElementById('xmas-gift-greeting');
const xmasGiftCount = document.getElementById('xmas-gift-count');
const btnXmasGiftUnwrap = document.getElementById('btn-xmas-gift-unwrap');
const btnXmasGiftTrio = document.getElementById('btn-xmas-gift-trio');

const prefsMenuLabel = document.getElementById('prefs-menu-label');
const prefsNormalSection = document.getElementById('prefs-normal-section');
const prefsXmasSection = document.getElementById('prefs-xmas-section');
const btnXmasPrefAmbient = document.getElementById('btn-xmas-pref-ambient');
const btnXmasPrefSound = document.getElementById('btn-xmas-pref-sound');
const iconXmasPrefSound = document.getElementById('icon-xmas-pref-sound');
const lblXmasPrefSound = document.getElementById('lbl-xmas-pref-sound');
const btnXmasPrefSize = document.getElementById('btn-xmas-pref-size');
const badgeXmasPrefSize = document.getElementById('badge-xmas-pref-size');
const btnXmasPrefOpacity = document.getElementById('btn-xmas-pref-opacity');
const badgeXmasPrefOpacity = document.getElementById('badge-xmas-pref-opacity');
const btnXmasPrefRoam = document.getElementById('btn-xmas-pref-roam');
const badgeXmasPrefRoam = document.getElementById('badge-xmas-pref-roam');
const btnXmasPrefLock = document.getElementById('btn-xmas-pref-lock');
const badgeXmasPrefLock = document.getElementById('badge-xmas-pref-lock');
const btnXmasExit = document.getElementById('btn-xmas-exit');

const toolsFocusIdle = document.getElementById('tools-focus-idle');
const toolsFocusRunning = document.getElementById('tools-focus-running');
const btnToolsPause = document.getElementById('btn-tools-pause');
const btnToolsStop = document.getElementById('btn-tools-stop');
const btnToolsAmbience = document.getElementById('btn-tools-ambience');
const badgeToolsAmbience = document.getElementById('badge-tools-ambience');
const btnToolsWater = document.getElementById('btn-tools-water');
const badgeToolsWater = document.getElementById('badge-tools-water');
const btnToolsOffwork = document.getElementById('btn-tools-offwork');
const badgeToolsOffwork = document.getElementById('badge-tools-offwork');

const btnPrefRoam = document.getElementById('btn-pref-roam');
const iconPrefRoam = document.getElementById('icon-pref-roam');
const lblPrefRoam = document.getElementById('lbl-pref-roam');
const btnPrefSound = document.getElementById('btn-pref-sound');
const iconPrefSound = document.getElementById('icon-pref-sound');
const lblPrefSound = document.getElementById('lbl-pref-sound');
const btnPrefPower = document.getElementById('btn-pref-power');
const lblPrefPower = document.getElementById('lbl-pref-power');
const btnPrefGuide = document.getElementById('btn-pref-guide');
const btnPrefVersion = document.getElementById('btn-pref-version');
const btnPrefSize = document.getElementById('btn-pref-size');
const badgePrefSize = document.getElementById('badge-pref-size');
const btnPrefKeySound = document.getElementById('btn-pref-keysound');
const badgePrefKeySound = document.getElementById('badge-pref-keysound');
const btnPrefOpacity = document.getElementById('btn-pref-opacity');
const badgePrefOpacity = document.getElementById('badge-pref-opacity');
const btnPrefLock = document.getElementById('btn-pref-lock');
const badgePrefLock = document.getElementById('badge-pref-lock');
const btnPrefLang = document.getElementById('btn-pref-lang');
const badgePrefLang = document.getElementById('badge-pref-lang');
const btnPrefUpdate = document.getElementById('btn-pref-update');
const badgePrefUpdate = document.getElementById('badge-pref-update');
const btnPrefInputPerm = document.getElementById('btn-pref-input-perm');
const badgePrefInputPerm = document.getElementById('badge-pref-input-perm');
const prefPermHelp = document.getElementById('pref-perm-help');
const btnPrefRestart = document.getElementById('btn-pref-restart');

const btnToggleDesk = document.getElementById('btn-toggle-desk');
const playMenuLabel = document.getElementById('play-menu-label');
const playRoamSection = document.getElementById('play-roam-section');
const playDeskSection = document.getElementById('play-desk-section');
const playXmasBar = document.getElementById('play-xmas-bar');
const playXmasSpecial = document.getElementById('play-xmas-special');
const xmasSpRoam = document.getElementById('xmas-sp-roam');
const xmasSpDesk = document.getElementById('xmas-sp-desk');
const btnXmasSpSnowy = document.getElementById('btn-xmas-sp-snowy');
const btnXmasSpGlobe = document.getElementById('btn-xmas-sp-globe');
const btnXmasSpCameo = document.getElementById('btn-xmas-sp-cameo');
const btnXmasSpSleep = document.getElementById('btn-xmas-sp-sleep');
const btnXmasSpWalk = document.getElementById('btn-xmas-sp-walk');
const btnXmasSpTrio = document.getElementById('btn-xmas-sp-trio');
const btnXmasSpHandoff = document.getElementById('btn-xmas-sp-handoff');
const btnXmasSpDeskTrio = document.getElementById('btn-xmas-sp-desk-trio');
const btnXmasSpFish = document.getElementById('btn-xmas-sp-fish');
const btnXmasSpTea = document.getElementById('btn-xmas-sp-tea');
const roamXmasStage = document.getElementById('roam-xmas-stage');
const roamGlobeGlass = document.getElementById('roam-globe-glass');
const roamXmasLights = document.getElementById('roam-xmas-lights');
const roamXmasSnow = document.getElementById('roam-xmas-snow');
const xmasGiftPill = document.getElementById('xmas-gift-pill');
const btnXmasEnter = document.getElementById('btn-xmas-enter');

const whatsnewCard = document.getElementById('whatsnew-card');
const wnBadge = document.getElementById('wn-badge');
const wnSub = document.getElementById('wn-sub');
const wnPageTitle = document.getElementById('wn-page-title');
const wnList = document.getElementById('wn-list');
const wnTryRow = document.getElementById('wn-try-row');
const wnDots = document.getElementById('wn-dots');
const btnWnClose = document.getElementById('btn-wn-close');
const btnWnPrev = document.getElementById('btn-wn-prev');
const btnWnNext = document.getElementById('btn-wn-next');

if (btnPrefVersion) {
  btnPrefVersion.textContent = `v${APP_VERSION} ✨`;
}

let wakeRenderLoop = () => {};

const renderer = new ChiikawaRenderer(canvasEl, {
  onWake: () => wakeRenderLoop(),
});
const audio = new PetAudio(); // Default MUTED on fresh install!

// ─────────────────────────────────────────────────────────────────────────────
// CHIIKAWA PET STATE MACHINE
// Principle: "Calm & unobtrusive when left alone; rich & lively when actively played with"
// ─────────────────────────────────────────────────────────────────────────────
const LONG_IDLE_AFTER_SEC = 540; // After 9 min untouched -> ultra-slow serene rhythm (3–5 min per pose)

const state = {
  time: 0,
  mode: 'idle', // idle | walk | study | sleep | pochette | happy | pet | cry | brave | eat | celebrate | pomodoro
  modeTimer: 38,
  facing: -1,
  skinIndex: 0,
  roamEnabled: prefs.roamEnabled !== false,
  powerSave: Boolean(prefs.powerSave),
  locked: false,
  waterReminder: Boolean(prefs.waterReminder),
  offworkTime: prefs.offworkTime || null,
  sizeKey: prefs.sizeKey || 'medium',
  opacityLevel: prefs.opacityLevel || '100',
  keySoundEnabled: Boolean(prefs.keySoundEnabled),
  deskMode: Boolean(prefs.deskMode),
  deskChar: prefs.deskChar || 'chiikawa',
  christmasMode: Boolean(prefs.christmasMode),
  xmasRoamTheme: normalizeXmasRoamTheme(prefs.xmasRoamTheme || 'snowy'),
  xmasAmbientOverlay: Boolean(prefs.xmasAmbientOverlay),
  isDragging: false,
  guideTarget: null, // 'head' | 'belly' | null
  weeds: [], // active grass tufts for "🌿 一起拔草解压"
  pullLean: 0, // temporary lean toward weed being tugged (-1..1)
  cameo: null, // active visiting friend: { who: 'hachiware'|'usagi', elapsed, duration }
  treat: 'cake',
  eatQuiet: false, // true = silent automatic snacking; false = user-fed lively munching
  isLateNight: false,
  petLevel: 1,
  isBlinking: false,
  blinkTimer: 3.4,
  doubleBlinkPhase: 0, // 0=normal, 1=1st blink, 2=brief open, 3=2nd blink
  squish: 0,
  squishPhase: 0,
  talking: false,
  lastActivePlaySec: 0,
};

function markActivePlay() {
  state.lastActivePlaySec = state.time;
  wakeRenderLoop();
}

let lastWaterRemindMs = Date.now();
let activeExternalCard = ''; // '' | 'fortune' | 'diary' | 'decide' | 'offwork'
let inputPermGranted = true;
let deskBurstTimer = null;
let updateInfo = getCachedUpdateInfo();

function applyOpacityUI(level) {
  const norm = level === '80' || level === '60' ? level : '100';
  state.opacityLevel = norm;
  const val = norm === '60' ? '0.6' : norm === '80' ? '0.8' : '1';
  stageEl.style.setProperty('--pet-opacity', val);
  savePrefs({ opacityLevel: norm });
}

const deskStage = new DeskStage(deskStageRoot, {
  onSpawnBurst: (kind, count, ox, oy) => {
    renderer.spawnBurst(kind, count, ox, oy);
    wakeRenderLoop();
  },
  onSay: (text, ms) => say(text, ms),
  onSound: (kind) => {
    if (kind === 'chime') audio.playHappyChime();
    else if (kind === 'squeak') audio.playLiftSqueak();
    else if (kind === 'munch') audio.playMunch();
    else audio.playHappyChirp();
  },
  onCharChanged: (nextId) => {
    state.deskChar = nextId;
    savePrefs({ deskChar: nextId });
    desktop.syncState({ desk_char: nextId });
    syncDockStateUI();
  },
  onKeyMetric: (zone, apmNow) => {
    audio.playKeyClick(zone);
    const res = recordWorkerKey(apmNow);
    if (res.unlockedTyperBadge) {
      deskStage.triggerCheer('🏆 解锁勋章：⌨️ 键盘冒烟打工人！', '1000键!');
      audio.playBadgeFanfare();
    } else if (res.hitMilestone) {
      deskStage.triggerCheer(`🔥 今日敲满 ${res.hitMilestone} 键啦！辛苦啦♪`, `${res.hitMilestone}键!`);
      audio.playHappyChime();
    }
  },
  onMouseMetric: () => {
    recordWorkerClick();
  },
  onTreeClick: (isLit) => {
    markActivePlay();
    if (isLit) {
      audio.playTreeMusicBox();
      renderer.spawnBurst('sparkle', 6, -42, -92);
      say('🎄 圣诞树小星星亮起来啦♪', 1800);
    } else {
      say('🎄 轻轻调暗圣诞树灯啦', 1400);
    }
  },
  onCocoaClick: () => {
    markActivePlay();
    audio.playJingleBell();
    renderer.spawnBurst('heart', 4, 48, -76);
    say('☕ 棉花糖热可可暖乎乎的～配姜饼人超香♪', 2000);
  },
  getOsIdleSecs: isDesktop ? () => desktop.getSystemIdleSecs() : null,
});

const reminders = createRemindersController({
  getState: () => state,
  onFocusStart: (mins, text) => {
    focusDot.classList.remove('is-paused');
    focusPill.classList.remove('hidden');
    focusTimeEl.textContent = text;
    stageEl.classList.add('is-focusing');
    syncDockStateUI();
    desktop.syncState({ focus_active: true });
    if (state.deskMode) {
      deskStage.setFocusActive(true);
      say(`一起打工 ${mins} 分钟！嗯！`, 2200);
    } else {
      setMode('pomodoro', 9999, `一起打工 ${mins} 分钟！嗯！`);
    }
    audio.playHappyChirp();
  },
  onFocusTick: (_sec, text) => {
    focusTimeEl.textContent = text;
  },
  onFocusPauseChange: (paused) => {
    focusDot.classList.toggle('is-paused', paused);
    focusTimeEl.textContent = `${paused ? '⏸ ' : ''}${reminders.formatMmSs(reminders.getFocusRemaining())}`;
    syncDockStateUI();
    if (state.deskMode) {
      deskStage.setFocusActive(!paused);
      say(paused ? '⏸ 暂停歇一会儿♪' : '▶ 继续一起打工！', 1800);
    } else {
      setMode(paused ? 'idle' : 'pomodoro', 9999, paused ? '⏸ 暂停歇一会儿♪' : '▶ 继续一起打工！');
    }
  },
  onFocusStop: (completed) => {
    focusDot.classList.remove('is-paused');
    focusPill.classList.add('hidden');
    stageEl.classList.remove('is-focusing');
    syncDockStateUI();
    desktop.syncState({ focus_active: false });
    if (state.deskMode) {
      deskStage.setFocusActive(false);
    }
    if (completed) {
      markActivePlay();
      trackDiary('focusSessions', 1);
      if (state.deskMode) {
        deskStage.triggerCheer('打工完成！辛苦啦♪', '完成!');
      } else {
        setMode('celebrate', 5.2, '打工完成！辛苦啦♪');
        renderer.spawnBurst('sparkle', 8, 0, -104);
        renderer.spawnBurst('heart', 5, 0, -96);
      }
      audio.playHappyChime();
    } else if (state.deskMode) {
      say('休息一下吧♪', 1600);
    } else {
      setMode('idle', 38, '休息一下吧♪');
    }
  },
  onWaterReminder: () => {
    lastWaterRemindMs = Date.now();
    if (isGuideActive() || state.weeds.length > 0) return;
    if (state.deskMode) {
      deskStage.triggerTeaBreak(false);
      say('💧 喝口水、远眺休息 20 秒吧♪', 2800);
    } else {
      state.treat = 'milk';
      state.eatQuiet = false;
      setMode('eat', 6.0, '💧 喝口水、远眺休息 20 秒吧♪');
    }
    audio.playHappyChirp();
  },
  onOffworkReached: () => {
    if (state.deskMode) {
      deskStage.triggerOffworkKick(false);
      say('🎉 到点下班啦！蹬桌下班!!', 3200);
    } else {
      setMode('celebrate', 6.5, '🎉 到点下班啦！今天辛苦啦♪');
      renderer.spawnBurst('sparkle', 8, 0, -104);
      renderer.spawnBurst('heart', 6, 0, -96);
      audio.playHappyChime();
    }
  },
});

function celebratePet(speech = null, durationSec = 3.6, callout = '') {
  if (state.deskMode) {
    deskStage.triggerCheer(speech, callout);
  } else {
    setMode('celebrate', durationSec, speech);
    renderer.spawnBurst('sparkle', 6, 0, -104);
    renderer.spawnBurst('heart', 4, 0, -96);
  }
}

function setDeskMode(enabled, playEntrance = true, notifyRust = true) {
  state.deskMode = Boolean(enabled);
  savePrefs({ deskMode: state.deskMode });
  stageEl.classList.toggle('is-desk-mode', state.deskMode);

  if (state.deskMode) {
    stopWeedingGame(false);
    if (state.mode === 'walk') {
      state.mode = 'idle';
    }
    syncRustWalk();
    petVisualEl?.classList.add('hidden');
    deskStage.powerSave = state.powerSave;
    deskStage.focusActive = reminders.isFocusing() && !reminders.isFocusPaused();
    deskStage.activate(state.deskChar, playEntrance);
    if (notifyRust) {
      desktop.setDeskMode(true, state.deskChar);
      setTimeout(() => deskStage._syncScale(), 140);
      setTimeout(() => deskStage._syncScale(), 320);
    }
    if (isDesktop) {
      desktop.getInputStatus().then((granted) => {
        inputPermGranted = Boolean(granted);
        syncDockStateUI();
      });
    }
  } else {
    clearTimeout(deskBurstTimer);
    deskStage.deactivate();
    petVisualEl?.classList.remove('hidden');
    if (notifyRust) {
      desktop.setDeskMode(false, state.deskChar);
    }
    wakeRenderLoop();
  }
  applyChristmasUI();
  syncDockStateUI();
}

function triggerDeskTypingBurst() {
  if (!state.deskMode) return;
  clearTimeout(deskBurstTimer);
  deskStage._sweatCooldownUntilMs = 0; // Allow demo burst to always showcase the cute brief sweat!
  const seq = [
    ['A', 'left'],
    ['S', 'left'],
    ['J', 'right'],
    ['D', 'left'],
    ['K', 'right'],
    ['SPACE', 'mid'],
    ['E', 'left'],
    ['I', 'right'],
    ['F', 'left'],
    ['L', 'right'],
    ['W', 'left'],
    ['↵', 'right'],
    ['G', 'mid'],
    ['O', 'right'],
    ['R', 'left'],
    ['U', 'right'],
  ];
  let idx = 0;
  const step = () => {
    if (!state.deskMode || idx >= seq.length) return;
    const [k, z] = seq[idx++];
    deskStage.handleKeyPress(k, z);
    deskBurstTimer = setTimeout(step, 78);
  };
  step();
}

const SIZE_LABELS = {
  small: '迷你 (小)',
  medium: '经典 (中)',
  large: '大号 (大)',
};

const SIZE_SHORT_LABELS = {
  small: '迷你',
  medium: '经典',
  large: '大号',
};

const AMBIENCE_LABELS = {
  off: '关',
  rain: '🌧️ 细雨',
  fire: '🔥 壁炉',
};

function trackDiary(field, amount = 1) {
  const { newlyUnlocked } = recordDiaryEvent(field, amount);
  if (newlyUnlocked && newlyUnlocked.length > 0) {
    const badge = newlyUnlocked[0];
    setTimeout(() => {
      if (isGuideActive()) return;
      renderer.spawnBurst('sparkle', 7, 0, -106);
      renderer.spawnBurst('heart', 4, 0, -98);
      audio.playBadgeFanfare();
      say(`🏆 解锁徽章：${badge.label}！`, 2600);
    }, 650);
  }
}

function getWaterRemainingLabel() {
  if (!state.waterReminder) return '关';
  const remainMs = Math.max(0, 45 * 60 * 1000 - (Date.now() - lastWaterRemindMs));
  const mins = Math.max(1, Math.ceil(remainMs / 60000));
  return `${mins}分后`;
}

function syncDockStateUI() {
  const isXmas = Boolean(state.christmasMode);

  // Dock button open/active/dot indicators & contextual titles
  btnDockPlay.classList.toggle('is-open', !playMenu.classList.contains('hidden'));
  btnDockTreat.classList.toggle('is-open', !treatMenu.classList.contains('hidden'));
  btnDockTools.classList.toggle('is-open', !toolsMenu.classList.contains('hidden'));
  btnDockTools.classList.toggle('is-active', reminders.isFocusing());
  const ambMode = audio.getAmbience();
  btnDockTools.classList.toggle(
    'has-dot',
    Boolean(state.waterReminder || state.offworkTime || ambMode !== 'off')
  );
  btnDockDiary.classList.toggle(
    'is-open',
    isXmas
      ? Boolean(xmasGiftMenu && !xmasGiftMenu.classList.contains('hidden'))
      : activeExternalCard === 'diary' || !diaryCard.classList.contains('hidden')
  );
  btnDockDiary.classList.toggle('has-dot', isXmas && !hasOpenedTodayAdvent());
  btnDockPrefs.classList.toggle('is-open', !prefsMenu.classList.contains('hidden'));
  btnDockPrefs.classList.toggle(
    'has-dot',
    !isXmas && Boolean(state.powerSave || updateInfo?.hasUpdate)
  );

  btnDockPlay.title = t(isXmas ? '🎄 圣诞互动与场景' : '玩耍：拔草 / 喊小伙伴 / 做决定 / 抽签');
  btnDockTreat.title = t(isXmas ? '🍪 圣诞冬日茶点' : '投喂零食');
  btnDockDiary.title = t(isXmas ? '🎁 圣诞礼盒与合影' : '陪伴小本本 & 今日小事');
  btnDockPrefs.title = t(isXmas ? '⭐ 圣诞设置' : '常用开关与大小');

  // Tools popover: Focus running vs idle + Ambience + Live Water / Off-work countdown pills
  const focusing = reminders.isFocusing();
  toolsFocusIdle.classList.toggle('hidden', focusing);
  toolsFocusRunning.classList.toggle('hidden', !focusing);
  if (focusing) {
    btnToolsPause.textContent = t(reminders.isFocusPaused() ? '▶ 继续专注' : '⏸ 暂停专注');
  }
  btnToolsAmbience.classList.toggle('is-on', ambMode !== 'off');
  badgeToolsAmbience.textContent = t(AMBIENCE_LABELS[ambMode] || '关');

  btnToolsWater.classList.toggle('is-on', state.waterReminder);
  badgeToolsWater.textContent = t(getWaterRemainingLabel());

  const ow = getOffworkStatus(state.offworkTime);
  btnToolsOffwork.classList.toggle('is-on', Boolean(state.offworkTime));
  badgeToolsOffwork.textContent = t(ow ? ow.shortText : '未设');

  // Prefs popover: Roam / Sound / Power-save / Size / Language switches
  const roamOn = state.roamEnabled && !state.powerSave;
  btnPrefRoam.classList.toggle('is-on', roamOn);
  iconPrefRoam.textContent = state.roamEnabled ? '🐾' : '🏠';
  lblPrefRoam.textContent = t(state.roamEnabled ? '自由漫步' : '安静蹲角');

  const soundOn = audio.enabled;
  btnPrefSound.classList.toggle('is-on', soundOn);
  iconPrefSound.textContent = soundOn ? '🔊' : '🔇';
  lblPrefSound.textContent = t(soundOn ? '声音已开' : '已静音');

  btnPrefPower.classList.toggle('is-on', state.powerSave);
  lblPrefPower.textContent = t(state.powerSave ? '省电中' : '省电休眠');

  badgePrefSize.textContent = t(SIZE_SHORT_LABELS[state.sizeKey] || SIZE_SHORT_LABELS.medium);
  stageEl.classList.toggle('is-size-small', state.sizeKey === 'small');

  if (btnPrefKeySound && badgePrefKeySound) {
    btnPrefKeySound.classList.toggle('is-on', audio.keySoundEnabled);
    badgePrefKeySound.textContent = t(audio.keySoundEnabled ? '已开' : '关');
  }
  if (btnPrefOpacity && badgePrefOpacity) {
    const isDimmed = state.opacityLevel !== '100';
    btnPrefOpacity.classList.toggle('is-on', isDimmed);
    badgePrefOpacity.textContent = `${state.opacityLevel}%`;
  }
  if (btnPrefLock && badgePrefLock) {
    btnPrefLock.classList.toggle('is-on', state.locked);
    badgePrefLock.textContent = t(state.locked ? '已锁' : '关');
  }
  if (btnPrefUpdate && badgePrefUpdate) {
    const hasUpd = Boolean(updateInfo?.hasUpdate);
    btnPrefUpdate.classList.toggle('has-update', hasUpd);
    btnPrefVersion?.classList.toggle('has-update', hasUpd);
    badgePrefUpdate.textContent = hasUpd
      ? `v${updateInfo.latestVersion}`
      : `v${APP_VERSION}`;
  }

  if (btnPrefLang && badgePrefLang) {
    const isTw = getLang() === 'zh-TW';
    btnPrefLang.classList.toggle('is-on', isTw);
    badgePrefLang.textContent = isTw ? '繁體' : '简体';
  }

  // Pure Christmas Special Edition vs Classic Everyday Play / Treat / Gift / Prefs Popovers
  const rt = normalizeXmasRoamTheme(state.xmasRoamTheme);
  if (btnToggleDesk && playRoamSection && playDeskSection) {
    btnToggleDesk.classList.toggle('is-desk', state.deskMode);
    if (isXmas) {
      btnToggleDesk.textContent = t(state.deskMode ? '🐾 自由漫步' : '⌨️ 圣诞工位');
      playMenuLabel.textContent = t(state.deskMode ? '🎀 圣诞工位' : '🎄 圣诞互动');
      playRoamSection.classList.add('hidden');
      playDeskSection.classList.add('hidden');
      playXmasBar?.classList.add('hidden');
      playXmasSpecial?.classList.remove('hidden');
      xmasSpRoam?.classList.toggle('hidden', state.deskMode);
      xmasSpDesk?.classList.toggle('hidden', !state.deskMode);
      btnXmasSpSnowy?.classList.toggle('is-on', rt === 'snowy');
      btnXmasSpGlobe?.classList.toggle('is-on', rt === 'globe');
    } else {
      btnToggleDesk.textContent = t(state.deskMode ? '🐾 自由漫步' : '⌨️ 工位模式');
      const deskLabel =
        state.deskChar === 'hachiware'
          ? '⌨️ 小八工位'
          : state.deskChar === 'usagi'
            ? '⌨️ 乌萨奇工位'
            : '⌨️ 吉伊工位';
      playMenuLabel.textContent = t(state.deskMode ? deskLabel : '🎮 和吉伊玩');
      playRoamSection.classList.toggle('hidden', state.deskMode);
      playDeskSection.classList.toggle('hidden', !state.deskMode);
      playXmasBar?.classList.remove('hidden');
      playXmasSpecial?.classList.add('hidden');
    }
  }

  // Treat Popover: Pure Winter Christmas Treats vs Everyday Snacks
  if (treatMenuLabel && treatNormalGrid && treatXmasGrid) {
    treatMenuLabel.textContent = t(isXmas ? '🍪 圣诞冬日茶点' : '🍰 投喂零食');
    treatNormalGrid.classList.toggle('hidden', isXmas);
    treatXmasGrid.classList.toggle('hidden', !isXmas);
  }

  // Pure Christmas Gift Box Popover (#xmas-gift-menu)
  if (xmasGiftMenu) {
    const cd = getChristmasCountdown();
    const adv = loadAdventState();
    const openedToday = hasOpenedTodayAdvent();
    if (xmasGiftBadge) xmasGiftBadge.textContent = t(cd.badge);
    if (xmasGiftGreeting) xmasGiftGreeting.textContent = t(`🎄 ${cd.label}`);
    if (xmasGiftCount) {
      xmasGiftCount.textContent = t(
        adv.lastItem && adv.openedDates.length > 0
          ? `已拆 ${adv.openedDates.length} 次 · ${adv.lastItem}`
          : `已拆圣诞惊喜：${adv.openedDates.length} 次`
      );
    }
    if (btnXmasGiftUnwrap) {
      btnXmasGiftUnwrap.textContent = t(
        openedToday ? '🎁 再看今日圣诞惊喜' : '🎁 拆今日圣诞礼盒'
      );
    }
  }

  // Prefs Popover: Slim Pure-Christmas Settings vs Everyday Settings
  if (prefsMenuLabel && prefsNormalSection && prefsXmasSection) {
    prefsMenuLabel.textContent = t(isXmas ? '✨ 圣诞设置' : '⚙️ 快捷开关');
    prefsNormalSection.classList.toggle('hidden', isXmas);
    prefsXmasSection.classList.toggle('hidden', !isXmas);
    if (isXmas) {
      btnXmasPrefAmbient?.classList.toggle('is-on', state.xmasAmbientOverlay);
      btnXmasPrefSound?.classList.toggle('is-on', soundOn);
      if (iconXmasPrefSound) iconXmasPrefSound.textContent = soundOn ? '🔔' : '🔕';
      if (lblXmasPrefSound) lblXmasPrefSound.textContent = t(soundOn ? '音效已开' : '圣诞音效');
      if (badgeXmasPrefSize) {
        badgeXmasPrefSize.textContent = t(SIZE_SHORT_LABELS[state.sizeKey] || SIZE_SHORT_LABELS.medium);
      }
      if (btnXmasPrefOpacity && badgeXmasPrefOpacity) {
        btnXmasPrefOpacity.classList.toggle('is-on', state.opacityLevel !== '100');
        badgeXmasPrefOpacity.textContent = `${state.opacityLevel}%`;
      }
      if (btnXmasPrefRoam && badgeXmasPrefRoam) {
        btnXmasPrefRoam.classList.toggle('is-on', state.roamEnabled && !state.deskMode);
        badgeXmasPrefRoam.textContent = t(
          state.deskMode ? '工位中' : state.roamEnabled ? '开启' : '蹲角'
        );
      }
      if (btnXmasPrefLock && badgeXmasPrefLock) {
        btnXmasPrefLock.classList.toggle('is-on', state.locked);
        badgeXmasPrefLock.textContent = t(state.locked ? '已锁' : '关');
      }
    }
  }

  if (xmasGiftPill) {
    const showPill =
      isXmas &&
      !state.talking &&
      !hasDockPopover() &&
      !reminders.isFocusing() &&
      state.weeds.length === 0 &&
      !stageEl.classList.contains('has-guide') &&
      !state.powerSave;
    xmasGiftPill.classList.toggle('hidden', !showPill);
    if (showPill) {
      const cd = getChristmasCountdown();
      xmasGiftPill.textContent = t(cd.badge);
      xmasGiftPill.classList.toggle('has-unopened', !hasOpenedTodayAdvent());
    }
  }
  if (btnPrefInputPerm && badgePrefInputPerm) {
    const showPerm = isDesktop && state.deskMode && !inputPermGranted;
    btnPrefInputPerm.classList.toggle('hidden', !showPerm);
    btnPrefInputPerm.classList.toggle('is-on', inputPermGranted);
    badgePrefInputPerm.textContent = t(inputPermGranted ? '已开启 ✓' : '去授权');
    if (prefPermHelp) {
      prefPermHelp.classList.toggle('hidden', !showPerm);
    }
  }
}

function setAppLang(nextLang, syncRust = true) {
  const applied = setLang(nextLang);
  savePrefs({ lang: applied });
  syncDockStateUI();
  if (typeof isGuideActive === 'function' && isGuideActive() && guideStep >= 0) {
    applyDomI18n(guideCard);
  }
  if (syncRust) {
    desktop.setAppLang(applied);
  }
}

setLang(prefs.lang || getLang());

if (prefs.soundEnabled === true) {
  audio.setEnabled(true);
}
if (prefs.keySoundEnabled === true) {
  audio.setKeySoundEnabled(true);
}
applyOpacityUI(state.opacityLevel);
applyChristmasUI();
reminders.syncWaterTimer(state.waterReminder);
reminders.startOffworkMonitor();
syncDockStateUI();

// Silent 24h cached update check (runs 4s after launch so startup stays instant)
setTimeout(() => {
  checkForAppUpdate(false).then((info) => {
    if (info && !info.error) {
      updateInfo = info;
      syncDockStateUI();
    }
  });
}, 4000);

window.addEventListener('beforeunload', () => flushWorkerStats());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushWorkerStats();
});

desktop.getInitialConfig().then((cfg) => {
  if (!cfg) {
    if (state.deskMode) {
      setDeskMode(true, true, false);
    }
    return;
  }
  state.roamEnabled = Boolean(cfg.roam_enabled);
  state.powerSave = Boolean(cfg.power_save);
  state.locked = Boolean(cfg.click_through_locked);
  state.waterReminder = Boolean(cfg.water_reminder);
  state.offworkTime = cfg.offwork_time || null;
  state.sizeKey = cfg.size_key || 'medium';
  state.opacityLevel = cfg.opacity_level || '100';
  state.keySoundEnabled = Boolean(cfg.key_sound_enabled);
  state.deskMode = Boolean(cfg.desk_mode);
  state.deskChar = cfg.desk_char || 'chiikawa';
  state.christmasMode = Boolean(cfg.christmas_mode);
  state.xmasRoamTheme = normalizeXmasRoamTheme(cfg.xmas_roam_theme || 'snowy');
  state.xmasAmbientOverlay = Boolean(cfg.xmas_ambient_overlay);
  if (cfg.lang === 'zh-TW' || cfg.lang === 'zh-CN') {
    setAppLang(cfg.lang, false);
  } else {
    // First launch (or upgrading from pre-i18n config): persist auto-detected OS/localStorage lang to Rust & Tray!
    desktop.setAppLang(getLang());
  }
  audio.setEnabled(Boolean(cfg.sound_enabled));
  audio.setKeySoundEnabled(state.keySoundEnabled);
  applyOpacityUI(state.opacityLevel);
  applyChristmasUI();
  reminders.syncWaterTimer(state.waterReminder);
  syncDockStateUI();
  if (state.deskMode) {
    setDeskMode(true, true, false);
  } else if (state.powerSave) {
    setMode('sleep', 99999, null);
  }
});

// Speech bubble helper (ONLY used for active user interaction or opted-in reminders!)
let bubbleTimeout = null;
function say(text, durationMs = 2000) {
  if (!text) return;
  bubbleEl.textContent = t(text);
  bubbleEl.classList.remove('hidden');
  state.talking = true;
  xmasGiftPill?.classList.add('hidden');
  clearTimeout(bubbleTimeout);
  bubbleTimeout = setTimeout(() => {
    bubbleEl.classList.add('hidden');
    state.talking = false;
    syncDockStateUI();
  }, durationMs);
}

function triggerSquish(amount = 0.75) {
  state.squish = Math.min(1.15, state.squish + amount);
  state.squishPhase = 0;
  wakeRenderLoop();
}

function syncRustWalk() {
  const walking =
    !state.deskMode &&
    state.mode === 'walk' &&
    state.roamEnabled &&
    !state.powerSave &&
    !state.isDragging &&
    state.weeds.length === 0 &&
    !isGuideActive() &&
    !activeExternalCard &&
    !hasOpenOverlay();
  desktop.setWalkState(walking, state.facing);
}

function setMode(nextMode, durationSec = 35, speech = null) {
  state.mode = nextMode;
  state.modeTimer = durationSec;
  if (nextMode !== 'pet') {
    state.petLevel = 1;
  }
  syncRustWalk();
  wakeRenderLoop();
  if (speech) {
    say(speech, Math.min(2600, Math.max(1500, durationSec * 800)));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// NATURAL CIRCADIAN QUIET COMPANION RHYTHM (ZERO AUTO SPEECH BUBBLES!)
// ─────────────────────────────────────────────────────────────────────────────
function pickTimeAppropriateTreat(h, hm) {
  // Lunch (11:30 - 13:00): ramen or cake
  if (hm >= 11 * 60 + 30 && hm <= 13 * 60) {
    return Math.random() < 0.55 ? 'ramen' : 'cake';
  }
  // Afternoon tea (15:00 - 16:30): cake or gingerbread
  if (hm >= 15 * 60 && hm <= 16 * 60 + 30) {
    return Math.random() < 0.6 ? 'cake' : 'gingerbread';
  }
  // Dinner (17:30 - 19:30): ramen, cake, or gingerbread
  if (hm >= 17 * 60 + 30 && hm <= 19 * 60 + 30) {
    const r = Math.random();
    return r < 0.5 ? 'ramen' : r < 0.8 ? 'cake' : 'gingerbread';
  }
  // Evening wind-down (20:00 - 22:30): warm milk
  if (hm >= 20 * 60 && hm <= 22 * 60 + 30) {
    return 'milk';
  }
  return h < 12 ? 'milk' : 'cake';
}

function isMealOrSnackWindow(hm) {
  return (
    (hm >= 11 * 60 + 30 && hm <= 13 * 60) ||
    (hm >= 15 * 60 && hm <= 16 * 60 + 30) ||
    (hm >= 17 * 60 + 30 && hm <= 19 * 60 + 30) ||
    (hm >= 20 * 60 && hm <= 22 * 60 + 30)
  );
}

function pickLongIdleSereneMode() {
  // After 9 min untouched: ultra-slow serene companion life (each state lasts 3–5 min!)
  // Mostly peaceful napping & quiet idle, with occasional quiet reading or meal-hour snacking.
  const now = new Date();
  const h = now.getHours();
  const hm = h * 60 + now.getMinutes();

  if (h >= 23 || h < 6) {
    return Math.random() < 0.82
      ? { mode: 'sleep', dur: [210, 330] }
      : { mode: 'idle', dur: [150, 240] };
  }

  if (isMealOrSnackWindow(hm) && Math.random() < 0.14) {
    state.treat = pickTimeAppropriateTreat(h, hm);
    state.eatQuiet = true;
    return { mode: 'eat', dur: [35, 55] };
  }

  const r = Math.random();
  if (r < 0.56) return { mode: 'sleep', dur: [200, 310] };
  if (r < 0.78) return { mode: 'idle', dur: [150, 240] };
  if (r < 0.92) return { mode: 'study', dur: [180, 270] };
  return { mode: 'pochette', dur: [150, 220] };
}

function pickCircadianQuietMode() {
  const now = new Date();
  const h = now.getHours();
  const hm = h * 60 + now.getMinutes();

  // Late night (23:00 - 05:59): very sleepy & serene, zero roaming
  if (h >= 23 || h < 6) {
    return Math.random() < 0.76
      ? { mode: 'sleep', dur: [80, 140] }
      : { mode: 'idle', dur: [45, 75] };
  }

  // Meal / tea / warm-milk windows: occasional silent cozy snacking
  const isMainMeal =
    (hm >= 11 * 60 + 30 && hm <= 13 * 60) || (hm >= 17 * 60 + 30 && hm <= 19 * 60 + 30);
  const snackProb = isMainMeal ? 0.2 : isMealOrSnackWindow(hm) ? 0.12 : 0;
  if (snackProb > 0 && Math.random() < snackProb) {
    state.treat = pickTimeAppropriateTreat(h, hm);
    state.eatQuiet = true;
    return { mode: 'eat', dur: [24, 38] };
  }

  // Morning (06:00 - 09:59): fresh awake energy (less sleepy)
  if (h >= 6 && h < 10) {
    const pool = [
      { mode: 'idle', dur: [38, 62] },
      { mode: 'pochette', dur: [45, 70] },
      { mode: 'study', dur: [50, 80] },
    ];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // Regular daytime: calm, balanced quiet companion mix
  const pool = [
    { mode: 'idle', dur: [38, 65] },
    { mode: 'idle', dur: [35, 58] },
    { mode: 'study', dur: [50, 85] },
    { mode: 'pochette', dur: [45, 72] },
    { mode: 'sleep', dur: [65, 105] },
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickNextQuietMode() {
  if (state.powerSave) {
    setMode('sleep', 99999, null);
    return;
  }
  if (state.weeds.length > 0) {
    setMode('idle', 60, null);
    return;
  }
  if (activeExternalCard || hasOpenOverlay()) {
    setMode('idle', 45, null);
    return;
  }
  if (reminders.isFocusing()) {
    setMode(reminders.isFocusPaused() ? 'idle' : 'pomodoro', 60, null);
    return;
  }

  // After 9 minutes untouched -> ultra-slow serene life (3–5 min per pose, never locked forever!)
  // If Roam is enabled during daytime (06:00-22:59), occasionally takes a brief quiet stroll (~every 12–18 min).
  const untouchedSec = state.time - state.lastActivePlaySec;
  if (untouchedSec >= LONG_IDLE_AFTER_SEC) {
    if (state.mode === 'walk') {
      const r = Math.random();
      const rest =
        r < 0.45
          ? { mode: 'idle', dur: [160, 250] }
          : r < 0.7
            ? { mode: 'study', dur: [180, 260] }
            : { mode: 'sleep', dur: [190, 290] };
      setMode(rest.mode, rest.dur[0] + Math.random() * (rest.dur[1] - rest.dur[0]), null);
      return;
    }

    const h = new Date().getHours();
    if (state.roamEnabled && h >= 6 && h < 23 && Math.random() < 0.22) {
      state.facing = Math.random() > 0.5 ? 1 : -1;
      setMode('walk', 3.2 + Math.random() * 2.3, null);
      return;
    }

    let pick = pickLongIdleSereneMode();
    if (pick.mode === state.mode && pick.mode !== 'sleep') {
      pick = { mode: 'sleep', dur: [200, 300] };
    }
    const dur = pick.dur[0] + Math.random() * (pick.dur[1] - pick.dur[0]);
    setMode(pick.mode, dur, null);
    return;
  }

  if (state.mode === 'walk') {
    const rest =
      Math.random() < 0.6
        ? { mode: 'idle', dur: [38, 65] }
        : { mode: 'study', dur: [50, 80] };
    setMode(rest.mode, rest.dur[0] + Math.random() * (rest.dur[1] - rest.dur[0]), null);
    return;
  }

  if (
    state.mode === 'pet' ||
    state.mode === 'happy' ||
    state.mode === 'celebrate' ||
    state.mode === 'eat' ||
    state.mode === 'cry' ||
    state.mode === 'brave'
  ) {
    setMode('idle', 36 + Math.random() * 26, null);
    return;
  }

  // Occasional gentle short walk in Roam mode (daytime only, ~22% chance, silent)
  const h = new Date().getHours();
  if (state.roamEnabled && h >= 6 && h < 23 && Math.random() < 0.22) {
    state.facing = Math.random() > 0.5 ? 1 : -1;
    setMode('walk', 4.0 + Math.random() * 2.5, null);
    return;
  }

  let pick = pickCircadianQuietMode();
  if (pick.mode === state.mode && pick.mode !== 'idle' && pick.mode !== 'sleep') {
    pick = { mode: 'idle', dur: [36, 58] };
  }
  const dur = pick.dur[0] + Math.random() * (pick.dur[1] - pick.dur[0]);
  setMode(pick.mode, dur, null);
}

// ─────────────────────────────────────────────────────────────────────────────
// INTERACTIVE 5-STEP MICRO-ONBOARDING (v2: Showcases 5-Button Grouped Dock!)
// ─────────────────────────────────────────────────────────────────────────────
const ONBOARDING_KEY = 'chiikawa-onboarding-v2';
let guideStep = -1;
let guideLocked = false;
let guideAdvanceTimer = null;
let guideResumeStep = -1;

function isGuideActive() {
  return guideStep >= 0;
}

function clearGuideSpotlights() {
  stageEl.classList.remove('guide-dim-others');
  btnDockPlay.classList.remove('guide-pulse');
  btnDockTools.classList.remove('guide-pulse');
}

function enterGuideSlimRibbon(text) {
  clearGuideSpotlights();
  guideCard.classList.add('is-slim');
  guideSlimText.textContent = t(text);
  guideSlimText.classList.remove('hidden');
  btnGuideSkip.style.display = 'none';
  btnGuideNext.classList.remove('hidden');
  btnGuideDone.classList.add('hidden');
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
  clearGuideSpotlights();
  closeAllCards();

  stageEl.classList.add('has-guide');
  stageEl.classList.toggle('guide-highlight-dock', step >= 2);
  guideCard.classList.remove('hidden', 'is-slim');
  guideSlimText.classList.add('hidden');
  btnGuideNext.classList.add('hidden');
  btnGuideSkip.style.display = step === 4 ? 'none' : 'inline-block';
  btnGuideDone.classList.toggle('hidden', step !== 4);
  updateGuideDots();

  if (step === 0) {
    state.guideTarget = 'head';
    guideTitle.textContent = t('① 摸摸吉伊的头');
    guideSub.textContent = t('轻点或在头顶轻抚试试♪');
  } else if (step === 1) {
    state.guideTarget = 'belly';
    pokeCount = 0;
    guideTitle.textContent = t('② 逗逗小肚子');
    guideSub.textContent = t('连点小肚子 3 下看看反应 (0/3)');
  } else if (step === 2) {
    state.guideTarget = null;
    stageEl.classList.add('guide-dim-others');
    btnDockPlay.classList.add('guide-pulse');
    guideTitle.textContent = t('③ 玩耍箱 · ⌨️工位 & 拔草');
    guideSub.textContent = t('点底部闪烁的 🎮 进工位打工/拔草/抽签');
  } else if (step === 3) {
    state.guideTarget = null;
    stageEl.classList.add('guide-dim-others');
    btnDockTools.classList.add('guide-pulse');
    guideTitle.textContent = t('④ 专注钟 & 白噪音提醒');
    guideSub.textContent = t('点闪烁的 ⏱ 专注/白噪音/喝水/下班');
  } else if (step === 4) {
    state.guideTarget = null;
    guideTitle.textContent = t('⑤ 拖我换位置 · 随时陪你');
    guideSub.textContent = t('拖近底边贴边 · ⚙️ 可切繁體中文与大小');
  }

  applyDomI18n(guideCard);
  updateOverlayLock();
}

function startOnboarding() {
  if (state.powerSave) setPowerSave(false);
  if (state.christmasMode) setChristmasMode(false, true, true);
  if (state.deskMode) setDeskMode(false, false, true);
  guideResumeStep = -1;
  closeAllCards();
  stopWeedingGame(false);
  setMode('idle', 999, null);
  renderGuideStep(0);
}

function finishOnboarding(celebrate = true) {
  clearTimeout(guideAdvanceTimer);
  guideStep = -1;
  guideLocked = false;
  guideResumeStep = -1;
  state.guideTarget = null;
  clearGuideSpotlights();
  guideCard.classList.add('hidden');
  guideCard.classList.remove('is-slim');
  stageEl.classList.remove('has-guide', 'guide-highlight-dock');
  closeAllCards();
  try {
    localStorage.setItem(ONBOARDING_KEY, 'done');
  } catch {
    // ignore
  }
  markCurrentVersionSeen();
  updateOverlayLock();

  if (celebrate) {
    markActivePlay();
    setMode('celebrate', 3.6, '以后请多关照啦♪');
    renderer.spawnBurst('heart', 5, 0, -100);
    renderer.spawnBurst('sparkle', 6, 0, -104);
    audio.playHappyChime();
  } else {
    setMode('idle', 38, null);
  }
}

function advanceGuideWithFeedback(doneTitle, doneSub, delayMs = 1150) {
  if (guideLocked || !isGuideActive()) return;
  guideLocked = true;
  state.guideTarget = null;
  const dots = guideDots.querySelectorAll('.g-dot');
  if (dots[guideStep]) {
    dots[guideStep].classList.remove('is-active');
    dots[guideStep].classList.add('is-done');
  }
  guideTitle.textContent = t(doneTitle);
  guideSub.textContent = t(doneSub);
  const next = guideStep + 1;
  guideAdvanceTimer = setTimeout(() => {
    if (isGuideActive()) {
      renderGuideStep(next);
    }
  }, delayMs);
}

// ─────────────────────────────────────────────────────────────────────────────
// 10-SECOND HEALING MINI-GAME: "🌿 一起拔草解压"
// ─────────────────────────────────────────────────────────────────────────────
function startWeedingGame() {
  markActivePlay();
  if (state.powerSave) setPowerSave(false);
  closeAllCards();
  if (isGuideActive()) {
    // Pause onboarding gracefully so user can enjoy trying the weeding mini-game mid-guide!
    guideResumeStep = Math.min(4, guideStep + 1);
    clearTimeout(guideAdvanceTimer);
    guideStep = -1;
    guideLocked = false;
    state.guideTarget = null;
    clearGuideSpotlights();
    guideCard.classList.add('hidden');
    guideCard.classList.remove('is-slim');
    stageEl.classList.remove('has-guide', 'guide-highlight-dock');
  }

  const spots = [
    { x: -74, y: -2, scale: 0.95 },
    { x: -48, y: 6, scale: 1.05 },
    { x: 48, y: 6, scale: 1.05 },
    { x: 74, y: -2, scale: 0.95 },
    { x: -64, y: -26, scale: 0.85 },
  ];
  const luckyIndex = Math.random() < 0.25 ? Math.floor(Math.random() * spots.length) : -1;
  state.weeds = spots.map((s, idx) => ({
    id: idx,
    x: s.x,
    y: s.y,
    scale: s.scale,
    swayPhase: idx * 1.4,
    isLucky: idx === luckyIndex,
    pulled: false,
  }));

  weedProgressEl.textContent = t(
    luckyIndex >= 0 ? '🍀 藏着稀有四叶草！ (0/5)' : '🌿 点小草拔掉它 (0/5)'
  );
  weedPill.classList.remove('hidden');
  stageEl.classList.add('is-weeding');
  setMode('idle', 999, null);
  updateOverlayLock();
}

function stopWeedingGame(completed) {
  if (!state.weeds.length && weedPill.classList.contains('hidden')) return;
  state.weeds = [];
  state.pullLean = 0;
  weedPill.classList.add('hidden');
  stageEl.classList.remove('is-weeding');
  updateOverlayLock();

  if (completed) {
    trackDiary('weedsPulled', 5);
    setMode('celebrate', 4.6, '🌿 除草完成！赚到报酬啦♪');
    renderer.spawnBurst('sparkle', 7, 0, -104);
    renderer.spawnBurst('heart', 5, 0, -96);
    audio.playHappyChime();
  } else {
    setMode('idle', 38, null);
  }

  if (guideResumeStep >= 0) {
    const nextStep = guideResumeStep;
    guideResumeStep = -1;
    setTimeout(() => renderGuideStep(nextStep), completed ? 1100 : 120);
  }
}

function pullWeedById(weedId) {
  const target = state.weeds.find((w) => w.id === weedId && !w.pulled);
  if (!target) return;

  markActivePlay();
  target.pulled = true;
  const dir = target.x >= 0 ? 1 : -1;
  state.facing = dir;
  state.pullLean = dir;
  triggerSquish(0.95);
  renderer.spawnBurst('leaf', 5, target.x, target.y - 12);
  renderer.spawnBurst('sparkle', target.isLucky ? 8 : 3, target.x, target.y - 18);

  if (target.isLucky) {
    renderer.spawnBurst('heart', 4, target.x, target.y - 22);
    audio.playHappyChime();
    trackDiary('luckyClovers', 1);
    say('🍀 哇!! 拔到稀有四叶草啦♪', 2200);
  } else {
    audio.playMunch();
  }

  const pulledCount = state.weeds.filter((w) => w.pulled).length;
  weedProgressEl.textContent = t(`🌿 点小草拔掉它 (${pulledCount}/5)`);
  setMode('happy', 1.2, null);

  if (pulledCount >= state.weeds.length) {
    setTimeout(() => stopWeedingGame(true), 320);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVE-PLAY INTERACTIONS
// ─────────────────────────────────────────────────────────────────────────────
const PET_LINES_L1 = ['嗯~♪', '嘿嘿♪', '贴贴♪', '好舒服~'];
const PET_LINES_L2 = ['最喜欢你了♪', '好开心呀♪', '嗯嗯~♪'];

let pokeCount = 0;
let lastPokeMs = 0;

let petStrokeAccum = 0;
let petReversals = 0;
let lastPetSign = 0;
let lastPetX = 0;
let lastPetStrokeMs = 0;
let petCombo = 0;
let lastPetRewardMs = 0;

let rapidShakeAccum = 0;
let shakeReversals = 0;
let lastShakeSign = 0;
let lastShakeMs = 0;

let pointerDown = false;
let dragStarted = false;
let downX = 0;
let downY = 0;
let modeBeforeDrag = 'idle';
let lastHeadClickMs = 0;

function isPointOnXmasProp(clientX, clientY) {
  if (!state.christmasMode) return false;
  if (state.deskMode) {
    return deskStage.hitTestXmasTree(clientX, clientY) || deskStage.hitTestXmasCocoa(clientX, clientY);
  }
  if (normalizeXmasRoamTheme(state.xmasRoamTheme) === 'snowy' && state.mode !== 'walk') {
    const treeEl = roamXmasStage?.querySelector('.roam-snowy-tree-wrap');
    const cocoaEl = roamXmasStage?.querySelector('.roam-snowy-cocoa-wrap');
    for (const el of [treeEl, cocoaEl]) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return true;
      }
    }
  }
  return false;
}

function isPointOnChiikawa(clientX, clientY) {
  if (isPointOnXmasProp(clientX, clientY)) return true;
  const rect = canvasEl.getBoundingClientRect();
  const nx = (clientX - rect.left) / rect.width;
  const ny = (clientY - rect.top) / rect.height;
  if (state.deskMode) {
    const minX = state.christmasMode ? 0.02 : 0.06;
    const maxX = state.christmasMode ? 0.98 : 0.94;
    return nx >= minX && nx <= maxX && ny >= 0.12 && ny <= 0.88;
  }
  if (state.christmasMode) {
    return nx >= 0.04 && nx <= 0.96 && ny >= 0.12 && ny <= 0.88;
  }
  return nx >= 0.2 && nx <= 0.8 && ny >= 0.2 && ny <= 0.86;
}

function isPointOnHead(clientX, clientY) {
  const rect = canvasEl.getBoundingClientRect();
  const nx = (clientX - rect.left) / rect.width;
  const ny = (clientY - rect.top) / rect.height;
  if (state.deskMode) {
    return nx >= 0.22 && nx <= 0.78 && ny >= 0.16 && ny <= 0.56;
  }
  return nx >= 0.24 && nx <= 0.76 && ny >= 0.22 && ny <= 0.54;
}

function rewardHeadPet(isStroke = false) {
  markActivePlay();
  trackDiary('pets', 1);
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
    advanceGuideWithFeedback('✓ 好舒服♪ 双击头顶还有彩蛋', '接下来试试逗逗它的小肚子…', 1200);
    return;
  }

  if (wasCrying) {
    state.petLevel = 1;
    setMode('pet', 4.5, '抽泣…谢谢摸摸♪');
    renderer.spawnBurst('heart', 4, 0, -98);
    audio.playHappyChirp();
    return;
  }

  if (petCombo >= 2 && (isStroke || petCombo >= 3)) {
    state.petLevel = 2;
    const line = PET_LINES_L2[Math.floor(Math.random() * PET_LINES_L2.length)];
    setMode('celebrate', 4.2, line);
    renderer.spawnBurst('heart', 5, 0, -100);
    renderer.spawnBurst('sparkle', 5, 0, -106);
    audio.playHappyChime();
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
  if (state.christmasMode) {
    const xmasSurprises = [
      () => {
        if (normalizeXmasRoamTheme(state.xmasRoamTheme) === 'globe') {
          triggerGlobeShake(true);
          say('🔮 摇出一场漫天金色星雪啦♪', 2100);
        } else {
          setMode('celebrate', 4.4, '🔔 叮叮当♪ 祝你圣诞平安喜乐♪');
          renderer.spawnBurst('sparkle', 7, 0, -104);
          renderer.spawnBurst('heart', 4, 0, -96);
          audio.playJingleBell();
        }
      },
      () => {
        if (state.roamEnabled) {
          setMode('walk', 5.2, '🎁 抱着双份圣诞礼盒派送啦♪');
          syncRustWalk();
        } else {
          setMode('happy', 4.4, '🎁 圣诞双份礼盒准备好啦♪');
        }
        renderer.spawnBurst('sparkle', 6, 0, -98);
        audio.playJingleBell();
      },
      () => {
        state.treat = 'gingerbread';
        state.eatQuiet = false;
        setMode('eat', 5.2, '🍪 偷偷啃一口糖霜姜饼人♪');
        renderer.spawnBurst('heart', 4, 0, -96);
        audio.playMunch();
      },
      () => {
        triggerFriendCameo();
      },
      () => {
        triggerXmasTrioCelebrate('🎄 叮咚！三小只圣诞彩蛋合影♪', false);
      },
    ];
    xmasSurprises[Math.floor(Math.random() * xmasSurprises.length)]();
    return;
  }
  const surprises = [
    () => {
      setMode('celebrate', 4.4, '好耶!! 一起加油♪');
      renderer.spawnBurst('sparkle', 6, 0, -104);
      renderer.spawnBurst('heart', 4, 0, -96);
      audio.playHappyChime();
    },
    () => {
      setMode('pochette', 7.5, '看我的粉色小熊包♪');
      renderer.spawnBurst('sparkle', 5, 0, -94);
      audio.playHappyChirp();
    },
    () => {
      state.treat = 'cake';
      state.eatQuiet = false;
      setMode('eat', 5.2, '偷偷吃一口草莓蛋糕♪');
      renderer.spawnBurst('heart', 4, 0, -96);
      audio.playMunch();
    },
    () => {
      setMode('brave', 4.0, '哼哼！粉色讨伐棒♪');
      renderer.spawnBurst('sparkle', 5, state.facing * 24, -64);
      audio.playBraveSqueak();
    },
    () => {
      triggerFriendCameo();
    },
  ];
  surprises[Math.floor(Math.random() * surprises.length)]();
}

canvasEl.addEventListener('pointerdown', (e) => {
  if (state.locked) return;
  if (e.button === 2) {
    e.preventDefault();
    if (isDesktop) {
      desktop.showContextMenu();
    }
    return;
  }
  if (e.button !== 0) return;

  // Clicking on the pet/canvas dismisses any open dock popover cleanly
  if (hasDockPopover()) {
    closeAllCards();
    return;
  }

  // Weeding mini-game: pulling a grass tuft takes priority on single tap!
  if (state.weeds.length > 0) {
    const weedId = renderer.hitTestWeed(e.clientX, e.clientY, state.weeds);
    if (weedId !== null) {
      e.preventDefault();
      e.stopPropagation();
      pullWeedById(weedId);
      return;
    }
  }

  if (!isPointOnChiikawa(e.clientX, e.clientY)) return;

  pointerDown = true;
  dragStarted = false;
  downX = e.clientX;
  downY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (state.locked) return;
  if (pointerDown && !dragStarted) {
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist > 6) {
      dragStarted = true;
      pointerDown = false;
      modeBeforeDrag = state.mode === 'walk' ? 'idle' : state.mode;
      state.isDragging = true;
      canvasEl.classList.add('is-lifted');
      syncRustWalk();
      wakeRenderLoop();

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

  if (
    !pointerDown &&
    !state.isDragging &&
    !state.powerSave &&
    state.weeds.length === 0 &&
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
      if (state.deskMode) {
        lastPetRewardMs = now;
        trackDiary('pets', 1);
        deskStage.triggerHeadPet();
      } else {
        rewardHeadPet(true);
      }
    }
  } else if (now - lastPetStrokeMs > 600) {
    petStrokeAccum = 0;
    petReversals = 0;
    lastPetSign = 0;
  }

  const onBody = isPointOnChiikawa(e.clientX, e.clientY);
  const shakeSign = dx > 7 ? 1 : dx < -7 ? -1 : 0;
  if (
    !state.deskMode &&
    onBody &&
    shakeSign !== 0 &&
    !pointerDown &&
    !state.isDragging &&
    !state.powerSave &&
    state.weeds.length === 0
  ) {
    if (lastShakeSign !== 0 && shakeSign !== lastShakeSign) {
      shakeReversals += 1;
      rapidShakeAccum += Math.abs(dx);
    }
    lastShakeSign = shakeSign;
    if (shakeReversals >= 4 && rapidShakeAccum > 210 && now - lastShakeMs > 3500) {
      rapidShakeAccum = 0;
      shakeReversals = 0;
      lastShakeMs = now;
      if (state.christmasMode) {
        if (normalizeXmasRoamTheme(state.xmasRoamTheme) === 'globe') {
          triggerGlobeShake(true);
          say('🔮 摇出一场漫天金色星雪啦♪', 2000);
        } else {
          setMode('celebrate', 3.6, '🔔 叮叮当！摇响圣诞小铃铛啦♪');
          renderer.spawnBurst('sparkle', 7, 0, -104);
          audio.playJingleBell();
        }
      } else {
        triggerBravePose('呀——!! 粉色讨伐棒出击!');
      }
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
  if (state.locked) return;
  if (dragStarted) {
    dragStarted = false;
    state.isDragging = false;
    canvasEl.classList.remove('is-lifted');
    if (state.christmasMode && !state.deskMode && normalizeXmasRoamTheme(state.xmasRoamTheme) === 'globe') {
      triggerGlobeShake(true);
    }
    wakeRenderLoop();
    return;
  }

  if (!isPointOnChiikawa(e.clientX, e.clientY)) return;
  markActivePlay();

  // Desk Worker Mode click interactions (tap keyboard -> type key! tap head -> healing petting hand! double-tap -> shift handoff!)
  if (state.deskMode) {
    if (deskStage.hitTestXmasTree(e.clientX, e.clientY)) {
      deskStage.toggleXmasTree();
      return;
    }
    if (deskStage.hitTestXmasCocoa(e.clientX, e.clientY)) {
      deskStage.sipXmasCocoa();
      return;
    }
    const rect = canvasEl.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    if (ny >= 0.58) {
      if (nx >= 0.77) {
        deskStage.handleMouseClick('left');
      } else {
        const zone = nx < 0.36 ? 'left' : nx > 0.56 ? 'right' : 'mid';
        const sampleKeys =
          zone === 'left'
            ? ['A', 'S', 'D', 'F', 'E', 'W']
            : zone === 'right'
              ? ['J', 'K', 'L', 'O', 'P', '↵']
              : ['SPACE', 'G', 'H', 'T', 'N'];
        const pick = sampleKeys[Math.floor(Math.random() * sampleKeys.length)];
        deskStage.handleKeyPress(pick, zone);
      }
      return;
    }

    const now = performance.now();
    if (now - lastHeadClickMs < 320) {
      lastHeadClickMs = 0;
      deskStage.triggerShiftHandoff();
    } else {
      lastHeadClickMs = now;
      trackDiary('pets', 1);
      deskStage.triggerHeadPet();
    }
    return;
  }

  // Normal/Roam Mode: interactive Snowy Party tree & hot cocoa props + Snow Globe tap-to-shake!
  if (state.christmasMode && !state.deskMode) {
    const rt = normalizeXmasRoamTheme(state.xmasRoamTheme);
    if (rt === 'snowy' && state.mode !== 'walk') {
      const treeEl = roamXmasStage?.querySelector('.roam-snowy-tree-wrap');
      const cocoaEl = roamXmasStage?.querySelector('.roam-snowy-cocoa-wrap');
      const hitRect = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      };
      if (hitRect(treeEl)) {
        const isLit = treeEl.classList.toggle('is-lit');
        if (isLit) {
          audio.playTreeMusicBox();
          renderer.spawnBurst('sparkle', 6, -54, -76);
          say('🎄 雪地圣诞树小星星亮起来啦♪', 1800);
        } else {
          say('🎄 轻轻调暗圣诞树灯啦', 1400);
        }
        return;
      }
      if (hitRect(cocoaEl)) {
        audio.playJingleBell();
        renderer.spawnBurst('heart', 4, 54, -84);
        say('☕ 雪地热可可配棉花糖，暖乎乎的♪', 1900);
        return;
      }
    } else if (rt === 'globe') {
      const rectG = canvasEl.getBoundingClientRect();
      const nyG = (e.clientY - rectG.top) / rectG.height;
      if (nyG < 0.25 || nyG > 0.72) {
        triggerGlobeShake(true);
        return;
      }
    }
  }

  triggerSquish(0.85);

  if (state.powerSave) {
    say('省电打盹中…（右键可唤醒）', 1700);
    return;
  }

  const now = performance.now();

  if (isPointOnHead(e.clientX, e.clientY)) {
    if (now - lastHeadClickMs < 320 && !isGuideActive()) {
      lastHeadClickMs = 0;
      triggerDoubleClickSurprise();
    } else {
      lastHeadClickMs = now;
      rewardHeadPet(false);
    }
    return;
  }

  if (now - lastPokeMs < 3200) {
    pokeCount += 1;
  } else {
    pokeCount = 1;
  }
  lastPokeMs = now;

  if (pokeCount >= 4) {
    pokeCount = 0;
    if (state.christmasMode) {
      setMode('brave', 4.0, '😤 哼！再戳就不发圣诞礼物啦！');
      renderer.spawnBurst('sparkle', 5, state.facing * 20, -76);
      audio.playBraveSqueak();
    } else {
      triggerBravePose('呀——!! 不准欺负我！');
    }
  } else if (pokeCount === 3) {
    setMode('cry', 5.2, isGuideActive() ? null : '哇…哇哇…别戳了…');
    audio.playCryWhimper();
    if (guideStep === 1 && !guideLocked) {
      advanceGuideWithFeedback(
        '✓ 哇呜…摸摸头就能哄好我！',
        '接下来认识全新的底部快捷面板…',
        1450
      );
    }
  } else if (pokeCount === 2) {
    setMode('idle', 3.0, isGuideActive() ? null : '咿…痒痒的！');
    audio.playLiftSqueak();
    if (guideStep === 1 && !guideLocked) {
      guideSub.textContent = '连点小肚子 3 下看看反应 (2/3) 咿…痒痒的！';
    }
  } else {
    setMode('idle', 3.2, isGuideActive() ? null : '嗯？');
    audio.playHappyChirp();
    if (guideStep === 1 && !guideLocked) {
      guideSub.textContent = '连点小肚子 3 下看看反应 (1/3) 嗯？';
    }
  }
});

window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.locked) return;
  if (isDesktop && isPointOnChiikawa(e.clientX, e.clientY)) {
    desktop.showContextMenu();
  }
});

function handlePetDropped() {
  state.isDragging = false;
  dragStarted = false;
  pointerDown = false;
  canvasEl.classList.remove('is-lifted');
  triggerSquish(0.42);

  if (guideStep === 4 && !guideLocked) {
    setMode('idle', 999, null);
    guideTitle.textContent = t('✓ 贴边超顺滑！以后请多关照');
    guideSub.textContent = t('点右上角「开始陪伴 ♪」即可开始啦');
    return;
  }

  if (state.powerSave) {
    setMode('sleep', 99999, null);
  } else if (reminders.isFocusing()) {
    setMode(reminders.isFocusPaused() ? 'idle' : 'pomodoro', 60, null);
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
// ZERO-FLASH OVERLAYS:
// - 4 compact quick-dock popovers pop right above the 5-button dock (zero resize!)
// - 4 rich feature cards open in the dedicated transparent `panel` window beside Chiikawa!
// ─────────────────────────────────────────────────────────────────────────────

function hideLocalCardsAndPopovers() {
  playMenu.classList.add('hidden');
  treatMenu.classList.add('hidden');
  xmasGiftMenu?.classList.add('hidden');
  toolsMenu.classList.add('hidden');
  prefsMenu.classList.add('hidden');
  fortuneCard.classList.add('hidden');
  diaryCard.classList.add('hidden');
  decideCard.classList.add('hidden');
  offworkCard.classList.add('hidden');
  whatsnewCard.classList.add('hidden');
  stageEl.classList.remove('side-left', 'side-right');
}

function openExternalOrFallbackCard(cardName, localEl, data = {}) {
  hideLocalCardsAndPopovers();
  setVirtualHovered(null);

  if (isDesktop) {
    activeExternalCard = cardName;
    syncDockStateUI();
    updateOverlayLock();
    desktop.openCardPanel(cardName, { ...data, lang: getLang() });
  } else {
    activeExternalCard = '';
    stageEl.classList.add('side-left');
    localEl.classList.remove('hidden');
    applyDomI18n(localEl);
    syncDockStateUI();
    updateOverlayLock();
  }
}

function closeAllCards(closeExternal = true) {
  hideLocalCardsAndPopovers();
  setVirtualHovered(null);
  if (closeExternal && activeExternalCard) {
    activeExternalCard = '';
    desktop.closeCardPanel();
  }
  syncDockStateUI();
  updateOverlayLock();
}

function hasDockPopover() {
  return (
    !playMenu.classList.contains('hidden') ||
    !treatMenu.classList.contains('hidden') ||
    Boolean(xmasGiftMenu && !xmasGiftMenu.classList.contains('hidden')) ||
    !toolsMenu.classList.contains('hidden') ||
    !prefsMenu.classList.contains('hidden')
  );
}

function hasBlockingCard() {
  return (
    !fortuneCard.classList.contains('hidden') ||
    !diaryCard.classList.contains('hidden') ||
    !decideCard.classList.contains('hidden') ||
    !offworkCard.classList.contains('hidden') ||
    !whatsnewCard.classList.contains('hidden')
  );
}

function hasOpenOverlay() {
  return isGuideActive() || state.weeds.length > 0 || hasDockPopover() || hasBlockingCard();
}

function updateOverlayLock() {
  const cardOpen = hasBlockingCard();
  const open = hasOpenOverlay();
  stageEl.classList.toggle('has-card', cardOpen);
  desktop.setOverlayOpen(open);
  if (open && !isGuideActive() && state.weeds.length === 0) {
    stageEl.classList.add('show-dock');
  }
}

desktop.onPanelClosed(() => {
  if (activeExternalCard) {
    activeExternalCard = '';
    syncDockStateUI();
    updateOverlayLock();
  }
});

desktop.onPanelAction((action) => {
  if (!action || !action.type) return;
  markActivePlay();
  if (action.type === 'decide-start') {
    if (!state.deskMode) setMode('brave', 2.8, null);
    audio.playBraveSqueak();
  } else if (action.type === 'decide-win') {
    const winner = String(action.winner || '');
    celebratePet(winner ? `嗯！就选「${winner}」♪` : '嗯！决定好啦♪', 3.6, '拍板!');
    audio.playHappyChime();
  } else if (action.type === 'fortune-redraw') {
    trackDiary('fortunes', 1);
    celebratePet(null, 4.2, '大吉!');
    audio.playHappyChime();
  } else if (action.type === 'todo-done') {
    trackDiary('todosDone', 1);
    celebratePet('🎉 好厉害！搞定一件♪', 3.4, '棒!');
    audio.playHappyChime();
  } else if (action.type === 'offwork-saved') {
    saveOffworkTime(action.time || null);
  } else if (action.type === 'whatsnew-done') {
    markCurrentVersionSeen();
    clearTimeout(wnReopenTimer);
    if (state.deskMode) {
      deskStage.handleKeyPress('↵', 'right');
      say(`v${APP_VERSION} 升级完成，一起打工吧♪`, 2600);
      renderer.spawnBurst('sparkle', 7, 0, -104);
      renderer.spawnBurst('heart', 5, 0, -96);
      audio.playHappyChime();
    } else {
      setMode('celebrate', 3.6, `v${APP_VERSION} 升级完成，请多关照♪`);
      renderer.spawnBurst('sparkle', 7, 0, -104);
      renderer.spawnBurst('heart', 5, 0, -96);
      audio.playHappyChime();
    }
  } else if (action.type.startsWith('whatsnew-')) {
    handleWhatsNewTryAction(action.type, Number(action.pageIndex ?? 0));
  }
});

let lastVirtualCursor = null;
let virtualHoveredBtn = null;

function setVirtualHovered(el) {
  if (virtualHoveredBtn === el) return;
  if (virtualHoveredBtn) {
    virtualHoveredBtn.classList.remove('is-hovered');
  }
  virtualHoveredBtn = el || null;
  if (virtualHoveredBtn) {
    virtualHoveredBtn.classList.add('is-hovered');
    if (virtualHoveredBtn.classList.contains('d-badge') && virtualHoveredBtn.dataset.progress) {
      diaryBadgeHint.textContent = virtualHoveredBtn.dataset.progress;
    }
  }
}

function refreshVirtualHover() {
  if (!lastVirtualCursor) {
    setVirtualHovered(null);
    return;
  }
  const [nx, ny] = lastVirtualCursor;
  const cx = nx * window.innerWidth;
  const cy = ny * window.innerHeight;
  const hit = document.elementFromPoint(cx, cy);
  let btn = hit ? hit.closest('button') : null;
  if (!btn && state.deskMode && deskStage.hitTestXmasTree(cx, cy)) {
    btn = deskStage.xmasTreeBtn;
  }
  if (!btn && state.deskMode && deskStage.hitTestXmasCocoa(cx, cy)) {
    btn = deskStage.xmasCocoaBtn;
  }
  setVirtualHovered(btn);
}

desktop.onCursorMove((nx, ny) => {
  if (nx === null || ny === null) {
    lastVirtualCursor = null;
    setVirtualHovered(null);
    return;
  }
  lastVirtualCursor = [nx, ny];
  refreshVirtualHover();
});

window.addEventListener('pointerleave', () => {
  lastVirtualCursor = null;
  setVirtualHovered(null);
});

let showDockTimer = null;
let hideDockTimer = null;
desktop.onHoverChange((hovering) => {
  clearTimeout(showDockTimer);
  clearTimeout(hideDockTimer);
  if (state.locked || state.weeds.length > 0 || (isGuideActive() && guideStep < 2)) {
    stageEl.classList.remove('show-dock');
    return;
  }
  if (isGuideActive() && guideStep >= 2) {
    stageEl.classList.add('show-dock');
    refreshVirtualHover();
    return;
  }
  const hasPopover = hasDockPopover() || hasBlockingCard();
  if (hovering && state.deskMode && !hasPopover) {
    deskStage.triggerGentleBlink(80, 8000);
  }
  if (hovering || hasPopover) {
    if (hasPopover) {
      stageEl.classList.add('show-dock');
      refreshVirtualHover();
    } else {
      showDockTimer = setTimeout(() => {
        stageEl.classList.add('show-dock');
        refreshVirtualHover();
        setTimeout(refreshVirtualHover, 210);
      }, 250);
    }
  } else {
    lastVirtualCursor = null;
    setVirtualHovered(null);
    hideDockTimer = setTimeout(() => {
      if (!hasOpenOverlay()) {
        stageEl.classList.remove('show-dock');
      }
    }, 240);
  }
});

function toggleDockPopover(popoverEl) {
  markActivePlay();
  const willOpen = popoverEl.classList.contains('hidden');
  closeAllCards();
  if (willOpen) {
    // Dismiss any stale toast speech bubble so taller popovers (especially in Mini size) are never overlapped
    clearTimeout(bubbleTimeout);
    bubbleEl.classList.add('hidden');
    state.talking = false;
    popoverEl.classList.remove('hidden');
    syncDockStateUI();
    updateOverlayLock();
    refreshVirtualHover();
  }
}

function triggerPose(poseKey) {
  markActivePlay();
  closeAllCards();
  const p = String(poseKey || 'idle');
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
    setMode('sleep', 75, state.christmasMode ? '😴 戴着大圣诞帽趴着打盹 zZz' : '呼…打个小盹 zZz');
  } else if (p === 'cry') {
    setMode('cry', 5.0, '哇…哇哇…好委屈…');
    audio.playCryWhimper();
  }
}

function triggerBravePose(line = '呀——!! 粉色讨伐棒出击!') {
  markActivePlay();
  closeAllCards();
  setMode('brave', 4.2, line);
  renderer.spawnBurst('sparkle', 5, state.facing * 24, -64);
  audio.playBraveSqueak();
}

let lastCameoWho = 'usagi';
function triggerFriendCameo(forcedWho = null, shouldCloseCards = true) {
  markActivePlay();
  if (state.powerSave) setPowerSave(false);
  if (shouldCloseCards) closeAllCards();
  stopWeedingGame(false);

  const who =
    forcedWho === 'hachiware' || forcedWho === 'usagi'
      ? forcedWho
      : lastCameoWho === 'hachiware'
        ? 'usagi'
        : 'hachiware';
  lastCameoWho = who;

  state.cameo = {
    who,
    elapsed: 0,
    duration: who === 'hachiware' ? 5.2 : 4.6,
  };
  trackDiary('cameos', 1);
  if (who === 'hachiware') {
    setMode(
      'happy',
      5.2,
      state.christmasMode ? '🎄 圣诞小八来贴贴过节啦♪' : '📸 小八来贴贴合照啦♪'
    );
    renderer.spawnBurst('heart', 4, 16, -98);
    renderer.spawnBurst('sparkle', 5, 22, -96);
  } else {
    setMode(
      'celebrate',
      4.6,
      state.christmasMode ? '🎁 垂耳圣诞乌萨奇：呀哈!! 圣诞快乐♪' : '🍮 乌萨奇：呀哈!! 送布丁♪'
    );
    renderer.spawnBurst('sparkle', 7, 26, -104);
    renderer.spawnBurst('heart', 4, 20, -96);
  }
  audio.playCameoPop();
  wakeRenderLoop();
}

function feedTreat(treatKey) {
  markActivePlay();
  trackDiary('treats', 1);
  if (state.deskMode) {
    closeAllCards();
    deskStage.triggerFeedTreat(treatKey);
    return;
  }
  const labels = state.christmasMode
    ? {
        cake: '🍰 圣诞草莓糕好甜呀♪',
        gingerbread: '🍪 糖霜姜饼人脆脆甜甜♪',
        milk: '☕ 棉花糖热可可暖呼呼♪',
        ramen: '🍜 冬夜吸溜热拉面太幸福啦♪',
      }
    : {
        cake: '草莓奶油蛋糕♪ 嚼嚼…',
        gingerbread: '脆脆姜饼人♪ 嗯！',
        milk: '咕嘟咕嘟…暖呼呼♪',
        ramen: '吸溜吸溜…郎拉面太香了！',
      };
  state.treat = treatKey;
  state.eatQuiet = false;
  closeAllCards();
  setMode('eat', 6.2, labels[treatKey] || '嚼嚼…好吃♪');
  renderer.spawnBurst('heart', 4, 0, -96);
  audio.playMunch();
}

function openDailyFortune(forceRedraw = false) {
  markActivePlay();
  trackDiary('fortunes', 1);

  const f = getOrDrawDailyFortune(forceRedraw);
  fortuneRank.textContent = f.rank;
  fortuneStamp.textContent = f.stamp;
  fortuneTitle.textContent = f.title;
  fortuneDesc.textContent = f.desc;
  fortuneTip.textContent = f.tip || '今日宜：摸摸吉伊保持好心情';
  openExternalOrFallbackCard('fortune', fortuneCard, { fortune: f });
  if (!isDesktop && forceRedraw) {
    fortuneCard.classList.remove('is-shaking');
    void fortuneCard.offsetWidth;
    fortuneCard.classList.add('is-shaking');
  }

  celebratePet(null, 4.2, '抽签!');
  audio.playHappyChime();
}

let activeDiaryTab = 'stats';

function switchDiaryTab(tab) {
  activeDiaryTab = tab === 'todos' ? 'todos' : 'stats';
  tabDiaryStats.classList.toggle('is-active', activeDiaryTab === 'stats');
  tabDiaryTodos.classList.toggle('is-active', activeDiaryTab === 'todos');
  diaryPaneStats.classList.toggle('hidden', activeDiaryTab !== 'stats');
  diaryPaneTodos.classList.toggle('hidden', activeDiaryTab !== 'todos');
}

function renderTodoList(items = loadTodayTodos()) {
  const doneCount = items.filter((i) => i.done).length;
  todoCountBadge.textContent = items.length ? ` ${doneCount}/${items.length}` : '';

  if (items.length === 0) {
    todoListEl.innerHTML = '<div class="todo-empty">今天还没有小事，写 1–3 件吧♪</div>';
  } else {
    todoListEl.innerHTML = items
      .map(
        (item) => `
        <div class="todo-item${item.done ? ' is-done' : ''}" data-id="${item.id}">
          <button class="todo-check" type="button" title="标记完成">${item.done ? '✓' : ''}</button>
          <span class="todo-text">${item.text.replace(/[<>&"]/g, '')}</span>
          <button class="todo-del" type="button" title="删除">×</button>
        </div>`
      )
      .join('');
  }

  const isFull = items.length >= 3;
  todoForm.classList.toggle('hidden', isFull);
  todoFullHint.classList.toggle('hidden', !isFull);
}

function openDiaryCard(initialTab = activeDiaryTab) {
  markActivePlay();
  const s = getDiarySummary();
  diaryTopTitle.textContent = s.topTitle;
  dsDays.textContent = `${s.days}天`;
  dsPets.textContent = String(s.pets);
  dsTreats.textContent = String(s.treats);
  dsWork.textContent = `${s.focusSessions}/${s.weedsPulled}`;
  if (dsKeys) dsKeys.textContent = String(s.todayKeys || 0);
  if (dsClicks) dsClicks.textContent = String(s.todayClicks || 0);
  if (dsApm) dsApm.textContent = String(s.peakApm || 0);

  const ow = getOffworkStatus(state.offworkTime);
  if (ow) {
    diaryOffwork.textContent = `🌇 ${ow.shortText}`;
    diaryOffwork.classList.remove('hidden');
  } else {
    diaryOffwork.classList.add('hidden');
  }

  diaryBadges.innerHTML = s.badges
    .map(
      (b) =>
        `<button class="d-badge${b.unlocked ? '' : ' is-locked'}" type="button" data-progress="${b.progress}">${b.label}</button>`
    )
    .join('');
  diaryBadgeHint.textContent = '轻点或悬停徽章查看解锁进度';

  renderTodoList();
  switchDiaryTab(initialTab);
  openExternalOrFallbackCard('diary', diaryCard, {
    offworkTime: state.offworkTime,
    tab: activeDiaryTab,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// CHIIKAWA DECISION SPINNER (🎲 吉伊帮我做决定 — powered by ./pet/decideCard.js)
// ─────────────────────────────────────────────────────────────────────────────
let decideSpinTimer = null;
let decideSpinning = false;
let activeDecidePreset = 'lunch';

function openDecideCard() {
  markActivePlay();
  decideInput.value = loadDecideCustom(activeDecidePreset);
  decideResult.textContent = '点下面让吉伊帮你拍板♪';
  decideResult.classList.remove('is-winner');
  openExternalOrFallbackCard('decide', decideCard);
}

function spinDecision() {
  if (decideSpinning) return;
  const raw = decideInput.value.trim() || DECIDE_PRESETS[activeDecidePreset];
  saveDecideCustom(activeDecidePreset, raw);
  const options = parseDecideOptions(raw);
  if (options.length === 0) return;

  markActivePlay();
  decideSpinning = true;
  decideResult.classList.remove('is-winner');
  if (!state.deskMode) setMode('brave', 2.8, null);
  audio.playBraveSqueak();

  const winner = options[Math.floor(Math.random() * options.length)];
  const totalSteps = 12;
  let step = 0;

  const nextTick = () => {
    step += 1;
    if (step < totalSteps) {
      const preview = options[(step + Math.floor(Math.random() * options.length)) % options.length];
      decideResult.textContent = `⚔️ ${preview}…`;
      const delay = 50 + step * 14;
      decideSpinTimer = setTimeout(nextTick, delay);
    } else {
      decideSpinning = false;
      decideResult.textContent = `✨ 就选「${winner}」啦！`;
      decideResult.classList.add('is-winner');
      celebratePet(`嗯！就选「${winner}」♪`, 3.6, '拍板!');
      audio.playHappyChime();
    }
  };
  clearTimeout(decideSpinTimer);
  nextTick();
}

function openOffworkCard() {
  markActivePlay();
  offworkInput.value = state.offworkTime || '18:00';
  refreshOffworkCardStatus();
  openExternalOrFallbackCard('offwork', offworkCard, { offworkTime: state.offworkTime });
}

// ─────────────────────────────────────────────────────────────────────────────
// VERSION UPGRADE "WHAT'S NEW" INTERACTIVE TOUR (v1.2.0 Desk Worker Edition)
// ─────────────────────────────────────────────────────────────────────────────
let localWnPageIdx = 0;
let lastWnFromVersion = null;
let wnReopenTimer = null;

function ensureDeskForTour(pageIndex, playEntrance, afterEnter) {
  if (!state.deskMode) {
    setDeskMode(true, playEntrance, true);
    if (isDesktop) {
      // Entering Desk Mode resizes main window & hides panel in Rust; re-anchor tour card smoothly!
      clearTimeout(wnReopenTimer);
      wnReopenTimer = setTimeout(() => {
        openWhatsNewTour(lastWnFromVersion, pageIndex);
      }, 170);
    }
    if (afterEnter) {
      setTimeout(() => {
        if (state.deskMode) afterEnter();
      }, 220);
    }
  } else if (afterEnter) {
    afterEnter();
  }
}

function handleWhatsNewTryAction(type, pageIndex = 0) {
  markActivePlay();
  if (type === 'whatsnew-try-desk') {
    if (!state.deskMode) {
      ensureDeskForTour(pageIndex, true, () => {
        say('⌨️ 欢迎来到工位！现在敲敲键盘试试♪', 2400);
      });
    } else {
      deskStage.triggerHeadPet();
      say('⌨️ 已在工位啦，敲键盘或点我头顶试试♪', 2200);
    }
  } else if (type === 'whatsnew-try-burst') {
    ensureDeskForTour(pageIndex, false, () => {
      triggerDeskTypingBurst();
    });
  } else if (type === 'whatsnew-try-handoff') {
    ensureDeskForTour(pageIndex, false, () => {
      deskStage.triggerShiftHandoff();
    });
  } else if (type === 'whatsnew-try-fish') {
    ensureDeskForTour(pageIndex, false, () => {
      deskStage.triggerSlackFish(true);
    });
  } else if (type === 'whatsnew-try-lang') {
    const next = getLang() === 'zh-TW' ? 'zh-CN' : 'zh-TW';
    setAppLang(next, true);
    if (isDesktop) {
      openWhatsNewTour(lastWnFromVersion, pageIndex);
    } else {
      renderLocalWhatsNew(lastWnFromVersion, pageIndex);
    }
    say(next === 'zh-TW' ? '🌐 已切換為繁體中文♪' : '🌐 已切换为简体中文♪', 1800);
  } else if (type === 'whatsnew-try-offwork') {
    ensureDeskForTour(pageIndex, false, () => {
      deskStage.triggerOffworkKick(false);
    });
  } else if (type === 'whatsnew-try-ramen') {
    if (state.deskMode) setDeskMode(false, false, true);
    state.treat = 'ramen';
    state.eatQuiet = false;
    setMode('eat', 5.8, '吸溜吸溜…专属郎拉面立绘♪');
    renderer.spawnBurst('heart', 4, 0, -96);
    audio.playMunch();
  } else if (type === 'whatsnew-try-cameo') {
    if (state.deskMode) setDeskMode(false, false, true);
    triggerFriendCameo(null, false);
  } else if (type === 'whatsnew-try-rain') {
    const next = audio.getAmbience() === 'rain' ? 'off' : 'rain';
    audio.setAmbience(next);
    syncDockStateUI();
    say(next === 'rain' ? '🌧️ 正在播放轻柔细雨白噪音♪' : '已关闭细雨白噪音', 1800);
  } else if (type === 'whatsnew-open-decide') {
    markCurrentVersionSeen();
    openDecideCard();
  } else if (type === 'whatsnew-open-todos') {
    markCurrentVersionSeen();
    openDiaryCard('todos');
  } else if (type === 'whatsnew-open-diary') {
    markCurrentVersionSeen();
    openDiaryCard('stats');
  } else if (type === 'whatsnew-try-opacity') {
    cycleOpacityPref();
  } else if (type === 'whatsnew-try-xmas') {
    setChristmasMode(true, false, true);
  } else if (type === 'whatsnew-try-xmas-style') {
    const wasDesk = state.deskMode;
    const nextRoam = state.xmasRoamTheme === 'globe' ? 'snowy' : 'globe';
    setChristmasRoamTheme(nextRoam, true);
    if (wasDesk && isDesktop) {
      clearTimeout(wnReopenTimer);
      wnReopenTimer = setTimeout(() => {
        openWhatsNewTour(lastWnFromVersion, pageIndex);
      }, 170);
    }
  } else if (type === 'whatsnew-try-xmas-desk') {
    setChristmasMode(true, true, true);
    ensureDeskForTour(pageIndex, false, () => {
      audio.playJingleBell();
      deskStage.triggerCheer('🎄 圣诞工位准备就绪！一起过节吧♪', '圣诞!');
    });
  } else if (type === 'whatsnew-try-xmas-ambient') {
    toggleChristmasAmbient();
  } else if (type === 'whatsnew-try-xmas-gift') {
    triggerXmasGiftUnwrap(false);
  } else if (type === 'whatsnew-try-xmas-trio') {
    triggerXmasTrioCelebrate(null, false);
  } else if (type === 'whatsnew-open-fortune') {
    markCurrentVersionSeen();
    openDailyFortune(false);
  }
}

function renderLocalWhatsNew(fromVersion = null, pageIndex = 0) {
  const rel = getLatestRelease();
  if (fromVersion !== undefined) lastWnFromVersion = fromVersion;
  localWnPageIdx = Math.max(0, Math.min(rel.pages.length - 1, pageIndex));
  const page = rel.pages[localWnPageIdx];
  wnBadge.textContent = t(`✨ ${rel.badge}`);
  wnSub.textContent =
    lastWnFromVersion && lastWnFromVersion !== APP_VERSION
      ? t(`已从 v${lastWnFromVersion} 升级至 v${APP_VERSION}`)
      : t(`当前版本 v${APP_VERSION} · 新增玩法一览`);
  wnPageTitle.textContent = t(page.title);
  wnList.innerHTML = page.items
    .map(
      (it) => `
      <div class="wn-item">
        <span class="wn-icon">${it.icon}</span>
        <div class="wn-body">
          <div class="wn-name">${t(it.name)}</div>
          <div class="wn-desc">${t(it.desc)}</div>
        </div>
      </div>`
    )
    .join('');
  wnTryRow.innerHTML = page.actions
    .map(
      (act) =>
        `<button class="wn-try-btn" type="button" data-action="${act.type}">${
          act.type === 'whatsnew-try-lang' && getLang() === 'zh-TW' ? '🌐 切回简体' : t(act.label)
        }</button>`
    )
    .join('');
  wnDots.innerHTML = rel.pages
    .map(
      (_, i) =>
        `<span class="g-dot${i === localWnPageIdx ? ' is-active' : i < localWnPageIdx ? ' is-done' : ''}"></span>`
    )
    .join('');
  btnWnPrev.classList.toggle('hidden', localWnPageIdx === 0);
  btnWnNext.textContent = t(localWnPageIdx === rel.pages.length - 1 ? '开始体验 ♪' : '下一页 →');
}

function openWhatsNewTour(fromVersion = null, pageIndex = 0) {
  markActivePlay();
  clearTimeout(wnReopenTimer);
  lastWnFromVersion = fromVersion;
  if (state.powerSave) setPowerSave(false);
  if (isGuideActive()) finishOnboarding(false);
  stopWeedingGame(false);
  if (!isDesktop) {
    renderLocalWhatsNew(fromVersion, pageIndex);
  }
  openExternalOrFallbackCard('whatsnew', whatsnewCard, {
    fromVersion,
    pageIndex,
    offworkTime: state.offworkTime,
  });
}

function refreshOffworkCardStatus() {
  if (state.offworkTime) {
    const st = getOffworkStatus(state.offworkTime);
    offworkStatus.textContent = st ? `已开启 (${state.offworkTime}) · ${st.text}` : `已设 ${state.offworkTime}`;
    btnOffworkClear.classList.remove('hidden');
  } else {
    offworkStatus.textContent = '未开启（默认静默）';
    btnOffworkClear.classList.add('hidden');
  }
}

function saveOffworkTime(timeStr) {
  state.offworkTime = timeStr || null;
  reminders.resetOffworkCelebrated();
  savePrefs({ offworkTime: state.offworkTime });
  desktop.syncState({ offwork_time: state.offworkTime });
  refreshOffworkCardStatus();
  closeAllCards();
  if (state.offworkTime) {
    const st = getOffworkStatus(state.offworkTime);
    say(st ? `🌇 ${st.text}` : `已设下班提醒 ${state.offworkTime}`, 2400);
  } else {
    say('已关闭下班提醒', 1500);
  }
}

function setWaterReminder(enabled) {
  state.waterReminder = Boolean(enabled);
  savePrefs({ waterReminder: state.waterReminder });
  desktop.syncState({ water_reminder: state.waterReminder });
  lastWaterRemindMs = Date.now();
  reminders.syncWaterTimer(state.waterReminder);
  syncDockStateUI();
  say(state.waterReminder ? '💧 已开启45分钟喝水护眼提醒' : '已关闭喝水提醒', 1800);
}

// Gentle low-CPU midnight auto-checkin ticker (reminders run inside ./pet/reminders.js)
setInterval(() => {
  touchDiaryToday();
  if (state.christmasMode || !toolsMenu.classList.contains('hidden')) {
    syncDockStateUI();
  }
}, 60000);

function toggleRoam(forcedValue) {
  markActivePlay();
  state.roamEnabled = typeof forcedValue === 'boolean' ? forcedValue : !state.roamEnabled;
  savePrefs({ roamEnabled: state.roamEnabled });
  syncDockStateUI();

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
  syncDockStateUI();
  say(next ? '声音打开啦♪' : '已静音', 1400);
  desktop.syncState({ sound_enabled: next });
}

function toggleKeySound(forcedValue) {
  markActivePlay();
  const next = typeof forcedValue === 'boolean' ? forcedValue : !audio.keySoundEnabled;
  audio.setKeySoundEnabled(next);
  state.keySoundEnabled = next;
  savePrefs({ keySoundEnabled: next });
  if (next) audio.playKeyClick('mid');
  syncDockStateUI();
  say(next ? '🎵 机械轴敲键音效已开启♪' : '已关闭敲键音效', 1500);
  desktop.syncState({ key_sound_enabled: next });
}

async function cycleOpacityPref() {
  markActivePlay();
  const next = await desktop.cycleOpacity();
  const target =
    next ||
    (state.opacityLevel === '100' ? '80' : state.opacityLevel === '80' ? '60' : '100');
  applyOpacityUI(target);
  syncDockStateUI();
  say(`🎨 透明度：${target}%`, 1400);
}

let updateBadgeResetTimer = null;
async function handleManualUpdateCheck() {
  markActivePlay();
  if (updateInfo?.hasUpdate) {
    const url = updateInfo.releaseUrl || RELEASES_PAGE_URL;
    desktop.openExternalUrl(url);
    say(`🆕 正在打开 v${updateInfo.latestVersion} 下载页♪`, 2200);
    return;
  }
  clearTimeout(updateBadgeResetTimer);
  if (badgePrefUpdate) badgePrefUpdate.textContent = t('检查中…');
  say('🔍 正在检查最新版本…', 1500);
  const res = await checkForAppUpdate(true);
  if (res.error) {
    if (badgePrefUpdate) badgePrefUpdate.textContent = t('失败');
    updateBadgeResetTimer = setTimeout(() => syncDockStateUI(), 2200);
    say('检查更新失败，请稍后再试', 2000);
    return;
  }
  updateInfo = res;
  syncDockStateUI();
  if (res.hasUpdate) {
    celebratePet(`🆕 发现新版 v${res.latestVersion}！再点一次去下载♪`, 3.6, '新版!');
    audio.playHappyChime();
  } else {
    if (badgePrefUpdate) badgePrefUpdate.textContent = t('已最新 ✓');
    updateBadgeResetTimer = setTimeout(() => syncDockStateUI(), 2600);
    say(`✨ 当前已是最新版 v${APP_VERSION}♪`, 2200);
  }
}

function triggerGlobeShake(withLine = false) {
  if (
    !state.christmasMode ||
    state.deskMode ||
    normalizeXmasRoamTheme(state.xmasRoamTheme) !== 'globe'
  ) {
    return;
  }
  audio.playJingleBell();
  if (roamGlobeGlass && roamXmasStage) {
    clearTimeout(roamGlobeGlass._shakeTimer);
    roamXmasStage.classList.remove('is-globe-shaking');
    roamGlobeGlass.classList.remove('is-flurry');
    void roamGlobeGlass.offsetWidth;
    roamXmasStage.classList.add('is-globe-shaking');
    roamGlobeGlass.classList.add('is-flurry');
    roamGlobeGlass._shakeTimer = setTimeout(() => {
      roamXmasStage.classList.remove('is-globe-shaking');
      roamGlobeGlass.classList.remove('is-flurry');
    }, 3200);
  }
  renderer.spawnBurst('sparkle', 8, 0, -92);
  if (withLine) {
    say('❄️ 摇一摇水晶球！下起亮晶晶的大雪啦✨', 2000);
  }
}

function renderRoamXmasStage(on, roamTheme) {
  if (!roamXmasStage || !roamGlobeGlass) return;
  const showRoam = on && !state.deskMode;
  roamXmasStage.classList.toggle('hidden', !showRoam);
  roamGlobeGlass.classList.toggle('hidden', !(showRoam && roamTheme === 'globe'));
  if (!showRoam) return;

  if (roamXmasStage.dataset.theme !== roamTheme) {
    roamXmasStage.dataset.theme = roamTheme;
    if (roamTheme === 'globe') {
      roamXmasStage.innerHTML = `
        <img class="roam-globe-img" src="${XMAS_SPRITES.snowglobe_stage}" alt="" draggable="false" />
      `;
      if (!roamGlobeGlass.innerHTML) {
        roamGlobeGlass.innerHTML = buildGlobeFlurryHtml();
      }
    } else {
      // Normal Set ① (Default): ❄️ 雪地圣诞派对 (1:1 Prototype D bottom-right snowdrift island!)
      roamXmasStage.innerHTML = `
        <div class="roam-snowy-wrap">
          ${buildSnowMoundSvg()}
          <div class="roam-snowy-tree-wrap is-lit">
            <img class="roam-snowy-tree" src="${XMAS_SPRITES.plush_tree}" alt="" draggable="false" />
            <span class="xt-star-aura" aria-hidden="true"></span>
          </div>
          <div class="roam-snowy-cocoa-wrap">
            <img class="roam-snowy-cocoa" src="${XMAS_SPRITES.cocoa_mug}" alt="" draggable="false" />
          </div>
          <img class="roam-snowy-gifts" src="${XMAS_SPRITES.gift_pile}" alt="" draggable="false" />
        </div>
      `;
    }
  }
}

function applyChristmasUI() {
  const on = Boolean(state.christmasMode);
  const rt = normalizeXmasRoamTheme(state.xmasRoamTheme);
  const activeDock = state.deskMode ? 'garland' : rt;

  stageEl.classList.toggle('is-xmas', on);
  stageEl.classList.toggle('xmas-scene-globe', on && !state.deskMode && rt === 'globe');
  stageEl.classList.toggle('xmas-roam-snowy', on && !state.deskMode && rt === 'snowy');
  stageEl.classList.toggle('xmas-dock-globe', on && activeDock === 'globe');
  stageEl.classList.toggle('xmas-dock-snowy', on && activeDock === 'snowy');
  stageEl.classList.toggle('xmas-dock-garland', on && activeDock === 'garland');

  renderRoamXmasStage(on, rt);

  if (roamXmasLights) {
    roamXmasLights.classList.add('hidden');
  }
  if (roamXmasSnow) {
    const showSnow = on && !state.deskMode && !state.powerSave && rt !== 'globe';
    if (showSnow && !roamXmasSnow.innerHTML) {
      roamXmasSnow.innerHTML = buildSnowLayerHtml(12);
    }
    roamXmasSnow.classList.toggle('hidden', !showSnow);
  }
  deskStage.setChristmasTheme(on);
  renderer.render(state);
  syncDockStateUI();
}

function setChristmasMode(enabled, silent = false, syncRust = true) {
  markActivePlay();
  const turningOn = Boolean(enabled) && !state.christmasMode;
  const changed = Boolean(enabled) !== state.christmasMode;
  state.christmasMode = Boolean(enabled);
  if (turningOn && state.powerSave) {
    setPowerSave(false);
  }
  if (changed && hasDockPopover()) {
    closeAllCards(false);
  }
  if (turningOn && !state.powerSave) {
    state.xmasAmbientOverlay = true;
    if (syncRust) desktop.setXmasAmbientOverlay(true);
  } else if (!state.christmasMode && state.xmasAmbientOverlay) {
    state.xmasAmbientOverlay = false;
    if (syncRust) desktop.setXmasAmbientOverlay(false);
  }
  savePrefs({
    christmasMode: state.christmasMode,
    xmasRoamTheme: state.xmasRoamTheme,
    xmasAmbientOverlay: state.xmasAmbientOverlay,
  });
  applyChristmasUI();
  if (syncRust) {
    desktop.syncState({
      christmas_mode: state.christmasMode,
      xmas_roam_theme: state.xmasRoamTheme,
      xmas_ambient_overlay: state.xmasAmbientOverlay,
    });
  }
  if (!silent) {
    if (state.christmasMode) {
      const cd = getChristmasCountdown();
      renderer.spawnBurst('sparkle', 7, 0, -98);
      audio.playJingleBell();
      say(`🎄 圣诞特辑已开启！${cd.label}`, 2400);
    } else {
      say('🌿 已回到日常版吉伊♪', 1600);
    }
  }
}

function setChristmasRoamTheme(theme, syncRust = true) {
  markActivePlay();
  state.christmasMode = true;
  state.xmasRoamTheme = normalizeXmasRoamTheme(theme);
  if (state.deskMode) {
    setDeskMode(false, true, syncRust);
  }
  savePrefs({ christmasMode: true, xmasRoamTheme: state.xmasRoamTheme });
  applyChristmasUI();
  if (syncRust) {
    desktop.syncState({ christmas_mode: true, xmas_roam_theme: state.xmasRoamTheme });
  }
  const meta = XMAS_ROAM_THEMES[state.xmasRoamTheme] || XMAS_ROAM_THEMES.snowy;
  if (state.xmasRoamTheme === 'globe') {
    triggerGlobeShake(false);
    say(`🔮 已切换「${meta.label}」拖动或轻点就能摇雪♪`, 2200);
  } else {
    renderer.spawnBurst('sparkle', 7, 0, -96);
    audio.playJingleBell();
    say(`❄️ 已切换「${meta.label}」和小伙伴在雪地过圣诞♪`, 2000);
  }
}

function enterChristmasDesk(syncRust = true) {
  markActivePlay();
  state.christmasMode = true;
  if (!state.deskMode) {
    setDeskMode(true, true, syncRust);
  }
  savePrefs({ christmasMode: true });
  applyChristmasUI();
  if (syncRust) {
    desktop.syncState({ christmas_mode: true });
  }
  renderer.spawnBurst('sparkle', 7, 0, -96);
  audio.playJingleBell();
  say('🎀 已切换「松枝热可可圣诞工位」一起敲键盘吧♪', 2000);
}

async function toggleChristmasAmbient(forcedValue, syncRust = true) {
  markActivePlay();
  const next = typeof forcedValue === 'boolean' ? forcedValue : !state.xmasAmbientOverlay;
  state.xmasAmbientOverlay = next;
  if (next && !state.christmasMode) {
    state.christmasMode = true;
  }
  savePrefs({
    christmasMode: state.christmasMode,
    xmasAmbientOverlay: state.xmasAmbientOverlay,
  });
  applyChristmasUI();
  if (syncRust) {
    await desktop.setXmasAmbientOverlay(next);
  }
  if (next) {
    audio.playJingleBell();
    say('✨ 桌面顶部彩灯与飘雪已开启♪', 2200);
  } else {
    say('已收起桌面全局彩灯浮层', 1500);
  }
}

function triggerXmasTrioCelebrate(customMsg = null, shouldCloseCards = true) {
  markActivePlay();
  if (shouldCloseCards) closeAllCards();
  if (state.powerSave) setPowerSave(false);
  stopWeedingGame(false);
  audio.playXmasChime();
  const msg = customMsg || '🎄 吉伊、小八、乌萨奇祝你圣诞快乐呀♪';
  if (state.deskMode) {
    deskStage.triggerXmasTrioCelebrate(5000);
    say(msg, 3400);
  } else {
    state.cameo = { who: 'xmas_trio', elapsed: 0, duration: 5.2 };
    setMode('celebrate', 5.2, msg);
    renderer.spawnBurst('sparkle', 9, 0, -104);
    renderer.spawnBurst('heart', 5, 0, -96);
    wakeRenderLoop();
  }
}

function triggerXmasGiftUnwrap(shouldCloseCards = true) {
  markActivePlay();
  if (shouldCloseCards) closeAllCards();
  if (!state.christmasMode) {
    setChristmasMode(true, true, true);
  }
  const res = unwrapTodayAdventGift();
  if (!res.alreadyOpened) {
    trackDiary('xmasGifts', 1);
  }
  syncDockStateUI();
  if (res.triggerTrio) {
    triggerXmasTrioCelebrate(`${res.prize.icon} ${res.prize.msg}`, shouldCloseCards);
  } else {
    audio.playXmasChime();
    celebratePet(`${res.prize.icon} ${res.prize.msg}`, 3.8, '礼物!');
  }
}

function setPowerSave(enabled) {
  state.powerSave = Boolean(enabled);
  savePrefs({ powerSave: state.powerSave });
  applyChristmasUI();
  syncDockStateUI();
  if (state.deskMode) {
    deskStage.setPowerSave(state.powerSave);
    say(state.powerSave ? '省电休眠…zZz' : '睡醒啦！继续一起打工♪', 1600);
  } else if (state.powerSave) {
    setMode('sleep', 99999, '省电休眠…zZz');
  } else {
    markActivePlay();
    setMode('idle', 38, '睡醒啦！嗯♪');
    triggerSquish(0.7);
  }
  desktop.syncState({ power_save: state.powerSave });
}

// Upgraded Focus Pomodoro (15 / 25 / 45 min + Pause / Resume — powered by ./pet/reminders.js!)
function startFocusPomodoro(minutes = 25) {
  markActivePlay();
  closeAllCards();
  if (state.powerSave) setPowerSave(false);
  reminders.startFocus(minutes);
}

function toggleFocusPause() {
  reminders.toggleFocusPause();
}

function stopFocusPomodoro(completed) {
  reminders.stopFocus(completed);
}

// Helper for instant single-tap close buttons (works even when transparent window is unfocused)
function bindFastTap(el, fn) {
  let handled = false;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handled = true;
    fn(e);
    setTimeout(() => {
      handled = false;
    }, 120);
  });
  el.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!handled) fn(e);
  });
}

// 5-Button Grouped Dock & Popover Listeners
btnDockPlay.addEventListener('click', () => {
  toggleDockPopover(playMenu);
  if (guideStep === 2 && !playMenu.classList.contains('hidden')) {
    enterGuideSlimRibbon('✓ ⌨️工位/拔草/抽签都在这');
  }
});
btnDockTreat.addEventListener('click', () => toggleDockPopover(treatMenu));
btnDockTools.addEventListener('click', () => {
  toggleDockPopover(toolsMenu);
  if (guideStep === 3 && !toolsMenu.classList.contains('hidden')) {
    enterGuideSlimRibbon('✓ 提醒默认关，随时可开');
  }
});
btnDockDiary.addEventListener('click', () => {
  if (state.christmasMode && xmasGiftMenu) {
    toggleDockPopover(xmasGiftMenu);
    return;
  }
  if (activeExternalCard === 'diary' || !diaryCard.classList.contains('hidden')) {
    closeAllCards();
  } else {
    openDiaryCard();
  }
});
btnDockPrefs.addEventListener('click', () => toggleDockPopover(prefsMenu));

// ⌨️ Desk Mode toggle & Desk actions inside Play popover
if (btnToggleDesk) {
  btnToggleDesk.addEventListener('click', () => {
    markActivePlay();
    closeAllCards();
    setDeskMode(!state.deskMode, true, true);
  });
}
playMenu.querySelectorAll('[data-desk]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const act = btn.dataset.desk;
    closeAllCards();
    if (!state.deskMode) setDeskMode(true, false, true);
    if (act === 'handoff') deskStage.triggerShiftHandoff();
    else if (act === 'fish') deskStage.triggerSlackFish(true);
    else if (act === 'tea') deskStage.triggerTeaBreak(true);
    else if (act === 'phone') deskStage.triggerSneakPhone(true);
    else if (act === 'offwork') deskStage.triggerOffworkKick(false);
    else if (act === 'burst') triggerDeskTypingBurst();
  });
});

// 🎮 Play Popover items
playMenu.querySelectorAll('[data-play]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const act = btn.dataset.play;
    if (act === 'weed') startWeedingGame();
    else if (act === 'cameo') triggerFriendCameo();
    else if (act === 'decide') openDecideCard();
    else if (act === 'brave') triggerBravePose();
    else if (act === 'fortune') openDailyFortune(false);
    else if (act === 'pochette') triggerPose('pochette');
  });
});
playMenu.querySelectorAll('[data-pose]').forEach((btn) => {
  btn.addEventListener('click', () => triggerPose(btn.dataset.pose));
});

// 🎄 Everyday 1-click entry + Pure Christmas Special Popover Listeners
if (btnXmasEnter) {
  btnXmasEnter.addEventListener('click', () => {
    setChristmasMode(true);
  });
}
if (btnXmasSpSnowy) {
  btnXmasSpSnowy.addEventListener('click', () => {
    closeAllCards();
    setChristmasRoamTheme('snowy');
  });
}
if (btnXmasSpGlobe) {
  btnXmasSpGlobe.addEventListener('click', () => {
    closeAllCards();
    setChristmasRoamTheme('globe');
  });
}
if (btnXmasSpCameo) {
  btnXmasSpCameo.addEventListener('click', () => {
    triggerFriendCameo();
  });
}
if (btnXmasSpSleep) {
  btnXmasSpSleep.addEventListener('click', () => {
    triggerPose('sleep');
  });
}
if (btnXmasSpWalk) {
  btnXmasSpWalk.addEventListener('click', () => {
    markActivePlay();
    closeAllCards();
    if (state.powerSave) setPowerSave(false);
    if (!state.roamEnabled) {
      state.roamEnabled = true;
      savePrefs({ roamEnabled: true });
      desktop.syncState({ roam_enabled: true });
    }
    setMode('walk', 9.5, '🎁 抱着圣诞礼盒去派送啦♪');
    syncRustWalk();
    audio.playJingleBell();
    syncDockStateUI();
  });
}
if (btnXmasSpTrio) {
  btnXmasSpTrio.addEventListener('click', () => {
    triggerXmasTrioCelebrate(null, true);
  });
}
if (btnXmasSpHandoff) {
  btnXmasSpHandoff.addEventListener('click', () => {
    closeAllCards();
    if (!state.deskMode) setDeskMode(true, false, true);
    deskStage.triggerShiftHandoff();
  });
}
if (btnXmasSpDeskTrio) {
  btnXmasSpDeskTrio.addEventListener('click', () => {
    triggerXmasTrioCelebrate(null, true);
  });
}
if (btnXmasSpFish) {
  btnXmasSpFish.addEventListener('click', () => {
    closeAllCards();
    if (!state.deskMode) setDeskMode(true, false, true);
    deskStage.triggerSlackFish(true);
  });
}
if (btnXmasSpTea) {
  btnXmasSpTea.addEventListener('click', () => {
    closeAllCards();
    if (!state.deskMode) setDeskMode(true, false, true);
    deskStage.triggerTeaBreak(true);
  });
}

// 🎁 Pure Christmas Gift Box Popover (#xmas-gift-menu) & Top-Right Pill
if (btnXmasGiftUnwrap) {
  btnXmasGiftUnwrap.addEventListener('click', () => {
    triggerXmasGiftUnwrap(true);
  });
}
if (btnXmasGiftTrio) {
  btnXmasGiftTrio.addEventListener('click', () => {
    triggerXmasTrioCelebrate(null, true);
  });
}
if (xmasGiftPill) {
  xmasGiftPill.addEventListener('pointerdown', (e) => e.stopPropagation());
  xmasGiftPill.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerXmasGiftUnwrap(true);
  });
}

// ⭐ Slim Pure-Christmas Settings Popover (#prefs-xmas-section)
if (btnXmasPrefAmbient) {
  btnXmasPrefAmbient.addEventListener('click', () => {
    toggleChristmasAmbient();
  });
}
if (btnXmasPrefSound) {
  btnXmasPrefSound.addEventListener('click', () => {
    toggleSound();
  });
}
if (btnXmasPrefRoam) {
  btnXmasPrefRoam.addEventListener('click', () => {
    if (state.deskMode) {
      closeAllCards();
      setDeskMode(false, true, true);
      return;
    }
    toggleRoam();
  });
}
if (btnXmasExit) {
  btnXmasExit.addEventListener('click', () => {
    closeAllCards();
    setChristmasMode(false);
  });
}

// 🍰 Treat Popover items
treatMenu.querySelectorAll('[data-treat]').forEach((btn) => {
  btn.addEventListener('click', () => feedTreat(btn.dataset.treat));
});

// ⏱ Tools Popover (Focus 15/25/45 + Ambience + Water Reminder + Off-Work Countdown)
toolsFocusIdle.querySelectorAll('.focus-opt').forEach((btn) => {
  btn.addEventListener('click', () => startFocusPomodoro(Number(btn.dataset.min) || 25));
});
btnToolsPause.addEventListener('click', () => {
  toggleFocusPause();
  closeAllCards();
});
btnToolsStop.addEventListener('click', () => {
  if (reminders.isFocusing()) stopFocusPomodoro(false);
  closeAllCards();
});
btnToolsAmbience.addEventListener('click', () => {
  markActivePlay();
  const next = audio.cycleAmbience();
  syncDockStateUI();
  const msg =
    next === 'rain'
      ? '🌧️ 已开启轻柔细雨白噪音'
      : next === 'fire'
        ? '🔥 已开启暖壁炉白噪音'
        : '已关闭专注白噪音';
  say(msg, 1700);
});
btnToolsWater.addEventListener('click', () => {
  markActivePlay();
  setWaterReminder(!state.waterReminder);
});
btnToolsOffwork.addEventListener('click', () => openOffworkCard());

// ⚙️ Prefs Popover (Roam / Sound / Power-Save / Guide / Size Cycle)
btnPrefRoam.addEventListener('click', () => toggleRoam());
btnPrefSound.addEventListener('click', () => toggleSound());
btnPrefPower.addEventListener('click', () => setPowerSave(!state.powerSave));
btnPrefGuide.addEventListener('click', () => startOnboarding());
btnPrefVersion.addEventListener('click', () => openWhatsNewTour(null));
if (btnPrefKeySound) {
  btnPrefKeySound.addEventListener('click', () => toggleKeySound());
}
async function toggleLockPref() {
  markActivePlay();
  const next = !state.locked;
  if (isDesktop) {
    await desktop.setClickThrough(next);
  } else {
    state.locked = next;
    syncDockStateUI();
    say(next ? '防误触锁定中（再点解锁）' : '解除锁定啦♪', 1600);
  }
}

async function cycleSizePresetUI() {
  markActivePlay();
  // Collapse side panel cleanly first so the window resizes cleanly to the new base preset
  closeAllCards();
  const next = await desktop.cycleSizePreset();
  if (next) {
    state.sizeKey = next;
  } else {
    const order = ['small', 'medium', 'large'];
    state.sizeKey = order[(order.indexOf(state.sizeKey) + 1) % order.length];
  }
  savePrefs({ sizeKey: state.sizeKey });
  syncDockStateUI();
  // Explicitly refresh scale after window resize (guards against Windows WebView2 delayed ResizeObserver)
  const syncVisualScale = () => {
    renderer.resize();
    deskStage._syncScale();
    wakeRenderLoop();
  };
  syncVisualScale();
  setTimeout(syncVisualScale, 120);
  setTimeout(syncVisualScale, 280);
  say(`📐 已切换为${SIZE_LABELS[state.sizeKey] || '经典'}`, 1400);
}

if (btnPrefOpacity) {
  btnPrefOpacity.addEventListener('click', () => cycleOpacityPref());
}
if (btnXmasPrefOpacity) {
  btnXmasPrefOpacity.addEventListener('click', () => cycleOpacityPref());
}
if (btnPrefLock) {
  btnPrefLock.addEventListener('click', () => toggleLockPref());
}
if (btnXmasPrefLock) {
  btnXmasPrefLock.addEventListener('click', () => toggleLockPref());
}
if (btnXmasPrefSize) {
  btnXmasPrefSize.addEventListener('click', () => cycleSizePresetUI());
}
if (btnPrefUpdate) {
  btnPrefUpdate.addEventListener('click', () => handleManualUpdateCheck());
}
if (btnPrefInputPerm) {
  btnPrefInputPerm.addEventListener('click', async () => {
    const granted = await desktop.requestInputPermission();
    inputPermGranted = Boolean(granted);
    syncDockStateUI();
    if (inputPermGranted) {
      closeAllCards();
      say('⌨️ 全局敲键同步已开启♪', 2000);
    } else {
      say('请在「输入监控」勾选后点下方重启生效♪', 3200);
    }
  });
}
if (btnPrefRestart) {
  btnPrefRestart.addEventListener('click', () => {
    desktop.restartApp();
  });
}
if (btnPrefLang) {
  btnPrefLang.addEventListener('click', () => {
    markActivePlay();
    const next = getLang() === 'zh-TW' ? 'zh-CN' : 'zh-TW';
    setAppLang(next, true);
    say(next === 'zh-TW' ? '🌐 已切換為繁體中文♪' : '🌐 已切换为简体中文♪', 1600);
  });
}
btnPrefSize.addEventListener('click', () => cycleSizePresetUI());

// 📓 Diary Tabs, Badge Progress & Daily 3-Item Todos
tabDiaryStats.addEventListener('click', () => switchDiaryTab('stats'));
tabDiaryTodos.addEventListener('click', () => {
  switchDiaryTab('todos');
  renderTodoList();
});
diaryBadges.addEventListener('mouseover', (e) => {
  const b = e.target.closest('.d-badge');
  if (b && b.dataset.progress) diaryBadgeHint.textContent = b.dataset.progress;
});
diaryBadges.addEventListener('click', (e) => {
  const b = e.target.closest('.d-badge');
  if (b && b.dataset.progress) diaryBadgeHint.textContent = b.dataset.progress;
});
todoForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const { items, added } = addTodayTodo(todoInput.value);
  if (added) {
    todoInput.value = '';
    renderTodoList(items);
  }
});
todoListEl.addEventListener('click', (e) => {
  const row = e.target.closest('.todo-item');
  if (!row) return;
  const id = row.dataset.id;
  if (e.target.closest('.todo-del')) {
    renderTodoList(deleteTodayTodo(id));
    return;
  }
  if (e.target.closest('.todo-check') || e.target.closest('.todo-text')) {
    const { items, completedNow } = toggleTodayTodo(id);
    renderTodoList(items);
    if (completedNow) {
      markActivePlay();
      trackDiary('todosDone', 1);
      celebratePet('🎉 好厉害！搞定一件♪', 3.4, '棒!');
      audio.playHappyChime();
    }
  }
});

// 🎲 Decision Spinner Listeners
decideCard.querySelectorAll('.dec-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeDecidePreset = btn.dataset.preset || 'lunch';
    decideCard.querySelectorAll('.dec-preset').forEach((b) =>
      b.classList.toggle('is-active', b === btn)
    );
    decideInput.value = loadDecideCustom(activeDecidePreset);
    decideResult.textContent = '点下面让吉伊帮你拍板♪';
    decideResult.classList.remove('is-winner');
  });
});
btnDecideSpin.addEventListener('click', () => spinDecision());
bindFastTap(btnDecideClose, () => {
  clearTimeout(decideSpinTimer);
  decideSpinning = false;
  closeAllCards();
});

btnFortuneRedraw.addEventListener('click', () => openDailyFortune(true));
bindFastTap(btnFortuneClose, () => closeAllCards());
bindFastTap(btnDiaryClose, () => closeAllCards());
bindFastTap(btnOffworkClose, () => closeAllCards());
bindFastTap(btnWnClose, () => {
  markCurrentVersionSeen();
  closeAllCards();
});
btnWnPrev.addEventListener('click', () => {
  if (localWnPageIdx > 0) renderLocalWhatsNew(lastWnFromVersion, localWnPageIdx - 1);
});
btnWnNext.addEventListener('click', () => {
  const rel = getLatestRelease();
  if (localWnPageIdx < rel.pages.length - 1) {
    renderLocalWhatsNew(lastWnFromVersion, localWnPageIdx + 1);
  } else {
    markCurrentVersionSeen();
    closeAllCards();
    if (state.deskMode) {
      deskStage.handleKeyPress('↵', 'right');
      say(`v${APP_VERSION} 升级完成，一起打工吧♪`, 2600);
    } else {
      setMode('celebrate', 3.6, `v${APP_VERSION} 升级完成，请多关照♪`);
    }
    renderer.spawnBurst('sparkle', 7, 0, -104);
    renderer.spawnBurst('heart', 5, 0, -96);
    audio.playHappyChime();
  }
});
wnTryRow.addEventListener('click', (e) => {
  const btn = e.target.closest('.wn-try-btn');
  if (!btn) return;
  const type = btn.dataset.action;
  if (type) handleWhatsNewTryAction(type, localWnPageIdx);
});

offworkCard.querySelectorAll('.ow-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    offworkInput.value = btn.dataset.time;
    saveOffworkTime(btn.dataset.time);
  });
});
btnOffworkSave.addEventListener('click', () => saveOffworkTime(offworkInput.value || '18:00'));
btnOffworkClear.addEventListener('click', () => saveOffworkTime(null));

bindFastTap(btnFocusToggle, () => toggleFocusPause());
bindFastTap(btnFocusStop, () => {
  if (reminders.isFocusing()) stopFocusPomodoro(false);
});
bindFastTap(btnWeedStop, () => stopWeedingGame(false));

bindFastTap(btnGuideSkip, () => {
  if (isGuideActive()) finishOnboarding(false);
});
bindFastTap(btnGuideNext, () => {
  if (isGuideActive() && guideStep < 4) {
    renderGuideStep(guideStep + 1);
  }
});
bindFastTap(btnGuideDone, () => {
  if (isGuideActive()) finishOnboarding(true);
});

// Global & Local Keyboard / Mouse Sync for Desk Worker Mode
desktop.onGlobalKey(({ key, zone }) => {
  if (state.deskMode) {
    deskStage.handleKeyPress(key, zone);
  }
});
desktop.onGlobalMouse(({ button }) => {
  if (state.deskMode) {
    deskStage.handleMouseClick(button);
  }
});
desktop.onInputPermissionChanged((granted) => {
  inputPermGranted = Boolean(granted);
  syncDockStateUI();
  if (granted && state.deskMode) {
    say('⌨️ 全局敲键同步已生效♪', 2000);
  }
});
window.addEventListener('keydown', (e) => {
  if (!state.deskMode) return;
  if (isDesktop && inputPermGranted) return; // Avoid double-trigger when OS global tap is active
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const k = e.key === ' ' ? 'SPACE' : e.key === 'Enter' ? '↵' : e.key === 'Backspace' ? '⌫' : e.key.toUpperCase();
  const leftKeys = 'QWERASDFZXCV1234TABESC';
  const rightKeys = 'UIOPJKLM890↵⌫←→↑↓';
  const zone = leftKeys.includes(k) ? 'left' : rightKeys.includes(k) ? 'right' : 'mid';
  deskStage.handleKeyPress(k.length <= 5 ? k : '✦', zone);
});

// System Tray & Right-Click Menu Commands
desktop.onCommand((cmd, payload) => {
  switch (cmd) {
    case 'lang-changed':
      setAppLang(String(payload || 'zh-CN'), false);
      say(payload === 'zh-TW' ? '🌐 已切換為繁體中文♪' : '🌐 已切换为简体中文♪', 1600);
      break;
    case 'desk-mode':
      closeAllCards();
      setDeskMode(Boolean(payload), true, false);
      break;
    case 'desk-handoff':
      closeAllCards();
      if (!state.deskMode) {
        setDeskMode(true, false, true);
        setTimeout(() => deskStage.triggerShiftHandoff(), 220);
      } else {
        deskStage.triggerShiftHandoff();
      }
      break;
    case 'desk-offwork-demo':
      closeAllCards();
      if (!state.deskMode) {
        setDeskMode(true, false, true);
        setTimeout(() => deskStage.triggerOffworkKick(false), 220);
      } else {
        deskStage.triggerOffworkKick(false);
      }
      break;
    case 'desk-quit-anim':
      closeAllCards();
      if (state.deskMode) {
        deskStage.triggerOffworkKick(true);
      }
      break;
    case 'xmas-mode':
      setChristmasMode(Boolean(payload), false, false);
      break;
    case 'xmas-ambient':
      toggleChristmasAmbient(Boolean(payload), false);
      break;
    case 'xmas-roam-theme':
      setChristmasRoamTheme(String(payload || 'snowy'), false);
      break;
    case 'xmas-desk-theme':
      enterChristmasDesk(false);
      break;
    case 'xmas-gift':
      triggerXmasGiftUnwrap();
      break;
    case 'xmas-trio':
      triggerXmasTrioCelebrate();
      break;
    case 'pose':
      triggerPose(payload);
      break;
    case 'feed':
      feedTreat(String(payload || 'cake'));
      break;
    case 'weed-game':
      startWeedingGame();
      break;
    case 'cameo':
      triggerFriendCameo();
      break;
    case 'decide':
      openDecideCard();
      break;
    case 'size-changed':
      hideLocalCardsAndPopovers();
      activeExternalCard = '';
      state.sizeKey = String(payload || 'medium');
      savePrefs({ sizeKey: state.sizeKey });
      syncDockStateUI();
      updateOverlayLock();
      renderer.resize();
      deskStage._syncScale();
      setTimeout(() => {
        renderer.resize();
        deskStage._syncScale();
        wakeRenderLoop();
      }, 140);
      break;
    case 'fortune':
      openDailyFortune(false);
      break;
    case 'diary':
      openDiaryCard();
      break;
    case 'offwork-setup':
      openOffworkCard();
      break;
    case 'water-reminder':
      setWaterReminder(Boolean(payload));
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
    case 'key-sound':
      toggleKeySound(Boolean(payload));
      break;
    case 'opacity-changed':
      applyOpacityUI(String(payload || '100'));
      syncDockStateUI();
      say(`🎨 透明度：${state.opacityLevel}%`, 1400);
      break;
    case 'boss-visibility':
      if (payload) {
        if (state.deskMode) {
          deskStage.triggerGentleBlink(120, 0);
        } else {
          triggerSquish(0.6);
        }
        say('回来陪你啦♪', 1300);
      }
      break;
    case 'check-update':
      handleManualUpdateCheck();
      break;
    case 'power-save':
      setPowerSave(Boolean(payload));
      break;
    case 'focus':
      startFocusPomodoro(Number(payload) || 25);
      break;
    case 'whats-new':
      openWhatsNewTour(null);
      break;
    case 'guide':
      startOnboarding();
      break;
    case 'ping-wake':
      triggerSquish(0.7);
      say('我在这里哦♪', 1400);
      break;
    case 'lock-changed':
      state.locked = Boolean(payload);
      syncDockStateUI();
      if (state.locked) {
        stageEl.classList.remove('show-dock');
        closeAllCards();
      }
      say(state.locked ? '防误触锁定中（托盘解锁）' : '解除锁定啦♪', 1800);
      break;
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// ZERO-LEAK EVENT-DRIVEN HYBRID SCHEDULER
// - Active play / FX / particles / walk / cameos: 45 FPS rAF
// - Calm idle / sleep / study / pochette / quiet-eat: pure CSS @keyframes!
//   JS sleeps until the exact next discrete blink or state transition (0 Canvas calls!)
// ─────────────────────────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  renderer.resize();
  wakeRenderLoop();
});

const ACTIVE_INTERVAL_MS = 1000 / 45;
const MAX_CALM_SLEEP_MS = 30000;
let lastFrameMs = performance.now();
let loopRafId = null;
let loopTimerId = null;
let lastNightCheckMs = 0;
let forceImmediateTick = false;

function cancelLoopHandles() {
  if (loopRafId !== null) {
    cancelAnimationFrame(loopRafId);
    loopRafId = null;
  }
  if (loopTimerId !== null) {
    clearTimeout(loopTimerId);
    loopTimerId = null;
  }
}

wakeRenderLoop = function wakeNow() {
  forceImmediateTick = true;
  if (loopTimerId !== null) {
    clearTimeout(loopTimerId);
    loopTimerId = null;
  }
  if (loopRafId === null) {
    loopRafId = requestAnimationFrame(tick);
  }
};

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    lastFrameMs = performance.now();
    wakeRenderLoop();
  }
});

function isActivelyAnimating() {
  if (state.deskMode) {
    return renderer.particles.length > 0;
  }
  if (state.powerSave) {
    return renderer.hasActiveFx(state);
  }
  return renderer.needsJsMotion(state) || renderer.hasActiveFx(state);
}

function tick(now) {
  loopRafId = null;
  loopTimerId = null;

  if (document.hidden) {
    lastFrameMs = now;
    loopTimerId = setTimeout(() => tick(performance.now()), 2000);
    return;
  }

  // Refresh late-night flag once per minute (23:00 - 05:59)
  if (now - lastNightCheckMs > 60000 || lastNightCheckMs === 0) {
    lastNightCheckMs = now;
    const h = new Date().getHours();
    state.isLateNight = h >= 23 || h < 6;
  }

  const isActive = isActivelyAnimating();
  const elapsedMs = Math.max(0, now - lastFrameMs);
  if (isActive && !forceImmediateTick && elapsedMs < ACTIVE_INTERVAL_MS - 1) {
    loopRafId = requestAnimationFrame(tick);
    return;
  }

  forceImmediateTick = false;
  lastFrameMs = now;
  const realDt = Math.min(elapsedMs / 1000, 60);
  const animDt = Math.min(realDt, 0.12);
  state.time += realDt;

  // Natural zero-jitter eye blinking + occasional cute double-blink during calm idle (classic mode only)
  if (!state.deskMode && state.mode === 'idle' && !state.isDragging) {
    state.blinkTimer -= realDt;
    if (state.blinkTimer <= 0) {
      if (state.isBlinking) {
        state.isBlinking = false;
        if (state.doubleBlinkPhase === 1) {
          state.doubleBlinkPhase = 2;
          state.blinkTimer = 0.12;
        } else {
          state.doubleBlinkPhase = 0;
          state.blinkTimer = 3.2 + Math.random() * 3.8;
        }
      } else {
        state.isBlinking = true;
        state.blinkTimer = 0.13;
        if (state.doubleBlinkPhase === 2) {
          state.doubleBlinkPhase = 3;
        } else if (Math.random() < 0.25) {
          state.doubleBlinkPhase = 1;
        } else {
          state.doubleBlinkPhase = 0;
        }
      }
    }
  } else {
    state.isBlinking = false;
    state.doubleBlinkPhase = 0;
  }

  // Elastic squish & weeding pull-lean decay
  if (state.squish > 0.004) {
    state.squishPhase += animDt * 24;
    state.squish *= Math.exp(-animDt * 6.5);
  } else {
    state.squish = 0;
  }
  if (Math.abs(state.pullLean) > 0.01) {
    state.pullLean *= Math.exp(-animDt * 8.0);
  } else {
    state.pullLean = 0;
  }

  // Friend cameo timeline (Hachiware / Usagi)
  if (state.cameo) {
    state.cameo.elapsed += animDt;
    if (state.cameo.elapsed >= state.cameo.duration) {
      state.cameo = null;
      renderer.releaseCameos();
    }
  }

  // Slow, unobtrusive circadian transitions (paused in Desk Mode, which has its own worker rhythm!)
  if (
    !state.deskMode &&
    !isGuideActive() &&
    state.weeds.length === 0 &&
    !state.isDragging &&
    state.mode !== 'pomodoro' &&
    !state.powerSave
  ) {
    state.modeTimer -= realDt;
    if (state.modeTimer <= 0) {
      pickNextQuietMode();
    }
  }

  renderer.updateParticles(animDt, state);
  if (state.deskMode) {
    // In Desk Mode, body/keyboard/chair are pure DOM+SVG+CSS; only touch <canvas> for burst particles!
    renderer.renderFxOnly(state);
  } else {
    renderer.render(state);
  }

  // Schedule next frame:
  // - Active physics / FX: smooth 45 FPS via rAF
  // - Desk Mode with no burst particles: 100% asleep (0 timer wakeups until spawnBurst / exit Desk Mode!)
  // - Classic calm / sleep / study / pochette / quiet-eat: sleep until exact next blink or mode transition!
  if (isActivelyAnimating()) {
    loopRafId = requestAnimationFrame(tick);
  } else if (!state.deskMode) {
    let nextDelayMs = MAX_CALM_SLEEP_MS;
    if (state.mode === 'idle' && !state.isDragging) {
      nextDelayMs = Math.min(nextDelayMs, Math.max(25, Math.ceil(state.blinkTimer * 1000)));
    }
    if (
      !isGuideActive() &&
      state.weeds.length === 0 &&
      !state.isDragging &&
      state.mode !== 'pomodoro' &&
      !state.powerSave
    ) {
      nextDelayMs = Math.min(nextDelayMs, Math.max(50, Math.ceil(state.modeTimer * 1000)));
    }
    loopTimerId = setTimeout(() => tick(performance.now()), nextDelayMs);
  }
}

// Version-aware startup flow:
// - Brand-new user -> full 5-step interactive onboarding
// - Returning user upgrading from v1.0.0 -> interactive v1.1.0 What's New tour beside Chiikawa
// - Already seen current version -> 100% quiet startup!
try {
  const startup = detectStartupExperience();
  if (startup.kind === 'onboarding') {
    setTimeout(() => {
      if (!state.powerSave) startOnboarding();
    }, 550);
  } else if (startup.kind === 'upgrade-silent') {
    markCurrentVersionSeen();
    setTimeout(() => {
      if (!state.powerSave) {
        say(`✨ 已更新至 v${APP_VERSION}，更轻更省内存♪`, 3200);
      }
    }, 750);
  } else if (startup.kind === 'upgrade') {
    setTimeout(() => {
      if (!state.powerSave) openWhatsNewTour(startup.fromVersion);
    }, 650);
  }
} catch {
  // ignore
}

cancelLoopHandles();
loopRafId = requestAnimationFrame(tick);
} // end initPetApp
