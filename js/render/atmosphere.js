import * as THREE from 'three';
import { makeRng } from '../logic/rng.js';

// Viloyatlarning osmoni, quyoshi, tumani va ufqdagi manzarasi.
// Ranglar sRGB da yoziladi; osmon shaderi ularni to'g'ridan-to'g'ri ishlatadi (tuman bilan aynan mos bo'lishi uchun).

export const COLS = ['top', 'mid', 'hor', 'fog', 'sun', 'sky', 'gnd', 'cloud', 'hill', 'city', 'snow'];
export const NUMS = ['sunI', 'hemi', 'night', 'lamp', 'stars', 'cloudA', 'near', 'far', 'envI', 'haze'];
const LINEAR = new Set(['sun', 'sky', 'gnd']);          // yorug'lik ranglari chiziqli fazoga o'tkaziladi

const raw = (hex) => { const c = new THREE.Color(); c.setStyle(hex, THREE.LinearSRGBColorSpace); return c; };

export const BASE = {
  top: '#1f7fdc', mid: '#6fbdf0', hor: '#dff2f8', fog: '#cfe9f3', sun: '#fff0cf', sunI: 3.2, sky: '#cfe8ff', gnd: '#d8b888', hemi: 1.7,
  night: 0, lamp: 0.25, stars: 0, cloud: '#ffffff', cloudA: 0.9, hill: '#8fb0cc', city: '#a9c6d8', snow: '#ffffff',
  dir: [-0.55, 1, 0.5], disc: [-0.42, 0.5, -1], near: 70, far: 180, envI: 0.6, haze: 0.5,
};

/** Tunnel ichidagi yorug'lik: metro bekati, yopiq bozor/ravoq, tog' tunneli */
export const TUNNELS = {
  metro: { top: '#6a5638', mid: '#a98b5c', hor: '#e8cf9e', fog: '#d9bd8b', sun: '#fff0d2', sunI: 1.7, sky: '#fff3de', gnd: '#f0dcb8', hemi: 2.35, night: 0.9, lamp: 1.1, cloudA: 0, dir: [0.12, 1, 0.3], disc: [0, 1, 0], near: 40, far: 150, envI: 0.35 },
  hall: { top: '#5a4128', mid: '#9a7548', hor: '#e9c890', fog: '#c79e68', sun: '#ffe2b0', sunI: 1.5, sky: '#ffe6c0', gnd: '#d2a874', hemi: 2.1, night: 0.85, lamp: 1.15, cloudA: 0, dir: [0.2, 1, 0.25], disc: [0, 1, 0], near: 34, far: 140, envI: 0.3 },
  cave: { top: '#2e2c2a', mid: '#4a4540', hor: '#8a7f72', fog: '#5a524a', sun: '#ffd9a8', sunI: 1.2, sky: '#d8c8b0', gnd: '#6a5e52', hemi: 1.9, night: 1, lamp: 1.35, cloudA: 0, dir: [0.1, 1, 0.3], disc: [0, 1, 0], near: 26, far: 120, envI: 0.22 },
};

/** Satrlardan foydalanishga tayyor qiymatlar (ranglar, yo'nalishlar) */
export function prep(p) {
  const o = { ...BASE, ...p };
  for (const k of COLS) o[k] = LINEAR.has(k) ? new THREE.Color(o[k]) : raw(o[k]);
  o.dir = new THREE.Vector3(...o.dir).normalize(); o.disc = new THREE.Vector3(...o.disc).normalize();
  return o;
}
for (const k in TUNNELS) TUNNELS[k] = prep(TUNNELS[k]);

export function blank() { return prep({}); }

/** out = a·(1-t) + b·t */
export function mixInto(out, a, b, t) {
  for (const k of COLS) out[k].copy(a[k]).lerp(b[k], t);
  for (const k of NUMS) out[k] = a[k] + (b[k] - a[k]) * t;
  out.dir.copy(a.dir).lerp(b.dir, t).normalize(); out.disc.copy(a.disc).lerp(b.disc, t).normalize();
  return out;
}
export function dampInto(cur, tgt, k) {
  for (const c of COLS) cur[c].lerp(tgt[c], k);
  for (const n of NUMS) cur[n] += (tgt[n] - cur[n]) * k;
  cur.dir.lerp(tgt.dir, k).normalize(); cur.disc.lerp(tgt.disc, k).normalize();
}

// ---------- Ufq manzarasi: R — tog'lar, G — yaqin siluet (shahar, gumbazlar, daraxtlar), B — qor, A — chiroqlar ----------

export const SKY_W = 2048, SKY_H = 256;

/** paint(k) — k: { hill, snow, city, lights (2D kontekstlar), r, W, H, ...yordamchilar } */
export function skylineTexture(paint, seed = 21) { const it = skylineSteps(paint, seed); let s; do s = it.next(); while (!s.done); return s.value; }

/** Xuddi shu, lekin bo'laklab (kadrlar orasida): generator, oxirida tekstura qaytaradi */
export function* skylineSteps(paint, seed = 21) {
  const W = SKY_W, H = SKY_H, r = makeRng(seed);
  const mk = () => { const k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; return c; };
  const k = { hill: mk(), snow: mk(), city: mk(), lights: mk(), r, W, H };
  Object.assign(k, helpers(k));
  paint(k); yield;
  const a = k.hill.getImageData(0, 0, W, H).data; yield;
  const b = k.snow.getImageData(0, 0, W, H).data; yield;
  const c = k.city.getImageData(0, 0, W, H).data; yield;
  const d = k.lights.getImageData(0, 0, W, H).data; yield;
  const out = new Uint8Array(W * H * 4);
  for (let y0 = 0; y0 < H; y0 += 32) {
    for (let y = y0; y < y0 + 32; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, t = (y * W + x) * 4; out[t] = a[s]; out[t + 1] = c[s]; out[t + 2] = b[s]; out[t + 3] = 255 - d[s]; }
    yield;
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

function helpers(k) {
  const { W, H, r } = k;
  const wrapX = (fn) => { fn(0); fn(W); fn(-W); };
  return {
    /** Tog' tizmasi: base — o'rtacha balandlik (px), amp — tebranish, snow — qor chizig'i (0 — qorsiz) */
    range({ base = 60, amp = 40, freq = 3, rough = 1, snow = 0, seed = 1, sharp = 1 } = {}) {
      const hs = new Float32Array(W);
      for (let x = 0; x < W; x++) {
        let y = 0;
        for (let o = 1; o <= 6; o++) y += Math.abs(Math.sin((x / W) * Math.PI * 2 * (freq * o + seed * 0.37) + o * seed * 1.7)) ** sharp / (o ** (1.1 / rough));
        const h = base + y * amp * 0.55 + 4 * Math.sin(x * 0.21 + seed) * rough + 2.5 * Math.sin(x * 0.53 + seed * 3) * rough;
        hs[x] = h; k.hill.fillRect(x, H - h, 1, h);
        if (snow) { const line = snow + 9 * Math.sin(x * 0.07 + seed) + 6 * Math.sin(x * 0.19 + seed * 2); if (h > line) k.snow.fillRect(x, H - h, 1, h - line); }
      }
      return hs;
    },
    /** Silliq tepaliklar va barxanlar (yaqin siluet qatlamida) */
    rolling({ base = 20, amp = 14, freq = 5, layer = 'city', seed = 1 } = {}) {
      const c = k[layer];
      for (let x = 0; x < W; x++) { const h = base + amp * (0.5 + 0.5 * Math.sin(x / W * Math.PI * 2 * freq + seed)) * (0.7 + 0.3 * Math.sin(x / W * Math.PI * 2 * (freq * 2.3) + seed * 2)); c.fillRect(x, H - h, 1, h); }
    },
    box(x, w, h, lit = 0.3) { k.city.fillRect(x, H - h, w, h); if (lit) for (let y = H - h + 5; y < H - 10; y += 6) for (let i = x + 2; i < x + w - 2; i += 5) if (r.chance(lit)) k.lights.fillRect(i, y, 2.4, 3); },
    dome(x, q, base, tall = 1.15) { wrapX((o) => { const c = k.city; c.fillRect(x + o - q, H - base, q * 2, base); c.beginPath(); c.ellipse(x + o, H - base, q, q * tall, 0, Math.PI, 0); c.fill(); c.fillRect(x + o - 1.2, H - base - q * tall - q * 0.45, 2.4, q * 0.5); }); },
    minaret(x, h, w = 7) { wrapX((o) => { const c = k.city, X = x + o; c.beginPath(); c.moveTo(X - w, H); c.lineTo(X - w * 0.6, H - h); c.lineTo(X + w * 0.6, H - h); c.lineTo(X + w, H); c.fill(); c.fillRect(X - w * 0.85, H - h - 2, w * 1.7, 5); c.beginPath(); c.arc(X, H - h - 2, w * 0.62, Math.PI, 0); c.fill(); }); },
    portal(x, w, h) { wrapX((o) => { const c = k.city; c.fillRect(x + o - w / 2, H - h, w, h); c.fillRect(x + o - w / 2 - 3, H - h - 4, 4, h + 4); c.fillRect(x + o + w / 2 - 1, H - h - 4, 4, h + 4); }); },
    tree(x, q, h) { wrapX((o) => { const c = k.city; c.fillRect(x + o - 1, H - h * 0.5, 2, h * 0.5); c.beginPath(); c.ellipse(x + o, H - h * 0.62, q, h * 0.4, 0, 0, 7); c.fill(); }); },
    poplar(x, h) { wrapX((o) => { const c = k.city; c.beginPath(); c.ellipse(x + o, H - h * 0.5, 3.2, h * 0.5, 0, 0, 7); c.fill(); }); },
    tvTower(x) { wrapX((o) => { const c = k.city, X = x + o; c.beginPath(); c.moveTo(X - 24, H); c.lineTo(X - 3.5, H - 118); c.lineTo(X - 1.6, H - 232); c.lineTo(X + 1.6, H - 232); c.lineTo(X + 3.5, H - 118); c.lineTo(X + 24, H); c.lineTo(X + 12, H); c.lineTo(X, H - 88); c.lineTo(X - 12, H); c.fill(); for (const [y, q] of [[96, 13], [104, 10], [150, 8]]) c.fillRect(X - q, H - y, q * 2, 6); for (let y = 100; y < 220; y += 14) k.lights.fillRect(X - 1, H - y, 2, 3); }); },
    yurt(x, q) { wrapX((o) => { const c = k.city; c.fillRect(x + o - q, H - q * 0.6, q * 2, q * 0.6); c.beginPath(); c.ellipse(x + o, H - q * 0.6, q, q * 0.45, 0, Math.PI, 0); c.fill(); }); },
    wires(y0, sag) { const c = k.city; c.save(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; for (let x = 0; x < W; x += 160) { c.fillRect(x, H - y0 - 6, 2, y0 + 6); c.beginPath(); c.moveTo(x, H - y0); c.quadraticCurveTo(x + 80, H - y0 + sag, x + 160, H - y0); c.stroke(); } c.restore(); },
  };
}

// ---------- Aks (metall, koshin, suv osmonni aks ettiradi) ----------

export function envMap(renderer, p) {
  const k = document.createElement('canvas'); k.width = 256; k.height = 128; const c = k.getContext('2d');
  const css = (col) => `#${col.getHexString()}`;
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, css(p.top)); g.addColorStop(0.3, css(p.mid)); g.addColorStop(0.49, css(p.hor)); g.addColorStop(0.52, css(p.hill)); g.addColorStop(0.6, `#${p.gnd.clone().convertLinearToSRGB().getHexString()}`); g.addColorStop(1, '#3a332c');
  c.fillStyle = g; c.fillRect(0, 0, 256, 128);
  const u = (0.5 + Math.atan2(p.disc.x, -p.disc.z) / (Math.PI * 2)) * 256, v = (0.5 - Math.asin(Math.max(-1, Math.min(1, p.disc.y))) / Math.PI) * 128;
  const sun = `#${p.sun.clone().convertLinearToSRGB().getHexString()}`, s = c.createRadialGradient(u, v, 0, u, v, 30);
  s.addColorStop(0, '#ffffff'); s.addColorStop(0.25, sun); s.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = s; c.fillRect(u - 40, v - 40, 80, 80);
  if (p.cloudA > 0.2) { c.fillStyle = `rgba(255,255,255,${0.35 * p.cloudA})`; for (const [x, y, w] of [[30, 26, 60], [150, 18, 70], [200, 38, 44], [90, 44, 50]]) c.fillRect(x, y, w, 8); }
  const t = new THREE.CanvasTexture(k); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const gen = new THREE.PMREMGenerator(renderer), rt = gen.fromEquirectangular(t);
  t.dispose(); gen.dispose();
  rt.texture.userData.rt = rt;                       // o'chirishda nishon bilan birga bo'shatiladi
  return rt.texture;
}
