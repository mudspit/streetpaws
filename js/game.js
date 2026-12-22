'use strict';
/* ====================================================================
   STREET PAWS — state, player, survival, interactions, loop (2D)
   ==================================================================== */
const canvas = $('c'), mainCtx = canvas.getContext('2d');
const G = {
  started: false, paused: false, over: false, talking: false, clock: 0, t: 17.7, day: 1, timeScale: 1, sleeping: false,
  hp: 100, hunger: 66, thirst: 52, warmth: 88, energy: 90, sick: 0, wet: 0, score: 0,
  weather: { rain: 0, target: 0, flash: 0, thunderAt: 0, windows: [] }, skills: { nose: { lv: 1, xp: 0 }, scav: { lv: 1, xp: 0 }, charm: { lv: 1, xp: 0 }, stealth: { lv: 1, xp: 0 }, stamina: { lv: 1, xp: 0 } },
  lessons: {}, ach: {}, flags: {}, carry: null, samTrust: 0, samDay: 0, carT: 3, sheltered: false, nearFire: false, packWarm: false, sniffing: false, caught: false,
  trashAlert: null, visits: [], hideT: 0, sniffT: 0, thoughtCD: 0, ended: false, deaths: 0
};
const F = G.flags;
const P = { x: 330, y: 600, z: 0, vx: 0, vy: 0, vz: 0, face: 1, speed: 0, onGround: true, running: false, crouch: false, pose: 'stand', action: null, hidden: false, sniff: false, still: 0, bark: 0, safeT: 0 };
const K = {}, Input = { mx: 0, my: 0 };
const view = { s: 1, w: 1280, h: 720, top: 0, cam: 0 };
let LASTT = performance.now();

/* ============ objectives ============ */
const OBJ = [
  { id: 'gus', t: 'Meet Old Gus', d: 'Walk over to the old dog by your den and press E to talk.', done: () => F.gus },
  { id: 'water', t: 'Find water', d: 'Drip… drip… There\'s a leaky tap by the ramen shop, to the right. Press E to drink.', done: () => F.drank },
  { id: 'sniff', t: 'Trust your nose', d: 'Hold Q to sniff. Green scent = fresh food, red = spoiled.', done: () => F.sniffed },
  { id: 'dig', t: 'Dig for dinner', d: 'Dig through the trash bags outside Nori\'s Ramen (press E). Sniff what falls out!', done: () => F.dug },
  { id: 'eat', t: 'Eat something safe', d: 'Eat something that smells fresh. Never gamble on red.', done: () => F.ate },
  { id: 'jump', t: 'Higher ground', d: 'Press Space to jump onto the crate, then up onto the dumpster for the best leftovers.', done: () => F.climbed },
  { id: 'beg', t: 'Puppy eyes', d: 'Head right to the plaza. Walk up to someone eating and press E to beg.', done: () => F.begged },
  { id: 'friend', t: 'Make a friend', d: 'Find another stray. Approach slowly (C to sneak) and share food (G).', done: () => friendCount() >= 1 },
  { id: 'hide', t: 'Hide from Animal Control', d: 'When the van comes at night, crouch (C) in your den, behind the crates or in the car wreck.', done: () => F.hid },
  { id: 'sleep', t: 'Survive the night', d: 'Keep warm: sleep in the den (E), sit by the fire barrel or snuggle with friends.', done: () => G.day >= 2 && G.t >= 6 && G.t < 12 },
  { id: 'free', t: 'Find your family', d: 'Befriend Pepper and Biscuit, earn Old Sam\'s trust, and make it to day 3.', done: () => endingReady() }
];
function currentObjective() { return OBJ.find(o => !o.done()); }
function friendCount() { return FRIENDS.filter(f => f.friend && f.id !== 'gus').length; }
function endingReady() { const p = FRIENDS.find(f => f.id === 'pepper'), b = FRIENDS.find(f => f.id === 'biscuit'); return G.day >= 3 && p.friend && b.friend && G.samTrust >= 3; }

/* ============ init ============ */
function init() {
  WORLD.dumpsters.forEach(d => d.stock = 3); WORLD.puddles.forEach(p => p.size = 0.25);
  spawnFriends(); spawnHumans(); spawnCatcher(); spawnCritters();
  WORLD.bagSpots.forEach((s, i) => { if (Math.random() < 0.85 || i < 4) spawnBag(s[0] + rnd(-10, 10), s[1], s[2]); });
  BAGS.slice(0, 2).forEach(b => b.loot = pick(['crust', 'noodles', 'burger'])); if (BAGS[2]) BAGS[2].loot = 'mold';
  spawnFood('ball', 3360, 650); spawnFood('stick', 3720, 670); spawnFood('ball', 2060, 660); spawnFood('stick', 6450, 600);
  setupInput(); renderSkills(); renderJournal(); planWeather(); planVisits();
  const b = $('startBtn'); b.disabled = false; b.textContent = 'Wake up 🐶';
  $('fade').style.opacity = 0; requestAnimationFrame(loop);
}

/* ============ input ============ */
function press(code) {
  if (!G.started || G.over || G.paused) return;
  if (UI.dlg) { if (code === 'KeyE' || code === 'Space' || code === 'Enter') nextLine(); return; }
  if (code === 'KeyE') doInteract(); if (code === 'KeyF') doBark(); if (code === 'KeyG') doGive(); if (code === 'KeyX') doEatCarry();
  if (code === 'KeyC') { P.crouch = !P.crouch; if (G.sleeping) wakeUp('You stretch and get up.'); }
  if (code === 'Space') doJump();
}
function setupInput() {
  addEventListener('resize', onResize); onResize();
  addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) { if (G.started) e.preventDefault(); }
    if (e.repeat) return; K[e.code] = true;
    if (!G.started || G.over) return;
    if (e.code === 'Tab') { if ($('journal').classList.contains('hidden')) openJournal(); else closeJournal(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
    if (e.code === 'KeyM') { toggleMute(); return; }
    press(e.code);
  });
  addEventListener('keyup', e => { K[e.code] = false; });
  addEventListener('blur', () => { for (const k in K) K[k] = false; });
  $('dialogue').addEventListener('click', () => nextLine());
  const joy = $('joy'), knob = $('joyKnob'); let jid = null, jc = null;
  const jmove = t => { const dx = clamp((t.clientX - jc.x) / 50, -1, 1), dy = clamp((t.clientY - jc.y) / 50, -1, 1), m = Math.hypot(dx, dy) || 1, k = Math.min(1, m); Input.mx = dx / m * k; Input.my = dy / m * k; knob.style.transform = `translate(${dx / m * k * 40}px,${dy / m * k * 40}px)`; };
  joy.addEventListener('touchstart', e => { const t = e.changedTouches[0]; jid = t.identifier; const r = joy.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; jmove(t); e.preventDefault(); }, { passive: false });
  joy.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === jid) jmove(t); e.preventDefault(); }, { passive: false });
  joy.addEventListener('touchend', () => { jid = null; Input.mx = Input.my = 0; knob.style.transform = ''; });
  document.querySelectorAll('#tbtns button').forEach(b => {
    const code = b.dataset.k;
    b.addEventListener('touchstart', e => { e.preventDefault(); if (K[code]) return; K[code] = true; press(code); }, { passive: false });
    b.addEventListener('touchend', e => { K[code] = false; e.preventDefault(); }, { passive: false });
  });
  if (matchMedia('(pointer: coarse)').matches) $('touch').classList.remove('hidden');
  $('startBtn').addEventListener('click', beginGame); $('jClose').addEventListener('click', closeJournal);
  $('resumeBtn').addEventListener('click', togglePause); $('muteBtn').addEventListener('click', toggleMute);
  $('retryBtn').addEventListener('click', respawn); $('keepBtn').addEventListener('click', () => { $('ending').classList.add('hidden'); G.paused = false; });
}
function onResize() {
  const d = Math.min(devicePixelRatio || 1, 2); canvas.width = innerWidth * d; canvas.height = innerHeight * d;
  view.s = Math.min(innerHeight / VH, innerWidth / (innerWidth < innerHeight ? 640 : 820)); view.w = innerWidth / view.s; view.h = innerHeight / view.s;
  view.top = VH - view.h + Math.max(0, view.h - VH) * 0.45;   // tall screens: lift the street above the thumbs
}
function toggleMute() { Sfx.setMute(!Sfx.muted); $('muteBtn').textContent = 'Sound: ' + (Sfx.muted ? 'Off' : 'On'); toast(Sfx.muted ? '🔇 Sound off' : '🔊 Sound on'); }
function togglePause() { if (UI.dlg) return; G.paused = !G.paused; $('pause').classList.toggle('hidden', !G.paused); }
function beginGame() {
  Sfx.init(); $('startBtn').blur(); $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); G.started = true; $('fade').style.opacity = 1; LASTT = performance.now();
  setTimeout(() => { fadeTo(0, 1500); think('Brrr… it\'s getting dark. My tummy hurts.', 5); }, 100);
  setTimeout(() => toast('🐾 Press E near Old Gus to talk', 'He\'s lying by your den.'), 3000);
}

/* ============ weather / visits ============ */
function planWeather() {
  G.weather.windows = G.day === 1 ? [[22.2, 25.6]] : (Math.random() < 0.55 ? [[rnd(13, 21), 0]] : []);
  G.weather.windows.forEach(w => { if (!w[1]) w[1] = w[0] + rnd(1.5, 3.5); });
}
function planVisits() {
  const base = (G.day - 1) * 24; if (G.day === 1) G.visits = [base + 23.5, base + 27.6]; else G.visits = [Math.random() < 0.75 ? base + rnd(22.6, 23.8) : 999, Math.random() < 0.7 ? base + 24 + rnd(2.0, 4.2) : 999].filter(x => x < 900);
}
const absTime = () => (G.day - 1) * 24 + G.t;
const nightF = () => clamp((skyAt(G.t).dark - 0.05) / 0.5, 0, 1);
function updateEnv(dt) {
  const W = G.weather; W.rain = damp(W.rain, W.target, 0.35, dt); W.flash = Math.max(0, W.flash - dt * 2.4);
  if (W.rain > 0.65) { W.thunderAt -= dt; if (W.thunderAt < 0) { W.thunderAt = rnd(14, 34); W.flash = 1; setTimeout(() => Sfx.thunder(), rnd(300, 1400)); } }
  WORLD.puddles.forEach(p => p.size = clamp(p.size + (W.rain > 0.3 ? dt * 0.03 : -dt * 0.0015), 0.25, 1));
}

/* ============ player ============ */
function doJump() {
  if (G.sleeping) { wakeUp('You hop up.'); return; } if (P.action || G.talking) return;
  if (P.onGround && G.energy > 3) { P.vz = 540; P.onGround = false; P.crouch = false; G.energy -= 1.2; Sfx.tone(300, 0.1, 'sine', 0.05, 200); }
}
function doBark() {
  if (G.sleeping || P.bark > 0 || G.talking) return; P.bark = 0.45; Sfx.bark(1.25); say(P.mouth, 'Woof!', 0.9);
  const c = CATCHER;
  if (c.active && c.visible && Math.abs(c.x - P.x) < 900 && c.state !== 'chase') { c.alert = Math.min(1, c.alert + (P.hidden ? 0.25 : 0.55)); c.face = P.x > c.x ? 1 : -1; say(c, 'What was that?', 1.8); }
  if (Math.abs(RIVAL.x - P.x) < 650 && !(RIVAL.truce > 0)) RIVAL.aggro = 7;
  FRIENDS.forEach(f => { if (f.friend && f.id !== 'gus' && Math.abs(f.x - P.x) < 600) setTimeout(() => { Sfx.woof(rnd(0.8, 1)); say(f, 'Woof!', 1.2); }, 400); });
}
P.mouth = { bubblePos() { return { x: P.x + P.face * 30, y: P.y - P.z - 130 }; } };
function hurtPlayer(n, msg) {
  if (G.over || G.caught) return; P.pain = 1.1; G.hp = Math.max(0, G.hp - n); flashHurt(0.9); if (msg) toast('💢 ' + msg, '', 'bad'); Sfx.heart();
  if (G.sleeping) wakeUp(); P.action = null; setAction(null); if (G.hp <= 0) die(msg || 'The streets were too hard.');
}
function goHome() { P.x = 260; P.y = 590; P.z = P.vx = P.vy = P.vz = 0; view.cam = 0; }
function catchPlayer() {
  if (G.caught) return; G.caught = true; Sfx.net(); say(CATCHER, 'Gotcha!', 1.5, 'angry'); fadeTo(1, 900); P.action = null; setAction(null);
  setTimeout(() => {
    goHome(); G.hp = Math.max(8, G.hp - 22); G.hunger = Math.max(0, G.hunger - 14); G.thirst = Math.max(0, G.thirst - 12); G.t += 2; if (G.t >= 24) { G.t -= 24; newDay(); }
    if (G.carry) dropCarry(true); catcherLeave(); G.caught = false; fadeTo(0, 1500);
    toast('🥅 You wriggled free and bolted home', 'Lost some health and a few hours.', 'bad'); learn('hide'); achieve('escape'); G.score += 5; think('That was close… I need to hide next time.', 4.5);
  }, 1400);
}
function die(reason) {
  if (G.over) return; G.over = true; G.deaths++; fadeTo(0.4, 1200);
  const txt = reason.includes('car') ? 'A car came too fast.' : reason.includes('Brutus') ? 'Brutus was not in a sharing mood.' : G.hunger <= 0 ? 'Hunger got the best of you.' : G.thirst <= 0 ? 'You ran out of water.' : G.warmth <= 8 ? 'The cold was too much.' : reason;
  $('deathText').innerHTML = txt + '<br><br>But a stray never really gives up. You remember what you learned — <b>' + Object.keys(G.lessons).length + '</b> lessons in the journal.';
  $('death').classList.remove('hidden');
}
function respawn() {
  $('death').classList.add('hidden'); G.over = false; G.hp = 60; G.hunger = 48; G.thirst = 48; G.warmth = 70; G.energy = 70; G.sick = 0; G.wet = 0; G.sleeping = false; G.timeScale = 1;
  goHome(); catcherLeave(); fadeTo(0, 1200); think('I\'m still here. I\'ll do better.', 4);
}
function newDay() {
  G.day++; toast('📅 Day ' + G.day, G.day === 2 ? 'You made it through the first night!' : 'Another day on the street.'); planWeather(); planVisits();
  if (G.day === 2) achieve('night1'); if (G.day === 3) achieve('day3'); WORLD.dumpsters.forEach(d => d.stock = Math.max(d.stock, 1)); G.samDay = 0;
}
function startSleep() { if (G.sleeping) return; G.sleeping = true; G.timeScale = 6; P.crouch = false; P.vx = P.vy = 0; P.action = null; setAction(null); toast('💤 Sleeping…', 'Press any movement key to wake up.'); }
function wakeUp(msg) { if (!G.sleeping) return; G.sleeping = false; G.timeScale = 1; if (msg) toast(msg); }

/* ============ actions ============ */
function startAction(o) { if (P.action || G.sleeping) return; P.action = Object.assign({ t: 0, dur: 1.5, label: '', cancelOnMove: true }, o); P.vx = P.vy = 0; setAction(P.action.label, 0); }
function updateAction(dt, moving) {
  const a = P.action; if (!a) return;
  if (moving && a.cancelOnMove) { P.action = null; setAction(null); return; }
  a.t += dt; setAction(a.label, clamp(a.t / a.dur, 0, 1)); if (a.onTick) a.onTick(dt, a.t / a.dur);
  if (a.t >= a.dur) { P.action = null; setAction(null); if (a.onDone) a.onDone(); }
}
const qText = q => q === 2 ? '🟢 smells fresh' : q === 1 ? '🟡 smells old' : '🔴 smells spoiled';
const noseQ = () => 320 + G.skills.nose.lv * 90, noseD = () => 800 + G.skills.nose.lv * 220;
const front = (d = 70) => clamp(P.x + P.face * d, 60, WORLD.w - 60);
function digBag(b) {
  if (b.used) return; b.used = true; F.dug = true; learn('dig'); addXP('scav', 3); G.score += 3;
  spawnFood(b.loot, b.x + (P.x < b.x ? -60 : 60), b.y + 20, 30, true);
  if (Math.random() < 0.12 + G.skills.scav.lv * 0.06) spawnFood(rollLoot(0), b.x + rnd(-90, 90), b.y + 35, 30, true);
  const c = CHEFS[b.rest]; if (c && c.state === 'out' && c.mood === 'grumpy') say(c, 'HEY! Not my bags!', 2, 'angry');
}
function digDumpster(d, top) {
  if (!d.stock) { think('Nothing left in there…', 2); return; } d.stock--; F.dug = true; learn('dig'); if (top) { F.diver = (F.diver || 0) + 1; if (F.diver >= 3) achieve('diver'); }
  addXP('scav', top ? 5 : 3); G.score += top ? 6 : 3; const n = top && Math.random() < 0.5 + G.skills.scav.lv * 0.06 ? 2 : 1;
  for (let i = 0; i < n; i++) spawnFood(rollLoot(top ? 2 : 1), d.x + rnd(-60, 60), d.y + rnd(40, 75), 80, true);
  const c = CHEFS[d.restaurant]; if (top && c && c.state === 'out' && c.mood !== 'kind') say(c, 'Hey! Out of my dumpster!', 2, 'angry');
}
function eatFood(def) {
  const full = G.hunger >= 98; G.hunger = clamp(G.hunger + def.hunger, 0, 100); if (def.hp) { G.hp = clamp(G.hp + def.hp, 0, 100); if (def.hp < 0) flashHurt(0.5); }
  if (def.q === 2) { cast.recovery.meal = true; P.joy = 1.6; }
  if (def.sick) G.sick += def.sick; if (def.lesson) learn(def.lesson);
  if (def.q === 0) { Sfx.bad(); toast('🤢 Blegh! ' + def.name, 'That was a bad idea. Sniff before you eat!', 'bad'); think('Ugh… my tummy…', 3); }
  else if (!F.ate) { achieve('firstmeal'); toast('🍖 Yum!', def.name + ' (+' + def.hunger + ')', 'good'); }
  if (def.q === 2 && !full) addXP('nose', 1); F.ate = true; if (def.hp && G.hp <= 0) die('Poisoned.'); G.score += def.q === 2 ? 4 : 0;
}
function eatAction(def) { Sfx.eat(); startAction({ label: 'Eating ' + def.name, dur: 1.5, eat: true, onDone: () => eatFood(def) }); }
function doEatCarry() { if (!G.carry || P.action || G.sleeping) return; const c = G.carry; if (c.def.toy) { think('That\'s for playing, not eating!', 2); return; } dropCarry(true); eatAction(c.def); }
function dropCarry(consumed) { if (!G.carry) return; const c = G.carry; G.carry = null; if (!consumed) spawnFood(c.key, front(60), P.y, P.z, false); }
function pickUp(f) { if (G.carry) { think('My mouth is full.', 2); return; } removeFood(f); G.carry = { def: f.def, key: f.key }; Sfx.pickup(); }
function playToy(f) {
  removeFood(f); startAction({ label: 'Playing!', dur: 2.2, play: true, onTick: dt => { G.energy = Math.max(0, G.energy - dt * 2); }, onDone: () => { spawnFood(f.key, front(120), P.y, 20, true); G.hp = Math.min(100, G.hp + 2); addXP('charm', 1); G.score += 3; Sfx.good(); if (!F.played) { F.played = true; toast('🎾 Play is good for puppies', 'It builds charm — and friends love a game of fetch.', 'good'); } } });
}
function throwToy(c) { dropCarry(true); const f = spawnFood(c.key, front(50), P.y, 60, true); f.vz = 420; f.vx = P.face * 420; Sfx.pickup(); return f; }
function doGive() {
  if (G.sleeping || P.action || G.talking) return;
  if (!G.carry) { let best = null, bd = 110; FOODS_ON.forEach(f => { const d = near(f); if (d < bd && Math.abs(f.z - P.z) < 70) { bd = d; best = f; } }); if (best) pickUp(best); return; }
  const c = G.carry;
  if (c.def.toy) {
    let tgt = null, td = 320; FRIENDS.forEach(f => { const d = near(f); if (d < td && f.id !== 'gus' && f.id !== 'brutus') { td = d; tgt = f; } });
    const sd = near(SAM);
    if (tgt && !(sd < td && sd < 220)) { tgt.delighted = 2; P.joy = 2; throwToy(c); G.score += 6; addXP('charm', 1.5); Sfx.good(); tgt.trust = Math.min(3, tgt.trust + 1); tgt.met = true; say(tgt, pick(['Fetch! Fetch!', 'Wheee!', 'Throw it again!', 'Best game ever!']), 2.2); toast('🎾 You played with ' + tgt.name, 'Trust ' + tgt.trust + '/3', 'good'); learn('pack'); checkFriend(tgt); return; }
    if (sd < 220) { P.joy = 2; throwToy(c); G.score += 6; addXP('charm', 1.5); Sfx.good(); say(SAM, pick(['Ha! Go get it, kid.', 'Good arm on me, huh?', 'Fetch, little buddy!']), 2.6); if (!F.playedSam) { F.playedSam = true; G.samTrust = Math.min(5, G.samTrust + 1); toast('💛 Sam laughs — he likes you', 'Trust ' + G.samTrust, 'good'); learn('kind'); } return; }
    throwToy(c); think('Fetch it! 🎾', 1.6); return;
  }
  let tgt = null, td = 230; FRIENDS.forEach(f => { const d = near(f); if (d < td && f.id !== 'gus') { td = d; tgt = f; } });
  if (tgt && tgt.id === 'brutus') { if (c.def.q === 2) { if (giveToBrutus()) { cast.bond(tgt); dropCarry(true); } } else think('He won\'t take that.', 2); return; }
  if (tgt) { if (c.def.q === 2) cast.bond(tgt); dropCarry(true); tgt.trust = Math.min(3, tgt.trust + 2); tgt.met = true; Sfx.eat(); say(tgt, pick(['Thanks, pup!', 'Mmm! For me?', 'You\'re kind.']), 2.2); toast('🐕 You shared with ' + tgt.name, 'Trust ' + tgt.trust + '/3', 'good'); G.score += 8; learn('pack'); checkFriend(tgt); return; }
  if (near(SAM) < 200 && c.def.q === 2) { dropCarry(true); G.samTrust = Math.min(5, G.samTrust + 1); say(SAM, 'For me? …Ha. Thanks, little buddy.', 3); toast('💛 Sam is touched', 'Trust ' + G.samTrust, 'good'); learn('kind'); return; }
  dropCarry(); Sfx.pickup();
}
function checkFriend(f) {
  if (!f.friend && f.trust >= 3) { f.friend = true; f.following = true; G.score += 40; toast('💛 ' + f.name + ' is your friend!', 'They\'ll follow you. Press E to tell them to stay or follow.', 'good'); Sfx.good(); achieve('friend1'); learn('pack'); renderJournal(); if (friendCount() >= 2) achieve('pack3'); }
}

/* ============ interactions ============ */
function findTargets() {
  const out = [], inS = G.sniffing, add = (d, prio, label, sub, act) => out.push({ d: d - prio * 100, label, sub, act }), low = P.z < 30;
  BAGS.forEach(b => { if (b.used) return; const d = near(b); if (d < 110 && low) add(d, 0.2, 'Dig through the trash', inS ? 'It smells ' + (FOODS[b.loot].q === 2 ? 'like something good 🟢' : FOODS[b.loot].q === 1 ? 'old 🟡' : 'rotten 🔴') : 'Hold Q to sniff first', () => { Sfx.dig(); startAction({ label: 'Digging…', dur: 2.3 - G.skills.scav.lv * 0.12, dig: true, onDone: () => digBag(b) }); }); });
  WORLD.dumpsters.forEach(dm => {
    const onTop = P.z > 90 && Math.abs(P.x - dm.x) < 90, d = Math.hypot(P.x - dm.x, (P.y - (dm.y + 30)) * 2);
    if (onTop) add(10, 3, dm.stock ? 'Dive into the dumpster!' : 'Dumpster (empty)', dm.stock ? 'Best leftovers are in here' : '', () => { if (dm.stock) { Sfx.dig(); startAction({ label: 'Rummaging…', dur: 2.6, dig: true, onDone: () => digDumpster(dm, true) }); } else think('Picked clean.', 2); });
    else if (d < 130 && low) add(d, 0.1, dm.stock ? 'Dig at the bottom of the dumpster' : 'Dumpster (empty)', dm.stock ? 'Higher ground has better stuff — jump up!' : '', () => { if (dm.stock) { Sfx.dig(); startAction({ label: 'Digging…', dur: 2.4, dig: true, onDone: () => digDumpster(dm, false) }); } else think('Nothing left. Wait for the bags to come out.', 3); });
  });
  FOODS_ON.forEach(f => {
    const d = near(f); if (d >= 100 || Math.abs(f.z - P.z) > 80 || f.vz !== 0) return;
    if (f.def.toy) { add(d, 1, 'Play with the ' + f.def.name.toLowerCase(), 'Pounce! · <kbd>G</kbd> carry it and play fetch', () => playToy(f)); return; }
    const known = inS || d < 70; add(d, 1, 'Eat ' + (known ? f.def.name : 'the scraps'), (inS ? qText(f.def.q) + ' · ' : 'Hold Q to check · ') + '<kbd>G</kbd> carry it', () => { removeFood(f); eatAction(f.def); });
  });
  WORLD.taps.forEach(t => { const d = near(t); if (d < 110 && low) add(d, 1.5, 'Drink clean water', 'Safe and fresh', () => { Sfx.drink(); startAction({ label: 'Drinking…', dur: 2.4, drink: true, onTick: dt => { G.thirst = Math.min(100, G.thirst + dt * 16); }, onDone: () => { cast.recovery.water = true; P.relief = 1.7; F.drank = true; learn('water'); G.sick = Math.max(0, G.sick - 10); addXP('nose', 0.5); } }); }); });
  WORLD.puddles.forEach(p => { const d = near(p); if (p.size > 0.2 && d < p.r + 40 && low) add(d, -0.4, 'Drink from the puddle', 'Risky — could make you sick', () => { Sfx.drink(); startAction({ label: 'Lapping…', dur: 2.0, drink: true, onTick: dt => { G.thirst = Math.min(100, G.thirst + dt * 14); }, onDone: () => { F.drank = true; learn('water'); if (Math.random() < 0.3 - G.skills.nose.lv * 0.03) { G.sick += 30; toast('🤢 Tasted funny…', 'Puddles can make you sick.', 'bad'); } } }); }); });
  if (inHide(P.x, P.y) && inHide(P.x, P.y).name === 'den') add(50, 2, 'Sleep in the den', G.t > 6 && G.t < 18 ? 'A nap in daylight is fine too' : 'Warm, hidden, and safe', () => { if (G.energy > 96 && G.t > 6 && G.t < 20) think('I\'m not tired yet.', 2); else startSleep(); });
  FRIENDS.forEach(f => {
    const d = near(f); if (d >= (f.id === 'gus' ? 190 : 170)) return;
    if (f.id === 'brutus') { if (RIVAL.truce > 0) add(d, 0, 'Brutus (resting)', 'He\'s calm. For now.', () => think('Better not push my luck.', 2)); return; }
    if (f.id === 'biscuit' && f.fear > 0.3 && !f.friend) return;
    if (f.id === 'gus' && G.carry?.def.q === 2 && F.gus) {
      add(d, 1, 'Share food with Old Gus', 'Help him recover', () => {
        cast.bond(f); dropCarry(true); Sfx.eat(); say(f, 'Thank you, little one.', 2);
      });
      return;
    }
    const lab = f.id === 'gus' ? 'Talk to Old Gus' : !f.met ? 'Greet ' + f.name : f.friend ? (f.following ? 'Tell ' + f.name + ' to stay' : 'Ask ' + f.name + ' to follow') : 'Befriend ' + f.name;
    add(d, f.following ? -0.5 : 0.8, lab, f.id === 'gus' || f.friend ? '' : '<kbd>G</kbd> share food to speed things up', () => interactDog(f));
  });
  if (near(SAM) < 170) add(near(SAM), 1.5, 'Sit with Old Sam', 'Warm, kind, and smells like soup', () => interactSam());
  CUSTOMERS.concat(CHEFS.filter(c => c.state === 'out'), PEDS, [VENDOR]).forEach(h => { if (!h.vis) return; const d = near(h); if (d < (h.type === 'customer' ? 210 : 150)) add(d, h.type === 'ped' ? 0.2 : 0.6, h.type === 'vendor' ? 'Beg at the hot dog cart 🥺' : 'Beg 🥺', 'Give your best puppy eyes', () => beg(h)); });
  RATS.forEach(r => { if (r.hidden > 0) return; const d = near(r); if (d < 170) add(d, P.crouch ? 1 : 0, 'Pounce!', 'Stay low, strike fast', () => pounce(r)); });
  if (near(CAT) < 150) add(near(CAT), 2, 'Greet Mochi the cat', '', () => interactCat());
  if (Math.abs(P.x - 440) < 60 && P.y < 540) add(80, 0, 'Read the flyer', '', () => readFlyer());
  return out.sort((a, b) => a.d - b.d);
}
function doInteract() { if (G.talking || G.sleeping || P.action) return; const t = findTargets()[0]; if (t) t.act(); }
function beg(h) {
  P.face = h.x > P.x ? 1 : -1; Sfx.whimper();
  startAction({ label: 'Looking adorable…', dur: 2.6, beg: true, onDone: () => {
    F.begged = true; learn('beg'); addXP('charm', 3); const r = begFrom(h);
    if (r.ok) { say(h, r.line, 3); spawnFood(h.type === 'vendor' ? 'sausage' : pick(['crust', 'burger', 'noodles', 'wing', 'fries', 'sausage', 'bread']), h.x + (P.x > h.x ? 60 : -60), Math.max(h.y + 25, P.y), 90, true); G.score += 6; Sfx.good(); addXP('charm', 2); }
    else { say(h, r.line, 2.6, r.angry ? 'angry' : ''); if (r.angry) { P.vx += (P.x > h.x ? 1 : -1) * 700; Sfx.yelp(); } else if (!r.soft) think('Maybe next time…', 2.5); }
  } });
}
function pounce(r) {
  P.face = r.x > P.x ? 1 : -1; Sfx.pounce(); const dx = r.x - P.x, dy = r.y - P.y, d = Math.hypot(dx, dy) || 1; P.vz = 300; P.onGround = false;
  startAction({ label: 'Pounce!', dur: 0.45, pounce: true, cancelOnMove: false, onTick: (dt, k) => { if (k < 0.75) { P.x += dx / d * 460 * dt; P.y += dy / d * 460 * dt; } if (near(r) < 55 && r.hidden <= 0) catchRat(r); }, onDone: () => { if (r.hidden <= 0) { think('Missed! Too slow…', 2); addXP('stealth', 0.5); } } });
}
function catchRat(r) { r.hidden = 60; Sfx.squeak(); learn('hunt'); achieve('ratcatch'); addXP('scav', 3); addXP('stamina', 1); G.score += 12; spawnFood('ratmeat', P.x, P.y + 10, 0, false); toast('🐀 Got it!', 'Fresh food.', 'good'); }
function interactCat() {
  Sfx.meow(); if (!CAT.met) { CAT.met = true; startDialogue('Mochi the cat', ['*The orange cat eyes you coolly.*', 'Mrrow. You\'re not as loud as the others. Fine.', 'Warm air comes out of the grate right here by the bakery. I sleep on it when the nights bite. Don\'t tell the big dogs.'], () => { F.warmKnown = true; learn('warm'); G.score += 10; }); } else say(CAT, pick(['Mrrow.', 'Purr…', 'Mind the warm vent.']), 2.2);
}
function readFlyer() { startDialogue('Flyer', ['"LOST PUPPY. Answers to Buddy. Please call — we miss him very much."', 'The picture shows a black and white pup with floppy ears and big eyes.', 'It looks a little like you. The paper is torn and old.'], () => { think('Maybe someone is looking…', 4); achieve('hope'); }); }
function interactSam() {
  if (!F.metSam) { F.metSam = true; startDialogue('Old Sam', ['*A white-bearded man holds out a hand, slowly.*', 'Easy, little guy. Name\'s Sam. I won\'t hurt you.', 'You\'re skinny as a rail. Come, sit. The fire\'s free.'], () => { G.samTrust = Math.max(1, G.samTrust); learn('kind'); G.score += 15; }); return; }
  if (G.clock - (G.samPet || -99) < 25) { say(SAM, pick(['Good pup.', 'Stay as long as you like.', 'You remind me of a dog I had.']), 2.5); return; }
  cast.recovery.care = true; P.joy = 2.5; G.samPet = G.clock; G.samTrust = Math.min(5, G.samTrust + 1); addXP('charm', 3); G.warmth = Math.min(100, G.warmth + 10); Sfx.good(); toast('💛 Sam pets you', 'Trust ' + G.samTrust + '/5', 'good');
  if (G.samTrust >= 2 && G.samDay !== G.day) { G.samDay = G.day; setTimeout(() => { SAM.offering = 3.2; say(SAM, 'Here — I saved you some of my supper.', 3.2); spawnFood(pick(['sausage', 'burger', 'noodles']), SAM.x - 80, SAM.y + 40, 70, true); }, 900); } else say(SAM, pick(['Who\'s a good boy?', 'You\'re warm, at least.', 'Rough night, huh?']), 2.5);
  checkEnding();
}
function interactDog(e) {
  if (e.id === 'gus') { gusTalk(); return; }
  if (!e.met) {
    e.met = true; const lines = e.id === 'pepper' ? ['*A black dog bounds up, tail a blur.*', 'New pup! I\'m Pepper! Do you play? You look like you play.', 'The bakery gets fresh bread at dawn, by its door! Remember that.'] : ['*A golden pup peeks out from behind the crates, ears flat.*', '…h-hi. I\'m Biscuit. Sorry. Big dogs scare me.', 'Brutus guards the junkyard across the road. He bites. Please be gentle…'];
    startDialogue(e.name, lines, () => { e.trust = Math.max(1, e.trust); e.greetCool = G.clock; G.score += 8; renderJournal(); }); return;
  }
  if (e.friend) { e.following = !e.following; say(e, e.following ? 'Right behind you!' : 'I\'ll wait here.', 2); Sfx.woof(1.1); return; }
  if (G.clock - (e.greetCool || -99) < 6) { say(e, '…', 1.5); return; }
  e.greetCool = G.clock; e.trust = Math.min(3, e.trust + 1); Sfx.whimper(); say(e, pick(['*sniff sniff*', '*wags tail*', 'You smell like the alley. Good.']), 2); toast('🐕 ' + e.name + ' warms up to you', 'Trust ' + e.trust + '/3'); addXP('charm', 2); checkFriend(e);
}
function gusTalk() {
  const obj = currentObjective(), id = obj ? obj.id : 'free';
  if (!F.gus) { startDialogue('Old Gus', ['*A grey dog with a shaggy beard lifts his head.*', 'Another little one on the street… Name\'s Gus. I\'ve been here since before the neon signs.', 'Listen close, pup. Three things keep a stray alive: water, food, and warmth.', 'Water first. There\'s a leaky tap by the ramen shop, just to the right. Go on.', 'And hold Q to sniff. A good nose is worth more than good eyes out here.'], () => { F.gus = true; G.score += 10; FRIENDS[0].met = true; toast('📖 Journal', 'Press Tab to open your Survival Journal.'); }); return; }
  const tips = {
    water: ['The pipe by the ramen shop. Drip, drip. Press E on it.'],
    sniff: ['Hold Q. Smells are coloured: green is fresh, yellow is old, red is trouble.', 'Your nose gets stronger the more you use it.'],
    dig: ['The restaurants leave bags by their back doors. Start with the ramen shop.', 'Sniff first. Chocolate, onions, mouldy things — they\'ll put you down for a day.'],
    eat: ['Eat when it smells fresh. Pick things up with G if you want to carry them.'],
    jump: ['See the crate by the dumpster? Hop up with Space. The good stuff is on top.'],
    beg: ['Humans eat under the umbrellas in the plaza, off to the right. Look hungry. Some will share.', 'Past the plaza is the road. Cars don\'t stop for puppies.'],
    friend: ['There\'s a shy golden one behind some crates, and a loud black one by the old man\'s fire. Approach slow. Share food.'],
    hide: ['At night the van comes. A man with a net. Get into the den, or behind crates, and crouch with C.'],
    sleep: ['Cold is the real killer. Sleep in the den, or sit beside the fire barrel. Friends keep you warm too.'],
    free: ['You\'re doing well, pup. Sam by the fire is a good man. Make friends. Find a home.']
  };
  startDialogue('Old Gus', tips[id] || ['Stay low. Stay smart. Stay together.'], () => { });
}
function checkEnding() { if (G.ended || !endingReady()) return; G.ended = true; setTimeout(() => { G.paused = true; $('endText').innerHTML = 'Pepper at your side, Biscuit curled close, and Old Sam\'s fire warm on your fur. The streets are still hard — but you aren\'t alone any more.<br><br>You survived <b>' + G.day + ' days</b>, learned <b>' + Object.keys(G.lessons).length + '/' + LESSONS.length + '</b> lessons, and earned <b>' + G.score + '</b> street smarts.'; $('ending').classList.remove('hidden'); }, 1500); }

/* ============ survival ============ */
function updateSurvival(dt, gdt) {
  const run = P.running && P.speed > 100, sl = G.sleeping, night = nightF();
  const sheltered = isSheltered(P.x, P.y) || P.z > 90; G.sheltered = sheltered; const hz = inHide(P.x, P.y), inDen = hz && hz.name === 'den';
  const hT = near(WORLD.barrel); G.nearFire = hT < 260; const warmVent = near(WORLD.warmSpot) < WORLD.warmSpot.r;
  const buddies = FRIENDS.filter(f => f.friend && f.id !== 'gus' && near(f) < 130).length; G.packWarm = buddies > 0;
  const dayHeat = smooth(7, 11, G.t) * (1 - smooth(17, 20, G.t));
  let cold = 0.05 + 0.34 * night * (1 - dayHeat); if (G.weather.rain > 0.1) { const rw = G.weather.rain * (sheltered ? 0.15 : 1); cold += rw * 0.4; G.wet = Math.min(1, G.wet + rw * dt * 0.12); if (rw > 0.3) learn('rain'); } G.wet = Math.max(0, G.wet - dt * (sheltered ? 0.05 : 0.01) - (G.nearFire ? dt * 0.08 : 0)); cold += G.wet * 0.2;
  let heat = 0; if (G.nearFire) { heat += 2.4 * (1 - hT / 260); cold *= 0.4; } if (inDen) cold *= 0.2; else if (sheltered) cold *= 0.8; if (warmVent) { heat += 1.1; cold *= 0.4; } if (buddies) { heat += 0.38 * buddies; cold *= 0.7; } if (dayHeat > 0.3 && !sheltered && G.weather.rain < 0.2) heat += 0.18 * dayHeat;
  if (sl) cold *= 0.8;
  G.warmth = clamp(G.warmth + (heat - cold) * gdt, 0, 100);
  cast.update(dt, gdt, inDen || sheltered || G.nearFire || G.packWarm);
  if (G.warmth < 40 && (G.nearFire || warmVent || inDen)) learn('warm');
  const sk = 1 - (G.skills.stamina.lv - 1) * 0.05;
  G.hunger = clamp(G.hunger - gdt * 0.15 * (run ? 1.3 : 1) * (sl ? 0.35 : 1), 0, 100); G.thirst = clamp(G.thirst - gdt * 0.21 * (run ? 1.3 : 1) * (sl ? 0.4 : 1), 0, 100);
  let e = -gdt * 0.05; if (run) { e = -dt * 4.6 * sk; addXP('stamina', dt * 0.12); } else if (sl) e = dt * 5.5; else if (P.pose === 'lie') e = dt * 2.8; else if (P.pose === 'sit' || (P.crouch && P.speed < 20)) e = dt * 1.2; G.energy = clamp(G.energy + e, 0, 100);
  if (G.sick > 0) G.sick = Math.max(0, G.sick - gdt * (sl ? 3 : 0.6));
  let dmg = 0; if (G.hunger <= 0) dmg += 0.35; if (G.thirst <= 0) dmg += 0.55; if (G.warmth <= 8) dmg += 0.55; if (G.sick > 0) dmg += 0.22;
  if (dmg > 0) { G.hp = Math.max(0, G.hp - dmg * gdt); if (G.hp <= 0) die(G.thirst <= 0 ? 'thirst' : G.hunger <= 0 ? 'hunger' : 'cold'); }
  else if (G.hunger > 25 && G.thirst > 25 && G.warmth > 25) G.hp = Math.min(100, G.hp + gdt * (sl ? 1.4 : 0.45));
  G.thoughtCD -= dt; if (G.thoughtCD < 0 && !G.talking && !sl) {
    const msgs = []; if (G.hunger < 22) msgs.push('My tummy is growling so loud…'); if (G.thirst < 22) msgs.push('So thirsty… need water.'); if (G.warmth < 28) msgs.push('So cold… I need to warm up.'); if (G.energy < 18) msgs.push('My legs are tired…'); if (G.sick > 0) msgs.push('I feel sick…'); if (G.wet > 0.7) msgs.push('Soaked to the bone. Find shelter!');
    if (msgs.length) { think(pick(msgs), 3.5); G.thoughtCD = 28; Sfx.whimper(); }
  }
  if (G.hp < 25 && Math.floor(G.clock * 1.4) !== Math.floor((G.clock - dt) * 1.4)) Sfx.heart();
}

/* ============ main update ============ */
function updatePlayer(dt) {
  let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + Input.mx, iy = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0) + Input.my;
  const mag = Math.hypot(ix, iy), wants = mag > 0.2 && !G.talking; if (wants) { ix /= mag; iy /= mag; }
  if (G.sleeping && wants) wakeUp('You stretch and get up.');
  P.sniff = !!K.KeyQ && !G.sleeping; P.running = !!(K.ShiftLeft || K.ShiftRight) && G.energy > 6 && wants && !P.crouch && !P.sniff;
  let sp = P.running ? 430 : (P.crouch ? 100 : (P.sniff ? 100 : 230)); sp *= (G.sick > 0 ? 0.85 : 1) * (G.energy < 8 ? 0.8 : 1) * (G.hunger < 8 ? 0.85 : 1);
  if ((P.action && !P.action.pounce) || G.sleeping) sp = 0;
  const k = Math.min(1, dt * 10); P.vx += ((wants ? ix * sp : 0) - P.vx) * k; P.vy += ((wants ? iy * sp * 0.65 : 0) - P.vy) * k;
  const x0 = P.x, y0 = P.y; P.x += P.vx * dt; P.y += P.vy * dt; P.speed = Math.hypot(P.vx, P.vy);
  if (Math.abs(P.vx) > 25 && !P.action) P.face = P.vx > 0 ? 1 : -1;
  collide(P, x0, y0);
  const gz = groundAt(P.x, P.y, P.z);
  if (!P.onGround || P.z > gz + 0.5) { P.vz -= 1500 * dt; P.z += P.vz * dt; if (P.z <= groundAt(P.x, P.y, P.z + 24) && P.vz <= 0) { P.z = groundAt(P.x, P.y, P.z + 24); if (P.vz < -300) Sfx.step(true); P.vz = 0; P.onGround = true; } else P.onGround = false; }
  else { P.z = gz; P.vz = 0; P.onGround = true; }
  if (P.z > 90 && P.onGround && !F.climbed) { F.climbed = true; learn('climb'); G.score += 10; addXP('stamina', 2); }
  const hz = inHide(P.x, P.y), still = P.speed < 40; P.hidden = !!hz && still && P.z < 20 && (hz.name === 'den' || P.crouch);
  P.still = wants ? 0 : P.still + dt;
  P.pose = G.sleeping ? 'sleep' : P.action && P.action.beg ? 'beg' : !P.onGround ? 'jump' : P.crouch ? (P.still > 1.6 ? 'lie' : 'crouch') : P.still > 5 && !P.action ? 'sit' : 'stand';
  if (P.speed > 70 && P.onGround) { P.stepT = (P.stepT || 0) + dt * P.speed / 110; if (P.stepT > 1) { P.stepT = 0; if (!P.crouch) Sfx.step(G.weather.rain > 0.2); } }
  P.bark = Math.max(0, P.bark - dt); P.safeT = Math.max(0, P.safeT - dt);
  updateAction(dt, wants);
}
function updateSniff(dt) {
  const on = P.sniff && !G.sleeping; $('sniffOverlay').style.opacity = on ? 1 : 0; G.sniffing = on;
  if (on) { G.sniffT += dt; if (G.sniffT > 1.2 && !F.sniffed) { F.sniffed = true; learn('sniff'); } addXP('nose', dt * 0.25); } else G.sniffT = Math.max(0, G.sniffT - dt);
}
function updateEvents(dt) {
  if (G.visits.length && absTime() >= G.visits[0] && !CATCHER.active) { G.visits.shift(); catcherStart(); }
  const c = CATCHER;
  if (c.active && c.visible && P.hidden && Math.abs(c.x - P.x) < 420) { G.hideT += dt; addXP('stealth', dt * 0.4); if (G.hideT > 2.5 && !F.hid) { F.hid = true; learn('hide'); addXP('stealth', 8); G.score += 30; toast('🫥 Well hidden!', 'He didn\'t spot you.', 'good'); } } else if (!c.active) G.hideT = 0;
  if (G.t >= 5 && G.t < 5.15 && G.bakeryDay !== G.day) { G.bakeryDay = G.day; [3990, 4150, 4190].forEach((x, i) => spawnFood('bread', x, 560 + i * 25)); toast('🥖 Bakery delivery!', 'Fresh bread by the bakery door.'); }
  if (G.trashAlert) { G.trashAlert.t -= dt; const s = WORLD.shops[G.trashAlert.rest]; if (!G.trashAlert.shown && Math.abs(P.x - s.door) < 800) { G.trashAlert.shown = 1; toast('🗑️ ' + s.full + ' is taking out the trash!', 'New bags will be by the dumpster.'); } if (G.trashAlert.t < 0) G.trashAlert = null; }
  let want = 0; G.weather.windows.forEach(w => { if ((G.t >= w[0] && G.t < w[1]) || (w[1] > 24 && G.t < w[1] - 24)) want = 0.9; }); G.weather.target = want;
  for (let i = FOODS_ON.length - 1; i >= 0; i--) {
    const f = FOODS_ON[i]; f.age += dt;
    if (f.vz !== 0 || f.z > 0.5) { const x0 = f.x; f.vz -= 900 * dt; f.z += f.vz * dt; f.x = clamp(f.x + f.vx * dt, 50, WORLD.w - 50); const g = groundAt(f.x, f.y, Math.max(f.z, 0) + 20); if (f.z <= g && f.vz <= 0) { f.z = g; f.vz = 0; f.vx = 0; } }
    if (f.age > 300 && !f.def.toy) FOODS_ON.splice(i, 1);
  }
  while (FOODS_ON.length > 40) { const o = FOODS_ON.find(q => !q.def.toy); if (!o) break; removeFood(o); }
  while (BAGS.length > 30) BAGS.splice(BAGS.indexOf(BAGS.find(q => q.used) || BAGS[0]), 1);
  if (G.day >= 3 && G.t >= 6) checkEnding();
  if (FRIENDS.filter(f => f.following && f.friend).length >= 2) learn('pack');
}

/* ============ drawing ============ */
/* legs and tail for the current step; e.gait advances with distance walked */
function gait(e, run) {
  const moving = e.speed > 25, happy = e === P ? G.hunger > 20 && !P.crouch : e.id !== 'brutus';
  return { phi: e.gait || 0, run, amp: clamp(e.speed / 110, 0, 1), wag: happy ? Math.sin(G.clock * (moving ? 11 : 7)) * (moving ? 0.16 : 0.22) : Math.sin(G.clock * 2) * 0.04 };
}
function advanceGait(dt) {
  [P, ...FRIENDS].forEach(e => { if (e.speed > 25) e.gait = ((e.gait || 0) + e.speed * dt * TAU / (e.speed > 270 ? 190 : 105)) % (TAU * 64); });
}
function drawPup() {
  const t = G.clock, a = P.action || {}, x = P.x, y = P.y, flip = P.face < 0, s = 0.74, o = { flip, s };
  const gz = groundAt(x, y, P.z); if (P.pose !== 'sleep') shadow(x, gz ? y - gz : y, 58 - Math.min(25, (P.z - gz) / 6));
  let name = 'pup';
  if (P.pose === 'sleep') { name = 'pup-sleep'; o.bob = Math.sin(t * 2) * 1.5; }
  else if (P.pose === 'jump' || a.pounce) { name = 'pup-run'; o.rot = clamp(-P.vz / 2200, -0.25, 0.25); }
  else if (P.pose === 'sit' || P.pose === 'beg') { name = 'pup-sit'; if (P.pose === 'beg') { o.rot = -0.07 + Math.sin(t * 3) * 0.04; o.pivot = -0.25; } }
  else if (P.pose === 'lie') { name = 'pup-sit'; o.sy = 0.66; o.sx = 1.12; }
  else if (P.running && P.speed > 270) { name = 'pup-run'; o.anim = gait(P, true); o.bob = Math.max(0, Math.sin(P.gait)) * 14; o.rot = Math.cos(P.gait) * 0.07; }
  else { o.anim = gait(P, false); o.bob = Math.abs(Math.cos(P.gait)) * 3 * o.anim.amp; if (P.speed <= 30) o.sy = 1 + Math.sin(t * 3) * 0.012; if (P.crouch) { o.sy = 0.78; o.sx = 1.06; } }
  if (a.eat || a.drink || a.dig || P.sniff) { o.rot = 0.17 + Math.sin(t * (a.dig ? 22 : 12)) * 0.05; o.pivot = -0.2; }
  if (a.play) { name = 'pup-run'; o.anim = { phi: t * 14, amp: 1, run: true }; o.bob = Math.abs(Math.sin(t * 9)) * 26; o.flip = Math.sin(t * 4) < 0; }
  if (P.bark > 0.2) o.bob = (o.bob || 0) + 10;
  if (!cast.draw(P, cast.pupFrame(), x, y - P.z, o)) sprite(name, x, y - P.z, o);
  if (G.carry) { const mx = x + P.face * (name === 'pup-run' ? 66 : 62), my = y - P.z - (name === 'pup-sit' ? 68 : 58) - (o.bob || 0); foodArt(G.carry.def.shape, mx, my + 8, 0.8, G.carry.key); }
  if (G.sleeping) for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - k; label(x + 50 + k * 50, y - 90 - k * 80, 'Z', 18 + k * 20, '#dfe8ff'); ctx.globalAlpha = 1; }
  if (P.pose === 'beg') sprite('heart', x + P.face * 30, y - 150 + Math.sin(t * 4) * 6, { s: 0.4 });
}
function drawStray(e) {
  const t = G.clock + e.home.x, o = { flip: e.face < 0, s: e.s }, moving = e.speed > 25;
  shadow(e.x, e.y, 66 * e.s);
  const run = e.speed > 250;
  if (moving || e.pose === 'stand') o.anim = gait(e, run);
  if (moving) { o.bob = run ? Math.max(0, Math.sin(e.gait)) * 16 : Math.abs(Math.cos(e.gait)) * 3; if (run) o.rot = Math.cos(e.gait) * 0.07; }
  else if (e.pose === 'lie') { o.sy = 0.68; o.sx = 1.08; }
  else if (e.pose === 'sit') { o.rot = -0.2; o.pivot = -0.3; }
  else o.sy = 1 + Math.sin(t * 2.6) * 0.012;
  if (!cast.draw(e, cast.dogFrame(e), e.x, e.y, o)) sprite(e.id, e.x, e.y, o);
  if (e.met && !e.friend && e.id !== 'gus' && e.id !== 'brutus' && near(e) < 350) for (let i = 0; i < 3; i++) sprite('heart', e.x - 26 + i * 26, e.y - 200 * e.s, { s: 0.3, alpha: i < e.trust ? 1 : 0.25 });
}
function scentBubble(x, y, emoji, col) { ball(x, y, 22, 22, 'rgba(255,248,234,.92)', 0); ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke(); label(x, y + 2, emoji, 22); }
function drawScents() {
  if (!G.sniffing) return; const nd = noseD(), nq = noseQ(), qc = q => q === 2 ? '#3fbf5a' : q === 1 ? '#e8b020' : '#e5483f';
  const add = (x, y, emoji, col) => { const d = Math.abs(x - P.x); if (d < nd) scentBubble(x, y + Math.sin(G.clock * 3 + x) * 5, emoji, col); };
  BAGS.forEach(b => { if (b.used) return; const q = FOODS[b.loot].q, known = Math.abs(b.x - P.x) < nq; add(b.x, b.y - 108, known ? (q === 2 ? '🍖' : q === 1 ? '🍞' : '☠️') : '❓', known ? qc(q) : '#aaa'); });
  FOODS_ON.forEach(f => { const known = Math.abs(f.x - P.x) < nq; add(f.x, f.y - f.z - 66, known ? f.def.icon : '❓', known ? qc(f.def.q) : '#aaa'); });
  WORLD.dumpsters.forEach(d => { if (d.stock) add(d.x, d.y - 165, '🗑️', '#e8b020'); }); WORLD.taps.forEach(t => add(t.x, t.y - 180, '💧', '#3a9ae0'));
  add(WORLD.den.x, WORLD.den.y - 190, '🏠', '#f2a83b'); add(WORLD.barrel.x, WORLD.barrel.y - 200, '🔥', '#f2a83b'); if (F.warmKnown) add(WORLD.warmSpot.x, WORLD.warmSpot.y - 130, '♨️', '#f2a83b');
  add(RIVAL.x, RIVAL.y - 210, '⚠️', '#e5483f'); if (CATCHER.active && CATCHER.visible) add(CATCHER.x, CATCHER.y - 270, '⚠️', '#e5483f');
}
function drawFlyer() { box(418, 372, 46, 60, '#f3ecd0', 3, 3); label(441, 385, 'LOST', 13); ball(441, 408, 12, 11, '#3b3644', 2); ball(441, 413, 6, 5, '#fbf6ea', 0); }
function render() {
  const d = Math.min(devicePixelRatio || 1, 2), vw = view.w, top = view.top, dark = Math.min(0.66, skyAt(G.t).dark + G.weather.rain * 0.1);
  ctx = mainCtx; ctx.setTransform(d * view.s, 0, 0, d * view.s, 0, -top * d * view.s);
  const cam = view.cam;
  drawSky(cam, vw, Math.min(0, top), G.t, dark);
  ctx.save(); ctx.translate(-cam, 0);
  drawBackdrop(cam, vw); drawFlyer();
  const L = propList(cam, vw), vis = x => x > cam - 250 && x < cam + vw + 250, add = (y, fn) => L.push({ y, fn });
  CUSTOMERS.forEach(c => { if (c.vis && vis(c.x)) add(c.y, () => { stroke([[c.x - c.face * 26, c.y - 62], [c.x - c.face * 32, c.y - 128]], LINE, 12); stroke([[c.x - c.face * 26, c.y - 62], [c.x - c.face * 32, c.y - 128]], '#8a5a3a', 6); box(c.x - 30, c.y - 66, 60, 10, '#8a5a3a', 3, 3); stroke([[c.x - 22, c.y - 56], [c.x - 22, c.y]], LINE, 5); stroke([[c.x + 22, c.y - 56], [c.x + 22, c.y]], LINE, 5); person(c.x, c.y, c.look, G.clock + c.x, 'sit', c.face); }); });
  PEDS.concat(CHEFS, [VENDOR]).forEach(h => { if (h.vis && vis(h.x)) add(h.y, () => { person(h.x, h.y, h.look, G.clock + h.x, h.pose, h.face, h.speed); if (h.bag) trashBag(h.x + h.face * 48, h.y - 34, false); }); });
  add(SAM.y, () => { shadow(SAM.x, SAM.y, 60); cast.sam(); });
  BAGS.forEach(b => { if (vis(b.x)) add(b.y, () => trashBag(b.x, b.y, b.used)); });
  FOODS_ON.forEach(f => { if (vis(f.x)) add(f.y + 1, () => { const g = groundAt(f.x, f.y, f.z + 4); shadow(f.x, f.y - g, 22); foodArt(f.def.shape, f.x, f.y - f.z, 1, f.key); }); });
  FRIENDS.forEach(e => { if (vis(e.x)) add(e.y, () => drawStray(e)); });
  RATS.forEach(r => { if (r.hidden <= 0 && vis(r.x)) add(r.y, () => rat(r.x, r.y, r.face, G.clock + r.home[0], r.moving)); });
  add(CAT.y, () => cat(CAT.x, CAT.y, CAT.face, G.clock));
  CARS.forEach(c => { const s = clamp((c.y - 380) / 260, 0.3, 1.25); if (vis(c.x)) add(c.y, () => vehicle(c.x, c.y, s, c.col, c.van)); });
  const c = CATCHER;
  if (c.active) { if (c.van.state !== 'off' && vis(c.van.x)) add(c.van.y, () => sideVan(c.van.x, c.van.y, c.van.face, G.clock)); if (c.visible && vis(c.x)) add(c.y, () => { ctx.fillStyle = `rgba(255,240,170,${c.state === 'chase' ? 0.34 : 0.2})`; ctx.beginPath(); ctx.moveTo(c.x + c.face * 30, c.y - 120); ctx.lineTo(c.x + c.face * 440, c.y - 110); ctx.lineTo(c.x + c.face * 440, c.y + 30); ctx.closePath(); ctx.fill(); person(c.x, c.y, c.look, G.clock, 'net', c.face, c.speed); if (c.alert > 0.05) label(c.x, c.y - 262, c.alert >= 1 ? '!' : '?', 48, c.alert >= 1 ? '#ff4a4a' : '#ffd24d'); }); }
  add(P.y + 2, drawPup);
  L.sort((a, b) => a.y - b.y).forEach(o => o.fn());
  ctx.restore();
  // night tint, lights, rain
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${Math.round(255 - dark * 215)},${Math.round(255 - dark * 215)},${Math.round(255 - dark * 140)})`; ctx.fillRect(0, top, vw, view.h); ctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.translate(-cam, 0); drawLights(cam, vw, dark); if (P.hidden) label(P.x, P.y - 175, 'hidden', 22, '#a9e29a'); drawScents(); ctx.restore();
  if (G.weather.rain > 0.02) { ctx.strokeStyle = `rgba(190,215,255,${G.weather.rain * 0.6})`; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 220; i++) { const x = (hash(i) * (vw + 100) - G.clock * 190 - cam * 0.6) % (vw + 100), xx = x < 0 ? x + vw + 100 : x, yy = top + (hash(i + 500) * view.h + G.clock * 900) % view.h; ctx.moveTo(xx, yy); ctx.lineTo(xx - 5, yy + 22); } ctx.stroke(); }
  if (G.weather.flash > 0) { ctx.fillStyle = `rgba(230,240,255,${G.weather.flash * 0.45})`; ctx.fillRect(0, top, vw, view.h); }
  if (G.sleeping) { ctx.fillStyle = 'rgba(10,8,30,.28)'; ctx.fillRect(0, top, vw, view.h); }
}
function worldToScreen(p) { return { x: (p.x - view.cam) * view.s, y: (p.y - view.top) * view.s }; }
function updateCamera(dt, title) {
  const tx = title ? 0 : P.x - view.w * 0.45 + P.face * view.w * 0.07, max = Math.max(0, WORLD.w - view.w);
  view.cam = damp(view.cam, clamp(tx, 0, max), 4, dt);
}
function step(dt) {
  G.clock += dt;
  if (!G.started) { updateEnv(dt); updateFriends(dt); updateHumans(dt); updateCritters(dt); updateCamera(dt, true); return; }
  if (G.paused) return;
  const gdt = dt * G.timeScale;
  G.t += gdt * (24 / 480); if (G.t >= 24) { G.t -= 24; newDay(); }
  if (!G.over) { updateDialogue(dt); updatePlayer(dt); updateSurvival(dt, gdt); updateEvents(dt); }
  updateFriends(dt); updateHumans(dt); updateChefs(dt); updateCatcher(dt); updateCritters(dt); updateCars(dt); updateEnv(dt); updateSniff(dt);
  if (G.sleeping && (G.hunger < 6 || G.thirst < 6)) wakeUp('You wake up, hungry and thirsty.');
  if (G.sleeping && ((G.t >= 6.5 && G.t < 9) || (G.energy >= 99 && G.t > 5.5 && G.t < 12))) wakeUp('☀️ Good morning, pup.');
  advanceGait(dt); updateCamera(dt); updateBubbles(dt);
  Sfx.env(G.weather.rain, nightF(), clamp(1 - Math.abs(P.x - 5800) / 900, 0, 1), G.sheltered);
  G.uiT = (G.uiT || 0) + dt; if (G.uiT > 0.1) { G.uiT = 0; updateHUD(); updatePrompt(); drawMinimap(); }
}
function updatePrompt() {
  if (G.talking || G.sleeping || P.action || G.paused) { setPrompt(''); return; }
  const t = findTargets()[0]; let h = '';
  if (t) h = '<kbd>E</kbd>' + t.label + (t.sub ? '<div class="sub">' + t.sub + '</div>' : '');
  else if (G.carry) h = '<div class="sub">Carrying ' + G.carry.def.name + ' — <kbd>X</kbd> eat · <kbd>G</kbd> drop or throw</div>';
  setPrompt(h);
}
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - LASTT) / 1000); LASTT = now; if (dt <= 0) return; step(dt); render(); }
Promise.all([loadSprites(), cast.load()]).then(() => { cast.prepare(); init(); });
