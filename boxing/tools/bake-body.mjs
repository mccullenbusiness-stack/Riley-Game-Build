// Builds assets/body.bin: the fighter's body, trunks, boots and gloves, skinned to the game's 17 bones.
// The body comes from the mannequin in Quaternius's Universal Animation Library (CC0, https://quaternius.com).
// Run: node tools/bake-body.mjs path/to/AnimationLibrary_Godot_Standard.glb
import { readFileSync, writeFileSync } from 'node:fs';
import { REST, BONES } from '../js/skeleton.js';

const src = process.argv[2]; if (!src) throw Error('Pass the path to AnimationLibrary_Godot_Standard.glb');
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
const SEG = n => { n = n.replace('DEF-', ''); const s = n.endsWith('.L') ? 'L' : n.endsWith('.R') ? 'R' : '';
  if (/^(f_|thumb|hand)/.test(n)) return 'hand' + s; if (n.startsWith('forearm')) return 'fore' + s; if (n.startsWith('upper_arm')) return 'arm' + s; if (n.startsWith('shoulder')) return 'chest';
  if (n.startsWith('thigh')) return 'thigh' + s; if (n.startsWith('shin')) return 'shin' + s; if (/^(foot|toe)/.test(n)) return 'foot' + s;
  return { hips: 'pelvis', root: 'pelvis', 'spine.001': 'spine', 'spine.002': 'chest', 'spine.003': 'chest', neck: 'neck', head: 'head' }[n]; };

// ---- read the mannequin ----
const glb = readFileSync(src), jl = glb.readUInt32LE(12), gltf = JSON.parse(glb.subarray(20, 20 + jl)), bin = glb.subarray(20 + jl + 8);
const read = i => { const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: [4, 'readFloatLE'], 5123: [2, 'readUInt16LE'], 5121: [1, 'readUInt8'], 5125: [4, 'readUInt32LE'] }[a.componentType];
  const o = (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || n * T[0], out = []; for (let k = 0; k < a.count; k++) { const r = []; for (let c = 0; c < n; c++) r.push(bin[T[1]](o + k * st + c * T[0])); out.push(n == 1 ? r[0] : r); } return out; };
const names = gltf.skins[0].joints.map(i => gltf.nodes[i].name), body = { pos: [], nor: [], W: [], flag: [], idx: [] };
gltf.meshes[0].primitives.forEach((p, pi) => { const base = body.pos.length, P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), J = read(p.attributes.JOINTS_0), Wt = read(p.attributes.WEIGHTS_0);
  P.forEach((v, i) => { const w = {}; let fing = 0; J[i].forEach((j, c) => { if (Wt[i][c] > 0) { const s = SEG(names[j]); w[s] = (w[s] || 0) + Wt[i][c]; if (/f_|thumb/.test(names[j])) fing += Wt[i][c]; } });
    // fingers fold away inside the glove
    if (fing > .3) { const sx = Math.sign(v[0]), h = REST.haL; v = [sx * (h[0] + (Math.abs(v[0]) - h[0]) * .45), h[1] + (v[1] - h[1]) * .7, h[2] + (v[2] - h[2]) * .7]; }
    body.pos.push(v); body.nor.push(N[i]); body.W.push(w); body.flag.push(pi == 0 ? 1 : .8); });
  for (const i of read(p.indices)) body.idx.push(base + i); });

// A layer of cloth or leather: the body's own faces between two heights, pushed out a little.
function shell(lo, hi, out, flare = 0) { const map = new Map(), m = { pos: [], nor: [], W: [], flag: [], idx: [] }, ok = i => body.pos[i][1] > lo && body.pos[i][1] < hi && Math.abs(body.pos[i][0]) < .3;
  for (let t = 0; t < body.idx.length; t += 3) { const tri = body.idx.slice(t, t + 3); if (!tri.some(ok) || tri.some(i => Math.abs(body.pos[i][0]) >= .3)) continue;
    for (const i of tri) { if (!map.has(i)) { const p = body.pos[i], n = body.nor[i], y = Math.min(hi, Math.max(lo, p[1])), k = out + flare * Math.max(0, 1 - (y - lo) / .22); map.set(i, m.pos.length);
        m.pos.push([p[0] + n[0] * k, y, p[2] + n[2] * k]); m.nor.push(n); m.W.push(body.W[i]); m.flag.push(1); } m.idx.push(map.get(i)); } }   // vertices past the edge snap to it, for a straight hem
  return m; }

// ---- gloves, sculpted from signed distance fields around the wrist ----
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const ell = (c, r) => p => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };
const cone = (a, b, ra, rb) => { const ba = sub(b, a), l2 = dot(ba, ba); return p => { const pa = sub(p, a), h = Math.min(1, Math.max(0, dot(pa, ba) / l2)); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - mix(ra, rb, h); }; };
const ellDir = (c, dir, up, r) => { const y = norm(dir), x = norm(cross(up, y)), z = cross(x, y), e = ell([0, 0, 0], r); return p => { const q = sub(p, c); return e([dot(q, x), dot(q, y), dot(q, z)]); }; };
const chain = list => p => { let d = 1e3; for (const [f, k] of list) { const v = f(p); d = d > 100 ? v : smin(d, v, k); } return d; };
// hand frame in the bind pose: along the arm, thumb side (forward), back of the hand (up)
const wr = REST.haL, fd = [1, 0, 0], th = [0, 0, 1], up = [0, 1, 0], H = (f, t, u) => add(add(add(wr, fd, f), th, t), up, u);
const glove = chain([
  [ellDir(H(.118, .004, -.006), fd, th, [.062, .084, .058]), .03], [ellDir(H(.134, -.018, -.012), fd, th, [.05, .06, .054]), .03], [ellDir(H(.066, 0, 0), fd, th, [.05, .058, .05]), .03],
  [cone(H(.05, .05, -.022), H(.126, .058, -.03), .024, .022), .010],                                       // thumb
  [cone(H(-.06, 0, 0), H(.03, 0, 0), .046, .046), .012], [cone(H(-.066, 0, 0), H(-.06, 0, 0), .049, .049), .006], [cone(H(.012, 0, 0), H(.018, 0, 0), .049, .049), .006],
]);
function sculpt(f, lo, hi, h) { // surface nets
  const ax = (a, b) => { const o = []; for (let x = a; x < b; x += h) o.push(x); return o; }, X = ax(lo[0], hi[0]), Y = ax(lo[1], hi[1]), Z = ax(lo[2], hi[2]), nx = X.length, ny = Y.length, nz = Z.length, G = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[I(i, j, k)] = f([Math.abs(X[i]), Y[j], Z[k]]);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], F = p => f([Math.abs(p[0]), p[1], p[2]]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let n = 0, s = [0, 0, 0], inside = 0; const c = [];
    for (let q = 0; q < 8; q++) { const v = G[I(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; c.push(v); if (v < 0) inside++; } if (!inside || inside == 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b) && (c[a] < 0) != (c[a | b] < 0)) { const t = c[a] / (c[a] - c[a | b]); n++; s[0] += (a & 1) + (b == 1 ? t : 0); s[1] += (a >> 1 & 1) + (b == 2 ? t : 0); s[2] += (a >> 2) + (b == 4 ? t : 0); }
    vid[I(i, j, k)] = pos.length; pos.push([X[i] + s[0] / n * h, Y[j] + s[1] / n * h, Z[k] + s[2] / n * h]); }
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const g = G[I(i, j, k)] < 0;
    if (g != G[I(i + 1, j, k)] < 0) quad(vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j - 1, k)], vid[I(i, j, k)], !g);
    if (g != G[I(i, j + 1, k)] < 0) quad(vid[I(i - 1, j, k - 1)], vid[I(i - 1, j, k)], vid[I(i, j, k - 1)], vid[I(i, j, k)], !g);
    if (g != G[I(i, j, k + 1)] < 0) quad(vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i - 1, j, k)], vid[I(i, j, k)], !g); }
  const e = .001, nor = [], flag = [];
  for (let r = 0; r < pos.length; r++) { let p = pos[r], g; for (let it = 0; it < 3; it++) { g = [0, 1, 2].map(a => { const q = [...p], w = [...p]; q[a] += e; w[a] -= e; return F(q) - F(w); }); const gl = len(g) / (2 * e); g = norm(g); if (gl > .3) p = add(p, g, -Math.max(-.004, Math.min(.004, F(p) / gl))); }
    pos[r] = p; nor.push(g); let o = 0, w = 1; for (const s of [.008, .02, .045]) { o += w * Math.max(0, s - F(add(p, g, s))) / s; w *= .7; } flag.push(Math.max(0, 1 - o * .62)); }
  return { pos, nor, flag, idx, W: pos.map(p => ({ ['hand' + (p[0] > 0 ? 'L' : 'R')]: 1 })) };
}

const parts = { body, trunks: shell(.615, 1.075, .013, .022), boot: shell(-1, .30, .007), glove: sculpt(glove, [-1.02, 1.3, -.22], [1.02, 1.58, .1], .0085) };
const head = { parts: {} }, chunks = []; let off = 0;
const put = arr => { const b = Buffer.from(arr.buffer), pad = (4 - b.length % 4) % 4, o = off; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return o; };
for (const [name, m] of Object.entries(parts)) { const n = m.pos.length, P = new Int16Array(n * 4), N = new Int8Array(n * 4), J = new Uint8Array(n * 4), Q = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { P[i * 4 + a] = Math.round(m.pos[i][a] * 16000); N[i * 4 + a] = Math.round(m.nor[i][a] * 127); } P[i * 4 + 3] = Math.round(m.flag[i] * 32767);
    const w = Object.entries(m.W[i]).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((s, v) => s + v[1], 0); let left = 255;
    w.forEach(([b, v], a) => { if (!(b in B)) throw Error('no bone ' + b); J[i * 4 + a] = B[b]; Q[i * 4 + a] = Math.min(left, Math.round(v / t * 255)); left -= Q[i * 4 + a]; }); Q[i * 4] += left; }
  head.parts[name] = { n, i: m.idx.length, P: put(P), N: put(N), J: put(J), W: put(Q), I: put(new Uint16Array(m.idx)) }; console.log(name, n, 'verts', m.idx.length / 3, 'tris'); }
let js = JSON.stringify(head); js += ' '.repeat((4 - js.length % 4) % 4); const hb = Buffer.alloc(4); hb.writeUInt32LE(js.length);
writeFileSync(new URL('../assets/body.bin', import.meta.url), Buffer.concat([hb, Buffer.from(js), ...chunks])); console.log('bytes', off);
