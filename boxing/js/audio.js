// All sound is synthesised: leather, the bell, the crowd.
let ctx, master, crowdGain, noiseBuf, muted = false;
const now = () => ctx.currentTime;
export function initAudio() {
  if (ctx) { ctx.resume?.(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ctx.createGain(); master.gain.value = muted ? 0 : .9; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .04 * w) / 1.04; d[i] = w * .5 + b * 6; }
  // crowd bed: two bands of looping noise, slowly swelling
  crowdGain = ctx.createGain(); crowdGain.gain.value = 0; crowdGain.connect(master);
  for (const [f, q, g] of [[520, .7, .5], [1500, .9, .2]]) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = f == 520 ? .7 : 1.1; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const gn = ctx.createGain(); gn.gain.value = g;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = f == 520 ? .13 : .21; lg.gain.value = g * .35; lfo.connect(lg).connect(gn.gain); lfo.start(); s.connect(bp).connect(gn).connect(crowdGain); s.start(); }
}
export const setMuted = m => { muted = m; if (master) master.gain.value = m ? 0 : .9; };
export const isMuted = () => muted;
function noise(dur, type, f0, f1, gain, q = 1) { if (!ctx) return; const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = .8 + Math.random() * .5; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, now()); f.frequency.exponentialRampToValueAtTime(f1, now() + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, now()); g.gain.exponentialRampToValueAtTime(.001, now() + dur); s.connect(f).connect(g).connect(master); s.start(now(), Math.random()); s.stop(now() + dur + .02); }
function tone(f0, f1, dur, gain, type = 'sine', at = 0) { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = now() + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02); }
export const sfx = {
  hit(power, body) { const p = Math.min(1.6, power / 2.5); tone(body ? 110 : 150, 42, .16 + p * .08, .5 * p + .2); noise(.09 + p * .05, 'lowpass', body ? 900 : 2600, 300, .5 * p + .25); if (p > 1) noise(.25, 'bandpass', 1800, 500, .18, .6); },
  block(power) { noise(.07, 'bandpass', 1900, 900, .3 + Math.min(.3, power / 10), 1.2); tone(210, 120, .06, .15); },
  parry() { tone(1250, 800, .09, .22, 'triangle'); noise(.05, 'highpass', 3000, 2000, .25); },
  whiff() { noise(.16, 'bandpass', 700, 2200, .09, 2.5); },
  bell(n = 1) { for (let i = 0; i < n; i++) for (const [f, g] of [[1180, .3], [1771, .18], [2954, .1], [3540, .06]]) tone(f, f * .995, 1.4, g, 'sine', i * .42); },
  count() { tone(660, 640, .12, .16, 'triangle'); },
  thud() { tone(70, 32, .4, .8); noise(.3, 'lowpass', 500, 80, .6); },
  tap() { tone(520, 500, .05, .08, 'triangle'); },
};
let level = .1;
export function crowd(base, roar = 0) { if (!ctx) return; level = base; const g = crowdGain.gain, t = now(); g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); if (roar) { g.linearRampToValueAtTime(Math.min(.9, base + roar), t + .12); g.linearRampToValueAtTime(base, t + 1.8 + roar * 2); } else g.linearRampToValueAtTime(base, t + .8); }
// The referee's count: spoken where the browser allows it.
export function speak(text) { try { if (muted || !('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(text); u.rate = 1.15; u.pitch = .8; u.volume = .9; speechSynthesis.speak(u); } catch {} }
