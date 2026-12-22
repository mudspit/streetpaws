'use strict';
/* ====================================================================
   Entities: food, bags, strays, humans, catcher, rats, cat, cars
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
const FOODS_ON = [], BAGS = [], FRIENDS = [], RATS = [], CARS = [], CHEFS = [], CUSTOMERS = [], PEDS = [];
let CAT = null, CATCHER = null, RIVAL = null, SAM = null, VENDOR = null;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) * 2.2);   // depth counts for more than it looks
const near = (a, b = P) => dist(a.x, a.y, b.x, b.y);
function inHide(x, y) { return WORLD.hides.find(h => x > h.x0 && x < h.x1 && y >= h.y0 - 5 && y < h.y1) || null; }
function isSheltered(x, y) { return WORLD.shelters.some(s => x > s[0] && x < s[1] && y >= s[2] - 5 && y < s[3]); }
function groundAt(x, y, z) { let g = 0; WORLD.platforms.forEach(p => { if (x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1 && z >= p.top - 22 && p.top > g) g = p.top; }); return g; }
/* push a position out of anything it is not high enough to stand on */
function collide(e, x0, y0) {
  WORLD.platforms.forEach(p => {
    if ((e.z || 0) >= p.top - 22 && !p.solid) return; if ((e.z || 0) >= p.top) return;
    if (e.x > p.x0 && e.x < p.x1 && e.y > p.y0 && e.y < p.y1) { if (x0 <= p.x0 || x0 >= p.x1) e.x = x0; else if (y0 <= p.y0 || y0 >= p.y1) e.y = y0; else e.y = p.y1; }
  });
  e.x = clamp(e.x, 40, WORLD.w - 40); e.y = clamp(e.y, BACK + 6, FRONT);
}

/* ---- food / bags ---- */
function spawnFood(key, x, y, z = 0, toss = false) {
  const f = { key, def: FOODS[key], x, y: clamp(y, BACK + 10, FRONT), z, age: 0, vz: toss ? 260 : 0, vx: toss ? rnd(-60, 60) : 0 };
  FOODS_ON.push(f); return f;
}
function removeFood(f) { const i = FOODS_ON.indexOf(f); if (i >= 0) FOODS_ON.splice(i, 1); }
function spawnBag(x, y, rest) { const b = { x, y, loot: rollLoot(0), used: false, rest }; BAGS.push(b); return b; }

/* ---- strays ---- */
const FRIEND_DEFS = [
  { id: 'gus', name: 'Old Gus', home: [430, 560], s: 0.82 },
  { id: 'pepper', name: 'Pepper', home: [3760, 590], s: 0.76 },
  { id: 'biscuit', name: 'Biscuit', home: [1990, 570], s: 0.72 },
  { id: 'brutus', name: 'Brutus', home: [6820, 590], s: 1.05 }
];
function spawnFriends() {
  FRIEND_DEFS.forEach(d => FRIENDS.push({
    id: d.id, name: d.name, s: d.s, x: d.home[0], y: d.home[1], z: 0, home: { x: d.home[0], y: d.home[1] }, face: d.id === 'gus' || d.id === 'brutus' ? -1 : 1, speed: 0, state: 'idle', timer: rnd(1, 4), trust: 0, friend: false, following: false, met: false, fear: 0, seen: 0, pose: 'stand', cool: 0, tx: d.home[0], ty: d.home[1],
    bubblePos() { return { x: this.x, y: this.y - 190 * this.s }; }
  }));
  RIVAL = FRIENDS.find(f => f.id === 'brutus');
}
function steer(e, dt, tx, ty, speed) {
  const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
  if (d < 6) { e.speed = damp(e.speed, 0, 8, dt); return d; }
  e.speed = damp(e.speed, Math.min(speed, d * 5 + 20), 7, dt); if (Math.abs(dx) > 8) e.face = dx > 0 ? 1 : -1;
  e.x += dx / d * e.speed * dt; e.y = clamp(e.y + dy / d * e.speed * dt, BACK + 6, FRONT); return d;
}
function updateFriends(dt) {
  FRIENDS.forEach(e => {
    e.cool -= dt; e.timer -= dt; e.seen = Math.max(0, e.seen - dt);
    const pd = near(e); e.pose = 'stand';
    if (e.id === 'gus') { e.pose = G.sleeping ? 'lie' : (pd < 400 ? 'sit' : 'lie'); e.face = P.x > e.x ? 1 : -1; e.speed = 0; }
    else if (e.id === 'brutus') updateBrutus(e, dt, pd);
    else if (e.following && e.friend) {
      const side = e.id === 'pepper' ? 1 : 2, tx = P.x - P.face * 110 * side, ty = clamp(P.y + (side === 1 ? 26 : -26), BACK + 10, FRONT);
      if (Math.abs(e.x - P.x) > 1100) e.x = P.x - P.face * 700;
      if (G.sleeping) { steer(e, dt, P.x + (side === 1 ? 90 : -90), P.y, 200); if (pd < 160) e.pose = 'lie'; }
      else { steer(e, dt, tx, ty, P.running ? 450 : 270); if (e.speed < 20 && P.pose === 'sit') e.pose = 'sit'; }
      if (((CATCHER.active && CATCHER.state === 'chase') || RIVAL.state === 'chase') && e.cool < 0) { e.cool = 6; say(e, 'Woof!', 1.5); Sfx.woof(1.1); }
    } else if (e.id === 'biscuit') {
      const threat = pd < 270 && P.running && !e.friend; e.fear = threat ? Math.min(1, e.fear + dt * 3) : Math.max(0, e.fear - dt * 0.4);
      if (e.fear > 0.3 && !e.friend) { steer(e, dt, clamp(e.x + (e.x >= P.x ? 200 : -200), 1500, 2500), e.y, 380); e.pose = e.speed < 40 ? 'lie' : 'stand'; }
      else if (!e.friend && pd < 240 && pd > 90 && (P.crouch || P.speed < 80)) steer(e, dt, P.x, P.y, 70);
      else if (Math.hypot(e.x - e.home.x, e.y - e.home.y) > 40 && pd > 300) steer(e, dt, e.home.x, e.home.y, 150);
      else { e.speed = damp(e.speed, 0, 8, dt); e.pose = e.timer < 0 && e.timer > -3 ? 'sit' : 'stand'; if (e.timer < -6) e.timer = rnd(3, 8); if (pd < 400) e.face = P.x > e.x ? 1 : -1; }
    } else if (e.friend) { steer(e, dt, e.x, e.y, 0); e.pose = 'sit'; }
    else {
      if (e.state === 'idle') { e.speed = damp(e.speed, 0, 8, dt); if (e.timer < 0) { e.state = 'wander'; e.tx = e.home.x + rnd(-160, 200); e.ty = rnd(560, 660); e.timer = rnd(3, 6); } if (pd < 420 && pd > 130) steer(e, dt, P.x, P.y, 210); }
      else { const d = steer(e, dt, e.tx, e.ty, 180); if (d < 20 || e.timer < 0) { e.state = 'idle'; e.timer = rnd(2, 5); } }
    }
    e.x = clamp(e.x, 60, WORLD.w - 60);
  });
}
function updateBrutus(e, dt, pd) {
  const inYard = P.x > WORLD.road.x1 + 20, packN = FRIENDS.filter(f => f.following && f.friend && Math.abs(f.x - e.x) < 700).length;
  e.hitCool = (e.hitCool || 0) - dt; if (pd < 1000 && e.seen < 0.1) e.seen = 4;
  if (e.truce > 0) { e.truce -= dt; e.pose = 'lie'; e.speed = 0; e.state = 'guard'; return; }
  if (e.state === 'guard') {
    if (inYard && pd < 620 && pd > 300) { e.face = P.x > e.x ? 1 : -1; if (e.cool < 0) { e.cool = 3.2; Sfx.growl(); say(e, 'GRRRR…', 2, 'angry'); learn('brutus'); } }
    if ((inYard && pd < 340 && packN < 2 && !P.hidden) || (e.aggro > 0 && pd < 800 && packN < 2)) { e.state = 'chase'; Sfx.bigBark(); say(e, 'WOOF! WOOF!', 1.5, 'angry'); }
    else if (Math.abs(e.x - e.home.x) > 40) steer(e, dt, e.home.x, e.home.y, 160); else { e.speed = 0; e.pose = e.timer < 0 ? 'lie' : 'stand'; if (e.timer < -8) e.timer = rnd(3, 7); }
    if (e.aggro > 0) e.aggro -= dt;
  } else {
    steer(e, dt, P.x, P.y, 345); if (pd < 95 && e.hitCool < 0 && P.z < 60) { e.hitCool = 1.4; hurtPlayer(14, 'Brutus bit you!'); P.vx += e.face * 500; Sfx.yelp(); }
    if (pd > 1100 || e.x < WORLD.road.x1 + 60 || packN >= 2 || P.hidden) { e.state = 'guard'; e.timer = 3; if (packN >= 2) { say(e, '…tch. Too many of you.', 2.4, 'angry'); learn('pack'); } }
  }
}
function giveToBrutus() { if (RIVAL.truce > 0) return false; RIVAL.truce = 140; RIVAL.state = 'guard'; RIVAL.aggro = 0; say(RIVAL, 'Hmph… not bad, pup.', 3); Sfx.eat(); achieve('truce'); learn('brutus'); G.score += 60; toast('🦴 Brutus accepts your gift', 'He\'ll leave you alone for a while.', 'good'); return true; }

/* ---- humans ---- */
function human(o, x, y, extra) {
  const e = Object.assign({ look: o, x, y, face: 1, speed: 0, pose: 'stand', mood: 'neutral', cool: 0, vis: true, begCool: 0, head: 225, bubblePos() { return { x: this.x, y: this.y - this.head }; } }, extra);
  return e;
}
const CUSTOMER_LINES = ['Mmm, this is delicious!', 'More juice?', 'Could you pass the salt?', 'What a lovely evening.', 'Did you see the game?', 'Check please!', 'Is that a puppy?', 'Looks like rain…'];
function spawnHumans() {
  const chefLook = [
    { shirt: '#f2f2f2', apron: '#e0e0e0', hat: 'chef', skin: '#e2b48c', pants: '#3a3a44' },
    { shirt: '#e8c040', apron: '#b82a2a', hat: 'cap', skin: '#c48a5c', pants: '#2a3a5a' },
    { shirt: '#f0f0f0', apron: '#8a1a1a', hat: 'chef', skin: '#f0c8a0', pants: '#333344', angry: true },
    { shirt: '#ffffff', apron: '#eeeeee', hat: 'chef', skin: '#e0ac84', pants: '#404048' }
  ], moods = ['strict', 'kind', 'grumpy', 'jolly'];
  WORLD.shops.slice(0, 4).forEach((s, i) => CHEFS.push(human(chefLook[i], s.door, BACK + 10, { type: 'chef', mood: moods[i], rest: i, state: 'inside', path: [], pi: 0, timer: rnd(30, 90), vis: false })));
  const skins = ['#f0c8a0', '#d9a47c', '#b07a52', '#8a5a3a', '#e8b890'], shirts = ['#3f6fb5', '#b54a4a', '#4a9a6a', '#c8a040', '#7a4ab5', '#4a4a62', '#e08ab0'], pants = ['#2f3448', '#5a4634', '#34323e', '#3a4a5a'], hairs = ['#3a2418', '#7a5430', '#1a1a1a', '#c49a40', '#cccccc'];
  const look = () => ({ skin: pick(skins), shirt: pick(shirts), pants: pick(pants), hair: pick(hairs), long: Math.random() < 0.4, scale: 0.98 });
  WORLD.tables.forEach((t, i) => [-1, 1].forEach(side => CUSTOMERS.push(human(look(), t.x + side * 84, t.y - 8, { type: 'customer', face: -side, table: i, mood: pick(['kind', 'kind', 'neutral', 'neutral', 'meanie']), pose: 'sit', vis: false, head: 215, lineT: rnd(3, 10), eatT: rnd(2, 6) }))));
  VENDOR = human({ shirt: '#d8c040', apron: '#eeeeee', hat: 'cap', hatColor: '#3f6fb5', skin: '#c48a5c', pants: '#2a3048' }, WORLD.cart.x + 96, 545, { type: 'vendor', mood: 'kind', face: -1, vis: false });
  SAM = human({}, 3540, 560, { type: 'sam', mood: 'kind', head: 225 });
  for (let i = 0; i < 3; i++) PEDS.push(human(look(), rnd(4450, 5550), i < 2 ? 660 : 510, { type: 'ped', mood: pick(['kind', 'neutral', 'neutral', 'meanie']), dir: i % 2 ? 1 : -1, spd: rnd(70, 110), wait: 0 }));
}
function humanSay(h, lines, dur = 3, cls = '') { say(h, pick(lines), dur, cls); }
function updateHumans(dt) {
  const t = G.t, lunch = t >= 11.5 && t < 14.7, open = lunch || (t >= 17 && t < 22.7);
  CUSTOMERS.forEach(c => {
    c.vis = open && (c.table !== 0 || !lunch) && !(G.weather.rain > 0.6 && c.table === 1); if (!c.vis) return;
    const pd = near(c); c.eatT -= dt; c.lineT -= dt; c.look.eat = ((c.eatT % 6) + 6) % 6 < 2.4;
    if (c.lineT < 0 && pd < 600) { c.lineT = rnd(8, 18); if (pd < 250 && c.mood === 'kind') humanSay(c, ['Aww, look at that puppy!', 'Hello, little one!', 'Poor thing…']); else if (c.mood === 'meanie' && pd < 250) humanSay(c, ['Ew, a stray!', 'Shoo! Go away!'], 2.6, 'angry'); else humanSay(c, CUSTOMER_LINES, 2.6); }
    const stamp = G.day + ':' + Math.floor(G.t);
    if (c.mood === 'kind' && pd < 600 && c.dropped !== stamp && Math.random() < dt * 0.012) { c.dropped = stamp; spawnFood(pick(['crust', 'fries', 'bread', 'noodles']), c.x + rnd(-60, 60), c.y + rnd(20, 60), 60, true); humanSay(c, ['Oops, dropped it!', 'Oh, my fries…', 'Whoops!'], 2); }
  });
  VENDOR.vis = t >= 10 && t < 23.5 && G.weather.rain < 0.8;
  PEDS.forEach(p => {
    p.vis = t >= 7 && t < 23.2; if (!p.vis) return; const pd = near(p);
    if (p.wait > 0) { p.wait -= dt; p.speed = 0; } else { p.speed = p.spd; p.x += p.dir * p.speed * dt; if (p.x > 5580) p.dir = -1; if (p.x < 4420) p.dir = 1; p.face = p.dir; }
    p.cool -= dt;
    if (pd < 220 && p.wait <= 0 && p.cool < 0 && Math.random() < dt * 0.6) { p.cool = 14; p.wait = 3; p.face = P.x > p.x ? 1 : -1; p.look.angry = p.mood === 'meanie'; humanSay(p, p.mood === 'meanie' ? ['Eww!', 'Get away, dirty dog!'] : ['Aww!', 'Hi there, buddy.', 'Where\'s your owner?'], 2.6, p.mood === 'meanie' ? 'angry' : ''); }
  });
}
function chefStart(c, task) {
  const s = WORLD.shops[c.rest], d = WORLD.dumpsters[c.rest]; c.state = 'out'; c.vis = true; Sfx.door(); c.x = s.door; c.y = BACK + 12;
  c.path = task === 'trash' ? [[s.door + 30, 580], [d.x - 110, 580, 'dump'], [s.door, BACK + 12, 'in']] : [[s.door + 90, 570, 'smoke'], [s.door, BACK + 12, 'in']];
  c.pi = 0; c.wait = 0; c.pose = task === 'trash' ? 'carry' : 'stand'; c.bag = task === 'trash';
  if (task === 'trash') G.trashAlert = { rest: c.rest, t: 12 };
}
function updateChefs(dt) {
  CHEFS.forEach((c, i) => {
    if (c.state === 'inside') {
      c.timer -= dt; const key = G.day + ':' + i, due = [14.4, 21.4, 22.9].find(tt => Math.abs(G.t - (tt + i * 0.15)) < 0.08 && c.lastRun !== key + ':' + tt);
      if (due !== undefined) { c.lastRun = key + ':' + due; chefStart(c, 'trash'); }
      else if (c.timer < 0 && G.t > 11 && G.t < 23.5) { c.timer = rnd(70, 150); if (Math.random() < 0.55 && !G.sleeping) chefStart(c, 'smoke'); }
      return;
    }
    const wp = c.path[c.pi]; if (!wp) { c.state = 'inside'; c.vis = false; return; }
    const d = Math.hypot(wp[0] - c.x, wp[1] - c.y);
    if (c.wait > 0) { c.wait -= dt; c.speed = 0; }
    else if (d < 12) {
      if (wp[2] === 'dump') { c.wait = 1.4; c.bag = false; c.pose = 'stand'; Sfx.clatter(); const dd = WORLD.dumpsters[c.rest]; dd.stock = 3; for (let k = 0, n = rint(1, 2); k < n; k++) spawnBag(dd.x - 130 - rnd(0, 120), rnd(525, 610), c.rest); learn('timing'); if (c.mood === 'kind' || c.mood === 'jolly') { spawnFood(pick(['crust', 'noodles', 'burger', 'wing']), c.x - 60, c.y + 30, 50, true); humanSay(c, ['Leftovers for the strays!', 'Here, take it.'], 2.4); } }
      if (wp[2] === 'smoke') { c.wait = rnd(12, 24); c.pose = 'stand'; humanSay(c, ['Ahh, break time.', '*stretches*', 'Slow night…'], 3); }
      c.pi++; if (c.pi >= c.path.length) { c.state = 'inside'; c.vis = false; c.timer = rnd(60, 140); return; }
    } else { c.speed = 150; c.face = wp[0] > c.x ? 1 : -1; c.x += (wp[0] - c.x) / d * c.speed * dt; c.y += (wp[1] - c.y) / d * c.speed * dt; }
    const pd = near(c); c.cool -= dt;
    if (pd < 220 && c.cool < 0 && !P.hidden && (c.mood === 'grumpy' || c.mood === 'strict') && P.pose !== 'beg') { c.cool = 5; c.face = P.x > c.x ? 1 : -1; humanSay(c, ['Get lost, mutt!', 'Shoo! Scram!', 'Not my problem, go on!'], 2.4, 'angry'); P.vx += (P.x > c.x ? 1 : -1) * 700; Sfx.door(); }
  });
}
function begFrom(h) {
  if (h.begCool > G.clock) return { ok: false, line: 'Not now.', soft: true };
  h.begCool = G.clock + 60;
  const base = { kind: 0.5, jolly: 0.55, neutral: 0.28, strict: 0.18, grumpy: 0.08, meanie: 0.0 }[h.mood];
  const p = clamp((base === undefined ? 0.25 : base) + G.skills.charm.lv * 0.07 + (G.hunger < 45 ? 0.1 : 0) + (G.weather.rain > 0.3 ? 0.1 : 0) - (G.t > 22 || G.t < 6 ? 0.08 : 0), 0, 0.92);
  if (Math.random() < p) return { ok: true, line: pick(['Aww, here you go, little one!', 'Poor baby, have some.', 'Alright, you earned it.', 'Don\'t tell anyone… here.']) };
  const rude = h.mood === 'meanie' || h.mood === 'grumpy';
  return { ok: false, angry: rude, line: rude ? pick(['Shoo! Go on!', 'Ew, get away from my table!', 'No handouts!']) : pick(['Sorry, pal, nothing today.', 'I\'ve got nothing, sweetheart.', 'Maybe next time.']) };
}

/* ---- animal control ---- */
function spawnCatcher() { CATCHER = { look: { skin: '#c89a78', shirt: '#2a3a5a', pants: '#2a2e38', vest: '#e08a1a', hat: 'cap', hatColor: '#2a3a5a', angry: true, scale: 1.05 }, x: 0, y: 590, face: -1, speed: 0, active: false, visible: false, state: 'off', alert: 0, seen: 0, wait: 0, van: { x: -600, y: 520, state: 'off', face: -1 }, bubblePos() { return { x: this.x, y: this.y - 245 }; } }; }
function catcherStart() {
  const c = CATCHER; if (c.active) return; const dir = P.x > WORLD.w / 2 ? 1 : -1;   // van arrives on one side of the pup
  c.dir = -dir; c.stop = clamp(P.x + dir * 1000, 260, WORLD.w - 260); c.far = clamp(P.x - dir * 700, 260, WORLD.w - 260);
  c.active = true; c.visible = false; c.state = 'drive'; c.alert = 0; c.van = { x: c.stop + dir * 800, y: BACK + 18, state: 'drive', face: -dir };
  Sfx.siren(); think('A van… the Animal Control man. I should hide.', 4.5); G.flags.vanSeen = true;
}
function updateCatcher(dt) {
  const c = CATCHER, v = c.van; if (!c.active) return;
  if (v.state === 'drive') { v.x += v.face * 520 * dt; if ((c.stop - v.x) * v.face <= 0) { v.x = c.stop; v.state = 'parked'; c.state = 'patrol'; c.visible = true; c.x = v.x + c.dir * 190; c.y = 600; c.face = c.dir; Sfx.door(); } }
  if (v.state === 'leave') { v.x += v.face * 560 * dt; if (Math.abs(v.x - c.stop) > 1300) { v.state = 'off'; c.active = false; c.state = 'off'; } }
  if (c.state === 'off' || c.state === 'drive' || c.state === 'gone') return;
  const dx = P.x - c.x, pd = near(c);
  let range = 440 * (1 - (G.skills.stealth.lv - 1) * 0.07) * (P.crouch ? 0.45 : 1) * (P.running ? 1.3 : 1); if (P.hidden) range = 40;
  const sees = !G.caught && ((pd < range && Math.sign(dx) === c.face) || (pd < 90 && !P.hidden));
  c.alert = sees ? Math.min(1, c.alert + dt * (pd < 220 ? 1.8 : 0.9)) : Math.max(0, c.alert - dt * 0.35);
  if (c.alert >= 1 && c.state !== 'chase') { c.state = 'chase'; say(c, 'Hey! Come here, pup!', 2.5, 'angry'); Sfx.horn(); learn('hide'); }
  if (c.alert > 0.35 && c.state === 'patrol' && !G.flags.warnedAlert) { G.flags.warnedAlert = 1; think('He sees me!! Hide!', 3); }
  if (c.state === 'chase' && !sees && c.alert <= 0.05) { c.state = 'patrol'; say(c, 'Where did it go…', 2.5); }
  const walkTo = (tx, sp) => { c.face = tx > c.x ? 1 : -1; c.speed = sp; c.x += c.face * sp * dt; return Math.abs(tx - c.x) < 14; };
  if (c.state === 'patrol') { if (walkTo(c.far, 150)) { c.state = 'scan'; c.wait = 7; } }
  else if (c.state === 'scan') { c.speed = 0; c.wait -= dt; c.face = Math.sin(c.wait * 1.8) > 0 ? 1 : -1; if (c.wait <= 0) { c.state = 'return'; say(c, 'Nothing here… heading out.', 2.5); } }
  else if (c.state === 'return') { if (walkTo(v.x, 200)) { c.state = 'gone'; c.visible = false; v.state = 'leave'; v.face = -v.face; Sfx.door(); } }
  else if (c.state === 'chase') { walkTo(P.x, 335 + G.day * 6); c.y = damp(c.y, P.y, 3, dt); if (Math.abs(P.x - c.x) < 75 && Math.abs(P.y - c.y) < 60 && !G.caught && !P.hidden) { catchPlayer(); c.state = 'patrol'; c.alert = 0; } }
}
function catcherLeave() { const c = CATCHER; if (!c.active) return; c.visible = false; c.state = 'gone'; c.alert = 0; c.van.state = 'leave'; c.stop = c.van.x; }

/* ---- rats, cat, cars ---- */
function spawnCritters() {
  [[980, 560], [2350, 540], [3230, 640], [6200, 620], [6900, 560]].forEach(p => RATS.push({ x: p[0], y: p[1], z: 0, home: p, face: 1, tx: p[0], ty: p[1], timer: 0, speed: 0, state: 'idle', hidden: 0 }));
  CAT = { x: 4265, y: 560, z: 0, face: -1, met: false, bubblePos() { return { x: this.x, y: this.y - 120 }; } };
}
function updateCritters(dt) {
  RATS.forEach(r => {
    if (r.hidden > 0) { r.hidden -= dt; if (r.hidden <= 0) { r.state = 'idle'; r.x = r.home[0]; r.y = r.home[1]; } return; }
    const pd = near(r); r.timer -= dt;
    if (pd < (P.crouch ? 80 : 210)) { r.tx = r.x + (r.x >= P.x ? 220 : -220); r.ty = rnd(520, 670); r.speed = 250; if (Math.random() < dt * 2) Sfx.squeak(); }
    else if (r.timer < 0) { r.timer = rnd(1, 4); r.tx = r.home[0] + rnd(-160, 160); r.ty = clamp(r.home[1] + rnd(-50, 50), 515, 680); r.speed = 80; }
    const dx = r.tx - r.x, dy = r.ty - r.y, d = Math.hypot(dx, dy); r.moving = d > 8; if (r.moving) { r.x += dx / d * r.speed * dt; r.y += dy / d * r.speed * dt; r.face = dx > 0 ? 1 : -1; } r.x = clamp(r.x, 60, WORLD.w - 60);
  });
  CAT.face = P.x > CAT.x ? 1 : -1;
}
function updateCars(dt) {
  G.carT -= dt; const R = WORLD.road;
  if (G.carT <= 0) { G.carT = rnd(2.6, 6) * (G.t > 23 || G.t < 5 ? 2.5 : 1); CARS.push({ x: rnd(R.x0 + 105, R.x1 - 105), y: 432, col: pick(['#f2b82e', '#4a8ae0', '#e5483f', '#6ac08a', '#b0a0d8']), van: Math.random() < 0.3, speed: rnd(190, 260), honked: false }); if (Math.abs(P.x - 5800) < 900) Sfx.carPass(Math.abs(P.x - 5800) > 400); }
  for (let i = CARS.length - 1; i >= 0; i--) {
    const c = CARS[i]; c.y += c.speed * dt;
    const onRoad = Math.abs(P.x - c.x) < 105;
    if (onRoad && !c.honked && c.y < P.y && c.y > P.y - 170) { c.honked = true; Sfx.horn(); }
    if (onRoad && Math.abs(c.y - P.y) < 24 && P.z < 80 && !(P.safeT > 0)) { P.safeT = 2; hurtPlayer(30, 'A car hit you!'); P.vx += (P.x < c.x ? -1 : 1) * 900; Sfx.yelp(); learn('traffic'); }
    if (c.y > 860) CARS.splice(i, 1);
  }
  if (P.x > R.x1 && G.lastSide === -1) learn('traffic'); G.lastSide = P.x < R.x0 ? -1 : P.x > R.x1 ? 1 : G.lastSide;
}
