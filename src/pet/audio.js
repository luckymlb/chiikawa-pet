/**
 * Ultra-lightweight Web Audio API cute sound synthesizer for Chiikawa.
 * - MUTED BY DEFAULT per user preference; enabled manually via dock or tray.
 * - Zero external audio assets; 100% offline.
 */
export class PetAudio {
  constructor() {
    this.enabled = false; // Muted by default!
    this.ctx = null;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) {
      this._ensureCtx();
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.playHappyChirp();
    }
    return this.enabled;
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

  playChristmasChime() {
    // Sparkling jingle bell arpeggio for fortune draw & focus completion
    const notes = [1046.5, 1318.5, 1568.0, 2093.0];
    notes.forEach((f, idx) => {
      this._tone(f, f * 1.002, 0.38, 0.055, 'sine', idx * 0.065);
    });
  }

  playLiftSqueak() {
    this._tone(600, 980, 0.1, 0.055, 'sine', 0);
  }
}
