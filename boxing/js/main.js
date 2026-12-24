// Screens, the fight HUD and the frame loop.
import * as THREE from 'three';
import { loadBody } from './body.js';
import { Arena } from './arena.js';
import { Fighter } from './fighter.js';
import { Match } from './match.js';
import { AI } from './ai.js';
import { setupInput } from './input.js';
import { initAudio, sfx, crowd, speak, setMuted, isMuted } from './audio.js';
import { FIGHTERS, STAT_NAMES, DIFFICULTY, rating } from './data.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tencount.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tencount.' + k, JSON.stringify(v)); } catch {} } };
const byId = id => FIGHTERS.find(f => f.id == id), last = n => n.split(' ').pop(), pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '0%';
addEventListener('error', e => { const o = $('#oops'); o.hidden = false; o.textContent = 'Something broke: ' + (e.message || e.error); });
addEventListener('unhandledrejection', e => { const o = $('#oops'); o.hidden = false; o.textContent = 'Something broke: ' + (e.reason?.message || e.reason); });

let arena, input, match = null, ai = null, ai2 = null, mode = 'load', paused = false, pool = new Map(), shown = [], preview = null, clock = 0;
const settings = { rounds: 3, len: 90, diff: 'pro', guide: true, ...store.get('settings', {}) };
let career = store.get('career', null), bout = null;   // bout: { a, b, career }
const dummy = { pos: new THREE.Vector3(0, 0, 1.05), down: false, blocking: false, body: { w: { head: new THREE.Vector3(0, 1.62, 1.0), chest: new THREE.Vector3(0, 1.2, 1.0) } } };

function fighter(def) { let f = pool.get(def.id); if (!f) { f = new Fighter(def, arena.scene); pool.set(def.id, f); } f.def = def; f.st = def.stats; return f; }
function stage(...fs) { for (const f of pool.values()) f.body.root.visible = false; shown = fs; for (const f of fs) { f.body.root.visible = true; f.reset(true); } }
const portrait = () => innerHeight > innerWidth;
function show(id) {
  for (const s of $$('.screen')) s.classList.toggle('show', s.id == id); $('#hud').classList.toggle('show', id == 'hud' || ['pause', 'corner', 'result'].includes(id) && !!match);
  const p = portrait(); arena?.setShift(...(id == 'title' ? (p ? [0, -.24] : [.22, 0]) : id == 'pick' ? [0, p ? -.2 : -.12] : id == 'tape' ? (p ? [0, -.27] : [-.24, 0]) : [0, 0]));
}
addEventListener('resize', () => { const s = $('.screen.show'); if (s) show(s.id); });

// ---------- title: two fighters spar behind the poster ----------
function title() {
  mode = 'attract'; bout = null; const pair = [...FIGHTERS].sort(() => Math.random() - .5).slice(0, 2).map(fighter); stage(...pair);
  const restart = () => { if (mode == 'attract') title(); };
  match = new Match(pair, { rounds: 99, roundSecs: 70, diff: DIFFICULTY.pro }, { corner: m => m.next('air'), over: restart });
  ai = new AI(pair[1], pair[0], DIFFICULTY.pro); ai2 = new AI(pair[0], pair[1], DIFFICULTY.pro); arena.frame(pair[0].pos, pair[1].pos, 1, 'snap'); show('title'); crowd(.07);
}

// ---------- choosing fighters ----------
let pickList = [], pickIdx = 0, pickThen = null;
const statRows = s => Object.keys(STAT_NAMES).map(k => `<div class="stat"><span>${STAT_NAMES[k]}</span><i><b style="width:${s[k]}%"></b></i><em>${s[k]}</em></div>`).join('');
function pick(head, list, then, startId) {
  mode = 'preview'; match = null; pickList = list; pickThen = then; $('#pickHead').textContent = head;
  $('#cards').innerHTML = list.map((f, i) => `<button class="card" data-i="${i}"><div class="nick">“${f.nick}”</div><div class="name">${f.name}${f.champ ? '<span class="tag">Champion</span>' : ''}</div>
    <div class="meta">${f.from}. ${f.record}. ${f.stance == 's' ? 'Southpaw' : 'Orthodox'} ${f.style}.</div>${statRows(f.stats)}</button>`).join('');
  show('pick'); choose(Math.max(0, list.findIndex(f => f.id == startId)), true);
}
function choose(i, jump) {
  pickIdx = i; const cards = $$('.card'); cards.forEach((c, j) => c.classList.toggle('on', j == i));
  if (jump) cards[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: jump === true ? 'auto' : 'smooth' });
  preview = fighter(pickList[i]); stage(preview); preview.place(0, 0, dummy.pos); clock = 0;
}
$('#cards').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) choose(+c.dataset.i, 'smooth'); });
let scrollT; $('#cards').addEventListener('scroll', () => { clearTimeout(scrollT); scrollT = setTimeout(() => { const box = $('#cards'), mid = box.scrollLeft + box.clientWidth / 2; let best = 0, bd = 1e9;
  $$('.card').forEach((c, j) => { const d = Math.abs(c.offsetLeft + c.clientWidth / 2 - mid); if (d < bd) { bd = d; best = j; } }); if (best != pickIdx) choose(best); }, 90); });
addEventListener('keydown', e => { if (mode != 'preview' || !$('#pick').classList.contains('show')) return; if (e.code == 'ArrowRight') choose(Math.min(pickList.length - 1, pickIdx + 1), 'smooth'); if (e.code == 'ArrowLeft') choose(Math.max(0, pickIdx - 1), 'smooth'); });
$('#pickOk').onclick = () => pickThen(pickList[pickIdx]);

// ---------- tale of the tape ----------
const OPT = { rounds: [[3, '3'], [5, '5'], [8, '8'], [12, '12']], len: [[60, '1 min'], [90, '90 sec'], [180, '3 min']], diff: Object.entries(DIFFICULTY).map(([k, v]) => [k, v.name]) };
function seg(el, key) { el.innerHTML = OPT[key].map(([v, l]) => `<button data-v="${v}" class="${settings[key] == v ? 'on' : ''}">${l}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; settings[key] = isNaN(b.dataset.v) ? b.dataset.v : +b.dataset.v; store.set('settings', settings); seg(el, key); }; }
function tape(a, b, isCareer, fixed) {
  bout = { a, b, career: isCareer, fixed }; mode = 'tape'; match = null; const A = fighter(a), B = fighter(b); stage(A, B); A.place(-.62, 0, { x: 1, z: 0 }); B.place(.62, 0, { x: -1, z: 0 }); arena.frame(A.pos, B.pos, 1, 'snap');
  const who = f => `<div class="nick">“${f.nick}”</div><div class="name">${f.name}</div>`; $('#tapeA').innerHTML = who(a); $('#tapeB').innerHTML = who(b);
  $('#tapeRows').innerHTML = `<div class="row3 txt"><span>${a.record}</span><span>Record</span><span>${b.record}</span></div>
    <div class="row3 txt"><span>${Math.round(a.look.height * 100)} cm</span><span>Height</span><span>${Math.round(b.look.height * 100)} cm</span></div>
    <div class="row3 txt"><span>${a.stance == 's' ? 'Southpaw' : 'Orthodox'}</span><span>Stance</span><span>${b.stance == 's' ? 'Southpaw' : 'Orthodox'}</span></div>` +
    Object.keys(STAT_NAMES).map(k => `<div class="row3"><div class="bar l ${a.stats[k] > b.stats[k] ? 'win' : ''}"><b style="width:${a.stats[k]}%"></b></div><span>${a.stats[k]} ${STAT_NAMES[k]} ${b.stats[k]}</span><div class="bar ${b.stats[k] > a.stats[k] ? 'win' : ''}"><b style="width:${b.stats[k]}%"></b></div></div>`).join('');
  $('#opts').style.display = fixed ? 'none' : ''; if (!fixed) { seg($('#oRounds'), 'rounds'); seg($('#oLen'), 'len'); seg($('#oDiff'), 'diff'); }
  show('tape');
}
const ringBell = () => { const o = bout.fixed || settings; fight(bout.a, bout.b, { rounds: o.rounds, roundSecs: o.len || settings.len, diff: DIFFICULTY[o.diff] }); };
// The first fight opens on the how-to-play page, since nothing here is a button.
let helpThen = null;
$('#tapeGo').onclick = () => { initAudio(); if (store.get('seenHelp')) return ringBell(); store.set('seenHelp', 1); helpThen = ringBell; $('#helpBack').textContent = 'Got it'; show('help'); };
$('#helpBack').onclick = () => { const f = helpThen; helpThen = null; $('#helpBack').textContent = 'Back'; f ? f() : title(); };

// ---------- the fight ----------
const hud = { A: $('#hudA'), B: $('#hudB') }; let callT = 0, bigT = 0, getup = null, seenPn = null, vig = 0, gestT = 0;
const call = (t, secs = 1.1) => { const c = $('#call'); c.textContent = t; c.classList.add('on'); callT = secs; };
const big = (t, sub = '', secs = 1.3) => { const b = $('#big'); b.innerHTML = ''; b.append(t); if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); } b.classList.add('on'); bigT = secs; };
function fight(a, b, opts) {
  const A = fighter(a), B = fighter(b); stage(A, B); mode = 'fight'; paused = false; ai2 = null;
  hud.A.querySelector('.nm').textContent = last(a.name); hud.B.querySelector('.nm').textContent = last(b.name);
  match = new Match([A, B], opts, fx); ai = new AI(B, A, opts.diff); A.parryChance = 1; seenPn = null; arena.frame(A.pos, B.pos, 1, 'snap'); $('#guide').classList.toggle('off', !settings.guide); show('hud'); $('#pad').classList.remove('off'); $('#getup').classList.remove('show'); crowd(.13);
}
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };
const fx = {
  round(n) { big('Round ' + n, n == match?.o.rounds && n > 1 ? 'Final round' : ''); $('#hudRound').textContent = 'Round ' + n; },
  bell: n => sfx.bell(n), miss: () => sfx.whiff(), block: (at, p) => sfx.block(p), say: t => call(t, 1.4),
  dodge(def, byPlayer) { sfx.whiff(); call(byPlayer ? 'Made him miss. Counter!' : 'He made you miss'); },
  parry(at, byPlayer) { sfx.parry(); arena.tell(at, '#ffffff', .9); call(byPlayer ? 'Parried. Counter!' : 'He parried it'); if (byPlayer) buzz(20); },
  hit(e) { sfx.hit(e.power, e.body); const d = new THREE.Vector3().subVectors(e.to.pos, e.from.pos).normalize(); arena.spray(e.at, d, Math.round(3 + e.power * 4.8), e.cut && !e.body);
    arena.shake = Math.min(.05, e.power * .012); arena.excite = Math.min(1, arena.excite + e.power / 7); if (e.power > 3) crowd(.13, Math.min(.4, e.power / 10));
    if (e.counter) call(e.player ? 'Counter!' : 'Caught you coming in'); else if (e.body && e.power > 2.5 && e.player) call('To the body'); if (!e.player) { buzz(e.power > 2.5 ? 45 : 15); vig = Math.min(1, vig + e.power / 5); } },
  knockdown(k, def) { big('Down!', k.cpu ? last(def.def.name) + ' is on the canvas' : 'Get up'); crowd(.2, .65); arena.excite = 1; setTimeout(() => sfx.thud(), 650); buzz(200);
    if (!k.cpu && !k.stop) { getup = { t: 0, zone: .5, lock: 0 }; newZone(); $('#getup').classList.add('show'); pips(); } $('#pad').classList.add('off'); },
  count(n) { big(String(n), '', .8); sfx.count(); speak(String(n)); },
  risen() { $('#getup').classList.remove('show'); $('#pad').classList.remove('off'); getup = null; crowd(.14, .2); },
  corner(m) { corner(m); },
  stopped(r) { $('#getup').classList.remove('show'); $('#pad').classList.add('off'); getup = null; sfx.bell(3); crowd(.2, .6); big(r.totals ? 'Decision' : r.method == 'KO' ? 'Knockout' : 'Stopped', r.totals ? 'We go to the scorecards' : r.note, 2.4); },
  over(r) { result(r); },
};
function newZone() { const k = match.kd, w = Math.max(.15, .32 - .05 * (match.f[0].kds - 1)); getup.w = w; getup.zone = .08 + Math.random() * (.84 - w); $('#zone').style.cssText = `left:${getup.zone * 100}%;width:${w * 100}%`; }
function pips() { const k = match.kd; $('#pips').innerHTML = Array.from({ length: k.need }, (_, i) => `<i class="${i < k.progress ? 'on' : ''}"></i>`).join(''); }
const tryUp = () => { if (!getup || getup.lock > 0) return; const x = .5 + .5 * Math.sin(getup.t); if (x >= getup.zone && x <= getup.zone + getup.w) { sfx.tap(); match.getUp(); if (match.kd) pips(); newZone(); } else getup.lock = .35; };
$('#bUp').addEventListener('pointerdown', e => { e.preventDefault(); tryUp(); });

function table(head, rows) { return `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td${c?.w ? ' class="w"' : ''}>${c?.v ?? c}</td>`).join('')}</tr>`).join('')}</table>`; }
function statTable(s, a, b) { return table(['', last(a.name), last(b.name)], [['Thrown', s[0].thrown, s[1].thrown], ['Landed', s[0].landed, s[1].landed], ['Accuracy', pct(s[0].landed, s[0].thrown), pct(s[1].landed, s[1].thrown)],
  ['Power punches landed', s[0].pLanded, s[1].pLanded], ['Body shots landed', s[0].body, s[1].body], ['Knockdowns', s[0].kd, s[1].kd]]); }
function corner(m) {
  const [A, B] = m.f, [ra, rb] = m.rs; $('#cornerHead').textContent = 'End of round ' + m.round; $('#cornerStats').innerHTML = statTable(m.rs, A.def, B.def);
  const note = ra.kd ? 'You hurt him. Stay calm and do it again.' : rb.kd ? 'Forget the knockdown. Hands up, win the next one.' : A.maxSta < 62 ? 'You’re breathing heavy. Pick your shots.' : B.torso < 55 ? 'His body is going. Keep digging downstairs.'
    : A.head < 45 ? 'You’re taking too many. Move your head!' : ra.score > rb.score * 1.15 ? 'That’s your round. Same again.' : rb.score > ra.score * 1.15 ? 'He took that one. Double the jab and let your hands go.' : 'Close round. Finish stronger this time.';
  $('#cornerNote').textContent = '“' + note + '”'; show('corner'); crowd(.08);
}
$$('[data-corner]').forEach(b => b.onclick = () => { match.next(b.dataset.corner); show('hud'); crowd(.13); });

function result(r) {
  const [A, B] = match.f, w = r.winner, name = w < 0 ? 'Draw' : last((w == 0 ? A : B).def.name) + ' wins';
  $('#resHow').textContent = r.totals ? (w < 0 ? 'The judges cannot split them' : r.method) : `${r.method == 'KO' ? 'Knockout' : 'Technical knockout'}, round ${r.round}, ${r.time} left`; $('#resWho').textContent = name; $('#resNote').textContent = r.note || '';
  $('#resCards').innerHTML = r.totals ? table(['Judge', last(A.def.name), last(B.def.name)], r.totals.map((t, i) => [['Okafor', 'Lindqvist', 'Baptiste'][i], { v: t[0], w: t[0] > t[1] }, { v: t[1], w: t[1] > t[0] }])) : '';
  $('#resStats').innerHTML = statTable(r.stats, A.def, B.def);
  if (bout.career) { const c = career; if (w == 0) { c.w++; if (!r.totals) c.ko++; c.pts += 3; if (c.rung < ladder().length - 1) c.rung++; else c.champ = true; } else if (w == 1) c.l++; else c.d = (c.d || 0) + 1; store.set('career', c); }
  $('#resNext').textContent = bout.career ? 'Back to camp' : 'Rematch'; show('result'); crowd(.1);
}
$('#resNext').onclick = () => bout.career ? openCareer() : tape(bout.a, bout.b, false);
$('#resMenu').onclick = title;

// ---------- career ----------
const ladder = () => { const l = FIGHTERS.filter(f => f.id != career.id).sort((a, b) => (a.champ ? 1 : 0) - (b.champ ? 1 : 0) || rating(a.stats) - rating(b.stats)); return l; };
const RUNG = [['amateur', 3], ['amateur', 3], ['pro', 4], ['pro', 4], ['pro', 5], ['champion', 5], ['champion', 6]];
const me = () => ({ ...byId(career.id), stats: career.stats, record: `${career.w}-${career.l}${career.d ? '-' + career.d : ''} (${career.ko} KO)` });
function openCareer() {
  mode = 'preview'; match = null;
  if (!career) return pick('Who are you taking to the title?', FIGHTERS.filter(f => !f.champ), f => { career = { id: f.id, stats: { ...f.stats }, w: 0, l: 0, ko: 0, rung: 0, pts: 0 }; store.set('career', career); openCareer(); });
  const m = me(), L = ladder(), next = L[career.rung], top = [...L].reverse(), order = career.champ ? [m, ...top] : [...top.slice(0, L.length - career.rung), m, ...top.slice(L.length - career.rung)]; preview = fighter(m); stage(preview); preview.place(0, 0, dummy.pos);
  $('#careerBody').innerHTML = `<div class="nick" style="font:400 19px 'Permanent Marker',cursive;color:var(--red)">“${m.nick}”</div><h2>${m.name}${career.champ ? '<span class="tag">Champion</span>' : ''}</h2><p>${m.record}. ${career.champ ? 'Champion of the world' : 'Ranked number ' + order.indexOf(m)}.</p>
    <h3>Training camp</h3><p>${career.pts ? career.pts + ' points to spend. Each win earns three.' : 'Win a fight to earn three training points.'}</p>
    <div class="camp">${Object.keys(STAT_NAMES).map(k => `<div class="stat"><span>${STAT_NAMES[k]}</span><i><b style="width:${m.stats[k]}%"></b></i><em>${m.stats[k]}</em><button data-up="${k}" ${career.pts && m.stats[k] < 99 ? '' : 'disabled'} aria-label="Raise ${STAT_NAMES[k]}">+</button></div>`).join('')}</div>
    <button class="big" id="careerGo">${career.champ ? 'Defend the title against ' + last(next.name) : 'Fight ' + next.name}</button>
    <h3>The rankings</h3><div class="ladder">${order.map((f, j) => f === m
      ? `<div class="rung me"><b>${j ? j : 'C'}</b><div><span class="n">${m.name}</span><small>You. ${m.record}</small></div></div>`
      : `<div class="rung ${f === next && !career.champ ? 'next' : ''}"><b>${j ? j : 'C'}</b><div><span class="n">${f.name}</span><small>${f.record}. ${f.style}, rated ${rating(f.stats)}</small></div><span>${f === next && !career.champ ? 'Next' : ''}</span></div>`).join('')}</div>
    <p style="margin-top:14px"><button class="plain" id="careerReset">Start a new career</button></p>`;
  $('#careerGo').onclick = () => { const [d, r] = RUNG[career.rung]; tape(me(), next, true, { rounds: r, len: settings.len, diff: d }); };
  $$('[data-up]').forEach(b => b.onclick = () => { career.stats[b.dataset.up]++; career.pts--; store.set('career', career); openCareer(); });
  let armed = false; $('#careerReset').onclick = e => { if (!armed) { armed = true; e.target.textContent = 'Tap again to erase this career'; return; } career = null; store.set('career', null); openCareer(); };
  show('career');
}

// ---------- buttons ----------
$('#goQuick').onclick = () => { initAudio(); pick('Choose your fighter', FIGHTERS, a => pick('Choose the opponent', FIGHTERS.filter(f => f.id != a.id), b => tape(a, b, false), store.get('lastB')), store.get('lastA')); };
$('#goCareer').onclick = () => { initAudio(); openCareer(); };
$('#goHelp').onclick = () => { helpThen = null; show('help'); };
$$('[data-back]').forEach(b => b.onclick = () => { helpThen = null; title(); });
const setPause = on => { if (mode != 'fight' || !match || match.phase == 'over') return; paused = on; show(on ? 'pause' : (match.phase == 'between' ? 'corner' : 'hud')); $('#pMute').textContent = 'Sound: ' + (isMuted() ? 'off' : 'on'); $('#pGuide').textContent = 'Swipe guide: ' + (settings.guide ? 'on' : 'off'); };
$('#bPause').onclick = () => setPause(true); $('#pResume').onclick = () => setPause(false); $('#pQuit').onclick = title;
$('#pGuide').onclick = () => { settings.guide = !settings.guide; store.set('settings', settings); $('#guide').classList.toggle('off', !settings.guide); $('#pGuide').textContent = 'Swipe guide: ' + (settings.guide ? 'on' : 'off'); };
$('#pMute').onclick = () => { setMuted(!isMuted()); $('#pMute').textContent = 'Sound: ' + (isMuted() ? 'off' : 'on'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });

// ---------- frame loop ----------
const sx = (el, v) => el.style.transform = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})`;
function drawHud() {
  for (const [k, f] of [['A', match.f[0]], ['B', match.f[1]]]) { const h = hud[k], hp = h.querySelector('.hp'); sx(hp.children[0], f.head / 100); sx(hp.children[1], f.headCap / 100); hp.classList.toggle('hurt', f.stunT > 0);
    sx(h.querySelector('.bd i'), f.torso / 100); const st = h.querySelector('.st'); sx(st.children[0], f.sta / 100); sx(st.children[1], f.maxSta / 100); }
  $('#hudTime').textContent = match.time; const P = match.f[0]; $('#vig').style.opacity = Math.min(.95, vig + (P.stunT > 0 ? .55 : 0) + Math.max(0, .45 - P.head / 100) * .8).toFixed(2);
}
function control() {
  const P = match.f[0], [rx, rz] = arena.right, [fx_, fz] = arena.fwd; P.move(rx * input.mx + fx_ * input.my, rz * input.mx + fz * input.my); P.setBlock(input.block);
}
let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.05, (now - prev) / 1000); prev = now; clock += real; arena.pace(real);
  if ((callT -= real) < 0) $('#call').classList.remove('on'); if ((bigT -= real) < 0) $('#big').classList.remove('on');
  if (mode == 'fight' && match && !paused) {
    if (match.phase == 'fight') { control(); ai.update(real); }
    vig = Math.max(0, vig - real * 1.8); if ((gestT -= real) < 0) $('#gest').classList.remove('on');
    const O = match.f[1]; if (O.pn && O.pn !== seenPn) { seenPn = O.pn; if (O.pn.d.power) arena.tell(O.body.w['g' + O.pn.S]); }   // the tell
    match.update(real); const [A, B] = match.f; arena.zoom = A.down || B.down ? 1.3 : 1; arena.frame(A.pos, B.pos, real); arena.zoom = 1; drawHud();
    if (getup) { getup.t += real * (2.6 + match.f[0].kds * .7); getup.lock -= real; $('#needle').style.left = (50 + 50 * Math.sin(getup.t)) + '%'; }
  } else if (mode == 'attract' && match) { if (match.phase == 'fight') { ai.update(real); ai2.update(real); } match.update(real); const [A, B] = match.f; arena.zoom = 1.25; arena.frame(A.pos, B.pos, real); arena.zoom = 1; }
  else if (mode == 'preview' && preview) { if (!preview.busy && Math.random() < real * .7) { const seq = [['jab'], ['jab', 'cross'], ['jab', 'cross', 'hookL'], ['hookL'], ['upperR']][Math.floor(Math.random() * 5)]; seq.forEach((p, i) => setTimeout(() => mode == 'preview' && preview.punch(p), i * 260)); }
    preview.update(real, dummy, null); arena.orbit(.75 + Math.sin(clock * .35) * .55, new THREE.Vector3(0, 1.0, .1), 5.2, 1.5); }
  else if (mode == 'tape') { const [A, B] = shown; A.update(real, B, null); B.update(real, A, null); arena.zoom = portrait() ? 1.7 : .82; arena.frame(A.pos, B.pos, real); arena.zoom = 1; }
  arena.update(real); arena.render();
}

async function boot() {
  const bar = $('#loadBar');
  try { await Promise.all([loadBody(p => bar.style.width = p * 100 + '%'), document.fonts.load('900 60px "Sofia Sans Extra Condensed"').catch(() => {})]); }
  catch (e) { $('#loadMsg').textContent = 'The fighters did not load. Check your connection and reload. (' + e.message + ')'; return; }
  try { arena = new Arena($('#view')); } catch (e) { $('#loadMsg').textContent = 'This browser could not start 3D graphics (WebGL).'; return; }
  input = setupInput($('#hud'));
  const live = () => mode == 'fight' && match?.phase == 'fight' && !paused;
  input.onPunch = (kind, body) => { if (!live()) return; const P = match.f[0]; return P.punch(P.pick(kind, body), body); };
  input.onDodge = dir => { if (!live()) return; const P = match.f[0], O = match.f[1]; return P.slip(dir == 'slip' ? (O.pn ? O.pn.S : Math.random() < .5 ? 'L' : 'R') : dir); };
  input.onLabel = (t, x, y, bad) => { const g = $('#gest'); g.textContent = t; g.classList.toggle('bad', !!bad); g.style.left = (x ?? innerWidth * .75) + 'px'; g.style.top = (y ?? innerHeight * .6) + 'px'; g.classList.add('on'); gestT = .1; };
  input.onPause = () => setPause(!paused);
  addEventListener('keydown', e => { if (e.code == 'Space' || e.code == 'Enter') tryUp(); });
  window.__game = { get match() { return match; }, arena, input, start: (a, b, o) => fight(byId(a), byId(b), { rounds: 3, roundSecs: 60, diff: DIFFICULTY.pro, ...o }) };
  title(); requestAnimationFrame(frame);
  if ('serviceWorker' in navigator && self === top && location.protocol == 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
