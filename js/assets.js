'use strict';
/* ====================================================================
   External 3D assets (glTF). Models are CC BY 4.0 from Polyfork — see CREDITS.md.
   Everything here degrades gracefully: if a model fails to load the game
   falls back to the hand-built procedural version.
   ==================================================================== */
const ASSETS = {};
const ASSET_FILES = {
  dog: 'dog-collie-pup', dog_gus: 'dog-gus', dog_pepper: 'dog-pepper', dog_biscuit: 'dog-biscuit', dog_brutus: 'dog-brutus', cat: 'cat-option-b-base', pigeon: 'pigeon-base', rat: 'rat-base',
  skip: 'construction-dumpster-2de7ae', crate1: 'wooden-crate-b9c96a', crate2: 'timber-crate-ba0739',
  hydrant: 'fire-hydrant-b68b17', hotdog: 'hot-dog-cart-115192', taxi: 'city-taxi-eefa91',
  van1: 'delivery-van-84f155', van2: 'boxy-delivery-van-a3ceae', wheelie: 'roll-out-wheelie-bin-3b540e',
  bin: 'street-bin-770173', bone: 'prop-bone', bowl: 'prop-bowl', wbowl: 'prop-water-bowl', ball: 'prop-ball', stick: 'prop-stick', npbox: 'newspaper-box-3f2c0e', bench: 'park-bench-3059dc'
};
const _MATC = {};

function loadAssets(onProgress) {
  if (!THREE.GLTFLoader) return Promise.resolve();
  const ld = new THREE.GLTFLoader(), keys = Object.keys(ASSET_FILES); let n = 0;
  return Promise.all(keys.map(k => new Promise(res => {
    const done = () => { n++; if (onProgress) onProgress(n, keys.length); res(); };
    try {
      ld.load('models/' + ASSET_FILES[k] + '.glb', g => {
        g.scene.updateMatrixWorld(true);
        g.bb = new THREE.Box3().setFromObject(g.scene); g.size = g.bb.getSize(new THREE.Vector3()); g.skinned = false;
        g.scene.traverse(o => { if (o.isSkinnedMesh) g.skinned = true; });
        ASSETS[k] = g; done();
      }, undefined, () => { console.warn('asset failed', k); done(); });
    } catch (e) { done(); }
  })));
}

/* Weathered material: keeps the model's own colours but desaturates, adds grime at the base and streaky noise,
   so low-poly clean props sit in a dirty alley. Optional multiply tint. */
function weatherMat(src, bb, tint, strength, bw) {
  const m = src.clone(); m.roughness = 0.88; m.metalness = Math.min(m.metalness || 0, 0.12); m.side = THREE.FrontSide;
  if (tint !== undefined && tint !== null) m.color.multiply(new THREE.Color(tint).convertSRGBToLinear());
  const mn = bb.min.y, h = Math.max(0.01, bb.max.y - bb.min.y), S = strength === undefined ? 1 : strength;
  m.onBeforeCompile = sh => {
    sh.uniforms.gMin = { value: mn }; sh.uniforms.gH = { value: h }; sh.uniforms.gS = { value: S }; sh.uniforms.gBW = { value: bw ? 1 : 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP; uniform float gMin; uniform float gH; uniform float gS; uniform float gBW;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float hr = clamp((vGP.y - gMin) / gH, 0.0, 1.0);
      float nz = 0.5 + 0.5 * sin(vGP.x * 21.0 + sin(vGP.z * 17.0 + vGP.y * 9.0)) * sin(vGP.y * 29.0 + vGP.x * 6.0);
      float gr = gS * (0.5 * smoothstep(0.55, 0.0, hr) + 0.26 * nz);
      float lm = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      if (gBW > 0.5) { float mx = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b), mi = min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b); if ((mx - mi) / (mx + 0.0001) > 0.22 && lm > 0.08) diffuseColor.rgb = vec3(0.86, 0.85, 0.82); }
      lm = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = mix(vec3(lm), diffuseColor.rgb, 0.8) * (1.0 - gr) * vec3(1.0, 0.975, 0.93);`);
  };
  m.customProgramCacheKey = () => 'grime1';
  return m;
}

/* inst(name, opts): returns a Group with the model scaled to fit, centred on x/z, base at y=0.
   opts: h / l / w (uniform scale from that axis), dims:[w,h,l] (non-uniform), tint (hex), grime (0..1), rotY, plain (skip weathering) */
function inst(name, o) {
  o = o || {}; const a = ASSETS[name]; if (!a) return null;
  const src = a.skinned ? THREE.SkeletonUtils.clone(a.scene) : a.scene.clone(true), S = a.size;
  let sx, sy, sz;
  if (o.dims) { sx = o.dims[0] / S.x; sy = o.dims[1] / S.y; sz = o.dims[2] / S.z; }
  else { const k = o.h ? o.h / S.y : o.l ? o.l / S.z : o.w ? o.w / S.x : (o.s || 1); sx = sy = sz = k; }
  const key = name + '|' + (o.tint === undefined ? '' : o.tint) + '|' + (o.grime === undefined ? 1 : o.grime) + '|' + (o.bw ? 1 : 0);
  const wm = o.plain ? null : (_MATC[key] || (_MATC[key] = new Map()));
  src.traverse(ch => {
    if (!ch.isMesh) return; ch.castShadow = true; ch.receiveShadow = true; ch.frustumCulled = !a.skinned;
    if (o.plain) return;
    const ms = Array.isArray(ch.material) ? ch.material : [ch.material];
    const out = ms.map(mm => { let w = wm.get(mm); if (!w) { w = weatherMat(mm, a.bb, o.tint, o.grime, o.bw); wm.set(mm, w); } return w; });
    ch.material = Array.isArray(ch.material) ? out : out[0];
  });
  const wrap = new THREE.Group(), pivot = new THREE.Group(); pivot.add(src); pivot.scale.set(sx, sy, sz);
  pivot.position.set(-(a.bb.min.x + a.bb.max.x) / 2 * sx, -a.bb.min.y * sy, -(a.bb.min.z + a.bb.max.z) / 2 * sz);
  if (o.rotY) wrap.rotation.y = o.rotY; wrap.add(pivot);
  wrap.userData.dims = new THREE.Vector3(S.x * sx, S.y * sy, S.z * sz); wrap.userData.src = src;
  return wrap;
}

/* ---------------- animals ---------------- */
function _anim(a, g, root) {
  const mx = new THREE.AnimationMixer(root), acts = {};
  g.animations.forEach(c => { acts[c.name] = mx.clipAction(c); acts[c.name].play(); acts[c.name].setEffectiveWeight(c.name === 'Idle' ? 1 : 0); });
  return { mx, acts };
}
function _blend(A, w) { for (const k in A.acts) { const t = w[k] || 0; const cur = A.acts[k].getEffectiveWeight(); A.acts[k].setEffectiveWeight(cur + (t - cur) * 0.2); } }

function makeRatGLB() {
  const w = inst('rat', { l: 0.3, grime: 0.6, tint: 0x9a9088 }); const a = ASSETS.rat, A = _anim(a, a, w.userData.src);
  A.mx.update(Math.random() * 3);
  return { root: w, tail: new THREE.Object3D(), legs: [new THREE.Object3D(), new THREE.Object3D()], anim(dt, spd) { A.mx.timeScale = 1; _blend(A, { Idle: spd < 0.3 ? 1 : 0, Walk: spd >= 0.3 && spd < 2.5 ? 1 : 0, Run: spd >= 2.5 ? 1 : 0 }); A.mx.update(dt * (0.5 + Math.min(spd, 3) * 0.4)); } };
}
function makePigeonGLB() {
  const w = inst('pigeon', { l: 0.3, grime: 0.5 }); const a = ASSETS.pigeon, A = _anim(a, a, w.userData.src); A.mx.update(Math.random() * 3);
  const o = { root: w, wings: [new THREE.Object3D(), new THREE.Object3D()], flying: false, anim(dt, spd) { _blend(A, { Idle: spd < 0.2 && !o.flying ? 1 : 0, Walk: spd >= 0.2 && !o.flying ? 1 : 0, Run: o.flying ? 1 : 0 }); A.mx.update(dt * (o.flying ? 1.8 : 1)); } };
  return o;
}
function makeCatGLB() {
  const w = inst('cat', { l: 0.55, grime: 0.4 }); const a = ASSETS.cat, A = _anim(a, a, w.userData.src);
  return { root: w, head: new THREE.Object3D(), tail: new THREE.Object3D(), anim(dt, spd) { _blend(A, { Idle: spd < 0.2 ? 1 : 0, Walk: spd >= 0.2 && spd < 2 ? 1 : 0, Run: spd >= 2 ? 1 : 0 }); A.mx.update(dt); } };
}

/* ---------------- dog (skinned, posed on top of Idle/Walk/Run clips) ---------------- */
const DOG_BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Jaw', 'LeftEar', 'RightEar', 'LeftFrontUpLeg', 'LeftFrontElbow', 'LeftFrontLeg', 'RightFrontUpLeg', 'RightFrontElbow', 'RightFrontLeg', 'Tail', 'TailTip', 'LeftHindUpLeg', 'LeftHindLeg', 'LeftHindHock', 'RightHindUpLeg', 'RightHindLeg', 'RightHindHock'];
function makeDogGLB(o) {
  const nm = o.variant && ASSETS['dog_' + o.variant] ? 'dog_' + o.variant : 'dog';
  const a = ASSETS[nm], sc = new THREE.Group(), root = new THREE.Group();
  const tint = o.tint !== undefined ? o.tint : (o.bwTint !== undefined ? o.bwTint : 0xffffff);
  const w = inst(nm, { s: 1, tint, grime: 0.35 }); sc.add(w); sc.scale.setScalar((o.size || 1) * 0.74); root.add(sc);
  const src = w.userData.src, B = {}; DOG_BONES.forEach(n => { B[n] = src.getObjectByName(n); });
  const A = _anim(a, a, src);
  const anchor = new THREE.Group(); anchor.position.set(0, -0.07, 0.13); anchor.scale.setScalar(0.9); if (B.Head) B.Head.add(anchor);
  const st = { sit: 0, lie: 0, crouch: 0, beg: 0, sleep: 0, sniff: 0, eat: 0, bark: 0, scared: 0, mouth: 0, t: Math.random() * 10, phase: 0 };
  const rest = {}; DOG_BONES.forEach(n => { const b = B[n]; if (b) rest[n] = { p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }; });
  return { glb: true, root, sc, head: anchor, B, A, st, opts: o, rest };
}
const _k = (v, t, r, dt) => v + (t - v) * Math.min(1, dt * r);
function updateDogGLB(d, dt, s) {
  const st = d.st, B = d.B, A = d.A; s = s || {}; st.t += dt; const pose = s.pose || 'stand';
  st.sit = _k(st.sit, pose === 'sit' ? 1 : 0, 5, dt); st.lie = _k(st.lie, (pose === 'lie' || pose === 'sleep') ? 1 : 0, 4, dt);
  st.crouch = _k(st.crouch, pose === 'crouch' ? 1 : 0, 8, dt); st.beg = _k(st.beg, pose === 'beg' ? 1 : 0, 6, dt); st.sleep = _k(st.sleep, pose === 'sleep' ? 1 : 0, 3, dt);
  st.sniff = _k(st.sniff, s.sniff ? 1 : 0, 9, dt); st.eat = _k(st.eat, s.eat ? 1 : 0, 10, dt); st.bark = _k(st.bark, s.bark ? 1 : 0, 18, dt); st.scared = _k(st.scared, s.scared ? 1 : 0, 6, dt);
  const sp = s.speed || 0, still = Math.max(st.sit, st.lie, st.beg), mv = clamp(sp / 1.4, 0, 1) * (1 - still);
  const run = clamp((sp - 2.8) / 2.2, 0, 1);
  _blend(A, { Idle: 1 - mv, Walk: mv * (1 - run), Run: mv * run });
  const wk = A.acts.Walk, rn = A.acts.Run;
  if (wk) wk.timeScale = clamp(sp / 1.5, 0.4, 1.7); if (rn) rn.timeScale = clamp(sp / 5.4, 0.6, 1.4);
  for (const n in d.rest) { const b = B[n], r0 = d.rest[n]; b.position.copy(r0.p); b.quaternion.copy(r0.q); b.scale.copy(r0.s); }
  A.mx.update(dt);
  const m = st.mouth = _k(st.mouth, Math.max(s.mouth || 0, st.bark * 0.9, s.eat ? 0.4 + Math.sin(st.t * 18) * 0.25 : 0, s.run ? 0.35 : 0), 14, dt);
  const sit = st.sit, lie = st.lie, crouch = st.crouch, beg = st.beg, sniff = st.sniff, eat = st.eat, bark = st.bark;
  // pelvis / body
  if (B.Hips) {
    B.Hips.position.y -= 0.27 * sit + 0.265 * lie + 0.07 * crouch + 0.03 * sniff + 0.01 * beg;
    B.Hips.position.z -= 0.05 * sit;
    B.Hips.rotation.x += -0.8 * sit + -0.55 * beg + 0.12 * lie + (s.pounce || 0) * -0.35;
  }
  if (B.Spine) B.Spine.rotation.x += 0.45 * sit + 0.5 * beg - 0.05 * lie;
  if (B.Chest) B.Chest.rotation.x += 0.35 * sit + 0.55 * beg - 0.06 * lie + (s.pounce || 0) * 0.5;
  // hind legs
  ['Left', 'Right'].forEach(sd => {
    const up = B[sd + 'HindUpLeg'], lg = B[sd + 'HindLeg'], hk = B[sd + 'HindHock'], sgn = sd === 'Left' ? 1 : -1;
    if (up) { up.rotation.x += -1.0 * sit - 1.45 * lie - 0.7 * beg + 0.25 * crouch; up.rotation.z += sgn * 0.3 * lie; }
    if (lg) lg.rotation.x += 1.55 * sit + 1.9 * lie + 1.4 * beg + 0.35 * crouch;
    if (hk) hk.rotation.x += -0.75 * sit - 0.9 * lie - 0.7 * beg - 0.1 * crouch;
  });
  // front legs
  ['Left', 'Right'].forEach(sd => {
    const up = B[sd + 'FrontUpLeg'], el = B[sd + 'FrontElbow'], sgn = sd === 'Left' ? 1 : -1;
    if (up) { up.rotation.x += 0.7 * sit * 0 + 0.3 * sit + (-1.5) * beg + (-1.5) * lie + 0.25 * crouch + (s.pounce || 0) * -0.6; up.rotation.z += sgn * 0.2 * lie; }
    if (el) el.rotation.x += 0.0 * sit + 1.7 * beg + 1.3 * lie + 0.3 * crouch;
  });
  // head / neck
  if (B.Neck) B.Neck.rotation.x += 0.6 * sniff + 0.45 * eat - 0.2 * bark + 0.35 * d.st.sleep + 0.1 * lie - 0.25 * sit - 0.25 * beg;
  if (B.Head) { B.Head.rotation.x += 0.5 * sniff + 0.45 * eat - 0.25 * bark + 0.25 * st.sleep - 0.15 * beg; B.Head.rotation.y += clamp(s.look || 0, -0.8, 0.8); B.Head.rotation.z += 0.3 * beg * Math.sin(st.t * 2.2); }
  if (B.Jaw) B.Jaw.rotation.x += m * 0.5;
  // tail
  const wag = s.wag !== undefined ? s.wag : 0.25;
  if (B.Tail) { B.Tail.rotation.y += Math.sin(st.t * (10 + wag * 10)) * 0.8 * wag; B.Tail.rotation.x += 0.3 * st.scared + (s.mood === 'sad' ? 0.6 : 0) + 0.15 * lie; }
  if (B.TailTip) B.TailTip.rotation.y += Math.sin(st.t * (10 + wag * 10) - 0.8) * 0.5 * wag;
  // ears
  [['LeftEar', 1], ['RightEar', -1]].forEach(([n, sd]) => { const e = B[n]; if (e) { e.rotation.z += sd * (0.1 + st.scared * 0.7 + (s.mood === 'sad' ? 0.3 : 0)); e.rotation.x += 0.35 * st.scared + 0.2 * sniff - 0.2 * beg; } });
  // gentle breathing
  if (B.Chest) B.Chest.scale.y = 1 + Math.sin(st.t * (2 + st.sleep * -0.8)) * 0.012;
}

/* ---------------- vehicles ---------------- */
const CAR_MODELS = [['taxi', { l: 4.4 }, false], ['van1', { l: 5.0, dims: null }, true], ['van2', { l: 5.0 }, true], ['taxi', { l: 4.4 }, false]];
function makeCarGLB(color) {
  const pickI = Math.floor(Math.random() * CAR_MODELS.length), c = CAR_MODELS[pickI]; if (!ASSETS[c[0]]) return null;
  const a = ASSETS[c[0]], k = Math.min(c[1].l / a.size.z, 2.4 / a.size.y);
  const w = inst(c[0], { s: k, tint: c[2] ? color : undefined, grime: 0.7 }); w.rotation.y = PI / 2;
  const g = new THREE.Group(); g.add(w); const L = a.size.z * k, hh = Math.min(0.78, a.size.y * k * 0.3);
  const hl = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(0xfff0b0).convertSRGBToLinear(), emissiveIntensity: 1.7 });
  const tl = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(0xff1010).convertSRGBToLinear(), emissiveIntensity: 1.4 });
  [-0.6, 0.6].forEach(z => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.22), hl); h.position.set(L / 2 - 0.02, 0.7, z); g.add(h); const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.22), tl); t.position.set(-L / 2 + 0.02, 0.7, z); g.add(t); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), new THREE.MeshBasicMaterial({ map: CAR_GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  glow.rotation.x = -PI / 2; glow.position.set(L / 2 + 2.8, 0.03, 0); g.add(glow);
  return g;
}
function makeVanGLB() {
  const a = ASSETS.van2; if (!a) return null; const k = Math.min(5.4 / a.size.z, 2.5 / a.size.y);
  const w = inst('van2', { s: k, tint: 0xdde3ea, grime: 0.5 }); w.rotation.y = PI / 2; const g = new THREE.Group(); g.add(w);
  const L = a.size.z * k, H = a.size.y * k;
  const beacon = new THREE.MeshStandardMaterial({ color: 0x440000, emissive: new THREE.Color(0xff2020).convertSRGBToLinear(), emissiveIntensity: 1.5 }), blue = new THREE.MeshStandardMaterial({ color: 0x000044, emissive: new THREE.Color(0x3050ff).convertSRGBToLinear(), emissiveIntensity: 1.5 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.35), beacon), b2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.35), blue);
  b1.position.set(L * 0.28, H + 0.08, -0.5); b2.position.set(L * 0.28, H + 0.08, 0.5); g.add(b1, b2);
  const hl = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(0xfff0b0).convertSRGBToLinear(), emissiveIntensity: 1.7 });
  [-0.7, 0.7].forEach(z => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.3), hl); h.position.set(L / 2, 0.7, z); g.add(h); });
  g.userData = { b1, b2 }; return g;
}
