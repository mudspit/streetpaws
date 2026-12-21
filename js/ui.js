'use strict';
const $ = id => document.getElementById(id);
const UI = { bubbles: [], thoughtT: 0, dlg: null, promptHTML: '', tagEls: new Map() };

/* ============ lessons / achievements ============ */
const LESSONS = [
  { id: 'water', t: 'Water first', d: 'Dripping taps and pipes give clean water. Puddles are free — but dirty ones can make you sick.' },
  { id: 'dig', t: 'Garbage is groceries', d: 'Restaurants throw scraps out behind their doors. Dig through bags and dumpsters for dinner.' },
  { id: 'sniff', t: 'Trust your nose', d: 'Hold Q to sniff. Green scent = fresh, yellow = so-so, red = spoiled or dangerous. Your nose gets stronger with practice.' },
  { id: 'choc', t: 'Never eat chocolate, onions or grapes', d: 'Some human food is poison to dogs. When in doubt, sniff first — or skip it.' },
  { id: 'mold', t: 'Moldy means sick', d: 'Spoiled food makes you sick. Sleep and clean water help you recover.' },
  { id: 'bone', t: 'Cooked bones splinter', d: 'Cooked bones can hurt your mouth and belly. Raw bones are safer — and make great gifts.' },
  { id: 'climb', t: 'Higher ground', d: 'Jump onto crates, then up onto dumpsters: the best leftovers are inside, where bigger dogs can\'t reach.' },
  { id: 'beg', t: 'Puppy eyes work', d: 'Sit and beg near people eating outside. Some are kind, some shoo you away. Charm gets better with practice.' },
  { id: 'traffic', t: 'Look both ways', d: 'Cars do not stop for puppies. Wait for a gap before crossing the road.' },
  { id: 'hide', t: 'Out of sight', d: 'Animal Control patrols at night. Crouch (C) in a hiding place — the den, a car wreck — and stay still until he leaves.' },
  { id: 'warm', t: 'Stay warm', d: 'Cold kills puppies. Use the den, the fire barrel, a warm vent, or snuggle up with friends.' },
  { id: 'rain', t: 'Find shelter from rain', d: 'Wet fur loses heat fast. Stay under awnings, fire escapes and umbrellas when it pours.' },
  { id: 'hunt', t: 'Catch what you can', d: 'Rats are quick, but a good pounce (E) near one makes a protein-rich snack. Stay low and fast.' },
  { id: 'timing', t: 'Learn the rhythm', d: 'Restaurants take out the trash after lunch and at closing time. Be there when the bags come out.' },
  { id: 'pack', t: 'Strength in numbers', d: 'A pack keeps you warm, warns you of danger, and big bullies back off. Share food to make friends.' },
  { id: 'brutus', t: 'Respect territory', d: 'Brutus guards the junkyard. Don\'t enter alone — or bring him a gift.' },
  { id: 'kind', t: 'Kindness exists', d: 'Not every human is cruel. Old Sam by the fire barrel shares what he has with those who are gentle.' }
];
const ACHS = [
  { id: 'firstmeal', t: 'First real meal', e: '🍕' }, { id: 'friend1', t: 'Made a friend', e: '🐕' }, { id: 'ratcatch', t: 'Hunter', e: '🐀' },
  { id: 'diver', t: 'Dumpster diver', e: '🗑️' }, { id: 'night1', t: 'Survived the first night', e: '🌙' }, { id: 'pack3', t: 'Pack leader', e: '👑' },
  { id: 'truce', t: 'Made peace with Brutus', e: '🦴' }, { id: 'escape', t: 'Slippery pup', e: '🥅' }, { id: 'day3', t: 'Three days on the street', e: '📅' }, { id: 'hope', t: 'Never lose hope', e: '💛' }
];
function learn(id) {
  if (G.lessons[id]) return; G.lessons[id] = true; const L = LESSONS.find(l => l.id === id); if (!L) return;
  toast('📖 Lesson learned: ' + L.t, L.d, 'lesson'); Sfx.lesson(); addXP('street', 0); G.score += 25; renderJournal();
}
function achieve(id) {
  if (G.ach[id]) return; G.ach[id] = true; const A = ACHS.find(a => a.id === id); if (!A) return;
  toast(A.e + ' Achievement: ' + A.t, '', 'good'); Sfx.good(); renderJournal();
}

/* ============ basic widgets ============ */
function toast(text, sub, cls) {
  const d = document.createElement('div'); d.className = 'toast ' + (cls || ''); d.innerHTML = text + (sub ? '<small>' + sub + '</small>' : '');
  $('toasts').appendChild(d); setTimeout(() => d.remove(), 4300);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}
function think(text, dur = 4) { const t = $('thought'); t.textContent = text; t.style.opacity = 1; UI.thoughtT = dur; }
function setPrompt(html) { if (html === UI.promptHTML) return; UI.promptHTML = html; const p = $('prompt'); if (!html) p.classList.add('hidden'); else { p.classList.remove('hidden'); p.innerHTML = html; } }
function setAction(label, frac) { const a = $('action'); if (label === null) { a.classList.add('hidden'); return; } a.classList.remove('hidden'); $('actionLabel').textContent = label; a.querySelector('i').style.width = (frac * 100) + '%'; }
function say(target, text, dur = 3.2, cls = '') {
  const el = document.createElement('div'); el.className = 'bubble ' + cls; el.textContent = text; $('bubbles').appendChild(el);
  const old = UI.bubbles.find(b => b.target === target); if (old) { old.el.remove(); UI.bubbles.splice(UI.bubbles.indexOf(old), 1); }
  UI.bubbles.push({ el, target, t: 0, dur });
}
const _pv = new THREE.Vector3();
function worldToScreen(v) { _pv.copy(v).project(camera); return { x: (_pv.x * 0.5 + 0.5) * innerWidth, y: (-_pv.y * 0.5 + 0.5) * innerHeight, z: _pv.z }; }
function updateBubbles(dt) {
  for (let i = UI.bubbles.length - 1; i >= 0; i--) {
    const b = UI.bubbles[i]; b.t += dt; const p = b.target.bubblePos ? b.target.bubblePos() : b.target.pos || b.target;
    const s = worldToScreen(p);
    if (b.t > b.dur || s.z > 1) { b.el.remove(); UI.bubbles.splice(i, 1); continue; }
    b.el.style.left = s.x + 'px'; b.el.style.top = s.y + 'px'; b.el.style.opacity = b.t > b.dur - 0.4 ? 0.01 : 1;
  }
  if (UI.thoughtT > 0) { UI.thoughtT -= dt; if (UI.thoughtT <= 0) $('thought').style.opacity = 0; }
}
function flashHurt(a = 1) { const h = $('hurt'); h.style.opacity = a; setTimeout(() => h.style.opacity = 0, 180); }
function fadeTo(a, ms) { const f = $('fade'); f.style.transition = `opacity ${ms / 1000}s`; f.style.opacity = a; }

/* ============ dialogue ============ */
function startDialogue(name, lines, done) {
  UI.dlg = { name, lines: lines.slice(), i: 0, done, chars: 0, full: '' }; G.talking = true;
  $('dialogue').classList.remove('hidden'); $('dlgName').textContent = name; nextLine(true);
}
function nextLine(first) {
  const d = UI.dlg; if (!d) return;
  if (!first && d.chars < d.full.length) { d.chars = d.full.length; $('dlgText').textContent = d.full; return; }
  if (d.i >= d.lines.length) { $('dialogue').classList.add('hidden'); const cb = d.done; UI.dlg = null; G.talking = false; if (cb) cb(); return; }
  d.full = d.lines[d.i++]; d.chars = 0; $('dlgText').textContent = '';
}
function updateDialogue(dt) { const d = UI.dlg; if (!d) return; if (d.chars < d.full.length) { d.chars = Math.min(d.full.length, d.chars + dt * 60); $('dlgText').textContent = d.full.slice(0, Math.floor(d.chars)); } }

/* ============ stats / HUD ============ */
function updateHUD() {
  const set = (id, v) => { const el = $(id); el.querySelector('i').style.width = clamp(v, 0, 100) + '%'; el.classList.toggle('low', v < 22); };
  set('s-hp', G.hp); set('s-hunger', G.hunger); set('s-thirst', G.thirst); set('s-warmth', G.warmth); set('s-energy', G.energy);
  const tags = []; if (G.sick > 0) tags.push('<span class="tag bad">🤢 Sick</span>'); if (G.wet > 0.5) tags.push('<span class="tag bad">💦 Wet</span>');
  if (G.nearFire) tags.push('<span class="tag good">🔥 Warm</span>'); if (G.packWarm) tags.push('<span class="tag good">🐕 Snuggled</span>'); if (G.hidden) tags.push('<span class="tag good">🫥 Hidden</span>');
  if (G.sheltered) tags.push('<span class="tag">☂️ Sheltered</span>'); if (G.sleeping) tags.push('<span class="tag good">💤 Sleeping</span>');
  const tr = tags.join(''); if (tr !== UI.tagsHTML) { $('statusRow').innerHTML = tr; UI.tagsHTML = tr; }
  const h = G.t, hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60), ap = hh >= 12 ? 'PM' : 'AM', h12 = hh % 12 === 0 ? 12 : hh % 12;
  $('timeTxt').textContent = `${h12}:${String(mm).padStart(2, '0')} ${ap}`; $('dayTxt').textContent = 'Day ' + G.day;
  const phase = h < 5 ? '🌙 Night' : h < 7 ? '🌅 Dawn' : h < 17.5 ? '☀️ Day' : h < 19.5 ? '🌆 Dusk' : '🌙 Night';
  const temp = Math.round(lerp(7, 19, clamp(Math.sin((h - 9) / 24 * TAU) * 0.5 + 0.5, 0, 1)) - G.weather.rain * 4);
  $('wxTxt').textContent = `${G.weather.rain > 0.3 ? '🌧️ Rain' : phase} · ${temp}°C`;
  $('rainfx').style.opacity = G.weather.rain * 0.8;
  const cur = currentObjective(); const ot = cur ? cur.t : 'Free roam', od = cur ? cur.d : 'Survive, explore, and find your family.';
  if ($('objTitle').textContent !== ot) { $('objTitle').textContent = ot; $('objDesc').textContent = od; }
  const mi = $('mouthItem'); if (G.carry) { mi.classList.remove('hidden'); mi.innerHTML = `In your mouth: ${G.carry.def.icon || '🍖'} <b>${G.carry.def.name}</b> <small>[X] eat · [G] drop/share</small>`; } else mi.classList.add('hidden');
}
function renderSkills() {
  const names = { nose: 'Nose 👃', scav: 'Scavenge 🗑️', charm: 'Charm 🥺', stealth: 'Stealth 🫥', stamina: 'Stamina ⚡' };
  $('skills').innerHTML = Object.keys(G.skills).map(k => { const s = G.skills[k]; return `<div class="sk"><b>${names[k]}</b><div class="bar"><i style="width:${clamp(s.xp / (s.lv * 24) * 100, 0, 100)}%"></i></div><span>${s.lv}</span></div>`; }).join('');
}
function addXP(k, n) {
  if (k === 'street') return; const s = G.skills[k]; if (!s) return; s.xp += n;
  if (s.xp >= s.lv * 24 && s.lv < 6) { s.xp = 0; s.lv++; toast(`⬆️ ${k === 'scav' ? 'Scavenging' : k[0].toUpperCase() + k.slice(1)} level ${s.lv}!`, '', 'good'); Sfx.good(); G.score += 15; }
  renderSkills(); renderJournal();
}
function renderJournal() {
  $('lessonList').innerHTML = LESSONS.map(l => G.lessons[l.id] ? `<div class="lesson-item got"><b>${l.t}</b>${l.d}</div>` : `<div class="lesson-item lock"><b>???</b>Not yet discovered…</div>`).join('');
  $('lessonCount').textContent = `(${Object.keys(G.lessons).length}/${LESSONS.length})`;
  const names = { nose: 'Nose', scav: 'Scavenging', charm: 'Charm', stealth: 'Stealth', stamina: 'Stamina' };
  $('skillList').innerHTML = Object.keys(G.skills).map(k => `<div class="pk"><span>${names[k]}</span><span>Lv ${G.skills[k].lv}</span></div>`).join('') + `<div class="pk"><span>Street smarts</span><span>${G.score}</span></div>`;
  $('packList').innerHTML = (typeof FRIENDS !== 'undefined' ? FRIENDS : []).map(f => `<div class="pk"><span>${f.name}</span><span>${f.friend ? '💛 friend' : f.met ? 'met · trust ' + f.trust + '/3' : '❔ unknown'}</span></div>`).join('') + `<div class="pk"><span>Old Sam</span><span>${'💛'.repeat(Math.min(G.samTrust, 5)) || '❔'}</span></div>`;
  $('achList').innerHTML = ACHS.map(a => `<div class="pk"><span>${G.ach[a.id] ? a.e : '🔒'} ${G.ach[a.id] ? a.t : '???'}</span></div>`).join('');
}

/* ============ minimap ============ */
const MM = { w: 200, h: 260, sx: 4.35, sz: 4.33 };
function drawMinimap() {
  const c = $('minimap'), g = c.getContext('2d'), px = P.pos.x, pz = P.pos.z;
  const X = x => MM.w / 2 + (x - px) * MM.sx, Z = z => MM.h / 2 - (z - pz) * MM.sz;
  g.clearRect(0, 0, MM.w, MM.h); g.fillStyle = 'rgba(30,34,44,0.9)'; g.fillRect(0, 0, MM.w, MM.h);
  g.fillStyle = '#3b3f4a'; g.fillRect(X(-AW), Z(ZM), 11 * MM.sx, (ZM - ZE) * MM.sz);
  g.fillStyle = '#2f3340'; g.fillRect(X(-40), Z(64), 80 * MM.sx, 10 * MM.sz); g.fillStyle = '#4a4e5a'; g.fillRect(X(-40), Z(54), 80 * MM.sx, 12 * MM.sz); g.fillStyle = '#262a34'; g.fillRect(X(-40), Z(64), 80 * MM.sx, 10 * MM.sz);
  g.fillStyle = '#4a4e5a'; g.fillRect(X(-40), Z(72), 80 * MM.sx, 8 * MM.sz); g.fillStyle = '#2c2f3a'; g.fillRect(X(-40), Z(54), 80 * MM.sx, 10 * MM.sz);
  g.fillStyle = '#3b3f4a'; [[AW, 24, 12, 24], [AW, 24, -18, -6]].forEach(r => g.fillRect(X(r[0]), Z(r[3]), (r[1] - r[0]) * MM.sx, (r[3] - r[2]) * MM.sz));
  g.fillStyle = '#1a1c24'; WORLD.colliders.forEach(c2 => { if (c2.top > 5) g.fillRect(X(c2.x0), Z(c2.z1), (c2.x1 - c2.x0) * MM.sx, (c2.z1 - c2.z0) * MM.sz); });
  g.fillStyle = '#55596a'; WORLD.colliders.forEach(c2 => { if (c2.top <= 5 && c2.top > 0.5 && (c2.x1 - c2.x0) < 4) g.fillRect(X(c2.x0), Z(c2.z1), Math.max(1.5, (c2.x1 - c2.x0) * MM.sx), Math.max(1.5, (c2.z1 - c2.z0) * MM.sz)); });
  g.font = '12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ico = (x, z, s, col) => { const sx = X(x), sz = Z(z); if (sx < 4 || sx > MM.w - 4 || sz < 4 || sz > MM.h - 4) return; if (col) { g.fillStyle = col; g.beginPath(); g.arc(sx, sz, 4, 0, TAU); g.fill(); } else g.fillText(s, sx, sz); };
  ico(WORLD.den.x, WORLD.den.z, '🏠'); WORLD.taps.forEach(t => ico(t.x, t.z, '💧')); ico(WORLD.barrel.x, WORLD.barrel.z, '🔥'); ico(WORLD.warmSpot.x, WORLD.warmSpot.z, '♨️');
  WORLD.doors.forEach(d => ico(d.x - 1.2, d.z, '🍽️')); WORLD.tables.slice(0, 6).forEach(t => ico(t.x, t.z, '', '#d9b36a'));
  if (G.flags.metBiscuit || true) FRIENDS.forEach(f => { if (f.id === 'brutus') { if (f.seen > 0) ico(f.pos.x, f.pos.z, '', '#ff5a5a'); return; } if (f.met) ico(f.pos.x, f.pos.z, '', f.friend ? '#6ae0ff' : '#aab4c0'); });
  if (CATCHER.active && (CATCHER.seen > 0 || G.sniffing)) ico(CATCHER.pos.x, CATCHER.pos.z, '', '#ff3030');
  g.save(); g.translate(MM.w / 2, MM.h / 2); g.rotate(-P.yaw + PI); g.fillStyle = '#ffd98a'; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.2)'; g.strokeRect(0.5, 0.5, MM.w - 1, MM.h - 1);
}

/* ============ journal / overlays ============ */
function openJournal() { renderJournal(); $('journal').classList.remove('hidden'); G.paused = true; if (document.pointerLockElement) document.exitPointerLock(); }
function closeJournal() { $('journal').classList.add('hidden'); G.paused = false; }
