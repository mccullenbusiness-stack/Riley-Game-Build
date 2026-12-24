// Touch stick and buttons, plus keys for a laptop.
export function setupInput(root) {
  const c = { mx: 0, my: 0, block: false, body: false, onPunch: null, onDodge: null, onTarget: null, onPause: null };
  const stick = root.querySelector('#stick'), knob = stick.firstElementChild; let sid = null, ox = 0, oy = 0;
  const setStick = (x, y) => { const R = stick.clientWidth * .36, l = Math.hypot(x, y), k = l > R ? R / l : 1; x *= k; y *= k; knob.style.transform = `translate(${x}px,${y}px)`; c.mx = x / R; c.my = -y / R; };
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); const r = stick.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; setStick(e.clientX - ox, e.clientY - oy); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId == sid) setStick(e.clientX - ox, e.clientY - oy); });
  for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, e => { if (e.pointerId == sid) { sid = null; setStick(0, 0); } });
  const press = (el, down, up) => { el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('on'); down(); try { el.setPointerCapture(e.pointerId); } catch {} });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { el.classList.remove('on'); up?.(); }); };
  root.querySelectorAll('[data-punch]').forEach(b => press(b, () => c.onPunch?.(b.dataset.punch)));
  press(root.querySelector('#bBlock'), () => c.block = true, () => c.block = false);
  press(root.querySelector('#bDodge'), () => c.onDodge?.());
  const tgt = root.querySelector('#bTarget'), showTarget = () => { tgt.textContent = c.body ? 'Aim: body' : 'Aim: head'; tgt.classList.toggle('body', c.body); c.onTarget?.(c.body); };
  c.setBody = b => { c.body = b; showTarget(); }; press(tgt, () => c.setBody(!c.body));
  root.addEventListener('contextmenu', e => e.preventDefault());

  const keys = new Set(), PK = { KeyJ: 'jab', KeyK: 'cross', KeyL: 'hook', KeyI: 'upper' };
  const axes = () => { c.mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); c.my = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); };
  addEventListener('keydown', e => { if (e.repeat || e.target.closest?.('input,select,textarea')) return; const k = e.code; keys.add(k);
    if (PK[k]) c.onPunch?.(PK[k]); else if (k == 'Space') { c.block = true; e.preventDefault(); } else if (k == 'ShiftLeft' || k == 'ShiftRight' || k == 'KeyQ') c.onDodge?.(); else if (k == 'KeyU' || k == 'KeyE') c.setBody(!c.body); else if (k == 'Escape' || k == 'KeyP') c.onPause?.(); else axes(); c.keyboard = true; });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code == 'Space') c.block = false; else axes(); });
  addEventListener('blur', () => { keys.clear(); c.block = false; c.mx = c.my = 0; });
  return c;
}
