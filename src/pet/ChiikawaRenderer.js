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

/**
 * High-DPI 11-Frame Sprite-Driven Chiikawa Desktop Pet Renderer (Original Pure-White Skin).
 * Features:
 * - Seamless zero-jitter natural eye blinking (idle <-> blink)
 * - 2-frame alternating leg walk cycle (walk <-> walk2) with bouncy stride & soft dust puffs
 * - Dedicated illustrated sprites for studying (5級), eating strawberry cake, pink bear pochette,
 *   waving pink sasumata, crying with streaming tears, happy celebration, and sleeping with bubble!
 * - Modular SKINS architecture ready to plug in additional outfit sprites!
 */

const INK = '#3E2C26';

export const SKINS = [
  {
    id: 'classic',
    name: '经典原皮吉伊',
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
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 220;
    this.height = 240;

    this.loadedSkins = new Map();
    this.particles = [];

    // Smooth pose crossfade state (prevents jarring peripheral "flash" on quiet state changes)
    this._activeSpriteKey = 'idle';
    this._activeFlipped = false;
    this._prevSpriteKey = null;
    this._prevFlipped = false;
    this._crossfade = 1;

    this._preloadSkin(SKINS[0]);
    this.cameos = {};
    for (const [k, url] of [
      ['hachiware', cameoHachiwareUrl],
      ['usagi', cameoUsagiUrl],
    ]) {
      const im = new Image();
      im.decoding = 'async';
      im.src = url;
      this.cameos[k] = im;
    }
    this.resize();
  }

  isTransitioning() {
    return this._crossfade < 1;
  }

  _preloadSkin(skin) {
    if (this.loadedSkins.has(skin.id)) return;
    const map = {};
    for (const [key, url] of Object.entries(skin.sprites)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      map[key] = img;
    }
    this.loadedSkins.set(skin.id, map);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(120, rect.width || window.innerWidth || 220);
    this.height = Math.max(120, rect.height || window.innerHeight || 240);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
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
  }

  updateParticles(dt, state) {
    if (this._crossfade < 1) {
      this._crossfade = Math.min(1, this._crossfade + dt / 0.22);
      if (this._crossfade >= 1) {
        this._prevSpriteKey = null;
      }
    }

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
    } else if (state.mode === 'sleep' && !state.powerSave) {
      const zzzRate = state.isLateNight ? 0.09 : 0.18;
      if (Math.random() < dt * zzzRate) {
        this.particles.push({
          kind: 'zzz',
          x: 34,
          y: -96,
          vx: 6,
          vy: -14,
          life: 0,
          maxLife: 1.75,
          size: 0.84,
          rot: 0,
        });
      }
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

  render(state) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const scale = Math.min(w / 220, h / 240);
    const cx = w * 0.5;
    const groundY = h - 42 * scale;

    // 1. Soft grounded contact shadow beneath stubby feet
    const liftOffset = state.isDragging ? -6 : 0;
    const shadowScale = state.isDragging ? 0.86 : 1.0;
    ctx.save();
    ctx.translate(cx, groundY - 2 * scale);
    ctx.scale(shadowScale, shadowScale);
    ctx.fillStyle = 'rgba(62, 44, 38, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 38 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Expressive mochi squash-and-stretch, bouncy stride, tremble & breathing
    const t = state.time;
    let bodyX = 0;
    let bodyY = 0;
    let tilt = 0;
    let sx = 1;
    let sy = 1;

    if (state.isDragging) {
      // Calm, minimal subtle suspension while being repositioned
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
        // Quiet automatic snacking ("自己默默吃东西"): zero vertical hopping,
        // calm breathing with occasional gentle slow nibbles/sips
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
      // Gentle mochi breathing for idle & pochette
      const breath = Math.sin(t * 2.3);
      sx = 1 + breath * 0.016;
      sy = 1 - breath * 0.016;
    }

    if (state.squish > 0.005) {
      const sq = Math.sin(state.squishPhase) * state.squish * 0.14;
      sx += sq;
      sy -= sq;
    }

    // Adorable leaning tug toward the weed being pulled
    if (state.pullLean && Math.abs(state.pullLean) > 0.01) {
      tilt += state.pullLean * 0.22;
      bodyX += state.pullLean * 7;
    }

    // Make room gently on the left when a friend visits for a side-by-side cameo!
    let cameoShift = 0;
    if (state.cameo) {
      const { elapsed, duration } = state.cameo;
      const enterP = Math.min(1, elapsed / 0.55);
      const exitP = Math.max(0, Math.min(1, (duration - elapsed) / 0.55));
      const presence = Math.min(enterP, exitP);
      const eased = presence * presence * (3 - 2 * presence);
      cameoShift = -26 * eased;
      bodyX += cameoShift;
    }

    ctx.save();
    ctx.translate(cx + bodyX * scale, groundY + (liftOffset + bodyY) * scale);
    ctx.scale(scale, scale);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);

    // 3. Draw high-res pure-white Nagano Chiikawa sprite (with 220ms smooth pose crossfade)
    const skin = SKINS[state.skinIndex] || SKINS[0];
    const spriteMap = this.loadedSkins.get(skin.id);
    const spriteKey = this._pickSpriteKey(state);
    const shouldFlip =
      (spriteKey === 'walk' || spriteKey === 'walk2' || spriteKey === 'brave') &&
      state.facing > 0;

    if (spriteKey !== this._activeSpriteKey) {
      const isRapidPair =
        (spriteKey === 'blink' && this._activeSpriteKey === 'idle') ||
        (spriteKey === 'idle' && this._activeSpriteKey === 'blink') ||
        (spriteKey === 'walk' && this._activeSpriteKey === 'walk2') ||
        (spriteKey === 'walk2' && this._activeSpriteKey === 'walk');
      if (!isRapidPair) {
        this._prevSpriteKey = this._activeSpriteKey;
        this._prevFlipped = this._activeFlipped;
        this._crossfade = 0;
      }
      this._activeSpriteKey = spriteKey;
      this._activeFlipped = shouldFlip;
    } else {
      this._activeFlipped = shouldFlip;
    }

    const drawSpriteFrame = (key, flip, alpha) => {
      const frameImg = spriteMap?.[key] || spriteMap?.idle;
      if (!frameImg || !frameImg.complete || frameImg.naturalWidth <= 0 || alpha <= 0.01) return;
      const drawSize = 158;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (flip) {
        ctx.scale(-1, 1);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const footOffset = drawSize * (22 / 384);
      ctx.drawImage(frameImg, -drawSize / 2, -drawSize + footOffset, drawSize, drawSize);
      ctx.restore();
    };

    if (this._crossfade < 1 && this._prevSpriteKey) {
      const p = this._crossfade * this._crossfade * (3 - 2 * this._crossfade);
      const cushion = 1 + Math.sin(p * Math.PI) * 0.014;
      ctx.save();
      ctx.scale(cushion, 2 - cushion);
      drawSpriteFrame(this._prevSpriteKey, this._prevFlipped, 1 - p);
      drawSpriteFrame(this._activeSpriteKey, this._activeFlipped, p);
      ctx.restore();
    } else {
      drawSpriteFrame(this._activeSpriteKey, this._activeFlipped, 1);
    }

    // Subtle delicate warm steam wisps for active warm milk / hot ramen (never intrusive!)
    if (
      state.mode === 'eat' &&
      !state.eatQuiet &&
      (state.treat === 'milk' || state.treat === 'ramen')
    ) {
      this._drawWarmSteam(ctx, t, state.treat === 'ramen');
    }

    // 4. Floating expressive particles
    this._drawParticles(ctx);

    // 5. Soft pulsing onboarding touch-target ripple (only during interactive guide Steps 1-2!)
    if (state.guideTarget === 'head' || state.guideTarget === 'belly') {
      this._drawGuidePulse(ctx, state.guideTarget, t);
    }

    ctx.restore();

    // 6. Interactive Grass Tufts & Rare 🍀 Lucky 4-Leaf Clover for "🌿 一起拔草解压"
    if (Array.isArray(state.weeds) && state.weeds.length > 0) {
      ctx.save();
      ctx.translate(cx, groundY);
      ctx.scale(scale, scale);
      this._drawWeeds(ctx, state.weeds, t);
      ctx.restore();
    }

    // 7. Visiting Friend Cameo (Hachiware 📸 / Usagi 🍮)
    if (state.cameo) {
      ctx.save();
      ctx.translate(cx, groundY);
      ctx.scale(scale, scale);
      this._drawCameo(ctx, state.cameo, t);
      ctx.restore();
    }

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
        // Rare 🍀 Golden-Emerald 4-Leaf Lucky Clover with warm shimmering glow!
        const glow = 0.32 + 0.22 * Math.sin(t * 5.6 + w.swayPhase);
        ctx.fillStyle = `rgba(255, 214, 92, ${glow.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 1, 15, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stem
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(2, -7, 0, -13);
        ctx.stroke();

        // 4 clover leaves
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

        // Tiny twinkling gold star sparkle above clover
        const sp = 0.65 + 0.35 * Math.sin(t * 7.2);
        ctx.fillStyle = '#FFF5B8';
        ctx.beginPath();
        ctx.arc(7, -24, 2.5 * sp, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Soft inviting pulse ring under unpulled grass so user knows to click it!
        const glow = 0.22 + 0.16 * Math.sin(t * 4.2 + w.swayPhase);
        ctx.fillStyle = `rgba(126, 212, 137, ${glow.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 1, 13, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Hand-drawn 3-blade Nagano-style grass tuft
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

  _drawCameo(ctx, cameo, t) {
    const img = this.cameos[cameo.who];
    if (!img || !img.complete || img.naturalWidth <= 0) return;

    const { elapsed, duration, who } = cameo;
    const enterP = Math.min(1, elapsed / 0.55);
    const exitP = Math.max(0, Math.min(1, (duration - elapsed) / 0.55));
    const presence = Math.min(enterP, exitP);
    const eased = presence * presence * (3 - 2 * presence);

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

    // Soft friend shadow
    ctx.save();
    ctx.globalAlpha = eased * 0.9;
    ctx.fillStyle = 'rgba(62, 44, 38, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x, -2, 26, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Friend sprite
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

    // Cute soft camera flash burst when Hachiware snaps a photo (~2.0s in)!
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

    // Expanding soft coral-pink ripple
    ctx.strokeStyle = `rgba(217, 65, 84, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Gentle glowing center beacon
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
      } else if (p.kind === 'zzz') {
        ctx.fillStyle = '#6B82B2';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText('z', -3, 3);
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
