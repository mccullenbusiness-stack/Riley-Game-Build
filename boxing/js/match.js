import { TIMING } from './data.js';
// The rules of a bout: clock, rounds, what happens when a punch arrives, knockdowns, the count and the judges.
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const blank = () => ({ thrown: 0, landed: 0, pThrown: 0, pLanded: 0, body: 0, score: 0, kd: 0 });
const DODGE = { L: ['straight', 'upper'], R: ['straight', 'upper'], duck: ['straight', 'hook'], back: ['straight', 'hook', 'upper'] };

export class Match {
  // f = [player, opponent]; fx is the set of callbacks the screen and speakers listen on.
  constructor(f, opts, fx) {
    this.f = f; this.o = opts; this.fx = fx; this.round = 0; this.total = [blank(), blank()]; this.cards = [[], [], []]; this.phase = 'idle'; this.slowT = 0; this.stopT = 0; this.result = null; this.rounds = [];
    f[0].reset(true); f[1].reset(true); this.begin();
  }
  begin() { const [a, b] = this.f; this.round++; this.clock = 180; this.rs = [blank(), blank()]; a.reset(); b.reset(); a.kdRound = b.kdRound = 0;
    a.place(-1.15, -1.15, { x: 1.15, z: 1.15 }); b.place(1.15, 1.15, { x: -1.15, z: -1.15 }); this.phase = 'ready'; this.t = 0; this.fx.round?.(this.round); }
  get time() { const s = Math.max(0, Math.ceil(this.clock)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  update(real) {
    this.slowT -= real; this.stopT -= real; const dt = real * (this.stopT > 0 ? .04 : this.slowT > 0 ? .28 : 1), [a, b] = this.f; this.t += real;
    if (this.phase == 'ready' && this.t > 1.7) { this.phase = 'fight'; this.fx.bell?.(1); }
    else if (this.phase == 'fight') { this.clock -= dt * 180 / this.o.roundSecs; if (this.clock <= 0 && !a.down && !b.down) this.endRound(); }
    else if (this.phase == 'kd') this.count(real);
    else if (this.phase == 'resume' && this.t > .9) { this.phase = 'fight'; this.fx.say?.('Box!'); }
    else if (this.phase == 'stopped' && this.t > 2.6) { this.phase = 'over'; this.fx.over?.(this.result); }
    if (this.phase != 'fight') { for (const x of this.f) { x.setBlock(false); if (this.phase != 'kd') x.move(0, 0); } }
    a.update(dt, b, this); b.update(dt, a, this);
    // keep them from walking through each other
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1, min = .58;
    if (d < min && !a.down && !b.down) { const p = (min - d) / 2; a.pos.x -= dx / d * p; a.pos.z -= dz / d * p; b.pos.x += dx / d * p; b.pos.z += dz / d * p; }
    return dt;
  }

  resolve(att, def, n) {
    const i = att === this.f[0] ? 0 : 1, cpuAtt = i == 1, d = n.d, R = this.rs[i], D = this.o.diff;
    R.thrown++; if (d.power) R.pThrown++;
    if (def.down || this.phase != 'fight') return;
    const dist = Math.hypot(def.pos.x - att.pos.x, def.pos.z - att.pos.z), reach = d.reach * att.reachScale + .04, ev = def.evading;
    if (dist > reach) { att.sta = Math.max(0, att.sta - d.cost * .4); n.extra += .16; return this.fx.miss?.(att, n); }   // a whiff leaves you open
    if (!n.body && ev && DODGE[ev].includes(d.kind)) { def.counterT = 1.0; att.sta = Math.max(0, att.sta - d.cost * .5); n.extra += .2; if (i == 1) this.slowT = .3; return this.fx.dodge?.(def, i == 1); }
    let base = d.dmg * .27 * n.fade * (.62 + att.st.pow / 100 * .72) * (n.weak ? .55 : 1) * rnd(.88, 1.12) * (cpuAtt ? D.dmg : D.taken);
    if (def.blocking && def.parryOK && def.blockT < TIMING.parry) {   // guard raised just in time: the punch is turned aside and its thrower is stuck
      def.parryOK = false; def.counterT = 1.1; att.sta = Math.max(0, att.sta - 6); n.extra += .45; n.locked = true; def.hitReact(d.kind, 0, .12, n.body); return this.fx.parry?.(n.target, i == 1); }
    if (def.blocking) {
      const chip = base * (n.body ? .32 : .13); def.sta -= 1.5 + base * .8; if (n.body) def.torso = Math.max(1, def.torso - chip); else def.head = Math.max(1, def.head - chip);
      if (def.sta <= 0) { def.sta = 0; def.stunT = Math.max(def.stunT, 1.1); def.blockHeld = false; def.state = 'idle'; this.fx.say?.('Guard broken'); }
      def.hitReact(d.kind, 0, .25, n.body); R.score += chip * .3; return this.fx.block?.(n.target, base);
    }
    const counter = (def.state == 'punch' && def.pn && !def.pn.done) || n.counter, wasStunned = def.stunT > 0, side = n.S == 'L' ? 1 : -1, hurtSide = n.S == 'L' ? 1 : 0;
    if (counter) base *= 1.45; if (wasStunned) base *= 1.2;
    let dealt = base, kd = false, bodyKd = false; const marks = def.body.dmg;
    if (n.body) { dealt = base * 1.5; def.torso -= dealt; def.sta = Math.max(0, def.sta - base * 2); def.maxSta = Math.max(35, def.maxSta - base * .4); marks.body = clamp(1 - def.torso / 100, 0, 1); R.body++;
      if (def.torso <= 0) { kd = bodyKd = true; def.torso = 30; } }
    else { dealt = base * (1.28 - def.st.chin / 100 * .6); def.head -= dealt; def.headCap = Math.max(35, def.headCap - dealt * .6); def.daze += dealt;
      marks.swell[hurtSide] = Math.min(1, marks.swell[hurtSide] + dealt * .02); marks.bruise[hurtSide] = Math.min(1, marks.bruise[hurtSide] + dealt * .025);
      if (d.kind != 'upper' && marks.swell[hurtSide] > .45 && Math.random() < .1) marks.cut[hurtSide] = Math.min(1, marks.cut[hurtSide] + .45);
      if (d.kind == 'straight' && dealt > 3.5 && Math.random() < .07) marks.nose = Math.min(1, marks.nose + .5);
      if (def.head <= 0 || (wasStunned && def.head < 30 && dealt > 3 && Math.random() < .35) || (dealt > 6.5 && Math.random() < .25)) kd = true;
      else if (!wasStunned && def.daze > 10 + def.st.chin * .06) { def.stunT = 2.2 + dealt * .2; this.fx.say?.(i == 0 ? 'He’s hurt' : 'You’re hurt'); } }
    def.dirty = true; def.sinceHit = 0; R.landed++; if (d.power) R.pLanded++; R.score += dealt + 1;
    def.hitReact(d.kind, side, base / 2.3, n.body);
    if (base > 2 && def.state == 'punch' && def.pn && !def.pn.done) { def.state = 'idle'; def.pn = null; }
    if (def.state == 'slip') def.state = 'idle';
    this.fx.hit?.({ at: n.target, from: att, to: def, power: base, kind: d.kind, body: n.body, counter, cut: marks.cut[0] + marks.cut[1] + marks.nose > 0, player: i == 0 });
    this.stopT = base > 3 ? .075 : base > 1.6 ? .04 : 0;
    if (kd) this.knockdown(def, i, bodyKd);
  }

  knockdown(def, byIdx, body) {
    const hard = def.head <= -3; def.knock(hard); if (!body) def.head = Math.max(def.head, 1); this.rs[byIdx].kd++; this.phase = 'kd'; this.slowT = 1.15;
    const cpu = def === this.f[1], finished = def.kdRound >= 3 || def.kds >= 4;
    const pUp = clamp(1.08 - def.kds * .2 - (100 - def.headCap) / 100 * .45 + def.st.chin / 500 + (this.o.diff.dmg - 1) * .5 - (hard ? .15 : 0), .04, .97);
    this.kd = { who: byIdx ^ 1, t: -1.7, n: 0, stop: finished, up: cpu && Math.random() < pUp ? Math.floor(rnd(4, 9.4)) : 99, progress: 0, need: 3 + Math.min(2, def.kds - 1), cpu };
    this.fx.knockdown?.(this.kd, def);
  }
  onFloor() {}
  count(real) {
    const k = this.kd, down = this.f[k.who], other = this.f[k.who ^ 1];
    // the standing fighter walks to a neutral corner
    const cx = -Math.sign(down.pos.x || 1) * 2.1, cz = Math.sign(down.pos.z || 1) * 2.1 * (Math.abs(down.pos.x) > .4 ? 1 : -1), ox = cx - other.pos.x, oz = cz - other.pos.z, od = Math.hypot(ox, oz);
    other.move(od > .25 ? ox / od * .6 : 0, od > .25 ? oz / od * .6 : 0); down.move(0, 0);
    if (down.state == 'rise') return;
    if (down.state == 'idle') { this.phase = 'resume'; this.t = 0; other.move(0, 0); this.fx.risen?.(k); return; }
    k.t += real; const n = Math.floor(k.t) + 1;
    if (k.t >= 0 && n > k.n) { k.n = n;
      if (k.stop && n >= 3) return this.finish(k.who ^ 1, 'TKO', down.kdRound >= 3 ? 'Three knockdowns in the round' : 'The referee has seen enough');
      if (n > 10) { down.state = 'out'; return this.finish(k.who ^ 1, 'KO', ''); }
      this.fx.count?.(n, k);
      if (!k.stop && down.state == 'down' && k.cpu && n >= k.up) down.rise(); }
  }
  // The player's get-up game calls this with each good tap.
  getUp() { const k = this.kd, down = this.f[0]; if (!k || k.cpu || k.stop || down.state != 'down' || this.phase != 'kd') return false; if (++k.progress >= k.need) { down.rise(); return true; } return false; }
  onRisen() {}

  endRound() {
    this.fx.bell?.(2); const [A, B] = this.rs; this.rounds.push(this.rs);
    for (const k in A) { this.total[0][k] += A[k]; this.total[1][k] += B[k]; }
    for (const c of this.cards) { const a = A.score * rnd(.86, 1.14), b = B.score * rnd(.86, 1.14); let sa = 10, sb = 10;
      if (Math.abs(a - b) > 1.2) a > b ? sb-- : sa--; sa -= B.kd; sb -= A.kd; c.push([Math.max(6, sa), Math.max(6, sb)]); }
    if (this.round >= this.o.rounds) return this.decide();
    this.phase = 'between'; this.fx.corner?.(this);
  }
  // Corner work between rounds; `choice` is what the player's corner concentrates on.
  next(choice) {
    this.f.forEach((x, i) => { const c = i == 0 ? choice : ['air', 'cuts', 'head'][Math.floor(Math.random() * 3)], m = x.body.dmg;
      x.head = Math.min(x.headCap, x.head + 14 + (c == 'head' ? 14 : 0)); x.torso = Math.min(100, x.torso + 9); x.maxSta = Math.min(100, x.maxSta + 5 + (c == 'air' ? 9 : 0)); m.body = clamp(1 - x.torso / 100, 0, 1);
      const k = c == 'cuts' ? .45 : .85; m.swell = m.swell.map(v => v * k); m.cut = m.cut.map(v => v * (c == 'cuts' ? .4 : 1)); m.nose *= c == 'cuts' ? .3 : .8; if (c == 'cuts') x.headCap = Math.min(100, x.headCap + 6); x.body.showDamage(); });
    this.begin();
  }
  decide() {
    const tot = this.cards.map(c => c.reduce((s, r) => [s[0] + r[0], s[1] + r[1]], [0, 0])), a = tot.filter(t => t[0] > t[1]).length, b = tot.filter(t => t[1] > t[0]).length;
    const w = a >= 2 ? 0 : b >= 2 ? 1 : -1, votes = w == 0 ? a : b, draws = 3 - a - b;
    const how = w < 0 ? 'Draw' : votes == 3 ? 'Unanimous decision' : draws ? 'Majority decision' : 'Split decision';
    this.finish(w, how, '', tot);
  }
  finish(winner, method, note, totals) {
    this.result = { winner, method, note, round: this.round, time: this.time, totals, cards: this.cards, stats: this.total, partial: this.rs };
    if (!totals) for (const k in this.rs[0]) { this.total[0][k] += this.rs[0][k]; this.total[1][k] += this.rs[1][k]; }
    if (winner >= 0) this.f[winner].celebrate(); this.phase = 'stopped'; this.t = totals ? 1.2 : 0; this.fx.stopped?.(this.result);
  }
}
