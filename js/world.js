'use strict';
/* ====================================================================
   WORLD  — the alley behind four restaurants, side yards, and the plaza
   Coordinates: alley runs along Z (-40 dead end .. +42 mouth), half-width 5.5
   ==================================================================== */
const AW = 5.5, ZE = -40, ZM = 42;
const WORLD = {
  colliders: [], shelters: [], hides: [], bagSpots: [], dumpsters: [], puddles: [], taps: [], tables: [], doors: [],
  vents: [], drips: [], laundry: [], nightMats: [], flick: [], crates: [], den: null, barrel: null, lights: {},
  steps: [], lamps: [], bulbs: null, cityMat: null, signs: [], bounds: { x0: -37.5, x1: 37.5, z0: -39.3, z1: 71.3 }
};
function addCol(x0, x1, z0, z1, top, walk) { WORLD.colliders.push({ x0, x1, z0, z1, top, walk: !!walk }); }
function shelter(x0, x1, z0, z1) { WORLD.shelters.push({ x0, x1, z0, z1 }); }
function nightMat(m, on, off) { WORLD.nightMats.push({ m, on: lin(on), off: lin(off) }); }

function boxGeo(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tile, uv.getY(k) * dims[f][1] / tile); }
  return g;
}
function tbox(parent, m, x0, x1, y0, y1, z0, z1, tile, cast = true) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, o = new THREE.Mesh(boxGeo(w, h, d, tile), m);
  o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
}
function texMat(tex, tint = 0xffffff, rough = 0.9, bump = 1.0) {
  return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: bump, color: lin(tint), roughness: rough });
}
function plane(parent, m, x, y, z, w, h, ry = 0, rx = 0) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); parent.add(o); return o;
}
function basic(color, extra) { return new THREE.MeshBasicMaterial(Object.assign({ color: lin(color) }, extra || {})); }

/* ------------ window instancing ------------ */
const WIN = [];
function winGrid(axis, fixed, nrm, a0, a1, y0, y1, stepA, stepY, skip) {
  for (let y = y0; y <= y1; y += stepY) for (let a = a0; a <= a1; a += stepA) {
    if (skip && skip(a, y)) continue;
    const lit = sr() < 0.4, ac = sr() < 0.14;
    let x, z, ry;
    if (axis === 'x') { x = fixed + nrm * 0.03; z = a; ry = nrm > 0 ? PI / 2 : -PI / 2; } else { z = fixed + nrm * 0.03; x = a; ry = nrm > 0 ? 0 : PI; }
    WIN.push({ x, y, z, ry, lit, ac, nx: axis === 'x' ? nrm : 0, nz: axis === 'z' ? nrm : 0, ci: Math.floor(sr() * 4) });
  }
}
function buildWindows(scene) {
  const dark = WIN.filter(w => !w.lit), lit = WIN.filter(w => w.lit);
  const mk = (geo, material, arr, fn) => { const im = new THREE.InstancedMesh(geo, material, Math.max(1, arr.length)); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1); arr.forEach((w, i) => { fn(w, p, e, s); q.setFromEuler(e); m4.compose(p, q, s); im.setMatrixAt(i, m4); }); im.count = arr.length; im.instanceMatrix.needsUpdate = true; scene.add(im); return im; };
  const frame = new THREE.PlaneGeometry(1.35, 1.95), pane = new THREE.PlaneGeometry(1.1, 1.65);
  mk(frame, new THREE.MeshStandardMaterial({ color: lin(0x2b241f), roughness: 0.9 }), WIN, (w, p, e, s) => { p.set(w.x - w.nx * 0.012, w.y, w.z - w.nz * 0.012); e.set(0, w.ry, 0); });
  mk(pane, new THREE.MeshStandardMaterial({ color: lin(0x0b1220), roughness: 0.12, metalness: 0.6 }), dark, (w, p, e) => { p.set(w.x, w.y, w.z); e.set(0, w.ry, 0); });
  const litMat = new THREE.MeshBasicMaterial({ color: lin(0xffffff) });
  const li = mk(pane, litMat, lit, (w, p, e) => { p.set(w.x, w.y, w.z); e.set(0, w.ry, 0); });
  const cols = [0xffd890, 0xffb86a, 0x9fcfff, 0xfff0c8], cc = new THREE.Color();
  lit.forEach((w, i) => { cc.set(cols[w.ci]); cc.convertSRGBToLinear(); li.setColorAt(i, cc); }); if (li.instanceColor) li.instanceColor.needsUpdate = true;
  nightMat(litMat, 0xffffff, 0x4a4438);
  const ledge = new THREE.BoxGeometry(1.5, 0.14, 0.34);
  mk(ledge, new THREE.MeshStandardMaterial({ color: lin(0x6c6a66), roughness: 0.9 }), WIN, (w, p, e) => { p.set(w.x + w.nx * 0.14, w.y - 0.9, w.z + w.nz * 0.14); e.set(0, w.ry, 0); });
  const acs = WIN.filter(w => w.ac);
  mk(new THREE.BoxGeometry(0.8, 0.55, 0.5), new THREE.MeshStandardMaterial({ color: lin(0xb9b9b4), roughness: 0.7 }), acs, (w, p, e) => { p.set(w.x + w.nx * 0.28, w.y - 0.05, w.z + w.nz * 0.28); e.set(0, w.ry, 0); });
}

/* ------------ buildings ------------ */
let BRICKS = null;
function building(scene, x0, x1, z0, z1, h, mat_, tile = 2) {
  const o = tbox(scene, mat_, x0, x1, 0, h, z0, z1, tile);
  tbox(scene, mat(0x3b3836, 0.9), x0 - 0.15, x1 + 0.15, h, h + 0.5, z0 - 0.15, z1 + 0.15, 2);
  addCol(x0, x1, z0, z1, h, false); return o;
}
function lampOnWall(scene, x, y, z, dirX, color = 0xffc070) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  bxm(g, mat(0x222222, 0.6, 0.6), -dirX * 0.1, 0, 0, 0.12, 0.12, 0.2);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), basic(color)); bulb.position.set(dirX * 0.1, -0.04, 0); g.add(bulb);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.22, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x000000, wireframe: true })); cage.position.set(dirX * 0.1, -0.04, 0); g.add(cage);
  const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_Y, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); hs.scale.set(2.2, 2.2, 1); hs.position.set(dirX * 0.2, -0.04, 0); g.add(hs);
  scene.add(g); WORLD.lamps.push({ bulb, halo: hs, base: 0.8 }); return g;
}
let GLOW_Y, GLOW_W, SMOKE;

/* ------------ props ------------ */
function makeBag(color) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: lin(color || pick([0x16181c, 0x1c1c22, 0x2a3a2a, 0x24262e])), roughness: 0.35, metalness: 0.05 });
  const b = new THREE.Mesh(GEO.sph, m); b.scale.set(0.42, 0.38, 0.4); b.position.y = 0.36; b.castShadow = true; g.add(b);
  const t = new THREE.Mesh(GEO.cone, m); t.scale.set(0.12, 0.2, 0.12); t.position.y = 0.72; g.add(t);
  const k = new THREE.Mesh(GEO.sph, m); k.scale.set(0.1, 0.07, 0.1); k.position.set(0.05, 0.82, 0); g.add(k);
  g.userData.body = b; g.rotation.y = rnd(0, TAU); g.scale.setScalar(rnd(0.9, 1.15));
  return g;
}
function makeCrate(scene, x, z, s = 0.6, y = 0, ry = 0) {
  if (ASSETS.crate1) { const o = inst(Math.random() < 0.5 ? 'crate1' : 'crate2', { dims: [s, s, s], rotY: ry }); o.position.set(x, y, z); o.userData.crate = true; scene.add(o); return o; }
  const o = tbox(scene, texMat(WOODTEX, 0xffffff, 0.9, 0.6), -s / 2, s / 2, 0, s, -s / 2, s / 2, 0.8); o.position.set(x, y, z); o.rotation.y = ry; o.userData.crate = true;
  return o;
}
let WOODTEX, CARDTEX;
function makeDumpster(scene, x, z, ry, openTo) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const gm = mat(0x1f5a3a, 0.55, 0.3), dk = mat(0x0f2c1c, 0.6, 0.3);
  const skip = ASSETS.skip ? inst('skip', { dims: [1.8, 1.08, 1.0], rotY: PI / 2, grime: 1 }) : null;
  if (skip) g.add(skip); else { bxm(g, gm, 0, 0.55, 0, 1.0, 0.95, 1.8); bxm(g, dk, 0, 1.03, 0.0, 1.06, 0.1, 1.86); }
  // dirty inside heap visible through opened lid
  bxm(g, mat(0x0a0a0a, 1), 0, 1.0, 0, 0.88, 0.04, 1.62, null, false);
  for (let i = 0; i < 5; i++) { const b = makeBag(); b.scale.setScalar(0.65); b.position.set(rnd(-0.25, 0.25), 0.9, -0.65 + i * 0.32); g.add(b); }
  if (!skip) { const lid = new THREE.Group(); lid.position.set(-0.52, 1.08, 0); g.add(lid); lid.rotation.z = -1.7;
  bxm(lid, gm, 0.52, 0, 0, 1.06, 0.06, 1.86); }
  if (!skip) [[-0.38, -0.8], [0.38, -0.8], [-0.38, 0.8], [0.38, 0.8]].forEach(p => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), mat(0x111111)); w.rotation.z = PI / 2; w.position.set(p[0], 0.08, p[1]); g.add(w); });
  // rust & stain decal
  const st = plane(g, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }), 0.505, 0.5, 0.2, 0.9, 0.5, PI / 2); st.position.x = 0.505;
  // collider: rotate axes aware (ry multiple of PI/2)
  const alongZ = Math.abs(Math.sin(ry)) < 0.5, hw = alongZ ? 0.55 : 0.95, hd = alongZ ? 0.95 : 0.55;
  addCol(x - hw, x + hw, z - hd, z + hd, 1.08, true);
  const d = { x, z, ry, top: 1.08, dug: 0, rich: sr(), used: false, cool: 0 };
  WORLD.dumpsters.push(d); return d;
}
function makeBarrel(scene, x, z, col = 0x3a4a5a, h = 0.9) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, h, 14), mat(col, 0.5, 0.5)); b.position.set(x, h / 2, z); b.castShadow = true; b.receiveShadow = true; scene.add(b);
  for (let i = 1; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.015, 6, 16), mat(0x222222, 0.6, 0.6)); r.rotation.x = PI / 2; r.position.set(x, h * i / 3, z); scene.add(r); }
  addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3, h, false); return b;
}
function makePuddle(scene, x, z, r, rain) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshStandardMaterial({ color: lin(0x2a3a52), roughness: 0.05, metalness: 0.6, emissive: lin(0x0a1220), transparent: true, opacity: 0.8 }));
  m.rotation.x = -PI / 2; m.position.set(x, 0.014, z); m.scale.set(r, r * rnd(0.6, 1), 1); m.rotation.z = rnd(0, 3); scene.add(m);
  WORLD.puddles.push({ x, z, r, mesh: m }); return m;
}
function makeSignBlade(scene, text, color, x, y, z, w = 2.2, h = 0.75) {
  const tex = makeNeon(text, color, 512, 170), m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
  const p = plane(scene, m, x, y, z, w, h, 0); p.userData.sign = true; WORLD.signs.push(p);
  const arm = bxm(scene, mat(0x222222, 0.5, 0.7), x, y + h / 2 + 0.05, z, 0.05, 0.05, w * 0.1); arm.position.x = x;
  const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_W, color: lin(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); hs.scale.set(w * 2, h * 3, 1); hs.position.set(x, y, z); scene.add(hs);
  WORLD.flick.push({ m, hs, base: 0.55, seed: rnd(0, 100), kind: 'sign' });
  const wall = bxm(scene, mat(0x222222, 0.6, 0.6), x > 0 ? 5.45 : -5.45, y, z, 0.1, 0.06, 0.06);
  const stem = bxm(scene, mat(0x222222, 0.6, 0.6), (x > 0 ? 5.45 : -5.45) / 2 + x / 2, y + h / 2 + 0.04, z, Math.abs(Math.abs(x) - 5.45) + 0.1, 0.04, 0.04);
  return p;
}
function decal(scene, tex, x, y, z, w, h, ry, opacity = 1) {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, opacity, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const p = plane(scene, m, x, y, z, w, h, ry); return p;
}
function makeFireEscape(scene, zc, side, hmax, wallX) {
  // side +1 : wall at x=+5.5 facing -x ; platform extends toward -x
  const dir = -side, g = new THREE.Group(); scene.add(g);
  const metal = mat(0x2a2d31, 0.55, 0.7), railTex = makeRail(); const railMat = new THREE.MeshBasicMaterial({ map: railTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, color: lin(0x26292d) });
  const levels = []; for (let y = 3.4; y < hmax - 1; y += 3.4) levels.push(y);
  levels.forEach((y, i) => {
    tbox(g, metal, Math.min(wallX, wallX + dir * 1.25), Math.max(wallX, wallX + dir * 1.25), y - 0.06, y, zc - 1.7, zc + 1.7, 1.2);
    const px = wallX + dir * 1.25;
    const r1 = plane(g, railMat, px, y + 0.5, zc, 3.4, 1.0, PI / 2); const r2 = plane(g, railMat, wallX + dir * 0.6, y + 0.5, zc - 1.7, 1.25, 1.0, 0); const r3 = plane(g, railMat, wallX + dir * 0.6, y + 0.5, zc + 1.7, 1.25, 1.0, 0);
    if (i < levels.length - 1 || true) { // stairs to next level
      const up = (i < levels.length - 1) ? 3.4 : 0; if (up) {
        const L = Math.hypot(3.4, 2.6), ang = Math.atan2(3.4, 2.6) * (i % 2 ? -1 : 1);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.07, L), metal); st.position.set(wallX + dir * 0.5, y + 1.7, zc + (i % 2 ? 0.2 : -0.2)); st.rotation.x = ang; g.add(st);
        const sr_ = plane(g, railMat, wallX + dir * 0.95, y + 1.9, zc, L, 1.0, PI / 2, ang); sr_.rotation.set(ang, PI / 2, 0, 'YXZ');
      }
    }
  });
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  if (levels.length) shelter(Math.min(wallX, wallX + dir * 1.25) - 0.1, Math.max(wallX, wallX + dir * 1.25) + 0.1, zc - 1.8, zc + 1.8);
}

/* ====================================================================
   buildWorld
   ==================================================================== */
function buildWorld(scene, renderer) {
  GLOW_Y = makeGlow('255,210,140'); GLOW_W = makeGlow('255,255,255'); SMOKE = makeSmoke(); WOODTEX = makeWood(); CARDTEX = makeCardboard();
  const brickA = texMat(makeBrick(8, 42, 30), 0xffffff, 0.9, 1.4), brickB = texMat(makeBrick(22, 36, 34), 0xdddddd, 0.9, 1.4), brickC = texMat(makeBrick(205, 10, 30), 0xeeeeee, 0.9, 1.2), brickD = texMat(makeBrick(0, 30, 24), 0xcccccc, 0.9, 1.2);
  const stuccoA = texMat(makeStucco('#7d6f5e'), 0xffffff, 0.95, 0.3), stuccoB = texMat(makeStucco('#5f6d73'), 0xffffff, 0.95, 0.3);
  const concrete = texMat(makeConcrete(), 0xffffff, 0.85, 0.6);
  const asphalt = makeAsphalt(); asphalt.repeat.set(40, 40);
  const groundM = new THREE.MeshStandardMaterial({ map: asphalt, bumpMap: asphalt, bumpScale: 0.18, roughness: 0.62, metalness: 0.08, color: lin(0xffffff) });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundM); ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

  /* ---- sidewalks / plaza ---- */
  const cTile = concrete.map; cTile.repeat.set(1, 1);
  tbox(scene, concrete, -40, 40, 0, 0.15, 42, 54, 2.2); addCol(-40, 40, 42, 54, 0.15, true);
  tbox(scene, concrete, -40, 40, 0, 0.15, 64, 72, 2.2); addCol(-40, 40, 64, 72, 0.15, true);
  tbox(scene, mat(0x4a4a4a, 0.9), -40, 40, 0, 0.17, 53.8, 54.1, 1); tbox(scene, mat(0x4a4a4a, 0.9), -40, 40, 0, 0.17, 63.9, 64.2, 1);
  // road markings
  const mk = mat(0xe8e0b0, 0.7);
  for (let x = -38; x < 38; x += 3) tbox(scene, mk, x, x + 1.6, 0.015, 0.02, 58.85, 59.0, 1, false);
  for (let i = 0; i < 9; i++) tbox(scene, mat(0xe8e8e8, 0.7), -2.2 + i * 0.55, -2.2 + i * 0.55 + 0.3, 0.015, 0.02, 54.2, 63.8, 1, false);
  // alley mouth ramp (dropped curb, no collision)
  // manholes & drains
  [[-3, 20], [2, -18], [-2.5, 47], [10, 58]].forEach(p => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.02, 20), mat(0x2a2a2a, 0.5, 0.7)); m.position.set(p[0], 0.012 + (p[1] > 42 && p[1] < 54 ? 0.15 : 0), p[1]); scene.add(m); });
  [[-4.6, 5], [4.6, -3], [-4.6, -22], [4.6, 30]].forEach(p => { tbox(scene, mat(0x151515, 0.6, 0.6), p[0] - 0.3, p[0] + 0.3, 0.005, 0.02, p[1] - 0.2, p[1] + 0.2, 1, false); });

  /* ---- big buildings ---- */
  const L = [
    { z0: -40, z1: -20, h: 13, m: brickA, name: 'NORI', door: -30 },
    { z0: -20, z1: 0, h: 12, m: brickB, name: 'TACO', door: -10 },
    { z0: 0, z1: 20, h: 14, m: brickD, name: 'WOK', door: 10 },
    { z0: 20, z1: 42, h: 12, m: brickA, name: 'PIZZA', door: 31 }
  ];
  L.forEach(b => building(scene, -26, -AW, b.z0, b.z1, b.h, b.m));
  building(scene, 5.5, 26, -40, -18, 15, brickC); building(scene, 5.5, 26, -6, 12, 16, brickB); building(scene, 5.5, 26, 24, 42, 11, stuccoA, 3);
  tbox(scene, brickD, 24, 26.2, 0, 9, -18, -6, 2); addCol(24, 26.2, -18, -6, 9);
  tbox(scene, brickD, 24, 26.2, 0, 9, 12, 24, 2); addCol(24, 26.2, 12, 24, 9);
  building(scene, -26, 26, -42.2, -40, 16, brickC);
  building(scene, -42, -26, -42, 56, 22, stuccoB, 3); building(scene, 26, 42, -42, 56, 20, stuccoB, 3);
  addCol(-45, -37.5, -42, 80, 30); addCol(37.5, 45, -42, 80, 30); addCol(-45, 45, 71.5, 100, 30); addCol(-45, 45, -50, -39.4, 30);
  // far shops across the road
  [[-40, -22, 0xa0522d], [-22, -4, 0x4a6a8a], [-4, 14, 0x7a4a6a], [14, 40, 0x5a7a4a]].forEach((s, i) => {
    const sm = new THREE.MeshStandardMaterial({ map: [brickA, brickC, brickB, brickD][i].map, color: lin(s[2]), roughness: 0.9, bumpMap: [brickA, brickC, brickB, brickD][i].map, bumpScale: 1 });
    tbox(scene, sm, s[0], s[1], 0, 14 + i * 2, 72, 92, 2.2);
    for (let x = s[0] + 2; x < s[1] - 1; x += 3.2) { const gl = plane(scene, basic(sr() < 0.7 ? 0xffd48a : 0x8ab4ff, { transparent: true, opacity: 0.85 }), x, 2.0, 71.95, 2.2, 2.4, PI); WORLD.nightMats.push({ m: gl.material, on: lin(0xffd48a), off: lin(0x3b3830) }); }
    makeShopSign(scene, ['PHARMACY', 'DONUTS', 'LAUNDRY', 'BOOKS'][i], ['#4dffb0', '#ff6ad5', '#6ab4ff', '#ffd24d'][i], (s[0] + s[1]) / 2, 4.6, 71.9, 3.6);
    winGrid('z', 71.95, -1, s[0] + 2, s[1] - 1, 6.2, 12 + i * 2, 3.2, 3.0);
  });
  // plaza facades (front of left restaurants & bakery at z=42)
  winGrid('z', 42, 1, -24, -8, 6.2, 10, 3.0, 3.0); winGrid('z', 42, 1, 8, 24, 5.4, 9, 3.0, 3.0);
  const lw = plane(scene, basic(0xffc27a, { transparent: true, opacity: 0.9 }), -14, 1.9, 42.03, 12, 2.6, 0); WORLD.nightMats.push({ m: lw.material, on: lin(0xffc27a), off: lin(0x3a3228) });
  makeShopSign(scene, "LUIGI'S PIZZERIA", '#ff4a4a', -14, 4.6, 42.1, 6);
  makeShopSign(scene, 'PANADERIA', '#ffb347', 15, 3.6, 42.1, 4.5);
  const bw = plane(scene, basic(0xffe0a0, { transparent: true, opacity: 0.85 }), 15, 1.9, 42.03, 7, 2.4, 0); WORLD.nightMats.push({ m: bw.material, on: lin(0xffe0a0), off: lin(0x3a3228) });
  // awnings on plaza (shelter)
  [[-20, -8, 0xb0302a], [11, 19, 0x2a6ab0]].forEach(a => { const aw = new THREE.Mesh(new THREE.BoxGeometry(a[1] - a[0], 0.08, 2.4), new THREE.MeshStandardMaterial({ color: lin(a[2]), roughness: 0.9 })); aw.position.set((a[0] + a[1]) / 2, 3.1, 43.2); aw.rotation.x = 0.22; aw.castShadow = true; scene.add(aw); shelter(a[0], a[1], 42, 44.5); });

  /* ---- windows on all alley faces ---- */
  L.forEach(b => winGrid('x', -AW, 1, b.z0 + 1.6, b.z1 - 1.2, 4.6, b.h - 1.6, 2.9, 3.1, (a, y) => Math.abs(a - b.door) < 1.5 && y < 6));
  winGrid('x', AW, -1, -37, -20, 4.8, 13.5, 2.9, 3.4); winGrid('x', AW, -1, -4, 10.5, 4.8, 14.5, 2.9, 3.4); winGrid('x', AW, -1, 26, 40.5, 4.6, 9.2, 3.2, 3.4);
  winGrid('z', -18, 1, 8, 22, 4.6, 13, 3.2, 3.4); winGrid('z', -6, -1, 8, 22, 4.6, 13, 3.2, 3.4);
  winGrid('z', 12, 1, 8, 22, 5, 13, 3.4, 3.4); winGrid('z', 24, -1, 8, 22, 5, 9, 3.4, 3.4);
  winGrid('x', 24, -1, -17, -7, 3, 8, 3.0, 3.0); winGrid('x', 24, -1, 13, 23, 3, 8, 3.0, 3.0);
  winGrid('z', -40, 1, -4.5, 4.5, 6, 13, 2.8, 3.2);
  buildWindows(scene);

  /* ---- restaurants back doors ---- */
  const neonCols = ['#ff4a8a', '#35f0a0', '#ffb52e', '#ff3b3b'], signTxt = ['RAMEN', 'TACOS', 'WOK', 'PIZZA'];
  L.forEach((b, i) => {
    const dz = b.door;
    // door frame, door, step
    tbox(scene, mat(0x1a1a1a, 0.6, 0.3), -AW - 0.02, -AW + 0.16, 0, 2.4, dz - 0.75, dz + 0.75, 1);
    const door = tbox(scene, mat(0x586068, 0.5, 0.6), -AW + 0.16, -AW + 0.24, 0.0, 2.25, dz - 0.6, dz + 0.6, 1); door.userData.door = true;
    plane(scene, new THREE.MeshBasicMaterial({ color: lin(0xffe0a0), transparent: true, opacity: 0.85 }), -AW + 0.25, 1.75, dz, 0.4, 0.4, PI / 2).material.color.multiplyScalar(0.8);
    bxm(scene, mat(0xaaaaaa, 0.3, 0.9), -AW + 0.3, 1.0, dz + 0.45, 0.04, 0.04, 0.2);
    tbox(scene, concrete, -AW + 0.24, -AW + 1.0, 0, 0.18, dz - 0.9, dz + 0.9, 2); addCol(-AW + 0.24, -AW + 1.0, dz - 0.9, dz + 0.9, 0.18, true);
    // awning over door
    const aw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 2.2), mat([0xb8322a, 0x2a8a5a, 0xd09a22, 0x2a5a9a][i], 0.9)); aw.position.set(-AW + 0.8, 2.85, dz); aw.rotation.z = -0.22; aw.castShadow = true; scene.add(aw); shelter(-AW, -AW + 1.5, dz - 1.1, dz + 1.1);
    lampOnWall(scene, -AW + 0.08, 3.3, dz + 1.3, 1);
    WORLD.doors.push({ i, z: dz, x: -AW + 0.9, name: ['Nori\'s Ramen', 'El Gato Taqueria', 'Golden Wok', 'Luigi\'s Pizza'][i] });
    makeSignBlade(scene, signTxt[i], neonCols[i], -4.35, 5.2, dz, 2.0, 0.7);
    // service pipes
    const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, b.h - 1, 8), mat(0x555a5e, 0.5, 0.7)); pp.position.set(-AW + 0.1, (b.h - 1) / 2, b.z0 + 1.2); scene.add(pp);
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 10), mat(0x8a8d90, 0.5, 0.7)); vent.position.set(-AW + 0.4, 3.9, dz - 2.3); scene.add(vent); WORLD.vents.push({ x: -AW + 0.4, y: 4.2, z: dz - 2.3, kind: 'kitchen' });
    // dumpster + crates + barrels
    const dm = makeDumpster(scene, -4.35, dz + 3.6, 0); dm.restaurant = i;
    makeCrate(scene, -4.45, dz + 5.35, 0.62, 0, 0.1).userData.k = 1; addCol(-4.45 - 0.33, -4.45 + 0.33, dz + 5.35 - 0.33, dz + 5.35 + 0.33, 0.62, true); WORLD.crates.push({ x: -4.45, z: dz + 5.35, top: 0.62 });
    if (i % 2 === 0) { makeCrate(scene, -3.7, dz + 5.5, 0.46, 0, 0.5); addCol(-3.93, -3.47, dz + 5.27, dz + 5.73, 0.46, true); }
    makeBarrel(scene, -4.8, dz - 2.2, 0x3a3f46); if (i % 2) makeBarrel(scene, -4.3, dz - 2.6, 0x6a2a2a);
    { const wb = inst('wheelie', { h: 1.1, grime: 1, rotY: PI / 2 }); if (wb) { wb.position.set(-4.7, 0, dz + 1.7); scene.add(wb); addCol(-5.05, -4.35, dz + 1.35, dz + 2.05, 1.1, false); } }
    // bag spots near door
    WORLD.bagSpots.push([-4.1, dz - 0.9, i], [-4.6, dz + 1.1, i], [-3.6, dz + 2.0, i], [-3.3, dz + 4.5, i]);
    // door-side steps for kitchen staff: graffiti
  });
  // water tap on Nori's wall (clean, dripping) - the first goal
  const tapX = -AW + 0.12, tapZ = -25.6;
  limb(scene, mat(0x777c80, 0.4, 0.8), 0.06, 0.06, 1.2, tapX + 0.1, 0.9, tapZ);
  limb(scene, mat(0x777c80, 0.4, 0.8), 0.04, 0.04, 0.5, tapX + 0.3, 1.45, tapZ, [0, 0, PI / 2]);
  limb(scene, mat(0x777c80, 0.4, 0.8), 0.045, 0.045, 0.12, tapX + 0.52, 1.38, tapZ);
  const tapPud = makePuddle(scene, tapX + 0.55, tapZ, 0.55); WORLD.taps.push({ x: tapX + 0.6, z: tapZ });
  WORLD.drips.push({ x: tapX + 0.52, y0: 1.32, z: tapZ, t: 0, mesh: null });
  [[-3.2, -34, 0.9], [2.1, -26, 0.7], [-2, -12, 0.8], [3.6, 2, 1.0], [-1, 14, 0.8], [2.8, 24, 0.9], [-3.4, 36, 0.7], [0.5, -2, 0.6], [-2.6, 8, 0.5]].forEach(p => makePuddle(scene, p[0], p[1], p[2]));

  /* ---- right side: fire escapes, boarded doors, laundry ---- */
  makeFireEscape(scene, -36, 1, 15, AW); makeFireEscape(scene, -24, 1, 15, AW); makeFireEscape(scene, 3, 1, 16, AW); makeFireEscape(scene, 7.5, 1, 16, AW);
  [[-20.5, 0], [-1, 1], [28.5, 2], [38, 3]].forEach((p, i) => {
    const dz = p[0]; tbox(scene, mat(0x2a241f, 0.9), AW - 0.2, AW + 0.02, 0, 2.2, dz - 0.6, dz + 0.6, 1);
    if (i === 2 || i === 3) { tbox(scene, mat(0x3a4a5a, 0.5, 0.5), AW - 0.22, AW - 0.08, 0, 2.2, dz - 0.6, dz + 0.6, 1); }
    else for (let k = 0; k < 4; k++) tbox(scene, mat(0x6b5a3a, 0.9), AW - 0.28, AW - 0.2, 0.3 + k * 0.5, 0.55 + k * 0.5, dz - 0.8, dz + 0.8, 1);
  });
  lampOnWall(scene, AW - 0.08, 3.3, -19.5, -1); lampOnWall(scene, AW - 0.08, 3.3, 28.4, -1);
  // pipes and AC / conduit
  [[-30, 14], [-10, 15], [6, 15], [34, 10]].forEach(p => { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, p[1], 8), mat(0x5a5f63, 0.5, 0.7)); pp.position.set(AW - 0.12, p[1] / 2, p[0]); scene.add(pp); });
  // bakery
  const bakDoorZ = 33; tbox(scene, mat(0x735b3a, 0.8), AW - 0.2, AW + 0.02, 0, 2.3, bakDoorZ - 0.8, bakDoorZ + 0.8, 1);
  WORLD.bakery = { x: 4.3, z: bakDoorZ };
  lampOnWall(scene, AW - 0.08, 3.1, bakDoorZ + 1.5, -1);
  makeCrate(scene, 4.6, bakDoorZ + 1.6, 0.6, 0, 0.2); addCol(4.27, 4.93, bakDoorZ + 1.27, bakDoorZ + 1.93, 0.6, true);
  makeCrate(scene, 4.55, bakDoorZ - 1.5, 0.55, 0, 0.5); addCol(4.27, 4.83, bakDoorZ - 1.8, bakDoorZ - 1.2, 0.55, true);
  makeDumpster(scene, 4.35, bakDoorZ + 4.2, PI, 1).restaurant = 4;
  // warm vent behind bakery (secret warm spot)
  WORLD.warmSpot = { x: 4.7, z: 28.2, r: 2.0 }; WORLD.vents.push({ x: 5.0, y: 0.5, z: 28.2, kind: 'warm' });
  const grate = tbox(scene, mat(0x1d1d1d, 0.5, 0.7), 4.3, 5.2, 0, 0.04, 27.8, 28.7, 1, false);
  WORLD.bagSpots.push([4.2, bakDoorZ + 2.8, 4], [4.8, bakDoorZ - 0.2, 4]);
  // laundry lines
  [[-26, 7.9], [-8, 8.4], [14.5, 7.6]].forEach(l => {
    const z = l[0], y = l[1]; const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 11, 4), mat(0x222222)); cord.rotation.z = PI / 2; cord.position.set(0, y, z); scene.add(cord);
    ['#d44', '#4a8', '#48d', '#eb4', '#c6c', '#eee'].slice(0, 5).forEach((c, k) => {
      const pv = new THREE.Group(); pv.position.set(-4 + k * 1.9 + rnd(-0.2, 0.2), y, z); const cm = new THREE.Mesh(new THREE.PlaneGeometry(rnd(0.5, 0.9), rnd(0.7, 1.2)), new THREE.MeshStandardMaterial({ map: makeCloth(c), side: THREE.DoubleSide, roughness: 1 })); cm.position.y = -0.5; cm.castShadow = true; pv.add(cm); scene.add(pv); WORLD.laundry.push({ g: pv, ph: rnd(0, 6), a: rnd(0.06, 0.14) });
    });
  });
  // string lights across alley
  const bulbs = []; [-30, -16, -2, 12, 26, 39].forEach(zz => {
    for (let k = 0; k <= 14; k++) { const t = k / 14, x = lerp(-AW + 0.2, AW - 0.2, t), y = 6.2 - Math.sin(t * PI) * 0.9; bulbs.push([x, y, zz + (k % 2 ? 0.08 : -0.08)]); }
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 11, 4), mat(0x111111)); cord.rotation.z = PI / 2; cord.position.set(0, 5.75, zz); scene.add(cord);
  });
  const bm = new THREE.MeshBasicMaterial({ color: lin(0xffd890) }), bi = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), bm, bulbs.length), m4 = new THREE.Matrix4(); bulbs.forEach((b, i) => { m4.makeTranslation(b[0], b[1], b[2]); bi.setMatrixAt(i, m4); }); scene.add(bi); nightMat(bm, 0xffd890, 0x40382a); WORLD.bulbs = bi;
  WORLD.stringBulbPositions = bulbs;

  /* ---- DEN under fire escape (dead-end corner) ---- */
  const cardM = texMat(CARDTEX, 0xffffff, 0.95, 0.4), den = { x: 4.4, z: -37.1 };
  tbox(scene, cardM, 5.2, 5.5, 0, 1.15, -38.2, -36.0, 1.2); tbox(scene, cardM, 3.3, 5.5, 0, 1.15, -38.3, -38.05, 1.2); tbox(scene, cardM, 3.3, 5.5, 0, 1.15, -36.15, -35.9, 1.2);
  addCol(5.2, 5.5, -38.2, -36, 1.15); addCol(3.3, 5.5, -38.4, -38.05, 1.15); addCol(3.3, 5.5, -36.15, -35.85, 1.15);
  const roof = tbox(scene, cardM, 3.3, 5.5, 1.1, 1.18, -38.3, -35.9, 1.2); roof.rotation.z = 0.06;
  const flap = tbox(scene, cardM, -0.5, 0.5, 0, 0.05, -0.5, 0.5, 1); flap.scale.set(0.55, 1, 1.6); flap.position.set(3.1, 1.05, -37.1); flap.rotation.z = -0.9;
  const blanket = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), new THREE.MeshStandardMaterial({ map: makeCloth('#a63a3a'), roughness: 1 })); blanket.rotation.x = -PI / 2; blanket.position.set(4.35, 0.07, -37.1); blanket.receiveShadow = true; scene.add(blanket);
  [[4.3, -37.4, 0.1], [4.6, -36.8, 0.09]].forEach(p => { ell(scene, mat(0xa83a3a, 1), p[0], 0.1, p[1], 0.35, 0.09, 0.28); });
  // teddy
  const ted = new THREE.Group(); ted.position.set(4.9, 0.1, -37.6); ted.rotation.y = 0.8; scene.add(ted); const tm = mat(0x8a6a4a, 1);
  ell(ted, tm, 0, 0.08, 0, 0.09, 0.1, 0.07); ell(ted, tm, 0, 0.2, 0, 0.065, 0.065, 0.06); ell(ted, tm, -0.05, 0.25, 0, 0.025, 0.025, 0.02); ell(ted, tm, 0.05, 0.25, 0, 0.025, 0.025, 0.02);
  // leaning pallets
  for (let i = 0; i < 3; i++) { const p = tbox(scene, texMat(WOODTEX, 0xffffff, 0.9, 0.6), -0.55, 0.55, 0, 0.1, -0.6, 0.6, 0.8); p.position.set(2.6 + i * 0.12, 0.75, -39.2 + i * 0.1); p.rotation.set(-1.1, 0, 0.1 * i); }
  WORLD.den = { x: den.x, z: den.z, r: 1.2 }; shelter(3.2, 5.6, -38.5, -35.8); WORLD.hides.push({ x0: 3.4, x1: 5.4, z0: -38.1, z1: -36.2, name: 'den' });
  const lamp = lampOnWall(scene, 5.4, 2.6, -37.1, -1, 0xff9a50); // dim warm lantern in den
  // lost dog flyer + graffiti at dead end
  decal(scene, makePoster([{ t: 'LOST', y: 56, size: 42 }, { t: 'PUPPY', y: 100, size: 38 }, { t: 'Please call us', y: 290, size: 20 }, { t: 'we miss him', y: 320, size: 18 }], '#f3ecd0', '#222', 256, 360, true), 1.4, 1.6, ZE + 0.05, 0.9, 1.25, 0);
  decal(scene, makeGraffiti('STAY', '#ff5aa0'), -2.2, 3.4, ZE + 0.04, 3.4, 1.7, 0); decal(scene, makeGraffiti('GOLDEN', '#5adfff', 512, 256, 0.05), -2.2, 1.7, ZE + 0.04, 3.0, 1.5, 0);
  decal(scene, makeGraffiti('HOPE', '#ffd24d', 512, 256, -0.1), -4.9, 2.4, -14, 2.6, 1.3, PI / 2); decal(scene, makeGraffiti('NIGHT OWLS', '#8aff6a', 512, 256, 0.06), 5.38, 2.2, -10.5, 2.6, 1.3, -PI / 2);
  decal(scene, makeGraffiti('WOOF', '#ff8a3a', 512, 256, -0.15), -5.4, 1.1, 22, 2.2, 1.1, PI / 2); decal(scene, makeGraffiti('PIZZA RAT', '#d56aff', 512, 256, 0.1), 5.38, 1.6, 18.5, 2.4, 1.2, -PI / 2);
  decal(scene, makePoster([{ t: 'ADOPT', y: 60, size: 46 }, { t: "DON'T SHOP", y: 110, size: 28 }, { t: 'Every pup deserves a home', y: 320, size: 18 }], '#ffe08a', '#7a2a2a', 256, 360, true), -5.4, 1.5, 3, 0.8, 1.1, PI / 2);

  /* ---- courtyard (fire barrel, camp) ---- */
  const cx = 12, cz = 18;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.9, 14), mat(0x3a2f28, 0.6, 0.5)); barrel.position.set(cx, 0.45, cz); barrel.castShadow = true; scene.add(barrel);
  [0.2, 0.7].forEach(y => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.015, 6, 16), mat(0x1a1a1a, 0.5, 0.6)); r.rotation.x = PI / 2; r.position.set(cx, y, cz); scene.add(r); });
  addCol(cx - 0.36, cx + 0.36, cz - 0.36, cz + 0.36, 0.9);
  const flames = []; for (let i = 0; i < 4; i++) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.2 - i * 0.03, 0.55 + i * 0.1, 8), new THREE.MeshBasicMaterial({ color: [0xff6a10, 0xff9a20, 0xffc840, 0xfff0a0][i], transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); fl.position.set(cx + rnd(-0.06, 0.06), 1.1, cz + rnd(-0.06, 0.06)); scene.add(fl); flames.push(fl); }
  const bhalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_Y, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); bhalo.scale.set(7, 7, 1); bhalo.position.set(cx, 1.4, cz); scene.add(bhalo);
  const sparks = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffb040, size: 0.07, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); const sp = new Float32Array(60 * 3), sv = []; for (let i = 0; i < 60; i++) { sp[i * 3] = cx; sp[i * 3 + 1] = 1 + rnd(0, 2); sp[i * 3 + 2] = cz; sv.push({ vx: rnd(-0.3, 0.3), vy: rnd(0.5, 1.6), vz: rnd(-0.3, 0.3), a: rnd(0, 2) }); } sparks.geometry.setAttribute('position', new THREE.BufferAttribute(sp, 3)); scene.add(sparks);
  WORLD.barrel = { x: cx, z: cz, flames, halo: bhalo, sparks, sv, r: 5 };
  // camp stuff: tent, crates, cart, tarp
  const tent = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.4, 4), new THREE.MeshStandardMaterial({ color: lin(0x3a5a8a), roughness: 0.9 })); tent.position.set(19.5, 0.7, 20.5); tent.rotation.y = PI / 4; tent.scale.set(1.1, 1, 1.5); tent.castShadow = true; scene.add(tent); addCol(18.3, 20.7, 19.2, 21.8, 1.2); shelter(18.2, 20.8, 19, 22);
  makeCrate(scene, 13.6, 18.8, 0.55, 0, 0.3); addCol(13.32, 13.88, 18.52, 19.08, 0.55, true); makeCrate(scene, 14.3, 19.4, 0.45, 0, 1.0); addCol(14.07, 14.53, 19.17, 19.63, 0.45, true);
  const cart = new THREE.Group(); cart.position.set(16.5, 0, 14); cart.rotation.y = 0.5; scene.add(cart);
  tbox(cart, mat(0x8a8d90, 0.4, 0.8), -0.4, 0.4, 0.3, 0.35, -0.7, 0.7, 1); [[-0.4, -0.7], [0.4, -0.7], [-0.4, 0.7], [0.4, 0.7]].forEach(p => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10), mat(0x111111)); w.rotation.z = PI / 2; w.position.set(p[0], 0.1, p[1]); cart.add(w); });
  [[-0.4, 0], [0.4, 0]].forEach(p => bxm(cart, mat(0x8a8d90, 0.4, 0.8), p[0], 0.65, p[1], 0.03, 0.7, 1.4)); bxm(cart, mat(0x8a8d90, 0.4, 0.8), 0, 0.65, -0.7, 0.8, 0.7, 0.03); bxm(cart, mat(0x3a5a3a, 0.9), 0.0, 0.5, 0, 0.7, 0.3, 1.2);
  addCol(15.9, 17.1, 13.2, 14.8, 0.9);
  const sc = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 2.2), new THREE.MeshStandardMaterial({ color: lin(0x2a5a3a), roughness: 0.9, side: THREE.DoubleSide })); sc.position.set(11.2, 2.4, 20.6); sc.rotation.set(0.1, 0.2, 0.15); scene.add(sc); shelter(10, 12.4, 19.5, 21.8);
  decal(scene, makePoster([{ t: 'BAND NIGHT', y: 70, size: 34 }, { t: 'Fri 9pm', y: 120, size: 24 }, { t: 'Rusty Paws', y: 180, size: 26 }], '#ffd2e8', '#33224a'), 17, 2.0, 11.95, 0.9, 1.2, 0);
  // moldy couch
  const couch = new THREE.Group(); couch.position.set(21, 0, 15.5); couch.rotation.y = -PI / 2 + 0.2; scene.add(couch); const cm = mat(0x6a3a3a, 1);
  bxm(couch, cm, 0, 0.3, 0, 1.8, 0.4, 0.8); bxm(couch, cm, 0, 0.65, -0.35, 1.8, 0.5, 0.15); bxm(couch, cm, -0.9, 0.5, 0, 0.15, 0.4, 0.8); bxm(couch, cm, 0.9, 0.5, 0, 0.15, 0.4, 0.8); addCol(20.2, 21.8, 14.3, 16.7, 0.55, true);
  WORLD.bagSpots.push([8, 14, 5], [8.6, 22.5, 5]);

  /* ---- rival yard (junk, car wreck, bone pile) ---- */
  const wreck = new THREE.Group(); wreck.position.set(19, 0, -9); wreck.rotation.y = 0.4; scene.add(wreck);
  bxm(wreck, mat(0x5a4a3a, 0.8, 0.4), 0, 0.45, 0, 3.8, 0.6, 1.7); bxm(wreck, mat(0x5a4a3a, 0.8, 0.4), -0.2, 0.95, 0, 2.0, 0.45, 1.5); bxm(wreck, mat(0x0a0d12, 0.2, 0.7), -0.2, 1.0, 0, 2.02, 0.3, 1.52);
  [[1.2, 0.85], [1.2, -0.85], [-1.2, 0.85], [-1.2, -0.85]].forEach(p => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), mat(0x151515)); w.rotation.x = PI / 2; w.position.set(p[0], 0.2, p[1]); wreck.add(w); });
  addCol(17, 21, -10.2, -7.8, 1.2, false); WORLD.hides.push({ x0: 17.2, x1: 20.6, z0: -10, z1: -8, name: 'wreck' });
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 8, 14), mat(0x131313, 0.9)); t.rotation.x = PI / 2; t.position.set(8 + (i % 3) * 0.7, 0.14 + Math.floor(i / 3) * 0.28, -16 + (i % 2) * 0.3); scene.add(t); }
  addCol(7.5, 10, -16.5, -15.2, 0.5, true);
  tbox(scene, mat(0x5a4636, 0.95), 11, 14, 0, 0.25, -17, -14.8, 1); addCol(11, 14, -17, -14.8, 0.25, true);
  const mattress = tbox(scene, mat(0x8a8a6a, 1), -0.9, 0.9, 0, 0.2, -0.45, 0.45, 1); mattress.position.set(22, 0, -14); mattress.rotation.y = 0.3; addCol(21, 23, -14.9, -13.1, 0.2, true);
  for (let i = 0; i < 4; i++) makeCrate(scene, 9 + i * 0.1, -7 - i * 0.05, 0.5, i * 0.5, i * 0.7);
  addCol(8.7, 9.5, -7.6, -6.4, 2.0, false);
  WORLD.bonePile = { x: 15, z: -12 };
  for (let i = 0; i < 9; i++) { const b = makeFoodMesh({ shape: 'bone' }); b.position.set(15 + rnd(-0.5, 0.5), 0.02, -12 + rnd(-0.5, 0.5)); b.rotation.y = rnd(0, 6); scene.add(b); }
  WORLD.bagSpots.push([8.2, -9, 5], [20, -16, 5]);
  tbox(scene, mat(0x7a7a7a, 0.4, 0.6), 6.0, 6.6, 0, 1.6, -18.5, -17.8, 1); // fence post
  decal(scene, makePoster([{ t: 'BEWARE', y: 80, size: 46 }, { t: 'OF DOG', y: 140, size: 46 }], '#ffd23a', '#111'), 14.5, 2.2, -17.97, 1.4, 1.6, 0);

  /* ---- plaza props ---- */
  const tableDefs = [[-16, 46.5], [-11, 48.8], [-7.5, 46.0], [8.5, 47.5], [12.5, 45.8], [16.6, 48.6]];
  tableDefs.forEach((p, i) => {
    const tb = new THREE.Group(); tb.position.set(p[0], 0, p[1]); scene.add(tb);
    limb(tb, mat(0x2a2a2e, 0.5, 0.6), 0.04, 0.04, 0.72, 0, 0.36, 0); limb(tb, mat(0x2a2a2e, 0.5, 0.6), 0.25, 0.25, 0.03, 0, 0.0, 0).position.y = 0.01;
    const top = limb(tb, mat(0xcfc7b4, 0.6), 0.5, 0.5, 0.04, 0, 0.74, 0);
    const checker = limb(tb, mat(i % 2 ? 0xb83a3a : 0x3a6ab8, 0.9), 0.505, 0.505, 0.01, 0, 0.765, 0);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), basic(0xfff0c0)); candle.position.y = 0.83; tb.add(candle); WORLD.nightMats.push({ m: candle.material, on: lin(0xfff0c0), off: lin(0x555044) });
    [0, 2.1, 4.2].forEach((a, k) => { if (k === 2 && i % 2) return; const cx2 = Math.cos(a + i) * 0.8, cz2 = Math.sin(a + i) * 0.8; const ch = new THREE.Group(); ch.position.set(cx2, 0, cz2); ch.rotation.y = -(a + i) - PI / 2; tb.add(ch); bxm(ch, mat(0x3a2a22, 0.7), 0, 0.45, 0, 0.42, 0.04, 0.42); bxm(ch, mat(0x3a2a22, 0.7), 0, 0.7, -0.2, 0.42, 0.45, 0.04); [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(l => bxm(ch, mat(0x3a2a22, 0.7), l[0], 0.22, l[1], 0.04, 0.44, 0.04)); });
    const plate = limb(tb, mat(0xf4f4f4, 0.3), 0.1, 0.1, 0.012, 0.18, 0.775, 0.1); const food = makeFoodMesh({ shape: pick(['crust', 'noodle', 'burger', 'fries']) }); food.scale.setScalar(0.8); food.position.set(0.18, 0.78, 0.1); tb.add(food);
    addCol(p[0] - 0.4, p[0] + 0.4, p[1] - 0.4, p[1] + 0.4, 0.78, false);
    WORLD.tables.push({ x: p[0], z: p[1], i });
    if (i % 3 === 0) { const um = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.45, 12), new THREE.MeshStandardMaterial({ color: lin([0xd04a2a, 0x2a8a6a, 0xe0b030][i / 3 % 3]), roughness: 0.9 })); um.position.set(p[0], 2.3, p[1]); um.castShadow = true; scene.add(um); limb(scene, mat(0x333333), 0.025, 0.025, 2.1, p[0], 1.2, p[1]); shelter(p[0] - 1.5, p[0] + 1.5, p[1] - 1.5, p[1] + 1.5); }
  });
  // planters, benches, bins, bus stop, bike rack, street lamps
  [[-22, 44], [-3, 44.2], [3, 44.2], [22, 44]].forEach(p => { tbox(scene, mat(0x5a4a3a, 0.9), p[0] - 0.5, p[0] + 0.5, 0, 0.6, p[1] - 0.5, p[1] + 0.5, 1); ell(scene, mat(0x2a5a2a, 1), p[0], 0.9, p[1], 0.55, 0.45, 0.55); addCol(p[0] - 0.5, p[0] + 0.5, p[1] - 0.5, p[1] + 0.5, 0.6, true); });
  const benchA = ASSETS.bench ? inst('bench', { w: 1.8, grime: 0.8, rotY: 0 }) : null;
  const binA = ASSETS.bin ? inst('bin', { h: 0.95, grime: 1, tint: 0x8d928c }) : null;
  if (benchA) { benchA.position.set(0, 0, 51.6); scene.add(benchA); } else {
  const bench = new THREE.Group(); bench.position.set(0, 0, 51.6); scene.add(bench); bxm(bench, mat(0x6a4a2a, 0.9), 0, 0.45, 0, 1.8, 0.07, 0.5); bxm(bench, mat(0x6a4a2a, 0.9), 0, 0.8, -0.22, 1.8, 0.4, 0.05); [-0.8, 0.8].forEach(x => bxm(bench, mat(0x222222, 0.5, 0.7), x, 0.22, 0, 0.06, 0.44, 0.45)); addCol(-0.95, 0.95, 51.3, 51.9, 0.5, true); }
  if (binA) { binA.position.set(-5.5, 0, 52.5); scene.add(binA); addCol(-5.8, -5.2, 52.2, 52.8, 1.05, false); } else {
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.9, 12), mat(0x2a4a3a, 0.6, 0.5)); bin.position.set(-5.5, 0.6, 52.5); bin.castShadow = true; scene.add(bin); addCol(-5.8, -5.2, 52.2, 52.8, 1.05, false); }
  WORLD.plazaBin = { x: -5.5, z: 52.5 };
  /* ---- Old Sam's corner: bowls and toys (CC0, tools/gen_props.py) ---- */
  const prop = (n, o, x, z, ry) => { const m = inst(n, Object.assign({ plain: true }, o)); if (m) { m.position.set(x, 0, z); m.rotation.y = ry || 0; scene.add(m); } return m; };
  if (ASSETS.wbowl) { prop('wbowl', { w: 0.28 }, 11.0, 19.7); WORLD.taps.push({ x: 11.0, z: 19.7 }); }
  prop('bowl', { w: 0.28 }, 11.1, 20.35, 0.4); spawnFood('ball', 11.6, 18.3); spawnFood('stick', 15.4, 19.7); spawnFood('ball', -3.0, -13.2); spawnFood('stick', -6.0, -15.8);
  [[-14, 53.3], [9.5, 53.3], [-26, 53.3]].forEach(p => { const h = inst('hydrant', { h: 0.85, grime: 0.8 }); if (h) { h.position.set(p[0], 0, p[1]); scene.add(h); addCol(p[0] - 0.25, p[0] + 0.25, p[1] - 0.25, p[1] + 0.25, 0.8, false); } });
  [[14, 53.2, 0], [-18, 53.2, 0.2]].forEach(p => { const b = inst('npbox', { h: 1.05, grime: 0.9, rotY: p[2] }); if (b) { b.position.set(p[0], 0, p[1]); scene.add(b); addCol(p[0] - 0.35, p[0] + 0.35, p[1] - 0.28, p[1] + 0.28, 1.05, false); } });
  // street lamps
  const lampPositions = [[-12, 53], [12, 53], [-30, 53], [30, 53], [-20, 64.5], [20, 64.5]];
  lampPositions.forEach((p, i) => {
    const g = new THREE.Group(); g.position.set(p[0], p[1] > 60 ? 0.17 : 0.15, p[1]); scene.add(g);
    limb(g, mat(0x1c1f23, 0.5, 0.7), 0.07, 0.1, 5.2, 0, 2.6, 0); const arm = bxm(g, mat(0x1c1f23, 0.5, 0.7), 0, 5.2, p[1] > 60 ? -0.5 : 0.5, 0.08, 0.08, 1.1); const bm_ = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), basic(0xffe6b0)); bm_.position.set(0, 5.1, p[1] > 60 ? -1.0 : 1.0); g.add(bm_); nightMat(bm_.material, 0xffe6b0, 0x666050);
    const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_Y, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); hs.scale.set(4, 4, 1); hs.position.copy(bm_.position); g.add(hs); WORLD.lamps.push({ bulb: bm_, halo: hs, base: 0.8, street: true });
    addCol(p[0] - 0.12, p[0] + 0.12, p[1] - 0.12, p[1] + 0.12, 5);
    if (i < 2) WORLD.lights['plaza' + i] = { x: p[0], y: 4.9, z: p[1] + (p[1] > 60 ? -1.0 : 1.0) };
  });
  // traffic light pole
  const tlp = new THREE.Group(); tlp.position.set(3.2, 0.15, 53.7); scene.add(tlp); limb(tlp, mat(0x222222, 0.5, 0.6), 0.06, 0.06, 4, 0, 2, 0); bxm(tlp, mat(0x111111), 0, 4.0, 0, 0.35, 0.95, 0.3);
  WORLD.tlight = [0xff2020, 0xffb020, 0x20ff60].map((c, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: lin(c) })); l.position.set(0, 4.25 - i * 0.28, 0.16); tlp.add(l); return l; });
  // bus stop shelter
  const bs = new THREE.Group(); bs.position.set(26, 0.15, 51.5); scene.add(bs); bxm(bs, mat(0x333, 0.5, 0.6), 0, 2.3, 0, 3.2, 0.1, 1.3); [-1.5, 1.5].forEach(x => bxm(bs, mat(0x333, 0.5, 0.6), x, 1.15, -0.55, 0.06, 2.3, 0.06)); bxm(bs, new THREE.MeshStandardMaterial({ color: lin(0x88aabb), transparent: true, opacity: 0.25, roughness: 0.1 }), 0, 1.15, -0.62, 3.0, 2.2, 0.03, null, false); bxm(bs, mat(0x555555, 0.7), 0, 0.5, -0.4, 2.0, 0.06, 0.4); shelter(24.4, 27.6, 50.8, 52.4);
  addCol(24.4, 27.6, 50.9, 51.3, 2.4, false);
  // hot dog cart far sidewalk
  let hd = null;
  const hdA = ASSETS.hotdog ? inst('hotdog', { h: 2.15, grime: 0.6, rotY: PI }) : null;
  if (hdA) { hdA.position.set(-9, 0.15, 66.4); scene.add(hdA); } else {
  hd = new THREE.Group(); hd.position.set(-9, 0.15, 67.2); scene.add(hd);
  bxm(hd, mat(0xd8d2c4, 0.5, 0.2), 0, 0.85, 0, 1.8, 0.9, 1.0); bxm(hd, mat(0xb0b8c0, 0.3, 0.8), 0, 1.35, 0, 1.7, 0.1, 0.95); [-0.7, 0.7].forEach(x => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 12), mat(0x111111)); w.rotation.z = PI / 2; w.position.set(x, 0.28, 0.5); hd.add(w); });
  const um2 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.4, 12), new THREE.MeshStandardMaterial({ color: lin(0xe03a2a), roughness: 0.9 })); um2.position.set(0, 2.5, 0); um2.castShadow = true; hd.add(um2); limb(hd, mat(0x888888), 0.02, 0.02, 1.8, 0.0, 1.65, 0.0); }
  addCol(-9.95, -8.05, 66.6, 67.8, 1.4); shelter(-10.5, -7.5, 66, 68.5); WORLD.cart = { x: -9, z: 66.2 };
  const hdSign = hd && plane(hd, new THREE.MeshBasicMaterial({ map: makeNeon('HOT DOGS', '#ffcc33', 384, 128, 'bold 64px "Fredoka",sans-serif'), toneMapped: false }), 0, 1.95, 0.53, 1.4, 0.45, 0);
  // bakery crates & bike rack
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.025, 6, 14, PI), mat(0x888888, 0.4, 0.8)); r.position.set(-26 + i * 0.5, 0.15, 44.5); scene.add(r); }
  // trees on far sidewalk
  [[-28, 68], [-14, 68.6], [6, 68.6], [24, 68]].forEach(p => { limb(scene, mat(0x3a2a1c, 1), 0.12, 0.17, 2.4, p[0], 1.35, p[1]); ell(scene, mat(0x1e4020, 1), p[0], 3.6, p[1], 1.5, 1.3, 1.5); ell(scene, mat(0x265028, 1), p[0] + 0.5, 3.0, p[1] + 0.2, 1.0, 0.9, 1.0); addCol(p[0] - 0.2, p[0] + 0.2, p[1] - 0.2, p[1] + 0.2, 3); });

  /* ---- skyline ring ---- */
  WORLD.cityMat = new THREE.MeshStandardMaterial({ color: lin(0x090b12), roughness: 1, emissive: lin(0xffffff), emissiveMap: makeCityWin() });
  WORLD.cityMat.emissiveMap.repeat.set(2, 3); WORLD.cityMat.emissiveIntensity = 1;
  for (let i = 0; i < 56; i++) {
    const a = i / 56 * TAU, r = 105 + sr(0, 55), h = sr(30, 105), w = sr(14, 30);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), WORLD.cityMat); b.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r + 20); scene.add(b);
  }
  // roof props on near buildings
  [[-16, -30, 13], [-16, 10, 14], [16, -10, 16], [16, 30, 11]].forEach(p => { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 12), mat(0x4a3a2a, 0.9)); t.position.set(p[0], p[2] + 1.6, p[1]); t.castShadow = true; scene.add(t); const t2 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.8, 12), mat(0x3a2a1c, 0.9)); t2.position.set(p[0], p[2] + 3.1, p[1]); scene.add(t2); });
  // cat-silhouette rooftop moon corner skip

  /* ---- sky ---- */
  const skyU = { top: { value: new THREE.Color(0x050816) }, hor: { value: new THREE.Color(0x0e1530) } };
  const skyM = new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying float vH; void main(){ vH=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ', fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying float vH; void main(){ float t=pow(clamp(vH,0.0,1.0),0.5); gl_FragColor=vec4(mix(hor,top,t),1.0);} ' });
  const skyGroup = new THREE.Group(); scene.add(skyGroup);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), skyM); dome.renderOrder = -10; skyGroup.add(dome);
  const starGeo = new THREE.BufferGeometry(), sp2 = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const u = Math.random(), v = Math.random() * 0.9 + 0.05, th = u * TAU, ph = Math.acos(v), r = 300; sp2[i * 3] = r * Math.sin(ph) * Math.cos(th); sp2[i * 3 + 1] = r * Math.cos(ph); sp2[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th); } starGeo.setAttribute('position', new THREE.BufferAttribute(sp2, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 1, depthWrite: false, fog: false })); skyGroup.add(stars);
  const mcv = cnv(256, 256), mg = mcv.getContext('2d'); const mgr = mg.createRadialGradient(128, 128, 20, 128, 128, 128); mgr.addColorStop(0, 'rgba(255,250,235,1)'); mgr.addColorStop(0.18, 'rgba(255,250,235,1)'); mgr.addColorStop(0.22, 'rgba(210,225,255,0.35)'); mgr.addColorStop(1, 'rgba(180,200,255,0)'); mg.fillStyle = mgr; mg.fillRect(0, 0, 256, 256);
  mg.fillStyle = 'rgba(170,175,190,0.5)'; [[110, 110, 14], [140, 130, 10], [118, 145, 8], [150, 100, 6]].forEach(c => { mg.beginPath(); mg.arc(c[0], c[1], c[2], 0, TAU); mg.fill(); });
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTex(mcv, false), depthWrite: false, fog: false, transparent: true })); moon.scale.set(60, 60, 1); skyGroup.add(moon);
  const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlow('255,230,170'), depthWrite: false, fog: false, transparent: true, blending: THREE.AdditiveBlending })); sunS.scale.set(110, 110, 1); skyGroup.add(sunS);
  WORLD.sky = { group: skyGroup, u: skyU, stars, moon, sun: sunS };

  /* ---- lights ---- */
  const hemi = new THREE.HemisphereLight(0x4a5a8a, 0x2a2018, 0.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc2 = sun.shadow.camera; sc2.left = -26; sc2.right = 26; sc2.top = 26; sc2.bottom = -26; sc2.near = 1; sc2.far = 120; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun); scene.add(sun.target);
  WORLD.lights.hemi = hemi; WORLD.lights.sun = sun;
  WORLD.lights.doors = L.map((b, i) => { const l = new THREE.PointLight(0xffb868, 1.3, 15, 2); l.position.set(-AW + 1.0, 3.2, b.door + 1.0); scene.add(l); return l; });
  WORLD.lights.barrel = new THREE.PointLight(0xff8a30, 2.2, 17, 2); WORLD.lights.barrel.position.set(cx, 1.5, cz); scene.add(WORLD.lights.barrel);
  WORLD.lights.plazaL = [0, 1].map(i => { const p = WORLD.lights['plaza' + i], l = new THREE.PointLight(0xffe0a8, 1.5, 24, 2); l.position.set(p.x, p.y, p.z); scene.add(l); return l; });
  WORLD.lights.glow = new THREE.PointLight(0xffd8a8, 0.5, 6, 2); scene.add(WORLD.lights.glow);
  WORLD.lights.flash = new THREE.SpotLight(0xfff2c0, 0, 20, 0.45, 0.5, 1.2); scene.add(WORLD.lights.flash); scene.add(WORLD.lights.flash.target);
  WORLD.lights.neon = new THREE.PointLight(0xff4a8a, 0.0, 12, 2); scene.add(WORLD.lights.neon);
  // string-light ambient (a few warm lights)
  WORLD.lights.den = new THREE.PointLight(0xff9040, 0.7, 5, 2); WORLD.lights.den.position.set(4.3, 1.8, -37.1); scene.add(WORLD.lights.den);
  // steam sprites pool
  WORLD.steam = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SMOKE, transparent: true, opacity: 0, depthWrite: false, color: 0xcfd6e0 })); s.visible = false; scene.add(s); WORLD.steam.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0 }); }
  // rain
  const N = 3200, rp = new Float32Array(N * 6); for (let i = 0; i < N; i++) { const x = rnd(-22, 22), y = rnd(0, 22), z = rnd(-22, 22); rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x; rp[i * 6 + 4] = y + 0.45; rp[i * 6 + 5] = z; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaac4ee, transparent: true, opacity: 0.0, depthWrite: false })); rain.frustumCulled = false; scene.add(rain); WORLD.rain = { obj: rain, N };
  // drip meshes
  WORLD.drips.forEach(d => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshBasicMaterial({ color: 0x9ad0ff, transparent: true, opacity: 0.9 })); scene.add(m); d.mesh = m; });
  // dust motes / moths
  const mm = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffeeb0, size: 0.06, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); const mp = new Float32Array(30 * 3); WORLD.moths = []; for (let i = 0; i < 30; i++) { const l = WORLD.lamps[i % WORLD.lamps.length]; const pos = new THREE.Vector3(); l.bulb.getWorldPosition(pos); WORLD.moths.push({ cx: pos.x, cy: pos.y, cz: pos.z, a: rnd(0, 6), r: rnd(0.2, 0.8), s: rnd(1, 3) }); } mm.geometry.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mm.frustumCulled = false; scene.add(mm); WORLD.mothPts = mm;
  return WORLD;
}
function makeShopSign(scene, text, color, x, y, z, w) {
  const m = new THREE.MeshBasicMaterial({ map: makeNeon(text, color, 640, 160), toneMapped: false });
  const p = plane(scene, m, x, y, z, w, w * 0.25, z > 60 ? PI : 0); WORLD.signs.push(p);
  const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_W, color: lin(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 })); hs.scale.set(w * 1.6, w * 0.7, 1); hs.position.set(x, y, z + (z > 60 ? -0.4 : 0.4)); scene.add(hs);
  WORLD.flick.push({ m, hs, base: 0.4, seed: rnd(0, 100), kind: 'sign' });
}

/* ------------ environment (time of day) ------------ */
const KEYS = [
  { h: 0, top: 0x050816, hor: 0x101a38, hemiS: 0x31427a, hemiG: 0x1d1620, hi: 0.95, sun: 0x8fa8ff, si: 0.55, star: 1, fog: 0x0e1630, fd: 0.020, ex: 1.05, city: 1 },
  { h: 5, top: 0x070a1e, hor: 0x1a2650, hemiS: 0x31427a, hemiG: 0x1d1620, hi: 0.95, sun: 0x8fa8ff, si: 0.5, star: 1, fog: 0x141c3c, fd: 0.020, ex: 1.05, city: 1 },
  { h: 6, top: 0x34436e, hor: 0xf09a6a, hemiS: 0x7a7aa0, hemiG: 0x3a2e28, hi: 1.0, sun: 0xffb070, si: 0.7, star: 0.35, fog: 0x8a7a80, fd: 0.016, ex: 1.0, city: 0.7 },
  { h: 7.5, top: 0x5d8fd8, hor: 0xcfe0f0, hemiS: 0xb0c8f0, hemiG: 0x5a5048, hi: 1.25, sun: 0xfff0d0, si: 1.7, star: 0, fog: 0xaec0d0, fd: 0.011, ex: 1.0, city: 0.05 },
  { h: 12, top: 0x4a86e0, hor: 0xbad8f4, hemiS: 0xbcd4f4, hemiG: 0x605850, hi: 1.35, sun: 0xfffaf0, si: 2.1, star: 0, fog: 0xb8d0e8, fd: 0.009, ex: 0.95, city: 0 },
  { h: 17, top: 0x5d86c8, hor: 0xf0d8b0, hemiS: 0xb8c4e0, hemiG: 0x5a4c44, hi: 1.2, sun: 0xffe0a8, si: 1.7, star: 0, fog: 0xd0c0a8, fd: 0.011, ex: 1.0, city: 0.1 },
  { h: 18.5, top: 0x2d3a70, hor: 0xff7a48, hemiS: 0x8a7a9a, hemiG: 0x3a2a28, hi: 1.0, sun: 0xff8a50, si: 0.9, star: 0.15, fog: 0x8a5a58, fd: 0.015, ex: 1.0, city: 0.6 },
  { h: 19.7, top: 0x101840, hor: 0x6a3a5a, hemiS: 0x4a527f, hemiG: 0x24202a, hi: 0.95, sun: 0x8fa0ff, si: 0.5, star: 0.8, fog: 0x2a2442, fd: 0.018, ex: 1.05, city: 1 },
  { h: 21, top: 0x050816, hor: 0x101a38, hemiS: 0x31427a, hemiG: 0x1d1620, hi: 0.95, sun: 0x8fa8ff, si: 0.55, star: 1, fog: 0x0e1630, fd: 0.020, ex: 1.05, city: 1 },
  { h: 24, top: 0x050816, hor: 0x101a38, hemiS: 0x31427a, hemiG: 0x1d1620, hi: 0.95, sun: 0x8fa8ff, si: 0.55, star: 1, fog: 0x0e1630, fd: 0.020, ex: 1.05, city: 1 }
];
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
function lerpHex(a, b, t) { _c1.set(a); _c2.set(b); return _c1.lerp(_c2, t).clone(); }
function envAt(h) {
  let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
  const A = KEYS[i], B = KEYS[i + 1], t = clamp((h - A.h) / (B.h - A.h), 0, 1), s = t * t * (3 - 2 * t);
  const o = {}; ['top', 'hor', 'hemiS', 'hemiG', 'sun', 'fog'].forEach(k => o[k] = lerpHex(A[k], B[k], s));
  ['hi', 'si', 'star', 'fd', 'ex', 'city'].forEach(k => o[k] = lerp(A[k], B[k], s));
  return o;
}
function sunDirAt(h) { const a = (h - 6) / 24 * TAU; return new THREE.Vector3(Math.cos(a), Math.sin(a), -0.38).normalize(); }
