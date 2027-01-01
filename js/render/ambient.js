import * as THREE from 'three';
import { U } from './materials.js';
import { makeParticleTexture } from './textures.js';

// Jonli muhit: osmonda qushlar (kaptar, laylak, burgut, chag'alay, qaldirg'och) va havoda suzuvchi
// zarralar (gul barglari, oltin chang, paxta momig'i, barglar). Hammasi oldindan ajratilgan, bitta chizishda.

const BIRDS = {
  pigeon:  { span: 0.55, body: 0x8a929c, wing: 0x9aa4ae, tip: 0x5a6068, flap: 11, glide: 0.15, n: 9, r: [6, 12], y: [9, 16] },
  stork:   { span: 1.9, body: 0xf4f4f0, wing: 0xf4f4f0, tip: 0x1a1a1a, flap: 3.2, glide: 0.55, n: 4, r: [10, 18], y: [14, 22] },
  eagle:   { span: 2.1, body: 0x4a3522, wing: 0x5a4028, tip: 0x2a1c10, flap: 2.4, glide: 0.85, n: 2, r: [16, 26], y: [24, 34] },
  gull:    { span: 1.1, body: 0xf6f6f6, wing: 0xe8ecef, tip: 0x3a3a3a, flap: 5.5, glide: 0.45, n: 6, r: [8, 14], y: [7, 13] },
  swallow: { span: 0.4, body: 0x1d2440, wing: 0x232c52, tip: 0x141a30, flap: 14, glide: 0.25, n: 10, r: [5, 10], y: [6, 12] },
};

function birdGeometry(t) {
  const s = t.span / 2, p = [], c = [], w = [], idx = [];
  const col = (h) => { const k = new THREE.Color(h); return [k.r, k.g, k.b]; };
  const v = (x, y, z, h, ww) => { p.push(x, y, z); c.push(...col(h)); w.push(ww); return p.length / 3 - 1; };
  const tri = (a, b2, d) => idx.push(a, b2, d, a, d, b2);
  const L = s * 0.55;
  const n = v(0, 0, -L * 0.6, t.body, 0), tl = v(0, 0.02, L * 0.55, t.body, 0), bl = v(-L * 0.1, -0.03, 0, t.body, 0), br = v(L * 0.1, -0.03, 0, t.body, 0), up = v(0, L * 0.1, 0, t.body, 0);
  tri(n, bl, up); tri(n, up, br); tri(bl, tl, up); tri(up, tl, br);
  for (const sg of [-1, 1]) {
    const r0 = v(0, 0.01, -L * 0.25, t.wing, 0), r1 = v(0, 0.01, L * 0.2, t.wing, 0), m0 = v(sg * s * 0.55, 0, -L * 0.18, t.wing, sg * 0.55), m1 = v(sg * s * 0.55, 0, L * 0.22, t.wing, sg * 0.55), e = v(sg * s, -0.01, L * 0.12, t.tip, sg);
    tri(r0, m0, r1); tri(r1, m0, m1); tri(m0, e, m1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aWing', new THREE.Float32BufferAttribute(w, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function birdMaterial(t) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uBend = U.bend; sh.uniforms.uGlide = { value: t.glide }; sh.uniforms.uSpan = { value: t.span };
    sh.vertexShader = 'attribute float aWing; attribute vec2 aBird; uniform float uTime, uGlide, uSpan; uniform vec2 uBend;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float fl = sin(uTime * aBird.x + aBird.y), gl = smoothstep(0.35, 0.85, sin(uTime * 0.31 + aBird.y * 1.7) * 0.5 + 0.5) * uGlide;
        transformed.y += abs(aWing) * (fl * (1.0 - gl) + 0.1 * gl) * 0.42 * uSpan;`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0); mvPosition = modelMatrix * mvPosition;
        float bd = min(0.0, mvPosition.z); mvPosition.xy += uBend * bd * bd; mvPosition = viewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'bird';
  return m;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);

class Flock {
  constructor(scene, type) {
    this.t = BIRDS[type]; const n = this.t.n * 2;
    this.mesh = new THREE.InstancedMesh(birdGeometry(this.t), birdMaterial(this.t), n); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.attr = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); this.mesh.geometry.setAttribute('aBird', this.attr);
    for (let i = 0; i < n; i++) { this.attr.array[i * 2] = this.t.flap * (0.85 + Math.random() * 0.3); this.attr.array[i * 2 + 1] = Math.random() * 6.28; }
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; scene.add(this.mesh);
    this.groups = [this.spawn(0, 60 + Math.random() * 60), this.spawn(1, 150 + Math.random() * 60)];
  }
  spawn(k, s) { const t = this.t, side = Math.random() < 0.5 ? -1 : 1; return { s, x: side * (8 + Math.random() * 16), y: t.y[0] + Math.random() * (t.y[1] - t.y[0]), r: t.r[0] + Math.random() * (t.r[1] - t.r[0]), w: (0.25 + Math.random() * 0.25) * (Math.random() < 0.5 ? -1 : 1) * (6 / t.r[0]) * 0.35, ph: Math.random() * 6.28 }; }
  update(time, dist) {
    const t = this.t; let n = 0;
    for (let k = 0; k < 2; k++) {
      let g = this.groups[k];
      if (dist - g.s > 30) g = this.groups[k] = this.spawn(k, dist + 140 + Math.random() * 90);
      const cz = -(g.s - dist);
      for (let i = 0; i < t.n; i++) {
        const a = time * g.w + g.ph + i * 6.283 / t.n * (t.n > 4 ? 0.37 : 1), rr = g.r * (0.7 + 0.3 * Math.sin(i * 1.7)), y = g.y + Math.sin(time * 0.8 + i) * 0.8 + (i % 3) * 0.7;
        const x = g.x + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, heading = g.w > 0 ? Math.PI - a : -a;
        M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, heading, Math.sin(time + i) * 0.25 * Math.sign(g.w))), S1); M.toArray(this.mesh.instanceMatrix.array, n * 16); n++;
      }
    }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(scene) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ---------- Havodagi zarralar ----------

const MOTES = {
  petals: { cols: [[1, 0.72, 0.82], [1, 0.9, 0.94], [1, 0.82, 0.88]], size: 0.13, fall: 0.35, sway: 0.9, n: 70, stretch: 1.6 },
  dust:   { cols: [[1, 0.88, 0.6], [1, 0.95, 0.8]], size: 0.06, fall: -0.04, sway: 0.25, n: 70, stretch: 1, add: 1 },
  cotton: { cols: [[1, 1, 1], [0.96, 0.97, 1]], size: 0.11, fall: 0.12, sway: 0.7, n: 55, stretch: 1 },
  leaves: { cols: [[0.55, 0.75, 0.3], [0.85, 0.7, 0.25], [0.7, 0.8, 0.35]], size: 0.14, fall: 0.5, sway: 1.1, n: 40, stretch: 1.7 },
  pollen: { cols: [[1, 1, 0.92]], size: 0.05, fall: 0.02, sway: 0.35, n: 60, stretch: 1, add: 1 },
  // MULTIDUNYO
  stardust: { cols: [[0.75, 0.8, 1], [1, 0.75, 0.95], [0.6, 0.95, 1]], size: 0.07, fall: -0.02, sway: 0.2, n: 70, stretch: 1, add: 1 },
  embers:   { cols: [[1, 0.55, 0.15], [1, 0.8, 0.3], [1, 0.35, 0.1]], size: 0.08, fall: -0.45, sway: 0.6, n: 75, stretch: 1.3, add: 1 },
  snow:     { cols: [[1, 1, 1], [0.9, 0.96, 1]], size: 0.1, fall: 0.9, sway: 0.8, n: 80, stretch: 1 },
  bubbles:  { cols: [[0.7, 0.95, 1], [0.85, 1, 1]], size: 0.09, fall: -0.55, sway: 0.5, n: 60, stretch: 1, add: 1 },
  spores:   { cols: [[0.7, 1, 0.35], [0.85, 0.5, 1], [0.5, 1, 0.8]], size: 0.08, fall: -0.08, sway: 0.7, n: 70, stretch: 1, add: 1 },
  neon:     { cols: [[1, 0.3, 0.85], [0.3, 0.95, 1]], size: 0.05, fall: 0.05, sway: 0.3, n: 60, stretch: 2.2, add: 1 },
  sparkle:  { cols: [[1, 0.9, 0.5], [1, 0.6, 0.9], [0.7, 0.9, 1]], size: 0.07, fall: -0.05, sway: 0.5, n: 70, stretch: 1, add: 1 },
  ice:      { cols: [[0.85, 0.95, 1], [1, 1, 1]], size: 0.05, fall: 0.15, sway: 0.4, n: 60, stretch: 1, add: 1 },
  mist:     { cols: [[1, 1, 1]], size: 0.16, fall: 0.03, sway: 0.5, n: 35, stretch: 1.8 },
};

export class Ambient {
  constructor(scene) {
    this.scene = scene; this.flocks = new Map(); this.active = []; this.time = 0; this.kind = null; this.amount = 1;
    const MAX = 80, g = new THREE.InstancedBufferGeometry(); g.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.aMisc = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    for (const a of [this.aPos, this.aCol, this.aMisc]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a === this.aPos ? 'aPos' : a === this.aCol ? 'aCol' : 'aMisc', a); }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTex: { value: makeParticleTexture() }, uBend: U.bend }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 aPos; attribute vec4 aCol; attribute vec4 aMisc; uniform vec2 uBend; varying vec2 vUv; varying vec4 vCol;
        void main(){ vec4 w = modelMatrix * vec4(aPos, 1.0); float d = min(0.0, w.z); w.xy += uBend * d * d; vec4 m = viewMatrix * w; float c = cos(aMisc.y), s = sin(aMisc.y);
        m.xy += mat2(c, s, -s, c) * (position.xy * vec2(aMisc.z, 1.0)) * aMisc.x; gl_Position = projectionMatrix * m; vUv = (position.xy + 0.5) * 0.5 + vec2(0.0, 0.5); vCol = aCol; }`,
      fragmentShader: `uniform sampler2D uTex; varying vec2 vUv; varying vec4 vCol; void main(){ float a = texture2D(uTex, vUv).a * vCol.a; if (a < 0.01) discard; gl_FragColor = vec4(vCol.rgb, a); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 75; this.mesh.visible = false; g.instanceCount = 0; scene.add(this.mesh);
    this.max = MAX; this.p = [];
  }

  /** birds: ['pigeon', ...], motes: 'petals' | null */
  set(birds = [], motes = null) {
    for (const b of birds) if (!this.flocks.has(b)) this.flocks.set(b, new Flock(this.scene, b));
    this.active = birds.map((b) => this.flocks.get(b));
    for (const [k, f] of this.flocks) if (!birds.includes(k)) { f.mesh.visible = false; f.mesh.count = 0; }
    if (motes !== this.kind) { this.kind = motes; this.p.length = 0; }
  }

  update(dt, dist, move, wind = 1) {
    this.time += dt;
    for (const f of this.active) f.update(this.time, dist);
    const T = MOTES[this.kind];
    if (!T) { this.mesh.visible = false; return; }
    const n = Math.round(T.n * this.amount);
    while (this.p.length < n) this.p.push({ x: (Math.random() - 0.5) * 22, y: 0.6 + Math.random() * 7, z: -Math.random() * 46 + 6, ph: Math.random() * 6.28, c: T.cols[Math.floor(Math.random() * T.cols.length)], s: T.size * (0.7 + Math.random() * 0.6) });
    const P = this.aPos.array, C = this.aCol.array, X = this.aMisc.array, t = this.time;
    for (let i = 0; i < n; i++) {
      const q = this.p[i];
      q.z += move + dt * 0.6 * wind; q.y -= T.fall * dt; q.x += Math.sin(t * 0.9 + q.ph) * T.sway * dt * wind;
      if (q.z > 7 || q.y < 0.1 || q.y > 9) { q.z = -46 - Math.random() * 6; q.y = 0.8 + Math.random() * 7; q.x = (Math.random() - 0.5) * 22; }
      P[i * 3] = q.x; P[i * 3 + 1] = q.y + Math.sin(t * 1.3 + q.ph) * 0.15; P[i * 3 + 2] = q.z;
      const fade = Math.min(1, (7 - q.z) / 4, (q.z + 50) / 8);
      C[i * 4] = q.c[0]; C[i * 4 + 1] = q.c[1]; C[i * 4 + 2] = q.c[2]; C[i * 4 + 3] = 0.85 * fade;
      X[i * 4] = q.s; X[i * 4 + 1] = t * 1.6 + q.ph; X[i * 4 + 2] = T.stretch; X[i * 4 + 3] = 0;
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0;
    for (const a of [this.aPos, this.aCol, this.aMisc]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}
