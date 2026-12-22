'use strict';
/* ====================================================================
   People, drawn to sit beside the sprite art: big heads, bright eyes,
   dark outlines and one step of shading. All are drawn facing right.
   look: skin shirt pants hair style top glasses beard mustache skirt
         apron vest hat hatColor angry eat scale
   ==================================================================== */
function shade(hex, k = 0.8) { if (hex[0] !== '#') return hex; const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex; return '#' + [1, 3, 5].map(i => Math.round(clamp(parseInt(h.slice(i, i + 2), 16) * k, 0, 255)).toString(16).padStart(2, '0')).join(''); }
/* a path written as moves: 'M' point, 'L' point, 'Q' control+point, 'C' two controls+point */
function shape(cmds, fill, lw = 3.5) {
  ctx.beginPath();
  cmds.forEach(c => { const [k, ...n] = c; if (k === 'M') ctx.moveTo(...n); else if (k === 'L') ctx.lineTo(...n); else if (k === 'Q') ctx.quadraticCurveTo(...n); else ctx.bezierCurveTo(...n); });
  ctx.closePath(); ink(fill, lw);
}
function curve(x1, y1, cx, cy, x2, y2, col = LINE, w = 3) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
function limb(pts, col, w) { stroke(pts, LINE, w + 7); stroke(pts, col, w); }
function shoe(x, y, col = '#8a5232') {
  shape([['M', x - 14, y - 12], ['Q', x - 2, y - 20, x + 8, y - 13], ['C', x + 30, y - 12, x + 30, y + 1, x + 20, y + 1], ['L', x - 12, y + 1], ['Q', x - 18, y - 4, x - 14, y - 12]], col);
  curve(x - 13, y - 3, x + 4, y - 1, x + 24, y - 3, shade(col, 0.65), 3);
}
function hand(x, y, skin, open) {
  if (open) { [[-6, -9], [0, -12], [6, -10]].forEach(p => limb([[x, y], [x + p[0], y + p[1]]], skin, 4)); limb([[x, y], [x - 11, y - 1]], skin, 4); }
  ball(x, y, 9.5, 9, skin, 3.5); if (!open) curve(x - 2, y - 4, x + 5, y - 1, x + 1, y + 4, shade(skin, 0.7), 2.5);
}
function arm(sx, sy, ex, ey, hx, hy, o, open) {
  const skin = o.skin, short = o.top === 'tee';
  limb([[sx, sy], [ex, ey], [hx, hy]], short ? skin : o.shirt, 14);
  if (short) limb([[sx, sy], [lerp(sx, ex, 0.75), lerp(sy, ey, 0.75)]], o.shirt, 16);
  else { const k = 0.82; limb([[lerp(ex, hx, k - 0.08), lerp(ey, hy, k - 0.08)], [lerp(ex, hx, k), lerp(ey, hy, k)]], shade(o.shirt), 15); }
  hand(hx, hy, skin, open);
}

/* hair behind the head, then the part that covers the forehead */
function hairBack(o, y) {
  const c = o.hair;
  if (o.style === 'long') shape([['M', -30, y - 22], ['C', -56, y - 4, -46, y + 40, -50, y + 58], ['Q', -24, y + 66, -6, y + 48], ['L', 20, y - 20]], shade(c, 0.85));
  if (o.style === 'bob') shape([['M', -28, y - 24], ['C', -54, y - 8, -48, y + 26, -40, y + 36], ['Q', -16, y + 44, -8, y + 26], ['L', 20, y - 20]], shade(c, 0.85));
  if (o.style === 'pony') shape([['M', -28, y - 14], ['C', -66, y - 22, -70, y + 24, -52, y + 46], ['C', -52, y + 20, -44, y + 8, -30, y + 8]], c);
  if (o.style === 'bun') ball(-24, y - 34, 17, 16, c);
  if (o.style === 'curly') [[-30, -16], [-34, 6], [-26, 24], [-16, -32], [6, -36], [26, -28]].forEach(p => ball(p[0], y + p[1], 16, 16, shade(c, 0.88)));
}
function hairFront(o, y) {
  const c = o.hair, s = o.style;
  if (s === 'curly') { [[-28, -20], [-14, -32], [3, -35], [20, -30], [32, -18]].forEach(p => ball(p[0], y + p[1], 12, 11, c)); return; }
  if (s === 'bald') { shape([['M', -36, y - 8], ['Q', -44, y + 16, -24, y + 24], ['Q', -18, y + 8, -22, y - 6], ['Q', -26, y - 20, -36, y - 8]], c); curve(2, y - 30, 14, y - 34, 24, y - 28, 'rgba(255,255,255,.6)', 4); return; }
  const low = s === 'bob' || s === 'long';
  shape([['M', -37, y + (low ? 14 : 2)], ['C', -48, y - 46, 30, y - 56, 37, y - 12], ['Q', 24, y - 24, 14, y - 22], ['Q', 16, y - 14, 18, y - 14], ['Q', -2, y - 16, -8, y - 26], ['Q', -16, y - 14, -18, y - 4], ['Q', -20, y + (low ? 8 : -2), -37, y + (low ? 14 : 2)]], c);
  curve(-22, y - 30, -6, y - 40, 12, y - 36, shade(c, 1.35), 4);
}
function face(o, y, t) {
  const skin = o.skin, angry = o.angry, blink = (t % 3.7) < 0.13;
  shape([['M', -36, y - 4], ['C', -38, y - 48, 36, y - 50, 38, y - 4], ['C', 40, y + 22, 24, y + 38, 4, y + 38], ['C', -20, y + 38, -35, y + 24, -36, y - 4]], skin);
  ctx.fillStyle = shade(skin, 0.88); ctx.beginPath(); ctx.moveTo(-33, y - 2); ctx.bezierCurveTo(-32, y + 24, -16, y + 36, 6, y + 36); ctx.bezierCurveTo(-12, y + 28, -22, y + 14, -22, y - 6); ctx.fill();
  ball(-20, y + 3, 9, 11, skin, 3); curve(-23, y, -18, y - 3, -18, y + 7, shade(skin, 0.7), 2.5);
  ball(-2, y + 14, 7, 5, 'rgba(232,110,90,.35)', 0); ball(33, y + 13, 5, 4.5, 'rgba(232,110,90,.35)', 0);
  [[9, 6.5], [28, 5.5]].forEach(([ex, rx]) => {
    if (blink) { curve(ex - rx, y, ex, y + 3, ex + rx, y, LINE, 3); return; }
    ball(ex, y - 1, rx, 8.5, '#fff', 2.5); ball(ex + 1.5, y, rx * 0.68, 6, '#4a2a1c', 0); ball(ex + 1.5, y, rx * 0.36, 3.4, LINE, 0); ball(ex + 3.2, y - 3, 1.9, 1.9, '#fff', 0);
  });
  const brow = o.style === 'bald' || o.style === 'curly' ? shade(o.hair, 0.9) : shade(o.hair, 0.75);
  if (angry) { curve(1, y - 18, 9, y - 15, 17, y - 9, brow, 5); curve(36, y - 17, 29, y - 15, 22, y - 9, brow, 5); }
  else { curve(2, y - 13, 9, y - 18, 17, y - 14, brow, 4.5); curve(23, y - 14, 29, y - 18, 35, y - 13, brow, 4.5); }
  shape([['M', 19, y + 3], ['Q', 32, y + 8, 28, y + 13], ['Q', 23, y + 17, 17, y + 13], ['Q', 21, y + 9, 19, y + 3]], shade(skin, 0.95), 0);
  curve(21, y + 4, 33, y + 11, 18, y + 14, shade(skin, 0.55), 2.5);
  if (o.beard) {
    const b = o.beard;
    shape([['M', -22, y + 8], ['C', -22, y + 46, 2, y + 54, 14, y + 52], ['C', 30, y + 50, 38, y + 32, 36, y + 10], ['Q', 28, y + 22, 18, y + 18], ['Q', 4, y + 24, -10, y + 18]], b);
    ball(13, y + 24, 10, 5, '#8a3a3a', 2.5); shape([['M', 0, y + 19], ['Q', 10, y + 11, 20, y + 18], ['Q', 30, y + 12, 36, y + 19], ['Q', 26, y + 28, 19, y + 22], ['Q', 8, y + 30, 0, y + 19]], b, 3);
  } else {
    if (o.eat) { const k = 4 + Math.abs(Math.sin(t * 9)) * 3; ball(16, y + 24, 7, k, '#8a3a3a', 2.5); }
    else if (angry) curve(7, y + 27, 17, y + 19, 28, y + 26, LINE, 3.5);
    else { shape([['M', 5, y + 20], ['Q', 17, y + 24, 29, y + 19], ['Q', 24, y + 33, 15, y + 32], ['Q', 8, y + 30, 5, y + 20]], '#8a3a3a', 3); ball(17, y + 28, 6, 3, '#e8807a', 0); }
    if (o.mustache) shape([['M', 2, y + 22], ['Q', 10, y + 12, 19, y + 18], ['Q', 28, y + 12, 35, y + 21], ['Q', 26, y + 24, 19, y + 21], ['Q', 12, y + 26, 2, y + 22]], o.hair, 3);
  }
  if (o.glasses) { [[9, 11], [29, 9]].forEach(([ex, r]) => ball(ex, y - 1, r, 11, null, 2.5)); curve(-18, y - 1, -10, y - 5, -2, y - 3, LINE, 3); }
}
function hat(o, y) {
  if (o.hat === 'chef') {
    [[-22, -54, 18], [20, -54, 17], [0, -64, 23]].forEach(p => ball(p[0], y + p[1], p[2], p[2], '#fff'));
    shape([['M', -30, y - 50], ['Q', 0, y - 58, 30, y - 50], ['L', 34, y - 25], ['Q', 0, y - 35, -34, y - 25]], '#fff'); curve(-28, y - 34, 0, y - 42, 28, y - 34, '#cfd4e0', 4);
  }
  if (o.hat === 'cap') {
    const c = o.hatColor || '#c4453d';
    shape([['M', -38, y - 14], ['C', -42, y - 56, 34, y - 58, 37, y - 18], ['Q', 0, y - 30, -38, y - 14]], c);
    shape([['M', 14, y - 25], ['Q', 46, y - 30, 56, y - 17], ['Q', 36, y - 18, 16, y - 18]], shade(c, 0.82));
    ball(-2, y - 49, 5, 3.5, shade(c, 0.82), 2.5); curve(-22, y - 36, -8, y - 46, 8, y - 46, shade(c, 1.3), 4);
  }
}
function torso(o, hip, sh) {
  const c = o.shirt;
  shape([['M', -25, hip + 6], ['C', -36, hip - 30, -30, sh, -8, sh - 4], ['L', 12, sh - 4], ['C', 32, sh, 34, hip - 28, 27, hip + 6], ['Q', 0, hip + 14, -25, hip + 6]], c);
  ctx.fillStyle = shade(c, 0.83); ctx.beginPath(); ctx.moveTo(-23, hip + 5); ctx.bezierCurveTo(-32, hip - 30, -28, sh + 6, -10, sh); ctx.bezierCurveTo(-18, sh + 24, -16, hip - 20, -8, hip + 9); ctx.fill();
  const top = o.top;
  if (top === 'jacket') { shape([['M', -2, sh - 3], ['L', 9, sh + 26], ['L', 20, sh - 2]], '#f4efe4', 3); curve(9, sh + 26, 12, hip - 16, 11, hip + 9, LINE, 3); [sh + 38, sh + 52].forEach(y => ball(16, y, 3, 3, shade(c, 0.55), 0)); box(-18, hip - 24, 17, 13, null, 3, 2.5); box(17, hip - 24, 11, 13, null, 3, 2.5); }
  else if (top === 'hoodie') { shape([['M', -18, sh - 2], ['Q', 2, sh + 22, 24, sh - 1], ['Q', 4, sh + 8, -18, sh - 2]], shade(c, 0.8), 3); curve(1, sh + 11, -1, sh + 26, 0, sh + 34, '#f4efe4', 3); curve(12, sh + 11, 14, sh + 24, 13, sh + 32, '#f4efe4', 3); shape([['M', -16, hip - 4], ['L', -9, hip - 24], ['L', 19, hip - 24], ['L', 24, hip - 4]], null, 2.5); }
  else if (top === 'stripe') { [sh + 24, sh + 42].forEach(y => curve(-28, y, 0, y + 7, 30, y, '#f4efe4', 7)); curve(-8, sh - 2, 2, sh + 9, 14, sh - 2, LINE, 3); }
  else curve(-9, sh - 3, 2, sh + 11, 15, sh - 3, LINE, 3);
  if (o.apron) { shape([['M', -8, sh + 22], ['L', 24, sh + 22], ['L', 29, hip + 12], ['Q', 8, hip + 18, -16, hip + 12]], o.apron); curve(-8, sh + 22, 0, sh + 4, 4, sh - 2, o.apron, 5); curve(24, sh + 22, 20, sh + 4, 14, sh - 2, o.apron, 5); box(-3, hip - 20, 22, 17, null, 4, 2.5); }
  if (o.vest) { [[-27, 19], [11, 18]].forEach(([x, w]) => { shape([['M', x, sh + 6], ['L', x + w, sh + 2], ['L', x + w, hip + 4], ['L', x + 2, hip + 4]], o.vest); box(x + 3, hip - 24, w - 6, 8, '#e8eef4', 2, 0); }); }
}

/* pose: stand | sit | carry | net. (x, y) is the feet */
function person(x, y, o, t, pose, face_ = 1, speed = 0) {
  ctx.save(); ctx.translate(x, y); const k = o.scale || 1; ctx.scale(face_ * k, k);
  const sit = pose === 'sit', walking = speed > 10, ph = t * 9, sw = walking ? Math.sin(ph) * 17 : 0;
  const hip = -66, sh = hip - 66, bob = walking ? Math.abs(Math.cos(ph)) * 4 : Math.sin(t * 2.2) * 1.2;
  const skin = o.skin || '#e9b48c', pants = o.pants;
  o.skin = skin; o.hair = o.hair || '#4a2e1c'; o.style = o.style || 'short';
  if (!sit) shadow(0, 0, 42);
  const legTo = (hx, fx, lift, col) => {
    const knee = [(hx + fx) / 2 + (walking ? 4 : 0), (hip - 12) / 2 - lift / 2], foot = [fx, -13 - lift];
    limb([[hx, hip], knee, foot], o.skirt ? skin : col, o.skirt ? 11 : 18);
    if (!o.skirt) limb([[lerp(knee[0], fx, 0.72), lerp(knee[1], foot[1], 0.72)], foot], shade(col, 1.3), 19);
    shoe(fx, -lift);
  };
  if (sit) {
    limb([[-12, hip], [22, hip + 2], [20, -16]], shade(pants, 0.8), 18); shoe(20, -3, '#6e4028');
    limb([[-4, hip + 6], [36, hip + 8], [38, -14]], pants, 19); shoe(38, 0);
  } else {
    const lift = walking ? Math.max(0, Math.cos(ph)) * 9 : 0, lift2 = walking ? Math.max(0, -Math.cos(ph)) * 9 : 0;
    legTo(-9, -11 - sw, lift2, shade(pants, 0.8)); legTo(9, 9 + sw, lift, pants);
  }
  ctx.translate(0, -bob);
  const sy = sh + 14;
  if (pose === 'carry') arm(-14, sy, 2, sy + 34, 34, sy + 34, o);
  else if (sit) arm(-14, sy, -4, sy + 32, 26, sy + 34, o);
  else arm(-18, sy, -30 - sw * 0.5, sy + 28, -26 - sw * 1.1, sy + 54, o);
  hairBack(o, sh - 38);
  torso(o, hip, sh);
  if (o.skirt) shape([['M', -26, hip - 10], ['L', 27, hip - 10], ['L', 37, hip + (sit ? 16 : 26)], ['Q', 4, hip + (sit ? 24 : 36), -34, hip + (sit ? 16 : 26)]], o.skirt);
  const hy = sh - 38;
  face(o, hy, t);
  if (o.hat) { if (o.style !== 'bald') shape([['M', -36, hy - 14], ['Q', -44, hy + 8, -30, hy + 14], ['L', -24, hy - 14]], o.hair, 3); hat(o, hy); } else hairFront(o, hy);
  if (pose === 'net') {
    limb([[20, sh + 56], [96, sh - 14]], '#b9bec8', 6);
    ball(116, sh - 34, 25, 32, 'rgba(255,255,255,.25)', 4, 0.75); [-12, 0, 12].forEach(d => { curve(100 + d, sh - 56, 112 + d, sh - 34, 108 + d, sh - 10, '#e8ecf2', 1.5); curve(94, sh - 34 + d, 116, sh - 28 + d, 140, sh - 38 + d, '#e8ecf2', 1.5); });
    arm(18, sy, 30, sy + 40, 44, sy + 20, o);
  } else if (pose === 'carry') arm(16, sy, 30, sy + 34, 52, sy + 26, o);
  else if (sit) {
    if (o.eat) { const lift = Math.max(0, Math.sin(t * 4)), hx = lerp(46, 34, lift), hay = lerp(-94, hy + 36, lift); limb([[hx, hay], [hx - 8, hay - 12]], '#c9ced8', 3); arm(18, sy, 32, sy + 36, hx, hay, o); }
    else arm(18, sy, 32, sy + 36, 48, sy + 34 + Math.sin(t * 1.7) * 2, o);
  } else if (o.wave) arm(18, sy, 42, sy + 20, 50, sy - 14 + Math.sin(t * 8) * 5, o, true);
  else arm(18, sy, 31 + sw * 0.5, sy + 28, 28 + sw * 1.1, sy + 54, o);
  ctx.restore();
}

/* a random passer-by or diner */
function randomLook() {
  const style = pick(['short', 'short', 'bob', 'long', 'pony', 'bun', 'curly', 'bald']);
  const o = { skin: pick(['#f6cfa8', '#e9b48c', '#c98e62', '#9a6440', '#f0c096']), shirt: pick(['#4f7fc0', '#c4554f', '#5a9a68', '#d8a63e', '#8a5ab0', '#56607a', '#e08aa8', '#3f9a9a']), pants: pick(['#3c4866', '#6a5440', '#46424e', '#4a6478']), hair: pick(['#4a2e1c', '#8a5a30', '#2a2430', '#d0a044', '#b4552c', '#b8b4b0']), style, top: pick(['tee', 'jacket', 'hoodie', 'stripe']), scale: rnd(0.95, 1.02) };
  if (Math.random() < 0.25) o.glasses = true;
  if (['bob', 'long', 'pony', 'bun'].includes(style)) { if (Math.random() < 0.35) o.skirt = o.pants; }
  else if (Math.random() < 0.22) o.beard = o.hair; else if (Math.random() < 0.2) o.mustache = true;
  return o;
}
