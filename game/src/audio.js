// audio.js — tiny WebAudio synth for hit/block/KO sounds. No audio files.
// One clear job: make every sound the game needs from oscillators.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), ctx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch { /* sound is decoration; never break the game */ }
  }

  noise(dur, vol) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
      src.connect(g).connect(ctx.destination);
      src.start();
    } catch { /* ignore */ }
  }

  play(name) {
    if (name === 'hit') { this.noise(0.08, 0.25); this.tone(140, 0.1, 'triangle', 0.2, 60); }
    else if (name === 'block') { this.tone(320, 0.06, 'square', 0.08, 220); }
    else if (name === 'ko') { this.tone(220, 0.5, 'sawtooth', 0.2, 40); this.noise(0.3, 0.3); }
    else if (name === 'jump') { this.tone(300, 0.12, 'sine', 0.08, 520); }
    else if (name === 'click') { this.tone(660, 0.05, 'sine', 0.1); }
    else if (name === 'round') { this.tone(440, 0.12, 'triangle', 0.15); this.tone(660, 0.18, 'triangle', 0.15); }
  }
}
