'use strict';
/* ====================================================================
   World: street layout and scenery. x runs along the street, y is depth
   ==================================================================== */
const BACK = 500, FRONT = 690;          // walkable depth band
const VH = 720;
const WORLD = {
  w: 7100,
  shops: [
    { x0: 560, x1: 1320, door: 850, name: "NORI'S RAMEN", full: "Nori's Ramen", wall: '#b8656a', awn: '#3b4f8f' },
    { x0: 1340, x1: 1900, door: 1570, name: 'EL GATO TACOS', full: 'El Gato Taqueria', wall: '#d9a05a', awn: '#2f8f6a' },
    { x0: 2060, x1: 2660, door: 2270, name: 'GOLDEN WOK', full: 'Golden Wok', wall: '#8a6aa8', awn: '#e0a02a' },
    { x0: 2700, x1: 3300, door: 2930, name: "LUIGI'S PIZZA", full: "Luigi's Pizza", wall: '#c96f55', awn: '#e5483f' },
    { x0: 3820, x1: 4340, door: 4080, name: 'PANADERIA', full: 'the bakery', wall: '#e0b878', awn: '#c4453d', bakery: true }
  ],
  dumpsters: [{ x: 1210, y: 535, restaurant: 0 }, { x: 1815, y: 535, restaurant: 1 }, { x: 2560, y: 535, restaurant: 2 }, { x: 3190, y: 535, restaurant: 3 }],
  crates: [{ x: 1085, y: 545 }, { x: 1690, y: 545 }, { x: 2435, y: 545 }, { x: 3065, y: 545 }, { x: 1990, y: 525 }, { x: 4240, y: 520 }],
  bagSpots: [[930, 540, 0], [985, 565, 0], [1010, 525, 0], [1300, 600, 0], [1650, 525, 1], [1735, 650, 1], [1925, 600, 1], [2370, 530, 2], [2620, 610, 2], [2120, 525, 2], [3010, 530, 3], [3250, 610, 3], [4160, 540, 4], [4300, 580, 4], [6150, 560, 5], [6500, 530, 5], [6950, 640, 5]],
  taps: [{ x: 660, y: 510 }, { x: 3660, y: 640, bowl: true }],
  puddles: [{ x: 1430, y: 650, r: 60 }, { x: 2180, y: 640, r: 70 }, { x: 4560, y: 660, r: 55 }, { x: 6420, y: 650, r: 75 }],
  den: { x: 210, y: 540 }, barrel: { x: 3450, y: 545 }, warmSpot: { x: 4230, y: 590, r: 110 },
  tables: [{ x: 4640, y: 545 }, { x: 4990, y: 600 }, { x: 5330, y: 545 }], cart: { x: 5520, y: 530 },
  road: { x0: 5640, x1: 5960 }, wreck: { x: 6300, y: 530 }, bonePile: { x: 6720, y: 540 },
  hides: [{ x0: 130, x1: 290, y0: BACK, y1: 570, name: 'den' }, { x0: 1900, x1: 2050, y0: BACK, y1: 540, name: 'crates' }, { x0: 6200, x1: 6400, y0: BACK, y1: 565, name: 'wreck' }],
  shelters: [[110, 320, BACK, 580], [760, 960, BACK, 560], [1480, 1680, BACK, 560], [2180, 2380, BACK, 560], [2840, 3040, BACK, 560], [3990, 4190, BACK, 560], [4560, 4720, BACK, 580], [4910, 5070, BACK, 640], [5250, 5410, BACK, 580]],
  platforms: []
};
WORLD.crates.forEach(c => WORLD.platforms.push({ x0: c.x - 37, x1: c.x + 37, y0: c.y - 45, y1: c.y + 8, top: 54 }));
WORLD.dumpsters.forEach(d => WORLD.platforms.push({ x0: d.x - 86, x1: d.x + 86, y0: BACK - 10, y1: d.y + 22, top: 108, dump: d }));
WORLD.tables.forEach(t => WORLD.platforms.push({ x0: t.x - 40, x1: t.x + 40, y0: t.y - 14, y1: t.y + 8, top: 90, solid: true }));

/* ---- sky by time of day ---- */
const SKY = [[0, '#15163a', '#2b2a5e', .62], [5, '#2a2a5c', '#7a5a8a', .5], [6.8, '#7aa6e0', '#ffc59a', .14], [9, '#6fc0f5', '#cdeeff', 0], [16.5, '#6fb0ee', '#ffe2b0', 0], [18.5, '#5b4a86', '#ffa770', .2], [20.3, '#232454', '#57417a', .5], [24, '#15163a', '#2b2a5e', .62]];
function mixHex(a, b, k) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; }
function skyAt(t) { let i = 0; while (i < SKY.length - 2 && t >= SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return { top: mixHex(a[1], b[1], k), bot: mixHex(a[2], b[2], k), dark: lerp(a[3], b[3], k) }; }

function drawSky(cam, vw, top, t, dark) {
  const sky = skyAt(t), g = ctx.createLinearGradient(0, top, 0, 480); g.addColorStop(0, sky.top); g.addColorStop(1, sky.bot); ctx.fillStyle = g; ctx.fillRect(0, top, vw, 500 - top);
  if (dark > 0.35) { ctx.fillStyle = '#fff'; for (let i = 0; i < 70; i++) ctx.fillRect(hash(i) * vw, top + hash(i + 99) * (230 - top), 2.5, 2.5); ball(vw * 0.78, 90, 30, 30, '#f4f0d8', 0); ball(vw * 0.78 + 12, 82, 26, 26, sky.top, 0); }
  else if (t > 6 && t < 19) { const k = (t - 6) / 13; ball(vw * (0.12 + 0.76 * k), 190 - Math.sin(k * PI) * 130, 34, 34, '#ffe27a', 0); }
  // far skyline (parallax)
  const off = cam * 0.25;
  for (let i = Math.floor(off / 190) - 1; i * 190 - off < vw + 190; i++) {
    const h = 150 + ((i * 97) % 5 + 5) % 5 * 38, x = i * 190 - off; ctx.fillStyle = dark > 0.3 ? '#3a3266' : '#9a8cc0'; ctx.fillRect(x, 440 - h, 150, h + 60);
    ctx.fillStyle = dark > 0.2 ? '#ffd97a' : '#c9d6ee'; for (let c = 0; c < 4; c++) for (let r = 0; r < 5; r++) if ((c * 3 + r * 5 + i) % 3 === 0) ctx.fillRect(x + 16 + c * 34, 440 - h + 18 + r * 46, 16, 22);
  }
}
function drawShop(s, lit) {
  const w = s.x1 - s.x0, d = s.door;
  box(s.x0, 130, w, BACK - 130, s.wall, 0); box(s.x0 - 8, 112, w + 16, 24, '#4a3a5a', 4);
  for (let j = 0; j < 9; j++) for (let i = 0; i * 96 + 70 < w; i++) stroke([[s.x0 + 18 + (j % 2) * 42 + i * 96, 156 + j * 37], [s.x0 + 58 + (j % 2) * 42 + i * 96, 156 + j * 37]], 'rgba(60,20,40,.22)', 6);
  const glass = lit ? '#ffe3a1' : '#bfe0f0';
  box(d - 62, 320, 124, BACK - 320, '#3f6f6a', 8); box(d - 40, 342, 80, 88, glass, 6); stroke([[d, 342], [d, 430]], LINE, 4); ball(d + 40, 450, 7, 7, '#f2c14e', 3);
  const wx = d + 100 + 190 < s.x1 ? d + 100 : s.x0 + 30, ww = Math.min(190, s.x1 - wx - 24);
  if (ww > 70) { box(wx, 330, ww, 110, glass, 10); stroke([[wx + ww / 2, 330], [wx + ww / 2, 440]], LINE, 4); box(wx - 8, 440, ww + 16, 12, '#f1e7d2', 3); }
  for (let i = 0; i < 6; i++) { const x = d - 120 + i * 40; ctx.beginPath(); ctx.moveTo(x, 262); ctx.lineTo(x + 40, 262); ctx.lineTo(x + 40, 296); ctx.quadraticCurveTo(x + 20, 318, x, 296); ctx.closePath(); ink(i % 2 ? '#fff3e0' : s.awn); }
  ctx.font = '700 36px Fredoka, sans-serif'; const tw = ctx.measureText(s.name).width + 48;
  box(d - tw / 2, 180, tw, 62, '#2f2440', 16); label(d, 213, s.name, 36, '#ffd97a');
  if (s.bakery) { ball(d - 92, 470, 24, 13, '#e0a250'); ball(d - 92, 450, 20, 12, '#e8b45e'); }
}
function drawBackdrop(cam, vw) {
  const lit = G.t > 17 || G.t < 7, vis = (a, b) => b > cam - 100 && a < cam + vw + 100;
  // low walls / fences between buildings
  ctx.save();
  if (vis(0, 560)) { box(-20, 300, 580, BACK - 300, '#8f7f9f', 0); for (let i = 0; i < 6; i++) stroke([[20 + i * 100, 330 + (i % 3) * 50], [70 + i * 100, 330 + (i % 3) * 50]], '#75668a', 8); label(430, 370, 'STAY ♥', 40, '#ff8ac0'); }
  [[1900, 2060], [3300, 3820], [4340, 4420]].forEach(r => { if (!vis(r[0], r[1])) return; for (let x = r[0]; x < r[1]; x += 40) box(x, 350, 34, BACK - 350, '#a9764a', 4, 3); stroke([[r[0], 385], [r[1], 385]], '#7a5232', 9); });
  WORLD.shops.forEach(s => { if (vis(s.x0, s.x1)) drawShop(s, lit); });
  // plaza park behind the tables
  if (vis(4420, 5640)) { for (let x = 4480; x < 5640; x += 230) { box(x - 11, 340, 22, 160, '#8a5a3a', 4); ball(x - 40, 320, 56, 50, '#4f9a5a'); ball(x + 38, 326, 52, 46, '#4f9a5a'); ball(x, 282, 62, 54, '#62b06a'); } for (let x = 4420; x < 5640; x += 30) box(x, 448, 12, 52, '#e9e2d0', 4, 3); }
  // junkyard fence
  if (vis(5960, WORLD.w)) { for (let x = 5960; x < WORLD.w; x += 62) box(x, 290 + (x % 124 ? 14 : 0), 56, BACK - 290 - (x % 124 ? 14 : 0), x % 186 ? '#8a9098' : '#a8705a', 4); box(6900, 300, 190, 90, '#ffd23a', 8); label(6995, 328, 'BEWARE', 32); label(6995, 364, 'OF DOG', 32); }
  ctx.restore();
  // pavement
  box(cam - 40, BACK, vw + 80, 1400, '#8d8698', 0, 0); ctx.fillStyle = '#7b7488'; ctx.fillRect(cam - 40, BACK, vw + 80, 26); stroke([[cam - 40, BACK], [cam + vw + 40, BACK]], LINE, 5);
  for (let x = Math.floor(cam / 170) * 170; x < cam + vw + 170; x += 170) stroke([[x, BACK + 28], [x - 60, 760]], '#7b7488', 4);
  stroke([[cam - 40, FRONT + 14], [cam + vw + 40, FRONT + 14]], '#6b6478', 6);
  // road crossing
  const R = WORLD.road; if (vis(R.x0, R.x1)) { poly([[R.x0 + 30, 430], [R.x1 - 30, 430], [R.x1 + 90, 1600], [R.x0 - 90, 1600]], '#4a4458', 6); for (let y = 510; y < 720; y += 52) box(R.x0 + 30, y, R.x1 - R.x0 - 60, 24, '#e9e2d0', 4, 3); }
  // flat things on the ground
  WORLD.puddles.forEach(p => { if (p.size > 0.05 && vis(p.x - 100, p.x + 100)) { ball(p.x, p.y, p.r * p.size, p.r * 0.24 * p.size, '#6fa8d0', 3); stroke([[p.x - p.r * 0.4 * p.size, p.y - 3], [p.x, p.y - 6]], '#d9f0ff', 3); } });
  const v = WORLD.warmSpot; if (vis(v.x - 100, v.x + 100)) { box(v.x - 46, v.y - 12, 92, 26, '#4a4458', 8); for (let i = 0; i < 5; i++) stroke([[v.x - 32 + i * 16, v.y - 6], [v.x - 32 + i * 16, v.y + 8]], '#2b2130', 5); }
}
/* upright props, returned with their depth so they sort with characters */
function propList(cam, vw) {
  const L = [], add = (x, y, fn) => { if (x > cam - 220 && x < cam + vw + 220) L.push({ y, fn }); };
  const den = WORLD.den;
  add(den.x, BACK + 6, () => { const x = den.x, y = BACK + 34; shadow(x, y, 110); box(x - 95, y - 140, 190, 140, '#c99a62', 6); poly([[x - 95, y - 140], [x - 130, y - 172], [x - 6, y - 140]], '#b98a55'); poly([[x + 95, y - 140], [x + 128, y - 175], [x + 4, y - 140]], '#b98a55'); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 62, y - 98, 124, 98, [50, 50, 0, 0]) : ctx.rect(x - 62, y - 98, 124, 98); ink('#4a3040'); ball(x, y - 8, 52, 12, '#c4453d', 3); label(x, y - 120, 'HOME', 24); });
  WORLD.crates.forEach(c => add(c.x, c.y, () => crate(c.x, c.y)));
  WORLD.dumpsters.forEach(d => add(d.x, d.y, () => dumpster(d.x, d.y, '#3f8f5a', d.stock)));
  add(660, BACK + 2, () => { tube([[660, 300], [660, 430], [690, 430], [690, 448]], '#b9bec8', 10); box(640, 392, 40, 14, '#e5483f', 6); const k = (G.clock % 1.1) / 1.1; ball(690, 456 + k * k * 46, 5, 7, '#8fd0f0', 2); ball(688, BACK + 6, 34, 8, '#6fa8d0', 3); });
  const b = WORLD.barrel; add(b.x, b.y, () => { shadow(b.x, b.y, 48); box(b.x - 34, b.y - 80, 68, 80, '#7a4a3a', 8); stroke([[b.x - 34, b.y - 58], [b.x + 34, b.y - 58]], LINE, 5); stroke([[b.x - 34, b.y - 24], [b.x + 34, b.y - 24]], LINE, 5); [[-20, 42, '#ff7a2a'], [18, 48, '#ff7a2a'], [0, 66, '#ffb52e'], [-3, 36, '#ffe27a']].forEach((f, i) => { const h = f[1] * (0.85 + 0.2 * Math.sin(G.clock * 11 + i * 2)); ctx.beginPath(); ctx.moveTo(b.x + f[0] - 17, b.y - 80); ctx.quadraticCurveTo(b.x + f[0] - 16, b.y - 80 - h * 0.6, b.x + f[0] + Math.sin(G.clock * 7 + i) * 6, b.y - 80 - h); ctx.quadraticCurveTo(b.x + f[0] + 18, b.y - 80 - h * 0.5, b.x + f[0] + 17, b.y - 80); ctx.closePath(); ink(f[2], 3); }); });
  add(3600, 636, () => sprite('food', 3600, 640, { s: 0.7 })); add(3668, 642, () => sprite('water', 3668, 646, { s: 0.7 }));
  WORLD.tables.forEach(t => add(t.x, t.y, () => { shadow(t.x, t.y, 52); tube([[t.x, t.y - 80], [t.x, t.y - 6]], '#6b6478', 10); ball(t.x, t.y - 4, 30, 8, '#6b6478'); tube([[t.x, t.y - 90], [t.x, t.y - 236]], '#e9e2d0', 6); poly([[t.x - 92, t.y - 226], [t.x, t.y - 282], [t.x + 92, t.y - 226]], '#e5483f'); poly([[t.x - 30, t.y - 226], [t.x, t.y - 282], [t.x + 30, t.y - 226]], '#fff3e0'); box(t.x - 48, t.y - 92, 96, 14, '#f1e7d2', 7); ball(t.x - 16, t.y - 96, 15, 5, '#fff', 3); box(t.x + 12, t.y - 110, 12, 18, '#c4453d', 3, 3); }));
  const c = WORLD.cart; add(c.x, c.y + 20, () => { const y = c.y + 20; shadow(c.x, y, 80); box(c.x - 68, y - 90, 136, 66, '#e5483f', 10); ball(c.x - 42, y - 18, 20, 20, '#4a4458'); ball(c.x + 42, y - 18, 20, 20, '#4a4458'); label(c.x, y - 56, 'HOT DOGS', 22, '#ffd97a'); tube([[c.x - 56, y - 90], [c.x - 56, y - 205]], '#e9e2d0', 5); poly([[c.x - 130, y - 200], [c.x - 56, y - 252], [c.x + 18, y - 200]], '#ffd24d'); poly([[c.x - 80, y - 200], [c.x - 56, y - 252], [c.x - 32, y - 200]], '#e5483f'); });
  const w = WORLD.wreck; add(w.x, w.y, () => { shadow(w.x, w.y, 135); poly([[w.x - 80, w.y - 82], [w.x - 40, w.y - 138], [w.x + 48, w.y - 134], [w.x + 82, w.y - 80]], '#7a8a6a'); poly([[w.x - 52, w.y - 88], [w.x - 30, w.y - 124], [w.x - 2, w.y - 124], [w.x - 2, w.y - 88]], '#3a3550', 3); poly([[w.x + 12, w.y - 88], [w.x + 12, w.y - 122], [w.x + 42, w.y - 120], [w.x + 62, w.y - 88]], '#3a3550', 3); box(w.x - 130, w.y - 86, 260, 58, '#7a8a6a', 20); ball(w.x - 82, w.y - 24, 28, 24, LINE); ball(w.x + 86, w.y - 18, 28, 18, LINE); ball(w.x + 40, w.y - 62, 22, 11, '#a8705a', 0); ball(w.x - 100, w.y - 68, 13, 8, '#a8705a', 0); });
  const bp = WORLD.bonePile; add(bp.x, bp.y - 8, () => { [[-34, 0], [30, 2], [0, -4], [-10, -26], [20, -24]].forEach((p, i) => sprite('bone', bp.x + p[0], bp.y + p[1], { s: 0.62, flip: i % 2 === 0 })); });
  return L;
}
/* warm light pools drawn over the night tint */
function drawLights(cam, vw, dark) {
  const glow = (x, y, r, col, a) => { if (x < cam - r || x > cam + vw + r) return; const g = ctx.createRadialGradient(x, y, 4, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  ctx.globalCompositeOperation = 'lighter';
  glow(WORLD.barrel.x, WORLD.barrel.y - 90, 260 + Math.sin(G.clock * 13) * 8, '255,140,50', 0.16 + dark * 0.4);
  if (dark > 0.1) { WORLD.shops.forEach(s => glow(s.door, 380, 200, '255,190,100', dark * 0.42)); WORLD.tables.forEach(t => glow(t.x, t.y - 200, 180, '255,220,150', dark * 0.35)); glow(WORLD.den.x, 500, 130, '255,160,80', dark * 0.35); glow(WORLD.cart.x, 420, 150, '255,210,120', dark * 0.35); glow(WORLD.warmSpot.x, WORLD.warmSpot.y, 110, '255,140,80', dark * 0.25); glow(P.x, P.y - 60 - P.z, 130, '150,160,255', dark * 0.22); }
  ctx.globalCompositeOperation = 'source-over';
}
