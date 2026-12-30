import * as THREE from 'three';
import { U, makeEnvironment } from './materials.js';
import { clamp, lerp } from '../config.js';
import { makeRng } from '../logic/rng.js';

// Kun vaqtlari va muhit kayfiyatlari. Ranglar silliq almashadi.
export const MOODS = {
  day:    { top: '#1f7fdc', mid: '#6fbdf0', hor: '#dff2f8', fog: '#cfe9f3', sun: '#fff0cf', sunI: 3.3, sky: '#cfe8ff', gnd: '#d8b888', hemi: 1.75, night: 0.0, lamp: 0.25, stars: 0, cloud: '#ffffff', cloudA: 0.95, hill: '#8fb0cc', city: '#a9c6d8', dir: [-0.55, 1, 0.5], disc: [-0.42, 0.5, -1], near: 70, far: 178 },
  noon:   { top: '#1a76d6', mid: '#58b4ee', hor: '#d3eefa', fog: '#c4e4f2', sun: '#fff8e6', sunI: 3.4, sky: '#d6ecff', gnd: '#b9bdb8', hemi: 1.85, night: 0.0, lamp: 0.2, stars: 0, cloud: '#ffffff', cloudA: 0.9, hill: '#86acd0', city: '#9dbdd4', dir: [0.5, 1.1, 0.45], disc: [0.4, 0.6, -1], near: 75, far: 182 },
  sunset: { top: '#31468f', mid: '#e8796a', hor: '#ffd089', fog: '#f7b98a', sun: '#ffb36b', sunI: 3.1, sky: '#ffc3ad', gnd: '#9c6a5e', hemi: 1.45, night: 0.55, lamp: 0.95, stars: 0.12, cloud: '#ffb0a0', cloudA: 0.95, hill: '#a56a83', city: '#c2766f', dir: [-0.9, 0.62, 0.5], disc: [0.12, 0.1, -1], near: 62, far: 172 },
  night:  { top: '#070d2b', mid: '#16245c', hor: '#3b4f94', fog: '#26356e', sun: '#a9c2ff', sunI: 1.5, sky: '#7d9bf0', gnd: '#4a4a76', hemi: 1.35, night: 1.0, lamp: 1.5, stars: 1, cloud: '#33457f', cloudA: 0.6, hill: '#1b2857', city: '#1f2d62', dir: [0.5, 1, 0.55], disc: [0.35, 0.42, -1], near: 55, far: 168 },
  dawn:   { top: '#3f86d8', mid: '#f3b3c4', hor: '#ffe9cc', fog: '#f7dccb', sun: '#ffe0b8', sunI: 3.1, sky: '#ffe3ea', gnd: '#a8b487', hemi: 1.7, night: 0.12, lamp: 0.55, stars: 0, cloud: '#fff1ee', cloudA: 1, hill: '#b295bd', city: '#cfa9b8', dir: [-0.75, 0.8, 0.5], disc: [-0.2, 0.16, -1], near: 70, far: 180 },
  metro:  { top: '#6a5638', mid: '#a98b5c', hor: '#e8cf9e', fog: '#d9bd8b', sun: '#fff0d2', sunI: 1.7, sky: '#fff3de', gnd: '#f0dcb8', hemi: 2.35, night: 0.9, lamp: 1.1, stars: 0, cloud: '#ffffff', cloudA: 0, hill: '#b39a6b', city: '#b39a6b', dir: [0.12, 1, 0.3], disc: [0, 1, 0], near: 40, far: 150 },
  metro2: { top: '#2f4f73', mid: '#5f8db5', hor: '#bfe0f2', fog: '#a7cbe2', sun: '#f1f8ff', sunI: 1.7, sky: '#eaf6ff', gnd: '#cfe2f0', hemi: 2.35, night: 0.9, lamp: 1.1, stars: 0, cloud: '#ffffff', cloudA: 0, hill: '#7fa3bd', city: '#7fa3bd', dir: [-0.12, 1, 0.3], disc: [0, 1, 0], near: 40, far: 150 },
};
const COLS = ['top', 'mid', 'hor', 'fog', 'sun', 'sky', 'gnd', 'cloud', 'hill', 'city'];
const NUMS = ['sunI', 'hemi', 'night', 'lamp', 'stars', 'cloudA', 'near', 'far'];

// Osmon ranglari ekran ranglarida (sRGB) hisoblanadi, tuman bilan aynan mos tushishi uchun
const raw = (hex) => { const c = new THREE.Color(); c.setStyle(hex, THREE.LinearSRGBColorSpace); return c; };
for (const k in MOODS) {
  const m = MOODS[k];
  for (const c of COLS) m[c] = c === 'sun' || c === 'sky' || c === 'gnd' ? new THREE.Color(m[c]) : raw(m[c]);
  m.dir = new THREE.Vector3(...m.dir).normalize(); m.disc = new THREE.Vector3(...m.disc).normalize();
}

export const QUALITY = {
  low:    { label: 'low',    ratio: 1.0,  shadow: 0,    envShadow: false, particles: 0.5, atlas: 256, shiny: false },
  medium: { label: 'medium', ratio: 1.5,  shadow: 1024, envShadow: false, particles: 0.8, atlas: 512, shiny: true },
  high:   { label: 'high',   ratio: 2.0,  shadow: 2048, envShadow: true,  particles: 1,   atlas: 512, shiny: true },
};

const SHADOW_W = 15, SHADOW_L = 46;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xffffff, 60, 180);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.3, 420);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    const cam = this.sun.shadow.camera;
    cam.left = -SHADOW_W; cam.right = SHADOW_W; cam.top = SHADOW_L * 0.5; cam.bottom = -SHADOW_L * 0.5; cam.near = 1; cam.far = 130;
    cam.up.set(0, 0, -1);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 2.4;
    this.env = makeEnvironment(r); this.scene.environment = this.env; this.scene.environmentIntensity = 0.55;

    this.mood = {}; for (const k of COLS) this.mood[k] = MOODS.day[k].clone(); for (const k of NUMS) this.mood[k] = MOODS.day[k];
    this.mood.dir = MOODS.day.dir.clone(); this.mood.disc = MOODS.day.disc.clone();
    this.target = 'day';
    this.buildSky();
    this.quality = null; this.scale = 1;
    this.applyMood();
  }

  setQuality(name) {
    const q = QUALITY[name]; this.quality = q;
    const on = q.shadow > 0;
    this.sun.castShadow = on;
    if (on && this.sun.shadow.mapSize.width !== q.shadow) {
      this.sun.shadow.mapSize.set(q.shadow, q.shadow);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
    this.scale = 1;
    this.resize();
  }

  /** Tezlik tushsa, tasvir aniqligi biroz pasaytiriladi — o'yin silliq qoladi */
  setScale(s) { s = clamp(s, 0.55, 1); if (Math.abs(s - this.scale) > 0.01) { this.scale = s; this.resize(); } }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || innerWidth), h = Math.max(1, this.canvas.clientHeight || innerHeight);
    const max = this.quality ? this.quality.ratio : 1.5;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, max) * this.scale);
    this.renderer.setSize(w, h, false);
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    // Tik ekranda kengroq burchak: uch yo'lak ham sig'adi
    this.baseFov = lerp(66, 50, clamp((this.aspect - 0.5) / 1.1, 0, 1));
    this.camera.updateProjectionMatrix();
  }

  // ---------- Osmon ----------

  buildSky() {
    const uni = this.skyU = {
      uTop: { value: this.mood.top }, uMid: { value: this.mood.mid }, uHor: { value: this.mood.hor }, uFog: { value: this.mood.fog },
      uCloud: { value: this.mood.cloud }, uCloudA: { value: 1 }, uHill: { value: this.mood.hill }, uCity: { value: this.mood.city },
      uSun: { value: this.mood.disc }, uSunC: { value: new THREE.Color() }, uStars: { value: 0 }, uTime: U.time, uNight: U.night,
      uTex: { value: cloudTexture() }, uLine: { value: skylineTexture() }, uTurn: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHor, uFog, uCloud, uHill, uCity, uSun, uSunC; uniform float uCloudA, uStars, uTime, uNight, uTurn;
        uniform sampler2D uTex, uLine; varying vec3 vD;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vD); float h = d.y + 0.105;
          vec3 c = mix(uHor, uMid, smoothstep(0.02, 0.26, h)); c = mix(c, uTop, smoothstep(0.2, 0.85, h));
          float a = atan(d.x, -d.z) / 6.2831853 + uTurn;
          float sd = max(dot(d, normalize(uSun)), 0.0);
          c += uSunC * (pow(sd, 900.0) * 1.4 + pow(sd, 90.0) * 0.22 + pow(sd, 14.0) * 0.1);
          if (uStars > 0.01) { vec2 g = vec2(a * 260.0, d.y * 95.0), id = floor(g); float r = hash(id); vec2 q = fract(g) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.6; c += uStars * step(0.9, r) * smoothstep(0.16, 0.0, length(q)) * (0.55 + 0.45 * sin(uTime * 2.0 + r * 90.0)) * smoothstep(0.1, 0.35, h); }
          vec4 k = texture2D(uTex, vec2(a * 4.0 + uTime * 0.0022, clamp((h - 0.09) / 0.42, 0.0, 1.0)));
          vec3 cc = mix(uCloud * 0.84 + uMid * 0.12, uCloud, k.g); c = mix(c, cc, k.a * uCloudA * smoothstep(0.52, 0.36, h));
          vec4 m = texture2D(uLine, vec2(a * 3.0, clamp(h / 0.2, 0.002, 0.998)));
          float haze = smoothstep(0.13, 0.0, h);
          c = mix(c, mix(mix(uHill, vec3(1.0), m.b * 0.55 * (1.0 - uNight * 0.7)), uHor, haze * 0.75), m.r);
          vec3 cy = mix(uCity, uHor, haze * 0.65); cy += vec3(1.0, 0.72, 0.35) * (1.0 - m.a) * uNight * 0.8; c = mix(c, cy, m.g);
          c = mix(c, uFog, smoothstep(0.045, -0.01, h));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
    this.sky.frustumCulled = false; this.sky.renderOrder = 50;
    this.scene.add(this.sky);
  }

  /** Kayfiyatni silliq almashtirish. instant — darhol */
  setMood(name, instant) { this.target = name; if (instant) this.blend(1); }

  blend(a) {
    const t = MOODS[this.target], m = this.mood;
    for (const k of COLS) m[k].lerp(t[k], a);
    for (const k of NUMS) m[k] += (t[k] - m[k]) * a;
    m.dir.lerp(t.dir, a).normalize(); m.disc.lerp(t.disc, a).normalize();
  }

  applyMood() {
    const m = this.mood;
    this.scene.fog.color.copy(m.fog).convertSRGBToLinear(); this.scene.fog.near = m.near; this.scene.fog.far = m.far;
    this.sun.color.copy(m.sun); this.sun.intensity = m.sunI;
    this.hemi.color.copy(m.sky); this.hemi.groundColor.copy(m.gnd); this.hemi.intensity = m.hemi;
    U.night.value = m.night; U.lamp.value = m.lamp;
    U.rim.value.copy(m.sky);
    this.skyU.uStars.value = m.stars; this.skyU.uCloudA.value = m.cloudA;
    this.skyU.uSunC.value.copy(m.sun).convertLinearToSRGB();
    this.scene.environmentIntensity = 0.3 + 0.3 * (1 - m.night);
  }

  update(dt, dist, rate = 1.1) {
    U.time.value += dt;
    this.blend(1 - Math.exp(-dt * rate));
    this.applyMood();
    // Soya kamerasi dunyo bilan birga teksellarga "mixlanadi": soyalar titramaydi
    const d = this.mood.dir, s = this.sun, q = this.quality;
    let off = 0;
    if (q && q.shadow) { const texel = SHADOW_L / q.shadow, c = Math.sqrt(1 - d.z * d.z) || 1; off = dist % (texel / c); }
    s.target.position.set(0, 0, -SHADOW_L * 0.36 + off);
    s.position.copy(s.target.position).addScaledVector(d, 60);
    s.target.updateMatrixWorld();
  }

  render() { this.renderer.info.reset(); this.renderer.render(this.scene, this.camera); }
}

function cloudTexture() {
  const W = 1024, H = 256, k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d'), r = makeRng(5);
  const puff = (x, y, q, top) => { for (const ox of [-W, 0, W]) { const g = c.createRadialGradient(x + ox, y, q * 0.2, x + ox, y, q); g.addColorStop(0, `rgba(${top},${top},${top},.95)`); g.addColorStop(0.7, `rgba(${top},${top},${top},.75)`); g.addColorStop(1, `rgba(${top},${top},${top},0)`); c.fillStyle = g; c.fillRect(x + ox - q, y - q, q * 2, q * 2); } };
  for (let i = 0; i < 9; i++) {
    const x = r.range(0, W), y = r.range(70, 200), s = r.range(0.6, 1.35), n = r.int(5, 9);
    for (const [dy, v] of [[7, 150], [0, 255]]) for (let j = 0; j < n; j++) { const u = j / (n - 1) * 2 - 1; puff(x + u * 74 * s, y + dy * s - (1 - u * u) * 16 * s * ((j * 7 % 3) / 2 + 0.4), (13 + (1 - u * u) * 20) * s, v); }
  }
  const t = new THREE.CanvasTexture(k); t.wrapS = THREE.RepeatWrapping; t.premultiplyAlpha = false; return t;
}

/** Ufq: qorli tog'lar (R, B — qor), shahar siluetti (G), derazalar chiroqlari (A) */
function skylineTexture() {
  const W = 2048, H = 256, r = makeRng(21), mk = () => { const k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return c; };
  const hill = mk(), snow = mk(), city = mk(), lights = mk();
  const ridge = (x, seed, a) => { let y = 0; for (let k = 1; k <= 6; k++) y += Math.abs(Math.sin((x / W) * Math.PI * 2 * (k * 2 + seed) / 2 * 2 + k * seed * 1.7)) / (k * 0.9); return y * a; };
  hill.fillStyle = '#fff'; snow.fillStyle = '#fff';
  for (let x = 0; x < W; x++) {
    const h = 60 + ridge(x, 3, 34) + 5 * Math.sin(x * 0.21) + 3 * Math.sin(x * 0.47);
    hill.fillRect(x, H - h, 1, h);
    const line = 104 + 11 * Math.sin(x * 0.09) + 8 * Math.sin(x * 0.23 + 1); if (h > line) snow.fillRect(x, H - h, 1, h - line);
  }
  city.fillStyle = '#fff'; lights.fillStyle = '#fff';
  const box = (x, w, h) => { city.fillRect(x, H - h, w, h); for (let y = H - h + 5; y < H - 24; y += 6) for (let i = x + 3; i < x + w - 3; i += 5) if (r.chance(0.3)) lights.fillRect(i, y, 2.4, 3); };
  for (let x = 0; x < W;) { const w = r.range(18, 46), h = r.range(38, 82) * (r.chance(0.12) ? 1.4 : 1); box(x, w, h); x += w * r.range(0.75, 1.15); }
  const dome = (x, q, base) => { city.fillRect(x - q, H - base, q * 2, base); city.beginPath(); city.ellipse(x, H - base, q, q * 1.15, 0, Math.PI, 0); city.fill(); city.fillRect(x - 1.5, H - base - q * 1.6, 3, q * 0.6); };
  for (const [x, q, b] of [[180, 24, 48], [240, 15, 44], [760, 30, 46], [1240, 20, 50], [1290, 13, 46], [1770, 27, 46]]) dome(x, q, b);
  for (const [x, h] of [[140, 112], [292, 104], [712, 118], [1335, 110], [1830, 108]]) { city.beginPath(); city.moveTo(x - 7, H); city.lineTo(x - 4, H - h); city.lineTo(x + 4, H - h); city.lineTo(x + 7, H); city.fill(); city.fillRect(x - 6, H - h, 12, 5); city.beginPath(); city.arc(x, H - h, 4.5, Math.PI, 0); city.fill(); }
  // Teleminora
  for (const x of [500, 1530]) { city.beginPath(); city.moveTo(x - 24, H); city.lineTo(x - 3.5, H - 118); city.lineTo(x - 1.6, H - 232); city.lineTo(x + 1.6, H - 232); city.lineTo(x + 3.5, H - 118); city.lineTo(x + 24, H); city.lineTo(x + 12, H); city.lineTo(x, H - 88); city.lineTo(x - 12, H); city.fill(); for (const [y, q] of [[96, 13], [104, 10], [150, 8]]) city.fillRect(x - q, H - y, q * 2, 6); }
  const a = hill.getImageData(0, 0, W, H).data, b = snow.getImageData(0, 0, W, H).data, c = city.getImageData(0, 0, W, H).data, d = lights.getImageData(0, 0, W, H).data;
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, t = (y * W + x) * 4; out[t] = a[s]; out[t + 1] = c[s]; out[t + 2] = b[s]; out[t + 3] = 255 - d[s]; }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
