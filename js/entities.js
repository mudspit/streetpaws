'use strict';
/* ====================================================================
   Entities: food, bags, friends, humans, catcher, critters, cars
   ==================================================================== */
const FOODS = {
  crust: { name: 'Pizza crust', icon: '🍕', hunger: 22, q: 2, shape: 'crust' },
  burger: { name: 'Half a burger', icon: '🍔', hunger: 30, q: 2, shape: 'burger' },
  noodles: { name: 'Cold noodles', icon: '🍜', hunger: 20, q: 2, shape: 'noodle' },
  wing: { name: 'Chicken scraps', icon: '🍗', hunger: 24, q: 2, shape: 'sausage' },
  bread: { name: 'Bread roll', icon: '🥖', hunger: 16, q: 2, shape: 'bread' },
  fries: { name: 'Leftover fries', icon: '🍟', hunger: 13, q: 2, shape: 'fries' },
  fish: { name: 'Fish scraps', icon: '🐟', hunger: 17, q: 2, shape: 'fish' },
  sausage: { name: 'Hot dog', icon: '🌭', hunger: 28, q: 2, shape: 'sausage' },
  stale: { name: 'Stale bread', icon: '🍞', hunger: 8, q: 1, shape: 'bread', sick: 8 },
  rawbone: { name: 'Raw bone', icon: '🦴', hunger: 20, q: 2, shape: 'bone', gift: true },
  ratmeat: { name: 'Fresh catch', icon: '🐀', hunger: 18, q: 2, shape: 'sausage' },
  mold: { name: 'Moldy sandwich', icon: '🤢', hunger: 5, q: 0, hp: -8, sick: 45, shape: 'mold', lesson: 'mold' },
  choc: { name: 'Chocolate cake', icon: '🍰', hunger: 8, q: 0, hp: -24, sick: 55, shape: 'cake', lesson: 'choc' },
  onion: { name: 'Onion rings', icon: '🧅', hunger: 6, q: 0, hp: -9, sick: 38, shape: 'onion', lesson: 'choc' },
  grape: { name: 'Grapes', icon: '🍇', hunger: 4, q: 0, hp: -12, sick: 30, shape: 'grape', lesson: 'choc' },
  bonec: { name: 'Cooked bone', icon: '🦴', hunger: 12, q: 0, hp: -10, shape: 'bone', lesson: 'bone' },
  wrap: { name: 'Candy wrapper', icon: '🍬', hunger: 0, q: 1, hp: -2, shape: 'wrap' },
  ball: { name: 'Tennis ball', icon: '🎾', hunger: 0, q: 2, shape: 'ball', toy: true },
  stick: { name: 'Good stick', icon: '🪵', hunger: 0, q: 2, shape: 'stick', toy: true }
};
function rollLoot(tier) {
  const good = ['crust', 'burger', 'noodles', 'wing', 'bread', 'fries', 'fish', 'sausage'], meh = ['stale', 'wrap'], bad = ['mold', 'choc', 'onion', 'grape', 'bonec'];
  const pBad = [0.36, 0.26, 0.18][tier], pMeh = [0.16, 0.12, 0.08][tier], r = Math.random();
  if (r < pBad) return pick(bad); if (r < pBad + pMeh) return pick(meh); return pick(good);
}
const FOODS_ON = [], BAGS = [], FRIENDS = [], HUMANS = [], RATS = [], BIRDS = [], CARS = [], CHEFS = [], CUSTOMERS = [], PEDS = [];
let CAT = null, CATCHER = null, RIVAL = null, VAN = null, SAM = null, VENDOR = null;
const _tv = new THREE.Vector3();

/* ---- collisions ---- */
function groundAt(x, z, y, r = 0.3) {
  let g = 0; const cs = WORLD.colliders;
  for (let i = 0; i < cs.length; i++) { const c = cs[i]; if (c.walk && x > c.x0 - r * 0.3 && x < c.x1 + r * 0.3 && z > c.z0 - r * 0.3 && z < c.z1 + r * 0.3 && y >= c.top - 0.32 && c.top > g) g = c.top; }
  return g;
}
function collide(p, r, y) {
  const cs = WORLD.colliders;
  for (let it = 0; it < 2; it++) for (let i = 0; i < cs.length; i++) {
    const c = cs[i]; if (y >= c.top - 0.3) continue;
    const nx = clamp(p.x, c.x0, c.x1), nz = clamp(p.z, c.z0, c.z1), dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = nx + dx / d * r; p.z = nz + dz / d * r; }
      else { const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r; }
    }
  }
  const B = WORLD.bounds; p.x = clamp(p.x, B.x0, B.x1); p.z = clamp(p.z, B.z0, B.z1);
}
function isSheltered(x, z) { const s = WORLD.shelters; for (let i = 0; i < s.length; i++) if (x > s[i].x0 && x < s[i].x1 && z > s[i].z0 && z < s[i].z1) return true; return false; }
function inHide(x, z) { const s = WORLD.hides; for (let i = 0; i < s.length; i++) if (x > s[i].x0 && x < s[i].x1 && z > s[i].z0 && z < s[i].z1) return s[i]; return null; }

/* ---- food / bags ---- */
function spawnFood(key, x, z, y = 0, toss = false) {
  const def = FOODS[key], mesh = makeFoodMesh(def); mesh.position.set(x, y, z); scene.add(mesh);
  const f = { kind: 'food', key, def, mesh, pos: mesh.position, age: 0, vy: toss ? 3.2 : 0, vx: toss ? rnd(-0.6, 0.6) : 0, vz: toss ? rnd(-0.6, 0.6) : 0, y0: y };
  FOODS_ON.push(f); return f;
}
function removeFood(f) { scene.remove(f.mesh); const i = FOODS_ON.indexOf(f); if (i >= 0) FOODS_ON.splice(i, 1); }
function spawnBag(x, z, rest) {
  const mesh = makeBag(); mesh.position.set(x, 0, z); scene.add(mesh);
  const b = { kind: 'bag', mesh, pos: mesh.position, loot: rollLoot(0), used: false, rest }; BAGS.push(b); return b;
}
function flattenBag(b) { b.used = true; const m = b.mesh.userData.body; m.scale.y *= 0.35; m.scale.x *= 1.4; b.mesh.children[1].visible = false; b.mesh.children[2].visible = false; }

/* ---- NPC dog helpers ---- */
function steer(e, dt, tx, tz, speed, accel = 6) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.08) { e.speed = damp(e.speed, 0, accel, dt); return d; }
  const want = Math.atan2(dx, dz); e.yaw += angDiff(e.yaw, want) * Math.min(1, dt * 9);
  e.speed = damp(e.speed, Math.min(speed, d * 4 + 0.2), accel, dt);
  e.pos.x += Math.sin(e.yaw) * e.speed * dt; e.pos.z += Math.cos(e.yaw) * e.speed * dt;
  collide(e.pos, e.r, e.pos.y); return d;
}
function placeDog(e, dt) {
  const gy = groundAt(e.pos.x, e.pos.z, e.pos.y + 0.3, e.r); e.pos.y = damp(e.pos.y, gy, 14, dt);
  e.dog.root.position.copy(e.pos); e.dog.root.rotation.y = e.yaw;
}
const FRIEND_DEFS = [
  { id: 'gus', name: 'Old Gus', home: [1.4, -33.6], size: 1.3, look: { fur: 0x8d8f94, fur2: 0xd2d2d2, patch: 0x58595e, ear: 'half', size: 1.3, gray: true, eyePatch: true, scruff: 10, tail: 'long', socks: true, spots: 3 } },
  { id: 'pepper', name: 'Pepper', home: [10.6, 15.5], size: 1.02, look: { fur: 0x26262b, fur2: 0xf0f0f0, patch: 0x121214, ear: 'pointy', size: 1.02, tail: 'long', collar: 0xcc2a2a, scruff: 4 } },
  { id: 'biscuit', name: 'Biscuit', home: [-4.4, -14.6], size: 0.92, look: { fur: 0xe2ba6a, fur2: 0xf8ebc8, patch: 0xcb9c4a, ear: 'floppy', size: 0.92, tail: 'long', scruff: 2, bandana: 0x3a70c8 } },
  { id: 'brutus', name: 'Brutus', home: [14.2, -12.4], size: 1.85, look: { fur: 0x4b3b31, fur2: 0x93806c, patch: 0x2a2018, ear: 'half', size: 1.85, snout: 1.35, tail: 'stub', collar: 0x1a1a1a, studs: true, scruff: 12, chest: 1.2 } }
];
function spawnFriends() {
  FRIEND_DEFS.forEach(def => {
    const dog = makeDog(Object.assign({ variant: def.id }, def.look)), e = {
      kind: 'dog', id: def.id, name: def.name, dog, size: def.size, r: 0.3 * def.size, pos: new THREE.Vector3(def.home[0], 0, def.home[1]), home: new THREE.Vector3(def.home[0], 0, def.home[1]),
      yaw: rnd(0, TAU), speed: 0, state: 'idle', timer: rnd(1, 4), trust: 0, friend: false, following: false, met: false, fear: 0, seen: 0, pose: 'stand', wag: 0.2, cool: 0, tx: def.home[0], tz: def.home[1], greeted: 0, lookYaw: 0, hp: 100,
      bubblePos() { return _tv.set(this.pos.x, this.pos.y + 0.75 * this.size, this.pos.z); }
    };
    if (def.id === 'gus') { e.met = false; e.pose = 'lie'; e.yaw = -PI / 2; }
    dog.root.position.copy(e.pos); scene.add(dog.root); FRIENDS.push(e);
  });
  RIVAL = FRIENDS.find(f => f.id === 'brutus');
}
function updateFriends(dt) {
  const px = P.pos.x, pz = P.pos.z;
  FRIENDS.forEach(e => {
    e.cool -= dt; e.timer -= dt; e.seen = Math.max(0, e.seen - dt);
    const pd = Math.hypot(px - e.pos.x, pz - e.pos.z); let pose = 'stand', speed = 0, mood = '', pant = false, bark = false, scared = false;
    const flashDanger = CATCHER.active && CATCHER.state === 'chase';
    if (e.id === 'gus') {
      pose = G.sleeping ? 'sleep' : (pd < 6 ? 'sit' : 'lie'); e.lookYaw = pd < 8 ? clamp(angDiff(e.yaw, Math.atan2(px - e.pos.x, pz - e.pos.z)), -0.8, 0.8) : 0; e.wag = pd < 6 ? 0.6 : 0.1;
      if (pd < 7 && pd > 2 && G.sleeping === false) e.yaw += angDiff(e.yaw, Math.atan2(px - e.pos.x, pz - e.pos.z)) * Math.min(1, dt * 2);
    } else if (e.id === 'brutus') { speed = updateBrutus(e, dt, pd); pose = e.pose; }
    else if (e.following && e.friend) {
      const side = e.id === 'pepper' ? 1 : -1, back = 1.4 + (e.id === 'pepper' ? 0 : 0.6), tx = px - Math.sin(P.yaw) * back + Math.cos(P.yaw) * side * 0.9, tz = pz - Math.cos(P.yaw) * back - Math.sin(P.yaw) * side * 0.9;
      const d = Math.hypot(tx - e.pos.x, tz - e.pos.z), sp = d > 6 ? 6.2 : (P.running ? 5.2 : (P.speed > 0.4 ? 2.8 : 2.2));
      if (G.sleeping || (P.pose === 'lie' && pd < 3)) { steer(e, dt, px + side * 0.6, pz - 0.4, 1.6); pose = pd < 1.3 ? 'lie' : 'stand'; speed = e.speed; }
      else { if (d > 0.9) steer(e, dt, tx, tz, sp); else e.speed = damp(e.speed, 0, 8, dt); speed = e.speed; pose = e.speed < 0.2 && P.pose === 'sit' ? 'sit' : 'stand'; }
      e.wag = 0.7; pant = true; e.lookYaw = 0;
      if ((flashDanger || (RIVAL.state === 'chase')) && e.cool < 0) { e.cool = 6; say(e, 'Woof!', 1.5); Sfx.woof(1.1); bark = true; }
    } else if (e.id === 'biscuit') {
      const threat = pd < 7 && (P.speed > 3 || P.running) && !e.friend;
      if (threat) e.fear = Math.min(1, e.fear + dt * 3); else e.fear = Math.max(0, e.fear - dt * 0.4);
      scared = e.fear > 0.3 && !e.friend;
      if (scared) { const ax = e.pos.x - px, az = e.pos.z - pz, d = Math.hypot(ax, az) || 1; steer(e, dt, e.pos.x + ax / d * 3, e.pos.z + az / d * 3, 4.6); speed = e.speed; e.wag = 0; if (pd < 2) { e.tx = e.home.x; } }
      else if (!e.friend && pd < 4.2 && pd > 1.4 && (P.pose === 'crouch' || P.speed < 1.5)) { steer(e, dt, px, pz, 1.2); speed = e.speed; e.wag = 0.5; }
      else if (e.friend) { const hd = Math.hypot(e.home.x - e.pos.x, e.home.z - e.pos.z); if (!e.following && hd > 1.5 && pd > 6) steer(e, dt, e.home.x, e.home.z, 2); speed = e.speed; e.wag = 0.7; }
      else { if (Math.hypot(e.home.x - e.pos.x, e.home.z - e.pos.z) > 3) { steer(e, dt, e.home.x, e.home.z, 2.2); speed = e.speed; } pose = e.fear > 0.05 ? 'crouch' : (e.timer < 0 && e.timer > -3 ? 'sit' : 'stand'); if (e.timer < -6) e.timer = rnd(3, 8); e.wag = 0.1; }
      e.lookYaw = 0; mood = e.friend ? '' : 'sad'; if (scared) mood = 'sad';
    } else { // pepper idle: playful wander near Sam
      if (e.state === 'idle') { pose = 'stand'; e.wag = 0.8; if (e.timer < 0) { e.state = 'wander'; e.tx = e.home.x + rnd(-4, 4); e.tz = e.home.z + rnd(-3, 3); e.timer = rnd(3, 6); } if (pd < 9 && pd > 2.5) { steer(e, dt, px, pz, 3.2); speed = e.speed; } }
      else { const d = steer(e, dt, e.tx, e.tz, 2.8); speed = e.speed; if (d < 0.4 || e.timer < 0) { e.state = 'idle'; e.timer = rnd(2, 5); } }
      pant = true;
    }
    if (e.id !== 'gus' && e.id !== 'brutus') e.speed = speed;
    placeDog(e, dt);
    updateDog(e.dog, dt, { speed: e.id === 'gus' ? 0 : e.speed, pose: e.id === 'gus' ? pose : pose, wag: e.wag, scared, mood, look: e.lookYaw, run: e.speed > 3.2, bark: bark, mouth: pant ? 0.2 : 0, pant });
  });
}
function updateBrutus(e, dt, pd) {
  const bone = WORLD.bonePile, home = e.home, inYard = P.pos.x > 5.5 && P.pos.z > -18.5 && P.pos.z < -5.5, packN = (FRIENDS.filter(f => f.following && f.friend && Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) < 14).length);
  e.hitCool = (e.hitCool || 0) - dt; e.pose = 'stand'; let sp = 0;
  if (pd < 20) { if (e.seen < 0.1) e.seen = 4; }
  if (e.truce > 0) { e.truce -= dt; e.pose = 'lie'; e.wag = 0.5; e.speed = 0; e.state = 'guard'; if (pd < 4) { e.lookYaw = 0; } return 0; }
  if (e.state === 'guard') {
    e.wag = 0.05; const toP = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
    if (pd < 11 && pd > 5 && inYard) { e.yaw += angDiff(e.yaw, toP) * Math.min(1, dt * 4); e.pose = 'stand'; if (e.cool < 0) { e.cool = 3.2; Sfx.growl(); say(e, 'GRRRR…', 2, 'angry'); learn('brutus'); } }
    if (inYard && pd < 7 && packN < 2 && !P.hidden || (e.aggro > 0 && pd < 16 && packN < 2)) { e.state = 'chase'; Sfx.bigBark(); say(e, 'WOOF! WOOF!', 1.5, 'angry'); }
    else { const hd = Math.hypot(home.x - e.pos.x, home.z - e.pos.z); if (hd > 1.2) { steer(e, dt, home.x, home.z, 2.4); sp = e.speed; } else e.speed = damp(e.speed, 0, 6, dt); if (hd < 1.2) { e.pose = e.timer < 0 ? 'lie' : 'stand'; if (e.timer < -8) e.timer = rnd(3, 7); } }
    if (e.aggro > 0) e.aggro -= dt;
  } else if (e.state === 'chase') {
    e.wag = 0; const far = pd > 22 || (!inYard && pd > 12 && e.pos.x > 5.5 && Math.hypot(e.pos.x - home.x, e.pos.z - home.z) > 9) || packN >= 2 || P.hidden;
    steer(e, dt, P.pos.x, P.pos.z, 5.0, 10); sp = e.speed;
    if (pd < 1.0 * e.size && e.hitCool < 0 && P.pos.y < 0.8) { e.hitCool = 1.4; hurtPlayer(14, 'Brutus bit you!'); P.vel.x += Math.sin(e.yaw) * 3; P.vel.z += Math.cos(e.yaw) * 3; Sfx.yelp(); }
    if (far) { e.state = 'guard'; e.timer = 3; if (packN >= 2) { say(e, '…tch. Too many of you.', 2.4, 'angry'); learn('pack'); } }
  }
  return sp;
}
function giveToBrutus(item) {
  if (RIVAL.truce > 0) return false; RIVAL.truce = 140; RIVAL.state = 'guard'; RIVAL.aggro = 0; say(RIVAL, 'Hmph… not bad, pup.', 3); Sfx.eat(); achieve('truce'); learn('brutus'); G.score += 60; toast('🦴 Brutus accepts your gift', 'He\'ll leave you alone for a while.', 'good'); return true;
}

/* ---- humans ---- */
function spawnHuman(opts, x, z, ry, type, extra) {
  const hm = makeHuman(opts); hm.root.position.set(x, extra && extra.y || 0, z); hm.root.rotation.y = ry; scene.add(hm.root);
  const e = Object.assign({ kind: 'human', type, hm, pos: hm.root.position, yaw: ry, speed: 0, pose: 'stand', mood: 'neutral', cool: 0, vis: true, begCool: 0, fed: 0, bubbleOffset: 1.95 }, extra || {});
  e.bubblePos = function () { return _tv.set(this.pos.x, this.pos.y + this.bubbleOffset, this.pos.z); };
  HUMANS.push(e); return e;
}
const CUSTOMER_LINES = ['Mmm, this is delicious!', 'More wine?', 'Could you pass the salt?', 'What a lovely evening.', 'Did you see the game?', 'Check please!', 'Is that a puppy?', 'The rain is coming…'];
function spawnHumans() {
  // chefs
  const chefLook = [
    { shirt: 0xf2f2f2, apron: 0xe8e8e8, hat: 'chef', skin: 0xe2b48c, pants: 0x2a2a2a, mood: 'strict' },
    { shirt: 0xe8c040, apron: 0xb82a2a, hat: 'cap', skin: 0xc48a5c, pants: 0x2a3a5a, mood: 'kind', belly: 0.4 },
    { shirt: 0xf0f0f0, apron: 0x8a1a1a, hat: 'chef', skin: 0xf0c8a0, pants: 0x222222, mood: 'grumpy' },
    { shirt: 0xffffff, apron: 0xeeeeee, hat: 'chef', skin: 0xe0ac84, pants: 0x303030, mood: 'jolly', belly: 0.6, beard: false }
  ];
  WORLD.doors.forEach((d, i) => {
    const lk = chefLook[i], e = spawnHuman(lk, d.x - 0.5, d.z, PI / 2, 'chef', { mood: lk.mood, rest: i, door: d, state: 'inside', path: [], pi: 0, timer: rnd(30, 90), vis: false, bags: 0, carry: null });
    e.hm.root.visible = false; CHEFS.push(e);
  });
  // customers
  const skins = [0xf0c8a0, 0xd9a47c, 0xb07a52, 0x8a5a3a, 0xe8b890], shirts = [0x3f6fb5, 0xb54a4a, 0x4a9a6a, 0xc8a040, 0x7a4ab5, 0x2a2a3a, 0xe0e0e0];
  WORLD.tables.forEach((t, i) => {
    const angs = [0, 2.1, 4.2];
    for (let k = 0; k < 2; k++) {
      const a = angs[k] + i, cx2 = t.x + Math.cos(a) * 0.8, cz2 = t.z + Math.sin(a) * 0.8, face = -(a) - PI / 2;
      const e = spawnHuman({ skin: pick(skins), shirt: pick(shirts), pants: pick([0x2a2f3f, 0x4a3a2a, 0x1a1a22, 0x3a4a5a]), hair: pick([0x2b1d14, 0x6a4a2a, 0x111111, 0xb08a3a, 0xcccccc]), long: Math.random() < 0.4, hat: Math.random() < 0.15 ? 'cap' : null, belly: Math.random() < 0.3 ? 0.4 : 0 }, cx2 + Math.cos(a) * 0.12, cz2 + Math.sin(a) * 0.12, face, 'customer', { mood: pick(['kind', 'kind', 'neutral', 'neutral', 'meanie']), table: i, pose: 'sit', y: 0.0, lineT: rnd(3, 10), eatT: rnd(2, 6) });
      e.hm.root.visible = false; e.vis = false; CUSTOMERS.push(e);
    }
  });
  // vendor
  VENDOR = spawnHuman({ shirt: 0xd8c040, apron: 0xeeeeee, hat: 'cap', skin: 0xc48a5c, pants: 0x222a3a, belly: 0.3 }, WORLD.cart.x, WORLD.cart.z + 1.4, PI, 'vendor', { mood: 'kind', y: 0.15, pose: 'stand' }); VENDOR.hm.root.visible = false; VENDOR.vis = false;
  // Old Sam
  SAM = spawnHuman({ shirt: 0x5a5648, pants: 0x3a3a3a, hat: 'beanie', beard: true, skin: 0xcf9a78, hair: 0xbbbbbb, belly: 0.5, scale: 1.0, vest: 0x6a5a3a }, 13.9, 18.9, -PI / 2 - 0.3, 'sam', { mood: 'kind', pose: 'sit' });
  SAM.bubbleOffset = 1.35;
  // pedestrians
  for (let i = 0; i < 5; i++) {
    const near = i < 3, z = near ? 52.6 : 66.2, dir = i % 2 ? 1 : -1;
    const e = spawnHuman({ skin: pick(skins), shirt: pick(shirts), pants: pick([0x2a2f3f, 0x4a3a2a, 0x1a1a22]), hair: pick([0x2b1d14, 0x6a4a2a, 0x111111]), long: i % 2 === 0, hat: i === 3 ? 'beanie' : null }, rnd(-30, 30), z, dir > 0 ? PI / 2 : -PI / 2, 'ped', { mood: pick(['kind', 'neutral', 'neutral', 'meanie']), dir, z, y: 0.15, spd: rnd(1.1, 1.7), pose: 'stand', wait: 0 });
    PEDS.push(e);
  }
}
function humanSay(h, lines, dur = 3, cls = '') { say(h, pick(lines), dur, cls); }
function updateHumans(dt) {
  const t = G.t, lunch = t >= 11.5 && t < 14.7, dinner = t >= 17 && t < 22.7, open = lunch || dinner;
  CUSTOMERS.forEach(c => {
    const show = open && (c.table % 3 !== 0 || !lunch) && !(G.weather.rain > 0.6 && c.table % 2);
    if (show !== c.vis) { c.vis = show; c.hm.root.visible = show; }
    if (!c.vis) return; const pd = Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z);
    c.eatT -= dt; c.lineT -= dt; c.cool -= dt;
    updateHuman(c.hm, dt, 0, 'sit', { eat: (c.eatT % 6) < 2.4, look: pd < 4 ? clamp(angDiff(c.yaw, Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z)), -0.9, 0.9) : 0 });
    if (c.lineT < 0 && pd < 12) { c.lineT = rnd(8, 18); if (pd < 5 && c.mood === 'kind') humanSay(c, ['Aww, look at that puppy!', 'Hello, little one!', 'Poor thing…']); else if (c.mood === 'meanie' && pd < 5) humanSay(c, ['Ew, a stray!', 'Shoo! Go away!'], 2.6, 'angry'); else humanSay(c, CUSTOMER_LINES, 2.6); }
    if (c.mood === 'kind' && pd < 14 && Math.random() < dt * 0.012 && c.dropped !== G.day + ':' + Math.floor(G.t)) { c.dropped = G.day + ':' + Math.floor(G.t); const a = Math.random() * TAU; spawnFood(pick(['crust', 'fries', 'bread', 'noodles']), c.pos.x + Math.cos(a) * 0.6, c.pos.z + Math.sin(a) * 0.6, 0, true); humanSay(c, ['Oops, dropped it!', 'Oh, my fries…', 'Whoops!'], 2); }
  });
  // vendor
  const vShow = t >= 10 && t < 23.5 && G.weather.rain < 0.8; if (vShow !== VENDOR.vis) { VENDOR.vis = vShow; VENDOR.hm.root.visible = vShow; } if (VENDOR.vis) updateHuman(VENDOR.hm, dt, 0, 'stand', { look: Math.sin(G.t * 40) * 0.3 });
  // Sam
  const sd = Math.hypot(P.pos.x - SAM.pos.x, P.pos.z - SAM.pos.z); updateHuman(SAM.hm, dt, 0, 'sit', { look: sd < 7 ? clamp(angDiff(SAM.yaw, Math.atan2(P.pos.x - SAM.pos.x, P.pos.z - SAM.pos.z)), -0.9, 0.9) : 0, eat: false });
  // pedestrians
  PEDS.forEach(p => {
    const show = t >= 7 && t < 23.2 && !(G.weather.rain > 0.5 && Math.random() < 0.0); if (show !== p.vis) { p.vis = show; p.hm.root.visible = show; } if (!p.vis) return;
    const pd = Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z);
    if (p.wait > 0) { p.wait -= dt; p.speed = damp(p.speed, 0, 8, dt); p.pose = 'stand'; } else { p.speed = damp(p.speed, p.spd, 3, dt); p.pos.x += p.dir * p.speed * dt; if (p.pos.x > 35) p.dir = -1; if (p.pos.x < -35) p.dir = 1; p.yaw = p.dir > 0 ? PI / 2 : -PI / 2; p.hm.root.rotation.y = p.yaw; }
    if (pd < 4 && p.wait <= 0 && Math.random() < dt * 0.6 && p.cool < 0) { p.cool = 14; p.wait = 3; p.yaw = Math.atan2(P.pos.x - p.pos.x, P.pos.z - p.pos.z); p.hm.root.rotation.y = p.yaw; humanSay(p, p.mood === 'meanie' ? ['Eww!', 'Get away, dirty dog!'] : ['Aww!', 'Hi there, buddy.', 'Where\'s your owner?'], 2.6, p.mood === 'meanie' ? 'angry' : ''); }
    p.cool -= dt; updateHuman(p.hm, dt, p.speed, 'stand', { look: 0 });
  });
}
/* chef schedule: after-lunch and closing trash runs + smoke breaks */
function chefStart(c, task) {
  c.state = 'out'; c.task = task; c.vis = true; c.hm.root.visible = true; Sfx.door(); c.pos.set(c.door.x - 0.4, 0.0, c.door.z); const d = WORLD.dumpsters.find(dd => dd.restaurant === c.rest);
  const dumpX = d.x + 1.1, dumpZ = d.z;
  c.path = task === 'trash' ? [[c.door.x + 0.6, c.door.z], [dumpX + 0.2, dumpZ - 0.4, 'dump'], [c.door.x + 0.5, c.door.z], [c.door.x - 0.4, c.door.z, 'in']] : [[c.door.x + 1.6, c.door.z + 0.6, 'smoke'], [c.door.x - 0.4, c.door.z, 'in']];
  c.pi = 0; c.wait = 0; c.carry = task === 'trash'; c.pose = task === 'trash' ? 'carry' : 'stand';
  if (task === 'trash') { c.bagMesh = makeBag(0x1a1a1a); c.bagMesh.scale.setScalar(0.7); scene.add(c.bagMesh); }
  if (task === 'trash') G.trashAlert = { rest: c.rest, t: 12 };
}
function updateChefs(dt) {
  const t = G.t;
  CHEFS.forEach((c, i) => {
    if (c.state === 'inside') {
      c.timer -= dt; const trashTimes = [14.4, 21.4, 22.9], key = G.day + ':' + i;
      const due = trashTimes.find(tt => Math.abs(t - (tt + i * 0.15)) < 0.08 && c.lastRun !== key + ':' + tt);
      if (due !== undefined) { c.lastRun = key + ':' + due; chefStart(c, 'trash'); }
      else if (c.timer < 0 && t > 11 && t < 23.5) { c.timer = rnd(70, 150); if (Math.random() < 0.55 && !G.sleeping) chefStart(c, 'smoke'); }
      return;
    }
    const wp = c.path[c.pi]; if (!wp) { c.state = 'inside'; c.hm.root.visible = false; if (c.bagMesh) { scene.remove(c.bagMesh); c.bagMesh = null; } return; }
    const dx = wp[0] - c.pos.x, dz = wp[1] - c.pos.z, d = Math.hypot(dx, dz);
    if (c.wait > 0) { c.wait -= dt; c.speed = damp(c.speed, 0, 8, dt); }
    else if (d < 0.25) {
      if (wp[2] === 'dump') { c.wait = 1.4; c.carry = false; c.pose = 'stand'; Sfx.clatter(); const dd = WORLD.dumpsters.find(q => q.restaurant === c.rest); dd.stock = 3; dd.cool = 0; const n = rint(1, 2); for (let k = 0; k < n; k++) { const a = spawnBag(dd.x + 1.0 + rnd(-0.2, 0.5), dd.z + rnd(-1.4, 1.4), c.rest); } if (c.bagMesh) { scene.remove(c.bagMesh); c.bagMesh = null; } learn('timing'); if (c.mood === 'kind' || c.mood === 'jolly') { spawnFood(pick(['crust', 'noodles', 'burger', 'wing']), c.pos.x + 0.8, c.pos.z + 0.3, 0, true); humanSay(c, ['Leftovers for the strays!', 'Here, take it.'], 2.4); } }
      if (wp[2] === 'smoke') { c.wait = rnd(12, 24); c.pose = 'stand'; humanSay(c, ['Ahh, break time.', '*stretches*', 'Slow night…'], 3); }
      c.pi++; if (c.pi >= c.path.length) { c.state = 'inside'; c.hm.root.visible = false; if (c.bagMesh) { scene.remove(c.bagMesh); c.bagMesh = null; } c.timer = rnd(60, 140); return; }
    } else { c.yaw = Math.atan2(dx, dz); c.speed = damp(c.speed, 1.5, 6, dt); c.pos.x += Math.sin(c.yaw) * c.speed * dt; c.pos.z += Math.cos(c.yaw) * c.speed * dt; c.hm.root.rotation.y = c.yaw; }
    if (c.bagMesh) c.bagMesh.position.set(c.pos.x + Math.sin(c.yaw) * 0.4, 0.55, c.pos.z + Math.cos(c.yaw) * 0.4);
    const pd = Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z); c.cool -= dt;
    if (pd < 4.5 && c.cool < 0 && !P.hidden && (c.mood === 'grumpy' || c.mood === 'strict') && P.pose !== 'beg') { c.cool = 5; humanSay(c, ['Get lost, mutt!', 'Shoo! Scram!', 'Not my problem, go on!'], 2.4, 'angry'); const a = Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z); P.vel.x += Math.sin(a) * 4; P.vel.z += Math.cos(a) * 4; Sfx.door(); }
    updateHuman(c.hm, dt, c.speed, c.pose, { look: pd < 5 ? clamp(angDiff(c.yaw, Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z)), -0.9, 0.9) : 0 });
  });
}
/* beg logic: returns {ok, line} */
function begFrom(h) {
  if (h.begCool > G.clock) return { ok: false, line: h.type === 'sam' ? 'Easy there, I just gave you some.' : 'Not now.', soft: true };
  h.begCool = G.clock + 60;
  const charm = G.skills.charm.lv, hungry = G.hunger < 45 ? 0.1 : 0, base = { kind: 0.5, jolly: 0.55, neutral: 0.28, strict: 0.18, grumpy: 0.08, meanie: 0.0 }[h.mood] || 0.25;
  const p = clamp(base + charm * 0.07 + hungry + (G.weather.rain > 0.3 ? 0.1 : 0) - (G.t > 22 || G.t < 6 ? 0.08 : 0), 0, 0.92);
  if (Math.random() < p) return { ok: true, line: pick(['Aww, here you go, little one!', 'Poor baby, have some.', 'Alright, you earned it.', 'Don\'t tell my wife… here.']) };
  return { ok: false, line: h.mood === 'meanie' || h.mood === 'grumpy' ? pick(['Shoo! Go on!', 'Ew, get away from my table!', 'No handouts!']) : pick(['Sorry, pal, nothing today.', 'I\'ve got nothing, sweetheart.', 'Maybe next time.']), angry: h.mood === 'meanie' || h.mood === 'grumpy' };
}

/* ---- animal control ---- */
function spawnCatcher() {
  const hm = makeHuman({ skin: 0xc89a78, shirt: 0x2a3a5a, pants: 0x22262e, vest: 0xe08a1a, hat: 'cap', belly: 0.2, scale: 1.05 }); scene.add(hm.root);
  // net pole
  const pole = new THREE.Group(); const pm = mat(0x888888, 0.4, 0.7); limb(pole, pm, 0.02, 0.02, 1.9, 0, 0, 0, [PI / 2, 0, 0]); pole.position.set(0.2, 0.6, 0.9); hm.torso.add(pole);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.015, 6, 16), pm); ring.position.set(0, 0, 0.95); pole.add(ring);
  const net = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xdddddd, wireframe: true, transparent: true, opacity: 0.6 })); net.rotation.x = -PI / 2; net.position.set(0, 0, 1.2); pole.add(net);
  // flashlight cone
  const cg = new THREE.ConeGeometry(3.2, 15, 18, 1, true); cg.translate(0, -7.5, 0); const cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); cone.rotation.x = -PI / 2; cone.position.set(0.18, 0.55, 0.3); hm.torso.add(cone);
  const e = {
    kind: 'catcher', hm, pos: hm.root.position, yaw: 0, speed: 0, active: false, state: 'off', alert: 0, seen: 0, pi: 0, path: [], wait: 0, cone, coneBase: 0.1, scanT: 0, caught: 0, cool: 0, investigating: null,
    bubblePos() { return _tv.set(this.pos.x, this.pos.y + 2.1, this.pos.z); }
  };
  hm.root.visible = false; VAN = makeVan(); VAN.position.set(-60, 0, 57); scene.add(VAN); VAN.visible = false; e.van = { m: VAN, state: 'off', x: -60, speed: 0, beac: 0 };
  CATCHER = e; return e;
}
function catcherStart() {
  const c = CATCHER; if (c.active) return; c.active = true; c.state = 'drive'; c.van.state = 'drive'; c.van.m.visible = true; c.van.x = -55; c.van.m.position.set(c.van.x, 0, 56.5); c.van.m.rotation.y = 0; c.alert = 0; c.seen = 0;
  Sfx.siren(); learn_hint_van();
}
function learn_hint_van() { think('A van… the Animal Control man. I should hide.', 4.5); G.flags.vanSeen = true; }
function catcherPath(rev) {
  const p = [[7, 50.5], [0, 42], [0.6, 30], [-0.6, 14], [0.6, 0], [-0.6, -14], [0.6, -26], [0, -33.5]]; return rev ? p.slice().reverse().concat([[8, 50.5]]) : p;
}
function updateCatcher(dt) {
  const c = CATCHER, v = c.van; if (!c.active) return;
  if (v.state === 'drive') { v.x += 10 * dt; v.m.position.x = v.x; if (v.x > 12) { v.state = 'parked'; c.state = 'exit'; c.hm.root.visible = true; c.pos.set(v.x + 1, 0.15, 53.4); c.path = catcherPath(false); c.pi = 0; Sfx.door(); } }
  if (v.state === 'leave') { v.x += 11 * dt; v.m.position.x = v.x; if (v.x > 60) { v.state = 'off'; v.m.visible = false; c.active = false; c.state = 'off'; } }
  v.beac += dt; const on = (Math.floor(v.beac * 3) % 2) === 0; if (v.m.userData.b1) { v.m.userData.b1.material.emissiveIntensity = on ? 2 : 0.1; v.m.userData.b2.material.emissiveIntensity = on ? 0.1 : 2; }
  if (c.state === 'off' || c.state === 'drive') return;
  const pd = Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z); c.cool -= dt;
  // vision
  let seesP = false;
  if (c.state !== 'caught') {
    const toP = Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z), da = Math.abs(angDiff(c.yaw + c.scanLook || c.yaw, toP)), stealth = 1 - (G.skills.stealth.lv - 1) * 0.07;
    let range = 16 * stealth * (P.pose === 'crouch' || P.pose === 'lie' ? 0.45 : 1) * (P.running ? 1.3 : 1); if (P.hidden) range = 2.4; if (P.speed < 0.3 && P.pose !== 'stand') range *= 0.8;
    if (pd < range && da < 0.72 && lineClear(c.pos, P.pos)) seesP = true; if (pd < 2.2 && !P.hidden) seesP = true;
    if (seesP) c.alert = Math.min(1, c.alert + dt * (pd < 6 ? 1.8 : 0.9)); else c.alert = Math.max(0, c.alert - dt * 0.35);
    if (c.alert > 0.2) c.seen = 3; else c.seen = Math.max(0, c.seen - dt);
    if (c.alert >= 1 && c.state !== 'chase') { c.state = 'chase'; say(c, 'Hey! Come here, pup!', 2.5, 'angry'); Sfx.horn(); learn('hide'); }
    if (c.alert > 0.35 && c.state === 'patrol' && !G.flags.warnedAlert) { G.flags.warnedAlert = 1; think('He sees me!! Hide!', 3); }
    if (c.state === 'chase' && !seesP && c.alert <= 0.05 && pd > 8) { c.state = 'patrol'; c.pi = Math.max(0, c.pi - 1); say(c, 'Where did it go…', 2.5); }
    G.alertLevel = Math.max(G.alertLevel * 0, c.alert);
  }
  let sp = 0, look = 0;
  if (c.state === 'exit') { c.state = 'patrol'; }
  if (c.state === 'patrol' || c.state === 'return') {
    const wp = c.path[c.pi]; if (!wp) { if (c.state === 'patrol') { c.state = 'scan'; c.wait = 7; c.scanT = 0; } else { c.state = 'enter'; } }
    else {
      const dx = wp[0] - c.pos.x, dz = wp[1] - c.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.6) c.pi++; else { c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 4); sp = c.state === 'return' ? 2.4 : 1.7; }
      look = Math.sin(G.clock * 0.9) * 0.55;
    }
  }
  if (c.state === 'scan') { c.wait -= dt; c.scanT += dt; look = Math.sin(c.scanT * 1.1) * 1.0; if (c.wait <= 0) { c.state = 'return'; c.path = catcherPath(true); c.pi = 0; say(c, 'Nothing here… heading out.', 2.5); } }
  if (c.state === 'enter') { const dx = c.van.x + 1 - c.pos.x, dz = 53.4 - c.pos.z, d = Math.hypot(dx, dz); c.yaw = Math.atan2(dx, dz); sp = 2.4; if (d < 0.8) { c.state = 'off2'; c.hm.root.visible = false; c.van.state = 'leave'; Sfx.door(); c.alert = 0; } }
  if (c.state === 'chase') {
    const dx = P.pos.x - c.pos.x, dz = P.pos.z - c.pos.z, d = Math.hypot(dx, dz); c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); sp = 4.1 + G.day * 0.05; look = 0;
    if (d < 1.5 && !G.caught) { catchPlayer(); c.state = 'patrol'; c.alert = 0; c.pi = Math.max(0, c.pi - 2); }
  }
  c.speed = damp(c.speed, sp, 5, dt); c.pos.x += Math.sin(c.yaw) * c.speed * dt; c.pos.z += Math.cos(c.yaw) * c.speed * dt;
  if (c.state !== 'off2') collide(c.pos, 0.4, 1);
  c.hm.root.rotation.y = c.yaw; c.scanLook = look; c.hm.head.rotation.y = look * 0.6; c.cone.rotation.y = look * 0.5;
  updateHuman(c.hm, dt, c.speed, 'carry', {});
  const fl = WORLD.lights.flash; fl.intensity = c.hm.root.visible ? 2.4 : 0; fl.position.set(c.pos.x, 1.45, c.pos.z); const ang = c.yaw + look * 0.5; fl.target.position.set(c.pos.x + Math.sin(ang) * 8, 0.3, c.pos.z + Math.cos(ang) * 8); fl.target.updateMatrixWorld();
  c.cone.visible = c.hm.root.visible; c.cone.material.opacity = 0.07 + c.alert * 0.1;
}
function lineClear(a, b) { // coarse: sample points against tall colliders
  const n = 8; for (let i = 1; i < n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n); for (const c of WORLD.colliders) { if (c.top > 1.3 && c.top < 6 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return false; } } return true;
}

/* ---- critters ---- */
function spawnCritters() {
  for (let i = 0; i < 9; i++) {
    const r = makeRat(), s = WORLD.bagSpots[(i * 3) % WORLD.bagSpots.length]; const hx = s[0] + rnd(-2, 2), hz = s[1] + rnd(-2, 2);
    r.root.position.set(clamp(hx, -5, 5), 0, hz); scene.add(r.root); RATS.push({ kind: 'rat', m: r, pos: r.root.position, yaw: rnd(0, TAU), speed: 0, home: new THREE.Vector3(hx, 0, hz), state: 'idle', timer: rnd(1, 4), hidden: 0, tx: hx, tz: hz });
  }
  for (let i = 0; i < 9; i++) {
    const b = makePigeon(); const x = rnd(-30, 30), z = rnd(44, 52); b.root.position.set(x, 0.15, z); scene.add(b.root);
    BIRDS.push({ kind: 'bird', m: b, pos: b.root.position, home: new THREE.Vector3(x, 0, z), state: 'ground', t: rnd(0, 3), yaw: rnd(0, TAU), vy: 0, fly: 0, tx: x, tz: z, ph: rnd(0, 6) });
  }
  const cat = makeCat(); cat.root.position.set(4.3, 1.08, 37.4); cat.root.rotation.y = -PI / 2; scene.add(cat.root);
  CAT = { kind: 'cat', m: cat, pos: cat.root.position, state: 'sit', t: 0, met: false, cool: 0, yaw: -PI / 2, bubblePos() { return _tv.set(this.pos.x, this.pos.y + 0.7, this.pos.z); } };
}
function updateCritters(dt) {
  const px = P.pos.x, pz = P.pos.z;
  RATS.forEach(r => {
    r.timer -= dt; const pd = Math.hypot(px - r.pos.x, pz - r.pos.z), scare = (P.running ? 5.5 : (P.pose === 'crouch' ? 2.2 : 3.6)) * (1 - (G.skills.stealth.lv - 1) * 0.04);
    if (r.hidden > 0) { r.hidden -= dt; r.m.root.visible = false; if (r.hidden <= 0) { r.m.root.visible = true; r.pos.set(r.home.x, 0, r.home.z); r.state = 'idle'; } return; }
    if (r.state === 'idle') { r.speed = damp(r.speed, 0, 8, dt); if (pd < scare) { r.state = 'flee'; r.timer = 2.5; Sfx.squeak(); } else if (r.timer < 0) { r.state = 'wander'; r.tx = r.home.x + rnd(-2.5, 2.5); r.tz = r.home.z + rnd(-2.5, 2.5); r.timer = rnd(1, 3); } }
    if (r.state === 'wander') { const d = Math.hypot(r.tx - r.pos.x, r.tz - r.pos.z); r.yaw += angDiff(r.yaw, Math.atan2(r.tx - r.pos.x, r.tz - r.pos.z)) * Math.min(1, dt * 10); r.speed = damp(r.speed, 1.3, 8, dt); if (d < 0.2 || r.timer < 0) { r.state = 'idle'; r.timer = rnd(1, 4); } if (pd < scare) { r.state = 'flee'; r.timer = 2.5; Sfx.squeak(); } }
    if (r.state === 'flee') { const ax = r.pos.x - px, az = r.pos.z - pz, d = Math.hypot(ax, az) || 1; const want = Math.atan2(ax / d + (r.home.x - r.pos.x) * 0.05, az / d + (r.home.z - r.pos.z) * 0.05); r.yaw += angDiff(r.yaw, want) * Math.min(1, dt * 12); r.speed = damp(r.speed, 4.8, 12, dt); if (pd > scare + 3 || r.timer < 0) { r.state = 'idle'; r.timer = 2; } }
    r.pos.x += Math.sin(r.yaw) * r.speed * dt; r.pos.z += Math.cos(r.yaw) * r.speed * dt; collide(r.pos, 0.1, 0);
    r.m.root.rotation.y = r.yaw; r.m.legs.forEach((l, i) => l.position.z = 0.02 + Math.sin(G.clock * 30 + i * 3) * 0.03 * Math.min(1, r.speed)); r.m.tail.rotation.z = Math.sin(G.clock * 8) * 0.2 * (r.speed + 0.2);
    if (r.speed > 3.5 && Math.hypot(r.pos.x - r.home.x, r.pos.z - r.home.z) < 1.0 && r.state === 'flee' && pd > 2) { r.hidden = rnd(10, 22); }
    if (r.m.anim) r.m.anim(dt, r.speed);
  });
  BIRDS.forEach(b => {
    if (b.m.anim) { const mv = Math.hypot(b.pos.x - (b._px === undefined ? b.pos.x : b._px), b.pos.z - (b._pz === undefined ? b.pos.z : b._pz)) / Math.max(dt, 0.001); b._px = b.pos.x; b._pz = b.pos.z; b.m.flying = b.state === 'fly'; b.m.anim(dt, mv); }
    const pd = Math.hypot(px - b.pos.x, pz - b.pos.z); b.t -= dt;
    if (b.state === 'ground') {
      b.m.root.position.y = 0.15; b.m.root.rotation.x = Math.max(0, Math.sin(G.clock * 6 + b.ph)) * 0.5 * (b.t < 1 ? 1 : 0);
      if (b.t < 0) { b.t = rnd(1, 4); b.tx = b.home.x + rnd(-3, 3); b.tz = b.home.z + rnd(-2, 2); } const d = Math.hypot(b.tx - b.pos.x, b.tz - b.pos.z); if (d > 0.1) { b.yaw += angDiff(b.yaw, Math.atan2(b.tx - b.pos.x, b.tz - b.pos.z)) * Math.min(1, dt * 8); b.pos.x += Math.sin(b.yaw) * 0.6 * dt; b.pos.z += Math.cos(b.yaw) * 0.6 * dt; b.m.root.rotation.y = b.yaw; }
      if (pd < (P.running ? 6 : 3) || (G.barkT > 0 && pd < 12)) { b.state = 'fly'; b.fly = 0; b.vy = 3.5; b.flyDir = Math.atan2(b.pos.x - px, b.pos.z - pz) + rnd(-0.6, 0.6); Sfx.coo(); }
    } else {
      b.fly += dt; b.vy -= 2.2 * dt * (b.fly > 0.5 ? 1 : 0.2); b.pos.y += b.vy * dt; b.pos.x += Math.sin(b.flyDir) * 4 * dt; b.pos.z += Math.cos(b.flyDir) * 4 * dt; b.yaw = b.flyDir; b.m.root.rotation.y = b.yaw; b.m.root.rotation.x = -0.3;
      b.m.wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * Math.sin(G.clock * 40) * 0.9);
      if (b.pos.y <= 0.15 && b.fly > 0.5) { b.pos.y = 0.15; b.state = 'ground'; b.m.wings.forEach(w => w.rotation.z = 0); b.home.set(clamp(b.pos.x, -33, 33), 0, clamp(b.pos.z, 43, 52)); b.pos.x = b.home.x; b.pos.z = b.home.z; b.t = 2; b.m.root.rotation.x = 0; }
    }
  });
  // cat
  const cd = Math.hypot(px - CAT.pos.x, pz - CAT.pos.z), c = CAT; c.cool -= dt;
  c.m.tail.rotation.z = Math.sin(G.clock * 1.5) * 0.3; c.m.head.rotation.y = cd < 8 ? clamp(angDiff(c.yaw, Math.atan2(px - c.pos.x, pz - c.pos.z)), -1, 1) * 0.8 : 0;
  if (cd < 2.8 && P.running && c.cool < 0) { c.cool = 8; Sfx.hiss(); say(c, 'HSSSS!', 1.6, 'angry'); }
  if (CAT.m.anim) CAT.m.anim(dt, 0);
  CAT.m.root.visible = !(G.weather.rain > 0.6 && !isSheltered(c.pos.x, c.pos.z) && false);
}
/* ---- cars ---- */
const CAR_COLORS = [0xb02a2a, 0x2a4ab0, 0xd0d0d0, 0x202228, 0xd09a22, 0x3a8a5a, 0x7a2a8a];
function updateCars(dt) {
  G.carT -= dt; const busy = G.t > 7 && G.t < 22 ? 1 : 0.35;
  if (G.carT < 0 && CARS.filter(c => c.on).length < 5) {
    G.carT = rnd(2.2, 6.5) / busy; let c = CARS.find(q => !q.on); if (!c) { const m = makeCar(pick(CAR_COLORS)); scene.add(m); c = { m, on: false, passed: false }; CARS.push(c); }
    const lane = Math.random() < 0.5 ? 0 : 1; c.dir = lane === 0 ? 1 : -1; c.z = lane === 0 ? 56.6 : 60.8; c.x = -c.dir * 52; c.spd = rnd(8, 14); c.on = true; c.passed = false; c.hit = false; c.m.visible = true; c.m.rotation.y = c.dir > 0 ? 0 : PI; c.m.position.set(c.x, 0, c.z); c.m.traverse(o => { if (o.isMesh && o.userData && o.userData.body) o.material.color.copy(lin(pick(CAR_COLORS))); });
  }
  CARS.forEach(c => {
    if (!c.on) return; c.x += c.dir * c.spd * dt; c.m.position.x = c.x;
    const dx = c.x - P.pos.x, dz = c.z - P.pos.z;
    if (!c.passed && Math.abs(dx) < 6 && Math.abs(P.pos.z - 59) < 25) { c.passed = true; Sfx.carPass(Math.abs(dz) > 8); }
    if (Math.abs(dx) < 2.6 && Math.abs(dz) < 1.25 && !c.hit && P.pos.y < 1.2) { c.hit = true; hurtPlayer(32, 'Hit by a car!'); P.vel.z += (P.pos.z > c.z ? 1 : -1) * 6; P.vel.x += c.dir * 3; Sfx.yelp(); Sfx.horn(); learn('traffic'); }
    if (!c.honked && c.dir * (P.pos.x - c.x) > 0 && c.dir * (P.pos.x - c.x) < 14 && Math.abs(P.pos.z - c.z) < 1.6) { c.honked = true; Sfx.horn(); if (!G.flags.nearMiss) { G.flags.nearMiss = 1; learn('traffic'); } }
    if (Math.abs(c.x) > 55) { c.on = false; c.m.visible = false; c.honked = false; }
  });
}
/* ---- steam / fire / ambient fx ---- */
function updateFX(dt) {
  WORLD.vents.forEach(v => { v.acc = (v.acc || 0) + dt * (v.kind === 'warm' ? 7 : 4); while (v.acc > 1) { v.acc--; const s = WORLD.steam.find(q => q.life <= 0); if (!s) break; s.life = s.max = rnd(1.8, 3.2); s.s.visible = true; s.s.position.set(v.x + rnd(-0.15, 0.15), v.y, v.z + rnd(-0.15, 0.15)); s.vx = rnd(-0.1, 0.25); s.vy = rnd(0.5, 1.0); s.vz = rnd(-0.1, 0.1); s.s.scale.setScalar(0.4); } });
  WORLD.steam.forEach(s => { if (s.life <= 0) return; s.life -= dt; const k = 1 - s.life / s.max; s.s.position.x += s.vx * dt; s.s.position.y += s.vy * dt; s.s.position.z += s.vz * dt; s.s.scale.setScalar(0.4 + k * 1.6); s.s.material.opacity = Math.sin(k * PI) * 0.35 * (G.t > 6 && G.t < 19 ? 0.7 : 1); if (s.life <= 0) s.s.visible = false; });
  const B = WORLD.barrel; B.flames.forEach((f, i) => { const k = 1 + Math.sin(G.clock * (11 + i * 3) + i) * 0.18; f.scale.set(k * (1 - i * 0.1), 1 + Math.sin(G.clock * (9 + i * 2.3)) * 0.25, k * (1 - i * 0.1)); f.position.y = 1.0 + i * 0.05 + f.scale.y * 0.28; f.rotation.y += dt * 2; });
  WORLD.lights.barrel.intensity = (2.0 + Math.sin(G.clock * 17) * 0.35 + Math.sin(G.clock * 7.3) * 0.3) * 1.0; B.halo.material.opacity = 0.7 + Math.sin(G.clock * 13) * 0.12;
  const sp = B.sparks.geometry.attributes.position; for (let i = 0; i < 60; i++) { const v = B.sv[i]; let y = sp.getY(i) + v.vy * dt; let x = sp.getX(i) + v.vx * dt + Math.sin(G.clock * 3 + i) * 0.003, z = sp.getZ(i) + v.vz * dt; v.a -= dt; if (v.a < 0 || y > 4.5) { x = B.x + rnd(-0.15, 0.15); z = B.z + rnd(-0.15, 0.15); y = 1.0; v.a = rnd(0.8, 2.2); v.vy = rnd(0.5, 1.6); } sp.setXYZ(i, x, y, z); } sp.needsUpdate = true;
  WORLD.laundry.forEach(l => { l.g.rotation.x = Math.sin(G.clock * 1.4 + l.ph) * l.a; l.g.rotation.z = Math.sin(G.clock * 0.9 + l.ph) * l.a * 0.5; });
  WORLD.drips.forEach(d => { d.t += dt; const k = (d.t % 1.4) / 1.4; if (k < 0.8) { d.mesh.visible = true; d.mesh.position.set(d.x, d.y0 - k * k * 1.3 / 0.64, d.z); } else { d.mesh.visible = false; if (k > 0.8 && !d.sp && d.sp !== undefined) { } } if (k > 0.8 && !d.played) { d.played = true; if (Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 12) Sfx.tone(1400, 0.05, 'sine', 0.035, -500); } if (k < 0.1) d.played = false; });
  const mp = WORLD.mothPts.geometry.attributes.position; WORLD.moths.forEach((m, i) => { m.a += dt * m.s; mp.setXYZ(i, m.cx + Math.cos(m.a) * m.r, m.cy + Math.sin(m.a * 1.7) * 0.4, m.cz + Math.sin(m.a) * m.r); }); mp.needsUpdate = true; WORLD.mothPts.visible = G.t > 18.5 || G.t < 5.5;
}
