'use strict';
/* ============ shared geometry + helpers ============ */
const GEO = {
  sph: new THREE.SphereGeometry(1, 18, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12)
};
const FURTEX = makeFur();
const _matCache = {};
const lin = h => new THREE.Color(h).convertSRGBToLinear();
function mat(color, rough = 0.9, metal = 0, extra) {
  const k = color + '|' + rough + '|' + metal;
  if (!extra && _matCache[k]) return _matCache[k];
  const ex = Object.assign({}, extra || {}); if (ex.emissive !== undefined) ex.emissive = lin(ex.emissive);
  const m = new THREE.MeshStandardMaterial(Object.assign({ color: lin(color), roughness: rough, metalness: metal }, ex));
  if (!extra) _matCache[k] = m;
  return m;
}
function furMat(c) { return new THREE.MeshStandardMaterial({ color: lin(c), roughness: 0.96, bumpMap: FURTEX, bumpScale: 0.1 }); }
function ell(p, m, x, y, z, sx, sy, sz, rot, cast = true) {
  const o = new THREE.Mesh(GEO.sph, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
  if (rot) o.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  o.castShadow = cast; p.add(o); return o;
}
function bxm(p, m, x, y, z, w, h, d, rot, cast = true) {
  const o = new THREE.Mesh(GEO.box, m); o.position.set(x, y, z); o.scale.set(w, h, d);
  if (rot) o.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  o.castShadow = cast; o.receiveShadow = true; p.add(o); return o;
}
function limb(p, m, r1, r2, h, x, y, z, rot) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 8), m); o.position.set(x, y, z);
  if (rot) o.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  o.castShadow = true; p.add(o); return o;
}

/* ============ DOG ============ */
function makeDog(o) {
  if (ASSETS.dog) return makeDogGLB(Object.assign({ fur: 0xc79a62, size: 1 }, o || {}));
  o = Object.assign({ fur: 0xc79a62, fur2: 0xf1e3c8, patch: 0x6b4a2b, dark: 0x1a120c, ear: 'floppy', size: 1, snout: 1, tail: 'curl', scruff: 7, collar: null, bandana: null, socks: true, eyePatch: false, gray: false, spots: 0, chest: 1 }, o || {});
  const fm = furMat(o.fur), f2 = furMat(o.fur2), pm = furMat(o.patch), dk = mat(o.dark, 0.4);
  const root = new THREE.Group(), sc = new THREE.Group(); sc.scale.setScalar(o.size); root.add(sc);
  const hip = new THREE.Group(); hip.position.set(0, 0.2, -0.22); sc.add(hip);
  const rig = new THREE.Group(); rig.position.set(0, -0.2, 0.22); hip.add(rig);
  // body
  ell(rig, fm, 0, 0.345, 0, 0.15, 0.15, 0.30);
  ell(rig, fm, 0, 0.355, 0.16 * o.chest, 0.155, 0.17, 0.17);
  ell(rig, fm, 0, 0.34, -0.15, 0.145, 0.15, 0.17);
  ell(rig, f2, 0, 0.275, 0.03, 0.105, 0.08, 0.24);
  ell(rig, f2, 0, 0.31, 0.26, 0.085, 0.1, 0.07);
  if (o.patch !== null) { ell(rig, pm, 0.02, 0.405, -0.04, 0.11, 0.05, 0.2); ell(rig, pm, -0.1, 0.34, 0.1, 0.05, 0.07, 0.07); }
  for (let i = 0; i < o.spots; i++) ell(rig, pm, rnd(-0.1, 0.1), rnd(0.3, 0.4), rnd(-0.2, 0.2), 0.035, 0.035, 0.035);
  ell(rig, fm, 0, 0.41, 0.285, 0.085, 0.1, 0.13, [0.6, 0, 0]); // neck
  // scruffy tufts
  for (let i = 0; i < o.scruff; i++) {
    const c = new THREE.Mesh(GEO.cone, fm); c.scale.set(0.025, 0.07, 0.025); c.position.set(rnd(-0.07, 0.07), 0.47 + rnd(0, 0.01), rnd(-0.25, 0.28)); c.rotation.set(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5)); rig.add(c);
  }
  // legs
  const legs = [];
  const mkLeg = (sx, z, front) => {
    const piv = new THREE.Group(); piv.position.set(sx * 0.088, 0.29, z); rig.add(piv);
    if (!front) ell(piv, fm, 0, -0.02, 0, 0.07, 0.11, 0.1);
    limb(piv, fm, 0.05, 0.038, 0.15, 0, -0.07, 0);
    const knee = new THREE.Group(); knee.position.y = -0.14; piv.add(knee);
    const lowM = o.socks ? f2 : fm;
    limb(knee, lowM, 0.036, 0.03, 0.13, 0, -0.06, 0);
    ell(knee, lowM, 0, -0.125, 0.02, 0.046, 0.034, 0.068);
    legs.push({ piv, knee, front, side: sx });
  };
  mkLeg(-1, 0.2, true); mkLeg(1, 0.2, true); mkLeg(-1, -0.18, false); mkLeg(1, -0.18, false);
  // tail
  const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.3); rig.add(tail);
  const tl = o.tail === 'stub' ? 1 : 3; let tp = tail;
  for (let i = 0; i < tl; i++) {
    const seg = new THREE.Group(); seg.rotation.x = o.tail === 'curl' ? -0.55 : (o.tail === 'long' ? -0.25 : -0.3); if (i === 0) seg.rotation.x = -0.9; tp.add(seg);
    limb(seg, fm, 0.032 - i * 0.006, 0.026 - i * 0.006, 0.1, 0, 0, -0.05, [PI / 2, 0, 0]); seg.children[0].position.set(0, 0, -0.05);
    const nx = new THREE.Group(); nx.position.set(0, 0, -0.1); seg.add(nx); tp = nx;
  }
  if (o.tail !== 'stub') ell(tp, f2, 0, 0, -0.01, 0.03, 0.03, 0.045);
  // head
  const head = new THREE.Group(); head.position.set(0, 0.47, 0.37); rig.add(head);
  ell(head, fm, 0, 0, 0, 0.125, 0.115, 0.12);
  ell(head, f2, 0, -0.03, 0.14 * o.snout, 0.066, 0.056, 0.1 * o.snout);
  ell(head, f2, 0, 0.055, 0.1, 0.03, 0.05, 0.05); // blaze
  const noseZ = 0.235 * o.snout;
  ell(head, mat(0x0a0707, 0.2), 0, -0.012, noseZ, 0.03, 0.022, 0.024);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.06, 0.08); head.add(jaw);
  ell(jaw, f2, 0, -0.002, 0.07 * o.snout, 0.05, 0.022, 0.085 * o.snout);
  const tongue = ell(jaw, mat(0xe0707f, 0.5), 0, 0.012, 0.075 * o.snout, 0.026, 0.008, 0.055); tongue.visible = false;
  const eyes = [], brows = [];
  [-1, 1].forEach(s => {
    const e = ell(head, dk, s * 0.057, 0.025, 0.1, 0.027, 0.03, 0.022); eyes.push(e);
    ell(e, mat(0xffffff, 0.2), 0.3, 0.35, 0.8, 0.28, 0.28, 0.2, null, false);
    const b = ell(head, f2, s * 0.057, 0.068, 0.097, 0.019, 0.011, 0.016); brows.push(b);
  });
  if (o.eyePatch) { ell(head, mat(0xdddddd, 0.6), 0.057, 0.025, 0.105, 0.032, 0.034, 0.02); eyes[1].visible = false; }
  if (o.gray) { ell(head, mat(0xb9b9b9, 0.9), 0, -0.04, 0.15, 0.062, 0.05, 0.09); }
  // ears
  const ears = [];
  [-1, 1].forEach(s => {
    const p = new THREE.Group(); p.position.set(s * 0.085, 0.075, -0.015); head.add(p);
    if (o.ear === 'pointy') { const c = new THREE.Mesh(GEO.cone, pm); c.scale.set(0.055, 0.14, 0.03); c.position.set(s * 0.01, 0.07, 0); c.castShadow = true; p.add(c); }
    else if (o.ear === 'half') { ell(p, pm, s * 0.025, 0.02, 0, 0.032, 0.08, 0.05, [0, 0, -s * 0.5]); }
    else ell(p, pm, s * 0.03, -0.065, 0, 0.026, 0.09, 0.062, [0, 0, s * 0.25]);
    ears.push(p);
  });
  if (o.collar) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 18), mat(o.collar, 0.5)); t.position.set(0, 0.4, 0.28); t.rotation.x = PI / 2 - 0.5; rig.add(t); if (o.studs) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; ell(rig, mat(0xcccccc, 0.3, 0.9), Math.cos(a) * 0.08, 0.4 + Math.sin(a) * 0.05, 0.28 + Math.sin(a) * 0.04, 0.012, 0.012, 0.012); } } }
  if (o.bandana) { const b = new THREE.Mesh(GEO.cone, mat(o.bandana, 0.8)); b.scale.set(0.09, 0.1, 0.02); b.position.set(0, 0.34, 0.33); b.rotation.set(0.2, 0, PI); rig.add(b); ell(rig, mat(o.bandana, 0.8), 0, 0.4, 0.29, 0.085, 0.03, 0.04); }
  root.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
  const d = {
    root, hip, rig, head, jaw, tongue, tail, ears, legs, eyes, brows, opts: o,
    st: { sit: 0, lie: 0, crouch: 0, beg: 0, sniff: 0, mouth: 0, phase: Math.random() * 6, t: Math.random() * 10, bark: 0, wag: 0.3, blink: 0, nextBlink: rnd(2, 5), eat: 0, sleep: 0, scared: 0 }
  };
  return d;
}
/* s: { speed, pose:'stand|sit|lie|sleep|crouch|beg', sniff, mouth, wag, eat, bark, scared, run, look } */
function updateDog(d, dt, s) {
  if (d.glb) return updateDogGLB(d, dt, s);
  const st = d.st, k = (a, b, r) => damp(a, b, r, dt); st.t += dt;
  const pose = s.pose || 'stand';
  st.sit = k(st.sit, (pose === 'sit' || pose === 'beg') ? 1 : 0, 7);
  st.lie = k(st.lie, (pose === 'lie' || pose === 'sleep') ? 1 : 0, 5);
  st.crouch = k(st.crouch, pose === 'crouch' ? 1 : 0, 8);
  st.beg = k(st.beg, pose === 'beg' ? 1 : 0, 6);
  st.sleep = k(st.sleep, pose === 'sleep' ? 1 : 0, 3);
  st.sniff = k(st.sniff, s.sniff ? 1 : 0, 9);
  st.eat = k(st.eat, s.eat ? 1 : 0, 10);
  st.bark = k(st.bark, s.bark ? 1 : 0, 18);
  st.scared = k(st.scared, s.scared ? 1 : 0, 6);
  st.mouth = k(st.mouth, Math.max(s.mouth || 0, st.bark * 0.9, s.eat ? 0.45 + Math.sin(st.t * 18) * 0.25 : 0, s.run ? 0.35 : 0), 14);
  const sp = s.speed || 0, mv = clamp(sp / 1.8, 0, 1) * (1 - st.sit) * (1 - st.lie);
  st.phase += dt * (6 + sp * 2.4) * (sp > 0.05 ? 1 : 0);
  const ph = st.phase, run = clamp((sp - 2.6) / 3, 0, 1);
  const amp = (0.5 + run * 0.5) * mv;
  const sitHip = -0.78 * st.sit;
  d.hip.rotation.x = sitHip + Math.sin(ph * 2) * 0.03 * mv + (s.pounce || 0) * -0.3;
  d.hip.position.y = 0.2 - 0.145 * st.lie - 0.05 * st.crouch - 0.025 * st.sniff + Math.abs(Math.sin(ph)) * 0.025 * mv * (1 + run) + Math.sin(st.t * 2.2) * 0.003;
  d.rig.rotation.z = Math.sin(ph) * 0.03 * mv;
  d.rig.scale.y = 1 + Math.sin(st.t * (2 + st.sleep * -0.8)) * 0.012 * (1 + st.lie);
  d.legs.forEach((l, i) => {
    const off = (i === 0 || i === 3) ? 0 : PI, sw = Math.sin(ph + off);
    let px = sw * 0.85 * amp, kn = Math.max(0, -Math.cos(ph + off)) * 0.7 * mv;
    if (l.front) {
      px += -sitHip * 1 * (1 - st.beg) + (-1.15 * st.beg) + (-1.45 * st.lie) + 0.18 * st.crouch;
      kn += 0.2 * st.lie + 1.5 * st.beg + 0.35 * st.crouch + st.scared * 0.3;
    } else {
      px += (-0.85 * st.sit) + (-0.35 * st.lie) + 0.25 * st.crouch;
      kn += 2.3 * st.sit + 2.1 * st.lie + 0.5 * st.crouch;
      if (st.sit > 0.5) px += sitHip * 0.3;
    }
    if (s.pounce) px += l.front ? -0.8 * s.pounce : 0.9 * s.pounce;
    l.piv.rotation.x = px; l.knee.rotation.x = kn;
    l.piv.rotation.z = st.lie * l.side * 0.35;
  });
  // head
  const look = clamp(s.look || 0, -0.8, 0.8);
  d.head.rotation.x = 0.62 * st.sniff + 0.5 * st.eat - 0.4 * st.bark + 0.35 * st.sleep + 0.06 * Math.sin(ph * 2) * mv + st.sit * 0.1 * -1 + st.sniff * Math.sin(st.t * 20) * 0.05;
  d.head.rotation.y = look + (st.beg ? Math.sin(st.t * 1.6) * 0.1 : 0);
  d.head.rotation.z = 0.33 * st.beg * Math.sin(st.t * 2.2 + 0.5) + 0.0;
  d.head.position.y = 0.47 - 0.04 * st.sniff - 0.05 * st.eat - 0.03 * st.lie + st.beg * 0.04;
  d.head.position.z = 0.37 + 0.03 * st.sniff * 1 + 0.03 * st.eat;
  d.jaw.rotation.x = st.mouth * 0.55;
  d.tongue.visible = st.mouth > 0.25 || (s.pant !== false && run > 0.2);
  // tail
  const wag = s.wag !== undefined ? s.wag : 0.25;
  d.tail.rotation.y = Math.sin(st.t * (10 + wag * 10)) * 0.7 * wag;
  d.tail.rotation.x = 0.3 * st.scared + 0.2 * st.lie + (s.mood === 'sad' ? 0.5 : 0) - 0.15 * st.beg - run * 0.25;
  // ears
  const earBase = 0.12 + st.scared * 0.7 + (s.mood === 'sad' ? 0.25 : 0);
  d.ears.forEach((e, i) => {
    const sd = i === 0 ? -1 : 1;
    e.rotation.z = sd * (earBase * (d.opts.ear === 'pointy' ? 0.3 : 1) + Math.sin(st.t * 3 + i) * 0.03) + sd * run * 0.5 * (d.opts.ear === 'pointy' ? 0 : 1);
    e.rotation.x = -0.2 * st.beg + 0.35 * st.scared + sp * 0.04 + 0.2 * st.sniff;
  });
  d.brows.forEach(b => { b.position.y = 0.068 + 0.012 * st.beg + 0.01 * st.scared; });
  // blink / sleep
  st.nextBlink -= dt; if (st.nextBlink < 0) { st.blink = 0.14; st.nextBlink = rnd(2, 6); }
  st.blink = Math.max(0, st.blink - dt);
  const closed = Math.max(st.sleep, st.blink > 0 ? 1 : 0, st.eat * 0.3);
  d.eyes.forEach(e => { e.scale.y = 0.03 * Math.max(0.12, 1 - closed * 0.9); });
}

/* ============ HUMAN ============ */
function makeHuman(o) {
  o = Object.assign({ skin: 0xd9a47c, shirt: 0x3f6fb5, pants: 0x2a2f3f, shoes: 0x1b1b1b, hair: 0x2b1d14, style: 'short', apron: null, hat: null, beard: false, scale: 1, belly: 0, vest: null, long: false }, o || {});
  const root = new THREE.Group(), sc = new THREE.Group(); sc.scale.setScalar(o.scale); root.add(sc);
  const skin = mat(o.skin, 0.7), shirt = mat(o.shirt, 0.85), pants = mat(o.pants, 0.9), shoes = mat(o.shoes, 0.6), hair = mat(o.hair, 0.9);
  const pel = new THREE.Group(); pel.position.y = 0.92; sc.add(pel);
  bxm(pel, pants, 0, 0.02, 0, 0.36, 0.2, 0.22);
  const torso = new THREE.Group(); torso.position.y = 0.1; pel.add(torso);
  bxm(torso, shirt, 0, 0.27, 0, 0.4, 0.52, 0.24);
  if (o.belly) ell(torso, shirt, 0, 0.15, 0.06, 0.22, 0.18, 0.2 * (1 + o.belly));
  if (o.apron) bxm(torso, mat(o.apron, 0.8), 0, 0.2, 0.125, 0.34, 0.5, 0.02);
  if (o.vest) bxm(torso, mat(o.vest, 0.8), 0, 0.28, 0.0, 0.42, 0.45, 0.26);
  ell(torso, shirt, -0.22, 0.5, 0, 0.09, 0.07, 0.1); ell(torso, shirt, 0.22, 0.5, 0, 0.09, 0.07, 0.1);
  const head = new THREE.Group(); head.position.set(0, 0.7, 0); torso.add(head);
  limb(head, skin, 0.05, 0.055, 0.1, 0, -0.08, 0);
  ell(head, skin, 0, 0.07, 0, 0.105, 0.125, 0.11);
  ell(head, skin, 0, 0.05, 0.1, 0.02, 0.025, 0.02);
  [-1, 1].forEach(s => ell(head, mat(0x111111), s * 0.04, 0.09, 0.098, 0.014, 0.014, 0.01, null, false));
  if (o.style !== 'none' && o.style !== 'bald') ell(head, hair, 0, 0.13, -0.01, 0.112, 0.085, 0.115);
  if (o.long) ell(head, hair, 0, 0.0, -0.06, 0.11, 0.17, 0.07);
  if (o.beard) { ell(head, mat(0xbdbdbd, 0.9), 0, 0.0, 0.07, 0.085, 0.09, 0.06); }
  if (o.hat === 'chef') { limb(head, mat(0xf4f4f4, 0.8), 0.1, 0.1, 0.1, 0, 0.2, 0); ell(head, mat(0xf4f4f4, 0.8), 0, 0.3, 0, 0.14, 0.1, 0.14); }
  if (o.hat === 'beanie') { ell(head, mat(0x7a2c2c, 0.95), 0, 0.15, 0, 0.12, 0.08, 0.12); }
  if (o.hat === 'cap') { ell(head, mat(0x1c2a4a, 0.8), 0, 0.15, 0, 0.115, 0.06, 0.115); bxm(head, mat(0x1c2a4a, 0.8), 0, 0.12, 0.12, 0.14, 0.012, 0.09); }
  if (o.hat === 'hard') { ell(head, mat(0xf0c020, 0.5), 0, 0.15, 0, 0.12, 0.07, 0.12); }
  const mkArm = sx => {
    const sh = new THREE.Group(); sh.position.set(sx * 0.26, 0.5, 0); torso.add(sh);
    limb(sh, shirt, 0.045, 0.04, 0.26, 0, -0.13, 0);
    const el = new THREE.Group(); el.position.y = -0.26; sh.add(el);
    limb(el, skin, 0.038, 0.03, 0.24, 0, -0.12, 0); ell(el, skin, 0, -0.25, 0, 0.04, 0.045, 0.04);
    return { sh, el };
  };
  const arms = [mkArm(-1), mkArm(1)];
  const mkLeg = sx => {
    const h = new THREE.Group(); h.position.set(sx * 0.1, -0.06, 0); pel.add(h);
    limb(h, pants, 0.075, 0.06, 0.44, 0, -0.22, 0);
    const kn = new THREE.Group(); kn.position.y = -0.44; h.add(kn);
    limb(kn, pants, 0.06, 0.05, 0.42, 0, -0.21, 0); bxm(kn, shoes, 0, -0.43, 0.05, 0.1, 0.07, 0.24);
    return { h, kn };
  };
  const lg = [mkLeg(-1), mkLeg(1)];
  return { root, sc, pel, torso, head, arms, legs: lg, opts: o, st: { ph: Math.random() * 6, t: Math.random() * 10, sit: 0, talk: 0 } };
}
/* pose: stand, sit, carry (arms forward), point, hold, wave */
function updateHuman(h, dt, speed, pose, extra) {
  const st = h.st, k = (a, b, r) => damp(a, b, r, dt); st.t += dt; extra = extra || {};
  st.sit = k(st.sit, pose === 'sit' ? 1 : 0, 8);
  st.ph += dt * speed * 3.4;
  const sw = Math.sin(st.ph) * clamp(speed / 1.2, 0, 1) * 0.75;
  h.pel.position.y = 0.92 - 0.38 * st.sit + Math.abs(Math.cos(st.ph)) * 0.02 * speed;
  h.legs.forEach((l, i) => {
    const s = i === 0 ? sw : -sw;
    l.h.rotation.x = s * (1 - st.sit) + (-1.5) * st.sit; l.kn.rotation.x = (Math.max(0, -s) * 0.9) * (1 - st.sit) + 1.5 * st.sit;
  });
  const hold = pose === 'carry' || pose === 'hold', pt = pose === 'point', wv = pose === 'wave', eat = pose === 'eat' || extra.eat;
  h.arms.forEach((a, i) => {
    const s = i === 0 ? -sw : sw;
    let sx = s * 0.9, ex = Math.max(0, s) * 0.3, sz = i === 0 ? 0.08 : -0.08;
    if (hold) { sx = -0.9; ex = -0.9; sz = 0; }
    if (pt && i === 1) { sx = -1.5; ex = -0.1; }
    if (wv && i === 1) { sx = -2.6 + Math.sin(st.t * 8) * 0.3; ex = -0.4; sz = -0.2; }
    if (eat && i === 1) { sx = -1.1 + Math.sin(st.t * 3) * 0.3; ex = -1.6; }
    if (st.sit > 0.5 && !hold && !pt && !wv && !eat) { sx = -0.5; ex = -0.9; }
    if (extra.throw) { sx = -2.2 * extra.throw; ex = -0.4; }
    a.sh.rotation.x = damp(a.sh.rotation.x, sx, 12, dt); a.el.rotation.x = damp(a.el.rotation.x, ex, 12, dt); a.sh.rotation.z = sz;
  });
  h.torso.rotation.x = 0.04 * speed + (extra.lean || 0);
  h.head.rotation.y = damp(h.head.rotation.y, extra.look || 0, 6, dt) + Math.sin(st.t * 0.7) * 0.02;
  h.head.rotation.x = extra.nod || 0;
}

/* ============ CRITTERS ============ */
function makeRat() {
  if (ASSETS.rat) return makeRatGLB();
  const g = new THREE.Group(), m = mat(0x4e4640, 0.9), pink = mat(0xd49a98, 0.8);
  ell(g, m, 0, 0.05, 0, 0.045, 0.04, 0.09);
  ell(g, m, 0, 0.055, 0.1, 0.03, 0.028, 0.045);
  ell(g, pink, 0, 0.05, 0.145, 0.01, 0.01, 0.01);
  [-1, 1].forEach(s => { ell(g, pink, s * 0.02, 0.085, 0.09, 0.016, 0.02, 0.006); ell(g, mat(0x000000), s * 0.016, 0.065, 0.125, 0.006, 0.006, 0.006, null, false); });
  const tail = limb(g, pink, 0.006, 0.003, 0.2, 0, 0.035, -0.18, [PI / 2 - 0.1, 0, 0]);
  const legs = [-1, 1].map(s => ell(g, m, s * 0.03, 0.012, 0.02, 0.012, 0.012, 0.03));
  return { root: g, tail, legs };
}
function makePigeon() {
  if (ASSETS.pigeon) return makePigeonGLB();
  const g = new THREE.Group(), m = mat(0x6d727d, 0.9), neck = mat(0x3b6a63, 0.5);
  ell(g, m, 0, 0.1, 0, 0.065, 0.06, 0.1);
  ell(g, neck, 0, 0.15, 0.07, 0.04, 0.04, 0.04); ell(g, m, 0, 0.18, 0.1, 0.032, 0.032, 0.032);
  const cone = new THREE.Mesh(GEO.cone, mat(0xd8a050)); cone.scale.set(0.01, 0.03, 0.01); cone.position.set(0, 0.18, 0.14); cone.rotation.x = PI / 2; g.add(cone);
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.05, 0.12, 0); g.add(w); ell(w, mat(0x585d68, 0.9), s * 0.07, 0, -0.01, 0.08, 0.012, 0.07); return w; });
  ell(g, m, 0, 0.1, -0.12, 0.03, 0.008, 0.07);
  [-1, 1].forEach(s => limb(g, mat(0xcc7a7a), 0.005, 0.004, 0.06, s * 0.02, 0.03, 0.0));
  return { root: g, wings };
}
function makeCat() {
  if (ASSETS.cat) return makeCatGLB();
  const g = new THREE.Group(), m = mat(0xd8812f, 0.95), w = mat(0xf5efe6, 0.95);
  ell(g, m, 0, 0.17, 0, 0.1, 0.17, 0.12, [-0.35, 0, 0]);
  ell(g, w, 0, 0.12, 0.08, 0.06, 0.1, 0.04);
  const head = new THREE.Group(); head.position.set(0, 0.36, 0.08); g.add(head);
  ell(head, m, 0, 0, 0, 0.085, 0.075, 0.07); ell(head, w, 0, -0.03, 0.055, 0.04, 0.03, 0.03);
  [-1, 1].forEach(s => { const e = new THREE.Mesh(GEO.cone, m); e.scale.set(0.035, 0.065, 0.02); e.position.set(s * 0.05, 0.07, 0); e.rotation.z = -s * 0.2; head.add(e); ell(head, mat(0x9ad06a, 0.2), s * 0.035, 0.015, 0.06, 0.016, 0.02, 0.01, null, false); ell(head, mat(0, 0.2), s * 0.035, 0.015, 0.066, 0.006, 0.018, 0.005, null, false); });
  const tail = new THREE.Group(); tail.position.set(0, 0.05, -0.1); g.add(tail);
  limb(tail, m, 0.03, 0.02, 0.4, 0, 0.05, -0.18, [1.2, 0, 0]);
  return { root: g, head, tail };
}
function makeBird() { return makePigeon(); }

/* ============ VEHICLES ============ */
function makeCar(color) {
  if (ASSETS.taxi) { const c = makeCarGLB(color); if (c) return c; }
  const g = new THREE.Group(), body = mat(color, 0.35, 0.5), glass = mat(0x0b1018, 0.1, 0.8), dark = mat(0x101010, 0.8);
  bxm(g, body, 0, 0.55, 0, 4.4, 0.7, 1.8);
  bxm(g, body, -0.1, 1.1, 0, 2.5, 0.55, 1.62);
  bxm(g, glass, -0.1, 1.12, 0, 2.52, 0.4, 1.64);
  [[1.4, 0.8], [1.4, -0.8], [-1.4, 0.8], [-1.4, -0.8]].forEach(p => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 14), dark); w.rotation.x = PI / 2; w.position.set(p[0], 0.34, p[1]); g.add(w); });
  const hl = mat(0xfff4c0, 0.2, 0, { emissive: 0xfff0b0, emissiveIntensity: 1.6 }), tl = mat(0xff2020, 0.3, 0, { emissive: 0xff1010, emissiveIntensity: 1.3 });
  [-0.6, 0.6].forEach(z => { bxm(g, hl, 2.2, 0.62, z, 0.06, 0.16, 0.34, null, false); bxm(g, tl, -2.2, 0.66, z, 0.06, 0.14, 0.34, null, false); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), new THREE.MeshBasicMaterial({ map: CAR_GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  glow.rotation.x = -PI / 2; glow.position.set(5, 0.03, 0); g.add(glow);
  return g;
}
let CAR_GLOW = null;
function initCarGlow() { const c = cnv(128, 64), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(255,240,190,0.9)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64); CAR_GLOW = toTex(c, false); }
initCarGlow();
function makeVan() {
  if (ASSETS.van2) { const v = makeVanGLB(); if (v) return v; }
  const g = new THREE.Group(), body = mat(0xe9edf2, 0.5, 0.2), dk = mat(0x15181d, 0.6), glass = mat(0x0b1018, 0.1, 0.8);
  bxm(g, body, 0, 1.1, 0, 5.2, 1.5, 2.1);
  bxm(g, body, 2.4, 0.7, 0, 1.1, 0.9, 2.05);
  bxm(g, glass, 2.4, 1.35, 0, 0.9, 0.5, 1.9);
  bxm(g, mat(0x1a4fa8, 0.5), 0, 1.0, 1.06, 4.4, 0.35, 0.02); bxm(g, mat(0x1a4fa8, 0.5), 0, 1.0, -1.06, 4.4, 0.35, 0.02);
  const beacon = mat(0xff3030, 0.3, 0, { emissive: 0xff2020, emissiveIntensity: 1.4 }), blue = mat(0x3050ff, 0.3, 0, { emissive: 0x2040ff, emissiveIntensity: 1.4 });
  const b1 = bxm(g, beacon, 1.6, 2.0, -0.5, 0.35, 0.14, 0.35, null, false), b2 = bxm(g, blue, 1.6, 2.0, 0.5, 0.35, 0.14, 0.35, null, false);
  [[1.7, 1.0], [1.7, -1.0], [-1.7, 1.0], [-1.7, -1.0]].forEach(p => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14), dk); w.rotation.x = PI / 2; w.position.set(p[0], 0.4, p[1]); g.add(w); });
  const hl = mat(0xfff4c0, 0.2, 0, { emissive: 0xfff0b0, emissiveIntensity: 1.6 }); [-0.7, 0.7].forEach(z => bxm(g, hl, 2.96, 0.7, z, 0.06, 0.18, 0.3, null, false));
  for (let i = 0; i < 4; i++) bxm(g, dk, -1.4 + i * 0.5, 1.5, 1.07, 0.3, 0.02, 0.01, null, false);
  g.userData = { b1, b2 };
  return g;
}

/* ============ FOOD MESHES ============ */
function makeFoodMesh(def) {
  const g = new THREE.Group(), s = def.shape || 'blob';
  if (s === 'crust') { bxm(g, mat(0xd89a4a, 0.8), 0, 0.03, 0, 0.16, 0.05, 0.1, [0, 0.4, 0.1]); bxm(g, mat(0xc4332a, 0.6), 0, 0.058, 0, 0.12, 0.012, 0.08, [0, 0.4, 0.1]); }
  else if (s === 'burger') { limb(g, mat(0xd89a4a, 0.8), 0.07, 0.07, 0.03, 0, 0.02, 0); limb(g, mat(0x4a2a1a, 0.8), 0.075, 0.075, 0.025, 0, 0.05, 0); limb(g, mat(0x5ba235, 0.8), 0.08, 0.08, 0.01, 0, 0.068, 0); limb(g, mat(0xd89a4a, 0.8), 0.07, 0.065, 0.035, 0, 0.09, 0); }
  else if (s === 'noodle') { limb(g, mat(0xf2f2f2, 0.6), 0.09, 0.07, 0.07, 0, 0.035, 0); for (let i = 0; i < 6; i++) ell(g, mat(0xf0d890, 0.7), rnd(-0.05, 0.05), 0.075, rnd(-0.05, 0.05), 0.05, 0.012, 0.012, [0, rnd(0, 3), 0]); }
  else if (s === 'ball') { if (typeof ASSETS !== 'undefined' && ASSETS.ball) g.add(inst('ball', { w: 0.1, plain: true })); else ell(g, mat(0xc8d030, 0.8), 0, 0.05, 0, 0.05, 0.05, 0.05); }
  else if (s === 'stick') { if (typeof ASSETS !== 'undefined' && ASSETS.stick) g.add(inst('stick', { l: 0.5, plain: true })); else limb(g, mat(0x5a3a20, 0.9), 0.012, 0.012, 0.45, 0, 0.02, 0, [0, 0, PI / 2]); }
  else if (s === 'bone' && typeof ASSETS !== 'undefined' && ASSETS.bone) { g.add(inst('bone', { l: 0.26, plain: true })); g.rotation.y = rnd(0, 3); }
  else if (s === 'bone') { limb(g, mat(0xeee6d0, 0.8), 0.016, 0.016, 0.22, 0, 0.03, 0, [0, 0, PI / 2]); [-1, 1].forEach(sx => { ell(g, mat(0xeee6d0, 0.8), sx * 0.11, 0.03, 0.012, 0.025, 0.025, 0.025); ell(g, mat(0xeee6d0, 0.8), sx * 0.11, 0.03, -0.012, 0.025, 0.025, 0.025); }); g.rotation.y = rnd(0, 3); }
  else if (s === 'cake') { limb(g, mat(0x4a2a1c, 0.7), 0.1, 0.1, 0.06, 0, 0.03, 0); limb(g, mat(0xf4e8e0, 0.6), 0.1, 0.1, 0.012, 0, 0.065, 0); }
  else if (s === 'mold') { bxm(g, mat(0x8a9a6a, 0.9), 0, 0.03, 0, 0.14, 0.05, 0.12, [0, 0.5, 0]); ell(g, mat(0x3a6a40, 0.95), 0, 0.058, 0, 0.05, 0.015, 0.04); }
  else if (s === 'wrap') { bxm(g, mat(0xcc3333, 0.4), 0, 0.01, 0, 0.12, 0.012, 0.08, [0, 0.8, 0]); }
  else if (s === 'bread') { ell(g, mat(0xc88a4a, 0.8), 0, 0.04, 0, 0.09, 0.05, 0.06); }
  else if (s === 'fries') { for (let i = 0; i < 8; i++) bxm(g, mat(0xf0c850, 0.7), rnd(-0.04, 0.04), 0.03, rnd(-0.04, 0.04), 0.012, 0.012, 0.1, [0, rnd(0, 3), rnd(-0.3, 0.3)]); }
  else if (s === 'fish') { ell(g, mat(0x9aa8b0, 0.4), 0, 0.03, 0, 0.1, 0.025, 0.04); const t = new THREE.Mesh(GEO.cone, mat(0x9aa8b0, 0.4)); t.scale.set(0.04, 0.05, 0.01); t.position.set(0.11, 0.03, 0); t.rotation.z = -PI / 2; g.add(t); }
  else if (s === 'sausage') { limb(g, mat(0xa84a2a, 0.6), 0.03, 0.03, 0.16, 0, 0.03, 0, [0, 0, PI / 2]); }
  else if (s === 'onion') { for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12), mat(0xd9a040, 0.7)); t.rotation.x = PI / 2; t.position.set(rnd(-0.04, 0.04), 0.015 + i * 0.02, rnd(-0.04, 0.04)); g.add(t); } }
  else if (s === 'grape') { for (let i = 0; i < 8; i++) ell(g, mat(0x6a3a8a, 0.4), rnd(-0.04, 0.04), 0.03 + rnd(0, 0.04), rnd(-0.04, 0.04), 0.02, 0.02, 0.02); }
  else { ell(g, mat(0xb09070, 0.9), 0, 0.03, 0, 0.07, 0.04, 0.06); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
  return g;
}
