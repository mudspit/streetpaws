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

/* ============ procedural canvas textures ============ */
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(c, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function grime(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * a})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 6);
  }
}
function makeBrick(hue, sat, lig) {
  const c = cnv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#26211f'; g.fillRect(0, 0, 256, 256);
  const bw = 32, bh = 16;
  for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) {
    const off = (y % 2) * bw / 2;
    g.fillStyle = `hsl(${hue + (Math.random() - .5) * 12},${sat + (Math.random() - .5) * 10}%,${lig + (Math.random() - .5) * 11}%)`;
    g.fillRect(x * bw + off + 1, y * bh + 1, bw - 2, bh - 2);
  }
  grime(g, 256, 256, 1600, 0.09);
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * 256, gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(10,10,10,0.22)'); gr.addColorStop(1, 'rgba(10,10,10,0)');
    g.fillStyle = gr; g.fillRect(x, 0, 3 + Math.random() * 8, 256);
  }
  return toTex(c);
}
function makeAsphalt() {
  const c = cnv(512, 512), g = c.getContext('2d');
  g.fillStyle = '#3b3d44'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 30 + Math.random() * 45;
    g.fillStyle = `rgba(${v},${v},${v + 4},${0.1 + Math.random() * 0.2})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 7; i++) {
    g.strokeStyle = 'rgba(14,14,18,0.5)'; g.lineWidth = 1 + Math.random() * 1.5; g.beginPath();
    let x = Math.random() * 512, y = Math.random() * 512; g.moveTo(x, y);
    for (let k = 0; k < 9; k++) { x += (Math.random() - .5) * 60; y += (Math.random() - .3) * 50; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 20 + Math.random() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(8,8,12,0.28)'); gr.addColorStop(1, 'rgba(8,8,12,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return toTex(c);
}
function makeConcrete() {
  const c = cnv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#6d6c68'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { const v = 80 + Math.random() * 60; g.fillStyle = `rgba(${v},${v},${v - 4},0.3)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.strokeStyle = 'rgba(20,20,20,0.7)'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
  g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.lineWidth = 1; g.stroke();
  grime(g, 256, 256, 500, 0.12);
  return toTex(c);
}
function makeStucco(col) {
  const c = cnv(128, 128), g = c.getContext('2d');
  g.fillStyle = col; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},0.05)`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  for (let i = 0; i < 6; i++) { const x = Math.random() * 128, gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, 0, 4 + Math.random() * 6, 128); }
  return toTex(c);
}
function makeCardboard() {
  const c = cnv(128, 128), g = c.getContext('2d');
  g.fillStyle = '#a07a4c'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 3) { g.fillStyle = `rgba(60,35,10,${0.05 + Math.random() * 0.08})`; g.fillRect(0, y, 128, 1); }
  grime(g, 128, 128, 200, 0.2);
  g.fillStyle = 'rgba(200,190,170,0.5)'; g.fillRect(0, 60, 128, 8);
  return toTex(c);
}
function makeWood() {
  const c = cnv(128, 128), g = c.getContext('2d');
  g.fillStyle = '#6b4a2a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(30,15,5,${0.08 + Math.random() * 0.15})`; g.lineWidth = 1; g.beginPath(); const y = Math.random() * 128; g.moveTo(0, y); g.bezierCurveTo(40, y + 4, 80, y - 4, 128, y + 2); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,0.5)'; for (let y = 0; y <= 128; y += 32) g.fillRect(0, y, 128, 2);
  return toTex(c);
}
function makeFur() {
  const c = cnv(128, 128), g = c.getContext('2d');
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1800; i++) {
    const v = 90 + Math.random() * 150; g.strokeStyle = `rgba(${v},${v},${v},0.5)`; g.lineWidth = 1;
    const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 4, y + 3 + Math.random() * 5); g.stroke();
  }
  return toTex(c, true, false);
}
function makeRail() {
  const c = cnv(64, 64), g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64); g.fillStyle = '#fff';
  for (let x = 4; x < 64; x += 16) g.fillRect(x, 0, 3, 64);
  g.fillRect(0, 0, 64, 5); g.fillRect(0, 59, 64, 5); g.fillRect(0, 30, 64, 3);
  const t = toTex(c, true, false); return t;
}
function makeCityWin() {
  const c = cnv(256, 512), g = c.getContext('2d');
  g.fillStyle = '#05060a'; g.fillRect(0, 0, 256, 512);
  for (let y = 6; y < 512; y += 16) for (let x = 6; x < 256; x += 14) {
    if (Math.random() < 0.42) { const w = Math.random(); g.fillStyle = w < .6 ? '#ffd58a' : (w < .85 ? '#9fc8ff' : '#ff9a6a'); g.globalAlpha = 0.4 + Math.random() * 0.6; g.fillRect(x, y, 7, 9); }
  }
  g.globalAlpha = 1;
  return toTex(c);
}
function makeNeon(text, color, w = 512, h = 160, font = 'bold 84px "Fredoka", sans-serif') {
  const c = cnv(w, h), g = c.getContext('2d');
  g.fillStyle = '#0b0b12'; g.fillRect(0, 0, w, h);
  g.strokeStyle = color; g.lineWidth = 5; g.shadowColor = color; g.shadowBlur = 18;
  const r = 24, p = 12; g.beginPath();
  g.moveTo(p + r, p); g.lineTo(w - p - r, p); g.quadraticCurveTo(w - p, p, w - p, p + r); g.lineTo(w - p, h - p - r);
  g.quadraticCurveTo(w - p, h - p, w - p - r, h - p); g.lineTo(p + r, h - p); g.quadraticCurveTo(p, h - p, p, h - p - r);
  g.lineTo(p, p + r); g.quadraticCurveTo(p, p, p + r, p); g.stroke();
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fff'; g.shadowBlur = 24; g.fillText(text, w / 2, h / 2 + 4);
  g.shadowBlur = 8; g.fillStyle = color; g.globalAlpha = 0.55; g.fillText(text, w / 2, h / 2 + 4);
  return toTex(c, false);
}
function makeIcon(emoji, color) {
  const c = cnv(96, 96), g = c.getContext('2d');
  g.beginPath(); g.arc(48, 48, 42, 0, TAU); g.fillStyle = 'rgba(8,10,16,0.72)'; g.fill();
  g.lineWidth = 6; g.strokeStyle = color; g.stroke();
  g.font = '44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 48, 52);
  return toTex(c, false);
}
function makeGlow(color = '255,220,160') {
  const c = cnv(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.25, `rgba(${color},0.45)`); gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return toTex(c, false);
}
function makeSmoke() {
  const c = cnv(64, 64), g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return toTex(c, false);
}
function makeGraffiti(txt, col, w = 512, h = 256, rot = -0.08) {
  const c = cnv(w, h), g = c.getContext('2d');
  g.translate(w / 2, h / 2); g.rotate(rot);
  g.font = 'bold 120px "Fredoka", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 14; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineJoin = 'round'; g.strokeText(txt, 0, 0);
  g.fillStyle = col; g.fillText(txt, 0, 0);
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.strokeText(txt, -3, -3);
  for (let i = 0; i < 6; i++) { g.fillStyle = col; g.fillRect(-180 + Math.random() * 360, 40, 3, 20 + Math.random() * 60); }
  return toTex(c, false);
}
function makePoster(lines, bg = '#efe6c8', fg = '#222', w = 256, h = 360, drawPup = false) {
  const c = cnv(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  grime(g, w, h, 300, 0.2);
  g.fillStyle = fg; g.textAlign = 'center';
  lines.forEach((l, i) => { g.font = (l.size || 34) + 'px "Fredoka", sans-serif'; g.fillText(l.t, w / 2, l.y); });
  if (drawPup) {
    g.fillStyle = '#b98a56'; g.beginPath(); g.ellipse(128, 190, 54, 46, 0, 0, TAU); g.fill();
    g.fillStyle = '#6b4a2b'; g.beginPath(); g.ellipse(88, 170, 16, 34, 0.3, 0, TAU); g.fill(); g.beginPath(); g.ellipse(168, 170, 16, 34, -0.3, 0, TAU); g.fill();
    g.fillStyle = '#efe0c4'; g.beginPath(); g.ellipse(128, 208, 24, 18, 0, 0, TAU); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(110, 184, 6, 0, TAU); g.arc(146, 184, 6, 0, TAU); g.fill(); g.beginPath(); g.ellipse(128, 202, 9, 6, 0, 0, TAU); g.fill();
  }
  return toTex(c, false);
}
function makeCloth(col) {
  const c = cnv(64, 64), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,0.15)'; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 3, 64);
  return toTex(c, false);
}

/* ============ audio (all synthesized) ============ */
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
