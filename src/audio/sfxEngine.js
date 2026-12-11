/**
 * Zero-asset procedural Web Audio SFX engine for Xmas Cookies.
 * Synthesizes tactile kitchen sounds: cornflake crunch, marshmallow squelch,
 * candy plink, sprinkle shaker, wax paper crinkle, microwave ding, and cooling chime.
 */

export class KitchenSfxEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.volume = 0.85;
    this.lastCrunchAt = 0;
    this.lastShakeAt = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      // Pre-generate 0.5s white noise buffer for crunch/crinkle/shaker sounds
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    } catch {
      this.ctx = null;
    }
  }

  setPrefs(prefs) {
    this.muted = Boolean(prefs.muted || prefs.sfxMuted);
    this.volume = Math.max(0, Math.min(1, prefs.volume ?? 1)) * 0.7;
  }

  _canPlay() {
    return !this.muted && this.volume > 0.01 && this.ctx && this.ctx.state === 'running';
  }

  /** Soft crispy cornflake + marshmallow drop sound (debounced). */
  playCrunch() {
    if (!this._canPlay() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrunchAt < 0.065) return;
    this.lastCrunchAt = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600 + Math.random() * 900, now);
    filter.Q.setValueAtTime(2.4, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16 * this.volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, Math.random() * 0.2, 0.08);
  }

  /** Soft pillowy pop for sculpting / nudging warm dough. */
  playSculpt() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrunchAt < 0.09) return;
    this.lastCrunchAt = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 + Math.random() * 60, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08 * this.volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Crisp glossy candy plink (red hots, M&Ms, peppermints). */
  playCandyPlink(pitchOffset = 0) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 760 + pitchOffset * 80 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16 * this.volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /** Delicate sprinkle / sugar pearl shaker rattle. */
  playSprinkle() {
    if (!this._canPlay() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShakeAt < 0.07) return;
    this.lastShakeAt = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(4200 + Math.random() * 1200, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11 * this.volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, Math.random() * 0.25, 0.075);
  }

  /** Classic microwave bell ding for Kitchen Prep. */
  playDing() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const freqs = [1318.5, 2637];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime((f > 2000 ? 0.06 : 0.16) * this.volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.7);
    }
  }

  /** Festive celesta arpeggio when cooling cookies or completing an order. */
  playChime() {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14 * this.volume, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }
}
