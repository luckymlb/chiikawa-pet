import idleUrl from '../assets/sprites/classic/idle.png';
import blinkUrl from '../assets/sprites/classic/blink.png';
import happyUrl from '../assets/sprites/classic/happy.png';
import cryUrl from '../assets/sprites/classic/cry.png';
import walkUrl from '../assets/sprites/classic/walk.png';
import walk2Url from '../assets/sprites/classic/walk2.png';
import braveUrl from '../assets/sprites/classic/brave.png';
import sleepUrl from '../assets/sprites/classic/sleep.png';
import studyUrl from '../assets/sprites/classic/study.png';
import eatUrl from '../assets/sprites/classic/eat.png';
import eatGingerbreadUrl from '../assets/sprites/classic/eat_gingerbread.png';
import eatMilkUrl from '../assets/sprites/classic/eat_milk.png';
import eatRamenUrl from '../assets/sprites/classic/eat_ramen.png';
import pochetteUrl from '../assets/sprites/classic/pochette.png';
import cameoHachiwareUrl from '../assets/sprites/classic/cameo_hachiware.png';
import cameoUsagiUrl from '../assets/sprites/classic/cameo_usagi.png';
import {
  XMAS_SPRITES,
  getXmasRoamSpriteOverride,
} from './christmas.js';

/**
 * Zero-Leak Hybrid DOM + CSS + On-Demand Canvas Chiikawa Renderer.
 *
 * Architecture:
 * - Chiikawa's body, grounded shadow, 220ms pose crossfade, calm breathing/nodding/nibbling,
 *   and sleeping "z" are rendered via native hardware-composited DOM + CSS `@keyframes`.
 *   During all calm/idle/sleep/study/pochette/quiet-eat states (95%+ of uptime), the 2D
 *   `<canvas>` is untouched AND released (`0x0`), preventing macOS WebKit.GPU Metal 2D
 *   Canvas surface accumulation over multi-hour sessions!
 * - The transparent `<canvas>` overlay wakes strictly on demand for temporary effects
 *   (particles, weeding grass & 4-leaf clover, warm milk/ramen steam, onboarding pulse,
 *   Hachiware/Usagi friend cameos) and releases immediately once effects finish.
 */

const INK = '#3E2C26';

export const SKINS = [
  {
    id: 'classic',
    name: '经典吉伊',
    sprites: {
      idle: idleUrl,
      blink: blinkUrl,
      happy: happyUrl,
      cry: cryUrl,
      walk: walkUrl,
      walk2: walk2Url,
      brave: braveUrl,
      sleep: sleepUrl,
      study: studyUrl,
      eat: eatUrl,
      eat_gingerbread: eatGingerbreadUrl,
      eat_milk: eatMilkUrl,
      eat_ramen: eatRamenUrl,
      pochette: pochetteUrl,
    },
  },
];

export class ChiikawaRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = null; // Lazy-initialized strictly when FX are needed!
    this._onWake = typeof options.onWake === 'function' ? options.onWake : null;

    this.visualEl = document.getElementById('pet-visual');
    this.motionEl = document.getElementById('pet-motion');
    this.spriteSlots = [
      document.getElementById('pet-sprite-a'),
      document.getElementById('pet-sprite-b'),
    ];
    this.zzzEl = document.getElementById('pet-zzz');
    this.xmasAccEl = document.getElementById('pet-xmas-acc');
    this._activeXmasKey = '';

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 220;
    this.height = 240;
    this._canvasAllocated = false;
    this._canvasW = 0;
    this._canvasH = 0;

    this.particles = [];

    // Active DOM sprite state (dual-slot GPU-composited 220ms crossfade)
    this._activeSlot = 0;
    this._activeSkinId = SKINS[0].id;
    this._activeSpriteKey = 'idle';
    this._activeFlipped = false;
    this._motionClass = 'anim-idle';
    this._wasDragging = false;
    this._wasSleepingZzz = false;
    this._wasLateNightZzz = false;

    // Lazy cameo image cache (loaded only when a friend visits & released right after!)
    this._cameoUrls = {
      hachiware: cameoHachiwareUrl,
      usagi: cameoUsagiUrl,
      xmas_hachiware: XMAS_SPRITES.hachiware_santa_idle,
      xmas_usagi: XMAS_SPRITES.usagi_floppy_idle,
      xmas_trio: XMAS_SPRITES.trio,
    };
    this.cameos = {};

    // Initialize first visible sprite cleanly
    const [slotA, slotB] = this.spriteSlots;
    if (slotA) {
      slotA.src = SKINS[0].sprites.idle;
      slotA.style.opacity = '1';
      slotA.style.zIndex = '2';
    }
    if (slotB) {
      slotB.style.opacity = '0';
      slotB.style.zIndex = '1';
    }

    // Start with 0x0 canvas backing store (zero Metal IOSurface until FX are needed!)
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.resize();

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.canvas);
    }
  }

  isTransitioning() {
    // 220ms pose crossfade runs natively via CSS opacity transition (0 JS frames needed!)
    return false;
  }

  needsJsMotion(state) {
    if (state.isDragging) return false;
    if (state.cameo) return true;
    if (state.squish > 0.005) return true;
    if (state.pullLean && Math.abs(state.pullLean) > 0.01) return true;
    return (
      state.mode === 'walk' ||
      state.mode === 'cry' ||
      state.mode === 'brave' ||
      state.mode === 'pet' ||
      state.mode === 'celebrate' ||
      (state.mode === 'eat' && !state.eatQuiet)
    );
  }

  hasActiveFx(state) {
    if (this.particles.length > 0) return true;
    if (Array.isArray(state.weeds) && state.weeds.length > 0) return true;
    if (state.guideTarget === 'head' || state.guideTarget === 'belly') return true;
    if (state.cameo) return true;
    if (
      state.mode === 'eat' &&
      !state.eatQuiet &&
      (state.treat === 'milk' || state.treat === 'ramen')
    ) {
      return true;
    }
    return false;
  }

  releaseCameos() {
    this.cameos = {};
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(120, rect.width || window.innerWidth || 220);
    this.height = Math.max(120, rect.height || window.innerHeight || 240);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    const scale = Math.min(this.width / 220, this.height / 240);
    const groundY = this.height - 42 * scale;
    if (this.visualEl) {
      this.visualEl.style.setProperty('--pet-scale', scale.toFixed(4));
      this.visualEl.style.setProperty('--ground-y', `${groundY.toFixed(2)}px`);
      this.visualEl.parentElement?.style.setProperty('--pet-scale', scale.toFixed(4));
    }

    if (this._canvasAllocated) {
      this._ensureCanvasAllocated();
    }
  }

  _ensureCanvasAllocated() {
    if (!this.ctx) {
      this.ctx = this.canvas.getContext('2d');
    }
    const targetW = Math.round(this.width * this.dpr);
    const targetH = Math.round(this.height * this.dpr);
    if (!this._canvasAllocated || this._canvasW !== targetW || this._canvasH !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this._canvasW = targetW;
      this._canvasH = targetH;
      this._canvasAllocated = true;
    }
  }

  _releaseCanvas() {
    if (!this._canvasAllocated) return;
    this.canvas.width = 0;
    this.canvas.height = 0;
    this._canvasW = 0;
    this._canvasH = 0;
    this._canvasAllocated = false;
  }

  spawnBurst(kind, count = 4, originX = 0, originY = -92) {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 56;
      this.particles.push({
        kind,
        x: originX + spread * 0.5,
        y: originY + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 28,
        vy: kind === 'tear' ? 28 + Math.random() * 34 : -26 - Math.random() * 26,
        life: 0,
        maxLife: kind === 'tear' ? 0.65 + Math.random() * 0.3 : 1.0 + Math.random() * 0.55,
        size: 0.8 + Math.random() * 0.42,
        rot: (Math.random() - 0.5) * 0.36,
      });
    }
    this._onWake?.();
  }

  updateParticles(dt, state) {
    // Note: sleeping "z" is handled by pure CSS (.pet-zzz-layer), so sleep generates 0 particles!
    if (state.mode === 'cry' && Math.random() < dt * 6.5) {
      const side = Math.random() > 0.5 ? 1 : -1;
      this.particles.push({
        kind: 'tear',
        x: side * 20,
        y: -70,
        vx: side * (16 + Math.random() * 14),
        vy: -12 + Math.random() * 10,
        life: 0,
        maxLife: 0.62,
        size: 0.9,
        rot: 0,
      });
    } else if (state.mode === 'pet' && Math.random() < dt * (state.petLevel > 1 ? 5.2 : 3.2)) {
      this.spawnBurst(
        Math.random() > 0.35 ? 'heart' : 'note',
        1,
        (Math.random() - 0.5) * 40,
        -104
      );
    } else if (state.mode === 'walk' && Math.random() < dt * 2.2) {
      this.particles.push({
        kind: 'puff',
        x: -state.facing * 24,
        y: -6,
        vx: -state.facing * 16,
        vy: -9,
        life: 0,
        maxLife: 0.48,
        size: 0.62,
        rot: 0,
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'tear') {
        p.vy += 175 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  _pickSpriteKey(state) {
    // While quietly dragging to reposition, keep current calm pose (pause walk into idle)
    if (state.isDragging && state.mode === 'walk') {
      return 'idle';
    }
    switch (state.mode) {
      case 'happy':
      case 'pet':
      case 'celebrate':
        return 'happy';
      case 'eat':
        if (state.treat === 'gingerbread') return 'eat_gingerbread';
        if (state.treat === 'milk') return 'eat_milk';
        if (state.treat === 'ramen') return 'eat_ramen';
        return 'eat';
      case 'study':
      case 'pomodoro':
        return 'study';
      case 'pochette':
        return 'pochette';
      case 'cry':
        return 'cry';
      case 'walk':
        // Real 2-frame alternating leg stride synced with bouncy step!
        return Math.floor(state.time * 5.2) % 2 === 0 ? 'walk' : 'walk2';
      case 'brave':
        return 'brave';
      case 'sleep':
        return 'sleep';
      default:
        return state.isBlinking ? 'blink' : 'idle';
    }
  }

  _syncDomSprite(state) {
    const skin = SKINS[state.skinIndex] || SKINS[0];
    const spriteKey = this._pickSpriteKey(state);
    const xmasOverride = state.christmasMode
      ? getXmasRoamSpriteOverride(
          state.xmasRoamTheme,
          state.mode,
          state.treat,
          state.isBlinking
        )
      : null;
    const nextUrl = xmasOverride || skin.sprites[spriteKey] || skin.sprites.idle;
    const effectiveKey = xmasOverride
      ? `xmas:${state.xmasRoamTheme || 'globe'}:${state.mode}:${state.treat}:${state.isBlinking ? 1 : 0}`
      : spriteKey;
    const shouldFlip =
      (spriteKey === 'walk' || spriteKey === 'walk2' || (!xmasOverride && spriteKey === 'brave')) &&
      state.facing > 0;

    // When Christmas mode is ON and a special expressive pose (cry / ramen / cake / milk)
    // uses the base sprite, perch our authentic watercolor drooping Santa hat on Chiikawa's head!
    if (this.xmasAccEl) {
      const showHatOverlay = Boolean(state.christmasMode) && !xmasOverride;
      this.xmasAccEl.classList.toggle('hidden', !showHatOverlay);
      if (showHatOverlay) {
        if (!this.xmasAccEl.dataset.ready) {
          this.xmasAccEl.dataset.ready = '1';
          this.xmasAccEl.innerHTML = `<img class="xmas-hat-overlay-img" src="${XMAS_SPRITES.santa_hat}" alt="" draggable="false" />`;
        }
        this.xmasAccEl.classList.toggle('is-cry-pose', spriteKey === 'cry');
        this.xmasAccEl.classList.toggle('is-eat-pose', spriteKey.startsWith('eat'));
        this.xmasAccEl.classList.toggle('is-flipped', shouldFlip);
      }
    }

    // Hide solo pet briefly when centered Christmas Trio Celebration is active;
    // toggle walking class on parent so stationary snowy props fade smoothly during desktop stroll!
    if (this.visualEl) {
      this.visualEl.classList.toggle('is-trio-celebrating', state.cameo?.who === 'xmas_trio');
      this.visualEl.parentElement?.classList.toggle('is-roam-walking', state.mode === 'walk');
    }

    const currSlot = this.spriteSlots[this._activeSlot];
    const nextSlot = this.spriteSlots[1 - this._activeSlot];
    if (!currSlot || !nextSlot) return;

    const keyChanged = effectiveKey !== this._activeSpriteKey || skin.id !== this._activeSkinId;
    if (keyChanged) {
      const isXmasBlinkSwap =
        Boolean(xmasOverride) &&
        this._activeSpriteKey.startsWith('xmas:') &&
        effectiveKey.slice(0, -1) === this._activeSpriteKey.slice(0, -1);
      const isRapidPair =
        isXmasBlinkSwap ||
        (!xmasOverride &&
          skin.id === this._activeSkinId &&
          ((effectiveKey === 'blink' && this._activeSpriteKey === 'idle') ||
            (effectiveKey === 'idle' && this._activeSpriteKey === 'blink') ||
            (effectiveKey === 'walk' && this._activeSpriteKey === 'walk2') ||
            (effectiveKey === 'walk2' && this._activeSpriteKey === 'walk')));

      if (isRapidPair) {
        currSlot.style.transition = 'none';
        currSlot.src = nextUrl;
        currSlot.classList.toggle('is-flipped', shouldFlip);
        currSlot.style.opacity = '1';
        nextSlot.style.transition = 'none';
        nextSlot.style.opacity = '0';
      } else {
        // 220ms smooth hardware-composited crossfade (zero JS frame loop!)
        nextSlot.style.transition = 'none';
        nextSlot.style.opacity = '0';
        nextSlot.style.zIndex = '2';
        nextSlot.src = nextUrl;
        nextSlot.classList.toggle('is-flipped', shouldFlip);

        currSlot.style.zIndex = '1';
        // Flush initial opacity:0 so the opacity transition triggers reliably
        void nextSlot.offsetWidth;

        nextSlot.style.transition = 'opacity 220ms ease-in-out';
        currSlot.style.transition = 'opacity 220ms ease-in-out';
        nextSlot.style.opacity = '1';
        currSlot.style.opacity = '0';

        this._activeSlot = 1 - this._activeSlot;
      }

      this._activeSkinId = skin.id;
      this._activeSpriteKey = effectiveKey;
      this._activeFlipped = shouldFlip;
    } else if (shouldFlip !== this._activeFlipped) {
      currSlot.classList.toggle('is-flipped', shouldFlip);
      this._activeFlipped = shouldFlip;
    }
  }

  _pickCalmMotionClass(state) {
    if (state.isDragging) return 'anim-drag';
    if (state.mode === 'sleep') {
      return state.isLateNight || state.powerSave ? 'anim-sleep-late' : 'anim-sleep';
    }
    if (state.mode === 'study' || state.mode === 'pomodoro') return 'anim-study';
    if (state.mode === 'eat' && state.eatQuiet) return 'anim-eat-quiet';
    return 'anim-idle';
  }

  _computeActiveMotion(state) {
    const t = state.time;
    const liftOffset = state.isDragging ? -6 : 0;
    let bodyX = 0;
    let bodyY = 0;
    let tilt = 0;
    let sx = 1;
    let sy = 1;

    if (state.isDragging) {
      sx = 0.985;
      sy = 1.02;
    } else if (state.mode === 'walk') {
      const step = Math.abs(Math.sin(t * 10.4));
      bodyY = -step * 6.2;
      tilt = Math.sin(t * 10.4) * 0.05;
      sx = 1 + (0.5 - step) * 0.045;
      sy = 1 - (0.5 - step) * 0.045;
    } else if (state.mode === 'cry') {
      bodyX = Math.sin(t * 36) * 2.0;
      bodyY = Math.abs(Math.sin(t * 14)) * -2.0;
      sx = 1 + Math.sin(t * 14) * 0.024;
      sy = 1 - Math.sin(t * 14) * 0.024;
    } else if (state.mode === 'brave') {
      bodyX = Math.sin(t * 30) * 1.4;
      tilt = Math.sin(t * 12) * 0.032;
      sx = 1 + Math.sin(t * 12) * 0.018;
      sy = 1 - Math.sin(t * 12) * 0.018;
    } else if (state.mode === 'pet') {
      tilt = Math.sin(t * 5.2) * 0.065;
      sx = 1.045 + Math.sin(t * 5.2) * 0.024;
      sy = 0.955 - Math.sin(t * 5.2) * 0.024;
    } else if (state.mode === 'sleep') {
      const sleepFreq = state.isLateNight ? 1.05 : 1.4;
      const breath = Math.sin(t * sleepFreq);
      bodyY = 3;
      sx = 1.018 + breath * 0.016;
      sy = 0.982 - breath * 0.016;
    } else if (state.mode === 'eat') {
      if (state.eatQuiet) {
        const breath = Math.sin(t * 1.8) * 0.011;
        const cycle = t % 4.2;
        const nibble =
          cycle < 1.15
            ? Math.pow(Math.max(0, Math.sin((cycle / 1.15) * Math.PI * 2)), 1.8)
            : 0;
        tilt = Math.sin(t * 1.2) * 0.012;
        sx = 1 + breath + nibble * 0.012;
        sy = 1 - breath - nibble * 0.012;
      } else if (state.treat === 'milk') {
        // Cozy warm milk sipping: ultra-gentle sip tilt, zero hopping
        const sip = Math.sin(t * 1.9);
        tilt = sip * 0.024;
        sx = 1 + sip * 0.014;
        sy = 1 - sip * 0.014;
      } else {
        // Active user-fed cake / gingerbread / ramen: organic 2-bite chew/slurp + savoring pause
        const cycle = t % 2.4;
        const chew =
          cycle < 1.15
            ? Math.pow(Math.max(0, Math.sin((cycle / 1.15) * Math.PI * 2)), 1.6)
            : 0;
        bodyY = -chew * (state.treat === 'ramen' ? 0.9 : 1.1);
        tilt = Math.sin(t * 2.2) * 0.022;
        sx = 1 + chew * 0.02;
        sy = 1 - chew * 0.02;
      }
    } else if (state.mode === 'celebrate') {
      const jump = Math.abs(Math.sin(t * 8.8));
      bodyY = -jump * 12.5;
      sx = 1 + (0.5 - jump) * 0.055;
      sy = 1 - (0.5 - jump) * 0.055;
    } else if (state.mode === 'study' || state.mode === 'pomodoro') {
      const nod = Math.sin(t * 3.4);
      tilt = nod * 0.028;
      sx = 1 + nod * 0.014;
      sy = 1 - nod * 0.014;
    } else {
      const breath = Math.sin(t * 2.3);
      sx = 1 + breath * 0.016;
      sy = 1 - breath * 0.016;
    }

    if (state.squish > 0.005) {
      const sq = Math.sin(state.squishPhase) * state.squish * 0.14;
      sx += sq;
      sy -= sq;
    }

    if (state.pullLean && Math.abs(state.pullLean) > 0.01) {
      tilt += state.pullLean * 0.22;
      bodyX += state.pullLean * 7;
    }

    // Make room gently on the left when a friend visits for a side-by-side cameo!
    if (state.cameo) {
      const { elapsed, duration } = state.cameo;
      const enterP = Math.min(1, elapsed / 0.55);
      const exitP = Math.max(0, Math.min(1, (duration - elapsed) / 0.55));
      const presence = Math.min(enterP, exitP);
      const eased = presence * presence * (3 - 2 * presence);
      bodyX += -26 * eased;
    }

    return { bodyX, bodyY, liftOffset, tilt, sx, sy };
  }

  render(state) {
    // 1. Sync shadow & sleeping CSS "z"
    const dragging = Boolean(state.isDragging);
    if (dragging !== this._wasDragging) {
      this.visualEl?.classList.toggle('is-dragging', dragging);
      this._wasDragging = dragging;
    }

    const showZzz = state.mode === 'sleep' && !state.powerSave && !dragging;
    const lateZzz = Boolean(state.isLateNight);
    if (showZzz !== this._wasSleepingZzz || lateZzz !== this._wasLateNightZzz) {
      if (this.zzzEl) {
        this.zzzEl.classList.toggle('is-sleeping', showZzz);
        this.zzzEl.classList.toggle('is-late-night', lateZzz);
      }
      this._wasSleepingZzz = showZzz;
      this._wasLateNightZzz = lateZzz;
    }

    // 2. Sync pure-white Nagano Chiikawa sprite (dual <img> 220ms GPU crossfade)
    this._syncDomSprite(state);

    // 3. Sync body motion: pure CSS @keyframes when calm/sleeping, JS transform when active!
    const jsMotion = this.needsJsMotion(state);
    let motion = null;
    if (jsMotion) {
      motion = this._computeActiveMotion(state);
      if (this.motionEl) {
        if (this._motionClass !== 'anim-js') {
          this.motionEl.className = 'pet-motion anim-js';
          this._motionClass = 'anim-js';
        }
        this.motionEl.style.transform = `translate3d(${motion.bodyX.toFixed(2)}px, ${(
          motion.liftOffset + motion.bodyY
        ).toFixed(2)}px, 0) rotate(${motion.tilt.toFixed(4)}rad) scale(${motion.sx.toFixed(
          4
        )}, ${motion.sy.toFixed(4)})`;
      }
    } else if (this.motionEl) {
      const nextClass = this._pickCalmMotionClass(state);
      if (this._motionClass !== nextClass) {
        this.motionEl.style.transform = '';
        this.motionEl.className = `pet-motion ${nextClass}`;
        this._motionClass = nextClass;
      }
    }

    // 4. On-Demand FX Overlay Canvas (0 canvas calls & 0x0 memory whenever FX are idle!)
    if (!this.hasActiveFx(state)) {
      this._releaseCanvas();
      return;
    }

    this._ensureCanvasAllocated();
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const h = this.height;
    const t = state.time;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const scale = Math.min(w / 220, h / 240);
    const cx = w * 0.5;
    const groundY = h - 42 * scale;

    // Body-attached FX (warm steam, expressive particles, onboarding touch-target pulse)
    const hasWarmSteam =
      state.mode === 'eat' &&
      !state.eatQuiet &&
      (state.treat === 'milk' || state.treat === 'ramen');
    const hasGuidePulse = state.guideTarget === 'head' || state.guideTarget === 'belly';
    if (hasWarmSteam || this.particles.length > 0 || hasGuidePulse) {
      const m = motion || {
        bodyX: 0,
        bodyY: state.mode === 'sleep' ? 3 : 0,
        liftOffset: dragging ? -6 : 0,
        tilt: 0,
        sx: 1,
        sy: 1,
      };
      ctx.save();
      ctx.translate(cx + m.bodyX * scale, groundY + (m.liftOffset + m.bodyY) * scale);
      ctx.scale(scale, scale);
      ctx.rotate(m.tilt);
      ctx.scale(m.sx, m.sy);

      if (hasWarmSteam) {
        this._drawWarmSteam(ctx, t, state.treat === 'ramen');
      }
      if (this.particles.length > 0) {
        this._drawParticles(ctx);
      }
      if (hasGuidePulse) {
        this._drawGuidePulse(ctx, state.guideTarget, t);
      }
      ctx.restore();
    }

    // Ground-anchored FX: Grass Tufts & Rare 🍀 Lucky 4-Leaf Clover
    if (Array.isArray(state.weeds) && state.weeds.length > 0) {
      ctx.save();
      ctx.translate(cx, groundY);
      ctx.scale(scale, scale);
      this._drawWeeds(ctx, state.weeds, t);
      ctx.restore();
    }

    // Ground-anchored FX: Visiting Friend Cameo (Hachiware 📸 / Usagi 🍮 — wears Santa hat in Xmas Mode!)
    if (state.cameo) {
      ctx.save();
      ctx.translate(cx, groundY);
      ctx.scale(scale, scale);
      this._drawCameo(ctx, state.cameo, t, Boolean(state.christmasMode));
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Particles-only on-demand render for Desk Mode (0x0 canvas whenever idle!).
   */
  renderFxOnly() {
    if (this.particles.length === 0) {
      this._releaseCanvas();
      return;
    }
    this._ensureCanvasAllocated();
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w / 280, h / 240);
    ctx.translate(w * 0.5, h - 42 * scale);
    ctx.scale(scale, scale);
    this._drawParticles(ctx);
    ctx.restore();
  }

  /**
   * Hit-tests whether a pointer click (clientX, clientY) hits an unpulled grass tuft.
   * Returns the tuft id or null.
   */
  hitTestWeed(clientX, clientY, weeds) {
    if (!Array.isArray(weeds) || !weeds.length) return null;
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(this.width / 220, this.height / 240);
    const cx = this.width * 0.5;
    const groundY = this.height - 42 * scale;
    const localX = (clientX - rect.left - cx) / scale;
    const localY = (clientY - rect.top - groundY) / scale;

    for (const weed of weeds) {
      if (weed.pulled) continue;
      const dist = Math.hypot(localX - weed.x, localY - (weed.y - 10));
      if (dist <= 20) {
        return weed.id;
      }
    }
    return null;
  }

  _drawWeeds(ctx, weeds, t) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const w of weeds) {
      if (w.pulled) continue;
      const sway = Math.sin(t * 3.4 + w.swayPhase) * 0.12;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(sway);
      ctx.scale(w.scale, w.scale);

      if (w.isLucky) {
        const glow = 0.32 + 0.22 * Math.sin(t * 5.6 + w.swayPhase);
        ctx.fillStyle = `rgba(255, 214, 92, ${glow.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 1, 15, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(2, -7, 0, -13);
        ctx.stroke();

        const leafAngles = [-2.35, -0.8, 0.8, 2.35];
        ctx.fillStyle = '#FFE066';
        for (const ang of leafAngles) {
          ctx.save();
          ctx.translate(0, -14);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(0, -5.5, 4.2, 5.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        const sp = 0.65 + 0.35 * Math.sin(t * 7.2);
        ctx.fillStyle = '#FFF5B8';
        ctx.beginPath();
        ctx.arc(7, -24, 2.5 * sp, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const glow = 0.22 + 0.16 * Math.sin(t * 4.2 + w.swayPhase);
        ctx.fillStyle = `rgba(126, 212, 137, ${glow.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 1, 13, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7BD486';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.quadraticCurveTo(-12, -10, -10, -18);
        ctx.quadraticCurveTo(-4, -12, -2, -5);
        ctx.quadraticCurveTo(-1, -16, 1, -22);
        ctx.quadraticCurveTo(5, -14, 3, -5);
        ctx.quadraticCurveTo(8, -12, 11, -16);
        ctx.quadraticCurveTo(10, -7, 4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
    ctx.restore();
  }

  _drawCameo(ctx, cameo, t, isXmas = false) {
    const assetKey =
      isXmas && (cameo.who === 'hachiware' || cameo.who === 'usagi')
        ? `xmas_${cameo.who}`
        : cameo.who;
    let img = this.cameos[assetKey];
    if (!img && this._cameoUrls[assetKey]) {
      img = new Image();
      img.decoding = 'async';
      img.src = this._cameoUrls[assetKey];
      this.cameos[assetKey] = img;
    }
    if (!img || !img.complete || img.naturalWidth <= 0) return;

    const { elapsed, duration, who } = cameo;
    const enterP = Math.min(1, elapsed / 0.55);
    const exitP = Math.max(0, Math.min(1, (duration - elapsed) / 0.55));
    const presence = Math.min(enterP, exitP);
    const eased = presence * presence * (3 - 2 * presence);

    if (who === 'xmas_trio') {
      const bounce = Math.abs(Math.sin(t * 4.2)) * 3.5;
      const drawW = 204;
      const drawH = Math.round((drawW * 320) / 440);
      ctx.save();
      ctx.globalAlpha = eased * 0.92;
      ctx.fillStyle = 'rgba(62, 44, 38, 0.13)';
      ctx.beginPath();
      ctx.ellipse(0, -2, 74, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = Math.min(1, eased * 1.15);
      ctx.translate(0, -bounce + (1 - eased) * 14);
      ctx.scale(0.92 + 0.08 * eased, 0.92 + 0.08 * eased);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -drawW / 2, -drawH + 6, drawW, drawH);
      ctx.restore();
      return;
    }

    const restX = 48;
    const offX = 128;
    const x = offX + (restX - offX) * eased;

    let hopY = 0;
    let tilt = 0;
    let sx = 1;
    let sy = 1;
    if (who === 'usagi') {
      const hop = Math.abs(Math.sin(t * 9.6));
      hopY = -hop * 11;
      tilt = Math.sin(t * 9.6) * 0.065;
      sx = 1 + (0.5 - hop) * 0.05;
      sy = 1 - (0.5 - hop) * 0.05;
    } else {
      const wave = Math.sin(t * 4.4);
      hopY = -Math.abs(wave) * 2.5;
      tilt = wave * 0.04;
    }

    ctx.save();
    ctx.globalAlpha = eased * 0.9;
    ctx.fillStyle = 'rgba(62, 44, 38, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x, -2, 26, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const drawSize = who === 'usagi' ? 124 : 118;
    const footOffset = drawSize * (22 / 384);
    ctx.save();
    ctx.globalAlpha = Math.min(1, eased * 1.15);
    ctx.translate(x, hopY);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -drawSize / 2, -drawSize + footOffset, drawSize, drawSize);

    if (who === 'hachiware' && elapsed > 1.85 && elapsed < 2.25) {
      const fp = 1 - Math.abs(elapsed - 2.05) / 0.2;
      ctx.globalAlpha = Math.max(0, fp * 0.85);
      ctx.fillStyle = '#FFFDF0';
      ctx.beginPath();
      ctx.arc(-6, -34, 16 * fp + 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawGuidePulse(ctx, target, t) {
    const ty = target === 'head' ? -104 : -38;
    const phase = (t * 0.95) % 1;
    const r = 8 + phase * 22;
    const alpha = (1 - phase) * 0.72;

    ctx.save();
    ctx.translate(0, ty);

    ctx.strokeStyle = `rgba(217, 65, 84, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    const pulse = 0.85 + Math.sin(t * 5.2) * 0.15;
    ctx.fillStyle = 'rgba(255, 134, 168, 0.88)';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  _drawWarmSteam(ctx, t, isRamen) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 250, 244, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    const wisps = isRamen ? [-16, 4, 20] : [-10, 10];
    const baseY = isRamen ? -52 : -56;
    for (let i = 0; i < wisps.length; i++) {
      const phase = (t * 0.55 + i * 0.37) % 1;
      const alpha = Math.sin(phase * Math.PI) * 0.55;
      if (alpha <= 0.02) continue;
      const ox = wisps[i];
      const oy = baseY - phase * 18;
      const wave = Math.sin(t * 2.6 + i * 2.1) * 2.8;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(ox, oy + 6);
      ctx.quadraticCurveTo(ox + wave, oy, ox - wave * 0.5, oy - 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      const progress = p.life / p.maxLife;
      const alpha = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.size, p.size);

      if (p.kind === 'heart') {
        ctx.fillStyle = '#FF86A8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.bezierCurveTo(-7, -2, -6, -8, 0, -4);
        ctx.bezierCurveTo(6, -8, 7, -2, 0, 4);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'note') {
        ctx.fillStyle = '#F2A33C';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText('♪', -4, 4);
      } else if (p.kind === 'tear') {
        ctx.fillStyle = '#B8EAFF';
        ctx.strokeStyle = '#5394C2';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.quadraticCurveTo(4, 1, 0, 4.5);
        ctx.quadraticCurveTo(-4, 1, 0, -5);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'puff') {
        ctx.fillStyle = 'rgba(255, 252, 248, 0.78)';
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'leaf') {
        ctx.fillStyle = '#6ED07B';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.6, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'sparkle') {
        ctx.fillStyle = '#FFD45E';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(1.8, -1.8);
        ctx.lineTo(6, 0);
        ctx.lineTo(1.8, 1.8);
        ctx.lineTo(0, 6);
        ctx.lineTo(-1.8, 1.8);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-1.8, -1.8);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }
}
