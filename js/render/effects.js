import * as THREE from 'three';
import { U } from './materials.js';
import { makeParticleTexture } from './textures.js';

const MAX = 420;
export const SOFT = 0, SPARK = 1, RING = 2, STAR = 3;
const { random, PI, sin, cos, min, max, exp } = Math;
const rnd = (a, b) => a + (b - a) * random();
// Har bir kuchaytirgichning o'z rangi: yo'lda ham, olinganda ham bir-biridan aniq ajralib turadi
const PICK_COL = {
  magnet: [1, 0.36, 0.3], shield: [0.35, 0.85, 1], double: [1, 0.55, 0.62], jetpack: [0.3, 1, 0.82], lightning: [1, 0.92, 0.35],
  superJump: [0.3, 0.95, 0.45], lowGrav: [1, 0.95, 0.7], slowmo: [0.6, 0.85, 1], star: [1, 0.85, 0.25], ghost: [0.85, 0.92, 1], shrink: [1, 0.5, 0.85],
  triple: [0.65, 0.4, 1], quint: [1, 0.3, 0.3], coinRush: [1, 0.8, 0.25], superMagnet: [1, 0.5, 0.35], vacuum: [0.25, 0.95, 0.85], coinTrail: [1, 0.85, 0.3],
  autopilot: [0.3, 0.9, 1], coinBomb: [1, 0.6, 0.2], extraLife: [1, 0.3, 0.35], mystery: [0.75, 0.45, 1], scorePack: [1, 0.85, 0.4], bonusDist: [0.35, 1, 0.5], clearPath: [0.6, 0.95, 1],
};
const RAINBOW = [[1, 0.3, 0.3], [1, 0.7, 0.2], [1, 1, 0.3], [0.3, 1, 0.4], [0.3, 0.7, 1], [0.7, 0.4, 1]];

// Kosmetik izlar: c — ranglar, rate — soniyasiga zarra, kind — shakli
const TRAILS = {
  trSpark: { c: [[1, 0.92, 0.45], [1, 1, 1], [1, 0.8, 0.3]], rate: 34, kind: STAR, size: [0.1, 0.2], vy: 0.2, spin: true },
  trPetal: { c: [[1, 0.42, 0.58], [1, 0.68, 0.78], [0.92, 0.25, 0.42]], rate: 22, kind: SOFT, size: [0.1, 0.16], vy: 0.6, g: 2.2, add: 0, life: 1.6, spin: true },
  trSilk: { c: [[0.86, 0.16, 0.5], [1, 0.82, 0.2], [0.15, 0.7, 0.85], [0.2, 0.75, 0.35]], rate: 40, kind: SOFT, size: [0.16, 0.26], vy: 0, add: 0.4, a: 0.85 },
  trRainbow: { c: [[1, 1, 1]], rate: 44, kind: SOFT, size: [0.2, 0.3], vy: 0, add: 0.6, a: 0.85 },
  trFire: { c: [[1, 0.55, 0.12], [1, 0.3, 0.08], [1, 0.85, 0.3]], rate: 46, kind: SOFT, size: [0.18, 0.3], vy: 1.4, grow: -0.6, add: 1 },
  // premium izlar
  trCosmic: { c: [[0.62, 0.36, 1], [0.35, 0.75, 1], [1, 0.86, 0.42], [1, 1, 1]], rate: 46, kind: STAR, size: [0.1, 0.22], vy: 0.35, spin: true, add: 1, life: 1.2 },
  trPlasma: { c: [[0.3, 1, 1], [1, 0.3, 0.92], [0.7, 0.6, 1]], rate: 60, kind: SPARK, size: [0.12, 0.24], vy: 0.1, add: 1, life: 0.7 },
  trAurora: { c: [[0.3, 1, 0.62], [0.2, 0.82, 1], [0.72, 0.42, 1]], rate: 50, kind: SOFT, size: [0.22, 0.36], vy: 0.6, add: 0.85, a: 0.8, grow: 0.5, life: 1.3 },
};
/** Rank kiyimi effekti (aura): qahramon atrofidan ko'tariladigan zarralar */
const AURAS = {
  embers: { c: [[1, 0.55, 0.15], [1, 0.82, 0.3], [1, 0.3, 0.1]], rate: 26, kind: SOFT, size: [0.06, 0.12], vy: 1.5, add: 1 },
  petals: { c: [[1, 0.62, 0.82], [0.82, 0.5, 1]], rate: 14, kind: SOFT, size: [0.07, 0.11], vy: -0.2, g: 0.6, add: 0.3, spin: true, life: 1.6 },
  cosmic: { c: [[1, 0.82, 0.4], [0.72, 0.55, 1], [0.5, 0.85, 1], [1, 1, 1]], rate: 34, kind: STAR, size: [0.06, 0.13], vy: 0.5, add: 1, spin: true, life: 1.3 },
  sparks: { c: [[0.55, 0.9, 1], [1, 1, 1]], rate: 24, kind: SPARK, size: [0.06, 0.12], vy: 0.4, add: 1, life: 0.5 },
  light: { c: [[1, 1, 1], [0.75, 0.9, 1]], rate: 22, kind: STAR, size: [0.05, 0.1], vy: 0.9, add: 1 },
  forge: { c: [[1, 0.92, 0.7], [0.62, 0.45, 1]], rate: 24, kind: STAR, size: [0.05, 0.1], vy: 0.7, add: 1 },
  wind: { c: [[0.85, 0.95, 1], [1, 1, 1]], rate: 20, kind: SOFT, size: [0.08, 0.16], vy: 0.2, add: 0.4, a: 0.6, drift: 1 },
  sprout: { c: [[0.55, 1, 0.48], [1, 0.92, 0.6]], rate: 20, kind: SOFT, size: [0.05, 0.1], vy: 0.8, add: 1 },
  eclipse: { c: [[1, 0.18, 0.3], [0.35, 0.02, 0.08]], rate: 26, kind: SOFT, size: [0.08, 0.14], vy: 0.6, add: 0.7, grow: 0.4 },
};
/** Premium sakrash/qo'nish effektlari */
const FX = {
  nova: { c: [[0.62, 0.42, 1], [1, 0.86, 0.45], [0.4, 0.85, 1]], ring: [0.7, 0.55, 1] },
  stars: { c: [[1, 0.92, 0.45], [1, 1, 1], [0.6, 0.85, 1]], ring: null },
  thunder: { c: [[0.55, 0.9, 1], [1, 1, 1], [0.75, 0.6, 1]], ring: [0.55, 0.9, 1] },
};
const STEPS = {
  stGold: { c: [[1, 0.85, 0.3], [1, 1, 0.7]], n: 4, v: 0.8, kind: STAR, size: [0.08, 0.14] },
  stFlower: { c: [[1, 0.45, 0.65], [1, 0.9, 0.35], [0.7, 0.5, 1], [1, 1, 1]], n: 4, v: 0.5, kind: SOFT, size: [0.08, 0.13], add: 0, g: 3, life: 1.6 },
  stFrost: { c: [[0.75, 0.92, 1], [1, 1, 1]], n: 5, v: 0.7, kind: SPARK, size: [0.08, 0.16], a: 0.9 },
  stStar: { c: [[1, 0.95, 0.4], [0.6, 0.9, 1]], n: 3, v: 1.2, kind: STAR, size: [0.12, 0.2] },
  stFlame: { c: [[1, 0.5, 0.1], [1, 0.8, 0.25]], n: 4, v: 0.9, kind: SOFT, size: [0.14, 0.22], grow: -0.5 },
};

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
    this.shieldU = { uTime: U.time, uA: { value: 0 }, uWarn: { value: 0 }, uStyle: { value: 0 } };
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.12, 28, 18), new THREE.ShaderMaterial({
      uniforms: this.shieldU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; vU = uv; gl_Position = projectionMatrix * m; }',
      // uStyle: 0 — girih (asl), 1 — olti burchakli energiya to'ri, 2 — kristall qirralar, 3 — olov (premium qalqon dizaynlari)
      fragmentShader: `varying vec3 vN, vV; varying vec2 vU; uniform float uTime, uA, uWarn, uStyle;
        float line(vec2 p){ vec2 q = abs(fract(p) - 0.5); float a = abs(q.x - q.y), b = abs(q.x + q.y - 0.5), c = min(q.x, q.y); return smoothstep(0.045, 0.0, min(min(a, b), c + 0.012)); }
        float hexd(vec2 p){ p = abs(p); return max(p.x * 0.866 + p.y * 0.5, p.y); }
        float hexl(vec2 p){ vec2 r = vec2(1.0, 1.732), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b; return smoothstep(0.06, 0.0, abs(hexd(g) - 0.45)); }
        float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); float w = 0.5 + 0.5 * sin(uTime * 14.0) * uWarn; vec3 col; float g;
        if (uStyle < 0.5) { g = line(vU * vec2(14.0, 8.0) + vec2(uTime * 0.12, 0.0)); col = mix(vec3(0.15, 0.75, 1.0), vec3(1.0, 0.8, 0.35), g * 0.6) * (f * 1.15 + g * (0.13 + f * 0.5)); }
        else if (uStyle < 1.5) { g = hexl(vU * vec2(22.0, 11.0) + vec2(0.0, uTime * 0.3)); float pu = 0.5 + 0.5 * sin(uTime * 3.0 - vU.y * 12.0); col = mix(vec3(0.2, 1.0, 0.55), vec3(0.75, 1.0, 0.3), pu) * (f * 1.0 + g * (0.25 + f * 0.6) * (0.6 + 0.4 * pu)); }
        else if (uStyle < 2.5) { vec2 c = floor(vU * vec2(10.0, 6.0)); float r = hh(c); vec2 q = fract(vU * vec2(10.0, 6.0)); g = smoothstep(0.08, 0.0, min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y))); float sp = pow(max(0.0, sin(uTime * 2.0 + r * 30.0)), 24.0);
          col = mix(vec3(0.55, 0.85, 1.0), vec3(0.95, 0.75, 1.0), r) * (f * 1.1 + 0.08 + g * 0.5 + sp * 0.8); }
        else { float n = hh(floor(vU * vec2(18.0, 1.0)) + floor(uTime * 8.0)); float fl = smoothstep(0.0, 1.0, sin(vU.y * 20.0 - uTime * 9.0 + vU.x * 30.0) * 0.5 + 0.5) * (0.6 + 0.4 * n);
          col = mix(vec3(1.0, 0.25, 0.05), vec3(1.0, 0.85, 0.3), fl) * (f * 1.25 + fl * 0.22); }
        gl_FragColor = vec4(col * uA * mix(1.0, w, uWarn), 1.0); }`,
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

    // Chaqmoq: gavda atrofida chaqnaydigan elektr yoylari (har ~50 ms yangidan chiziladi)
    this.arcN = 7; this.arcSeg = 7;
    const ag = new THREE.BufferGeometry(); this.arcPos = new Float32Array(this.arcN * this.arcSeg * 2 * 3);
    ag.setAttribute('position', new THREE.BufferAttribute(this.arcPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.arcs = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: 0xc8f6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.arcs.frustumCulled = false; this.arcs.renderOrder = 78; this.arcs.visible = false; scene.add(this.arcs); this.arcT = 0;
    this.shieldOn = false; this.shieldPop = 1;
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
  /** Kuchaytirgich olinganda: har birining o'z rangidagi uchqunlar va yorug' halqa */
  pickup(type, x, y, z) {
    const c = PICK_COL[type] || [1, 1, 1];
    this.burst(x, y, z, [c, [1, 1, 1], c], type === 'lightning' ? 34 : 22, type === 'lightning' ? 8 : 5.5);
    this.spawn({ x, y, z, life: 0.4, size: 0.6, grow: 9, c, a: 0.85, kind: RING, scroll: 0 });
    this.spawn({ x, y, z, life: 0.3, size: 3.2, grow: 3, c, a: 0.5, kind: SOFT, scroll: 0 });
    if (type === 'shield') this.shieldPop = 0;
  }
  /** Yo'ldagi kuchaytirgich atrofidagi nur va ko'tariluvchi uchqunlar (har kadr chaqiriladi) */
  halo(type, x, y, z, big, dt) {
    const c = PICK_COL[type] || [1, 1, 1], pulse = 0.8 + 0.2 * sin(U.time.value * 6 + z);
    this.spawn({ x, y, z, life: 0.05, size: (big ? 2.5 : 1.9) * pulse, c, a: 0.22, kind: SOFT, scroll: 1 });
    if (random() < dt * (big ? 14 : 7)) this.spawn({ x: x + rnd(-0.45, 0.45), y: y + rnd(-0.5, 0.3), z: z + rnd(-0.3, 0.3), vy: rnd(1, 2.2), life: rnd(0.4, 0.7), size: rnd(0.1, 0.2), c, kind: SPARK, spin: 5 });
  }
  /** Qobiq sinishi: yorug' chaqnash, siniqlar va kengayuvchi halqa */
  shieldBreak(x, y) {
    this.burst(x, y, -0.3, [[0.3, 0.8, 1], [1, 1, 1], [0.5, 1, 0.95]], 30, 8);
    for (let i = 0; i < this.count(16); i++) { const a = rnd(0, 6.28), e = rnd(-0.6, 1); this.spawn({ x: x + cos(a) * 0.9, y: y + sin(e) * 0.9, z: sin(a) * 0.9, vx: cos(a) * rnd(3, 7), vy: rnd(1, 5), vz: sin(a) * rnd(3, 7) - 2, g: 9, drag: 1, life: rnd(0.4, 0.8), size: rnd(0.18, 0.34), c: [0.55, 0.9, 1], kind: STAR, spin: rnd(-12, 12), scroll: 0.4 }); }
    this.spawn({ x, y, z: 0, life: 0.45, size: 1.6, grow: 14, c: [0.5, 0.9, 1], a: 0.9, kind: RING, scroll: 0 });
    this.spawn({ x, y, z: 0, life: 0.25, size: 4.5, grow: 4, c: [0.7, 0.95, 1], a: 0.7, kind: SOFT, scroll: 0 });
  }
  /** Chaqmoq tugadi */
  boltEnd(x, y) { this.spawn({ x, y: y + 1, z: 0, life: 0.4, size: 1.2, grow: 10, c: [0.6, 0.9, 1], a: 0.8, kind: RING, scroll: 0 }); this.burst(x, y + 1, 0, [[0.6, 0.9, 1], [1, 0.95, 0.5]], 16, 5); }

  shock(x, y, z) { this.waveT = 0; this.wave.position.set(x, y + 0.1, z); this.dust(x, y, z, 16, 2.6); }
  crash(x, y, z) { this.burst(x, y, z, [[1, 0.9, 0.4], [1, 0.5, 0.25], [1, 1, 1]], 26, 6.5); this.spawn({ x, y, z, life: 0.32, size: 1, grow: 14, c: [1, 0.95, 0.8], a: 0.9, kind: RING, scroll: 0 }); }
  /** Boshi atrofida aylanuvchi yulduzlar */
  /** Kosmetika: qahramon orqasida qoladigan iz (kind — COSMETICS dagi id) */
  trail(kind, x, y, dt, t) {
    const T = TRAILS[kind]; if (!T) return;
    this.every(`tr-${kind}`, T.rate, dt, () => {
      const c = kind === 'trRainbow' ? RAINBOW[Math.floor(t * 8) % RAINBOW.length] : T.c[Math.floor(random() * T.c.length)];
      this.spawn({ x: x + rnd(-0.18, 0.18), y: y + rnd(0.55, 1.1), z: rnd(0.15, 0.45), vx: rnd(-0.3, 0.3), vy: T.vy + rnd(-0.3, 0.3), vz: 0, g: T.g || 0, drag: 1.2, life: rnd(0.45, 0.75) * (T.life || 1), size: rnd(T.size[0], T.size[1]), grow: T.grow || 0, c, a: T.a ?? 1, add: T.add ?? 1, kind: T.kind, spin: T.spin ? rnd(-6, 6) : 0, scroll: 1 });
    });
  }
  /** Rank kiyimi aurasi: tananing atrofidan (x, y — oyoq ostidagi nuqta) */
  aura(kind, x, y, dt) {
    const T = AURAS[kind]; if (!T) return;
    this.every(`au-${kind}`, T.rate, dt, () => {
      const a = rnd(0, 6.28), r = rnd(0.25, 0.45);
      this.spawn({ x: x + cos(a) * r, y: y + rnd(0.2, 1.7), z: sin(a) * r * 0.6 + 0.1, vx: T.drift ? rnd(1, 2.5) * (random() < 0.5 ? -1 : 1) : rnd(-0.2, 0.2), vy: T.vy + rnd(-0.2, 0.3), vz: rnd(0.2, 0.8), g: T.g || 0, drag: 1.4, life: rnd(0.5, 0.9) * (T.life || 1), size: rnd(T.size[0], T.size[1]), grow: T.grow || 0, c: T.c[Math.floor(random() * T.c.length)], a: T.a ?? 1, add: T.add ?? 1, kind: T.kind, spin: T.spin ? rnd(-6, 6) : 0, scroll: 1 });
    });
  }
  /** Premium effekt: sakrashda (land: false) yoki qo'nishda (land: true) */
  fx(kind, x, y, land) {
    const F = FX[kind]; if (!F) return;
    if (kind === 'stars' && land) return;
    if (kind !== 'stars' && !land) { for (let i = 0; i < this.count(6); i++) this.spawn({ x: x + rnd(-0.2, 0.2), y: y + 0.1, z: rnd(-0.1, 0.2), vx: rnd(-0.6, 0.6), vy: rnd(1, 2.5), vz: 0, drag: 2, life: rnd(0.3, 0.5), size: rnd(0.1, 0.18), c: F.c[i % F.c.length], add: 1, kind: SPARK, scroll: 1 }); return; }
    const n = kind === 'stars' ? 16 : 20;
    for (let i = 0; i < this.count(n); i++) { const a = i / n * 6.28 + rnd(-0.1, 0.1), q = rnd(2, 4.5); this.spawn({ x, y: y + (land ? 0.15 : 0.5), z: 0, vx: cos(a) * q, vy: land ? rnd(0.5, 2) : rnd(1.5, 4), vz: sin(a) * q * 0.6, g: land ? 2 : 6, drag: 1.5, life: rnd(0.4, 0.75), size: rnd(0.1, 0.2), c: F.c[i % F.c.length], add: 1, kind: kind === 'thunder' ? SPARK : STAR, spin: rnd(-8, 8), scroll: 1 }); }
    if (F.ring) this.spawn({ x, y: y + 0.08, z: 0, life: 0.45, size: 0.6, grow: 8, c: F.ring, a: 0.85, kind: RING, scroll: 1 });
  }
  /** Premium qalqon dizayni (0 — asl naqsh) */
  shieldStyle(n) { this.shieldU.uStyle.value = n | 0; }
  /** Kosmetika: har qadamda oyoq ostidan chiqadigan iz */
  step(kind, x, y) {
    const S = STEPS[kind]; if (!S) return;
    for (let i = 0; i < this.count(S.n); i++) this.spawn({ x: x + rnd(-0.22, 0.22), y: y + 0.06, z: rnd(-0.15, 0.25), vx: rnd(-1, 1) * S.v, vy: rnd(0.6, 1.6) * S.v, vz: rnd(-0.4, 0.4), g: S.g || 0, drag: 2, life: rnd(0.35, 0.6) * (S.life || 1), size: rnd(S.size[0], S.size[1]), grow: S.grow || 0, c: S.c[i % S.c.length], a: S.a ?? 1, add: S.add ?? 1, kind: S.kind, spin: rnd(-8, 8), scroll: 1 });
  }

  dizzy(x, y, z, t) { for (let i = 0; i < 4; i++) { const a = t * 5 + i * PI / 2; this.spawn({ x: x + cos(a) * 0.42, y: y + sin(a * 2) * 0.05, z: z + sin(a) * 0.42, life: 0.05, size: 0.24, c: [1, 0.85, 0.25], add: 0.35, kind: SPARK, rot: t * 4, scroll: 0 }); } }

  jetFlame(dt, x, y, z) {
    this.every('jet', 70, dt, () => { const s = random() < 0.5 ? -1 : 1; this.spawn({ x: x + s * 0.14, y, z, vx: rnd(-0.4, 0.4), vy: rnd(-5, -3), vz: rnd(3, 6), drag: 1.5, life: rnd(0.16, 0.34), size: rnd(0.24, 0.42), grow: -0.6, c: random() < 0.5 ? [1, 0.62, 0.18] : [1, 0.86, 0.4], a: 0.9, scroll: 0 }); });
    this.every('smoke', 16, dt, () => this.spawn({ x: x + rnd(-0.15, 0.15), y: y - 0.3, z: z + 0.4, vy: rnd(-2.4, -1), vz: rnd(2, 5), drag: 1, life: rnd(0.6, 1), size: 0.35, grow: 1.4, c: [0.92, 0.94, 1], a: 0.28, add: 0, scroll: 0 }));
  }

  /** Chaqmoq paytida: gavda atrofida yorug'lik, elektr yoylari va orqaga uchuvchi uchqunlar */
  lightning(dt, h, k, low) {
    const cy = h.y + (low ? 0.55 : 0.95);
    this.spawn({ x: h.x, y: cy, z: 0.1, life: 0.05, size: 2.8 + 0.4 * sin(U.time.value * 31), c: [0.35, 0.75, 1], a: 0.28 * k, kind: SOFT, scroll: 0 });
    this.every('zap', 46 * k, dt, () => { const a = rnd(0, 6.28); this.spawn({ x: h.x + cos(a) * rnd(0.2, 0.6), y: cy + rnd(-0.8, 0.9), z: sin(a) * 0.4, vx: rnd(-1.5, 1.5), vy: rnd(-0.5, 1.5), vz: rnd(4, 9), drag: 2, life: rnd(0.15, 0.35), size: rnd(0.12, 0.26), c: random() < 0.6 ? [0.6, 0.92, 1] : [1, 0.95, 0.55], kind: SPARK, spin: 9, scroll: 0 }); });
    this.arcT -= dt;
    if (this.arcT <= 0) {
      this.arcT = 0.05; const P = this.arcPos, S = this.arcSeg; let n = 0;
      for (let i = 0; i < this.arcN; i++) {
        const a0 = rnd(0, 6.28), a1 = a0 + rnd(-1.6, 1.6), y0 = cy + rnd(-0.9, 0.9), y1 = cy + rnd(-0.9, 0.9), r0 = rnd(0.25, 0.55), r1 = rnd(0.35, 0.75);
        let px = h.x + cos(a0) * r0, py = y0, pz = sin(a0) * r0 * 0.7;
        for (let j = 1; j <= S; j++) {
          const f = j / S, a = a0 + (a1 - a0) * f, r = r0 + (r1 - r0) * f, j2 = j < S ? 0.12 : 0;
          const x = h.x + cos(a) * r + rnd(-j2, j2), y = y0 + (y1 - y0) * f + rnd(-j2, j2), z = sin(a) * r * 0.7 + rnd(-j2, j2);
          P[n++] = px; P[n++] = py; P[n++] = pz; P[n++] = x; P[n++] = y; P[n++] = z; px = x; py = y; pz = z;
        }
      }
      this.arcs.geometry.attributes.position.needsUpdate = true;
    }
    this.arcs.visible = true; this.arcs.material.opacity = k * (0.55 + 0.45 * random());
  }

  /** st: { move (shu kadrda yo'l qancha siljidi), hero:{x,y,ground}, shield 0..1, warn, magnet, bolt 0..1, fast 0..1, mood } */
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

    if (st.shield && !this.shieldOn) this.shieldPop = 0; this.shieldOn = !!st.shield;
    const a = this.shieldU.uA; a.value += ((st.shield ? 1 : 0) - a.value) * (1 - exp(-9 * dt)); this.shield.visible = a.value > 0.02;
    if (this.shieldPop < 1) this.shieldPop = min(1, this.shieldPop + dt / 0.45);
    if (this.shield.visible) {
      // paydo bo'lishi: kichikdan kattalashib, biroz oshib ketib, joyiga tushadi
      const k = this.shieldPop, pop = k < 1 ? 0.35 + 0.65 * (1 - (1 - k) ** 3) + 0.18 * sin(k * PI) : 1;
      this.shield.position.set(h.x, h.y + (st.low ? 0.6 : 0.95), 0); this.shield.scale.setScalar(pop * (0.86 + 0.14 * a.value) * (1 + 0.015 * sin(U.time.value * 5))); this.shieldU.uWarn.value = st.warn ? 1 : 0;
    }

    if (st.magnet) { this.every('mag', 5, dt, () => this.spawn({ x: h.x, y: h.y + 0.95, z: 0, life: 0.5, size: 3.6, grow: -5.4, c: [1, 0.35, 0.3], a: 0.5, kind: RING, scroll: 0 })); this.every('mag2', 14, dt, () => { const q = rnd(0, 6.28); this.spawn({ x: h.x + cos(q) * 0.9, y: h.y + 0.95 + sin(q) * 0.9, z: 0, vx: -cos(q) * 2, vy: -sin(q) * 2, life: 0.35, size: 0.2, c: random() < 0.5 ? [1, 0.4, 0.35] : [0.4, 0.65, 1], kind: SPARK, scroll: 0 }); }); }
    if (st.bolt > 0.02) this.lightning(dt, h, st.bolt, st.low); else if (this.arcs.visible) this.arcs.visible = false;
    const fx = st.fx || {}, cy = h.y + (st.low ? 0.5 : 0.9) * (fx.small ? 0.5 : 1);
    if (fx.star) this.every('star', 30, dt, () => { const a = rnd(0, 6.28); this.spawn({ x: h.x + cos(a) * 0.5, y: cy + rnd(-0.7, 0.8), z: sin(a) * 0.4, vy: rnd(0.5, 1.8), vz: 3, life: rnd(0.35, 0.6), size: rnd(0.14, 0.26), c: RAINBOW[(random() * 6) | 0], kind: STAR, spin: 6, scroll: 0 }); });
    if (fx.ghost) this.every('ghost', 22, dt, () => this.spawn({ x: h.x + rnd(-0.4, 0.4), y: cy + rnd(-0.8, 0.7), z: rnd(-0.2, 0.4), vz: 2.5, drag: 1.5, life: rnd(0.4, 0.7), size: rnd(0.5, 0.9), grow: 0.8, c: [0.75, 0.85, 1], a: 0.28, add: 0.3, kind: SOFT, scroll: 0 }));
    if (fx.auto) this.every('auto', 4, dt, () => this.spawn({ x: h.x, y: h.ground + 0.1, z: 0, life: 0.6, size: 0.6, grow: 4, c: [0.3, 0.9, 1], a: 0.7, kind: RING, scroll: 0 }));
    if (fx.vacuum) this.every('vac', 40, dt, () => { const a = rnd(0, 6.28), r = rnd(1.5, 3); this.spawn({ x: h.x + cos(a) * r, y: cy + sin(a) * r * 0.6, z: -rnd(2, 8), vx: -cos(a) * r * 2.5, vy: -sin(a) * r * 1.5, vz: 6, life: 0.4, size: rnd(0.1, 0.2), c: [0.4, 1, 0.9], kind: SPARK, scroll: 0 }); });
    if (fx.jump) this.every('spring', 10, dt, () => this.spawn({ x: h.x + rnd(-0.3, 0.3), y: h.y + 0.1, z: 0.1, vy: -1, life: 0.35, size: rnd(0.1, 0.18), c: [0.35, 1, 0.5], kind: SPARK, scroll: 0.5 }));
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
