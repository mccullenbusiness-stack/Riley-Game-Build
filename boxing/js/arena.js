// The hall: ring, ropes, lights, crowd, camera and the small effects (sweat, flashbulbs).
import * as THREE from 'three';

const DISPLAY = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const rnd = (a, b) => a + Math.random() * (b - a);

export class Arena {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ratio = Math.min(2, devicePixelRatio || 1); this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#090b11'); this.scene.fog = new THREE.FogExp2('#090b11', .03);
    this.camera = new THREE.PerspectiveCamera(30, 1, .3, 90); this.angle = 0; this.mid = new THREE.Vector3(); this.shake = 0; this.zoom = 1; this.frames = 0; this.slow = 0;
    this.lights(); this.ring(); this.crowd(); this.effects(); this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight, [sx, sy] = this.shift || [0, 0]; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w < h ? 40 : 30;
    if (sx || sy) this.camera.setViewOffset(w, h, -sx * w, -sy * h, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  // Slides the picture so the action sits clear of a menu panel: fractions of the screen, +x right, +y down.
  setShift(x, y) { this.shift = [x, y]; this.resize(); }
  lights() {
    const s = this.scene; s.add(new THREE.HemisphereLight('#93a9c9', '#2c1d14', .42));
    const key = this.key = new THREE.SpotLight('#fff1dc', 230, 22, .62, .55, 1.6); key.position.set(.6, 8.2, 1.2); key.target.position.set(0, 0, 0); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 3; key.shadow.camera.far = 12; key.shadow.bias = -.0004; key.shadow.normalBias = .02; s.add(key, key.target);
    for (const [c, i, x, y, z] of [['#8fc1ff', 1.5, -6, 5, -7], ['#ffcf9a', 1.2, 7, 4.5, 6], ['#ffffff', .5, 0, 3, 9]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); s.add(l); }
    // a tiny room to reflect in skin and leather
    const env = new THREE.Scene(), box = (c, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); env.add(m); };
    env.background = new THREE.Color('#0b0e16'); box(new THREE.Color(14, 13, 11), 5, .1, 5, 0, 8, 0); box(new THREE.Color(1.5, 2.2, 3.4), .2, 4, 8, -10, 3, 0); box(new THREE.Color(3, 2.2, 1.4), .2, 4, 8, 10, 3, 0); box(new THREE.Color(.5, .5, .6), 12, 3, .2, 0, 2, 10); box(new THREE.Color(.12, .22, .34), 12, .1, 12, 0, -.2, 0);
    const pm = new THREE.PMREMGenerator(this.renderer); s.environment = pm.fromScene(env, .03).texture; s.environmentIntensity = .55; pm.dispose();
  }
  ring() {
    const s = this.scene, H = 3.05, top = canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#1d5d8f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,20,40'},${rnd(.01, .05)})`; const r = rnd(4, 60); g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), r, r * rnd(.3, 1), rnd(0, 3), 0, 7); g.fill(); }
      g.strokeStyle = '#f2ead6'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h / 2, 250, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, 268, 0, 7); g.stroke();
      g.fillStyle = '#f2ead6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 210px ${DISPLAY}`; g.fillText('TEN', w / 2, h / 2 - 78); g.fillStyle = '#e9b320'; g.fillText('COUNT', w / 2, h / 2 + 92);
      g.font = `800 54px ${DISPLAY}`; g.fillStyle = 'rgba(242,234,214,.8)'; for (const [x, y, a] of [[w / 2, 96, 0], [w / 2, h - 96, Math.PI], [96, h / 2, -Math.PI / 2], [w - 96, h / 2, Math.PI / 2]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillText('CHAMPIONSHIP BOXING', 0, 0); g.restore(); }
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(150, 150, w - 300, h - 300);
    }), skirt = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#c8281e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2ead6'; g.font = `900 92px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TEN COUNT  ★  FIGHT NIGHT  ★  TEN COUNT', w / 2, h / 2 + 4); });
    const side = new THREE.MeshStandardMaterial({ map: skirt, roughness: .8 }), mats = [side, side, new THREE.MeshStandardMaterial({ map: top, roughness: .92 }), side, side, side];
    const plat = new THREE.Mesh(new THREE.BoxGeometry(7.3, 1, 7.3), mats); plat.position.y = -.5; plat.receiveShadow = true; s.add(plat);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#15171d', roughness: .55, metalness: .1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1; s.add(floor);
    const padCol = ['#c8281e', '#f2ead6', '#1d5d8f', '#f2ead6']; this.sides = []; this.posts = [];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, z], i) => {
      const m = new THREE.MeshStandardMaterial({ color: '#b9bcc4', metalness: .8, roughness: .35, transparent: true }), pm = new THREE.MeshStandardMaterial({ color: padCol[i], roughness: .5, transparent: true });
      const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.5, 12), m); post.position.y = .75; post.castShadow = true;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.12, .12), pm); pad.position.set(-x * .13, .86, -z * .13); pad.rotation.y = Math.atan2(x, z); pad.castShadow = true;
      g.add(post, pad); g.position.set(x * 3.2, 0, z * 3.2); g.mats = [m, pm]; s.add(g); this.posts.push(g);
    });
    const ropeCol = ['#f2ead6', '#c8281e', '#f2ead6', '#1d5d8f'];
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([nx, nz]) => {
      const g = new THREE.Group(); g.n = new THREE.Vector3(nx, 0, nz); g.mats = [];
      [.42, .72, 1.02, 1.32].forEach((y, i) => { const m = new THREE.MeshStandardMaterial({ color: ropeCol[i], roughness: .6, transparent: true }); g.mats.push(m);
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, 6.4, 8), m); rope.rotation.z = Math.PI / 2; rope.position.y = y; rope.castShadow = true; g.add(rope); });
      const tie = new THREE.MeshStandardMaterial({ color: '#f2ead6', roughness: .7, transparent: true }); g.mats.push(tie);
      for (const x of [-1.2, 1.2]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.03, .95, .012), tie); t.position.set(x, .87, 0); g.add(t); }
      g.position.set(nx * 3.2, 0, nz * 3.2); g.rotation.y = nx ? Math.PI / 2 : 0; s.add(g); this.sides.push(g);
    });
    // light rig above the ring
    const rig = new THREE.Group(), tm = new THREE.MeshStandardMaterial({ color: '#23262d', metalness: .7, roughness: .5 });
    for (const [w, d, x, z] of [[8, .22, 0, -4], [8, .22, 0, 4], [.22, 8, -4, 0], [.22, 8, 4, 0], [8, .16, 0, 0], [.16, 8, 0, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .22, d), tm); b.position.set(x, 0, z); rig.add(b); }
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.4, 4.4) }), beam = new THREE.MeshBasicMaterial({ color: '#ffe9c4', transparent: true, opacity: .016, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * (i % 2 ? 3.9 : 2.4), z = Math.sin(a) * (i % 2 ? 3.9 : 2.4);
      const l = new THREE.Mesh(new THREE.CircleGeometry(.24, 14), lamp); l.rotation.x = Math.PI / 2; l.position.set(x, -.13, z); rig.add(l);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(.25, 2.6, 8.3, 18, 1, true), beam); c.position.set(x * .7, -4.25, z * .7); c.rotation.set(-z * .045, 0, x * .045); rig.add(c); }
    rig.position.y = 8.4; s.add(rig);
  }
  crowd() {
    const s = this.scene, N = 2200, body = new THREE.BoxGeometry(.46, .62, .3).translate(0, .31, 0), head = new THREE.SphereGeometry(.115, 7, 5).translate(0, .76, 0);
    const pos = [...body.attributes.position.array, ...head.attributes.position.array], nor = [...body.attributes.normal.array, ...head.attributes.normal.array], idx = [...body.index.array, ...[...head.index.array].map(i => i + body.attributes.position.count)];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), N), o = new THREE.Object3D(), c = new THREE.Color(), cols = ['#2a2d36', '#3a2f2c', '#1f2b3a', '#4a3a34', '#30343c', '#5a4b42', '#1c1f26', '#6b2a26', '#274a6b'];
    this.seats = [];
    for (let i = 0; i < N; i++) { const row = Math.floor(Math.sqrt(Math.random()) * 20), r = 5.6 + row * .92 + rnd(-.1, .1), a = Math.random() * Math.PI * 2, y = -1 + Math.max(0, row - 3) * .42;
      o.position.set(Math.cos(a) * r, y + rnd(0, .08), Math.sin(a) * r); o.rotation.y = -a - Math.PI / 2 + rnd(-.3, .3); o.scale.setScalar(rnd(.92, 1.1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(cols[i % cols.length]).multiplyScalar(rnd(.5, 1.2) * (.42 - row * .017))); if (i % 9 == 0) this.seats.push(o.position.clone().setY(y + .8)); }
    s.add(m);
    // far lights up in the stands
    const n = 260, p = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 7, r = rnd(24, 38); p.set([Math.cos(a) * r, rnd(5, 17), Math.sin(a) * r], i * 3); c.set(['#ffd9a8', '#9cc4ff', '#ffffff', '#ff8a6a'][i % 4]).multiplyScalar(rnd(.2, .9)); col.set([c.r, c.g, c.b], i * 3); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    s.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: .5, vertexColors: true, map: this.dot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
  }
  dot() { return this._dot ||= canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); }
  effects() {
    const n = this.nDrops = 90, g = new THREE.BufferGeometry(); this.dp = new Float32Array(n * 3).fill(-50); this.dv = new Float32Array(n * 3); this.dl = new Float32Array(n); this.di = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.dp, 3)); this.drops = new THREE.Points(g, new THREE.PointsMaterial({ size: .035, color: '#eaf4ff', map: this.dot(), transparent: true, opacity: .85, depthWrite: false })); this.drops.frustumCulled = false; this.scene.add(this.drops);
    this.flashes = Array.from({ length: 7 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot(), color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.setScalar(1.6); sp.life = 0; this.scene.add(sp); return sp; });
    this.cue = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot(), color: '#ffd45a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false })); this.cue.life = 0; this.scene.add(this.cue);
    this.excite = 0;
  }
  // A glint on a glove: the tell that a big punch is loading, or the spark of a parry.
  tell(at, color = '#ffd45a', size = .55) { this.cue.position.copy(at); this.cue.material.color.set(color); this.cue.life = .22; this.cue.size = size; }
  spray(at, dir, amount, red) { this.drops.material.color.set(red ? '#ffb4a8' : '#eaf4ff');
    for (let k = 0; k < amount; k++) { const i = this.di = (this.di + 1) % this.nDrops; this.dp.set([at.x, at.y, at.z], i * 3); this.dv.set([dir.x * rnd(1, 3.2) + rnd(-1, 1), rnd(.3, 2.6), dir.z * rnd(1, 3.2) + rnd(-1, 1)], i * 3); this.dl[i] = rnd(.3, .6); } }
  // Frames the two fighters from the side; `player` stays on the left of the screen.
  frame(a, b, dt, mode) {
    const cam = this.camera, dx = b.x - a.x, dz = b.z - a.z, sep = Math.hypot(dx, dz), want = Math.atan2(dz, dx);
    let da = want - this.angle; da = Math.atan2(Math.sin(da), Math.cos(da)); this.angle += da * Math.min(1, dt * (mode == 'snap' ? 99 : 1.6));
    const rx = Math.cos(this.angle), rz = Math.sin(this.angle), fx = rz, fz = -rx, portrait = cam.aspect < 1;
    this.mid.lerp(new THREE.Vector3((a.x + b.x) / 2, 0, (a.z + b.z) / 2), Math.min(1, dt * (mode == 'snap' ? 99 : 5)));
    const vt = Math.tan(cam.fov * Math.PI / 360), ht = vt * cam.aspect, dist = Math.max((sep + (portrait ? 1.5 : 2.3)) / 2 / ht, (portrait ? 3.3 : 2.75) / 2 / vt) * this.zoom;
    this.dist = this.dist ? this.dist + (dist - this.dist) * Math.min(1, dt * 3) : dist;
    const lookY = portrait ? .62 : 1.02, sh = this.shake; this.shake *= Math.exp(-dt * 9);
    cam.position.set(this.mid.x - fx * this.dist + rnd(-sh, sh), lookY + this.dist * .17 + rnd(-sh, sh), this.mid.z - fz * this.dist);
    cam.lookAt(this.mid.x, lookY, this.mid.z); this.right = [rx, rz]; this.fwd = [fx, fz];
    this.fade(fx, fz);
  }
  orbit(t, target, dist = 6.2, y = 1.9) { const cam = this.camera, k = cam.aspect < 1 ? 1.35 : 1; cam.position.set(target.x + Math.sin(t) * dist * k, y, target.z + Math.cos(t) * dist * k); cam.lookAt(target.x, target.y, target.z); this.fade(-Math.sin(t), -Math.cos(t)); }
  fade(fx, fz) { // ropes and posts between the camera and the action go see-through
    for (const g of this.sides) { const o = g.n.x * fx + g.n.z * fz < -.25 ? .13 : 1; for (const m of g.mats) m.opacity += (o - m.opacity) * .2; }
    for (const g of this.posts) { const o = (g.position.x * fx + g.position.z * fz) < -1.2 ? .16 : 1; for (const m of g.mats) m.opacity += (o - m.opacity) * .2; }
  }
  update(dt) {
    for (let i = 0; i < this.nDrops; i++) if (this.dl[i] > 0) { this.dl[i] -= dt; this.dv[i * 3 + 1] -= 7 * dt; for (let a = 0; a < 3; a++) this.dp[i * 3 + a] += this.dv[i * 3 + a] * dt; if (this.dl[i] <= 0 || this.dp[i * 3 + 1] < 0) { this.dp[i * 3 + 1] = -50; this.dl[i] = 0; } }
    this.drops.geometry.attributes.position.needsUpdate = true;
    this.excite = Math.max(0, this.excite - dt * .5);
    const q = this.cue; q.life -= dt; q.material.opacity = Math.max(0, q.life / .22); q.scale.setScalar((q.size || .5) * (1.6 - Math.max(0, q.life) / .22));
    for (const f of this.flashes) { f.life -= dt; if (f.life <= 0 && Math.random() < dt * (.5 + this.excite * 6)) { f.position.copy(this.seats[Math.floor(Math.random() * this.seats.length)]); f.life = .09; } f.material.opacity = f.life > 0 ? 1 : 0; }
  }
  render() { this.renderer.render(this.scene, this.camera); }
  // Drops the resolution a notch if the device can't keep up.
  pace(dt) { this.slow = dt > .034 ? this.slow + 1 : Math.max(0, this.slow - 1); if (this.slow > 50 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - .5); this.slow = 0; this.resize(); if (this.ratio == 1) { this.key.shadow.mapSize.set(512, 512); this.key.shadow.map?.dispose(); this.key.shadow.map = null; } } }
}
