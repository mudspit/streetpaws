'use strict';
/* ====================================================================
   STRAY — core game: state, player, survival systems, interactions, loop
   ==================================================================== */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0e1630, 0.02);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.08, 520);

const G = {
  started: false, paused: false, over: false, talking: false, clock: 0, t: 17.7, day: 1, timeScale: 1, sleeping: false,
  hp: 100, hunger: 66, thirst: 52, warmth: 88, energy: 90, sick: 0, wet: 0, score: 0,
  weather: { rain: 0, target: 0, flash: 0, thunderAt: 0, windows: [] }, skills: { nose: { lv: 1, xp: 0 }, scav: { lv: 1, xp: 0 }, charm: { lv: 1, xp: 0 }, stealth: { lv: 1, xp: 0 }, stamina: { lv: 1, xp: 0 } },
  lessons: {}, ach: {}, flags: {}, carry: null, samTrust: 0, samDay: 0, carT: 3, alertLevel: 0, barkT: 0, hidden: false, sheltered: false, nearFire: false, packWarm: false, sniffing: false, caught: false,
  trashAlert: null, visits: [], hideT: 0, sniffT: 0, thoughtCD: 0, ended: false, gfx: 'high', lastDay: 1, deaths: 0, namedSeen: {}
};
const F = G.flags;
const HERO = { fur: 0xc9985a, fur2: 0xf5e8cc, patch: 0x7a5230, ear: 'floppy', size: 0.84, tail: 'curl', scruff: 8, socks: true, spots: 2 };
const P = {
  pos: new THREE.Vector3(1.6, 0, -33.2), vel: new THREE.Vector3(), yaw: 0, camYaw: 0, camPitch: 0.28, speed: 0, vy: 0, onGround: true, running: false, crouch: false, pose: 'stand', dog: null,
  action: null, hidden: false, sniff: false, still: 0, bark: 0, jumpCool: 0, r: 0.27, camDist: 3.2, fov: 62, lookYawHead: 0
};
const K = {}, Input = { mx: 0, my: 0, look: false };
const tmpV = new THREE.Vector3();
let LASTT = performance.now();

/* ============ objectives ============ */
const OBJ = [
  { id: 'gus', t: 'Meet Old Gus', d: 'Walk over to the old dog by your den and press E to talk.', done: () => F.gus },
  { id: 'water', t: 'Find water', d: 'Drip… drip… There\'s a leaky tap on the left wall by the ramen shop. Press E to drink.', done: () => F.drank },
  { id: 'sniff', t: 'Trust your nose', d: 'Hold Q to sniff. Green scent = fresh food, red = spoiled.', done: () => F.sniffed },
  { id: 'dig', t: 'Dig for dinner', d: 'Dig through the trash bags behind Nori\'s Ramen (press E). Sniff what falls out!', done: () => F.dug },
  { id: 'eat', t: 'Eat something safe', d: 'Eat something that smells fresh. Never gamble on red.', done: () => F.ate },
  { id: 'jump', t: 'Higher ground', d: 'Press Space to jump onto the crate, then up onto the dumpster for the best leftovers.', done: () => F.climbed },
  { id: 'beg', t: 'Puppy eyes', d: 'Head to the plaza at the alley mouth. Walk up to someone eating and press E to beg.', done: () => F.begged },
  { id: 'friend', t: 'Make a friend', d: 'Find another stray. Approach slowly (C to sneak) and share food (G).', done: () => friendCount() >= 1 },
  { id: 'hide', t: 'Hide from Animal Control', d: 'When the van comes at night, crouch (C) in the den or the car wreck and stay still.', done: () => F.hid },
  { id: 'sleep', t: 'Survive the night', d: 'Keep warm: sleep in the den (E), sit by the fire barrel or snuggle with friends.', done: () => G.day >= 2 && G.t >= 6 && G.t < 12 },
  { id: 'free', t: 'Find your family', d: 'Befriend Pepper and Biscuit, earn Old Sam\'s trust, and make it to day 3.', done: () => endingReady() }
];
function currentObjective() { return OBJ.find(o => !o.done()); }
function friendCount() { return FRIENDS.filter(f => f.friend && f.id !== 'gus').length; }
function endingReady() { const p = FRIENDS.find(f => f.id === 'pepper'), b = FRIENDS.find(f => f.id === 'biscuit'); return G.day >= 3 && p.friend && b.friend && G.samTrust >= 3; }

/* ============ init ============ */
function init() {
  buildWorld(scene, renderer);
  P.dog = makeDog(HERO); scene.add(P.dog.root); P.dog.root.position.copy(P.pos);
  spawnFriends(); spawnHumans(); spawnCatcher(); spawnCritters();
  // initial garbage
  WORLD.bagSpots.forEach((s, i) => { if (Math.random() < 0.85 || i < 4) spawnBag(s[0] + rnd(-0.15, 0.15), s[1] + rnd(-0.15, 0.15), s[2]); });
  WORLD.dumpsters.forEach(d => { d.stock = 3; });
  // scripted tutorial bag in front of Nori's
  BAGS.slice(0, 2).forEach(b => b.loot = pick(['crust', 'noodles', 'burger']));
  BAGS[2] && (BAGS[2].loot = 'mold');
  setupInput(); renderSkills(); renderJournal(); planWeather(); planVisits();
  P.dog.root.visible = true; updateEnv(0.01, true);
  camera.position.set(-2, 3.5, -30); camera.lookAt(3, 1, -37);
  $('fade').style.opacity = 0;
  requestAnimationFrame(loop);
}

/* ============ input ============ */
function setupInput() {
  addEventListener('resize', onResize); onResize();
  addEventListener('keydown', e => {
    if (e.repeat) return; K[e.code] = true;
    if (!G.started || G.over) return;
    if (e.code === 'Tab') { e.preventDefault(); if ($('journal').classList.contains('hidden')) openJournal(); else closeJournal(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
    if (e.code === 'KeyM') { toggleMute(); return; }
    if (G.paused) return;
    if (UI.dlg && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) { nextLine(); e.preventDefault(); return; }
    if (e.code === 'KeyE') doInteract(); if (e.code === 'KeyF') doBark(); if (e.code === 'KeyG') doGive(); if (e.code === 'KeyX') doEatCarry();
    if (e.code === 'KeyC') { P.crouch = !P.crouch; if (G.sleeping) wakeUp('You stretch and get up.'); }
    if (e.code === 'Space') { e.preventDefault(); doJump(); }
  });
  addEventListener('keyup', e => { K[e.code] = false; });
  addEventListener('blur', () => { for (const k in K) K[k] = false; });
  let dragging = false, lx = 0, ly = 0, touchId = null;
  canvas.addEventListener('mousedown', e => { if (!G.started) return; dragging = true; lx = e.clientX; ly = e.clientY; if (!document.pointerLockElement && !G.paused) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (er) { } } });
  addEventListener('mouseup', () => { dragging = false; });
  addEventListener('mousemove', e => {
    if (!G.started || G.paused) return; let dx = 0, dy = 0;
    if (document.pointerLockElement) { dx = e.movementX; dy = e.movementY; } else if (dragging) { dx = e.clientX - lx; dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; } else return;
    P.camYaw -= dx * 0.0032; P.camPitch = clamp(P.camPitch + dy * 0.0028, -0.15, 1.15);
  });
  canvas.addEventListener('touchstart', e => { for (const t of e.changedTouches) { if (t.clientX > innerWidth * 0.35 && touchId === null) { touchId = t.identifier; lx = t.clientX; ly = t.clientY; } } }, { passive: true });
  canvas.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === touchId) { P.camYaw -= (t.clientX - lx) * 0.006; P.camPitch = clamp(P.camPitch + (t.clientY - ly) * 0.005, -0.15, 1.15); lx = t.clientX; ly = t.clientY; } }, { passive: true });
  canvas.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === touchId) touchId = null; }, { passive: true });
  $('dialogue').addEventListener('click', () => nextLine());
  // touch controls
  const joy = $('joy'), knob = $('joyKnob'); let jid = null, jc = null;
  const jmove = t => { const dx = clamp((t.clientX - jc.x) / 50, -1, 1), dy = clamp((t.clientY - jc.y) / 50, -1, 1), m = Math.hypot(dx, dy) || 1, k = Math.min(1, m); Input.mx = dx / m * k; Input.my = -dy / m * k; knob.style.transform = `translate(${dx / m * k * 40}px,${dy / m * k * 40}px)`; };
  joy.addEventListener('touchstart', e => { const t = e.changedTouches[0]; jid = t.identifier; const r = joy.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; jmove(t); e.preventDefault(); }, { passive: false });
  joy.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === jid) jmove(t); e.preventDefault(); }, { passive: false });
  joy.addEventListener('touchend', () => { jid = null; Input.mx = Input.my = 0; knob.style.transform = ''; });
  document.querySelectorAll('#tbtns button').forEach(b => {
    const code = b.dataset.k, down = e => { e.preventDefault(); if (K[code]) return; K[code] = true; if (!G.started || G.paused) return; if (UI.dlg) { nextLine(); return; } if (code === 'KeyE') doInteract(); if (code === 'KeyF') doBark(); if (code === 'KeyG') doGive(); if (code === 'KeyX') doEatCarry(); if (code === 'Space') doJump(); if (code === 'KeyC') P.crouch = !P.crouch; };
    b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', e => { K[code] = false; e.preventDefault(); }, { passive: false });
  });
  if (matchMedia('(pointer: coarse)').matches) $('touch').classList.remove('hidden');
  $('startBtn').addEventListener('click', beginGame);
  $('jClose').addEventListener('click', closeJournal);
  $('resumeBtn').addEventListener('click', togglePause); $('muteBtn').addEventListener('click', toggleMute);
  $('gfxBtn').addEventListener('click', () => { G.gfx = G.gfx === 'high' ? 'low' : 'high'; applyGfx(); });
  $('retryBtn').addEventListener('click', respawn); $('keepBtn').addEventListener('click', () => { $('ending').classList.add('hidden'); G.paused = false; });
}
function onResize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
function applyGfx() { const lo = G.gfx === 'low'; renderer.setPixelRatio(lo ? 1 : Math.min(devicePixelRatio || 1, 1.75)); WORLD.lights.sun.castShadow = !lo; $('gfxBtn').textContent = 'Graphics: ' + (lo ? 'Low' : 'High'); onResize(); scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
function toggleMute() { Sfx.setMute(!Sfx.muted); $('muteBtn').textContent = 'Sound: ' + (Sfx.muted ? 'Off' : 'On'); if (Sfx.muted) toast('🔇 Sound off'); else toast('🔊 Sound on'); }
function togglePause() { if (UI.dlg) return; G.paused = !G.paused; $('pause').classList.toggle('hidden', !G.paused); if (G.paused && document.pointerLockElement) document.exitPointerLock(); }
function beginGame() {
  Sfx.init(); $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); G.started = true; $('fade').style.opacity = 1; LASTT = performance.now();
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { }
  setTimeout(() => { fadeTo(0, 1800); think('Brrr… it\'s getting dark. My tummy hurts.', 5); }, 100);
  setTimeout(() => toast('🐾 Press E near Old Gus to talk', 'He\'s lying by your den.'), 3500);
}

/* ============ weather / visits ============ */
function planWeather() {
  const d = G.day; G.weather.windows = d === 1 ? [[22.2, 25.6]] : (Math.random() < 0.55 ? [[rnd(13, 21), 0]] : []);
  G.weather.windows.forEach(w => { if (!w[1]) w[1] = w[0] + rnd(1.5, 3.5); });
}
function planVisits() {
  const base = (G.day - 1) * 24; if (G.day === 1) G.visits = [base + 23.5, base + 27.6]; else G.visits = [Math.random() < 0.75 ? base + rnd(22.6, 23.8) : 999, Math.random() < 0.7 ? base + 24 + rnd(2.0, 4.2) : 999].filter(x => x < 900);
}
function absTime() { return (G.day - 1) * 24 + G.t; }

/* ============ environment ============ */
let nightF = 1;
function updateEnv(dt, force) {
  const env = envAt(G.t), sd = sunDirAt(G.t), L = WORLD.lights, W = G.weather, S = WORLD.sky;
  nightF = 1 - smooth(0.7, 1.5, env.si);
  S.u.top.value.copy(env.top); S.u.hor.value.copy(env.hor); S.stars.material.opacity = env.star; S.stars.visible = env.star > 0.02;
  scene.fog.color.copy(env.fog).convertSRGBToLinear(); scene.fog.density = env.fd + W.rain * 0.007;
  const grey = new THREE.Color(0x667088).convertSRGBToLinear(); if (W.rain > 0) scene.fog.color.lerp(grey, W.rain * 0.35 * (1 - nightF * 0.6));
  L.hemi.color.copy(env.hemiS).convertSRGBToLinear(); L.hemi.groundColor.copy(env.hemiG).convertSRGBToLinear(); L.hemi.intensity = env.hi * (1 - W.rain * 0.2) + W.flash * 2.5;
  const flipY = sd.y; const lightDir = flipY > 0.02 ? sd : sd.clone().negate(); const mix = 0.35 + 0.65 * smooth(0, 0.25, Math.abs(flipY));
  L.sun.color.copy(env.sun).convertSRGBToLinear(); L.sun.intensity = env.si * mix * (1 - W.rain * 0.55);
  L.sun.position.set(P.pos.x + lightDir.x * 70, Math.max(10, lightDir.y * 70), P.pos.z + lightDir.z * 70); L.sun.target.position.set(P.pos.x, 0, P.pos.z); L.sun.target.updateMatrixWorld();
  renderer.toneMappingExposure = env.ex + W.flash * 0.4;
  S.moon.position.copy(sd).multiplyScalar(-280); S.sun.position.copy(sd).multiplyScalar(280); S.moon.material.opacity = clamp(1 - env.si / 1.2, 0, 1) * (1 - W.rain * 0.8); S.sun.material.opacity = clamp(sd.y * 3 + 0.4, 0, 1) * (1 - W.rain * 0.8); S.sun.visible = sd.y > -0.2; S.moon.visible = S.moon.material.opacity > 0.02;
  S.group.position.copy(camera.position);
  WORLD.nightMats.forEach(n => { n.m.color.copy(n.off).lerp(n.on, nightF); });
  WORLD.cityMat.emissiveIntensity = env.city * 1.2;
  const lampOn = 0.12 + 0.88 * nightF;
  WORLD.lamps.forEach(l => { l.halo.material.opacity = l.base * lampOn * (l.street ? 1 : 1); l.bulb.material.color.copy(lin(0xffe6b0)).multiplyScalar(0.35 + 0.65 * lampOn); });
  L.doors.forEach((l, i) => l.intensity = 1.5 * lampOn * (1 + Math.sin(G.clock * 20 + i * 5) * 0.03 * (i % 2)));
  L.plazaL.forEach(l => l.intensity = 1.6 * lampOn); L.den.intensity = 0.55 * (0.4 + nightF * 0.6);
  WORLD.flick.forEach(f => { const fl = 1 + (Math.sin(G.clock * 31 + f.seed) > 0.97 ? -0.4 : 0) + Math.sin(G.clock * 3 + f.seed) * 0.05; f.hs.material.opacity = f.base * (0.25 + nightF * 0.75) * fl; f.m.color.setScalar(0.45 + nightF * 0.55); });
  WORLD.tlight.forEach((l, i) => { const ph = (Math.floor(G.clock / 6)) % 3, on = i === (ph === 0 ? 2 : ph === 1 ? 1 : 0); l.visible = on; });
  // player glow (helps visibility at night)
  L.glow.position.set(P.pos.x, 1.6, P.pos.z - 0.2); L.glow.intensity = 0.15 + 0.55 * nightF;
  // rain
  W.rain = damp(W.rain, W.target, 0.35, dt); const R = WORLD.rain; R.obj.material.opacity = W.rain * 0.42; R.obj.visible = W.rain > 0.02; R.obj.position.set(P.pos.x, 0, P.pos.z);
  if (R.obj.visible) { const p = R.obj.geometry.attributes.position, sp = 17 + W.rain * 6; for (let i = 0; i < R.N; i++) { let y = p.getY(i * 2) - sp * dt, x = p.getX(i * 2) - 1.8 * dt; if (y < 0) { y += 22; x = rnd(-22, 22); p.setZ(i * 2, rnd(-22, 22)); } p.setXYZ(i * 2, x, y, p.getZ(i * 2)); p.setXYZ(i * 2 + 1, x - 0.06, y + 0.5, p.getZ(i * 2)); } p.needsUpdate = true; }
  W.flash = Math.max(0, W.flash - dt * 2.4);
  if (W.rain > 0.65) { W.thunderAt -= dt; if (W.thunderAt < 0) { W.thunderAt = rnd(14, 34); W.flash = 1; setTimeout(() => Sfx.thunder(), rnd(300, 1400)); } }
}

/* ============ player mechanics ============ */
function doJump() {
  if (G.sleeping) { wakeUp('You hop up.'); return; } if (P.action || G.talking) return;
  if (P.onGround && P.jumpCool <= 0 && G.energy > 3) { P.vy = 4.9; P.onGround = false; P.jumpCool = 0.25; G.energy -= 1.2; Sfx.tone(300, 0.1, 'sine', 0.05, 200); }
}
function doBark() {
  if (G.sleeping || P.bark > 0 || G.talking) return; P.bark = 0.45; G.barkT = 1.4; Sfx.bark(1.25); const a = P.pos;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 28), new THREE.MeshBasicMaterial({ color: 0xffeebb, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.set(a.x, 0.06, a.z); scene.add(ring); FXQ.push({ m: ring, t: 0 });
  if (CATCHER.active && CATCHER.hm.root.visible) { const d = Math.hypot(CATCHER.pos.x - a.x, CATCHER.pos.z - a.z); if (d < 24 && CATCHER.state !== 'chase') { CATCHER.alert = Math.min(1, CATCHER.alert + (P.hidden ? 0.25 : 0.55)); CATCHER.yaw += angDiff(CATCHER.yaw, Math.atan2(a.x - CATCHER.pos.x, a.z - CATCHER.pos.z)) * 0.7; say(CATCHER, 'What was that?', 1.8); } }
  if (RIVAL) { const d = Math.hypot(RIVAL.pos.x - a.x, RIVAL.pos.z - a.z); if (d < 16 && !(RIVAL.truce > 0)) { RIVAL.aggro = 7; } }
  FRIENDS.forEach(f => { if (f.friend && f.id !== 'gus' && Math.hypot(f.pos.x - a.x, f.pos.z - a.z) < 14) setTimeout(() => { Sfx.woof(rnd(0.8, 1)); say(f, 'Woof!', 1.2); }, 400); });
  if (F.gus && !F.barkTip && Math.random() < 0.0) { }
}
const FXQ = [];
function updateFXQ(dt) { for (let i = FXQ.length - 1; i >= 0; i--) { const f = FXQ[i]; f.t += dt; f.m.scale.setScalar(1 + f.t * 12); f.m.material.opacity = Math.max(0, 0.6 - f.t * 1.2); if (f.t > 0.5) { scene.remove(f.m); FXQ.splice(i, 1); } } }
function hurtPlayer(n, msg) {
  if (G.over || G.caught) return; G.hp = Math.max(0, G.hp - n); flashHurt(0.9); if (msg) toast('💢 ' + msg, '', 'bad'); Sfx.heart();
  if (G.sleeping) wakeUp(); if (P.action && P.action.cancelOnHurt !== false) P.action = null; setAction(null);
  if (G.hp <= 0) die(msg || 'The streets were too hard.');
}
function catchPlayer() {
  if (G.caught) return; G.caught = true; Sfx.net(); say(CATCHER, 'Gotcha!', 1.5, 'angry'); fadeTo(1, 900); P.action = null; setAction(null);
  setTimeout(() => {
    P.pos.set(2.2, 0, -33.5); P.vel.set(0, 0, 0); P.vy = 0; G.hp = Math.max(8, G.hp - 22); G.hunger = Math.max(0, G.hunger - 14); G.thirst = Math.max(0, G.thirst - 12); G.t += 2; if (G.t >= 24) { G.t -= 24; newDay(); }
    if (G.carry) dropCarry(true); CATCHER.hm.root.visible = false; CATCHER.van.state = 'leave'; CATCHER.state = 'off2'; CATCHER.alert = 0; WORLD.lights.flash.intensity = 0; G.caught = false; fadeTo(0, 1500);
    toast('🥅 You wriggled free and bolted home', 'Lost some health and a few hours.', 'bad'); learn('hide'); achieve('escape'); G.score += 5;
    think('That was close… I need to hide next time.', 4.5);
  }, 1400);
}
function die(reason) {
  if (G.over) return; G.over = true; G.deaths++; fadeTo(0.55, 1200); if (document.pointerLockElement) document.exitPointerLock();
  const msg = { hunger: 'hungry', thirst: 'thirsty', cold: 'cold' }; const txt = reason.includes('car') ? 'A car came too fast.' : reason.includes('Brutus') ? 'Brutus was not in a sharing mood.' : G.hunger <= 0 ? 'Hunger got the best of you.' : G.thirst <= 0 ? 'You ran out of water.' : G.warmth <= 8 ? 'The cold was too much.' : reason;
  $('deathTitle').textContent = 'The streets are hard…'; $('deathText').innerHTML = txt + '<br><br>But a stray never really gives up. You remember what you learned — <b>' + Object.keys(G.lessons).length + '</b> lessons in the journal.';
  $('death').classList.remove('hidden');
}
function respawn() {
  $('death').classList.add('hidden'); G.over = false; G.hp = 60; G.hunger = 48; G.thirst = 48; G.warmth = 70; G.energy = 70; G.sick = 0; G.wet = 0; P.pos.set(2.2, 0, -33.8); P.vel.set(0, 0, 0); P.vy = 0; G.sleeping = false; G.timeScale = 1; G.t = Math.max(G.t, 6.5) < G.t ? G.t : G.t;
  fadeTo(0, 1200); if (CATCHER.active) { CATCHER.hm.root.visible = false; CATCHER.van.state = 'leave'; CATCHER.state = 'off2'; } think('I\'m still here. I\'ll do better.', 4);
}
function newDay() {
  G.day++; toast('📅 Day ' + G.day, G.day === 2 ? 'You made it through the first night!' : 'Another day on the street.'); planWeather(); planVisits();
  if (G.day === 2) { achieve('night1'); } if (G.day === 3) achieve('day3');
  WORLD.dumpsters.forEach(d => d.stock = Math.max(d.stock || 0, 1)); G.samDay = 0;
}

/* ============ sleeping ============ */
function startSleep() {
  if (G.sleeping) return; G.sleeping = true; G.timeScale = 6; P.crouch = false; P.vel.set(0, 0, 0); P.action = null; setAction(null); fadeTo(0.35, 800); toast('💤 Sleeping…', 'Press any movement key to wake up.');
}
function wakeUp(msg) { if (!G.sleeping) return; G.sleeping = false; G.timeScale = 1; fadeTo(0, 800); if (msg) toast(msg); }

/* ============ actions ============ */
function startAction(o) { if (P.action || G.sleeping) return; P.action = Object.assign({ t: 0, dur: 1.5, label: '', pose: 'stand', cancelOnMove: true }, o); setAction(P.action.label, 0); }
function updateAction(dt, moving) {
  const a = P.action; if (!a) return;
  if (moving && a.cancelOnMove) { P.action = null; setAction(null); return; }
  a.t += dt; setAction(a.label, clamp(a.t / a.dur, 0, 1)); if (a.onTick) a.onTick(dt, a.t / a.dur);
  if (a.t >= a.dur) { P.action = null; setAction(null); if (a.onDone) a.onDone(); }
}
function dir4(d) { return d.x < 0 ? 1 : -1; }
function qText(q) { return q === 2 ? '🟢 smells fresh' : q === 1 ? '🟡 smells old' : '🔴 smells spoiled'; }
function noseQ() { return 3 + G.skills.nose.lv * 3; } function noseD() { return 10 + G.skills.nose.lv * 6; }
function digBag(b) {
  if (b.used) return; flattenBag(b); G.skills; F.dug = true; learn('dig'); Sfx.dig(); addXP('scav', 3); G.score += 3;
  const key = b.loot, f = spawnFood(key, b.pos.x + dir4(b.pos) * 0.5, b.pos.z + rnd(-0.3, 0.3), 0, true);
  if (Math.random() < 0.12 + G.skills.scav.lv * 0.06) spawnFood(rollLoot(0), b.pos.x + dir4(b.pos) * 0.7, b.pos.z + rnd(-0.5, 0.5), 0, true);
  if (CHEFS[b.rest] && CHEFS[b.rest].state === 'out' && CHEFS[b.rest].mood === 'grumpy') say(CHEFS[b.rest], 'HEY! Not my bags!', 2, 'angry');
}
function digDumpster(d, top) {
  if (!d.stock) { think('Nothing left in there…', 2); return; } d.stock--; F.dug = true; learn('dig'); if (top) { F.diver = (F.diver || 0) + 1; if (F.diver >= 3) achieve('diver'); }
  Sfx.dig(); addXP('scav', top ? 5 : 3); G.score += top ? 6 : 3; const tier = top ? 2 : 1, n = top ? (Math.random() < 0.5 + G.skills.scav.lv * 0.06 ? 2 : 1) : 1, dr = dir4(d);
  for (let i = 0; i < n; i++) spawnFood(rollLoot(tier), d.x + dr * (top ? 1.0 : 0.9), d.z + rnd(-0.7, 0.7), 0, true);
  if (top) { const c = CHEFS[d.restaurant]; if (c && c.state === 'out' && c.mood !== 'kind') { say(c, 'Hey! Out of my dumpster!', 2, 'angry'); } }
}
function eatFood(def, fromCarry) {
  const full = G.hunger >= 98; G.hunger = clamp(G.hunger + def.hunger, 0, 100); if (def.hp) { G.hp = clamp(G.hp + def.hp, 0, 100); if (def.hp < 0) { flashHurt(0.5); } }
  if (def.sick) G.sick += def.sick; if (def.lesson) learn(def.lesson);
  if (def.q === 0) { Sfx.bad(); toast('🤢 Blegh! ' + def.name, 'That was a bad idea. Sniff before you eat!', 'bad'); think('Ugh… my tummy…', 3); }
  else { Sfx.eat(); if (!F.ate) { F.ate = true; achieve('firstmeal'); toast('🍖 Yum!', def.name + ' (+' + def.hunger + ')', 'good'); } }
  if (def.q === 2 && !full) { addXP('nose', 1); } F.ate = true; if (def.hp && G.hp <= 0) die('Poisoned.'); G.score += def.q === 2 ? 4 : 0;
}
function doEatCarry() { if (!G.carry || P.action || G.sleeping) return; const c = G.carry; if (c.def.toy) { think('That\'s for playing, not eating!', 2); return; } dropCarry(false, true); startAction({ label: 'Eating ' + c.def.name, dur: 1.4, pose: 'stand', eat: true, onDone: () => eatFood(c.def) }); Sfx.eat(); }
function dropCarry(silent, consumed) {
  if (!G.carry) return; const c = G.carry; P.dog.head.remove(c.mesh); G.carry = null; if (!silent && !consumed) spawnFood(c.key, P.pos.x + Math.sin(P.yaw) * 0.6, P.pos.z + Math.cos(P.yaw) * 0.6, 0, false);
}
function pickUp(f) {
  if (G.carry) { think('My mouth is full.', 2); return; } removeFood(f); const m = makeFoodMesh(f.def); m.scale.setScalar(0.6); m.position.set(0, -0.08, 0.2); m.rotation.set(0.4, 0, 0); P.dog.head.add(m); G.carry = { def: f.def, key: f.key, mesh: m }; Sfx.pickup();
}
/* ---- toys: play, fetch, throw ---- */
function playToy(f) {
  removeFood(f); startAction({ label: 'Playing!', dur: 2.2, pose: 'stand', eat: false, onTick: dt => { G.energy = Math.max(0, G.energy - dt * 2); }, onDone: () => { spawnFood(f.key, P.pos.x + Math.sin(P.yaw) * 1.1, P.pos.z + Math.cos(P.yaw) * 1.1, 0, true); G.hp = Math.min(100, G.hp + 2); addXP('charm', 1); G.score += 3; Sfx.good(); if (!F.played) { F.played = true; toast('🎾 Play is good for puppies', 'It builds charm — and friends love a game of fetch.', 'good'); } } });
}
function throwToy(c) {
  dropCarry(true); const f = spawnFood(c.key, P.pos.x + Math.sin(P.yaw) * 0.6, P.pos.z + Math.cos(P.yaw) * 0.6, 0.5, true); f.vy = 4.2; f.vx = Math.sin(P.yaw) * 4.2; f.vz = Math.cos(P.yaw) * 4.2; Sfx.pickup(); return f;
}
function playWith(who, name, c) { const f = throwToy(c); G.score += 6; addXP("charm", 1.5); Sfx.good(); return f; }
function doGive() {
  if (G.sleeping || P.action || G.talking) return;
  if (G.carry && G.carry.def.toy) {
    const c = G.carry; let tgt = null, td = 4;
    FRIENDS.forEach(f => { const d = Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z); if (d < td && f.id !== 'gus' && f.id !== 'brutus') { td = d; tgt = f; } });
    const sd = Math.hypot(SAM.pos.x - P.pos.x, SAM.pos.z - P.pos.z);
    if (tgt) { playWith('friend', tgt.name, c); tgt.trust = Math.min(3, tgt.trust + 1); tgt.met = true; say(tgt, pick(['Fetch! Fetch!', 'Wheee!', 'Throw it again!', 'Best game ever!']), 2.2); toast('🎾 You played with ' + tgt.name, 'Trust ' + tgt.trust + '/3', 'good'); learn('pack'); checkFriend(tgt); return; }
    if (sd < 3) { playWith('sam', 'Sam', c); say(SAM, pick(['Ha! Go get it, kid.', 'Good arm on me, huh?', 'Fetch, little buddy!']), 2.6); if (!F.playedSam) { F.playedSam = true; G.samTrust = Math.min(5, G.samTrust + 1); toast('💛 Sam laughs — he likes you', 'Trust ' + G.samTrust, 'good'); learn('kind'); } return; }
    throwToy(c); think('Fetch it! 🎾', 1.6); return;
  }
  if (!G.carry) { // pick up nearest food
    let best = null, bd = 1.5; FOODS_ON.forEach(f => { const d = Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z); if (d < bd && Math.abs(f.pos.y - P.pos.y) < 1) { bd = d; best = f; } }); if (best) pickUp(best); return;
  }
  const c = G.carry; let tgt = null, td = 3.2;
  FRIENDS.forEach(f => { const d = Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z); if (d < td && f.id !== 'gus') { td = d; tgt = f; } });
  if (tgt && tgt.id === 'brutus') { if (c.def.q === 2) { if (giveToBrutus(c)) { dropCarry(true); } } else think('He won\'t take that.', 2); return; }
  if (tgt) { dropCarry(true); tgt.trust = Math.min(3, tgt.trust + 2); tgt.met = true; Sfx.eat(); say(tgt, pick(['Thanks, pup!', 'Mmm! For me?', 'You\'re kind.']), 2.2); toast('🐕 You shared with ' + tgt.name, 'Trust ' + tgt.trust + '/3', 'good'); G.score += 8; learn('pack'); checkFriend(tgt); return; }
  const sd = Math.hypot(SAM.pos.x - P.pos.x, SAM.pos.z - P.pos.z); if (sd < 2.6 && c.def.q === 2) { dropCarry(true); G.samTrust = Math.min(5, G.samTrust + 1); say(SAM, 'For me? …Ha. Thanks, little buddy.', 3); toast('💛 Sam is touched', 'Trust ' + G.samTrust, 'good'); learn('kind'); return; }
  dropCarry(); Sfx.pickup();
}
function checkFriend(f) {
  if (!f.friend && f.trust >= 3) { f.friend = true; f.following = true; G.score += 40; toast('💛 ' + f.name + ' is your friend!', 'They\'ll follow you. Press E to tell them to stay or follow.', 'good'); Sfx.good(); achieve('friend1'); learn('pack'); renderJournal(); if (friendCount() >= 2) achieve('pack3'); }
}

/* ============ interactions ============ */
function findTargets() {
  const pp = P.pos, out = [], inS = G.sniffing; const add = (d, prio, label, sub, act) => out.push({ d: d - prio, label, sub, act });
  const near = (x, z, r) => { const d = Math.hypot(pp.x - x, pp.z - z); return d < r ? d : -1; };
  BAGS.forEach(b => { if (b.used) return; const d = near(b.pos.x, b.pos.z, 1.5); if (d >= 0 && P.pos.y < 0.6) add(d, 0.2, 'Dig through the trash', inS && d < noseQ() ? 'It smells ' + (FOODS[b.loot].q === 2 ? 'like something good 🟢' : FOODS[b.loot].q === 1 ? 'old 🟡' : 'rotten 🔴') : 'Hold Q to sniff first', () => startAction({ label: 'Digging…', dur: 2.3 - G.skills.scav.lv * 0.12, pose: 'stand', dig: true, onDone: () => digBag(b) })); });
  WORLD.dumpsters.forEach(dm => {
    const fx = dm.x + dir4(dm) * 0.95, fz = dm.z, dFront = Math.hypot(pp.x - fx, pp.z - fz);
    if (P.pos.y > 0.85 && Math.abs(pp.x - dm.x) < 0.7 && Math.abs(pp.z - dm.z) < 1.1) { add(0.5, 3, dm.stock ? 'Dive into the dumpster!' : 'Dumpster (empty)', dm.stock ? 'Best leftovers are in here' : '', () => { if (dm.stock) startAction({ label: 'Rummaging…', dur: 2.6, pose: 'stand', dig: true, cancelOnMove: true, onDone: () => digDumpster(dm, true) }); else think('Picked clean.', 2); }); }
    else if (dFront < 1.6 && P.pos.y < 0.6) add(dFront, 0.1, dm.stock ? 'Dig at the bottom of the dumpster' : 'Dumpster (empty)', dm.stock ? 'Higher ground has better stuff — jump up!' : '', () => { if (dm.stock) startAction({ label: 'Digging…', dur: 2.4, pose: 'stand', dig: true, onDone: () => digDumpster(dm, false) }); else think('Nothing left. Wait for the bags to come out.', 3); });
  });
  FOODS_ON.forEach(f => { const d = near(f.pos.x, f.pos.z, 1.3); if (d >= 0 && Math.abs(f.pos.y - P.pos.y) < 1.2 && f.vy === 0 && f.def.toy) { add(d, 1, 'Play with the ' + f.def.name.toLowerCase(), 'Pounce! · <kbd>G</kbd> carry it and play fetch', () => playToy(f)); return; } if (d >= 0 && Math.abs(f.pos.y - P.pos.y) < 1.2 && f.vy === 0) { const known = inS && d < noseQ(); add(d, 1, 'Eat ' + (known || d < 0.8 ? f.def.name : 'the scraps'), (known ? qText(f.def.q) + ' · ' : 'Hold Q to check · ') + '<kbd>G</kbd> carry it', () => { removeFood(f); startAction({ label: 'Eating ' + f.def.name, dur: 1.5, pose: 'stand', eat: true, onDone: () => eatFood(f.def) }); Sfx.eat(); }); } });
  WORLD.taps.forEach(t => { const d = near(t.x, t.z, 1.4); if (d >= 0) add(d, 1.5, 'Drink clean water', 'Safe and fresh', () => startAction({ label: 'Drinking…', dur: 2.4, drink: true, onTick: dt => { G.thirst = Math.min(100, G.thirst + dt * 16); }, onDone: () => { F.drank = true; learn('water'); G.sick = Math.max(0, G.sick - 10); Sfx.drink(); addXP('nose', 0.5); } })); });
  WORLD.puddles.forEach(p => { const d = near(p.x, p.z, p.r + 0.5); if (d >= 0 && p.mesh.scale.x > 0.45) add(d, -0.4, 'Drink from the puddle', 'Risky — could make you sick', () => startAction({ label: 'Lapping…', dur: 2.0, drink: true, onTick: dt => { G.thirst = Math.min(100, G.thirst + dt * 14); }, onDone: () => { F.drank = true; learn('water'); Sfx.drink(); if (Math.random() < 0.3 - G.skills.nose.lv * 0.03) { G.sick += 30; toast('🤢 Tasted funny…', 'Puddles can make you sick.', 'bad'); } } })); });
  const dd = near(WORLD.den.x, WORLD.den.z, 1.7); if (dd >= 0 && inHide(pp.x, pp.z)) add(dd, 2, 'Sleep in the den', G.t > 6 && G.t < 18 ? 'A nap in daylight is fine too' : 'Warm, hidden, and safe', () => { if (G.energy > 96 && G.t > 6 && G.t < 20) think('I\'m not tired yet.', 2); else startSleep(); });
  FRIENDS.forEach(f => { const r = f.id === 'gus' ? 3 : 2.6, d = near(f.pos.x, f.pos.z, r); if (d < 0) return; if (f.id === 'brutus') { if (RIVAL.truce > 0 && d < 3) add(d, 0, 'Brutus (resting)', 'He\'s calm. For now.', () => { think('Better not push my luck.', 2); }); return; } if (f.id === 'biscuit' && f.fear > 0.3 && !f.friend) return; const lab = f.id === 'gus' ? 'Talk to Old Gus' : !f.met ? 'Greet ' + f.name : f.friend ? (f.following ? 'Tell ' + f.name + ' to stay' : 'Ask ' + f.name + ' to follow') : 'Befriend ' + f.name; add(d, 2, lab, f.id === 'gus' ? '' : (f.friend ? '' : '<kbd>G</kbd> share food to speed things up'), () => interactDog(f)); });
  const sd = near(SAM.pos.x, SAM.pos.z, 2.8); if (sd >= 0) add(sd, 2, 'Sit with Old Sam', 'Warm, kind, and smells like soup', () => interactSam());
  CUSTOMERS.forEach(c => { if (!c.vis) return; const d = near(c.pos.x, c.pos.z, 2.6); if (d >= 0) add(d, 0.6, 'Beg 🥺', 'Sit and give your best puppy eyes', () => beg(c)); });
  CHEFS.forEach(c => { if (c.state !== 'out') return; const d = near(c.pos.x, c.pos.z, 3); if (d >= 0) add(d, 0.6, 'Beg 🥺', '', () => beg(c)); });
  if (VENDOR.vis) { const d = near(VENDOR.pos.x, VENDOR.pos.z, 3); if (d >= 0) add(d, 0.6, 'Beg at the hot dog cart 🥺', '', () => beg(VENDOR)); }
  PEDS.forEach(p => { if (!p.vis) return; const d = near(p.pos.x, p.pos.z, 2.3); if (d >= 0) add(d, 0.2, 'Beg 🥺', '', () => beg(p)); });
  RATS.forEach(r => { if (r.hidden > 0) return; const d = near(r.pos.x, r.pos.z, 1.7); if (d >= 0 && r.state !== 'dead') add(d, 1, 'Pounce!', 'Stay low, strike fast', () => pounce(r)); });
  const cd = near(CAT.pos.x, CAT.pos.z, 2.0); if (cd >= 0 && P.pos.y > 0.5) add(cd, 2, 'Greet Mochi the cat', '', () => interactCat());
  const fl = near(1.4, ZE + 0.5, 2.2); if (fl >= 0) add(fl, 0, 'Read the flyer', '', () => readFlyer());
  return out.sort((a, b) => a.d - b.d);
}
function doInteract() {
  if (G.talking || G.sleeping || P.action) return; const t = findTargets()[0]; if (!t) return; t.act();
}
function beg(h) {
  P.vel.set(0, 0, 0); P.yaw = Math.atan2(h.pos.x - P.pos.x, h.pos.z - P.pos.z); Sfx.whimper();
  startAction({ label: 'Looking adorable…', dur: 2.6, pose: 'beg', cancelOnMove: true, onTick: (dt, k) => { if (k > 0.25 && Math.random() < dt * 0.4) Sfx.whimper(); }, onDone: () => {
    F.begged = true; learn('beg'); addXP('charm', 3); const r = begFrom(h);
    if (r.ok) { say(h, r.line, 3); const key = h.type === 'vendor' ? 'sausage' : pick(['crust', 'burger', 'noodles', 'wing', 'fries', 'sausage', 'bread']); spawnFood(key, h.pos.x + Math.sin(h.yaw) * 0.7, h.pos.z + Math.cos(h.yaw) * 0.7, 0.3, true); G.score += 6; Sfx.good(); addXP('charm', 2); if (h.type === 'sam') { } }
    else { say(h, r.line, 2.6, r.angry ? 'angry' : ''); if (r.angry) { const a = Math.atan2(P.pos.x - h.pos.x, P.pos.z - h.pos.z); P.vel.x += Math.sin(a) * 4; P.vel.z += Math.cos(a) * 4; Sfx.yelp(); } else if (!r.soft) think('Maybe next time…', 2.5); }
  } });
}
function pounce(r) {
  const dx = r.pos.x - P.pos.x, dz = r.pos.z - P.pos.z; P.yaw = Math.atan2(dx, dz); Sfx.pounce();
  startAction({ label: 'Pounce!', dur: 0.45, pose: 'stand', pounce: true, cancelOnMove: false, onTick: (dt, k) => { const d = Math.hypot(r.pos.x - P.pos.x, r.pos.z - P.pos.z); if (k < 0.6) { P.pos.x += Math.sin(P.yaw) * 5.5 * dt; P.pos.z += Math.cos(P.yaw) * 5.5 * dt; collide(P.pos, P.r, P.pos.y); } if (d < 0.6 && r.state !== 'dead') { catchRat(r); } }, onDone: () => { if (r.state !== 'dead') { think('Missed! Too slow…', 2); addXP('stealth', 0.5); } } });
}
function catchRat(r) {
  r.state = 'dead'; r.m.root.visible = false; r.hidden = 60; r.speed = 0; Sfx.squeak(); F.rat = true; learn('hunt'); achieve('ratcatch'); addXP('scav', 3); addXP('stamina', 1); G.score += 12;
  spawnFood('ratmeat', P.pos.x + Math.sin(P.yaw) * 0.4, P.pos.z + Math.cos(P.yaw) * 0.4, 0, false); toast('🐀 Got it!', 'Fresh food.', 'good');
}
function interactCat() {
  Sfx.meow(); if (!CAT.met) { CAT.met = true; startDialogue('Mochi the cat', ['*The orange cat eyes you coolly.*', 'Mrrow. You\'re not as loud as the others. Fine.', 'Warm air comes out of the grate by the bakery wall. I sleep there when the nights bite. Don\'t tell the big dogs.'], () => { G.flags.warmKnown = true; learn('warm'); G.score += 10; }); } else { say(CAT, pick(['Mrrow.', 'Purr…', 'Mind the warm vent.']), 2.2); }
}
function readFlyer() {
  startDialogue('Flyer', ['"LOST PUPPY. Answers to Buddy. Please call — we miss him very much."', 'The picture shows a pup with floppy ears and big eyes. Tan fur. A white chest.', 'It looks a little like you. The paper is torn and old.'], () => { think('Maybe someone is looking…', 4); achieve('hope'); });
}
function interactSam() {
  const sam = SAM;
  if (!F.metSam) { F.metSam = true; startDialogue('Old Sam', ['*A bearded man in a beanie holds out a hand, slowly.*', 'Easy, little guy. Name\'s Sam. I won\'t hurt you.', 'You\'re skinny as a rail. Come, sit. The fire\'s free.'], () => { G.samTrust = 1; learn('kind'); G.score += 15; }); return; }
  if (G.t - 0 && (G.clock - (G.samPet || -99)) < 25) { say(sam, pick(['Good pup.', 'Stay as long as you like.', 'You remind me of a dog I had.']), 2.5); return; }
  G.samPet = G.clock; G.samTrust = Math.min(5, G.samTrust + 1); addXP('charm', 3); G.warmth = Math.min(100, G.warmth + 10); Sfx.good(); toast('💛 Sam pets you', 'Trust ' + G.samTrust + '/5', 'good');
  if (G.samTrust >= 2 && G.samDay !== G.day) { G.samDay = G.day; setTimeout(() => { say(sam, 'Here — I saved you some of my supper.', 3.2); spawnFood(pick(['sausage', 'burger', 'noodles']), sam.pos.x - 0.8, sam.pos.z - 0.6, 0.4, true); }, 900); } else say(sam, pick(['Who\'s a good boy?', 'You\'re warm, at least.', 'Rough night, huh?']), 2.5);
  if (G.samTrust >= 3 && G.day >= 3) checkEnding();
}
function interactDog(e) {
  if (e.id === 'gus') { gusTalk(); return; }
  if (!e.met) {
    e.met = true; const lines = e.id === 'pepper' ? ['*A black dog bounds up, tail a blur.*', 'New pup! I\'m Pepper! Do you play? You look like you play.', 'Bakery gets fresh bread at dawn — the crates by its back door! Remember that.'] : ['*A golden pup peeks out from behind the crates, ears flat.*', '…h-hi. I\'m Biscuit. Sorry. Big dogs scare me.', 'Brutus guards the junkyard. He bites. Please be gentle…'];
    startDialogue(e.name, lines, () => { e.trust = 1; e.greetCool = G.clock; G.score += 8; renderJournal(); }); return;
  }
  if (e.friend) { e.following = !e.following; say(e, e.following ? 'Right behind you!' : 'I\'ll wait here.', 2); Sfx.woof(1.1); return; }
  if (G.clock - (e.greetCool || -99) < 6) { say(e, '…', 1.5); return; }
  e.greetCool = G.clock; e.trust = Math.min(3, e.trust + 1); P.vel.set(0, 0, 0); Sfx.whimper(); say(e, pick(['*sniff sniff*', '*wags tail*', 'You smell like the alley. Good.']), 2); toast('🐕 ' + e.name + ' warms up to you', 'Trust ' + e.trust + '/3'); addXP('charm', 2); checkFriend(e);
}
function gusTalk() {
  const obj = currentObjective(), id = obj ? obj.id : 'free';
  if (!F.gus) { startDialogue('Old Gus', ['*A gray dog with one cloudy eye lifts his head.*', 'Another little one on the street… Name\'s Gus. I\'ve been here since before the neon signs.', 'Listen close, pup. Three things keep a stray alive: water, food, and warmth.', 'Water first. There\'s a leaky tap on the left wall, by the ramen shop. Go on.', 'And hold Q to sniff. A good nose is worth more than good eyes out here.'], () => { F.gus = true; G.score += 10; G.flags.gusMet = true; FRIENDS[0].met = true; toast('📖 Journal', 'Press Tab to open your Survival Journal.'); }); return; }
  const tips = {
    water: ['The pipe by the ramen shop. Left side. Drip, drip. Press E on it.'],
    sniff: ['Hold Q. Smells are colored: green is fresh, yellow is old, red is trouble.', 'Your nose gets stronger the more you use it.'],
    dig: ['The restaurants leave bags behind their back doors. Start with the ramen shop.', 'Sniff first. Chocolate, onions, moldy things — they\'ll put you down for a day.'],
    eat: ['Eat when it smells fresh. Pick things up with G if you want to carry them.'],
    jump: ['See the crates by the dumpster? Hop up with Space. The good stuff is on top.'],
    beg: ['Humans eat at tables out front, by the plaza. Sit still. Look hungry. Some will share.', 'Watch the road, though. Cars don\'t stop for puppies.'],
    friend: ['There\'s a shy golden one on the left, and a loud black one by the old man\'s fire. Approach slow. Share food.'],
    hide: ['At night the van comes. A man with a net. Hide in a dark place, like the den, and stay still. Crouch with C.'],
    sleep: ['Cold is the real killer. Sleep in the den, or beside the fire barrel. Friends keep you warm too.'],
    free: ['You\'re doing well, pup. Sam by the fire is a good man. Make friends. Find a home.']
  };
  startDialogue('Old Gus', tips[id] || ['Stay low. Stay smart. Stay together.'], () => { });
}
function checkEnding() { if (G.ended) return; if (endingReady()) { G.ended = true; setTimeout(() => { G.paused = true; $('endText').innerHTML = 'Pepper at your side, Biscuit curled close, and Old Sam\'s fire warm on your fur. The streets are still hard — but you aren\'t alone anymore.<br><br>You survived <b>' + G.day + ' days</b>, learned <b>' + Object.keys(G.lessons).length + '/' + LESSONS.length + '</b> lessons, and earned <b>' + G.score + '</b> street smarts.'; $('ending').classList.remove('hidden'); if (document.pointerLockElement) document.exitPointerLock(); }, 1500); } }

/* ============ sniffing ============ */
const SCENT = { sprites: [], icons: {} };
function scentIcon(e, col) { const k = e + col; return SCENT.icons[k] || (SCENT.icons[k] = makeIcon(e, col)); }
function scentList() {
  const L = [], nd = noseD(), nq = noseQ(), px = P.pos.x, pz = P.pos.z; const add = (x, z, y, emoji, col, w) => { const d = Math.hypot(px - x, pz - z); if (d < nd && d > 0.6) L.push({ x, z, y, emoji, col, a: 1 - d / nd, d }); };
  const qcol = q => q === 2 ? '#5be07a' : q === 1 ? '#f0d050' : '#ff5a5a';
  BAGS.forEach(b => { if (b.used) return; const d = Math.hypot(px - b.pos.x, pz - b.pos.z), q = FOODS[b.loot].q; add(b.pos.x, b.pos.z, 0.9, d < nq ? (q === 2 ? '🍖' : q === 1 ? '🍞' : '☠️') : '❓', d < nq ? qcol(q) : '#ddd'); });
  FOODS_ON.forEach(f => { const d = Math.hypot(px - f.pos.x, pz - f.pos.z), q = f.def.q; add(f.pos.x, f.pos.z, f.pos.y + 0.6, d < nq ? f.def.icon : '❓', d < nq ? qcol(q) : '#ddd'); });
  WORLD.dumpsters.forEach(d => { if (d.stock) add(d.x, d.z, 1.7, '🗑️', '#e8c070'); });
  WORLD.taps.forEach(t => add(t.x, t.z, 1.2, '💧', '#6ac8ff')); WORLD.puddles.forEach(p => { if (Math.hypot(px - p.x, pz - p.z) < 14) add(p.x, p.z, 0.4, '💧', '#4a78a8'); });
  add(WORLD.den.x, WORLD.den.z, 1.6, '🏠', '#ffd98a'); add(WORLD.barrel.x, WORLD.barrel.z, 2.2, '🔥', '#ff9a40'); if (F.warmKnown) add(WORLD.warmSpot.x, WORLD.warmSpot.z, 1.0, '♨️', '#ff9a40');
  FRIENDS.forEach(f => { if (f.id === 'brutus') add(f.pos.x, f.pos.z, 1.8, '⚠️', '#ff5a5a'); else if (f.met || f.id === 'gus') add(f.pos.x, f.pos.z, 1.2 * f.size, '🐕', '#6ae0ff'); });
  RATS.forEach(r => { if (r.hidden <= 0 && r.state !== 'dead') add(r.pos.x, r.pos.z, 0.5, '🐀', '#c0a090'); });
  if (CATCHER.active && CATCHER.hm.root.visible) add(CATCHER.pos.x, CATCHER.pos.z, 2.4, '⚠️', '#ff3030');
  return L;
}
function updateScent(dt) {
  const on = P.sniff && !G.sleeping, ov = $('sniffOverlay'); ov.style.opacity = on ? 1 : 0; G.sniffing = on;
  const list = on ? scentList() : []; while (SCENT.sprites.length < list.length) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 50; scene.add(s); SCENT.sprites.push(s); }
  SCENT.sprites.forEach((s, i) => { const it = list[i]; if (!it) { s.visible = false; return; } s.visible = true; s.material.map = scentIcon(it.emoji, it.col); s.material.needsUpdate = false; s.material.opacity = clamp(0.35 + it.a * 0.9, 0, 1); const sc = 0.35 + it.d * 0.045; s.scale.set(sc, sc, 1); s.position.set(it.x, it.y + Math.sin(G.clock * 3 + i) * 0.05 + (it.d > 8 ? it.d * 0.02 : 0), it.z); });
  if (on) { G.sniffT += dt; if (G.sniffT > 1.2 && !F.sniffed) { F.sniffed = true; learn('sniff'); } if (list.length) addXP('nose', dt * 0.25); } else G.sniffT = Math.max(0, G.sniffT - dt);
}

/* ============ stats / survival ============ */
function updateSurvival(dt, gdt) {
  const run = P.running && P.speed > 1, sl = G.sleeping, pp = P.pos; const hT = Math.hypot(pp.x - WORLD.barrel.x, pp.z - WORLD.barrel.z);
  const sheltered = isSheltered(pp.x, pp.z) || pp.y > 2.8; G.sheltered = sheltered; const den = inHide(pp.x, pp.z); const inDen = den && den.name === 'den';
  G.nearFire = hT < 5.2; const warmVent = Math.hypot(pp.x - WORLD.warmSpot.x, pp.z - WORLD.warmSpot.z) < WORLD.warmSpot.r;
  const buddies = FRIENDS.filter(f => f.friend && f.id !== 'gus' && Math.hypot(f.pos.x - pp.x, f.pos.z - pp.z) < 1.8).length; G.packWarm = buddies > 0;
  // time of day cold
  const dayHeat = smooth(7, 11, G.t) * (1 - smooth(17, 20, G.t));
  let cold = 0.05 + 0.34 * nightF * (1 - dayHeat); if (G.weather.rain > 0.1) { const rw = G.weather.rain * (sheltered ? 0.15 : 1); cold += rw * 0.4; G.wet = Math.min(1, G.wet + rw * dt * 0.12); if (rw > 0.3) learn('rain'); } G.wet = Math.max(0, G.wet - dt * (sheltered ? 0.05 : 0.01) - (G.nearFire ? dt * 0.08 : 0)); cold += G.wet * 0.2;
  let heat = 0; if (G.nearFire) { heat += 2.4 * (1 - hT / 5.2); cold *= 0.4; } if (inDen) cold *= 0.2; else if (sheltered) cold *= 0.8; if (warmVent) { heat += 1.1; cold *= 0.4; } if (buddies) { heat += 0.38 * buddies; cold *= 0.7; } if (dayHeat > 0.3 && !sheltered && G.weather.rain < 0.2) heat += 0.18 * dayHeat;
  if (sl) cold *= 0.8;
  G.warmth = clamp(G.warmth + (heat - cold) * gdt, 0, 100);
  if (G.warmth < 40 && (G.nearFire || warmVent || inDen)) learn('warm'); if (G.nearFire && G.warmth > 70 && F.coldNight) learn('warm');
  if (cold > 0.3 && G.warmth < 60) F.coldNight = true;
  const sk = 1 - (G.skills.stamina.lv - 1) * 0.05;
  G.hunger = clamp(G.hunger - gdt * 0.15 * (run ? 1.3 : 1) * (sl ? 0.35 : 1), 0, 100); G.thirst = clamp(G.thirst - gdt * 0.21 * (run ? 1.3 : 1) * (sl ? 0.4 : 1), 0, 100);
  if (run) { G.energy = clamp(G.energy - dt * 4.6 * sk, 0, 100); addXP('stamina', dt * 0.12); } else if (sl) G.energy = clamp(G.energy + dt * 5.5, 0, 100); else if (P.pose === 'lie') G.energy = clamp(G.energy + dt * 2.8, 0, 100); else if (P.pose === 'sit' || P.pose === 'crouch' && P.speed < 0.2) G.energy = clamp(G.energy + dt * 1.2, 0, 100); else G.energy = clamp(G.energy - gdt * 0.05, 0, 100);
  if (G.sick > 0) G.sick = Math.max(0, G.sick - gdt * (sl ? 3 : 0.6));
  let dmg = 0; if (G.hunger <= 0) dmg += 0.35; if (G.thirst <= 0) dmg += 0.55; if (G.warmth <= 8) dmg += 0.55; if (G.sick > 0) dmg += 0.22;
  if (dmg > 0) { G.hp = Math.max(0, G.hp - dmg * gdt); if (G.hp <= 0) die(G.thirst <= 0 ? 'thirst' : G.hunger <= 0 ? 'hunger' : 'cold'); }
  else if (G.hunger > 25 && G.thirst > 25 && G.warmth > 25) G.hp = Math.min(100, G.hp + gdt * (sl ? 1.4 : 0.45));
  G.thoughtCD -= dt; if (G.thoughtCD < 0 && !G.talking && !G.sleeping) {
    const msgs = []; if (G.hunger < 22) msgs.push('My tummy is growling so loud…'); if (G.thirst < 22) msgs.push('So thirsty… need water.'); if (G.warmth < 28) msgs.push('So cold… I need to warm up.'); if (G.energy < 18) msgs.push('My legs are tired…'); if (G.sick > 0 && Math.random() < 0.5) msgs.push('I feel sick…'); if (G.wet > 0.7) msgs.push('Soaked to the bone. Find shelter!');
    if (msgs.length) { think(pick(msgs), 3.5); G.thoughtCD = 28; Sfx.whimper(); }
  }
  if (G.hp < 25) { if (Math.floor(G.clock * 1.4) !== Math.floor((G.clock - dt) * 1.4)) Sfx.heart(); }
}

/* ============ main update ============ */
function updatePlayer(dt) {
  const fwd = tmpV.set(Math.sin(P.camYaw), 0, Math.cos(P.camYaw)); let ix = (K.KeyD || K.ArrowRight ? -1 : 0) + (K.KeyA || K.ArrowLeft ? 1 : 0) + Input.mx * -1, iz = (K.KeyW || K.ArrowUp ? 1 : 0) + (K.KeyS || K.ArrowDown ? -1 : 0) + Input.my;
  // right vector = (-cos, sin) ; ix positive means left; fix signs below
  const rx = -Math.cos(P.camYaw), rz = Math.sin(P.camYaw); const mxIn = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) - Input.mx * -1 * 0 + Input.mx; ix = mxIn;
  let dx = Math.sin(P.camYaw) * iz + rx * ix, dz = Math.cos(P.camYaw) * iz + rz * ix; const mag = Math.hypot(dx, dz); const wants = mag > 0.1 && !G.talking;
  if (wants) { dx /= mag; dz /= mag; }
  if (G.sleeping && wants) wakeUp('You stretch and get up.');
  P.sniff = !!K.KeyQ && !G.sleeping; const sick = G.sick > 0 ? 0.85 : 1, tired = G.energy < 8 ? 0.8 : 1, hungry = G.hunger < 8 ? 0.85 : 1;
  P.running = !!(K.ShiftLeft || K.ShiftRight) && G.energy > 6 && wants && !P.crouch && !P.sniff; if (P.running && G.energy <= 6) P.running = false;
  let sp = P.running ? 5.7 : (P.crouch ? 1.35 : (P.sniff ? 1.2 : 2.7)); sp *= sick * tired * hungry * (G.weather.rain > 0.4 ? 0.96 : 1);
  const busy = P.action && !(P.action.pounce); if (busy || G.sleeping) sp = 0;
  const tvx = wants ? dx * sp : 0, tvz = wants ? dz * sp : 0; const k = Math.min(1, dt * (wants ? 9 : 12)); P.vel.x += (tvx - P.vel.x) * k; P.vel.z += (tvz - P.vel.z) * k;
  const pounceLock = P.action && P.action.pounce; if (!pounceLock) { P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; }
  P.speed = Math.hypot(P.vel.x, P.vel.z);
  if (P.speed > 0.35 && !busy) { const want = Math.atan2(P.vel.x, P.vel.z); P.yaw += angDiff(P.yaw, want) * Math.min(1, dt * 11); }
  // vertical
  const gy = groundAt(P.pos.x, P.pos.z, P.pos.y, P.r); P.jumpCool -= dt;
  if (!P.onGround || P.pos.y > gy + 0.001) { P.vy -= 16 * dt; P.pos.y += P.vy * dt; if (P.pos.y <= gy) { P.pos.y = gy; if (P.vy < -4) Sfx.step(true); P.vy = 0; P.onGround = true; } else P.onGround = false; }
  else { P.pos.y = gy; P.vy = 0; P.onGround = true; }
  if (P.onGround && gy > P.pos.y) P.pos.y = gy;
  collide(P.pos, P.r, P.pos.y);
  if (P.pos.y > 0.85 && !F.climbed) { F.climbed = true; learn('climb'); G.score += 10; addXP('stamina', 2); }
  if (P.pos.y > 0.45 && !F.crate) { F.crate = true; }
  // pose
  P.hidden = false; const hz = inHide(P.pos.x, P.pos.z); if (hz) { const still = P.speed < 0.5; P.hidden = hz.name === 'den' ? still || P.crouch : (P.crouch || P.pose === 'lie') && still; }
  G.hidden = P.hidden; if (wants) P.still = 0; else P.still += dt;
  let pose = 'stand'; if (G.sleeping) pose = 'sleep'; else if (P.action && P.action.pose === 'beg') pose = 'beg'; else if (P.crouch) pose = P.still > 1.6 ? 'lie' : 'crouch'; else if (P.still > 5 && !P.action) pose = 'sit'; if (P.pose !== pose && pose === 'lie') { }
  P.pose = pose;
  // footsteps
  if (P.speed > 0.8 && P.onGround) { P.stepT = (P.stepT || 0) + dt * P.speed * 0.7; if (P.stepT > 1) { P.stepT = 0; if (!P.crouch) Sfx.step(G.weather.rain > 0.2); } }
  P.bark = Math.max(0, P.bark - dt); G.barkT = Math.max(0, G.barkT - dt);
  updateAction(dt, wants && P.action && P.action.cancelOnMove && mag > 0.5);
  // dog anim
  const a = P.action || {};
  updateDog(P.dog, dt, { speed: P.speed, pose: G.sleeping ? 'sleep' : pose, sniff: P.sniff || a.drink || a.dig, eat: a.eat || a.drink, bark: P.bark > 0.2, wag: G.hunger < 25 || G.hp < 30 ? 0.05 : (pose === 'beg' ? 0.95 : (G.warmth > 40 ? 0.35 : 0.1)), mood: (G.hp < 35 || G.hunger < 20) ? 'sad' : '', scared: (CATCHER.state === 'chase' || RIVAL.state === 'chase'), run: P.running, pounce: a.pounce ? 0.9 : (a.dig ? Math.abs(Math.sin(G.clock * 14)) * 0.7 : 0), look: 0, pant: P.running });
  P.dog.root.position.set(P.pos.x, P.pos.y, P.pos.z); P.dog.root.rotation.y = P.yaw;
}
function updateCamera(dt, title) {
  if (title) { const a = G.clock * 0.12; camera.position.set(2 + Math.cos(a) * 5, 2.2 + Math.sin(a * 0.7) * 0.4, -35.5 + Math.sin(a) * 3.5); camera.lookAt(3, 0.7, -35.5); return; }
  const tf = G.sleeping ? 0.8 : 1, tgtFov = (P.running ? 70 : 62) - (P.sniff ? 6 : 0); P.fov = damp(P.fov, tgtFov, 5, dt); if (Math.abs(camera.fov - P.fov) > 0.05) { camera.fov = P.fov; camera.updateProjectionMatrix(); }
  const dist = P.camDist * (P.pos.y > 0.8 ? 1.0 : 1), cp = P.camPitch, ty = P.pos.y + 0.42 * (G.sleeping ? 0.6 : 1);
  const hx = -Math.sin(P.camYaw) * Math.cos(cp), hz = -Math.cos(P.camYaw) * Math.cos(cp), hy = Math.sin(cp);
  let d = dist; for (let s = 0.4; s <= dist; s += 0.25) { const x = P.pos.x + hx * s, y = ty + hy * s + 0.15, z = P.pos.z + hz * s; let hit = false; for (const c of WORLD.colliders) { if (c.top > y + 0.1 && x > c.x0 - 0.1 && x < c.x1 + 0.1 && z > c.z0 - 0.1 && z < c.z1 + 0.1 && c.top > 1.2) { hit = true; break; } } if (y < 0.12) hit = true; if (hit) { d = Math.max(0.7, s - 0.3); break; } }
  P.camDistS = damp(P.camDistS === undefined ? d : P.camDistS, d, d < (P.camDistS || 9) ? 18 : 5, dt);
  const tx = P.pos.x + hx * P.camDistS, tyy = Math.max(0.2, ty + hy * P.camDistS + 0.15), tz = P.pos.z + hz * P.camDistS; camera.position.set(tx, tyy, tz);
  camera.lookAt(P.pos.x + Math.sin(P.camYaw) * 0.9, P.pos.y + 0.3 + (cp * -0.0), P.pos.z + Math.cos(P.camYaw) * 0.9);
  if (G.hp < 30) camera.position.y += Math.sin(G.clock * 20) * 0.002;
}
function updatePrompt() {
  if (G.talking || G.sleeping || P.action || G.paused) { setPrompt(''); return; }
  const t = findTargets()[0]; let h = '';
  if (t) { h = '<kbd>E</kbd>' + t.label + (t.sub ? '<div class="sub">' + t.sub + '</div>' : ''); }
  else if (G.carry) h = '<div class="sub">Carrying ' + G.carry.def.name + ' — <kbd>X</kbd> eat · <kbd>G</kbd> drop</div>';
  else { const f = FOODS_ON.find(f => Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z) < 1.3); if (f) h = '<kbd>G</kbd>Pick up'; }
  setPrompt(h);
}
function updateEvents(dt) {
  // catcher visits
  const at = absTime(); if (G.visits.length && at >= G.visits[0] && !CATCHER.active) { G.visits.shift(); catcherStart(); }
  // hide lesson
  if (CATCHER.active && CATCHER.hm.root.visible && P.hidden && Math.hypot(CATCHER.pos.x - P.pos.x, CATCHER.pos.z - P.pos.z) < 14) { G.hideT += dt; if (G.hideT > 4 && !F.hid) { F.hid = true; learn('hide'); addXP('stealth', 8); G.score += 30; toast('🫥 Well hidden!', 'He didn\'t spot you.', 'good'); } } else if (CATCHER.state === 'return' || CATCHER.state === 'off2') G.hideT = Math.max(0, G.hideT - dt * 0.2);
  if (CATCHER.active && CATCHER.hm.root.visible && P.hidden && G.hideT > 1) addXP('stealth', dt * 0.4);
  // bakery delivery at ~5am
  if (G.t >= 5 && G.t < 5.15 && G.bakeryDay !== G.day) { G.bakeryDay = G.day; spawnFood('bread', 4.6, 34.2, 0.62, false); spawnFood('bread', 4.3, 31.8, 0.0, false); spawnFood('bread', 4.8, 32.4, 0.0, false); if (G.started) toast('🥖 Bakery delivery!', 'Fresh bread by the back door.'); }
  // trash alert hint
  if (G.trashAlert) { G.trashAlert.t -= dt; const r = G.trashAlert.rest; if (G.trashAlert.t < 0) { G.trashAlert = null; } else if (!G.trashAlert.shown && Math.hypot(P.pos.x - WORLD.doors[r].x, P.pos.z - WORLD.doors[r].z) < 14) { G.trashAlert.shown = 1; toast('🗑️ ' + WORLD.doors[r].name + ' is taking out the trash!', 'New bags will be by the dumpster.'); } }
  // weather windows
  const t = G.t; let want = 0; G.weather.windows.forEach(w => { if ((t >= w[0] && t < w[1]) || (w[1] > 24 && t < w[1] - 24)) want = 0.9; }); G.weather.target = want;
  // old food spoil cleanup
  FOODS_ON.forEach(f => { f.age += dt; if (f.vy !== 0 || f.y0 !== undefined) { if (f.vy !== 0 || f.pos.y > 0.01 && f.pos.y > (f.landY || 0)) { f.vy -= 9 * dt; f.pos.y += f.vy * dt; f.pos.x += f.vx * dt; f.pos.z += f.vz * dt; const gy = groundAt(f.pos.x, f.pos.z, f.pos.y + 0.2, 0.1); collide(f.pos, 0.1, 0.0); if (f.pos.y <= gy) { f.pos.y = gy; f.vy = 0; f.vx = f.vz = 0; f.landY = gy; } } } if (f.age > 300 && !f.def.toy) removeFood(f); });
  BAGS.forEach((b, i) => { }); while (FOODS_ON.length > 40) { const o = FOODS_ON.find(q => !q.def.toy); if (!o) break; removeFood(o); }
  // clean up old bags (limit)
  while (BAGS.length > 30) { const b = BAGS.find(q => q.used) || BAGS[0]; scene.remove(b.mesh); BAGS.splice(BAGS.indexOf(b), 1); }
  if (G.day >= 3 && G.t >= 6 && !G.ended) checkEnding();
  // pack tutorial: friends staying close
  if (FRIENDS.filter(f => f.following && f.friend).length >= 2 && !G.lessons.pack) learn('pack');
}
function loop(now) {
  requestAnimationFrame(loop); let dt = Math.min(0.05, (now - LASTT) / 1000); LASTT = now; if (dt <= 0) return;
  G.clock += dt;
  if (!G.started) { updateEnv(dt); updateFriends(dt); updateHumans(dt); updateCritters(dt); updateFX(dt); updateDog(P.dog, dt, { pose: 'sleep', wag: 0 }); P.dog.root.position.set(4.4, 0.0, -37.1); updateCamera(dt, true); renderer.render(scene, camera); return; }
  if (G.paused) { renderer.render(scene, camera); return; }
  const gdt = dt * G.timeScale;
  G.t += gdt * (24 / 480); if (G.t >= 24) { G.t -= 24; newDay(); }
  if (!G.over) {
    updateDialogue(dt); updatePlayer(dt); updateSurvival(dt, gdt); updateEvents(dt);
  } else updateDog(P.dog, dt, { pose: 'lie', wag: 0, mood: 'sad' });
  updateFriends(dt); updateHumans(dt); updateChefs(dt); updateCatcher(dt); updateCritters(dt); updateCars(dt); updateFX(dt); updateFXQ(dt); updateScent(dt);
  if (G.sleeping && (G.energy >= 99 && G.t > 5.5 && G.t < 12 || G.hunger < 6 || G.thirst < 6)) wakeUp(G.hunger < 6 || G.thirst < 6 ? 'You wake up, hungry and thirsty.' : '☀️ You wake up feeling rested.');
  if (G.sleeping && G.t >= 6.5 && G.t < 9) wakeUp('☀️ Good morning, pup.');
  updateEnv(dt); updateCamera(dt); updateBubbles(dt);
  // audio env
  const roadNear = clamp(1 - Math.abs(P.pos.z - 58) / 50, 0, 1); Sfx.env(G.weather.rain, nightF, roadNear, G.sheltered);
  G.uiT = (G.uiT || 0) + dt; if (G.uiT > 0.1) { G.uiT = 0; updateHUD(); updatePrompt(); drawMinimap(); }
  // vignette tweak on low health
  $('vignette').style.opacity = G.hp < 30 ? 1 : 0.8;
  renderer.render(scene, camera);
}
loadAssets().then(init, init);
