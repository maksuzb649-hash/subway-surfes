import * as THREE from 'three';
import { U, makeEnvironment } from './materials.js';
import { blank, mixInto, dampInto } from './atmosphere.js';
import { clamp, lerp } from '../config.js';
import { makeRng } from '../logic/rng.js';

// ratio — kanvas aniqligi (qurilma piksel zichligi bilan, ko'pi bilan shuncha). Telefon ekranlari 2,6–3 zichlikda:
// past darajada ham tasvir kamida 1,75 zichlikda chiziladi, aks holda manzara xira va katakli ko'rinadi.
export const QUALITY = {
  low:    { label: 'low',    ratio: 1.75, shadow: 0,    envShadow: false, particles: 0.5, atlas: 384, aniso: 4,  shiny: false, pbr: false, npc: 0.5, detail: 60 },
  medium: { label: 'medium', ratio: 2.25, shadow: 1024, envShadow: false, particles: 0.8, atlas: 512, aniso: 8,  shiny: true,  pbr: true,  npc: 0.8, detail: 90 },
  high:   { label: 'high',   ratio: 3,    shadow: 2048, envShadow: true,  particles: 1,   atlas: 512, aniso: 16, shiny: true,  pbr: true,  npc: 1,   detail: 120 },
};
/** Tezlik uchun aniqlik shundan pastga tushirilmaydi (qurilmaning o'z zichligidan oshmagan holda) */
const MIN_RATIO = 1.5, MIN_SCALE = 0.85;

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

    // Hozirgi va maqsad holat: viloyatlar orasida (va tunnelga kirganda) silliq almashadi
    this.mood = blank(); this.goal = blank(); this.tmp = blank();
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

  /** Tezlik tushsa, tasvir aniqligi ozgina (ko'pi bilan 15 %) pasaytiriladi; asosiy tejash sifat darajasi orqali */
  setScale(s) { s = clamp(s, MIN_SCALE, 1); if (Math.abs(s - this.scale) > 0.01) { this.scale = s; this.resize(); } }

  /** Teksturalarni qiya burchakda ham tiniq ko'rsatish darajasi (anizotrop filtr) */
  aniso(q = this.quality) { return Math.max(1, Math.min(q ? q.aniso : 8, this.renderer.capabilities.getMaxAnisotropy())); }

  /** O'lcham keyingi chizishdan oldin almashadi: aks holda kanvas bir kadrga bo'sh qolardi */
  resize() { this.dirty = true; if (!this.quality) this.applySize(); }

  applySize() {
    this.dirty = false;
    const w = Math.max(1, this.canvas.clientWidth || innerWidth), h = Math.max(1, this.canvas.clientHeight || innerHeight);
    const dpr = devicePixelRatio || 1, max = this.quality ? this.quality.ratio : 2;
    this.renderer.setPixelRatio(Math.max(Math.min(dpr, MIN_RATIO), Math.min(dpr, max) * this.scale));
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
      uTex: { value: cloudTexture() }, uLine: { value: null }, uLineB: { value: null }, uLineMix: { value: 0 }, uTurn: { value: 0 }, uSnow: { value: this.mood.snow }, uHaze: { value: 0.5 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHor, uFog, uCloud, uHill, uCity, uSun, uSunC, uSnow; uniform float uCloudA, uStars, uTime, uNight, uTurn, uLineMix, uHaze;
        uniform sampler2D uTex, uLine, uLineB; varying vec3 vD;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vD); float h = d.y + 0.105;
          vec3 c = mix(uHor, uMid, smoothstep(0.02, 0.26, h)); c = mix(c, uTop, smoothstep(0.2, 0.85, h));
          float a = atan(d.x, -d.z) / 6.2831853 + uTurn;
          float sd = max(dot(d, normalize(uSun)), 0.0);
          c += uSunC * (pow(sd, 900.0) * 1.4 + pow(sd, 90.0) * 0.22 + pow(sd, 14.0) * 0.1 + pow(sd, 4.0) * 0.08 * smoothstep(0.35, 0.0, h));
          if (uStars > 0.01) { vec2 g = vec2(a * 260.0, d.y * 95.0), id = floor(g); float r = hash(id); vec2 q = fract(g) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.6; c += uStars * step(0.9, r) * smoothstep(0.16, 0.0, length(q)) * (0.55 + 0.45 * sin(uTime * 2.0 + r * 90.0)) * smoothstep(0.1, 0.35, h); }
          vec4 k = texture2D(uTex, vec2(a * 4.0 + uTime * 0.0035, clamp((h - 0.09) / 0.42, 0.0, 1.0)));
          vec3 cc = mix(uCloud * 0.8 + uMid * 0.16, uCloud, k.g); cc += uSunC * pow(sd, 6.0) * 0.25 * k.g;
          c = mix(c, cc, k.a * uCloudA * smoothstep(0.52, 0.36, h));
          vec4 k2 = texture2D(uTex, vec2(a * 2.0 - uTime * 0.0012 + 0.37, clamp((h - 0.3) / 0.5, 0.0, 1.0)));
          c = mix(c, uCloud, k2.a * uCloudA * 0.35 * smoothstep(0.85, 0.5, h) * smoothstep(0.3, 0.45, h));
          vec2 lu = vec2(a * 3.0, clamp(h / 0.2, 0.002, 0.998));
          vec4 m = mix(texture2D(uLine, lu), texture2D(uLineB, lu), uLineMix);
          float haze = smoothstep(0.13, 0.0, h) * (0.55 + uHaze * 0.5);
          c = mix(c, mix(mix(uHill, uSnow, m.b * 0.85 * (1.0 - uNight * 0.6)), uHor, haze * 0.75), m.r);
          vec3 cy = mix(uCity, uHor, haze * 0.65); cy += vec3(1.0, 0.72, 0.35) * (1.0 - m.a) * uNight * 0.8; c = mix(c, cy, m.g);
          c = mix(c, uFog, smoothstep(0.045, -0.01, h));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
    this.sky.frustumCulled = false; this.sky.renderOrder = 50;
    this.scene.add(this.sky);
  }

  /**
   * Maqsad holat: A va B viloyatlar orasida w ulushda, ustidan tunnel yorug'ligi T (tw ulushda).
   * instant — darhol (menyu, qayta boshlash)
   */
  setAtmo(A, B, w, T, tw, instant, weather, speed = 13) {
    const g = mixInto(this.goal, A, B || A, B ? w : 0);
    weather?.apply(g, speed); this.weather = weather;               // ob-havo tunnel ichiga kirmaydi
    if (T && tw > 0) mixInto(g, g, T, tw);
    if (instant) { mixInto(this.mood, g, g, 0); this.applyMood(); }
  }

  /** Ufq manzarasi: ikki viloyat orasida aralashadi */
  setSkyline(a, b, t) { const u = this.skyU; u.uLine.value = a; u.uLineB.value = b || a; u.uLineMix.value = b ? t : 0; }
  setEnv(tex) { if (tex && this.scene.environment !== tex) this.scene.environment = tex; }

  applyMood() {
    const m = this.mood;
    this.scene.fog.color.copy(m.fog).convertSRGBToLinear(); this.scene.fog.near = m.near; this.scene.fog.far = m.far;
    const fl = this.weather?.flash || 0;                            // momaqaldiroq chaqnashi: yorug'lik bir lahzaga oshadi
    this.sun.color.copy(m.sun); this.sun.intensity = m.sunI + fl * 2.2;
    this.hemi.color.copy(m.sky); this.hemi.groundColor.copy(m.gnd); this.hemi.intensity = m.hemi + fl * 2.6;
    U.night.value = m.night; U.lamp.value = m.lamp;
    U.rim.value.copy(m.sky);
    this.skyU.uStars.value = m.stars; this.skyU.uCloudA.value = m.cloudA;
    this.skyU.uSunC.value.copy(m.sun).convertLinearToSRGB(); this.skyU.uHaze.value = m.haze;
    this.scene.environmentIntensity = m.envI * (0.55 + 0.45 * (1 - m.night));
  }

  update(dt, dist, rate = 1.1) {
    U.time.value += dt;
    dampInto(this.mood, this.goal, 1 - Math.exp(-dt * rate));
    this.applyMood();
    // Soya kamerasi dunyo bilan birga teksellarga "mixlanadi": soyalar titramaydi
    const d = this.mood.dir, s = this.sun, q = this.quality;
    let off = 0;
    if (q && q.shadow) { const texel = SHADOW_L / q.shadow, c = Math.sqrt(1 - d.z * d.z) || 1; off = dist % (texel / c); }
    s.target.position.set(0, 0, -SHADOW_L * 0.36 + off);
    s.position.copy(s.target.position).addScaledVector(d, 60);
    s.target.updateMatrixWorld();
  }

  render() { if (window.__norender) return; if (this.dirty) this.applySize(); this.renderer.info.reset(); this.renderer.render(this.scene, this.camera); }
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
