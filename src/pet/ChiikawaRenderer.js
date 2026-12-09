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
import pochetteUrl from '../assets/sprites/classic/pochette.png';

/**
 * High-DPI 11-Frame Sprite-Driven Chiikawa Desktop Pet Renderer (Original Pure-White Skin).
 * Features:
 * - Seamless zero-jitter natural eye blinking (idle <-> blink)
 * - 2-frame alternating leg walk cycle (walk <-> walk2) with bouncy stride & soft dust puffs
 * - Dedicated illustrated sprites for studying (5級), eating strawberry cake, pink bear pochette,
 *   waving pink sasumata, crying with streaming tears, happy celebration, and sleeping with bubble!
 * - Modular SKINS architecture ready to plug in Christmas Outfit sprites next!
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

    this._preloadSkin(SKINS[0]);
    this.resize();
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
    } else if (state.mode === 'sleep' && !state.powerSave && Math.random() < dt * 0.22) {
      this.particles.push({
        kind: 'zzz',
        x: 34,
        y: -96,
        vx: 7,
        vy: -16,
        life: 0,
        maxLife: 1.6,
        size: 0.86,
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
      const breath = Math.sin(t * 1.5);
      bodyY = 3;
      sx = 1.02 + breath * 0.02;
      sy = 0.98 - breath * 0.02;
    } else if (state.mode === 'eat') {
      const chew = Math.abs(Math.sin(t * 11.0));
      bodyY = -chew * 2.5;
      sx = 1 + (0.5 - chew) * 0.045;
      sy = 1 - (0.5 - chew) * 0.045;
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

    ctx.save();
    ctx.translate(cx + bodyX * scale, groundY + (liftOffset + bodyY) * scale);
    ctx.scale(scale, scale);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);

    // 3. Draw high-res pure-white Nagano Chiikawa sprite
    const skin = SKINS[state.skinIndex] || SKINS[0];
    const spriteMap = this.loadedSkins.get(skin.id);
    const spriteKey = this._pickSpriteKey(state);
    const img = spriteMap?.[spriteKey] || spriteMap?.idle;

    if (img && img.complete && img.naturalWidth > 0) {
      const drawSize = 158;
      ctx.save();
      // Both walk.png and walk2.png step toward the left (-1) with tail on right -> flip when walking right (+1)!
      // brave.png points sasumata left -> flip when facing right (+1)!
      const shouldFlip =
        ((spriteKey === 'walk' || spriteKey === 'walk2' || spriteKey === 'brave') &&
          state.facing > 0);
      if (shouldFlip) {
        ctx.scale(-1, 1);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const footOffset = drawSize * (22 / 384);
      ctx.drawImage(img, -drawSize / 2, -drawSize + footOffset, drawSize, drawSize);
      ctx.restore();
    }

    // Show tiny non-cake treat badge only when eating gingerbread / milk / ramen (cake is built into eat.png!)
    if (state.mode === 'eat' && state.treat && state.treat !== 'cake') {
      this._drawTreatBadge(ctx, state.treat, Math.sin(t * 11) * 2.5);
    }

    // 4. Floating expressive particles
    this._drawParticles(ctx);

    // 5. Soft pulsing onboarding touch-target ripple (only during interactive guide Steps 1-2!)
    if (state.guideTarget === 'head' || state.guideTarget === 'belly') {
      this._drawGuidePulse(ctx, state.guideTarget, t);
    }

    ctx.restore();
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

  _drawTreatBadge(ctx, treat, bobY) {
    const emojiMap = {
      gingerbread: '🍪',
      milk: '🥛',
      ramen: '🍜',
    };
    const emoji = emojiMap[treat];
    if (!emoji) return;
    ctx.save();
    ctx.translate(46, -34 + bobY);
    ctx.fillStyle = 'rgba(255, 252, 247, 0.94)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '15px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 0, 1);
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
