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
function updateBubbles(dt) {
  for (let i = UI.bubbles.length - 1; i >= 0; i--) {
    const b = UI.bubbles[i]; b.t += dt; const p = b.target.bubblePos ? b.target.bubblePos() : b.target.pos || b.target;
    const s = worldToScreen(p);
    if (b.t > b.dur) { b.el.remove(); UI.bubbles.splice(i, 1); continue; }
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

/* ============ street map strip ============ */
function drawMinimap() {
  const c = $('minimap'), g = c.getContext('2d'), W = c.width, H = c.height, X = x => 8 + x / WORLD.w * (W - 16);
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#c96f55'; WORLD.shops.forEach(sh => g.fillRect(X(sh.x0), 8, X(sh.x1) - X(sh.x0), 14));
  g.fillStyle = '#6b6478'; g.fillRect(4, 22, W - 8, 9); g.fillStyle = '#2b2130'; g.fillRect(X(WORLD.road.x0), 6, X(WORLD.road.x1) - X(WORLD.road.x0), 28);
  g.font = '12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('🏠', X(WORLD.den.x), 15); g.fillText('🔥', X(WORLD.barrel.x), 15); g.fillText('🦴', X(WORLD.bonePile.x), 15);
  WORLD.taps.forEach(t => g.fillText('💧', X(t.x), 37));
  const dot = (x, col, r = 4) => { g.fillStyle = col; g.beginPath(); g.arc(X(x), 27, r, 0, TAU); g.fill(); };
  FRIENDS.forEach(f => { if (f.id === 'brutus') { if (f.seen > 0) dot(f.x, '#ff5a5a'); return; } if (f.met) dot(f.x, f.friend ? '#3ab6e8' : '#aab4c0'); });
  if (CATCHER.active && CATCHER.visible) dot(CATCHER.x, '#ff3030', 5);
  dot(P.x, '#ffb52e', 6); g.strokeStyle = '#2b2130'; g.lineWidth = 2; g.stroke();
}

/* ============ journal / overlays ============ */
function openJournal() { renderJournal(); $('journal').classList.remove('hidden'); G.paused = true; }
function closeJournal() { $('journal').classList.add('hidden'); G.paused = false; }
