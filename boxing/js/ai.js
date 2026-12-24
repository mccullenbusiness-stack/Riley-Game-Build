// The computer's corner: keeps its range, picks combinations for its style, and reacts to what it sees coming.
import { PUNCHES, COMBOS, RANGE } from './data.js';
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];

export class AI {
  constructor(me, opp, diff) { this.me = me; this.opp = opp; this.d = diff; this.style = me.def.style; this.plan = []; this.cool = rnd(.6, 1.4); this.circle = 1; this.circleT = 2; this.seen = null; this.react = null; this.guardT = 0; this.planT = 0; me.parryChance = diff.parry; }
  update(dt) {
    const { me, opp, d } = this, dx = opp.pos.x - me.pos.x, dz = opp.pos.z - me.pos.z, dist = Math.hypot(dx, dz) || 1, tx = dx / dist, tz = dz / dist, scale = me.reachScale;
    const hurt = me.stunT > 0, gassed = me.sta < 22, kill = opp.stunT > 0;
    this.cool -= dt; this.guardT -= dt; if ((this.circleT -= dt) < 0) { this.circle *= -1; this.circleT = rnd(1.5, 4.5); }

    // see a punch coming, decide once whether and how to deal with it
    if (opp.pn && opp.pn !== this.seen) { this.seen = opp.pn; const p = d.defend * (.55 + me.st.def / 100 * .65) * (.55 + .45 * me.sta / 100) * (hurt ? .6 : 1);
      if (dist < opp.pn.d.reach * opp.reachScale + .2 && Math.random() < p) { const kind = opp.pn.d.kind, slippy = this.style == 'counter' ? .6 : this.style == 'outboxer' ? .4 : .18;
        this.react = { t: d.react * rnd(.6, 1.2), slip: !opp.pn.body && !hurt && Math.random() < slippy ? (kind == 'hook' ? pick(['duck', 'back']) : kind == 'upper' ? 'back' : pick(['L', 'R', 'back'])) : null }; } }
    if (this.react && (this.react.t -= dt) <= 0) { if (this.react.slip && me.canAct) { me.setBlock(false); me.slip(this.react.slip); } else this.guardT = rnd(.4, .7); this.react = null; }
    if (me.counterT > 0 && !this.plan.length && me.sta > 12) { this.plan = [...pick([['cross'], ['hookL', 'cross'], ['cross', 'hookL'], ['upperR', 'hookL']])]; this.planT = 0; }
    if (hurt) this.guardT = .3;
    me.setBlock(this.guardT > 0 && !this.plan.length);

    // range
    let want = RANGE[this.style] * scale; if (kill) want = .84 * scale; if (hurt || gassed) want = 1.75;
    let fwd = Math.max(-1, Math.min(1, (dist - want) * 3.2)), lat = this.circle * (this.style == 'outboxer' ? .6 : this.style == 'slugger' ? .22 : .4);
    if (this.plan.length) { const need = PUNCHES[this.plan[0].replace('!', '')].reach * scale - .08; fwd = dist > need ? 1 : 0; lat *= .3; if ((this.planT += dt) > 1.1) this.plan = []; }
    let mx = tx * fwd + -tz * lat, mz = tz * fwd + tx * lat;
    const edge = Math.max(Math.abs(me.pos.x), Math.abs(me.pos.z)); if (edge > 2.2) { mx -= me.pos.x / edge * .9; mz -= me.pos.z / edge * .9; }
    me.move(mx, mz);

    // offence
    if (!this.plan.length && this.cool <= 0 && me.canAct && !hurt && (me.sta > 24 || kill) && dist < want + .3) {
      let pool = COMBOS[this.style]; if (opp.blocking && Math.random() < .6) pool = pool.filter(c => c.some(p => p.endsWith('!'))); if (kill) pool = pool.filter(c => c.length > 1);
      this.plan = [...pick(pool.length ? pool : COMBOS[this.style])]; this.planT = 0;
      this.cool = rnd(1.0, 2.6) / d.busy * (me.sta < 45 ? 1.7 : 1) * (kill ? .35 : 1) * (this.style == 'swarmer' ? .75 : this.style == 'counter' ? 1.25 : 1);
    }
    if (this.plan.length && !me.queue && (me.canAct || (me.state == 'punch' && me.pn.done))) { const p = this.plan[0], type = p.replace('!', '');
      if (dist <= PUNCHES[type].reach * scale + .02) { me.punch(type, p.endsWith('!')); this.plan.shift(); this.planT = 0; } }
  }
}
