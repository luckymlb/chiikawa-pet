import { t } from '../i18n.js';
import chiikawaIdle from '../assets/sprites/desk/chiikawa_idle.png';
import chiikawaWork from '../assets/sprites/desk/chiikawa_work.png';
import chiikawaEffort from '../assets/sprites/desk/chiikawa_effort.png';
import chiikawaBlink from '../assets/sprites/desk/chiikawa_blink.png';
import chiikawaCheer from '../assets/sprites/desk/chiikawa_cheer.png';
import chiikawaSleep from '../assets/sprites/desk/chiikawa_sleep.png';
import chiikawaPet from '../assets/sprites/desk/chiikawa_pet.png';
import chiikawaTea from '../assets/sprites/desk/chiikawa_tea.png';
import chiikawaFish from '../assets/sprites/desk/chiikawa_fish.png';
import chiikawaPhone from '../assets/sprites/desk/chiikawa_phone.png';
import chiikawaStartled from '../assets/sprites/desk/chiikawa_startled.png';
import chiikawaHappy from '../assets/sprites/classic/happy.png';

import hachiwareIdle from '../assets/sprites/desk/hachiware_idle.png';
import hachiwareWork from '../assets/sprites/desk/hachiware_work.png';
import hachiwareEffort from '../assets/sprites/desk/hachiware_effort.png';
import hachiwareBlink from '../assets/sprites/desk/hachiware_blink.png';
import hachiwareCheer from '../assets/sprites/desk/hachiware_cheer.png';
import hachiwareSleep from '../assets/sprites/desk/hachiware_sleep.png';
import hachiwarePet from '../assets/sprites/desk/hachiware_pet.png';
import hachiwareTea from '../assets/sprites/desk/hachiware_tea.png';
import hachiwareFish from '../assets/sprites/desk/hachiware_fish.png';
import hachiwarePhone from '../assets/sprites/desk/hachiware_phone.png';
import hachiwareStand from '../assets/sprites/desk/hachiware_stand.png';

/**
 * Zero-Leak Desk Worker Stage (⌨️ 吉伊 ↔ 小八 工位打工模式).
 *
 * Pure DOM + Crisp Inline SVG + GPU-composited CSS animations:
 * - Real-time keyboard tapping paws + 3D perspective pastel backlit keycaps + floating keycap projections
 * - High-APM frantic typing sweat mode
 * - Peek-from-behind-keyboard "粗现" entrance & kick-desk "下班!!" exit
 * - Short idle warm tea (Chiikawa) / boba milk tea (Hachiware) breaks
 * - Long idle swivel-chair "摸鱼中…" hugging blue fish & sneaky lookout phone browsing
 * - Late-night / deep-idle dozing on keyboard with instant startled wake-up on first keystroke
 * - Healing petting hand stroking head with squished-ear blissful reaction
 * - Full 4.4s Chiikawa ↔ Hachiware High-Five Shift Handoff with per-character pink/sky-blue theme switch!
 */

export const DESK_CHARACTERS = {
  chiikawa: {
    id: 'chiikawa',
    name: '吉伊',
    themeClass: 'theme-chiikawa',
    sprites: {
      idle: chiikawaIdle,
      work: chiikawaWork,
      effort: chiikawaEffort,
      blink: chiikawaBlink,
      cheer: chiikawaCheer,
      sleep: chiikawaSleep,
      pet: chiikawaPet,
      tea: chiikawaTea,
      fish: chiikawaFish,
      phone: chiikawaPhone,
      startled: chiikawaStartled,
      stand: chiikawaHappy,
    },
    teaText: '呼呼~',
    teaSpeech: '喝口热茶歇一会儿♪',
    fishSpeech: '摸鱼中…嘘♪',
    phoneSpeech: '悄悄刷一下手机…',
    handoffLine: '吉伊接班啦！嗯！',
  },
  hachiware: {
    id: 'hachiware',
    name: '小八',
    themeClass: 'theme-hachiware',
    sprites: {
      idle: hachiwareIdle,
      work: hachiwareWork,
      effort: hachiwareEffort,
      blink: hachiwareBlink,
      cheer: hachiwareCheer,
      sleep: hachiwareSleep,
      pet: hachiwarePet,
      tea: hachiwareTea,
      fish: hachiwareFish,
      phone: hachiwarePhone,
      startled: hachiwareStand,
      stand: hachiwareStand,
    },
    teaText: '滋~',
    teaSpeech: '吸一口珍珠奶茶♪',
    fishSpeech: '小八也在摸鱼中…♪',
    phoneSpeech: '偷偷刷会儿手机…',
    handoffLine: '小八来接班啦！交给我吧♪',
  },
};

// Perspective mini mechanical keyboard layout (4 compact rows inside SVG viewBox 0 0 256 76)
const KB_ROWS = [
  ['ESC', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'],
  ['TAB', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '↵'],
  ['Z', 'X', 'C', 'V', 'SPACE', 'B', 'N', 'M', '←', '→'],
];

function buildKeyboardSvg() {
  const keyMap = new Map();
  let keysSvg = '';
  // Balanced real-desk ergonomics inside 280x66 SVG:
  // Keyboard x=30..212 (182px wide, exact center X=121px == character center!),
  // Mouse snugly on the right x=220..248 (left margin 30px, right margin 32px -> dead centered!).
  const kbLeft = 38;
  const kbWidth = 166;
  const rowY = [10, 20.5, 31, 41.5];
  const rowH = 8.6;

  KB_ROWS.forEach((row, rIdx) => {
    const expand = rIdx * 1.6;
    const x0 = kbLeft - expand;
    const totalW = kbWidth + expand * 2;
    const gap = 1.8;

    const weights = row.map((k) => {
      if (k === 'SPACE') return 3.2;
      if (k === '↵' || k === '⌫' || k === 'TAB' || k === 'ESC') return 1.35;
      return 1;
    });
    const sumW = weights.reduce((a, b) => a + b, 0);
    const usableW = totalW - gap * (row.length - 1);

    let cx = x0;
    const y = rowY[rIdx];
    row.forEach((label, idx) => {
      const w = (weights[idx] / sumW) * usableW;
      const isAccent = label === 'ESC' || label === '↵' || label === 'SPACE' || label === '⌫';
      const keyId = `k-${rIdx}-${idx}`;
      const centerX = cx + w / 2;
      const centerY = y + rowH / 2;
      keyMap.set(label, { id: keyId, x: centerX, y: centerY });

      const displayText =
        label === 'SPACE' ? '' : label.length > 2 ? label.slice(0, 1) : label;
      keysSvg += `
        <g id="${keyId}" class="kb-key${isAccent ? ' is-accent' : ''}" data-key="${label}">
          <rect x="${cx.toFixed(1)}" y="${(y + 1.2).toFixed(1)}" width="${w.toFixed(1)}" height="${rowH.toFixed(1)}" rx="2.3" class="kb-cap-side" />
          <rect x="${cx.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${rowH.toFixed(1)}" rx="2.3" class="kb-cap-top" />
          ${
            displayText
              ? `<text x="${centerX.toFixed(1)}" y="${(centerY + 2.0).toFixed(1)}" text-anchor="middle" class="kb-cap-txt">${displayText}</text>`
              : ''
          }
        </g>`;
      cx += w + gap;
    });
  });

  const svg = `
    <svg class="desk-hw-svg" viewBox="0 0 280 66" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Soft grounded shadows beneath keyboard & right-hand mouse -->
      <ellipse cx="121" cy="59.5" rx="92" ry="6" fill="rgba(62,44,38,0.13)" />
      <ellipse cx="235" cy="58.5" rx="17" ry="4.8" fill="rgba(62,44,38,0.12)" />

      <!-- Sleek 3D Perspective Hand-Drawn Mechanical Keyboard (Center X = 121px) -->
      <g id="desk-kb-svg" class="desk-kb-g">
        <path d="M33 11 C33.5 7 36.8 4.8 41 4.8 L201 4.8 C205.2 4.8 208.5 7 209 11 L212.5 52 C213 56.8 209.4 60.2 204.5 60.2 L37.5 60.2 C32.6 60.2 29 56.8 29.5 52 Z" class="kb-base-shadow" />
        <path d="M33 8.8 C33.5 5.2 36.8 3 41 3 L201 3 C205.2 3 208.5 5.2 209 8.8 L212 48.5 C212.4 53 209 56.2 204.5 56.2 L37.5 56.2 C33 56.2 29.6 53 30 48.5 Z" class="kb-deck" />
        <path d="M36 8.5 L206 8.5 L208.5 52 L33.5 52 Z" class="kb-well" />
        ${keysSvg}
      </g>

      <!-- Matching Pastel Mouse snugly on the Right (Natural desk layout!) -->
      <g id="desk-mouse-svg" class="desk-mouse-g">
        <rect x="221" y="24" width="26" height="34" rx="12.5" class="mouse-body" />
        <path d="M222.5 38 C227.5 40 240.5 40 245.5 38" stroke="#3E2C26" stroke-width="1.9" stroke-linecap="round" />
        <line x1="234" y1="25" x2="234" y2="39" stroke="#3E2C26" stroke-width="1.9" />
        <path id="mouse-btn-l" d="M222.5 37.5 L222.5 33.5 C222.5 28.2 227 25.2 233.2 25.2 L233.2 38.5 Z" class="mouse-btn" />
        <path id="mouse-btn-r" d="M234.8 25.2 C241 25.2 245.5 28.2 245.5 33.5 L245.5 37.5 L234.8 38.5 Z" class="mouse-btn" />
        <rect x="232.2" y="28.5" width="3.6" height="6.2" rx="1.8" class="mouse-wheel" />
      </g>
    </svg>
  `;

  return { svg, keyMap };
}

function buildChairSvg() {
  return `
    <svg class="desk-chair-svg" viewBox="0 0 140 160" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Chair rolling base & pole (peeking below) -->
      <line x1="70" y1="112" x2="70" y2="140" stroke="#3E2C26" stroke-width="5" stroke-linecap="round" />
      <path d="M40 144 Q70 135 100 144" stroke="#3E2C26" stroke-width="4.5" stroke-linecap="round" />
      <circle cx="40" cy="147" r="4.2" fill="#5D4842" stroke="#3E2C26" stroke-width="2" />
      <circle cx="70" cy="147" r="4.2" fill="#5D4842" stroke="#3E2C26" stroke-width="2" />
      <circle cx="100" cy="147" r="4.2" fill="#5D4842" stroke="#3E2C26" stroke-width="2" />
      <!-- Cute rounded pastel swivel chair backrest -->
      <path d="M36 42 C36 22 50 14 76 14 C103 14 118 26 118 52 C118 82 110 108 98 118 L42 118 C36 104 36 66 36 42 Z" class="chair-back-fill" />
      <!-- Soft inner highlight cushion -->
      <path d="M46 42 C46 28 57 22 76 22 C96 22 108 32 108 52 C108 75 102 98 93 108 L50 108 C46 95 46 62 46 42 Z" class="chair-cushion-fill" />
      <!-- Seat cushion edge -->
      <rect x="28" y="104" width="84" height="19" rx="9.5" class="chair-seat-fill" />
    </svg>
  `;
}

function buildPetHandSvg() {
  return `
    <svg class="pet-hand-svg" viewBox="0 0 64 54" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 24 C8 14 14 6 24 8 C28 9 32 11 36 11 C42 11 49 14 52 21 C55 28 50 37 42 39 C36 40.5 31 39 27 38 C22 41 14 39 11 33 C9 29 10 26 12 24 Z" fill="#FFE0C8" stroke="#3E2C26" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M22 25 C25 29 29 31 34 31" stroke="#3E2C26" stroke-width="2" stroke-linecap="round" />
      <path d="M30 22 C33 26 37 28 42 28" stroke="#3E2C26" stroke-width="2" stroke-linecap="round" />
      <path d="M39 20 C41 23 44 25 47 25" stroke="#3E2C26" stroke-width="2" stroke-linecap="round" />
      <ellipse cx="22" cy="18" rx="4" ry="2.2" fill="rgba(255,255,255,0.45)" />
    </svg>
  `;
}

export class DeskStage {
  constructor(rootEl, callbacks = {}) {
    this.rootEl = rootEl;
    this.cb = callbacks; // { onSpawnBurst, onSay, onSound, onCharChanged }
    this.active = false;
    this.charId = 'chiikawa';
    this.pose = 'idle'; // idle | typing | sweat | sleep | pet | tea | fish | phone | startled | peek | handoff | offwork
    this.busySequence = false;

    this._keyTimestamps = [];
    this._typedSinceEnter = 0;
    this._typingBurstCount = 0;
    this._lastBlinkMs = 0;
    this._altPaw = 0;
    this._typingResetTimer = null;
    this._sweatEndTimer = null;
    this._sweatCooldownUntilMs = 0;
    this._cheerTimer = null;
    this._blinkTimer = null;
    this._blinkEndTimer = null;
    this._petTimer = null;
    this._seqTimers = new Set();
    this._idlePollInterval = null;
    this._idleChecking = false;
    this._lastActivityMs = Date.now();
    this._nextBreakAfterMs = 26000 + Math.random() * 14000;
    this._breakCooldownUntilMs = 0;
    this._projPoolIdx = 0;
    this._keyElMap = new Map();
    this._mouseWiggleTimer = null;
    this._warmedChars = new Set();

    this._buildDom();
  }

  _preloadCoreForChar(charId) {
    if (this._warmedChars.has(charId)) return;
    const ch = DESK_CHARACTERS[charId];
    if (!ch) return;
    this._warmedChars.add(charId);
    // Warm only the 5 core typing/idle sprites without pinning strong JS references!
    for (const key of ['idle', 'work', 'effort', 'cheer', 'blink']) {
      const url = ch.sprites[key];
      if (!url) continue;
      const im = new Image();
      im.decoding = 'async';
      im.src = url;
    }
  }

  _buildDom() {
    const { svg: kbSvg, keyMap } = buildKeyboardSvg();
    this.keyMap = keyMap;

    this.rootEl.innerHTML = `
      <div class="desk-scene theme-chiikawa" id="desk-scene">
        <!-- Swivel Chair Layer -->
        <div class="desk-chair-wrap" id="desk-chair-wrap">
          ${buildChairSvg()}
        </div>

        <!-- Incoming / Outgoing High-Five Partner (hidden except during shift handoff) -->
        <div class="desk-partner-wrap hidden" id="desk-partner-wrap">
          <img id="desk-partner-img" class="desk-char-img" alt="" draggable="false" />
        </div>

        <!-- Main Desk Character -->
        <div class="desk-char-wrap" id="desk-char-wrap">
          <img id="desk-char-img" class="desk-char-img" alt="" draggable="false" />
          <!-- Organic Animated Sweat Drops (keeps smooth seated silhouette with zero harsh jump!) -->
          <div class="desk-sweat-fx" id="desk-sweat-fx">
            <svg viewBox="0 0 132 132" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path class="sw-drop d1" d="M104 34 Q109 42 104 45.5 Q99 42 104 34 Z" fill="#BCE8FF" stroke="#3E2C26" stroke-width="1.8" stroke-linejoin="round" />
              <path class="sw-drop d2" d="M114 48 Q118 54 114 57 Q110 54 114 48 Z" fill="#BCE8FF" stroke="#3E2C26" stroke-width="1.7" stroke-linejoin="round" />
              <path class="sw-drop d3" d="M24 38 Q19 45 24 48.5 Q29 45 24 38 Z" fill="#BCE8FF" stroke="#3E2C26" stroke-width="1.8" stroke-linejoin="round" />
            </svg>
          </div>
        </div>

        <!-- Healing Petting Hand (on top of head when stroked) -->
        <div class="desk-pet-hand hidden" id="desk-pet-hand">
          ${buildPetHandSvg()}
        </div>

        <!-- Sleeping zZz (pure CSS, zero canvas!) -->
        <div class="desk-zzz" id="desk-zzz">
          <span class="dz1">z</span>
          <span class="dz2">z</span>
          <span class="dz3">Z</span>
        </div>

        <!-- Tea / Boba Steam & Sipping FX -->
        <div class="desk-steam" id="desk-steam">
          <span class="ds-wisp w1"></span>
          <span class="ds-wisp w2"></span>
        </div>

        <!-- Comic Callout Text (粗现 / 摸鱼中… / 下班!! / 拍!! / 滋~ / !) -->
        <div class="desk-callout hidden" id="desk-callout"></div>

        <!-- Foreground 3D Mechanical Keyboard & Mouse -->
        <div class="desk-hw-wrap" id="desk-hw-wrap">
          ${kbSvg}
          <!-- Dynamic Paws right atop keyboard (Bongo-style live typing!) -->
          <div class="desk-paws" id="desk-paws">
            <div class="desk-paw paw-left" id="desk-paw-l"></div>
            <div class="desk-paw paw-right" id="desk-paw-r"></div>
          </div>
          <!-- Recycled 3D Keycap Glow Projections (pure CSS, 0 Canvas calls!) -->
          <div class="desk-proj-layer" id="desk-proj-layer">
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
          </div>
        </div>
      </div>
    `;

    this.sceneEl = this.rootEl.querySelector('#desk-scene');
    this.chairWrap = this.rootEl.querySelector('#desk-chair-wrap');
    this.charWrap = this.rootEl.querySelector('#desk-char-wrap');
    this.charImg = this.rootEl.querySelector('#desk-char-img');
    this.partnerWrap = this.rootEl.querySelector('#desk-partner-wrap');
    this.partnerImg = this.rootEl.querySelector('#desk-partner-img');
    this.petHandEl = this.rootEl.querySelector('#desk-pet-hand');
    this.sweatFxEl = this.rootEl.querySelector('#desk-sweat-fx');
    this.zzzEl = this.rootEl.querySelector('#desk-zzz');
    this.steamEl = this.rootEl.querySelector('#desk-steam');
    this.calloutEl = this.rootEl.querySelector('#desk-callout');
    this.hwWrap = this.rootEl.querySelector('#desk-hw-wrap');
    this.pawsEl = this.rootEl.querySelector('#desk-paws');
    this.pawL = this.rootEl.querySelector('#desk-paw-l');
    this.pawR = this.rootEl.querySelector('#desk-paw-r');
    this.mouseSvg = this.rootEl.querySelector('#desk-mouse-svg');
    this.mouseBtnL = this.rootEl.querySelector('#mouse-btn-l');
    this.mouseBtnR = this.rootEl.querySelector('#mouse-btn-r');
    this.projEls = Array.from(this.rootEl.querySelectorAll('.key-proj'));

    // Cache every SVG key element once (zero querySelector calls during live typing!)
    this._keyElMap.clear();
    for (const [label, info] of this.keyMap.entries()) {
      const el = this.rootEl.querySelector(`#${info.id}`);
      if (el) this._keyElMap.set(label, { el, x: info.x, y: info.y });
    }

    this._applyCharacterVisuals();
    this._syncScale();

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this._syncScale());
      this._ro.observe(this.rootEl);
    }
  }

  _syncScale() {
    const rect = this.rootEl.getBoundingClientRect();
    const w = rect.width || 280;
    const h = rect.height || 240;
    const scale = Math.min(w / 280, h / 240);
    this.rootEl.style.setProperty('--desk-scale', scale.toFixed(4));
  }

  _clearSeqTimers() {
    for (const id of this._seqTimers) {
      clearTimeout(id);
    }
    this._seqTimers.clear();
  }

  _after(ms, fn) {
    const id = setTimeout(() => {
      this._seqTimers.delete(id);
      fn();
    }, ms);
    this._seqTimers.add(id);
    return id;
  }

  _getChar() {
    return DESK_CHARACTERS[this.charId] || DESK_CHARACTERS.chiikawa;
  }

  _applyCharacterVisuals() {
    const ch = this._getChar();
    this.sceneEl.classList.remove('theme-chiikawa', 'theme-hachiware');
    this.sceneEl.classList.add(ch.themeClass);
    this._setSprite('idle');
  }

  _setSprite(key) {
    const ch = this._getChar();
    const url = ch.sprites[key] || ch.sprites.idle;
    if (this.charImg.getAttribute('src') !== url) {
      this.charImg.src = url;
    }
  }

  _setCallout(text, variant = '') {
    if (!text) {
      this.calloutEl.classList.add('hidden');
      this.calloutEl.className = 'desk-callout hidden';
      return;
    }
    this.calloutEl.textContent = t(text);
    this.calloutEl.className = `desk-callout ${variant}`.trim();
  }

  _clearBlinkTimers() {
    clearTimeout(this._blinkTimer);
    clearTimeout(this._blinkEndTimer);
    this._blinkTimer = null;
    this._blinkEndTimer = null;
  }

  /**
   * Distraction-free interaction-triggered blink (no periodic timer while idle!).
   * Fires only once on natural moments (e.g. relaxing after typing, or cursor hover).
   */
  triggerGentleBlink(delayMs = 0, cooldownMs = 0) {
    if (!this.active || this.pose !== 'idle') return;
    const now = Date.now();
    if (cooldownMs > 0 && now - this._lastBlinkMs < cooldownMs) return;
    this._clearBlinkTimers();
    const run = () => {
      if (!this.active || this.pose !== 'idle') return;
      this._lastBlinkMs = Date.now();
      this._setSprite('blink');
      this._blinkEndTimer = setTimeout(() => {
        if (!this.active || this.pose !== 'idle') return;
        this._setSprite('idle');
      }, 125);
    };
    if (delayMs > 0) {
      this._blinkTimer = setTimeout(run, delayMs);
    } else {
      run();
    }
  }

  _setPoseState(nextPose) {
    if (this.pose === nextPose && this.sceneEl.classList.contains(`is-${nextPose}`)) {
      return;
    }
    this.pose = nextPose;
    const states = [
      'is-idle',
      'is-typing',
      'is-sweat',
      'is-cheer',
      'is-sleep',
      'is-pet',
      'is-tea',
      'is-fish',
      'is-phone',
      'is-startled',
      'is-peek',
      'is-handoff',
      'is-offwork',
    ];
    this.sceneEl.classList.remove(...states);
    this.sceneEl.classList.add(`is-${nextPose}`);

    const showPaws =
      nextPose === 'idle' ||
      nextPose === 'typing' ||
      nextPose === 'sweat' ||
      nextPose === 'cheer';
    this.pawsEl.classList.toggle('is-hidden', !showPaws);
    this.zzzEl.classList.toggle('is-active', nextPose === 'sleep');
    this.steamEl.classList.toggle('is-active', nextPose === 'tea');
    this.sweatFxEl?.classList.toggle('is-active', nextPose === 'sweat');

    if (nextPose !== 'idle') {
      this._clearBlinkTimers();
    }

    // Silhouette-locked facial progression: idle -> work (typing) -> effort (sprint) -> cheer (Enter!)
    // Zero periodic blink timer in idle so peripheral vision stays 100% distraction-free!
    if (nextPose === 'idle' || nextPose === 'peek') {
      this._setSprite('idle');
    } else if (nextPose === 'typing') {
      this._setSprite('work');
    } else if (nextPose === 'sweat') {
      this._setSprite('effort');
    } else if (nextPose === 'cheer') {
      this._setSprite('cheer');
    } else if (nextPose === 'sleep') {
      this._setSprite('sleep');
    } else if (nextPose === 'pet') {
      this._setSprite('pet');
    } else if (nextPose === 'tea') {
      this._setSprite('tea');
    } else if (nextPose === 'fish') {
      this._setSprite('fish');
    } else if (nextPose === 'phone') {
      this._setSprite('phone');
    } else if (nextPose === 'startled') {
      this._setSprite('startled');
    }
  }

  setCharacter(charId) {
    if (!DESK_CHARACTERS[charId]) return;
    this.charId = charId;
    this._preloadCoreForChar(this.charId);
    this._applyCharacterVisuals();
  }

  activate(charId = null, playEntrance = true) {
    if (charId && DESK_CHARACTERS[charId]) {
      this.charId = charId;
    }
    this.active = true;
    this.rootEl.classList.remove('hidden');
    this._preloadCoreForChar(this.charId);
    this._syncScale();
    this._applyCharacterVisuals();
    this._lastActivityMs = Date.now();
    this._startIdleMonitor();

    if (playEntrance) {
      this.playPeekEntrance();
    } else {
      this._setPoseState('idle');
      this._setCallout('');
    }
  }

  deactivate() {
    this.active = false;
    this.busySequence = false;
    this._clearSeqTimers();
    this._clearBlinkTimers();
    clearTimeout(this._typingResetTimer);
    clearTimeout(this._sweatEndTimer);
    clearTimeout(this._cheerTimer);
    clearTimeout(this._petTimer);
    clearTimeout(this._mouseWiggleTimer);
    clearTimeout(this.pawL?._tapTimer);
    clearTimeout(this.pawR?._tapTimer);
    for (const { el } of this._keyElMap.values()) {
      clearTimeout(el._litTimer);
      el.classList.remove('is-lit');
    }
    for (const el of this.projEls) {
      clearTimeout(el._projTimer);
      el.classList.remove('is-pop-a', 'is-pop-b');
    }
    this._keyTimestamps.length = 0;
    clearInterval(this._idlePollInterval);
    this._idlePollInterval = null;
    this._idleChecking = false;
    this._setCallout('');
    this.petHandEl.classList.add('hidden');
    this.partnerWrap.classList.add('hidden');
    this.rootEl.classList.add('hidden');
  }

  /**
   * 🎬 开机「粗现」仪式感入场：先从键盘后探出小脑袋和小爪子，然后丝滑弹入转椅开工！
   */
  playPeekEntrance() {
    if (!this.active) return;
    this._clearSeqTimers();
    this.busySequence = true;
    this.partnerWrap.classList.add('hidden');
    this.petHandEl.classList.add('hidden');
    this._setPoseState('peek');
    this._setCallout('');
    this.sceneEl.classList.remove('peek-pop');
    void this.sceneEl.offsetWidth;

    this._after(80, () => {
      this.sceneEl.classList.add('peek-pop');
      this._setCallout('粗现', 'is-pop');
      this.cb.onSound?.('chirp');
    });

    this._after(1050, () => {
      this.sceneEl.classList.remove('peek-pop');
      this.busySequence = false;
      this._setPoseState('idle');
    });

    this._after(1750, () => {
      if (this.pose === 'idle') this._setCallout('');
    });
  }

  /**
   * ⌨️ 实时敲键响应：点亮对应 3D 键帽 + 弹出粉/蓝光投影 + 小手交替敲击 + 高频连击爆汗！
   */
  handleKeyPress(keyLabel = '✦', zone = 'mid') {
    if (!this.active || this.busySequence) return;
    const now = Date.now();
    const wasResting =
      this.pose === 'sleep' ||
      this.pose === 'fish' ||
      this.pose === 'phone' ||
      this.pose === 'tea';
    this._lastActivityMs = now;

    // Wake up startled if sleeping or slacking!
    if (wasResting) {
      this._wakeUpStartled();
    }

    const norm = String(keyLabel || '✦').toUpperCase();
    const isEnterCelebrate = norm === '↵' && this._typedSinceEnter >= 4;
    if (norm === '↵') {
      this._typedSinceEnter = 0;
    } else {
      this._typedSinceEnter += 1;
    }
    this._typingBurstCount += 1;

    // Track rolling 1.4s sprint speed for brief, cute high-APM effort+sweat burst!
    // Everyday typing shows the adorable hardworking `work` expression;
    // pressing Enter after a phrase flashes a proud `cheer` smile!
    this._keyTimestamps.push(now);
    const cutoff = now - 1400;
    while (this._keyTimestamps.length && this._keyTimestamps[0] < cutoff) {
      this._keyTimestamps.shift();
    }
    const isSprint = this._keyTimestamps.length >= 11;

    if (!wasResting && this.pose !== 'pet') {
      if (isEnterCelebrate && this.pose !== 'sweat') {
        clearTimeout(this._cheerTimer);
        this._setPoseState('cheer');
        this._setCallout('');
        this._cheerTimer = setTimeout(() => {
          if (this.pose === 'cheer') {
            this._setPoseState('idle');
          }
        }, 620);
      } else if (isSprint && this.pose !== 'sweat' && now >= this._sweatCooldownUntilMs) {
        clearTimeout(this._cheerTimer);
        this._setPoseState('sweat');
        this._setCallout('');
        this._sweatCooldownUntilMs = now + 12000;
        clearTimeout(this._sweatEndTimer);
        this._sweatEndTimer = setTimeout(() => {
          if (this.pose === 'sweat') {
            const recentlyTyped = Date.now() - this._lastActivityMs < 450;
            this._setPoseState(recentlyTyped ? 'typing' : 'idle');
          }
        }, 1750);
      } else if (this.pose !== 'sweat') {
        clearTimeout(this._cheerTimer);
        this._setPoseState('typing');
        this._setCallout('');
      }
    }

    // Alternate / zone-matched typing paws
    let useLeft = zone === 'left';
    if (zone === 'mid') {
      this._altPaw = 1 - this._altPaw;
      useLeft = this._altPaw === 0;
    }
    this._tapPaw(useLeft ? this.pawL : this.pawR);

    // Light up cached SVG keycap + launch 3D glowing projection (ZERO forced layout reflows!)
    let keyInfo = this._keyElMap.get(norm);
    if (!keyInfo) {
      const fallbacks =
        zone === 'left'
          ? ['A', 'S', 'D', 'F', 'E', 'W']
          : zone === 'right'
            ? ['J', 'K', 'L', 'I', 'O', '↵']
            : ['SPACE', 'G', 'H', 'T', 'N'];
      const pick = fallbacks[Math.floor(Math.random() * fallbacks.length)];
      keyInfo = this._keyElMap.get(pick);
    }
    if (keyInfo) {
      const { el: keyEl, x, y } = keyInfo;
      keyEl.classList.add('is-lit');
      clearTimeout(keyEl._litTimer);
      keyEl._litTimer = setTimeout(() => keyEl.classList.remove('is-lit'), 160);
      this._launchKeyProjection(norm === 'SPACE' ? '␣' : norm, x, y);
    }

    clearTimeout(this._typingResetTimer);
    this._typingResetTimer = setTimeout(() => {
      const hadBurst = this._typingBurstCount >= 3;
      this._typingBurstCount = 0;
      if (this.pose === 'typing' || this.pose === 'sweat') {
        clearTimeout(this._sweatEndTimer);
        this._setPoseState('idle');
        if (hadBurst) {
          this.triggerGentleBlink(180, 4500);
        }
      }
    }, 680);
  }

  _tapPaw(pawEl) {
    if (!pawEl) return;
    pawEl.classList.add('is-tap');
    clearTimeout(pawEl._tapTimer);
    pawEl._tapTimer = setTimeout(() => pawEl.classList.remove('is-tap'), 105);
  }

  _launchKeyProjection(text, svgX, svgY) {
    const el = this.projEls[this._projPoolIdx];
    this._projPoolIdx = (this._projPoolIdx + 1) % this.projEls.length;
    if (!el) return;
    // Alternate two identical animation classes (is-pop-a / is-pop-b) -> restarts animation with 0 forced reflow!
    const useA = !el.classList.contains('is-pop-a');
    const drift = ((Math.random() - 0.5) * 14).toFixed(1);
    el.textContent = text;
    el.style.left = `${svgX.toFixed(1)}px`;
    el.style.top = `${(svgY - 4).toFixed(1)}px`;
    el.style.setProperty('--proj-dx', `${drift}px`);
    el.classList.remove('is-pop-a', 'is-pop-b');
    el.classList.add(useA ? 'is-pop-a' : 'is-pop-b');
    clearTimeout(el._projTimer);
    el._projTimer = setTimeout(() => el.classList.remove('is-pop-a', 'is-pop-b'), 560);
  }

  /**
   * 🖱️ 全局鼠标点击微联动
   */
  handleMouseClick(button = 'left') {
    if (!this.active || this.busySequence) return;
    const wasResting =
      this.pose === 'sleep' ||
      this.pose === 'fish' ||
      this.pose === 'phone' ||
      this.pose === 'tea';
    this._lastActivityMs = Date.now();
    if (wasResting) {
      this._wakeUpStartled();
    }

    const btnEl = button === 'right' ? this.mouseBtnR : this.mouseBtnL;
    if (btnEl) {
      btnEl.classList.add('is-clicked');
      clearTimeout(btnEl._mTimer);
      btnEl._mTimer = setTimeout(() => btnEl.classList.remove('is-clicked'), 160);
    }
    if (this.mouseSvg) {
      this.mouseSvg.classList.add('is-wiggle');
      clearTimeout(this._mouseWiggleTimer);
      this._mouseWiggleTimer = setTimeout(
        () => this.mouseSvg.classList.remove('is-wiggle'),
        190
      );
    }
  }

  _wakeUpStartled() {
    this._setPoseState('startled');
    this._setCallout('！', 'is-alert');
    this.cb.onSound?.('squeak');
    this._breakCooldownUntilMs = Date.now() + 18000;
    this._after(520, () => {
      if (this.pose === 'startled') {
        this._setPoseState('idle');
        this._setCallout('');
      }
    });
  }

  /**
   * 🖐️ 治愈揉头手动画
   */
  triggerHeadPet() {
    if (!this.active || this.busySequence) return;
    this._lastActivityMs = Date.now();
    this._breakCooldownUntilMs = Date.now() + 15000;
    this._setPoseState('pet');
    this._setCallout('');
    this.petHandEl.classList.remove('hidden', 'is-stroking');
    void this.petHandEl.offsetWidth;
    this.petHandEl.classList.add('is-stroking');

    this.cb.onSpawnBurst?.('heart', 4, 0, -108);
    this.cb.onSound?.('chirp');

    clearTimeout(this._petTimer);
    this._petTimer = setTimeout(() => {
      this.petHandEl.classList.add('hidden');
      this.petHandEl.classList.remove('is-stroking');
      if (this.pose === 'pet') {
        this._setPoseState('idle');
      }
    }, 2200);
  }

  /**
   * ☕ 喝热茶（吉伊） / 🧋 吸珍珠奶茶（小八）
   */
  triggerTeaBreak(manual = false) {
    if (!this.active || this.busySequence) return;
    const ch = this._getChar();
    this._setPoseState('tea');
    this._setCallout(ch.teaText, 'is-sip');
    if (manual) {
      this.cb.onSay?.(ch.teaSpeech, 2000);
      this.cb.onSound?.('chirp');
    }
    this._breakCooldownUntilMs = Date.now() + 35000;
    this._after(6500, () => {
      if (this.pose === 'tea') {
        this._setPoseState('idle');
        this._setCallout('');
      }
    });
  }

  /**
   * 🐟 转椅摸鱼「摸鱼中…」
   */
  triggerSlackFish(manual = false) {
    if (!this.active || this.busySequence) return;
    const ch = this._getChar();
    this._setPoseState('fish');
    this._setCallout('摸鱼中…', 'is-vertical');
    if (manual) {
      this.cb.onSay?.(ch.fishSpeech, 2200);
      this.cb.onSound?.('chirp');
    }
  }

  /**
   * 📱 左右放风 · 偷偷玩手机
   */
  triggerSneakPhone(manual = false) {
    if (!this.active || this.busySequence) return;
    const ch = this._getChar();
    this._setPoseState('phone');
    this._setCallout('👀', 'is-sneak');
    if (manual) {
      this.cb.onSay?.(ch.phoneSpeech, 2200);
      this.cb.onSound?.('chirp');
    }
  }

  /**
   * 💤 趴桌打盹
   */
  triggerDeskSleep(manual = false) {
    if (!this.active || this.busySequence) return;
    this._setPoseState('sleep');
    this._setCallout('');
    if (manual) {
      this.cb.onSay?.('趴一会儿…敲键盘就会醒哦 zZz', 2200);
    }
  }

  /**
   * 🤝 4.4s 吉伊 ↔ 小八 击掌交接换班完整动画（专属粉/蓝转椅与键盘无缝切换！）
   */
  triggerShiftHandoff() {
    if (!this.active || this.busySequence) return;
    this._clearSeqTimers();
    this.busySequence = true;
    this._lastActivityMs = Date.now();
    this._breakCooldownUntilMs = Date.now() + 25000;
    this.petHandEl.classList.add('hidden');

    const prevChar = this._getChar();
    const nextId = this.charId === 'chiikawa' ? 'hachiware' : 'chiikawa';
    const nextChar = DESK_CHARACTERS[nextId];

    // Prepare incoming partner sprite on the left
    this.partnerImg.src = nextChar.sprites.stand;
    this.partnerWrap.classList.remove('hidden', 'phase-enter', 'phase-clap', 'phase-sit');
    this.sceneEl.classList.remove('ho-prep', 'ho-clap', 'ho-swap', 'ho-settle');

    this._setPoseState('handoff');
    this._setSprite('stand');
    this._setCallout('');

    // Phase 1 (0.05s): Outgoing pet hops off chair toward center; chair glides right; keyboard lowers gently
    this._after(50, () => {
      this.sceneEl.classList.add('ho-prep');
      this.partnerWrap.classList.remove('hidden');
      void this.partnerWrap.offsetWidth;
      this.partnerWrap.classList.add('phase-enter');
    });

    // Phase 2 (1.15s): HIGH-FIVE CLAP!! Golden sparkles + hearts + "拍!!" callout!
    this._after(1150, () => {
      this.sceneEl.classList.add('ho-clap');
      this.partnerWrap.classList.add('phase-clap');
      this._setCallout('拍!!', 'is-clap');
      this.cb.onSpawnBurst?.('sparkle', 8, -4, -98);
      this.cb.onSpawnBurst?.('heart', 5, -4, -92);
      this.cb.onSound?.('chime');
    });

    // Phase 3 (2.15s): Outgoing pet exits left waving; chair morphs to incoming partner's pastel theme!
    this._after(2150, () => {
      this._setCallout('');
      this.sceneEl.classList.add('ho-swap');
      this.partnerWrap.classList.add('phase-sit');
      // Switch chair & keyboard theme seamlessly right as incoming partner climbs in!
      this.sceneEl.classList.remove(prevChar.themeClass);
      this.sceneEl.classList.add(nextChar.themeClass);
    });

    // Phase 4 (3.35s): Incoming partner settles in seat, keyboard rises back up!
    this._after(3350, () => {
      this.charId = nextId;
      this._setSprite('idle');
      this.partnerWrap.classList.add('hidden');
      this.partnerWrap.classList.remove('phase-enter', 'phase-clap', 'phase-sit');
      this.sceneEl.classList.remove('ho-prep', 'ho-clap', 'ho-swap');
      this.sceneEl.classList.add('ho-settle');
      this.cb.onCharChanged?.(nextId);
      this.cb.onSay?.(nextChar.handoffLine, 2200);
      this.cb.onSound?.('chirp');
    });

    // Finish (4.1s): Ready to type!
    this._after(4100, () => {
      this.sceneEl.classList.remove('ho-settle');
      this.busySequence = false;
      this._setPoseState('idle');
    });
  }

  /**
   * 🚪 蹬桌下班动画：一脚蹬开转椅潇洒滑出屏幕 + 手写大字「下班!!」
   * @param {boolean} stayGone - true when exiting app; false when demo/offwork celebration (returns gently after 3.2s)
   */
  triggerOffworkKick(stayGone = false) {
    if (!this.active) return;
    this._clearSeqTimers();
    this.busySequence = true;
    this.petHandEl.classList.add('hidden');
    this.partnerWrap.classList.add('hidden');

    this._setPoseState('offwork');
    this._setSprite('effort');
    this.sceneEl.classList.remove('kick-go');
    void this.sceneEl.offsetWidth;

    this._after(140, () => {
      this._setSprite('stand');
      this.sceneEl.classList.add('kick-go');
      this._setCallout('下班！', 'is-offwork');
      this.cb.onSpawnBurst?.('sparkle', 9, 0, -96);
      this.cb.onSound?.('chime');
    });

    if (!stayGone) {
      this._after(2900, () => {
        this.sceneEl.classList.remove('kick-go');
        this.busySequence = false;
        this.playPeekEntrance();
      });
    }
  }

  /**
   * Background natural worker rhythm (uses real OS idle seconds when on desktop!)
   */
  _startIdleMonitor() {
    clearInterval(this._idlePollInterval);
    this._idlePollInterval = setInterval(async () => {
      if (!this.active || this.busySequence || this._idleChecking || document.hidden) return;
      this._idleChecking = true;
      try {
        const now = Date.now();
        let idleMs = now - this._lastActivityMs;
        if (this.cb.getOsIdleSecs) {
          const osIdleSec = await this.cb.getOsIdleSecs();
          if (!this.active || this.busySequence) return;
          // If user moved mouse/typed globally even without Input Monitoring permission, sync!
          if (osIdleSec < 2.2) {
            if (
              this.pose === 'sleep' ||
              this.pose === 'fish' ||
              this.pose === 'phone'
            ) {
              this._lastActivityMs = now;
              this._wakeUpStartled();
              return;
            }
            this._lastActivityMs = now;
            idleMs = 0;
          } else {
            idleMs = Math.max(idleMs, osIdleSec * 1000);
          }
        }

        const hour = new Date().getHours();
        const isLateNight = hour >= 23 || hour < 6;

        // Deep idle (5 min daytime / 90s late night) -> doze off on keyboard
        if (idleMs >= (isLateNight ? 90000 : 300000)) {
          if (this.pose !== 'sleep') {
            this.triggerDeskSleep(false);
          }
          return;
        }

        // Long idle (2 min) -> swivel chair slacking ("摸鱼中…" or sneaky phone!)
        if (idleMs >= 120000 && this.pose === 'idle') {
          if (Math.random() < 0.55) {
            this.triggerSlackFish(false);
          } else {
            this.triggerSneakPhone(false);
          }
          return;
        }

        // Short idle (25–45s) -> cozy tea / boba break
        if (
          idleMs >= this._nextBreakAfterMs &&
          now >= this._breakCooldownUntilMs &&
          this.pose === 'idle'
        ) {
          this._nextBreakAfterMs = 28000 + Math.random() * 18000;
          this.triggerTeaBreak(false);
        }
      } finally {
        this._idleChecking = false;
      }
    }, 5000);
  }
}
