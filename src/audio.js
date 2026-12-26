import { asset } from './art.js';
export class Sound {
  constructor(muted) {
    this.song = new Audio();
    this.song.loop = true;
    this.song.volume = 0.26;
    this.muted = muted;
    this.last = {};
  }
  unlock() {
    if (this.muted || document.hidden) return;
    if (!this.song.src) this.song.src = asset('audio/siege.mp3');
    if (this.song.paused) this.song.play().catch(() => {});
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.buffer = ctx.createBuffer(1, ctx.sampleRate * 0.7, ctx.sampleRate);
      const a = this.buffer.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  silence() {
    this.song.pause();
    this.ctx?.suspend().catch(() => {});
  }
  effect(id) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (this.last[id] !== undefined && t - this.last[id] < (id === 'hit' ? 0.09 : 0.07)) return;
    this.last[id] = t;
    const burst = (from, to, len, vol, noise = false, delay = 0) => {
      const g = ctx.createGain(),
        src = noise ? ctx.createBufferSource() : ctx.createOscillator();
      const start = t + delay;
      if (noise) {
        src.buffer = this.buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = from;
        filter.frequency.exponentialRampToValueAtTime(to, start + len);
        src.connect(filter).connect(g);
      } else {
        src.type = 'triangle';
        src.frequency.setValueAtTime(from, start);
        src.frequency.exponentialRampToValueAtTime(to, start + len);
        src.connect(g);
      }
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, start + len);
      src.start(start);
      src.stop(start + len + 0.01);
    };
    if (id === 'slash' || id === 'dash' || id === 'shot') {
      burst(470, 5400, 0.23, 0.17, true);
      burst(4300, 320, 0.2, 0.13, true, 0.045);
    }
    if (id === 'chain') burst(5400, 610, 0.19, 0.15, true);
    if (id === 'hit' || id === 'kill') burst(id === 'kill' ? 167 : 315, 51, 0.12, 0.085);
    if (id === 'hurt' || id === 'blast' || id === 'ult' || id === 'lost') {
      burst(155, 36, 0.45, 0.24);
      burst(800, 60, 0.48, 0.21, true);
    }
    if (id === 'click' || id === 'rune' || id === 'buy')
      burst(id === 'click' ? 780 : 1400, 720, 0.13, 0.08);
    if (['levelup', 'evolution', 'won'].includes(id)) {
      burst(135, 48, 0.61, 0.2);
      burst(670, 6800, 0.64, 0.09, true);
      for (const ratio of [1, 2, 3.02, 4.24])
        burst(380 * ratio, 338 * ratio, 0.82, 0.08 / ratio, false, 0.09);
    }
  }
}
