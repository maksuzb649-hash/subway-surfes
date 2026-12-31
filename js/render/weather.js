import * as THREE from 'three';
import { prep } from './atmosphere.js';
import { makeRng } from '../logic/rng.js';

// Ob-havo: yomg'ir, qor, tuman, tun, qum bo'roni, momaqaldiroq va kun davomida quyosh botishi.
// Hammasi viloyat holatining ustiga qo'yiladi (tunnel ichida ta'sir qilmaydi) va silliq kirib-chiqadi.
// Adolat: tuman hech qachon yo'lni yaqindan yopmaydi — ko'rinish masofasi kamida tezlik × 3,8 s (to'siq yaqinlashishidan
// ancha oldin ko'rinadi), tunda yo'l yoritilgan bo'lib qoladi (yorug'lik juda pasaymaydi).

const SEE = 3.8;                                       // s: tuman ichida to'siq kamida shuncha oldin ko'rinadi

// c — ranglar (yo'nalish bo'yicha aralashadi), k — ko'paytmalar, set — mutlaq qiymatlar, fog — [yaqin, uzoq] (m)
const LOOKS = {
  rain:   { c: { fog: '#98a8b5', top: '#4f6173', mid: '#7b8b99', hor: '#b4bfc8', sun: '#d5dde4', sky: '#aebbc6', gnd: '#7d858c', cloud: '#c0c7cd' }, k: { sunI: 0.35, hemi: 0.8 }, set: { cloudA: 1, haze: 1 }, fog: [40, 150], parts: 'rain' },
  storm:  { c: { fog: '#6d7884', top: '#222c38', mid: '#46525e', hor: '#808b95', sun: '#c0c9d2', sky: '#8a96a1', gnd: '#5d646b', cloud: '#8e969d' }, k: { sunI: 0.22, hemi: 0.68 }, set: { cloudA: 1, haze: 1, lamp: 0.8 }, fog: [32, 130], parts: 'storm' },
  snow:   { c: { fog: '#e3ebf2', top: '#9fb3c6', mid: '#c7d5e2', hor: '#eef3f7', sun: '#f4f7fb', sky: '#e8eef5', gnd: '#eef2f6', cloud: '#f2f5f8' }, k: { sunI: 0.6 }, set: { cloudA: 1, haze: 1 }, fog: [38, 140], parts: 'snow' },
  fog:    { c: { fog: '#cfd7dd', top: '#a2afba', mid: '#c0cad1', hor: '#d9e0e5', sky: '#d9e0e6', cloud: '#e0e5e9' }, k: { sunI: 0.45, hemi: 0.92 }, set: { haze: 1 }, fog: [16, 95], parts: null },
  sand:   { c: { fog: '#d1a066', top: '#a87a4a', mid: '#c4925c', hor: '#e2bb84', sun: '#ffc98a', sky: '#ecc796', gnd: '#d9a874', cloud: '#e2bd8e' }, k: { sunI: 0.5, hemi: 0.9 }, set: { haze: 1, cloudA: 0.2 }, fog: [22, 105], parts: 'sand' },
  night:  { c: { fog: '#1d2a44', top: '#06101f', mid: '#13223d', hor: '#2c3e5e', sun: '#9fb8ff', sky: '#5d75a8', gnd: '#4a4a5c', cloud: '#3a4660' }, k: { sunI: 0.22, hemi: 0.78 }, set: { night: 0.85, lamp: 1.25, stars: 1, cloudA: 0.25, haze: 0.4 }, fog: [55, 165], parts: null },
  sunset: { c: { fog: '#f2b48a', top: '#4b5b9a', mid: '#e7926e', hor: '#ffc98a', sun: '#ffb070', sky: '#ffcfa8', cloud: '#ffc9a0' }, k: { sunI: 0.75 }, set: { night: 0.25, lamp: 0.7, haze: 0.9 }, fog: null, parts: null },
  dusk:   { c: { fog: '#5b5a7e', top: '#141c3d', mid: '#3c3f70', hor: '#d98a72', sun: '#ffb08a', sky: '#8a8fc0', cloud: '#7a7ca8' }, k: { sunI: 0.35, hemi: 0.85 }, set: { night: 0.6, lamp: 1.05, stars: 0.6, haze: 0.6 }, fog: null, parts: null },
};
for (const k in LOOKS) LOOKS[k].p = prep(LOOKS[k].c);

/** Kun davomi: o'yin vaqti bo'yicha 7 daqiqalik aylana — kun → quyosh botishi → oqshom → tong → kun */
export const DAY = 420;
export function dayPhase(t) {
  const f = (t / DAY) % 1, bump = (a, b, c) => (f <= a || f >= c ? 0 : f < b ? (f - a) / (b - a) : (c - f) / (c - b));
  const ease = (x) => x * x * (3 - 2 * x);
  return { sunset: ease(Math.max(bump(0.48, 0.6, 0.72), bump(0.86, 0.93, 1.0) * 0.8)), dusk: ease(bump(0.6, 0.74, 0.88)) };
}

/** Bitta ob-havo ko'rinishini maqsad holatga qo'yadi */
function lay(g, L, w, speed) {
  if (w <= 0.001) return;
  for (const k in L.c) g[k].lerp(L.p[k], w);
  for (const k in L.k) g[k] *= 1 + (L.k[k] - 1) * w;
  for (const k in L.set) g[k] += (L.set[k] - g[k]) * w;
  if (L.fog) {
    const far = Math.max(L.fog[1], speed * SEE), near = Math.min(L.fog[0], far - 40);
    g.near += (near - g.near) * w; g.far += (Math.min(g.far, far) - g.far) * w;
  }
}

const N = { rain: 900, storm: 1300, snow: 800, sand: 1000 };

export class Weather {
  constructor(scene, quality = 1) {
    this.scene = scene; this.q = quality; this.kind = null; this.goal = null; this.w = 0; this.flash = 0; this.next = 4; this.rng = makeRng(77);
    this.day = { sunset: 0, dusk: 0 }; this.on = true;
    const n = Math.round(N.storm * quality);
    // yomg'ir: ingichka to'rtburchaklar (telefonning zich ekranida ham ko'rinadi); qor va qum: nuqtalar
    this.lineG = new THREE.BufferGeometry(); this.lineP = new Float32Array(n * 12); this.lineG.setAttribute('position', new THREE.BufferAttribute(this.lineP, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = new Uint32Array(n * 6); for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); this.lineG.setIndex(new THREE.BufferAttribute(idx, 1));
    this.lines = new THREE.Mesh(this.lineG, new THREE.MeshBasicMaterial({ color: 0xdfeaf5, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    const m = Math.round(Math.max(N.snow, N.sand) * quality);
    // qor va qum ham yumshoq dumaloq to'rtburchaklar: har qanday qurilmada bir xil o'lchamda ko'rinadi
    this.dotG = new THREE.BufferGeometry(); this.dotP = new Float32Array(m * 12); this.dotG.setAttribute('position', new THREE.BufferAttribute(this.dotP, 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(m * 8), id2 = new Uint32Array(m * 6);
    for (let i = 0; i < m; i++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); id2.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    this.dotG.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.dotG.setIndex(new THREE.BufferAttribute(id2, 1));
    this.dots = new THREE.Mesh(this.dotG, new THREE.MeshBasicMaterial({ color: 0xffffff, map: dotTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    this.seed = new Float32Array(Math.max(n, m) * 4);
    for (let i = 0; i < this.seed.length; i++) this.seed[i] = Math.random();
    for (const o of [this.lines, this.dots]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); }
    this.lineN = n; this.dotN = m;
  }

  /** Hozirgi ob-havo: kind — null yoki LOOKS kaliti */
  set(kind) { this.goal = kind || null; }
  reset() { this.goal = null; this.kind = null; this.w = 0; this.flash = 0; this.lines.visible = this.dots.visible = false; }

  /** Maqsad holatga qo'shadi (tunnel aralashuvidan oldin) */
  apply(g, speed) {
    if (!this.on) return;
    lay(g, LOOKS.sunset, this.day.sunset, speed); lay(g, LOOKS.dusk, this.day.dusk, speed);
    if (this.kind) lay(g, LOOKS[this.kind], this.w, speed);
  }

  /**
   * dt — kadr, move — dunyo siljishi (m), x — qahramon, tunnel — 0..1 (tunnel ichida yog'in ko'rinmaydi), time — o'yin vaqti
   * onThunder — momaqaldiroq ovozi uchun
   */
  update(dt, { move = 0, x = 0, tunnel = 0, time = 0, onThunder } = {}) {
    this.day = this.on ? dayPhase(time) : { sunset: 0, dusk: 0 };
    if (this.goal !== this.kind) { this.w -= dt / 1.4; if (this.w <= 0) { this.w = 0; this.kind = this.goal; } }
    else if (this.kind) this.w = Math.min(1, this.w + dt / 2.2);
    // momaqaldiroq: chaqnash va biroz keyin gumburlash
    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (this.kind === 'storm' && this.w > 0.6 && tunnel < 0.5) {
      this.next -= dt;
      if (this.next <= 0) { this.next = this.rng.range(3.5, 8); this.flash = 1; this.thunder = this.rng.range(0.3, 1.1); }
    }
    if (this.thunder > 0) { this.thunder -= dt; if (this.thunder <= 0) onThunder?.(); }
    const L = this.kind && LOOKS[this.kind], vis = this.w * (1 - tunnel);
    const lin = L && (L.parts === 'rain' || L.parts === 'storm'), dot = L && (L.parts === 'snow' || L.parts === 'sand');
    this.lines.visible = !!lin && vis > 0.02; this.dots.visible = !!dot && vis > 0.02;
    if (this.lines.visible) this.rain(dt, move, x, vis, L.parts === 'storm');
    if (this.dots.visible) this.flakes(dt, move, x, vis, L.parts === 'sand');
  }

  rain(dt, move, x0, vis, storm) {
    const n = Math.round((storm ? N.storm : N.rain) * this.q), P = this.lineP, S = this.seed, fall = storm ? 30 : 23, wind = storm ? 5 : 1.2;
    this.lines.material.opacity = (storm ? 0.55 : 0.45) * vis; this.lineG.setDrawRange(0, n * 6);
    const len = storm ? 1.15 : 0.9, hw = 0.016, zk = dt > 0 ? move / dt * 0.035 : 0;
    for (let i = 0; i < n; i++) {
      const j = i * 4; let y = S[j + 1] * 16 - ((this.t || 0) * fall + S[j + 2] * 16) % 16;
      if (y < 0) y += 16;
      const z = ((S[j + 3] * 48 + (this.zOff || 0)) % 48) - 42, x = x0 + (S[j] - 0.5) * (14 - z * 0.45) + wind * (y / fall), tx = x - wind * 0.04;
      const o = i * 12; P[o] = x - hw; P[o + 1] = y; P[o + 2] = z; P[o + 3] = x + hw; P[o + 4] = y; P[o + 5] = z;
      P[o + 6] = tx + hw; P[o + 7] = y + len; P[o + 8] = z - zk; P[o + 9] = tx - hw; P[o + 10] = y + len; P[o + 11] = z - zk;
    }
    this.t = (this.t || 0) + dt; this.zOff = ((this.zOff || 0) + move) % 48;
    this.lineG.attributes.position.needsUpdate = true;
  }

  flakes(dt, move, x0, vis, sand) {
    const n = Math.round((sand ? N.sand : N.snow) * this.q), P = this.dotP, S = this.seed, t = (this.t = (this.t || 0) + dt);
    this.zOff = ((this.zOff || 0) + move) % 48;
    const m = this.dots.material; m.opacity = (sand ? 0.8 : 0.95) * vis; m.color.set(sand ? 0xd9a86a : 0xffffff);
    this.dotG.setDrawRange(0, n * 6);
    const hw = sand ? 0.05 : 0.055, hh = sand ? 0.018 : 0.055;
    for (let i = 0; i < n; i++) {
      const j = i * 4, o = i * 12, z = ((S[j + 3] * 48 + this.zOff) % 48) - 42; let x, y;
      if (sand) {                                          // qum: shamol bilan yon tomonga uchadi
        x = x0 + ((S[j] * 32 + t * (7 + S[j + 1] * 6)) % 32) - 16; y = S[j + 1] * 6 + Math.sin(t * 2 + S[j + 2] * 9) * 0.3;
      } else {                                             // qor: sekin tushadi va chayqaladi
        y = S[j + 1] * 14 - ((t * (1.2 + S[j + 2]) + S[j + 2] * 14) % 14); if (y < 0) y += 14;
        x = x0 + (S[j] - 0.5) * (12 - z * 0.4) + Math.sin(t * 1.3 + S[j + 3] * 12) * 0.5;
      }
      P[o] = x - hw; P[o + 1] = y - hh; P[o + 2] = z; P[o + 3] = x + hw; P[o + 4] = y - hh; P[o + 5] = z;
      P[o + 6] = x + hw; P[o + 7] = y + hh; P[o + 8] = z; P[o + 9] = x - hw; P[o + 10] = y + hh; P[o + 11] = z;
    }
    this.dotG.attributes.position.needsUpdate = true;
  }
}

function dotTexture() {
  const k = document.createElement('canvas'); k.width = k.height = 32; const c = k.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(k);
}
