import * as THREE from 'three';
import { U } from '../../render/materials.js';

// Uzoq fon: sayyoralar, halqalar, oylar, yulduzlar va tumanliklar. Kamera bilan birga siljiydi (cheksiz uzoqdagidek),
// tuman ta'sir qilmaydi, yo'l va binolar ortida qoladi. Dunyolar almashganda yumshoq aralashadi (uFade).
// Hamma sayyoralar bitta shaderdan foydalanadi: yangi dunyo kelganda shader qayta kompilyatsiya qilinmaydi (qotish yo'q).

const V3 = (a) => new THREE.Vector3(...a);
const col = (h) => new THREE.Color(h);

const PLANET_VS = `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vV = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PLANET_FS = `
  uniform vec3 uA, uB, uC, uGlow, uLight; uniform float uBands, uFade, uTime, uSeed, uRock, uSpin;
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n3(p); p *= 2.03; a *= 0.5; } return s; }
  void main(){
    vec3 p = normalize(vP); float c = cos(uTime * uSpin), sn = sin(uTime * uSpin); p.xz = mat2(c, -sn, sn, c) * p.xz;
    float w = fbm(p * 3.0 + uSeed);
    float band = sin(p.y * uBands * 3.14159 + w * 3.0) * 0.5 + 0.5;
    vec3 gas = mix(mix(uA, uB, band), uC, smoothstep(0.55, 0.8, fbm(p * 6.0 + uSeed * 2.0)) * 0.6);
    float cr = fbm(p * 8.0 + uSeed * 3.0);
    vec3 rock = mix(uA, uB, smoothstep(0.35, 0.65, w)) * (0.75 + 0.5 * cr); rock = mix(rock, uC, smoothstep(0.62, 0.7, cr) * 0.8);
    vec3 base = mix(gas, rock, uRock);
    float l = dot(normalize(vN), normalize(uLight)), lit = smoothstep(-0.15, 0.5, l);
    vec3 cc = base * (0.08 + 0.92 * lit);
    float rim = pow(1.0 - abs(dot(normalize(vV), vec3(0.0, 0.0, 1.0))), 3.0);
    cc += uGlow * rim * (0.35 + 0.65 * lit);
    gl_FragColor = vec4(cc, uFade);
  }`;

const RING_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = `
  uniform vec3 uA, uB; uniform float uIn, uOut, uFade, uSeed; varying vec3 vW;
  float h(float x){ return fract(sin(x * 91.17 + uSeed) * 4375.85); }
  void main(){
    float r = length(vW.xy), t = (r - uIn) / (uOut - uIn); if (t < 0.0 || t > 1.0) discard;
    float b = h(floor(t * 60.0)) * 0.6 + h(floor(t * 17.0)) * 0.4;
    float a = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.9, t) * (0.25 + 0.75 * b);
    a *= 1.0 - 0.75 * smoothstep(0.42, 0.46, t) * smoothstep(0.52, 0.48, t);        // Kassini bo'shlig'i
    gl_FragColor = vec4(mix(uA, uB, b), a * uFade);
  }`;

const GLOW_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GLOW_FS = `
  uniform vec3 uA, uB; uniform float uFade, uTime, uSeed, uSoft; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
  void main(){
    vec2 p = vUv - 0.5; float d = length(p) * 2.0;
    float m = n(p * 4.0 + uTime * 0.01) * 0.6 + n(p * 9.0 - uTime * 0.015) * 0.4;
    float a = smoothstep(1.0, 0.0, d) * mix(1.0, m, uSoft);
    gl_FragColor = vec4(mix(uB, uA, smoothstep(0.9, 0.1, d)) * a, a * uFade);
  }`;

const STAR_VS = `attribute float aS; attribute vec3 aC; uniform float uTime, uPx; varying vec3 vC; varying float vA;
  void main(){ vC = aC; vA = 0.6 + 0.4 * sin(uTime * 1.7 + aS * 37.0); gl_PointSize = (1.2 + aS * 2.6) * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STAR_FS = `uniform float uFade; varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)) * vA * uFade; gl_FragColor = vec4(vC * a, a); }`;

/** Bitta dunyoning uzoq foni. def(B) — dunyo fayli shu quruvchi orqali sayyora, halqa va boshqalarni qo'shadi */
export class Backdrop {
  constructor(def, seed = 1) {
    this.group = new THREE.Group(); this.group.visible = false; this.mats = []; this.spin = [];
    this.seed = seed;
    def(this);
  }

  _mat(vs, fs, u, blend = THREE.NormalBlending) {
    const m = new THREE.ShaderMaterial({ uniforms: { uFade: { value: 0 }, uTime: U.time, ...u }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, fog: false, blending: blend });
    this.mats.push(m); return m;
  }

  /** Sayyora: dir — yo'nalish (kameradan), dist — masofa, r — radius; a/b/c — ranglar; rock — 0 gaz, 1 toshli */
  planet({ dir, dist = 300, r = 40, a, b, c = a, glow = b, bands = 6, rock = 0, light = [-0.6, 0.5, 0.6], spin = 0.01, seed = this.seed, ring = null, tilt = [0.35, 0, 0.25] }) {
    const m = this._mat(PLANET_VS, PLANET_FS, { uA: { value: col(a) }, uB: { value: col(b) }, uC: { value: col(c) }, uGlow: { value: col(glow) }, uLight: { value: V3(light).normalize() }, uBands: { value: bands }, uSeed: { value: seed }, uRock: { value: rock }, uSpin: { value: spin } });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), m);
    const p = V3(dir).normalize().multiplyScalar(dist); mesh.position.copy(p); mesh.renderOrder = 60;
    mesh.rotation.set(...tilt);
    this.group.add(mesh);
    if (ring) {
      const rm = this._mat(RING_VS, RING_FS, { uA: { value: col(ring.a) }, uB: { value: col(ring.b) }, uIn: { value: r * ring.inner }, uOut: { value: r * ring.outer }, uSeed: { value: seed } });
      rm.side = THREE.DoubleSide;
      const rg = new THREE.Mesh(new THREE.RingGeometry(r * ring.inner, r * ring.outer, 128, 1), rm);
      rg.position.copy(p); rg.rotation.set(Math.PI / 2 + (ring.tiltX ?? -0.32), ring.tiltY ?? 0.18, ring.tiltZ ?? 0.08); rg.renderOrder = 61;
      this.group.add(rg);
    }
    return mesh;
  }

  /** Tumanlik yoki nur: kameraga qaragan yumaloq yorug' bulut */
  glow({ dir, dist = 330, size = 200, a, b = a, soft = 0.7, add = true, seed = this.seed }) {
    const m = this._mat(GLOW_VS, GLOW_FS, { uA: { value: col(a) }, uB: { value: col(b) }, uSeed: { value: seed }, uSoft: { value: soft } }, add ? THREE.AdditiveBlending : THREE.NormalBlending);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
    mesh.position.copy(V3(dir).normalize().multiplyScalar(dist)); mesh.lookAt(0, 0, 0); mesh.renderOrder = 55;
    this.group.add(mesh); return mesh;
  }

  /** Yulduzlar: butun osmonda (ufqdan pastda ham — kosmosda yer yo'q) */
  stars({ n = 1400, dist = 360, cols = ['#ffffff', '#cfe0ff', '#ffe6c4'], below = true, seed = this.seed }) {
    const pos = new Float32Array(n * 3), s = new Float32Array(n), c = new Float32Array(n * 3);
    let x = seed * 9301 + 49297;
    const rnd = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, y = below ? u : Math.abs(u) * 0.95 + 0.05, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r * dist, y * dist, Math.sin(a) * r * dist], i * 3); s[i] = rnd() ** 3;
      col(cols[i % cols.length]).toArray(c, i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1)); g.setAttribute('aC', new THREE.BufferAttribute(c, 3));
    const m = this._mat(STAR_VS, STAR_FS, { uPx: { value: Math.min(2, devicePixelRatio || 1) } }, THREE.AdditiveBlending);
    const pts = new THREE.Points(g, m); pts.renderOrder = 52; pts.frustumCulled = false;
    this.group.add(pts); return pts;
  }

  /** Ixtiyoriy shakl (masalan, uzoqdagi suzuvchi orol yoki minora): tayyor geometriya va bir rang */
  shape(geometry, { pos, color = '#ffffff', rot = [0, 0, 0], opacity = 1 }) {
    const m = new THREE.MeshBasicMaterial({ color: col(color), transparent: true, depthWrite: false, fog: false, opacity: 0 });
    m.userData.full = opacity; this.mats.push(m);
    const mesh = new THREE.Mesh(geometry, m); mesh.position.copy(V3(pos)); mesh.rotation.set(...rot); mesh.renderOrder = 58;
    this.group.add(mesh); return mesh;
  }

  /** Aylanib turadigan qism (masalan, asteroid halqasi) */
  rotate(obj, speed) { this.spin.push([obj, speed]); }

  setFade(f) {
    this.group.visible = f > 0.002;
    for (const m of this.mats) { if (m.uniforms) m.uniforms.uFade.value = f; else m.opacity = f * (m.userData.full ?? 1); }
  }
  update(dt, cam) { this.group.position.copy(cam.position); for (const [o, s] of this.spin) o.rotation.y += s * dt; }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); });
    for (const m of this.mats) m.dispose();
  }
}
