'use strict';
/* ====================================================================
   Walk rig: each dog sprite is split into tail, four legs and body,
   and the pieces swing about their joints. Coordinates are sprite pixels.
   leg: x0,x1 = width of the joint, cy = where it leaves the body,
   foot = outline of the paw from the right side of the joint to the left.
   ==================================================================== */
const leg = (kind, x0, x1, cy, foot) => ({ kind, x0, x1, cy, foot });
const paw = (kind, pivot, pts) => ({ kind, pivot, pts });
const RIGS = {
  pup: {
    legs: [
      leg('bf', 62, 88, 135, [[84, 147], [95, 156], [95, 167], [70, 167], [62, 150]]),
      leg('ff', 135, 160, 137, [[158, 152], [168, 160], [167, 171], [141, 171], [135, 152]]),
      leg('bn', 25, 58, 137, [[47, 147], [47, 154], [56, 161], [55, 173], [27, 173], [24, 150]]),
      leg('fn', 101, 127, 137, [[126, 153], [137, 162], [136, 176], [108, 176], [102, 155]])
    ],
    tail: { cut: [[0, 20], [26, 20], [27, 62], [47, 78], [38, 91], [8, 88], [0, 60]], root: [[55, 82], [50, 92]], pivot: [44, 86] }
  },
  gus: {
    legs: [
      leg('bf', 59, 84, 137, [[80, 154], [89, 160], [88, 171], [66, 171], [59, 152]]),
      leg('ff', 130, 153, 143, [[151, 157], [160, 165], [158, 175], [134, 175], [129, 158]]),
      leg('bn', 25, 57, 143, [[47, 152], [46, 159], [54, 166], [53, 177], [28, 177], [25, 160]]),
      leg('fn', 99, 123, 141, [[122, 158], [129, 167], [128, 179], [102, 179], [99, 160]])
    ],
    tail: { cut: [[0, 38], [28, 38], [28, 78], [45, 89], [38, 104], [10, 101], [0, 70]], root: [[54, 92], [48, 103]], pivot: [42, 97] }
  },
  pepper: {
    legs: [
      leg('bf', 57, 82, 151, [[76, 165], [83, 171], [82, 182], [61, 182], [55, 165]]),
      leg('ff', 126, 147, 155, [[143, 171], [151, 176], [150, 185], [130, 185], [125, 170]]),
      leg('bn', 23, 52, 151, [[41, 167], [41, 172], [47, 178], [45, 188], [24, 188], [22, 168]]),
      leg('fn', 97, 118, 154, [[115, 172], [124, 180], [123, 189], [101, 189], [98, 172]])
    ],
    tail: { cut: [[0, 52], [21, 52], [22, 88], [43, 104], [32, 116], [8, 108], [0, 80]], root: [[52, 106], [45, 116]], pivot: [39, 110] }
  },
  biscuit: {
    legs: [
      leg('bf', 65, 90, 125, [[86, 140], [95, 144], [94, 154], [72, 154], [65, 138]]),
      leg('ff', 135, 155, 129, [[154, 143], [163, 148], [161, 158], [139, 158], [134, 140]]),
      leg('bn', 33, 61, 128, [[52, 141], [52, 146], [59, 151], [58, 160], [35, 160], [32, 142]]),
      leg('fn', 103, 128, 128, [[127, 147], [136, 152], [134, 161], [110, 161], [104, 140]])
    ],
    tail: { cut: [[0, 20], [36, 20], [35, 58], [51, 74], [40, 90], [6, 84], [0, 50]], root: [[57, 77], [50, 90]], pivot: [45, 83] }
  },
  brutus: {
    legs: [
      leg('bf', 37, 62, 137, [[55, 156], [65, 162], [63, 172], [41, 172], [35, 150]]),
      leg('ff', 114, 135, 144, [[134, 160], [145, 166], [143, 176], [118, 176], [113, 160]]),
      leg('bn', 2, 36, 141, [[19, 154], [19, 160], [27, 167], [25, 177], [0, 177], [0, 150]]),
      leg('fn', 73, 99, 142, [[98, 162], [107, 170], [105, 180], [79, 180], [73, 158]])
    ],
    tail: { cut: [[3, 78], [15, 78], [23, 89], [14, 101], [3, 91]], root: [[26, 92], [18, 104]], pivot: [18, 96] }
  },
  // the leaping pose has legs stretched out, so only the paws swing, cut across each ankle
  'pup-run': {
    legs: [
      paw('bf', [54, 148], [[46, 147], [63, 149], [58, 170], [36, 170], [37, 153]]),
      paw('ff', [177, 135], [[176, 126], [195, 128], [215, 139], [215, 154], [189, 154], [173, 142]]),
      paw('bn', [28, 135], [[23, 124], [34, 146], [18, 163], [-2, 161], [-2, 141], [13, 125]]),
      paw('fn', [149, 148], [[151, 137], [172, 143], [184, 154], [182, 170], [154, 169], [142, 154]])
    ]
  }
};
function path(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }
/* push a paw outline outwards so no sliver of its ink line stays on the body */
function grow(pts, d) {
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.map(p => { const k = Math.hypot(p[0] - mx, p[1] - my) || 1; return [p[0] + (p[0] - mx) / k * d, p[1] + (p[1] - my) / k * d]; });
}
function buildRigs() {
  Object.entries(RIGS).forEach(([name, r]) => {
    const img = IMG[name]; if (!img || !img.width) return;
    const layer = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; return c; };
    const part = pts => { const c = layer(), g = c.getContext('2d'); path(g, pts); g.clip(); g.drawImage(img, 0, 0); return c; };
    r.body = layer(); const b = r.body.getContext('2d'); b.drawImage(img, 0, 0); b.globalCompositeOperation = 'destination-out';
    r.legs.forEach(l => {
      if (l.pts) { l.img = part(grow(l.pts, 3)); path(b, l.pts); b.fill(); return; }
      const foot = grow(l.foot, 4), cut = [[l.x0, l.cy], [l.x1, l.cy], ...foot];
      // the piece reaches a little higher than the hole, so no gap opens at the joint
      l.img = part([[l.x0, l.cy], [l.x0 + 4, l.cy - 9], [l.x1 - 4, l.cy - 9], [l.x1, l.cy], ...foot]);
      l.pivot = [(l.x0 + l.x1) / 2, l.cy - 3];
      path(b, cut); b.fill();
    });
    if (r.tail) { const t = r.tail; t.img = part([...t.cut.slice(0, 4), ...t.root, ...t.cut.slice(4)]); path(b, t.cut); b.fill(); }
    r.ready = true;
  });
}
/* draw inside a context whose origin is the sprite's top left corner.
   a: phi (cycle), amp (0..1), run (gallop), wag (angle) */
function drawRig(r, a) {
  const piece = (img, pivot, ang, lift) => { ctx.save(); ctx.translate(pivot[0], pivot[1] - lift); ctx.rotate(ang); ctx.drawImage(img, -pivot[0], -pivot[1]); ctx.restore(); };
  const swing = l => {
    const front = l.kind[0] === 'f';
    // walk: diagonal pairs move together. gallop: front pair against back pair
    const off = a.run ? (front ? PI : 0) + (l.kind[1] === 'f' ? 0.5 : 0) : (l.kind === 'bn' || l.kind === 'ff' ? 0 : PI);
    const p = a.phi + off, amp = a.amp * (l.pts ? 0.28 : a.run ? 0.5 : 0.38);
    piece(l.img, l.pivot, Math.sin(p) * amp, Math.max(0, Math.cos(p)) * a.amp * (l.pts ? 2 : a.run ? 8 : 7));
  };
  if (r.tail) piece(r.tail.img, r.tail.pivot, a.wag || 0, 0);
  r.legs.filter(l => l.kind[1] === 'f').forEach(swing);
  ctx.drawImage(r.body, 0, 0);
  r.legs.filter(l => l.kind[1] === 'n').forEach(swing);
}
