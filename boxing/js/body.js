// Loads the baked boxer meshes and poses them: a small skeleton solved with two-bone IK.
import * as THREE from 'three';
import { REST, BONES, PIVOT, BEND } from './skeleton.js';

const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
const v3 = a => new THREE.Vector3(...a);
let parts;

export async function loadBody(onProgress) {
  const res = await fetch(new URL('../assets/body.bin', import.meta.url));
  if (!res.ok) throw new Error('Could not load the fighter model (' + res.status + ')');
  const total = +res.headers.get('Content-Length') || 2.1e6, reader = res.body.getReader(), chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress?.(Math.min(1, got / total)); }
  const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  const dv = new DataView(buf.buffer), hl = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))), base = 4 + hl;
  parts = {};
  for (const [name, p] of Object.entries(head.parts)) {
    const P = new Int16Array(buf.buffer, base + p.P, p.n * 4), N = new Int8Array(buf.buffer, base + p.N, p.n * 4);
    const pos = new Float32Array(p.n * 3), nor = new Float32Array(p.n * 3), ao = new Float32Array(p.n);
    for (let i = 0; i < p.n; i++) { for (let a = 0; a < 3; a++) { pos[i * 3 + a] = P[i * 4 + a] / 16000; nor[i * 3 + a] = N[i * 4 + a] / 127; } ao[i] = P[i * 4 + 3] / 32767; }
    parts[name] = { pos, nor, ao, n: p.n,
      J: new Uint8Array(buf.buffer, base + p.J, p.n * 4), W: new Uint8Array(buf.buffer, base + p.W, p.n * 4), I: new Uint16Array(buf.buffer, base + p.I, p.i) };
  }
}

const hex = h => new THREE.Color(h);
const inEll = (x, y, z, c, r) => ((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2;

// Vertex painters: each returns a colour for a vertex at bind position (x,y,z). `f` is 1 on the main shell, lower on the joint inserts.
const X = REST.haL[0];
function paintBody(look) {
  const skin = hex(look.skin), joint = skin.clone().multiplyScalar(.6), hair = hex(look.hair), c = new THREE.Color();
  return (x, y, z, f, dmg) => { c.copy(f > .9 ? skin : joint);
    if (y > 1.6) { const line = 1.735 + (z > .02 ? (z - .02) * .9 : z * .25); if (look.buzz) c.lerp(hair, .8 * THREE.MathUtils.smoothstep(y, line - .01, line + .02));
      if (dmg && z > 0) { const side = x > 0 ? 0 : 1, eye = Math.max(0, 1 - inEll(Math.abs(x), y, z, [.04, 1.7, .1], [.05, .045, .07]));
        c.lerp(hex('#5d2136'), eye * dmg.swell[side] * .85); c.lerp(hex('#b3262b'), Math.max(0, 1 - inEll(Math.abs(x), y, z, [.055, 1.66, .08], [.05, .04, .06])) * dmg.bruise[side] * .7);
        if (dmg.cut[side]) c.lerp(hex('#8f0f16'), eye * Math.min(1, dmg.cut[side] * 1.4) * (y < 1.72 ? 1 : .4)); if (dmg.nose) c.lerp(hex('#8f0f16'), dmg.nose * Math.max(0, 1 - inEll(x, y, z, [0, 1.655, .11], [.025, .03, .04]))); } }
    else if (dmg && y > .95) c.lerp(hex('#b3262b'), dmg.body * .4 * Math.max(0, 1 - inEll(Math.abs(x), y, z, [.07, 1.15, .07], [.13, .14, .1])));
    return c; };
}
function paintTrunks(look) { const a = hex(look.trunks), b = hex(look.trim), c = new THREE.Color();
  return (x, y, z) => c.copy(y > 1.012 || y < .66 ? b : Math.abs(z) < .03 && Math.abs(x) > .1 ? b : a); }
function paintGlove(look) { const a = hex(look.gloves), cuff = hex(look.trim), c = new THREE.Color();
  return (x, y, z, f) => c.copy(Math.abs(x) - X < .016 ? cuff : a).multiplyScalar(.5 + .5 * f); }
function paintBoot(look) { const a = hex(look.boots), c = new THREE.Color(); return (x, y) => c.copy(y < .03 ? hex('#15130f') : y > .25 ? hex(look.trim) : a); }

function makeMesh(name, painter, skeleton, mat) {
  const p = parts[name], g = new THREE.BufferGeometry(), col = new Float32Array(p.n * 3);
  g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(p.J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(p.W, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(p.I, 1));
  const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = name == 'body';
  m.bind(skeleton, new THREE.Matrix4());
  m.repaint = (dmg, only) => { for (let k = 0, L = only ? only.length : p.n; k < L; k++) { const i = only ? only[k] : k, c = painter(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], p.ao[i], dmg); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.attributes.color.needsUpdate = true; };
  m.repaint(); return m;
}

// ---- pose solving ---------------------------------------------------------
const R = Object.fromEntries(Object.entries(REST).map(([k, a]) => [k, v3(a)]));
const PIV = Object.fromEntries(Object.entries(PIVOT).map(([k, a]) => [k, v3(a)]));
const T = new THREE.Matrix4(), T2 = new THREE.Matrix4(), Rm = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3();
const about = (out, parent, piv, rx, ry, rz) => { // out = parent * T(piv) R T(-piv)
  Rm.makeRotationFromEuler(eu.set(rx, ry, rz, 'YXZ')); T.makeTranslation(piv.x, piv.y, piv.z).multiply(Rm).multiply(T2.makeTranslation(-piv.x, -piv.y, -piv.z));
  return parent ? out.multiplyMatrices(parent, T) : out.copy(T);
};
const frame = (out, o, y, n) => { // basis with y along the bone, x along the bend-plane normal
  b.copy(y).normalize(); a.copy(n).addScaledVector(b, -n.dot(b)).normalize(); c.crossVectors(a, b);
  return out.makeBasis(a, b, c).setPosition(o);
};
function restLimb(s, m, e_, bend) { const n = v3(bend);
  return { n, l1: s.distanceTo(m), l2: m.distanceTo(e_), up: frame(new THREE.Matrix4(), s, d.subVectors(m, s), n).clone().invert(), lo: frame(new THREE.Matrix4(), m, d.subVectors(e_, m), n).clone().invert() }; }
const LIMB = { armL: restLimb(R.shL, R.elL, R.haL, BEND.armL), armR: restLimb(R.shR, R.elR, R.haR, BEND.armR), legL: restLimb(R.hipL, R.knL, R.anL, BEND.legL), legR: restLimb(R.hipR, R.knR, R.anR, BEND.legR) };
const F1 = new THREE.Matrix4(), mid = new THREE.Vector3(), nrm = new THREE.Vector3(), dir = new THREE.Vector3(), perp = new THREE.Vector3();
// Solves start→end with the middle joint pushed towards `pole`; writes both bone matrices. `sign` flips the bend normal for mirrored limbs.
function solve(L, start, end, pole, upM, loM, outMid) {
  dir.subVectors(end, start); let D = dir.length(); const max = (L.l1 + L.l2) * .999; if (D > max) { end.copy(start).addScaledVector(dir, max / D); D = max; } dir.divideScalar(D || 1);
  const x = (L.l1 * L.l1 - L.l2 * L.l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x));
  perp.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (perp.lengthSq() < 1e-6) perp.set(0, -1, 0).addScaledVector(dir, dir.y); perp.normalize();
  mid.copy(start).addScaledVector(dir, x).addScaledVector(perp, h);
  nrm.crossVectors(d.subVectors(mid, start), e.subVectors(end, mid)); if (nrm.lengthSq() < 1e-8) nrm.crossVectors(perp, dir).negate(); nrm.normalize();
  upM.multiplyMatrices(frame(F1, start, d.subVectors(mid, start), nrm), L.up); loM.multiplyMatrices(frame(F1, mid, d.subVectors(end, mid), nrm), L.lo);
  outMid?.copy(mid);
}

export const blankPose = () => ({
  pel: [0, 0, 0], pr: [0, 0, 0], sp: [0, 0, 0], ch: [0, 0, 0], nk: [0, 0, 0], hd: [0, 0, 0],   // offsets, then x/y/z rotations
  hL: [.10, 1.50, .22], hR: [-.10, 1.50, .22], eL: [.5, -1, -.1], eR: [-.5, -1, -.1], wL: 0, wR: 0, // hands are in chest space, e* are elbow poles
  fL: [.125, 0, 0], fR: [-.125, 0, 0], yL: 0, yR: 0, lL: 0, lR: 0,                                 // feet: position, yaw, heel lift
});
export function lerpPose(o, p, r, t) { for (const k in p) { const x = p[k], y = r[k]; if (typeof x == 'number') o[k] = x + (y - x) * t; else for (let i = 0; i < 3; i++) o[k][i] = x[i] + (y[i] - x[i]) * t; } return o; }
export function mirrorPose(o, p) { const sw = (A, B, f) => { const x = p[A], y = p[B]; o[A] = f(y); o[B] = f(x); }, fx = v => [-v[0], v[1], v[2]];
  for (const k of ['pel']) o[k] = fx(p[k]); for (const k of ['pr', 'sp', 'ch', 'nk', 'hd']) o[k] = [p[k][0], -p[k][1], -p[k][2]];
  sw('hL', 'hR', fx); sw('eL', 'eR', fx); sw('fL', 'fR', fx); sw('wL', 'wR', v => -v); sw('yL', 'yR', v => -v); sw('lL', 'lR', v => v); return o; }

export class Body {
  constructor(look) {
    this.root = new THREE.Group(); this.look = look;
    this.bones = BONES.map(() => { const bn = new THREE.Bone(); bn.matrixAutoUpdate = false; this.root.add(bn); return bn; });
    this.skeleton = new THREE.Skeleton(this.bones, BONES.map(() => new THREE.Matrix4()));
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0, envMapIntensity: .9 });
    const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .0, envMapIntensity: .7 });
    const leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: 0, envMapIntensity: 1.1 });
    this.skin = makeMesh('body', paintBody(look), this.skeleton, skin);
    this.meshes = [this.skin, makeMesh('trunks', paintTrunks(look), this.skeleton, cloth), makeMesh('glove', paintGlove(look), this.skeleton, leather), makeMesh('boot', paintBoot(look), this.skeleton, leather)];
    this.root.add(...this.meshes);
    const hp = parts.body.pos; this.headVerts = []; this.bodyVerts = [];
    for (let i = 0; i < parts.body.n; i++) { const y = hp[i * 3 + 1]; if (y > 1.6) this.headVerts.push(i); else if (y > .95 && y < 1.32 && Math.abs(hp[i * 3]) < .2) this.bodyVerts.push(i); }
    this.dmg = { swell: [0, 0], bruise: [0, 0], cut: [0, 0], nose: 0, body: 0 };
    this.w = { head: new THREE.Vector3(), chest: new THREE.Vector3(), gL: new THREE.Vector3(), gR: new THREE.Vector3(), pelvis: new THREE.Vector3() }; // world-space landmarks, refreshed by pose()
    this.s = Array.from({ length: 12 }, () => new THREE.Vector3());
    this.scale = look.height / 1.83; this.root.scale.set(this.scale * (look.bulk || 1), this.scale, this.scale * (look.bulk || 1));
  }
  showDamage() { this.skin.repaint(this.dmg, this.headVerts); this.skin.repaint(this.dmg, this.bodyVerts); }
  // p: pose (fighter-local). aim: optional {L,R: Vector3 world target, wL,wR: 0..1 blend} for punches.
  pose(p, aim) {
    const m = i => this.bones[B[i]].matrix, s = this.s;
    T.makeTranslation(p.pel[0], p.pel[1], p.pel[2]); about(m('pelvis'), T.clone(), R.pelvis, p.pr[0], p.pr[1], p.pr[2]);
    about(m('spine'), m('pelvis'), PIV.spine, p.sp[0], p.sp[1], p.sp[2]); about(m('chest'), m('spine'), PIV.chest, p.ch[0], p.ch[1], p.ch[2]);
    about(m('neck'), m('chest'), PIV.neck, p.nk[0], p.nk[1], p.nk[2]); about(m('head'), m('neck'), PIV.head, p.hd[0], p.hd[1], p.hd[2]);
    this.root.updateMatrixWorld(); const inv = T2.copy(this.root.matrixWorld).invert().clone();
    for (const S of ['L', 'R']) {
      const sh = s[0].copy(R['sh' + S]).applyMatrix4(m('chest')), h = s[1].fromArray(p['h' + S]).applyMatrix4(m('chest'));
      if (aim && aim['w' + S] > 0) h.lerp(s[2].copy(aim[S]).applyMatrix4(inv), aim['w' + S]);
      solve(LIMB['arm' + S], sh, h, s[3].fromArray(p['e' + S]).transformDirection(m('chest')), m('arm' + S), m('fore' + S));
      const hm = m('hand' + S).copy(m('fore' + S)), w = p['w' + S]; // wrist roll about the forearm
      if (w) { const ax = s[4].copy(R['ha' + S]).sub(R['el' + S]).normalize(); Rm.makeRotationAxis(ax, w); const o = R['ha' + S];
        hm.multiply(T.makeTranslation(o.x, o.y, o.z).multiply(Rm).multiply(T2.makeTranslation(-o.x, -o.y, -o.z))); }
      const hip = s[5].copy(R['hip' + S]).applyMatrix4(m('pelvis')), f = p['f' + S], yaw = p['y' + S], lift = p['l' + S];
      const an = s[6].set(f[0], f[1] + R.anL.y + lift * .09, f[2] - .036 + lift * .03);
      solve(LIMB['leg' + S], hip, an, s[7].set(Math.sin(yaw) + (S == 'L' ? .15 : -.15), .1, Math.cos(yaw)), m('thigh' + S), m('shin' + S));
      const ro = R['an' + S]; Rm.makeRotationFromEuler(eu.set(lift * .9, yaw, 0, 'YXZ'));
      m('foot' + S).makeTranslation(an.x, an.y, an.z).multiply(Rm).multiply(T.makeTranslation(-ro.x, -ro.y, -ro.z));
    }
    for (const bn of this.bones) bn.matrixWorld.multiplyMatrices(this.root.matrixWorld, bn.matrix);
    const W = this.w; W.head.copy(R.head).applyMatrix4(this.bones[B.head].matrixWorld); W.chest.set(0, 1.22, .06).applyMatrix4(this.bones[B.chest].matrixWorld);
    W.pelvis.copy(R.pelvis).applyMatrix4(this.bones[B.pelvis].matrixWorld);
    W.gL.set(R.haL.x + .11, R.haL.y, R.haL.z).applyMatrix4(this.bones[B.handL].matrixWorld); W.gR.set(-R.haL.x - .11, R.haL.y, R.haL.z).applyMatrix4(this.bones[B.handR].matrixWorld);
  }
}
