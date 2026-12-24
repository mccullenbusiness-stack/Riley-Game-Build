// One boxer: health, stamina, the state machine for punching and defending, footwork and pose.
import * as THREE from 'three';
import { Body, blankPose, lerpPose } from './body.js';
import { poseSet } from './anim.js';
import { PUNCHES, TIMING } from './data.js';

const ease = t => t * t * (3 - 2 * t), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), v = new THREE.Vector3(), v2 = new THREE.Vector3();
const SLIP = { L: 'slipL', R: 'slipR', duck: 'duck', back: 'back' };

export class Fighter {
  constructor(def, scene) {
    this.def = def; this.st = def.stats; this.south = def.stance == 's'; this.lead = this.south ? 'R' : 'L'; this.rear = this.south ? 'L' : 'R';
    this.body = new Body(def.look); scene.add(this.body.root); this.P = poseSet(this.south);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.want = new THREE.Vector3(); this.facing = 0;
    this.p = blankPose(); this.out = blankPose(); this.from = blankPose(); lerpPose(this.p, this.P.stance, this.P.stance, 0);
    this.aim = { L: new THREE.Vector3(), R: new THREE.Vector3(), wL: 0, wR: 0 };
    this.foot = { L: { x: 0, z: 0, t: -1, sx: 0, sz: 0, lift: 0 }, R: { x: 0, z: 0, t: -1, sx: 0, sz: 0, lift: 0 } };
    this.spring = { hx: 0, hy: 0, tx: 0, tz: 0, vhx: 0, vhy: 0, vtx: 0, vtz: 0 };
    this.reachScale = def.look.height / 1.83; this.reset(true);
  }
  reset(full) {
    if (full) { this.head = 100; this.torso = 100; this.headCap = 100; this.maxSta = 100; this.kds = 0; this.body.dmg = { swell: [0, 0], bruise: [0, 0], cut: [0, 0], nose: 0, body: 0 }; this.body.showDamage(); }
    this.sta = this.maxSta; this.state = 'idle'; this.t = 0; this.pn = null; this.queue = null; this.blockHeld = false; this.blockT = 0; this.stunT = 0; this.daze = 0; this.counterT = 0;
    this.sinceHit = 9; this.lastHand = null; this.lastPunchT = 9; this.tilt = 0; this.lift = 0; this.planted = false; this.bob = Math.random() * 6; this.dirty = false; this.dirtyT = 0; this.vel.set(0, 0, 0); this.want.set(0, 0, 0);
    this.aim.wL = this.aim.wR = 0; this.kdRound = 0; this.combo = 0; this.blockGap = 9; this.slipGap = 9; this.parryOK = false; this.parryChance ??= 1;
  }
  place(x, z, opp) { this.pos.set(x, 0, z); this.facing = Math.atan2(opp.x - x, opp.z - z); this.planted = false; }
  get busy() { return this.state != 'idle'; }
  get canAct() { return this.state == 'idle' || this.state == 'block'; }
  get down() { return this.state == 'down' || this.state == 'fall' || this.state == 'rise' || this.state == 'out'; }
  get blocking() { return this.state == 'block' && this.blockT > .07; }
  get evading() { return this.state == 'slip' && this.t > TIMING.dodgeFrom && this.t < TIMING.dodgeTo ? this.slipDir : null; }
  speed() { return (.78 + this.st.spd / 100 * .34) * (.8 + .2 * this.sta / 100) * (this.stunT > 0 ? .75 : 1); }

  // ---- commands ----
  move(x, z) { this.want.set(x, 0, z); }
  setBlock(on) { this.blockHeld = on; }
  // A punch asked for before the last one has landed is thrown away and lengthens the recovery: rhythm beats mashing.
  punch(type, body) {
    if (this.down || this.state == 'win') return false;
    if (this.state == 'punch' && this.pn) { const n = this.pn; if (this.t < n.d.hit / n.k) { n.extra = Math.min(.3, n.extra + .1); return false; } if (n.locked) return false; }
    if (this.state == 'slip' && this.t < .18) return false;
    this.queue = { type, body: !!body, at: 0 }; return true; }
  slip(dir) { if ((this.state != 'idle' && this.state != 'block') || this.sta < 5 || this.slipGap < TIMING.dodgeRest) return false; this.state = 'slip'; this.t = 0; this.slipDir = dir; this.sta -= 5; lerpPose(this.from, this.p, this.p, 0); return true; }
  // Hook and uppercut buttons pick the hand that keeps a combination flowing.
  pick(kind, body) { if (kind == 'cross' && body && this.lastPunchT < .9 && this.lastHand == 'rear') return 'jab'; const alt = this.lastPunchT < .75 && this.lastHand; if (kind == 'hook') return alt == 'lead' ? 'hookR' : 'hookL'; if (kind == 'upper') return alt == 'rear' ? 'upperL' : 'upperR'; return kind; }

  startPunch(q) {
    this.combo = this.lastPunchT < .95 ? this.combo + 1 : 1; const over = Math.max(0, this.combo - TIMING.comboFree);
    const d = PUNCHES[q.type], cost = d.cost * (1 + over * .35), tired = this.sta < cost; this.state = 'punch'; this.t = 0; this.queue = null;
    this.pn = { d, type: q.type, body: q.body, S: d.hand == 'lead' ? this.lead : this.rear, key: this.P.punch[q.type][q.body ? 1 : 0], done: false, weak: tired, counter: this.counterT > 0, extra: 0, locked: false, fade: Math.max(.55, 1 - over * .12),
      k: this.speed() * (tired ? .72 : 1) * (this.counterT > 0 ? 1.12 : 1), target: new THREE.Vector3(), frozen: false };
    this.sta = Math.max(0, this.sta - cost); this.maxSta = Math.max(35, this.maxSta - cost * .035); this.lastHand = d.hand; this.lastPunchT = 0; this.counterT = 0; this.lunge = d.kind == 'straight' ? 1.5 : .8;
    lerpPose(this.from, this.p, this.p, 0); return this.pn;
  }
  knock(hard) { this.state = 'fall'; this.t = 0; this.kds++; this.kdRound++; this.stunT = 0; this.pn = null; this.queue = null; this.fallHard = hard; lerpPose(this.from, this.p, this.p, 0); this.aim.wL = this.aim.wR = 0; }
  rise() { this.state = 'rise'; this.t = 0; this.head = Math.max(this.head, 62 - this.kds * 9); this.torso = Math.max(this.torso, 35); this.sta = Math.max(this.sta, this.maxSta * .5); this.daze = 0; }
  celebrate() { this.state = 'win'; this.t = 0; this.pn = null; }
  hitReact(kind, side, amount, body) { const s = this.spring, a = Math.min(1.4, amount);
    if (body) { s.vtx += 5 * a; s.vhx += 3 * a; } else if (kind == 'hook') { s.vhy += side * 13 * a; s.vtz += side * 2.5 * a; } else if (kind == 'upper') { s.vhx -= 13 * a; s.vtx -= 3 * a; } else { s.vhx -= 9 * a; s.vtx -= 2.6 * a; s.vhy += side * 3 * a; } }

  update(dt, opp, match) {
    this.t += dt; this.sinceHit += dt; this.lastPunchT += dt; this.counterT -= dt; if (this.state != 'block') this.blockGap += dt; if (this.state != 'slip') this.slipGap += dt; this.bob += dt * (this.stunT > 0 ? 3 : 5.4);
    if (this.stunT > 0 && !this.down) this.stunT -= dt; this.daze = Math.max(0, this.daze - dt * 3.2);
    if (this.queue && (this.queue.at += dt) > .45) this.queue = null;
    // recovery
    if (!this.down) {
      const rate = this.state == 'idle' ? 9 : this.state == 'block' ? 3.5 : this.state == 'punch' ? 0 : 5;
      this.sta = Math.min(this.maxSta, this.sta + rate * (.7 + this.st.sta / 100 * .6) * (.55 + .45 * this.torso / 100) * dt);
      if (this.sinceHit > 2.5) this.head = Math.min(this.headCap, this.head + 2.2 * dt);
    }
    let target = this.P.stance, rate = 14, moveK = 1;
    const A = this.aim; let aw = 0, aS = null;
    switch (this.state) {
      case 'idle':
        if (this.queue) this.startPunch(this.queue), target = null;
        else if (this.blockHeld) { this.state = 'block'; this.blockT = 0; this.parryOK = this.blockGap > TIMING.parryRest && Math.random() < this.parryChance; this.blockGap = 0; }
        else if (this.stunT > 0) { target = this.P.hurt; rate = 8; moveK = .45; }
        break;
      case 'block': this.blockT += dt; target = this.P.block; rate = 22; moveK = .55;
        if (this.queue) this.startPunch(this.queue), target = null; else if (!this.blockHeld) this.state = 'idle';
        if (this.stunT > 0) moveK = .4; break;
      case 'slip': { const T = .5 / this.speed(), u = this.t / T; this.slipGap = 0; target = u < .62 ? this.P[SLIP[this.slipDir]] : this.P.stance; rate = u < .62 ? 30 : 16; moveK = .3;
        if (u >= 1) this.state = 'idle'; else if (u > .55 && this.queue) this.startPunch(this.queue), target = null; break; }
      case 'fall': { const T = this.fallHard ? .75 : 1.0, u = Math.min(1, this.t / T); this.tilt = -Math.PI / 2 * u * u; this.lift = .13 * u * u; moveK = 0;
        lerpPose(this.p, this.from, u < .4 ? this.P.crumple : this.P.flat, u < .4 ? ease(u / .4) : 1); if (u >= .4) lerpPose(this.p, this.P.crumple, this.P.flat, ease((u - .4) / .6));
        target = null; if (u >= 1) { this.state = 'down'; this.t = 0; match?.onFloor(this); } break; }
      case 'down': case 'out': target = this.P.flat; rate = 6; moveK = 0; break;
      case 'rise': { const u = Math.min(1, this.t / 1.5); this.tilt = -Math.PI / 2 * (1 - ease(Math.min(1, u / .6))); this.lift = .13 * (1 - Math.min(1, u / .6)); moveK = 0;
        target = u < .7 ? this.P.crouch : this.P.stance; rate = 7; if (u >= 1) { this.state = 'idle'; this.tilt = 0; this.lift = 0; this.planted = false; match?.onRisen(this); } break; }
      case 'win': target = this.P.win; rate = 5; moveK = 0; break;
      case 'rest': target = this.P.rest; rate = 5; break;
    }
    if (this.state == 'punch') {
      const n = this.pn, d = n.d, k = n.k, tw = d.wind / k, th = d.hit / k, T = d.total / k + n.extra, t = this.t; moveK = .3;
      // where the fist is going: tracks the target until just before impact, so a late slip makes it miss
      if (!n.frozen) { const o = n.key.off, tgt = n.body ? opp.body.w.chest : opp.body.w.head, c = Math.cos(this.facing), s = Math.sin(this.facing);
        n.target.set(tgt.x + o[0] * c + o[2] * s, tgt.y + o[1] - (n.body ? .1 : 0), tgt.z - o[0] * s + o[2] * c);
        const sh = v.copy(this.body.w.chest); sh.y += .22 * this.body.scale; const maxR = (n.key.max < 1 ? n.key.max : .6) * this.body.scale + (n.key.max < 1 ? .28 : .3);
        v2.subVectors(n.target, sh); if (v2.length() > maxR) n.target.copy(sh).addScaledVector(v2.normalize(), maxR);
        if (t > th * .72) n.frozen = true; }
      if (t < tw) lerpPose(this.p, this.from, n.key.wind, ease(t / tw));
      else if (t < th) { const u = (t - tw) / (th - tw); lerpPose(this.p, n.key.wind, n.key.hit, u * u); aw = u * u; }
      else if (t < th + .035) { lerpPose(this.p, n.key.hit, n.key.hit, 0); aw = 1; }
      else { const u = Math.min(1, (t - th - .035) / (T - th - .035)); lerpPose(this.p, n.key.hit, this.P.stance, ease(u)); aw = Math.max(0, 1 - u * 2.2); }
      aS = n.S; A[aS].copy(n.target);
      if (!n.done && t >= th) { n.done = true; match?.resolve(this, opp, n); }
      if (this.state == 'punch') { if (t >= T) { this.state = 'idle'; this.pn = null; }
        else if (this.queue && !n.locked && t > th + (T - th) * TIMING.chain) this.startPunch(this.queue); }
      target = null;
    }
    A.wL = aS == 'L' ? aw : 0; A.wR = aS == 'R' ? aw : 0;
    if (target) lerpPose(this.p, this.p, target, 1 - Math.exp(-rate * dt));

    // footwork: steer, turn to face, keep off the ropes
    const maxV = 1.75 * this.speed() * moveK * (.75 + .25 * this.torso / 100);
    v.copy(this.want); if (v.lengthSq() > 1) v.normalize(); v.multiplyScalar(maxV);
    const toOpp = v2.subVectors(opp.pos, this.pos); toOpp.y = 0; const dist = toOpp.length() || 1; toOpp.divideScalar(dist);
    if (v.dot(toOpp) < 0) v.addScaledVector(toOpp, -v.dot(toOpp) * .22);   // backing up is slower than coming forward
    this.vel.lerp(v, 1 - Math.exp(-11 * dt)); this.pos.addScaledVector(this.vel, dt);
    if (this.lunge > 0) { if (dist > .78) this.pos.addScaledVector(toOpp, this.lunge * dt); this.lunge -= dt * 7; }   // a short step in behind the punch
    const lim = 2.72; this.pos.x = clamp(this.pos.x, -lim, lim); this.pos.z = clamp(this.pos.z, -lim, lim);
    if (!this.down && this.state != 'win') { let da = Math.atan2(toOpp.x, toOpp.z) - this.facing; da = Math.atan2(Math.sin(da), Math.cos(da)); this.facing += clamp(da, -7 * dt, 7 * dt); }

    // springs for getting hit
    const s = this.spring; for (const k of ['hx', 'hy', 'tx', 'tz']) { const a = -210 * s[k] - 17 * s['v' + k]; s['v' + k] += a * dt; s[k] += s['v' + k] * dt; }
    const o = lerpPose(this.out, this.p, this.p, 0), b = Math.sin(this.bob), live = !this.down && this.state != 'win', wob = this.stunT > 0 && live ? 1 : 0;
    if (live) { o.pel[1] += b * .008 - Math.abs(this.vel.length()) * .012 + wob * (Math.sin(this.bob * 1.7) * .025 - .03); o.pel[0] += wob * Math.sin(this.bob * .9) * .05;
      o.hL[1] += Math.sin(this.bob + 1) * .006; o.hR[1] += Math.sin(this.bob + 2) * .006; o.ch[0] += Math.sin(this.bob * .5) * .012 * (1.6 - this.sta / 100); }
    o.hd[0] += s.hx; o.nk[0] += s.hx * .5; o.hd[1] += s.hy; o.nk[1] += s.hy * .4; o.sp[0] += s.tx; o.pr[0] += s.tx * .4; o.ch[2] += s.tz; o.hd[2] += s.tz * .6; o.pel[2] -= s.tx * .12 - Math.abs(s.tz) * 0;

    // planted feet that step when the stance has drifted
    const c = Math.cos(this.facing), sn = Math.sin(this.facing), st = this.P.stance, sp = this.vel.length();
    if (this.down || this.state == 'win') this.planted = false;
    else { for (const S of ['L', 'R']) { const f = this.foot[S], ix = this.pos.x + st['f' + S][0] * c + st['f' + S][2] * sn + this.vel.x * .11, iz = this.pos.z - st['f' + S][0] * sn + st['f' + S][2] * c + this.vel.z * .11;
        if (!this.planted) { f.x = ix; f.z = iz; f.t = -1; } f.ix = ix; f.iz = iz; f.err = Math.hypot(ix - f.x, iz - f.z); }
      this.planted = true;
      for (const S of ['L', 'R']) { const f = this.foot[S], g = this.foot[S == 'L' ? 'R' : 'L'];
        if (f.t >= 0) { f.t += dt / (sp > .9 ? .13 : .17); const u = Math.min(1, f.t); f.x = f.sx + (f.ix - f.sx) * ease(u); f.z = f.sz + (f.iz - f.sz) * ease(u); f.lift = Math.sin(Math.PI * u) * .55; if (u >= 1) { f.t = -1; f.lift = 0; } }
        else if ((f.err > (sp > .2 ? .15 : .07) && g.t < 0 && f.err >= g.err) || f.err > .42) { f.t = 0; f.sx = f.x; f.sz = f.z; }
        const rx = f.x - this.pos.x, rz = f.z - this.pos.z; o['f' + S][0] = rx * c - rz * sn; o['f' + S][2] = rx * sn + rz * c; o['f' + S][1] = f.lift * .07; o['l' + S] = Math.max(o['l' + S], f.lift * .5); } }

    const r = this.body.root; r.position.set(this.pos.x, this.lift, this.pos.z); r.rotation.set(this.tilt, this.facing, 0, 'YXZ');
    this.body.pose(o, A);
    if (this.dirty && (this.dirtyT -= dt) < 0) { this.body.showDamage(); this.dirty = false; this.dirtyT = .35; }
  }
}
