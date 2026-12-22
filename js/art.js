'use strict';
/* ====================================================================
   Art: cut-out sprites + cartoon vector drawing
   ==================================================================== */
const LINE = '#2b2130';
const IMG = {};
const SPRITES = ['pup', 'pup-sit', 'pup-run', 'pup-sleep', 'gus', 'pepper', 'biscuit', 'brutus', 'sam', 'bone', 'food', 'water', 'ball', 'stick', 'heart', 'paw'];
function loadSprites() {
  return Promise.all(SPRITES.map(n => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => res(); i.src = 'img/' + n + '.png'; IMG[n] = i; }))).then(buildRigs);
}
let ctx = null;
const hash = n => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
/* draw a sprite standing on (x, y). o: flip, s, rot, sy, bob, alpha, pivot (-0.5..0.5 of width) */
function sprite(name, x, y, o = {}) {
  const i = IMG[name]; if (!i || !i.width) return;
  const s = o.s || 1, w = i.width * s, h = i.height * s;
  ctx.save(); ctx.translate(x, y - (o.bob || 0)); if (o.flip) ctx.scale(-1, 1);
  if (o.rot) { const px = (o.pivot || 0) * w; ctx.translate(px, 0); ctx.rotate(o.rot); ctx.translate(-px, 0); }
  ctx.scale(o.sx || 1, o.sy || 1); if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const rig = o.anim && RIGS[name];
  if (rig && rig.ready) { ctx.translate(-w / 2, -h); ctx.scale(s, s); drawRig(rig, o.anim); } else ctx.drawImage(i, -w / 2, -h, w, h);
  ctx.restore();
}
function shadow(x, y, w) { ctx.fillStyle = 'rgba(30,18,44,.25)'; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.16, 0, 0, TAU); ctx.fill(); }
function ink(fill, lw = 4) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = LINE; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); } }
function box(x, y, w, h, fill, r = 0, lw = 4) { ctx.beginPath(); if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ink(fill, lw); }
function ball(x, y, rx, ry, fill, lw = 4, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ink(fill, lw); }
function poly(pts, fill, lw = 4) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ink(fill, lw); }
function stroke(pts, col, w) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
function tube(pts, col, w) { stroke(pts, LINE, w + 8); stroke(pts, col, w); }
function label(x, y, t, size, col = LINE, align = 'center') { ctx.font = `700 ${size}px Fredoka, system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(t, x, y); }

/* ---- people ---- o: skin shirt pants hat hatColor hair apron vest beard long ; pose: stand|walk|sit|carry */
function person(x, y, o, t, pose, face = 1, speed = 0) {
  ctx.save(); ctx.translate(x, y); const k = (o.scale || 1) * 0.92; ctx.scale(face * k, k);
  const sit = pose === 'sit', sw = speed > 10 ? Math.sin(t * 9) * 22 : 0, hip = sit ? -62 : -82, bob = speed > 10 ? Math.abs(Math.sin(t * 9)) * 4 : Math.sin(t * 2) * 1.5;
  if (!sit) shadow(0, 0, 46);
  const skin = o.skin || '#e9b48c';
  if (sit) { tube([[-8, hip], [30, hip + 4], [34, -10]], o.pants, 24); ball(42, -7, 18, 9, '#4a3428'); }
  else { tube([[-10, hip], [-10 + sw, -12]], o.pants, 24); tube([[12, hip], [12 - sw, -12]], o.pants, 24); ball(-4 + sw, -8, 19, 10, '#4a3428'); ball(18 - sw, -8, 19, 10, '#4a3428'); }
  ctx.translate(0, -bob);
  const sh = hip - 82;
  if (pose !== 'carry') tube([[-20, sh + 16], [-36, sh + 52], [-28 + sw * 0.5, sh + 78]], o.shirt, 18);
  ctx.beginPath(); ctx.moveTo(-32, hip + 6); ctx.quadraticCurveTo(-38, sh - 6, 0, sh - 4); ctx.quadraticCurveTo(38, sh - 6, 32, hip + 6); ctx.closePath(); ink(o.shirt);
  if (o.apron) box(-20, sh + 34, 44, hip - sh - 18, o.apron, 8);
  if (o.vest) { box(-24, sh + 6, 18, 70, o.vest, 6); box(8, sh + 6, 18, 70, o.vest, 6); }
  const hand = pose === 'carry' ? [42, sh + 50] : pose === 'net' ? [52, sh + 36] : o.eat ? [20, sh - 8 + Math.sin(t * 6) * 6] : [30 - sw * 0.5, sh + 76];
  tube([[20, sh + 16], [36, sh + 46], hand], o.shirt, 18); ball(hand[0], hand[1], 10, 10, skin);
  const hy = sh - 34;
  if (o.long) { ball(-6, hy + 6, 34, 40, o.hair || '#3a2418'); }
  ball(0, hy, 30, 32, skin);
  if (!o.hat) { ctx.beginPath(); ctx.arc(0, hy - 6, 30, PI * 1.02, PI * 1.98); ink(o.hair || '#3a2418'); }
  ball(10, hy - 4, 3.5, 4.5, LINE, 0); ball(24, hy - 4, 3.5, 4.5, LINE, 0); ball(20, hy + 7, 6, 5, '#d98f6c', 3);
  stroke(o.angry ? [[4, hy - 16], [15, hy - 10]] : [[5, hy - 14], [14, hy - 15]], LINE, 3); stroke(o.angry ? [[30, hy - 16], [20, hy - 10]] : [[21, hy - 15], [29, hy - 14]], LINE, 3);
  if (o.beard) { ctx.beginPath(); ctx.moveTo(-6, hy + 10); ctx.quadraticCurveTo(12, hy + 48, 32, hy + 10); ctx.closePath(); ink('#eeeae2'); }
  else stroke(o.angry ? [[10, hy + 20], [22, hy + 17]] : [[10, hy + 17], [17, hy + 21], [24, hy + 17]], LINE, 3);
  if (o.hat === 'chef') { box(-22, hy - 48, 44, 24, '#fff', 4); ball(-14, hy - 52, 15, 15, '#fff'); ball(14, hy - 52, 15, 15, '#fff'); ball(0, hy - 58, 18, 16, '#fff'); box(-22, hy - 36, 44, 12, '#fff', 3); }
  if (o.hat === 'cap') { ctx.beginPath(); ctx.arc(0, hy - 14, 29, PI, TAU); ctx.closePath(); ink(o.hatColor || '#c4453d'); box(16, hy - 19, 28, 9, o.hatColor || '#c4453d', 4); }
  if (pose === 'net') { tube([[20, sh + 70], [96, sh - 4]], '#b9bec8', 6); ball(112, sh - 18, 24, 30, 'rgba(255,255,255,.25)', 4, 0.6); stroke([[96, sh - 30], [128, sh - 6]], '#dfe3ea', 2); stroke([[126, sh - 34], [100, sh - 2]], '#dfe3ea', 2); }
  ctx.restore();
}

/* ---- critters ---- */
function rat(x, y, face, t, moving) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); shadow(0, 0, 24);
  tube([[-18, -8], [-36, -6 + Math.sin(t * 8) * 4], [-48, -14]], '#e2a0a8', 3);
  const b = moving ? Math.abs(Math.sin(t * 18)) * 3 : 0;
  ball(-2, -13 - b, 22, 13, '#8d8792'); ball(18, -17 - b, 13, 10, '#8d8792'); ball(14, -28 - b, 7, 7, '#e2a0a8', 3); ball(23, -19 - b, 2.5, 2.5, LINE, 0); ball(31, -15 - b, 3.5, 3.5, '#e2a0a8', 2);
  ball(-10, -2, 5, 3, '#e2a0a8', 2); ball(10, -2, 5, 3, '#e2a0a8', 2); ctx.restore();
}
function cat(x, y, face, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  tube([[-20, -12], [-46, -16], [-46, -44 + Math.sin(t * 2) * 6]], '#e8913c', 13);
  ball(-6, -28, 26, 30, '#e8913c'); ball(2, -22, 13, 20, '#fff1d0', 0); ball(8, -2, 9, 6, '#fff1d0', 3); ball(-8, -2, 9, 6, '#fff1d0', 3);
  poly([[-4, -74], [-2, -102], [14, -82]], '#e8913c'); poly([[20, -82], [36, -102], [38, -72]], '#e8913c');
  ball(17, -66, 27, 23, '#e8913c'); ball(21, -58, 14, 9, '#fff1d0', 0);
  stroke([[6, -70], [14, -68]], LINE, 3); stroke([[26, -68], [34, -70]], LINE, 3); ball(21, -61, 3, 2.5, '#d9667a', 0); ctx.restore();
}

/* ---- food & props ---- */
function foodArt(shape, x, y, s = 1, key = '') {
  if (shape === 'bone' || shape === 'ball' || shape === 'stick') { sprite(shape, x, y, { s: s * (shape === 'ball' ? 0.55 : 0.62) }); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (shape === 'crust') { ctx.beginPath(); ctx.moveTo(-22, -6); ctx.quadraticCurveTo(0, -36, 22, -6); ctx.lineTo(12, -2); ctx.quadraticCurveTo(0, -18, -12, -2); ctx.closePath(); ink('#d9953f', 3); ball(0, -20, 4, 3, '#e5483f', 0); }
  else if (shape === 'burger') { box(-21, -10, 42, 10, '#d9953f', 4, 3); box(-23, -18, 46, 8, '#6b3a22', 4, 3); box(-23, -23, 46, 6, '#7cc04a', 3, 3); ctx.beginPath(); ctx.ellipse(0, -23, 22, 15, 0, PI, TAU); ctx.closePath(); ink('#e8a84e', 3); ball(-6, -31, 2, 1.5, '#fff1d0', 0); ball(7, -32, 2, 1.5, '#fff1d0', 0); }
  else if (shape === 'noodle') { poly([[-20, -22], [20, -22], [13, 0], [-13, 0]], '#e5483f', 3); ball(0, -23, 20, 8, '#ffd97a', 3); stroke([[-12, -24], [-4, -30], [4, -23], [12, -29]], '#f2b84a', 4); stroke([[4, -28], [22, -44]], '#9a6434', 4); }
  else if (shape === 'sausage') { if (key === 'wing') { ball(-6, -15, 15, 12, '#c4792f', 3, -0.5); tube([[6, -12], [21, -5]], '#fff1d0', 6); } else { box(-25, -16, 50, 14, '#e8b45e', 7, 3); tube([[-20, -18], [20, -18]], key === 'ratmeat' ? '#d9667a' : '#c4452f', 8); } }
  else if (shape === 'bread') { ball(0, -13, 24, 13, key === 'stale' ? '#b9a878' : '#e0a250', 3); stroke([[-10, -19], [-5, -10]], '#8a5a26', 3); stroke([[2, -20], [7, -11]], '#8a5a26', 3); }
  else if (shape === 'fries') { [-10, -3, 4, 11].forEach((d, i) => box(d - 3, -38 + (i % 2) * 6, 7, 22, '#ffd24d', 2, 3)); poly([[-18, -24], [18, -24], [12, 0], [-12, 0]], '#e5483f', 3); }
  else if (shape === 'fish') { poly([[14, -12], [28, -24], [28, -1]], '#8fb6c9', 3); ball(-4, -12, 22, 12, '#a9d0e0', 3); ball(-16, -15, 3, 3, LINE, 0); stroke([[-4, -20], [-4, -5]], '#5a8aa0', 2); stroke([[5, -18], [5, -7]], '#5a8aa0', 2); }
  else if (shape === 'mold') { poly([[-22, 0], [22, 0], [0, -34]], '#d9c48a', 3); ball(-5, -12, 6, 5, '#6a9a3a', 0); ball(8, -6, 5, 4, '#6a9a3a', 0); ball(1, -23, 4, 4, '#4a7a5a', 0); }
  else if (shape === 'cake') { poly([[-20, 0], [20, 0], [20, -20], [-20, -12]], '#6b3a22', 3); poly([[-20, -12], [20, -20], [20, -27], [-20, -18]], '#3f2014', 3); ball(8, -31, 6, 6, '#e5483f', 3); }
  else if (shape === 'onion') { [[-8, -11], [10, -10], [1, -21]].forEach(p => { ball(p[0], p[1], 12, 9, '#e0a24a', 3); ball(p[0], p[1], 5, 3.5, '#8a5a26', 0); }); }
  else if (shape === 'grape') { [[-10, -22], [2, -24], [13, -20], [-5, -13], [8, -12], [1, -4]].forEach(p => ball(p[0], p[1], 7.5, 7.5, '#8a54b8', 3)); stroke([[2, -30], [6, -38]], '#5a7a2a', 4); }
  else { poly([[-18, -16], [-8, -10], [8, -10], [18, -16], [18, -2], [8, -7], [-8, -7], [-18, -2]], '#ff8ac0', 3); }
  ctx.restore();
}
function trashBag(x, y, used, t) {
  shadow(x, y, 40);
  ctx.beginPath();
  if (used) { ctx.ellipse(x, y - 9, 44, 13, 0, 0, TAU); ink('#3d3a4a'); ball(x + 22, y - 6, 9, 5, '#e9e2d0', 3); return; }
  ctx.moveTo(x - 34, y); ctx.bezierCurveTo(x - 50, y - 44, x - 24, y - 52, x - 8, y - 54); ctx.lineTo(x - 16, y - 72); ctx.lineTo(x, y - 62); ctx.lineTo(x + 16, y - 74); ctx.lineTo(x + 9, y - 54); ctx.bezierCurveTo(x + 48, y - 48, x + 48, y - 14, x + 34, y); ctx.closePath(); ink('#3d3a4a');
  stroke([[x - 24, y - 24], [x - 18, y - 36], [x - 7, y - 42]], '#7b7690', 5);
}
function dumpster(x, y, col, stock) {
  shadow(x, y, 92);
  box(x - 72, y - 16, 18, 16, LINE, 6); box(x + 54, y - 16, 18, 16, LINE, 6);
  poly([[x - 84, y - 100], [x + 84, y - 100], [x + 74, y - 12], [x - 74, y - 12]], col);
  box(x - 92, y - 112, 184, 16, '#2f6f46', 5); box(x - 56, y - 74, 112, 24, '#2f6f46', 7);
  ball(x, y - 30, 8, 7, '#2f6f46', 0);[[-12, -40], [-4, -45], [5, -45], [13, -40]].forEach(p => ball(x + p[0], y + p[1], 3.5, 4, '#2f6f46', 0));
  if (stock) { ball(x - 30, y - 118, 20, 12, '#3d3a4a'); ball(x + 14, y - 120, 24, 14, '#e9e2d0'); }
}
function crate(x, y, w = 74, h = 54) {
  shadow(x, y, w * 0.6); box(x - w / 2, y - h, w, h, '#c98f4e', 4); stroke([[x - w / 2 + 8, y - h + 8], [x + w / 2 - 8, y - 8]], '#9a6434', 7); box(x - w / 2 + 6, y - h + 6, w - 12, h - 12, null, 2, 3);
}
function vehicle(x, y, s, col, van) {   // front view, used on the crossing
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); shadow(0, 0, 100);
  box(-84, -36, 34, 38, LINE, 8); box(50, -36, 34, 38, LINE, 8);
  box(-70, van ? -190 : -150, 140, van ? 100 : 70, col, 24); box(-92, -100, 184, 76, col, 22); box(-56, van ? -172 : -136, 112, 46, '#bfe6ff', 12);
  ball(-62, -62, 17, 14, '#fff3a8'); ball(62, -62, 17, 14, '#fff3a8'); box(-32, -66, 64, 22, '#4a4458', 8); box(-96, -34, 192, 16, '#d9dde4', 7);
  ctx.restore();
}
function sideVan(x, y, face, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); shadow(0, 0, 160);
  box(-150, -150, 210, 130, '#f4f4f0', 16); poly([[60, -130], [108, -130], [152, -80], [152, -20], [60, -20]], '#f4f4f0'); poly([[72, -118], [104, -118], [134, -82], [72, -82]], '#bfe6ff');
  box(-150, -68, 302, 18, '#e08a1a', 0, 3); ball(-92, -18, 26, 26, LINE); ball(-92, -18, 10, 10, '#c9ced8'); ball(96, -18, 26, 26, LINE); ball(96, -18, 10, 10, '#c9ced8');
  const on = Math.floor(t * 4) % 2; box(20, -168, 22, 18, on ? '#ff4a4a' : '#7a2a2a', 6); box(46, -148, 18, 16, on ? '#2a3a7a' : '#4a8aff', 6);
  ctx.save(); ctx.scale(face, 1); label(-45 * face, -112, 'ANIMAL', 28); label(-45 * face, -86, 'CONTROL', 28); ctx.restore(); ctx.restore();
}
