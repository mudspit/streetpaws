'use strict';
/* ============ math helpers ============ */
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
function seeded(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SR = seeded(20241);
const sr = (a = 0, b = 1) => a + SR() * (b - a);
const Sfx = {
  ctx: null, master: null, noiseBuf: null, muted: false, rainN: null, hum: null, traf: null, wind: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.7; this.master.connect(c.destination);
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w; }
      this.noiseBuf = buf;
      this.hum = this._loop(260, 'lowpass', 0.16);
      this.traf = this._loop(700, 'bandpass', 0.0);
      this.rainN = this._loop(2200, 'highpass', 0.0);
      this.wind = this._loop(420, 'bandpass', 0.0);
    } catch (e) { this.ctx = null; }
  },
  _loop(freq, type, gain) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); return { g, f };
  },
  setMute(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.7; },
  env(rain, night, nearRoad, sheltered) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.rainN.g.gain.setTargetAtTime(rain * (sheltered ? 0.05 : 0.11), t, 0.3);
    this.traf.g.gain.setTargetAtTime(0.03 + nearRoad * 0.14, t, 0.4);
    this.hum.g.gain.setTargetAtTime(0.12 + night * 0.05, t, 0.5);
    this.wind.g.gain.setTargetAtTime(night * 0.02, t, 0.5);
  },
  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol, type = 'bandpass', f1 = 1000, f2 = 0, delay = 0, q = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f1, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  bark(p = 1, v = 1) { this.tone(640 * p, 0.12, 'sawtooth', 0.16 * v, -260 * p); this.tone(420 * p, 0.14, 'square', 0.07 * v, -120, 0.0); this.noise(0.1, 0.12 * v, 'bandpass', 1500 * p, 600, 0, 2); },
  bigBark() { this.tone(180, 0.22, 'sawtooth', 0.28, -70); this.noise(0.2, 0.2, 'lowpass', 700, 200); },
  growl() { this.tone(70, 0.9, 'sawtooth', 0.12, -15); this.noise(0.9, 0.08, 'lowpass', 300, 120); },
  whimper() { this.tone(900, 0.35, 'sine', 0.09, 350); this.tone(1100, 0.3, 'sine', 0.07, -400, 0.38); },
  yelp() { this.tone(1300, 0.18, 'sawtooth', 0.15, -500); this.tone(1000, 0.14, 'sawtooth', 0.1, -300, 0.12); },
  eat() { for (let i = 0; i < 4; i++) this.noise(0.07, 0.14, 'bandpass', 1800 + rnd(0, 800), 800, i * 0.17, 3); },
  drink() { for (let i = 0; i < 6; i++) this.noise(0.08, 0.07, 'bandpass', 600 + rnd(0, 300), 300, i * 0.2, 4); },
  dig() { for (let i = 0; i < 5; i++) this.noise(0.12, 0.13, 'bandpass', 900 + rnd(0, 500), 300, i * 0.2, 1.4); },
  step(wet) { this.noise(0.05, wet ? 0.05 : 0.03, 'bandpass', wet ? 1400 : 2200 + rnd(0, 400), 900, 0, 2); },
  pickup() { this.tone(660, 0.1, 'triangle', 0.1); this.tone(880, 0.12, 'triangle', 0.1, 0, 0.08); },
  good() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.12, 0, i * 0.09)); },
  lesson() { [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.11, 0, i * 0.1)); },
  bad() { this.tone(200, 0.35, 'sawtooth', 0.12, -90); this.tone(150, 0.4, 'sawtooth', 0.1, -60, 0.15); },
  meow() { this.tone(700, 0.4, 'sine', 0.08, 300); this.tone(1000, 0.25, 'sine', 0.06, -500, 0.2); },
  hiss() { this.noise(0.5, 0.12, 'highpass', 3000, 6000); },
  carPass(far) { this.noise(1.6, far ? 0.06 : 0.16, 'bandpass', 300, 900, 0, 0.8); this.noise(1.6, far ? 0.04 : 0.1, 'lowpass', 900, 200); },
  horn() { this.tone(380, 0.5, 'square', 0.12); this.tone(480, 0.5, 'square', 0.1); },
  clatter() { for (let i = 0; i < 5; i++) this.noise(0.06, 0.1, 'bandpass', 2500 + rnd(0, 2000), 1200, i * 0.07, 6); },
  door() { this.noise(0.18, 0.2, 'lowpass', 500, 150); this.tone(110, 0.2, 'square', 0.08, -30); },
  thunder() { this.noise(3.5, 0.5, 'lowpass', 400, 60, 0.2); this.noise(2, 0.3, 'lowpass', 200, 40, 1); },
  siren() { for (let i = 0; i < 4; i++) { this.tone(700, 0.45, 'sine', 0.03, 400, i * 0.9); this.tone(1100, 0.45, 'sine', 0.03, -400, i * 0.9 + 0.45); } },
  net() { this.noise(0.4, 0.2, 'highpass', 1200, 3000); },
  squeak() { this.tone(3000, 0.06, 'sine', 0.05, 800); this.tone(3400, 0.05, 'sine', 0.04, -600, 0.07); },
  coo() { this.tone(300, 0.2, 'sine', 0.04, 60); this.tone(340, 0.25, 'sine', 0.04, -40, 0.2); },
  heart() { this.tone(60, 0.12, 'sine', 0.3); this.tone(52, 0.12, 'sine', 0.25, 0, 0.18); },
  woof(p) { this.bark(p, 0.7); },
  pounce() { this.noise(0.2, 0.1, 'bandpass', 700, 1800); }
};
