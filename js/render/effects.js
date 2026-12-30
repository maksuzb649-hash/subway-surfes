import * as THREE from 'three';
import { U } from './materials.js';
import { makeParticleTexture } from './textures.js';

const MAX = 420;
export const SOFT = 0, SPARK = 1, RING = 2, STAR = 3;
const { random, PI, sin, cos, min, max, exp } = Math;
const rnd = (a, b) => a + (b - a) * random();

const VERT = `
  attribute vec3 aPos; attribute vec4 aCol; attribute vec4 aMisc; uniform vec2 uBend; varying vec2 vUv; varying vec4 vCol; varying float vAdd;
  void main(){
    vec4 w = modelMatrix * vec4(aPos, 1.0); float d = min(0.0, w.z); w.xy += uBend * d * d;
    vec4 m = viewMatrix * w; float c = cos(aMisc.y), s = sin(aMisc.y);
    m.xy += mat2(c, s, -s, c) * position.xy * aMisc.x;
    gl_Position = projectionMatrix * m;
    vec2 cell = vec2(mod(aMisc.z, 2.0), 1.0 - floor(aMisc.z / 2.0)); vUv = (position.xy + 0.5 + cell) * 0.5; vCol = aCol; vAdd = aMisc.w;
  }`;
const FRAG = `
  uniform sampler2D uTex; varying vec2 vUv; varying vec4 vCol; varying float vAdd;
  void main(){ float a = texture2D(uTex, vUv).a * vCol.a; if (a < 0.004) discard; gl_FragColor = vec4(vCol.rgb * a, a * (1.0 - vAdd)); }`;

/** Zarralar, qalqon, jetpak alangasi, tezlik chiziqlari — hammasi yengil va oldindan ajratilgan xotirada */
export class Effects {
  constructor(scene) {
    this.scene = scene; this.amount = 1;
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    const dyn = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = dyn(3); this.aCol = dyn(4); this.aMisc = dyn(4);
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aMisc', this.aMisc);
    this.tex = makeParticleTexture();
    const m = new THREE.ShaderMaterial({ uniforms: { uTex: { value: this.tex }, uBend: U.bend }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 80; scene.add(this.mesh);
    this.geo = g; this.list = []; this.pool = [];
    for (let i = 0; i < MAX; i++) this.pool.push({});

    // Oyoq ostidagi yumshoq soya: sakraganda balandlikni his qilish oson bo'ladi
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: { uA: { value: 0.4 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 v; void main(){ v = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform float uA; void main(){ gl_FragColor = vec4(0.02, 0.02, 0.05, smoothstep(0.5, 0.05, length(v)) * uA); }' }));
    this.blob.renderOrder = 10; scene.add(this.blob);

    // Qalqon: girih naqshli shaffof shar
    this.shieldU = { uTime: U.time, uA: { value: 0 }, uWarn: { value: 0 } };
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.12, 28, 18), new THREE.ShaderMaterial({
      uniforms: this.shieldU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; vU = uv; gl_Position = projectionMatrix * m; }',
      fragmentShader: `varying vec3 vN, vV; varying vec2 vU; uniform float uTime, uA, uWarn;
        float line(vec2 p){ vec2 q = abs(fract(p) - 0.5); float a = abs(q.x - q.y), b = abs(q.x + q.y - 0.5), c = min(q.x, q.y); return smoothstep(0.045, 0.0, min(min(a, b), c + 0.012)); }
        void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); float g = line(vU * vec2(14.0, 8.0) + vec2(uTime * 0.12, 0.0)); float w = 0.5 + 0.5 * sin(uTime * 14.0) * uWarn;
        vec3 c = mix(vec3(0.15, 0.75, 1.0), vec3(1.0, 0.8, 0.35), g * 0.6); gl_FragColor = vec4(c * (f * 1.15 + g * (0.13 + f * 0.5)) * uA * mix(1.0, w, uWarn), 1.0); }`,
    }));
    this.shield.renderOrder = 70; this.shield.visible = false; scene.add(this.shield);

    // Zarba to'lqini halqasi
    this.wave = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.wave.visible = false; this.wave.renderOrder = 60; this.waveT = 1; scene.add(this.wave);

    // Tezlik chiziqlari
    this.lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 5.5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 26);
    this.lines.frustumCulled = false; this.lines.visible = false; this.lines.renderOrder = 65; scene.add(this.lines);
    this.lineP = Array.from({ length: 26 }, () => ({ a: rnd(0, PI * 2), r: rnd(3.4, 6.5), z: rnd(-60, 8) }));
    this.m4 = new THREE.Matrix4(); this.acc = {};
  }

  /** o: x,y,z, vx,vy,vz, g (tortishish), life, size, grow, r,g_,b, a, add, kind, rot, spin, scroll (yo'l bilan ketadi) */
  spawn(o) {
    if (!this.pool.length) return;
    const p = this.pool.pop();
    p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g || 0; p.drag = o.drag || 0; p.life = p.max = o.life || 0.6;
    p.size = o.size || 0.3; p.grow = o.grow || 0; const c = o.c || [1, 1, 1]; p.r = c[0]; p.gg = c[1]; p.b = c[2]; p.a = o.a ?? 1; p.add = o.add ?? 1; p.kind = o.kind || 0; p.rot = o.rot ?? rnd(0, 6.28); p.spin = o.spin || 0; p.scroll = o.scroll ?? 1;
    this.list.push(p);
  }
  count(n) { return Math.max(1, Math.round(n * this.amount)); }
  /** Sekundiga rate ta zarra chiqarish */
  every(key, rate, dt, fn) { this.acc[key] = (this.acc[key] || 0) + rate * this.amount * dt; while (this.acc[key] >= 1) { this.acc[key]--; fn(); } }

  coin(x, y, z) {
    for (let i = 0; i < this.count(6); i++) { const a = rnd(0, 6.28), v = rnd(1.2, 3.4); this.spawn({ x, y, z, vx: cos(a) * v, vy: sin(a) * v + 1.2, vz: -4, g: 5, life: rnd(0.28, 0.5), size: rnd(0.16, 0.34), grow: -0.3, c: [1, 0.82, 0.3], kind: SPARK, spin: rnd(-6, 6), scroll: 0.25 }); }
    this.spawn({ x, y, z, life: 0.22, size: 0.35, grow: 3.2, c: [1, 0.86, 0.45], a: 0.45, kind: RING, scroll: 0 });
  }
  dust(x, y, z, n = 6, power = 1) { for (let i = 0; i < this.count(n); i++) this.spawn({ x: x + rnd(-0.25, 0.25), y: y + 0.08, z: z + rnd(-0.2, 0.3), vx: rnd(-1.6, 1.6) * power, vy: rnd(0.4, 1.7) * power, vz: rnd(-1, 1), drag: 2.5, life: rnd(0.35, 0.7), size: rnd(0.25, 0.5), grow: 1.1, c: [0.93, 0.86, 0.74], a: 0.42, add: 0, kind: SOFT, scroll: 0.75 }); }
  burst(x, y, z, cols, n = 22, v = 7) { for (let i = 0; i < this.count(n); i++) { const a = rnd(0, 6.28), e = rnd(-0.2, 1.3), q = rnd(0.4, 1) * v; this.spawn({ x, y, z, vx: cos(a) * cos(e) * q, vy: sin(e) * q + 1, vz: sin(a) * cos(e) * q - 3, g: 12, drag: 0.8, life: rnd(0.5, 1), size: rnd(0.15, 0.4), c: cols[i % cols.length], add: i % 2 ? 1 : 0, kind: i % 3 ? STAR : SPARK, spin: rnd(-9, 9), scroll: 0.35 }); } }
  smash(x, y, z) { this.burst(x, y, z, [[1, 0.75, 0.3], [0.85, 0.6, 0.35], [1, 0.95, 0.8]], 18, 8); for (let i = 0; i < this.count(7); i++) this.spawn({ x: x + rnd(-0.7, 0.7), y: y + rnd(-0.6, 0.8), z, vx: rnd(-2, 2), vy: rnd(0.5, 3), vz: -3, drag: 2, life: rnd(0.4, 0.8), size: rnd(0.8, 1.5), grow: 2, c: [0.95, 0.9, 0.82], a: 0.5, add: 0, scroll: 0.3 }); }
  confetti(x, y, z, n = 60) { const c = [[0.12, 0.62, 0.84], [1, 1, 1], [0.14, 0.64, 0.33], [1, 0.76, 0.2], [0.82, 0.2, 0.23]]; for (let i = 0; i < this.count(n); i++) this.spawn({ x: x + rnd(-2.4, 2.4), y: y + rnd(1.5, 3.8), z: z + rnd(-3, 1), vx: rnd(-2, 2), vy: rnd(0, 4), vz: 0, g: 4.5, drag: 1.4, life: rnd(1.4, 2.6), size: rnd(0.1, 0.2), c: c[i % 5], add: 0, kind: STAR, spin: rnd(-10, 10), scroll: 0 }); }
  shock(x, y, z) { this.waveT = 0; this.wave.position.set(x, y + 0.1, z); this.dust(x, y, z, 16, 2.6); }
  crash(x, y, z) { this.burst(x, y, z, [[1, 0.9, 0.4], [1, 0.5, 0.25], [1, 1, 1]], 26, 6.5); this.spawn({ x, y, z, life: 0.32, size: 1, grow: 14, c: [1, 0.95, 0.8], a: 0.9, kind: RING, scroll: 0 }); }
  /** Boshi atrofida aylanuvchi yulduzlar */
  dizzy(x, y, z, t) { for (let i = 0; i < 4; i++) { const a = t * 5 + i * PI / 2; this.spawn({ x: x + cos(a) * 0.42, y: y + sin(a * 2) * 0.05, z: z + sin(a) * 0.42, life: 0.05, size: 0.24, c: [1, 0.85, 0.25], add: 0.35, kind: SPARK, rot: t * 4, scroll: 0 }); } }

  jetFlame(dt, x, y, z) {
    this.every('jet', 70, dt, () => { const s = random() < 0.5 ? -1 : 1; this.spawn({ x: x + s * 0.14, y, z, vx: rnd(-0.4, 0.4), vy: rnd(-5, -3), vz: rnd(3, 6), drag: 1.5, life: rnd(0.16, 0.34), size: rnd(0.24, 0.42), grow: -0.6, c: random() < 0.5 ? [1, 0.62, 0.18] : [1, 0.86, 0.4], a: 0.9, scroll: 0 }); });
    this.every('smoke', 16, dt, () => this.spawn({ x: x + rnd(-0.15, 0.15), y: y - 0.3, z: z + 0.4, vy: rnd(-2.4, -1), vz: rnd(2, 5), drag: 1, life: rnd(0.6, 1), size: 0.35, grow: 1.4, c: [0.92, 0.94, 1], a: 0.28, add: 0, scroll: 0 }));
  }

  /** st: { move (shu kadrda yo'l qancha siljidi), hero:{x,y,ground}, shield 0..1, warn, magnet, fast 0..1, mood } */
  update(dt, st) {
    const L = this.list, P = this.aPos.array, C = this.aCol.array, M = this.aMisc.array; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.life -= dt;
      if (p.life <= 0 || p.z > 9) { this.pool.push(p); L[i] = L[L.length - 1]; L.pop(); continue; }
      const k = p.drag ? exp(-p.drag * dt) : 1; p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt + st.move * p.scroll; p.size = max(0.01, p.size + p.grow * dt); p.rot += p.spin * dt;
    }
    for (const p of L) { const f = min(1, p.life / (p.max * 0.6)); P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; C[n * 4] = p.r; C[n * 4 + 1] = p.gg; C[n * 4 + 2] = p.b; C[n * 4 + 3] = p.a * f; M[n * 4] = p.size; M[n * 4 + 1] = p.rot; M[n * 4 + 2] = p.kind; M[n * 4 + 3] = p.add; n++; }
    this.geo.instanceCount = n; this.mesh.visible = n > 0;
    for (const [a, s] of [[this.aPos, 3], [this.aCol, 4], [this.aMisc, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; }

    const h = st.hero, lift = max(0, h.y - h.ground);
    this.blob.position.set(h.x, h.ground + 0.07, 0); this.blob.scale.setScalar(1 + lift * 0.16); this.blob.material.uniforms.uA.value = st.blob / (1 + lift * 0.35);

    const a = this.shieldU.uA; a.value += ((st.shield ? 1 : 0) - a.value) * (1 - exp(-9 * dt)); this.shield.visible = a.value > 0.02;
    if (this.shield.visible) { this.shield.position.set(h.x, h.y + (st.low ? 0.6 : 0.95), 0); this.shield.scale.setScalar((0.86 + 0.14 * a.value) * (1 + 0.015 * sin(U.time.value * 5))); this.shieldU.uWarn.value = st.warn ? 1 : 0; }

    if (st.magnet) { this.every('mag', 5, dt, () => this.spawn({ x: h.x, y: h.y + 0.95, z: 0, life: 0.5, size: 3.6, grow: -5.4, c: [1, 0.35, 0.3], a: 0.5, kind: RING, scroll: 0 })); this.every('mag2', 14, dt, () => { const q = rnd(0, 6.28); this.spawn({ x: h.x + cos(q) * 0.9, y: h.y + 0.95 + sin(q) * 0.9, z: 0, vx: -cos(q) * 2, vy: -sin(q) * 2, life: 0.35, size: 0.2, c: random() < 0.5 ? [1, 0.4, 0.35] : [0.4, 0.65, 1], kind: SPARK, scroll: 0 }); }); }
    if (st.double) this.every('dbl', 12, dt, () => this.spawn({ x: h.x + rnd(-0.5, 0.5), y: h.y + rnd(0.2, 1.7), z: rnd(-0.2, 0.3), vy: 1.6, life: 0.55, size: rnd(0.12, 0.26), c: [1, 0.84, 0.3], kind: SPARK, spin: 4, scroll: 0.15 }));

    if (this.waveT < 1) { this.waveT += dt / 0.55; const t = min(1, this.waveT); this.wave.visible = t < 1; this.wave.scale.setScalar(1 + t * 13); this.wave.material.opacity = (1 - t) * 0.9; }

    const f = st.fast; this.lines.visible = f > 0.05;
    if (this.lines.visible) {
      this.lines.material.opacity = 0.32 * f;
      this.lineP.forEach((q, i) => { q.z += st.move * 1.25; if (q.z > 8) { q.z = rnd(-70, -45); q.a = rnd(0, 6.28); q.r = rnd(3.4, 6.5); } this.m4.makeTranslation(cos(q.a) * q.r + h.x * 0.6, 3.4 + h.y * 0.8 + sin(q.a) * q.r * 0.85, q.z); this.lines.setMatrixAt(i, this.m4); });
      this.lines.instanceMatrix.needsUpdate = true;
    }
  }
}
