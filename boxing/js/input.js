// Left thumb: a stick that appears where you touch. Right thumb: taps, holds and swipes.
//   tap = jab, hold = guard (raised just before a punch lands, it parries); swiping while holding drops the guard into that move
//   swipe towards the opponent = punches: level = cross, rising = uppercut, straight up = hook, falling = body shot, straight down = body hook
//   swipe away = defence: up-and-back = slip, down-and-back = duck, straight back = lean away
// Keys do the same on a laptop.
const SECTOR = { 0: ['cross', 0, 'Cross'], 1: ['upper', 0, 'Uppercut'], 2: ['hook', 0, 'Hook'], '-1': ['cross', 1, 'Body shot'], '-2': ['hook', 1, 'Body hook'], 3: 'slip', 4: 'back', '-4': 'back', '-3': 'duck' };
const DODGE = { slip: 'Slip', duck: 'Duck', back: 'Lean back' };
const HOLD = .13, SWIPE = 30;   // seconds before a touch counts as a hold; pixels before it counts as a swipe

export function setupInput(root) {
  const c = { mx: 0, my: 0, block: false, onPunch: null, onDodge: null, onPause: null, onLabel: null, enabled: true };
  const zone = root.querySelector('#moveZone'), stick = root.querySelector('#stick'), knob = stick.firstElementChild; let sid = null, ox = 0, oy = 0;
  const setStick = (x, y) => { const R = stick.clientWidth * .38, l = Math.hypot(x, y), k = l > R ? R / l : 1; x *= k; y *= k; knob.style.transform = `translate(${x}px,${y}px)`; c.mx = x / R; c.my = -y / R; };
  zone.addEventListener('pointerdown', e => { if (sid != null) return; sid = e.pointerId; try { zone.setPointerCapture(sid); } catch {} const r = zone.getBoundingClientRect(), h = stick.clientWidth / 2;
    ox = Math.max(r.left + h, Math.min(r.right - h, e.clientX)); oy = Math.max(r.top + h, Math.min(r.bottom - h, e.clientY)); stick.style.left = ox - r.left + 'px'; stick.style.top = oy - r.top + 'px'; stick.classList.add('on'); setStick(e.clientX - ox, e.clientY - oy); e.preventDefault(); });
  zone.addEventListener('pointermove', e => { if (e.pointerId == sid) setStick(e.clientX - ox, e.clientY - oy); });
  for (const n of ['pointerup', 'pointercancel']) zone.addEventListener(n, e => { if (e.pointerId == sid) { sid = null; setStick(0, 0); stick.classList.remove('on'); stick.style.left = stick.style.top = ''; } });

  const pad = root.querySelector('#swipe'), trail = root.querySelector('#trail'); let g = null;
  const label = (t, bad) => c.onLabel?.(t, g ? g.x : null, g ? g.y : null, bad);
  const act = s => { const m = SECTOR[s]; if (typeof m == 'string') { const ok = c.onDodge?.(m); label(DODGE[m], ok === false); } else { const ok = c.onPunch?.(m[0], !!m[1]); label(ok === false ? 'Too early' : m[2], ok === false); } };
  pad.addEventListener('pointerdown', e => { if (g) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, ts: e.timeStamp, done: false, held: false, hold: null }; try { pad.setPointerCapture(g.id); } catch {} e.preventDefault();
    g.hold = setTimeout(() => { if (g && !g.done) { g.done = g.held = true; c.block = true; pad.classList.add('guard'); } }, HOLD * 1000); });
  // Touch times come from the events, so a slow frame can't turn a quick swipe or tap into a hold.
  const quick = e => g.held && e.timeStamp - g.ts < HOLD * 1000 + 40, drop = () => { g.held = false; c.block = false; pad.classList.remove('guard'); };
  pad.addEventListener('pointermove', e => { if (!g || e.pointerId != g.id || (g.done && !g.held)) return; const dx = e.clientX - g.x, dy = e.clientY - g.y, d = Math.hypot(dx, dy);
    if (d > 6) { const r = pad.getBoundingClientRect(); trail.style.cssText = `left:${g.x - r.left}px;top:${g.y - r.top}px;width:${d}px;transform:rotate(${Math.atan2(dy, dx)}rad);opacity:1`; }
    if (d >= (g.held && !quick(e) ? SWIPE * 1.5 : SWIPE)) { if (g.held) drop(); g.done = true; g.ts = -1e9; clearTimeout(g.hold); act(Math.round(Math.atan2(-dy, dx) / (Math.PI / 4))); trail.style.opacity = 0; } });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (!g || e.pointerId != g.id) return; clearTimeout(g.hold); trail.style.opacity = 0;
    if (n == 'pointerup' && (!g.done || (quick(e) && e.timeStamp - g.ts < HOLD * 1000))) { const ok = c.onPunch?.('jab', false); label(ok === false ? 'Too early' : 'Jab', ok === false); } c.block = false; pad.classList.remove('guard'); g = null; });
  root.addEventListener('contextmenu', e => e.preventDefault());

  const keys = new Set(), PK = { KeyJ: ['jab', 0], KeyK: ['cross', 0], KeyL: ['hook', 0], KeyI: ['upper', 0], KeyU: ['cross', 1], KeyO: ['hook', 1] }, DK = { KeyQ: 'slip', KeyE: 'duck', KeyR: 'back', ShiftLeft: 'back', ShiftRight: 'back' };
  const axes = () => { c.mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); c.my = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); };
  addEventListener('keydown', e => { if (e.repeat || e.target.closest?.('input,select,textarea')) return; const k = e.code; keys.add(k);
    if (PK[k]) c.onPunch?.(PK[k][0], !!PK[k][1]); else if (DK[k]) c.onDodge?.(DK[k]); else if (k == 'Space') { c.block = true; e.preventDefault(); } else if (k == 'Escape' || k == 'KeyP') c.onPause?.(); else axes(); });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code == 'Space') c.block = false; else axes(); });
  addEventListener('blur', () => { keys.clear(); c.block = false; c.mx = c.my = 0; });
  return c;
}
