/**
 * Ultra-lightweight Web Audio API sound synthesizer + procedural Focus Ambience
 * (Gentle Rain & Warm Fireplace) for Chiikawa.
 * - MUTED BY DEFAULT per user preference; enabled manually via dock or tray.
 * - Zero external audio files; 100% offline, minimal CPU.
 */
export class PetAudio {
  constructor() {
    this.enabled = false; // Pet SFX muted by default!
    this.keySoundEnabled = false; // Optional mechanical keycap thock SFX — OFF by default!
    this.ctx = null;

    // Optional procedural focus ambience ('off' | 'rain' | 'fire') — OFF by default
    this.ambienceMode = 'off';
    this._ambNodes = null;
    this._crackleTimer = null;
    this._lastKeyClickMs = 0;
  }

  setKeySoundEnabled(flag) {
    this.keySoundEnabled = Boolean(flag);
    if (this.keySoundEnabled) {
      this._ensureCtx();
    } else {
      this._maybeSuspendCtx();
    }
  }

  toggleKeySound() {
    this.setKeySoundEnabled(!this.keySoundEnabled);
    if (this.keySoundEnabled) {
      this.playKeyClick('mid');
    }
    return this.keySoundEnabled;
  }

  /**
   * Soft, satisfying mechanical switch "mahjong thock" keycap sound (WebAudio, 0 external files).
   */
  playKeyClick(zone = 'mid') {
    if (!this.keySoundEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this._lastKeyClickMs < 24) return; // gentle rate limit for key repeats
    this._lastKeyClickMs = nowMs;
    try {
      this._ensureCtx();
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const zoneShift = zone === 'left' ? -14 : zone === 'right' ? 14 : 0;
      const jitter = (Math.random() - 0.5) * 18;

      // 1) Warm wooden bottom-out thock
      const thock = ctx.createOscillator();
      const thockGain = ctx.createGain();
      thock.type = 'triangle';
      const baseFreq = 195 + zoneShift + jitter;
      thock.frequency.setValueAtTime(baseFreq * 1.45, now);
      thock.frequency.exponentialRampToValueAtTime(Math.max(85, baseFreq * 0.55), now + 0.024);
      thockGain.gain.setValueAtTime(0.0001, now);
      thockGain.gain.exponentialRampToValueAtTime(0.075, now + 0.0025);
      thockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      thock.connect(thockGain);
      thockGain.connect(ctx.destination);
      thock.onended = () => {
        try {
          thock.disconnect();
          thockGain.disconnect();
        } catch {}
      };
      thock.start(now);
      thock.stop(now + 0.032);

      // 2) Crisp keycap tactile transient
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = 'sine';
      click.frequency.setValueAtTime(2150 + zoneShift * 12 + jitter * 14, now);
      click.frequency.exponentialRampToValueAtTime(920, now + 0.009);
      clickGain.gain.setValueAtTime(0.0001, now);
      clickGain.gain.exponentialRampToValueAtTime(0.024, now + 0.0015);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);
      click.connect(clickGain);
      clickGain.connect(ctx.destination);
      click.onended = () => {
        try {
          click.disconnect();
          clickGain.disconnect();
        } catch {}
      };
      click.start(now);
      click.stop(now + 0.014);
    } catch {
      // ignore audio errors
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) {
      this._ensureCtx();
    } else {
      this._maybeSuspendCtx();
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.playHappyChirp();
    }
    return this.enabled;
  }

  getAmbience() {
    return this.ambienceMode;
  }

  cycleAmbience() {
    const order = ['off', 'rain', 'fire'];
    const next = order[(order.indexOf(this.ambienceMode) + 1) % order.length];
    this.setAmbience(next);
    return next;
  }

  setAmbience(mode) {
    const valid = mode === 'rain' || mode === 'fire' ? mode : 'off';
    if (this.ambienceMode === valid) return;
    this._stopAmbience();
    this.ambienceMode = valid;
    if (valid === 'off') return;

    try {
      this._ensureCtx();
      const ctx = this.ctx;
      const sampleRate = ctx.sampleRate || 44100;
      const durSec = 3.0;
      const length = Math.floor(sampleRate * durSec);
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);

      // Smooth pink/brown noise buffer looped seamlessly
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let brown = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (valid === 'rain') {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        } else {
          brown = (brown + 0.02 * white) / 1.02;
          data[i] = brown * 1.45;
        }
      }
      // Crossfade last 1500 samples for click-free seamless looping
      const fadeN = Math.min(1500, Math.floor(length / 4));
      for (let i = 0; i < fadeN; i++) {
        const t = i / fadeN;
        data[length - fadeN + i] = data[length - fadeN + i] * (1 - t) + data[i] * t;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (valid === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.55;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 280;
        filter.Q.value = 0.8;
      }

      const masterGain = ctx.createGain();
      const targetVol = valid === 'rain' ? 0.16 : 0.22;
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(targetVol, ctx.currentTime + 0.4);

      src.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);
      src.start();

      this._ambNodes = { src, filter, masterGain };

      // Subtle cozy fireplace crackle ticks (very soft, ~1–2 per second)
      if (valid === 'fire') {
        this._crackleTimer = setInterval(() => {
          if (this.ambienceMode !== 'fire' || !this.ctx) return;
          if (Math.random() < 0.45) {
            this._playSoftCrackle();
          }
        }, 420);
      }
    } catch {
      this.ambienceMode = 'off';
    }
  }

  _playSoftCrackle() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 900 + Math.random() * 1400;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.018 + Math.random() * 0.014, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + 0.032);
  }

  _stopAmbience() {
    clearInterval(this._crackleTimer);
    this._crackleTimer = null;
    if (this._ambNodes && this.ctx) {
      const { src, filter, masterGain } = this._ambNodes;
      try {
        const now = this.ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
        setTimeout(() => {
          try {
            src.stop();
            src.disconnect();
            filter.disconnect();
            masterGain.disconnect();
          } catch {
            // ignore
          }
          this._maybeSuspendCtx();
        }, 280);
      } catch {
        // ignore
      }
    }
    this._ambNodes = null;
  }

  _maybeSuspendCtx() {
    if (
      this.ctx &&
      !this.enabled &&
      !this.keySoundEnabled &&
      this.ambienceMode === 'off' &&
      this.ctx.state === 'running'
    ) {
      this.ctx.suspend().catch(() => {});
    }
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  _tone(freqStart, freqEnd, duration, vol = 0.08, type = 'sine', delay = 0) {
    if (!this.enabled) return;
    this._ensureCtx();
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playHappyChirp() {
    // Soft cute "嗯~♪" rising chirp
    this._tone(680, 960, 0.14, 0.065, 'sine', 0);
    this._tone(920, 1180, 0.16, 0.05, 'triangle', 0.09);
  }

  playCryWhimper() {
    // Gentle descending "哇…" squeak
    this._tone(820, 560, 0.18, 0.06, 'sine', 0);
    this._tone(740, 490, 0.22, 0.055, 'sine', 0.16);
  }

  playBraveSqueak() {
    // Tiny determined "呀!"
    this._tone(720, 1280, 0.12, 0.075, 'triangle', 0);
  }

  playMunch() {
    this._tone(480, 620, 0.07, 0.05, 'triangle', 0);
    this._tone(540, 700, 0.07, 0.05, 'triangle', 0.11);
    this._tone(680, 960, 0.12, 0.055, 'sine', 0.23);
  }

  playHappyChime() {
    // Sparkling arpeggio for fortune draw, focus completion & celebration
    const notes = [1046.5, 1318.5, 1568.0, 2093.0];
    notes.forEach((f, idx) => {
      this._tone(f, f * 1.002, 0.38, 0.055, 'sine', idx * 0.065);
    });
  }

  playCameoPop() {
    // Playful friend arrival bounce ("呀哈♪")
    this._tone(587.3, 880, 0.11, 0.065, 'triangle', 0);
    this._tone(880, 1318.5, 0.16, 0.06, 'sine', 0.1);
  }

  playBadgeFanfare() {
    // Warm mini fanfare when unlocking a new badge!
    const notes = [784.0, 987.8, 1174.7, 1568.0];
    notes.forEach((f, idx) => {
      this._tone(f, f * 1.002, 0.28, 0.06, 'triangle', idx * 0.07);
    });
  }

  playLiftSqueak() {
    this._tone(600, 980, 0.1, 0.055, 'sine', 0);
  }

  playJingleBell() {
    // Crisp festive sleigh-bell shimmer (WebAudio, zero external audio files)
    const freqs = [2637.0, 3135.9, 3520.0, 4186.0];
    freqs.forEach((f, idx) => {
      this._tone(f, f * 0.995, 0.22, 0.026, 'sine', idx * 0.028);
    });
    this._tone(1760.0, 1756.0, 0.28, 0.032, 'triangle', 0.04);
  }

  playXmasChime() {
    // Warm music-box Jingle Bells motif ("E-E-E, E-G-C-D-E")
    const melody = [
      [1318.5, 0.0, 0.16],
      [1318.5, 0.15, 0.16],
      [1318.5, 0.3, 0.26],
      [1568.0, 0.52, 0.18],
      [1046.5, 0.68, 0.18],
      [1174.7, 0.84, 0.18],
      [1318.5, 1.0, 0.42],
    ];
    for (const [freq, delay, dur] of melody) {
      this._tone(freq, freq * 1.001, dur, 0.048, 'sine', delay);
      this._tone(freq * 2, freq * 2.002, dur * 0.6, 0.014, 'triangle', delay);
    }
  }

  playTreeMusicBox() {
    // Delicate 2.6s celesta music-box Jingle Bells intro when lighting the Christmas tree!
    const notes = [
      [1318.5, 0.0, 0.16],
      [1318.5, 0.17, 0.16],
      [1318.5, 0.34, 0.3],
      [1318.5, 0.68, 0.16],
      [1318.5, 0.85, 0.16],
      [1318.5, 1.02, 0.3],
      [1318.5, 1.36, 0.16],
      [1568.0, 1.53, 0.18],
      [1046.5, 1.72, 0.2],
      [1174.7, 1.94, 0.16],
      [1318.5, 2.12, 0.55],
    ];
    for (const [freq, delay, dur] of notes) {
      this._tone(freq, freq * 1.0008, dur, 0.042, 'sine', delay);
      this._tone(freq * 2, freq * 2.001, dur * 0.55, 0.012, 'triangle', delay);
    }
    this._tone(2637.0, 2630.0, 0.22, 0.018, 'sine', 0.02);
  }
}
