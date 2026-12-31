import * as THREE from 'three';
import { makeRng } from '../logic/rng.js';

/**
 * Hamma naqshlar telefonning o'zida, kod bilan chiziladi — rasm fayllari yuklanmaydi.
 * Natija bitta "qatlamli" teksturaga yig'iladi: butun shahar bitta material bilan chiziladi.
 *
 * Alfa-kanal yorug'lik niqobi: 255 — nurlanmaydi, 128 — o'z rangida yonadi (neon),
 * 0 — kechasi iliq chiroqdek yonadi (derazalar).
 */
export const L = {};
const NAMES = [
  'WHITE', 'BRICK', 'PLASTER', 'STAR', 'BAND', 'WOOD', 'DOOR', 'PANJARA', 'FLATS', 'GLASS', 'MURAL', 'IKAT',
  'CARPET', 'MARBLE', 'CEIL', 'TRAIN', 'GRAVEL', 'ASPHALT', 'PAVE', 'GRASS', 'HAZARD', 'WATER', 'RIB',
  'SIGN0', 'SIGN1', 'SIGN2',
  // Viloyatlar: koshin, g'isht, mato, tabiat
  'GIRIH', 'MAJOLICA', 'KUFIC', 'BRICKPAT', 'ADOBE', 'STONE', 'ROCK', 'SAND', 'FIELD', 'SUZANI', 'ADRAS', 'STRIPES',
  'ZARDOZI', 'FLORAL', 'CERAMIC', 'FLOWERS', 'CARVE', 'ROSETTE', 'MUQARNAS', 'FLAG', 'LEAVES', 'BRICKPAVE', 'SLABS',
  'SIGN3', 'SIGN4',
];
NAMES.forEach((n, i) => { L[n] = i; });

const FONT = '"Kufam", "Rubik", "Arial Black", sans-serif';

// Belgilardagi yozuvlar: [matn, fon, yozuv rangi, yonadimi]
export const SIGNS = [
  ['TOSHKENT', '#0b4fa8', '#ffffff', 1], ['XUSH KELIBSIZ!', '#0a8f8a', '#ffffff', 1],
  ['CHORSU', '#123c86', '#ffffff', 1], ['NAVOIY', '#7a1f3d', '#ffe9b8', 1],
  ['BOZOR', '#c9282d', '#fff3d6', 0], ['CHOYXONA', '#1f7a4d', '#fff3d6', 1],
  ['NON', '#e2a12b', '#5b2a0c', 0], ['OSHXONA', '#b5352a', '#ffffff', 1],
  // SIGN1
  ['METRO', '#0f58c4', '#ffffff', 1], ['DIQQAT!', '#ffc928', '#1b1b1b', 0],
  ["TO'XTANG!", '#d3222a', '#ffffff', 0], ["YO'L YOPIQ", '#ffc928', '#1b1b1b', 0],
  ['EHTIYOT: POYEZD', '#1b1b1b', '#ffc928', 0], ['PASTGA ENGASHING', '#ffc928', '#1b1b1b', 0],
  ["TA'MIRLASH", '#f07b1a', '#ffffff', 0], ['CHIQISH', '#1e8e5a', '#ffffff', 1],
  // SIGN2
  ['KITOBLAR', '#2b4d8f', '#ffffff', 1], ['DORIXONA', '#1e9e62', '#ffffff', 1],
  ['GAZ SUV', '#d3222a', '#ffffff', 1], ['GULLAR', '#c23b83', '#ffffff', 1],
  ["YOSHLIK", '#153a7a', '#ffffff', 1], ["BO'STON", '#0d6b62', '#ffffff', 1],
  ['SHIRINLIKLAR', '#7c3aa8', '#fff0c9', 1], ['OLTIN KUZ', '#8a4b12', '#ffe3a1', 1],
  // SIGN3 — viloyatlar
  ['SAMARQAND', '#14549e', '#ffffff', 1], ['BUXORO', '#7a3e12', '#ffe7b0', 1], ['XORAZM', '#0f7f86', '#ffffff', 1], ["FARG'ONA", '#a8185f', '#ffffff', 1],
  ['ANDIJON', '#b8322a', '#fff3d6', 1], ['NAMANGAN', '#c2185b', '#ffffff', 1], ['JIZZAX', '#2e6b3a', '#ffffff', 1], ['QASHQADARYO', '#183f8c', '#ffe9b8', 1],
  // SIGN4
  ['SURXONDARYO', '#9a3d1c', '#fff3d6', 1], ['SIRDARYO', '#1f6f9e', '#ffffff', 1], ['REGISTON', '#0e4c92', '#ffe9b8', 1], ["ICHAN QAL'A", '#8a5a2b', '#ffffff', 1],
  ['ATLAS', '#c2185b', '#fff6c9', 1], ['MEVALAR', '#2f8f3a', '#ffffff', 0], ['KULOLCHILIK', '#0f7f86', '#ffffff', 1], ['SUZANI', '#8e1b2c', '#ffe7c4', 1],
];
/** Yozuvning teksturadagi o'rni: {layer, uv} */
export function sign(text) {
  const i = SIGNS.findIndex((s) => s[0] === text);
  const k = i % 8, col = k % 2, row = Math.floor(k / 2), e = 0.004;
  return { layer: L['SIGN' + Math.floor(i / 8)], uv: [col / 2 + e, 1 - (row + 1) / 4 + e, (col + 1) / 2 - e, 1 - row / 4 - e] };
}

const S = 512;
const gray = (v) => `rgb(${v},${v},${v})`;

/** 8 qirrali yulduz yo'li */
function star(c, x, y, r, r2 = r * 0.765, n = 8, rot = 0) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + i * Math.PI / n, q = i % 2 ? r2 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
}

function noise(c, r, count, lo, hi, size = 3, alpha = 0.35) {
  c.save(); c.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    c.fillStyle = gray(r.int(lo, hi));
    const w = r.range(1, size), x = r.range(0, S), y = r.range(0, S);
    c.fillRect(x, y, w, r.range(1, size));
  }
  c.restore();
}

// Har bir chizuvchi: (c — rang, g — yorug'lik niqobi, r — tasodif)
const draw = {
  WHITE(c) { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); },

  BRICK(c, g, r) {
    c.fillStyle = gray(196); c.fillRect(0, 0, S, S);
    const rows = 16, h = S / rows, w = S / 6;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 7; x++) {
      const v = r.int(222, 255);
      c.fillStyle = `rgb(${v},${v - r.int(0, 8)},${v - r.int(2, 16)})`;
      c.fillRect(x * w + (y % 2) * w / 2 + 2, y * h + 2, w - 4, h - 4);
    }
    noise(c, r, 1600, 150, 255, 4, 0.18);
  },

  PLASTER(c, g, r) {
    c.fillStyle = gray(244); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 60; i++) {
      const x = r.range(0, S), y = r.range(0, S), q = r.range(30, 120), v = r.int(222, 255);
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
        const gr = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q);
        gr.addColorStop(0, `rgba(${v},${v},${v},.5)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
        c.fillStyle = gr; c.fillRect(0, 0, S, S);
      }
    }
    noise(c, r, 2200, 190, 255, 3, 0.25);
  },

  // Girih: yulduz va xochlardan to'qilgan koshin
  STAR(c) {
    const n = 2, q = S / n;
    c.fillStyle = '#1546a0'; c.fillRect(0, 0, S, S);
    for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
      const cx = (x + 0.5) * q, cy = (y + 0.5) * q;
      c.fillStyle = '#1cb5b0'; star(c, cx, cy, q * 0.5, q * 0.38, 8, Math.PI / 8); c.fill();
      c.strokeStyle = '#f3efe0'; c.lineWidth = 9; c.stroke();
      c.fillStyle = '#0d2f78'; star(c, cx, cy, q * 0.29, q * 0.2, 8); c.fill(); c.lineWidth = 5; c.stroke();
      c.fillStyle = '#f0b93a'; star(c, cx, cy, q * 0.12, q * 0.075, 8); c.fill();
      const kx = x * q, ky = y * q;
      c.fillStyle = '#f3efe0'; star(c, kx, ky, q * 0.17, q * 0.1, 4); c.fill();
      c.fillStyle = '#e07a2e'; star(c, kx, ky, q * 0.08, q * 0.05, 4); c.fill();
    }
  },

  // Bezakli yo'lak: gullar va to'lqin
  BAND(c) {
    c.fillStyle = '#0f3f94'; c.fillRect(0, 0, S, S);
    c.fillStyle = '#19aeb0'; c.fillRect(0, 0, S, 58); c.fillRect(0, S - 58, S, 58);
    c.fillStyle = '#f3efe0'; c.fillRect(0, 58, S, 12); c.fillRect(0, S - 70, S, 12);
    c.fillStyle = '#f0b93a';
    for (let x = 0; x < 16; x++) { c.beginPath(); c.arc((x + 0.5) * S / 16, 29, 9, 0, 7); c.arc((x + 0.5) * S / 16, S - 29, 9, 0, 7); c.fill(); }
    c.strokeStyle = '#19c0b8'; c.lineWidth = 14; c.beginPath();
    for (let x = -8; x <= S + 8; x += 8) c.lineTo(x, S / 2 + Math.sin(x / S * Math.PI * 4) * 92);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.5) * S / 4, y = S / 2;
      c.fillStyle = '#f3efe0';
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.beginPath(); c.ellipse(x + Math.cos(a) * 30, y + Math.sin(a) * 30, 24, 11, a, 0, 7); c.fill(); }
      c.fillStyle = i % 2 ? '#e0512e' : '#f0b93a'; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill();
    }
  },

  WOOD(c, g, r) {
    for (let i = 0; i < 8; i++) {
      const v = r.int(214, 250); c.fillStyle = `rgb(${v},${v - 6},${v - 14})`; c.fillRect(i * S / 8, 0, S / 8, S);
      c.fillStyle = 'rgba(60,30,10,.4)'; c.fillRect(i * S / 8, 0, 4, S);
      c.strokeStyle = 'rgba(90,50,20,.18)'; c.lineWidth = 2;
      for (let k = 0; k < 5; k++) { const x = i * S / 8 + r.range(8, S / 8 - 6); c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + r.range(-9, 9), S * 0.3, x + r.range(-9, 9), S * 0.6, x, S); c.stroke(); }
    }
  },

  DOOR(c) {
    c.fillStyle = '#6b3a19'; c.fillRect(0, 0, S, S);
    for (const x of [0, S / 2]) {
      c.fillStyle = '#8a4e23'; c.fillRect(x + 14, 14, S / 2 - 28, S - 28);
      for (let k = 0; k < 3; k++) {
        const y = 34 + k * 154; c.fillStyle = '#5a2f13'; c.fillRect(x + 34, y, S / 2 - 68, 134);
        c.fillStyle = '#b3723a'; star(c, x + S / 4, y + 67, 58, 40); c.fill();
        c.fillStyle = '#6b3a19'; star(c, x + S / 4, y + 67, 36, 24); c.fill();
        c.fillStyle = '#d99a4e'; c.beginPath(); c.arc(x + S / 4, y + 67, 10, 0, 7); c.fill();
      }
    }
    c.fillStyle = '#2c1608'; c.fillRect(S / 2 - 4, 0, 8, S);
    c.fillStyle = '#e2b04a'; c.beginPath(); c.arc(S / 2 - 26, S / 2, 13, 0, 7); c.arc(S / 2 + 26, S / 2, 13, 0, 7); c.fill();
  },

  // Zamonaviy Toshkent binolarining panjarali quyosh to'sig'i
  PANJARA(c, g, r) {
    c.fillStyle = gray(248); c.fillRect(0, 0, S, S);
    const n = 4, q = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = x * q, Y = y * q, lit = r.chance(0.5);
      const sky = c.createLinearGradient(0, Y, 0, Y + q); sky.addColorStop(0, '#5f8fb8'); sky.addColorStop(1, '#2f5679');
      c.fillStyle = sky; c.fillRect(X + 10, Y + 14, q - 20, q - 28);
      if (lit) { g.fillStyle = gray(r.int(0, 40)); g.fillRect(X + 10, Y + 14, q - 20, q - 28); }
      c.save(); c.beginPath(); c.rect(X + 10, Y + 14, q - 20, q - 28); c.clip();
      g.save(); g.beginPath(); g.rect(X + 10, Y + 14, q - 20, q - 28); g.clip();
      for (const k of [c, g]) {
        k.strokeStyle = k === c ? '#fbf8ee' : '#fff'; k.lineWidth = 9;
        for (let i = -2; i < 5; i++) { k.beginPath(); k.moveTo(X + i * 34, Y); k.lineTo(X + i * 34 + q, Y + q); k.moveTo(X + i * 34 + q, Y); k.lineTo(X + i * 34, Y + q); k.stroke(); }
      }
      c.restore(); g.restore();
      c.fillStyle = 'rgba(60,70,90,.25)'; c.fillRect(X + 10, Y + 10, q - 20, 8);
    }
    c.fillStyle = 'rgba(40,60,90,.18)'; for (let y = 0; y < n; y++) c.fillRect(0, y * q - 3, S, 6);
  },

  // Turar joy binosi: derazalar, balkonlar
  FLATS(c, g, r) {
    c.fillStyle = gray(246); c.fillRect(0, 0, S, S);
    const nx = 4, ny = 4, w = S / nx, h = S / ny;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const X = x * w, Y = y * h, balc = x % 2 === 1;
      c.fillStyle = 'rgba(70,60,60,.14)'; c.fillRect(X, Y + h - 5, w, 5);
      const gr = c.createLinearGradient(0, Y, 0, Y + h); gr.addColorStop(0, '#7fa9c9'); gr.addColorStop(1, '#3c5f80');
      c.fillStyle = '#fff'; c.fillRect(X + 18, Y + 20, w - 36, h - 48);
      c.fillStyle = gr; c.fillRect(X + 24, Y + 26, w - 48, h - 60);
      c.fillStyle = '#fff'; c.fillRect(X + w / 2 - 3, Y + 26, 6, h - 60); c.fillRect(X + 24, Y + 50, w - 48, 4);
      if (r.chance(0.55)) { g.fillStyle = gray(r.int(0, 60)); g.fillRect(X + 24, Y + 26, w / 2 - 27, h - 60); g.fillRect(X + w / 2 + 3, Y + 26, w / 2 - 27, h - 60); }
      if (r.chance(0.4)) { c.fillStyle = ['#e9b44c', '#d1495b', '#5fa38a', '#f0e6d2'][r.int(0, 3)]; c.globalAlpha = 0.8; c.fillRect(X + 24, Y + 26, 18, h - 60); c.fillRect(X + w - 42, Y + 26, 18, h - 60); c.globalAlpha = 1; }
      if (balc) {
        c.fillStyle = '#eef1f2'; c.fillRect(X + 10, Y + h - 56, w - 20, 40);
        c.fillStyle = '#2a9ba0'; for (let k = 0; k < 5; k++) { star(c, X + 24 + k * 20, Y + h - 36, 9, 5, 4); c.fill(); }
        g.fillStyle = '#fff'; g.fillRect(X + 10, Y + h - 56, w - 20, 40);
      } else if (r.chance(0.35)) { c.fillStyle = '#dfe3e6'; c.fillRect(X + w - 50, Y + h - 30, 34, 22); c.fillStyle = '#a9b2b8'; c.beginPath(); c.arc(X + w - 33, Y + h - 19, 7, 0, 7); c.fill(); }
    }
  },

  GLASS(c, g, r) {
    const nx = 6, ny = 8, w = S / nx, h = S / ny;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const t = r.range(0, 1), a = [92, 158, 196], b = [38, 92, 140];
      const k = a.map((v, i) => Math.round(v + (b[i] - v) * t));
      c.fillStyle = `rgb(${k})`; c.fillRect(x * w, y * h, w, h);
      c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(x * w, y * h + h); c.lineTo(x * w + w * 0.5, y * h); c.lineTo(x * w + w * 0.8, y * h); c.lineTo(x * w + w * 0.3, y * h + h); c.fill();
      if (r.chance(0.42)) { g.fillStyle = gray(r.int(10, 80)); g.fillRect(x * w + 4, y * h + 6, w - 8, h - 12); }
    }
    c.fillStyle = '#dce8ee'; for (let x = 0; x <= nx; x++) c.fillRect(x * w - 2.5, 0, 5, S);
    c.fillStyle = '#c3d3dc'; for (let y = 0; y <= ny; y++) c.fillRect(0, y * h - 4, S, 8);
  },

  // Uylar yonidagi mozaika: quyosh, anor, geometriya
  MURAL(c, g, r) {
    c.fillStyle = '#f2ead6'; c.fillRect(0, 0, S, S);
    const pal = ['#0f6fb5', '#19aeb0', '#f0b93a', '#e0512e', '#c22f45', '#174a8f'];
    for (let k = 7; k > 0; k--) { c.fillStyle = pal[k % pal.length]; star(c, S / 2, S / 2, k * 38, k * 28, 8, k * 0.2); c.fill(); c.strokeStyle = '#f2ead6'; c.lineWidth = 5; c.stroke(); }
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) for (let k = 4; k > 0; k--) { c.fillStyle = pal[(k + 2) % pal.length]; c.beginPath(); c.arc(x, y, k * 34, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 32; i++) { c.fillRect(i * 16, 0, 1.5, S); c.fillRect(0, i * 16, S, 1.5); }
  },

  // Atlas (ikat) matosi
  IKAT(c, g, r) {
    c.fillStyle = '#f6e9c9'; c.fillRect(0, 0, S, S);
    const cols = ['#c9184a', '#0b7a75', '#f2a900', '#2b2d6e'];
    for (let q = 0; q < 4; q++) {
      const x0 = q * S / 4, m = x0 + S / 8;
      for (let layer = 0; layer < 3; layer++) {
        c.fillStyle = cols[(q + layer) % 4];
        for (let y = 0; y < S; y += 3) {
          const t = (y % (S / 2)) / (S / 2), w = Math.max(0, (Math.abs(Math.sin(t * Math.PI)) - layer * 0.28)) * S / 8.6 + r.range(-5, 5);
          if (w > 2) c.fillRect(m - w, y, w * 2, 3);
        }
      }
    }
    c.globalAlpha = 0.2; for (let i = 0; i < 500; i++) { c.fillStyle = r.chance(0.5) ? '#fff' : '#000'; c.fillRect(r.range(0, S), r.range(0, S), 1.5, r.range(6, 26)); } c.globalAlpha = 1;
  },

  CARPET(c) {
    c.fillStyle = '#8f1d23'; c.fillRect(0, 0, S, S);
    c.strokeStyle = '#f0cf8a'; c.lineWidth = 9; c.strokeRect(20, 20, S - 40, S - 40);
    c.fillStyle = '#1c2f5c'; c.fillRect(36, 36, S - 72, 44); c.fillRect(36, S - 80, S - 72, 44); c.fillRect(36, 36, 44, S - 72); c.fillRect(S - 80, 36, 44, S - 72);
    c.fillStyle = '#f0cf8a';
    for (let i = 0; i < 11; i++) { const p = 58 + i * (S - 116) / 10; for (const [x, y] of [[p, 58], [p, S - 58], [58, p], [S - 58, p]]) { star(c, x, y, 14, 7, 4); c.fill(); } }
    for (let i = 0; i < 3; i++) {
      const y = 150 + i * 106;
      for (const [q, col] of [[62, '#f0cf8a'], [50, '#1c2f5c'], [34, '#c9502c'], [16, '#f0cf8a']]) { c.fillStyle = col; c.beginPath(); c.moveTo(S / 2, y - q * 0.8); c.lineTo(S / 2 + q * 1.5, y); c.lineTo(S / 2, y + q * 0.8); c.lineTo(S / 2 - q * 1.5, y); c.fill(); }
      c.fillStyle = '#d97b3a'; for (const x of [128, S - 128]) { star(c, x, y, 26, 14, 8); c.fill(); }
    }
  },

  MARBLE(c, g, r) {
    c.fillStyle = '#f4f2ee'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `rgba(${r.int(120, 170)},${r.int(120, 160)},${r.int(130, 170)},${r.range(0.08, 0.3)})`; c.lineWidth = r.range(1, 6);
      let x = r.range(0, S), y = r.range(0, S); c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += r.range(-70, 70); y += r.range(10, 80); c.lineTo(x, y); } c.stroke();
    }
    c.strokeStyle = 'rgba(110,110,120,.4)'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(0, i * S / 4); c.lineTo(S, i * S / 4); c.moveTo(i * S / 4, 0); c.lineTo(i * S / 4, S); c.stroke(); }
  },

  // Metro shifti: ganch o'ymakorligi
  CEIL(c, g) {
    c.fillStyle = '#eef1f3'; c.fillRect(0, 0, S, S);
    c.strokeStyle = '#c9d2da'; c.lineWidth = 10; c.strokeRect(0, 0, S, S);
    c.fillStyle = '#d7e4ec'; star(c, S / 2, S / 2, 226, 178, 8, Math.PI / 8); c.fill();
    c.strokeStyle = '#caa24a'; c.lineWidth = 7; c.stroke();
    c.fillStyle = '#2f77b4'; star(c, S / 2, S / 2, 128, 88); c.fill(); c.lineWidth = 5; c.stroke();
    c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(S / 2, S / 2, 46, 0, 7); c.fill();
    g.fillStyle = gray(128); g.beginPath(); g.arc(S / 2, S / 2, 46, 0, 7); g.fill();
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) { c.fillStyle = '#caa24a'; star(c, x, y, 66, 40, 8); c.fill(); c.fillStyle = '#eef1f3'; star(c, x, y, 34, 20, 8); c.fill(); }
  },

  // Vagon yoni: eshik va derazalar (7 metrlik takror)
  TRAIN(c, g) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, S, S);
    const glass = (x, y, w, h) => {
      const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#6fa3c4'); gr.addColorStop(0.5, '#27435c'); gr.addColorStop(1, '#1a2b3d');
      c.fillStyle = '#20303f'; rr(c, x - 6, y - 6, w + 12, h + 12, 16); c.fill();
      c.fillStyle = gr; rr(c, x, y, w, h, 12); c.fill();
      c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(x + w * 0.15, y + h); c.lineTo(x + w * 0.45, y); c.lineTo(x + w * 0.62, y); c.lineTo(x + w * 0.32, y + h); c.fill();
      g.fillStyle = gray(18); rr(g, x, y, w, h, 12); g.fill();
    };
    c.fillStyle = 'rgba(20,40,60,.18)'; c.fillRect(0, 372, S, 5);
    glass(196, 118, 128, 150); glass(352, 118, 128, 150);
    // Eshik
    c.fillStyle = 'rgba(20,35,50,.35)'; c.fillRect(26, 76, 140, 420); c.fillStyle = '#e9eef1'; c.fillRect(32, 82, 128, 414);
    glass(44, 112, 44, 180); glass(104, 112, 44, 180);
    c.fillStyle = '#20303f'; c.fillRect(94, 82, 4, 414);
    c.fillStyle = '#f0b93a'; c.fillRect(82, 330, 7, 46); c.fillRect(103, 330, 7, 46);
    c.fillStyle = 'rgba(20,40,60,.2)'; for (let i = 0; i < 9; i++) c.fillRect(196 + i * 32, 440, 18, 6);
  },

  // Shag'al: qirrali toshlar, har birining yorug' va soya tomoni bor
  GRAVEL(c, g, r) {
    c.fillStyle = gray(120); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      const v = r.int(168, 250), x = r.range(0, S), y = r.range(0, S), q = r.range(3.5, 8), n = r.int(5, 7), a0 = r.range(0, 6.3), pts = [];
      for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283, rr2 = q * r.range(0.65, 1.1); pts.push([Math.cos(a) * rr2, Math.sin(a) * rr2 * 0.8]); }
      for (const ox of x < 10 ? [0, S] : x > S - 10 ? [0, -S] : [0]) for (const oy of y < 10 ? [0, S] : y > S - 10 ? [0, -S] : [0]) {
        const poly = (dx, dy) => { c.beginPath(); pts.forEach(([px, py], k) => (k ? c.lineTo : c.moveTo).call(c, x + ox + px + dx, y + oy + py + dy)); c.closePath(); };
        c.fillStyle = 'rgba(40,34,30,.4)'; poly(1.4, 2); c.fill();
        c.fillStyle = `rgb(${v},${v - 4},${v - 10})`; poly(0, 0); c.fill();
        c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(x + ox + pts[0][0], y + oy + pts[0][1]); for (let k = 1; k < n / 2; k++) c.lineTo(x + ox + pts[k][0] * 0.4, y + oy + pts[k][1] * 0.4 - 1); c.closePath(); c.fill();
      }
    }
  },

  ASPHALT(c, g, r) {
    c.fillStyle = gray(226); c.fillRect(0, 0, S, S); noise(c, r, 9000, 170, 255, 3, 0.4);
    c.strokeStyle = 'rgba(60,60,60,.3)'; c.lineWidth = 2;
    for (let i = 0; i < 5; i++) { let x = r.range(60, S - 60), y = r.range(60, S - 60); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += r.range(-30, 30); y += r.range(-30, 30); c.lineTo(x, y); } c.stroke(); }
  },

  PAVE(c, g, r) {
    c.fillStyle = gray(190); c.fillRect(0, 0, S, S);
    const n = 8, q = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = r.int(222, 252); c.fillStyle = `rgb(${v},${v - 3},${v - 9})`; c.fillRect(x * q + 2, y * q + 2, q - 4, q - 4);
      if ((x + y) % 4 === 0) { c.fillStyle = 'rgba(150,120,90,.35)'; star(c, (x + 0.5) * q, (y + 0.5) * q, q * 0.36, q * 0.18, 4); c.fill(); }
    }
    noise(c, r, 1200, 150, 255, 3, 0.2);
  },

  GRASS(c, g, r) {
    c.fillStyle = gray(222); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 5000; i++) { const v = r.int(170, 255); c.strokeStyle = `rgba(${v},${v},${v - 20},.55)`; c.lineWidth = 2; const x = r.range(0, S), y = r.range(0, S); c.beginPath(); c.moveTo(x, y); c.lineTo(x + r.range(-4, 4), y - r.range(5, 14)); c.stroke(); }
  },

  HAZARD(c) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = '#d8232a';
    for (let i = -4; i < 8; i++) { c.beginPath(); c.moveTo(i * 128, S); c.lineTo(i * 128 + 64, S); c.lineTo(i * 128 + 64 + S, 0); c.lineTo(i * 128 + S, 0); c.fill(); }
  },

  WATER(c, g, r) {
    c.fillStyle = gray(212); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      const x = r.range(0, S), y = r.range(0, S), w = r.range(20, 90), v = r.chance(0.45) ? 255 : 178;
      c.strokeStyle = `rgba(${v},${v},${v},.5)`; c.lineWidth = r.range(2, 5);
      for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { c.beginPath(); c.moveTo(x + ox - w / 2, y + oy); c.quadraticCurveTo(x + ox, y + oy - 9, x + ox + w / 2, y + oy); c.stroke(); }
    }
  },

  // Qovurg'ali tunuka / gofra
  RIB(c) {
    for (let i = 0; i < 16; i++) { const x = i * S / 16, gr = c.createLinearGradient(x, 0, x + S / 16, 0); gr.addColorStop(0, gray(186)); gr.addColorStop(0.35, gray(255)); gr.addColorStop(1, gray(206)); c.fillStyle = gr; c.fillRect(x, 0, S / 16 + 1, S); }
  },

  // ---------- Viloyat naqshlari ----------

  // Girih: sakkiz qirrali yulduzlar va xochlar (Samarqand koshinlari)
  GIRIH(c) {
    c.fillStyle = '#e8d2a4'; c.fillRect(0, 0, S, S);
    const q = 128;
    for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) {
      const x = i * q, y = j * q, cx = x + q / 2, cy = y + q / 2;
      c.fillStyle = '#163d8e'; star(c, x, y, 62, 47, 8, Math.PI / 8); c.fill();
      c.fillStyle = '#17a3a6'; star(c, x, y, 47, 33, 8, Math.PI / 8); c.fill();
      c.fillStyle = '#f6f1e4'; star(c, x, y, 21, 12, 8, 0); c.fill();
      c.fillStyle = '#163d8e'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
      c.fillStyle = '#e9b53b'; star(c, cx, cy, 30, 13, 4, Math.PI / 4); c.fill();
      c.fillStyle = '#f6f1e4'; star(c, cx, cy, 13, 6, 4, 0); c.fill();
    }
    c.lineJoin = 'round';
    for (const [w, col] of [[6, '#f6f1e4'], [1.6, 'rgba(20,32,64,.55)']]) {
      c.strokeStyle = col; c.lineWidth = w;
      for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { star(c, i * q, j * q, 62, 47, 8, Math.PI / 8); c.stroke(); star(c, i * q + q / 2, j * q + q / 2, 30, 13, 4, Math.PI / 4); c.stroke(); }
    }
  },

  // Xiva majolikasi: oq fonda ko'k novdalar
  MAJOLICA(c) {
    c.fillStyle = '#f5f3ee'; c.fillRect(0, 0, S, S);
    const q = 128;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      c.save(); c.translate(i * q + q / 2, j * q + q / 2);
      for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI / 2);
        c.strokeStyle = '#1b3f93'; c.lineWidth = 5.5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(9, 3); c.bezierCurveTo(34, -6, 30, 34, 64, 64); c.stroke();
        c.beginPath(); c.moveTo(3, 9); c.bezierCurveTo(-6, 34, 34, 30, 64, 64); c.stroke();
        c.fillStyle = '#1b3f93';
        for (const [x, y, a] of [[34, 10, 0.5], [10, 34, 1.07], [46, 40, 0.8]]) { c.beginPath(); c.ellipse(x, y, 11, 4.5, a, 0, 7); c.fill(); }
        c.fillStyle = '#17a2a8'; c.beginPath(); c.arc(40, 22, 4, 0, 7); c.arc(22, 40, 4, 0, 7); c.fill();
        c.fillStyle = '#1b3f93'; c.beginPath(); c.arc(64, 64, 9, 0, 7); c.fill();
      }
      c.fillStyle = '#1b3f93'; star(c, 0, 0, 19, 10, 8); c.fill(); c.fillStyle = '#17a2a8'; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill();
      c.restore();
      c.strokeStyle = 'rgba(110,110,125,.45)'; c.lineWidth = 2; c.strokeRect(i * q + 1, j * q + 1, q - 2, q - 2);
    }
  },

  // Bannai: sirlangan g'ishtlardan romb panjara (Temuriylar devorlari, minoralar)
  KUFIC(c, g, r) {
    c.fillStyle = '#8f7556'; c.fillRect(0, 0, S, S);
    const bw = 32, bh = 16;
    for (let y = 0; y < 32; y++) for (let x = -1; x < 16; x++) {
      const a = x * 2 + (y & 1), P = (((a + y) % 16) + 16) % 16, Q = (((a - y) % 16) + 16) % 16;
      let col;
      if (P === 0 || Q === 0) col = '#17a2a6';
      else if ((P === 8 && Q > 3 && Q < 13) || (Q === 8 && P > 3 && P < 13)) col = '#1d4f9a';
      else if (P > 6 && P < 10 && Q > 6 && Q < 10) col = '#f2efe6';
      else { const v = r.int(212, 238); col = `rgb(${v},${v - 30},${v - 70})`; }
      c.fillStyle = col; c.fillRect(x * bw + (y & 1) * bw / 2 + 1.5, y * bh + 1.5, bw - 3, bh - 3);
      c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x * bw + (y & 1) * bw / 2 + 1.5, y * bh + 1.5, bw - 3, 3);
    }
  },

  // Somoniylar uslubidagi g'isht to'qimasi: chuqur soyali o'rama naqsh
  BRICKPAT(c, g, r) {
    c.fillStyle = '#5e4429'; c.fillRect(0, 0, S, S);
    const q = 64;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const x = i * q, y = j * q, hz = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        const v = r.int(214, 240), rx = hz ? x + 4 : x + 4 + k * 20, ry = hz ? y + 4 + k * 20 : y + 4, w = hz ? q - 8 : 15, h = hz ? 15 : q - 8;
        c.fillStyle = `rgb(${v},${v - 32},${v - 74})`; c.fillRect(rx, ry, w, h);
        c.fillStyle = 'rgba(255,240,210,.35)'; c.fillRect(rx, ry, w, 2.5); c.fillRect(rx, ry, 2.5, h);
        c.fillStyle = 'rgba(60,35,10,.35)'; c.fillRect(rx, ry + h - 3, w, 3); c.fillRect(rx + w - 3, ry, 3, h);
      }
    }
  },

  // Somon suvoq (paxsa): Xiva devorlari, qishloq uylari
  ADOBE(c, g, r) {
    c.fillStyle = gray(236); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      const x = r.range(0, S), y = r.range(0, S), q = r.range(20, 90), v = r.int(205, 250);
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const gr = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); gr.addColorStop(0, `rgba(${v},${v - 4},${v - 12},.55)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = gr; c.fillRect(0, 0, S, S); }
    }
    c.lineWidth = 1.4;
    for (let i = 0; i < 900; i++) { const x = r.range(0, S), y = r.range(0, S), a = r.range(0, 3.14), l = r.range(4, 11), v = r.int(150, 200); c.strokeStyle = `rgba(${v},${v - 20},${v - 60},.55)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    c.strokeStyle = 'rgba(90,70,50,.35)'; c.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { let x = r.range(40, S - 40), y = r.range(40, S - 40); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += r.range(-22, 22); y += r.range(4, 24); c.lineTo(x, y); } c.stroke(); }
    noise(c, r, 2500, 170, 255, 2.5, 0.25);
  },

  // Tosh devor: Jizzax va Boysun qishloqlari
  STONE(c, g, r, k) { cells(c, r, 7, 10, (v, e, id) => { const t = 196 + (id * 37 % 50); return e < 3.2 ? [118, 112, 104] : [t - v * 30, t - 4 - v * 30, t - 10 - v * 30]; }, k); noise(c, r, 2200, 120, 255, 3, 0.25); },

  // Qoya: qatlamlar va yoriqlar
  ROCK(c, g, r) {
    let y = 0;
    while (y < S) { const h = r.range(6, 26), v = r.int(165, 240); c.fillStyle = `rgb(${v},${v - 6},${v - 14})`; c.fillRect(0, y, S, h + 1); y += h; }
    noise(c, r, 7000, 120, 255, 4, 0.35);
    c.strokeStyle = 'rgba(60,50,45,.55)'; c.lineWidth = 2.2;
    for (let i = 0; i < 26; i++) { let x = r.range(0, S), yy = r.range(0, S); c.beginPath(); c.moveTo(x, yy); for (let k = 0; k < 5; k++) { x += r.range(-14, 14); yy += r.range(8, 28); c.lineTo(x, yy); } c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 40; i++) c.fillRect(r.range(0, S), r.range(0, S), r.range(20, 70), 2);
  },

  // Qum: Qizilqum barxanlari
  SAND(c, g, r) {
    c.fillStyle = gray(240); c.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 2) {
      const v = Math.sin(y / S * Math.PI * 2 * 9 + Math.sin(y / S * Math.PI * 2 * 2) * 1.6);
      c.fillStyle = v > 0.55 ? 'rgba(255,255,255,.35)' : v < -0.6 ? 'rgba(150,130,100,.18)' : 'rgba(0,0,0,0)'; c.fillRect(0, y, S, 2);
    }
    noise(c, r, 14000, 190, 255, 2, 0.35);
  },

  // Haydalgan dala: qatorlar
  FIELD(c, g, r) {
    for (let x = 0; x < S; x += 32) { c.fillStyle = gray(200); c.fillRect(x, 0, 32, S); c.fillStyle = gray(236); c.fillRect(x + 6, 0, 18, S); c.fillStyle = gray(250); c.fillRect(x + 10, 0, 8, S); }
    noise(c, r, 9000, 150, 255, 3, 0.35);
  },

  // So'zana: katta gul-quyoshlar (Buxoro, Shahrisabz, Boysun)
  SUZANI(c, g, r) {
    c.fillStyle = '#f2e6cc'; c.fillRect(0, 0, S, S);
    const rose = (x, y, q) => {
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S], [S, S], [-S, -S], [S, -S], [-S, S]]) {
        const X = x + ox, Y = y + oy;
        if (X < -q || X > S + q || Y < -q || Y > S + q) continue;
        c.fillStyle = '#b3182c'; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; c.beginPath(); c.arc(X + Math.cos(a) * q * 0.86, Y + Math.sin(a) * q * 0.86, q * 0.2, 0, 7); c.fill(); }
        for (const [k, col] of [[0.86, '#b3182c'], [0.68, '#e9873a'], [0.52, '#7a1020'], [0.34, '#f2c14e'], [0.18, '#2a5a8a']]) { c.fillStyle = col; c.beginPath(); c.arc(X, Y, q * k, 0, 7); c.fill(); }
        c.fillStyle = '#f2e6cc'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.beginPath(); c.arc(X + Math.cos(a) * q * 0.6, Y + Math.sin(a) * q * 0.6, q * 0.05, 0, 7); c.fill(); }
      }
    };
    c.strokeStyle = '#3f7a3a'; c.lineWidth = 7; c.lineCap = 'round';
    for (let i = 0; i < 10; i++) { const x = r.range(0, S), y = r.range(0, S), a = r.range(0, 6.3); for (const ox of [0, S, -S]) { c.beginPath(); c.moveTo(x + ox, y); c.quadraticCurveTo(x + ox + Math.cos(a) * 60, y + Math.sin(a) * 60, x + ox + Math.cos(a + 1) * 90, y + Math.sin(a + 1) * 90); c.stroke(); } }
    rose(128, 128, 96); rose(384, 384, 96); rose(384, 128, 54); rose(128, 384, 54);
    for (let i = 0; i < 26; i++) { const x = r.range(0, S), y = r.range(0, S); c.fillStyle = r.pick(['#2a5a8a', '#e9873a', '#b3182c', '#6b2a7a']); star(c, x, y, 12, 5, 5); c.fill(); }
  },

  // Xon-atlas (Marg'ilon): yorqin, chetlari "yoyilgan" abr naqshi
  ADRAS(c, g, r) {
    const cols = ['#d4145a', '#f6c100', '#0f9d58', '#1e4fb5', '#d4145a', '#ff7a00', '#7b1fa2', '#0f9d58'];
    const w = S / 8;
    for (let i = 0; i < 8; i++) { c.fillStyle = cols[i]; c.fillRect(i * w, 0, w + 1, S); }
    const ink = ['#ffffff', '#111111', '#ffffff', '#f6c100', '#111111', '#ffffff', '#f6c100', '#111111'];
    for (let y = 0; y < S; y += 4) for (let i = 0; i < 8; i++) {
      const t = (y / S * 4) % 1, hw = (t < 0.5 ? t : 1 - t) * w * 1.15, j = r.range(-4, 4), x = i * w + w / 2 + (i % 2 ? 0 : Math.sin(y / S * Math.PI * 8) * 8);
      c.fillStyle = ink[i]; c.fillRect(x - hw + j, y, hw * 2, 4);
      if (hw > 10) { c.fillStyle = cols[(i + 3) % 8]; c.fillRect(x - hw * 0.4 + j, y, hw * 0.8, 4); }
    }
    noise(c, r, 2500, 0, 255, 2, 0.08);
  },

  // Beqasam: chopon yo'llari
  STRIPES(c) {
    const seq = [['#1d2d6b', 22], ['#f4e9d0', 3], ['#2f7d4a', 12], ['#f4e9d0', 3], ['#5b2a7a', 16], ['#e8b030', 3], ['#8e1b2c', 14], ['#f4e9d0', 3]];
    let x = 0, i = 0; const tot = seq.reduce((a, b) => a + b[1], 0), k = S / Math.round(S / tot) / tot;
    while (x < S) { const [col, w] = seq[i++ % seq.length]; c.fillStyle = col; c.fillRect(x, 0, w * k + 1, S); x += w * k; }
    c.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0; y < S; y += 4) c.fillRect(0, y, S, 1);
  },

  // Zardo'zi: to'q baxmalda oltin kashta (Buxoro)
  ZARDOZI(c, g, r) {
    c.fillStyle = '#1e1a4a'; c.fillRect(0, 0, S, S);
    const paisley = (x, y, q, a) => {
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
        c.save(); c.translate(x + ox, y + oy); c.rotate(a);
        c.beginPath(); c.moveTo(0, -q); c.bezierCurveTo(q * 1.1, -q * 0.6, q * 0.9, q * 0.9, 0, q); c.bezierCurveTo(-q * 0.8, q * 0.7, -q * 0.6, -q * 0.1, 0, -q); 
        c.fillStyle = '#c99a2e'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#ffe9a0'; c.stroke();
        c.fillStyle = '#7a1f2e'; c.beginPath(); c.ellipse(q * 0.12, q * 0.25, q * 0.32, q * 0.45, 0.3, 0, 7); c.fill();
        c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(q * 0.12, q * 0.25, q * 0.12, 0, 7); c.fill();
        c.restore();
      }
    };
    c.strokeStyle = '#d8ad3c'; c.lineWidth = 3.5;
    for (let i = 0; i < 18; i++) { const x = r.range(0, S), y = r.range(0, S), a = r.range(0, 6.3); c.beginPath(); c.arc(x, y, r.range(14, 34), a, a + 4); c.stroke(); }
    for (let i = 0; i < 7; i++) paisley(r.range(0, S), r.range(0, S), r.range(34, 52), r.range(0, 6.3));
    c.fillStyle = '#ffe9a0'; for (let i = 0; i < 160; i++) { c.beginPath(); c.arc(r.range(0, S), r.range(0, S), r.range(1.5, 3.5), 0, 7); c.fill(); }
  },

  // Chit: mayda gulli mato (qishloq ayollari ko'ylagi)
  FLORAL(c, g, r) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 130; i++) {
      const x = r.range(0, S), y = r.range(0, S), q = r.range(9, 15), col = r.pick(['#d81b60', '#e53935', '#f4511e', '#8e24aa', '#fdd835']);
      for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) {
        if (Math.abs(x + ox - S / 2) > S / 2 + q * 2 || Math.abs(y + oy - S / 2) > S / 2 + q * 2) continue;
        c.fillStyle = '#43a047'; c.beginPath(); c.ellipse(x + ox + q, y + oy + q * 0.6, q * 0.8, q * 0.35, 0.6, 0, 7); c.fill();
        c.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; c.beginPath(); c.arc(x + ox + Math.cos(a) * q * 0.5, y + oy + Math.sin(a) * q * 0.5, q * 0.45, 0, 7); c.fill(); }
        c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(x + ox, y + oy, q * 0.28, 0, 7); c.fill();
      }
    }
  },

  // Rishton laganlari: firuza sir, ko'k bodom naqshi (bitta qatlamda bitta lagan)
  CERAMIC(c) {
    const C = S / 2;
    c.fillStyle = '#f4efe2'; c.fillRect(0, 0, S, S);
    const ring = (q, col) => { c.fillStyle = col; c.beginPath(); c.arc(C, C, q, 0, 7); c.fill(); };
    ring(252, '#0f4f8a'); ring(236, '#1aa5b0');
    c.fillStyle = '#ffffff'; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; c.beginPath(); c.arc(C + Math.cos(a) * 244, C + Math.sin(a) * 244, 4, 0, 7); c.fill(); }
    for (let i = 0; i < 8; i++) {
      c.save(); c.translate(C, C); c.rotate(i / 8 * 6.283);
      c.beginPath(); c.moveTo(0, -60); c.bezierCurveTo(70, -90, 60, -200, 0, -214); c.bezierCurveTo(-34, -190, -40, -110, 0, -60);
      c.fillStyle = '#103f86'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.stroke();
      c.fillStyle = '#6b3a1f'; c.beginPath(); c.ellipse(4, -150, 12, 30, 0.2, 0, 7); c.fill();
      c.restore();
    }
    ring(64, '#103f86'); ring(48, '#f2c14e'); c.fillStyle = '#103f86'; star(c, C, C, 40, 18, 8); c.fill(); ring(10, '#ffffff');
    const sh = c.createRadialGradient(C - 90, C - 110, 10, C - 90, C - 110, 150); sh.addColorStop(0, 'rgba(255,255,255,.55)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sh; c.fillRect(0, 0, S, S);
  },

  // Gulzor: zich mayda gullar
  FLOWERS(c, g, r) {
    c.fillStyle = '#3f7d2f'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 2200; i++) { const v = r.int(60, 140); c.fillStyle = `rgb(${v - 30},${v + 40},${v - 40})`; c.beginPath(); c.ellipse(r.range(0, S), r.range(0, S), r.range(3, 7), r.range(1.5, 3), r.range(0, 3), 0, 7); c.fill(); }
    for (let i = 0; i < 1500; i++) {
      const x = r.range(0, S), y = r.range(0, S), q = r.range(2.5, 5.5);
      c.fillStyle = r.pick(['#ff3b5c', '#ffd23f', '#ffffff', '#ff7ab8', '#b14dff', '#ff8a1f', '#ff3b5c']);
      c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,150,.9)'; c.beginPath(); c.arc(x, y, q * 0.35, 0, 7); c.fill();
    }
  },

  // O'ymakor yog'och: Xiva ustunlari va eshiklari
  CARVE(c, g, r) {
    c.fillStyle = gray(205); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) { const y = r.range(0, S), v = r.int(180, 230); c.strokeStyle = `rgba(${v},${v},${v},.5)`; c.lineWidth = r.range(1, 3); c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= S; x += 32) c.lineTo(x, y + Math.sin(x * 0.02 + i) * 4); c.stroke(); }
    const q = 256;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const x = i * q, y = j * q, cx = x + q / 2, cy = y + q / 2;
      c.strokeStyle = gray(90); c.lineWidth = 7; c.strokeRect(x + 14, y + 14, q - 28, q - 28);
      c.strokeStyle = gray(250); c.lineWidth = 3; c.strokeRect(x + 20, y + 20, q - 40, q - 40);
      for (const [rr2, col, lw] of [[86, gray(90), 9], [86, gray(250), 3], [52, gray(90), 7]]) { c.strokeStyle = col; c.lineWidth = lw; star(c, cx, cy, rr2, rr2 * 0.62, 8); c.stroke(); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; c.fillStyle = gray(110); c.beginPath(); c.ellipse(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 12, 5, a, 0, 7); c.fill(); }
      c.fillStyle = gray(120); c.beginPath(); c.arc(cx, cy, 12, 0, 7); c.fill();
      for (let k = 0; k < 10; k++) { c.fillStyle = gray(120); c.beginPath(); c.arc(x + 32 + k * 21, y + 32, 4, 0, 7); c.arc(x + 32 + k * 21, y + q - 32, 4, 0, 7); c.fill(); }
    }
  },

  // Peshtoq bag'allari uchun katta yulduzli mozaika
  ROSETTE(c) {
    const C = S / 2;
    c.fillStyle = '#163d8e'; c.fillRect(0, 0, S, S);
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) { c.fillStyle = '#f6f1e4'; star(c, x, y, 110, 70, 12); c.fill(); c.fillStyle = '#17a3a6'; star(c, x, y, 70, 44, 12); c.fill(); }
    for (const [k, col, rot] of [[236, '#17a3a6', 0], [200, '#f6f1e4', Math.PI / 12], [168, '#163d8e', 0], [132, '#e9b53b', Math.PI / 12], [96, '#17a3a6', 0], [60, '#f6f1e4', Math.PI / 12], [30, '#163d8e', 0]]) { c.fillStyle = col; star(c, C, C, k, k * 0.72, 12, rot); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.beginPath(); c.moveTo(C + Math.cos(a) * 40, C + Math.sin(a) * 40); c.lineTo(C + Math.cos(a) * 236, C + Math.sin(a) * 236); c.stroke(); }
  },

  // Muqarnas: qatma-qat tokchalar (peshtoq ichki gumbazi)
  MUQARNAS(c) {
    c.fillStyle = '#163d8e'; c.fillRect(0, 0, S, S);
    const rows = 8, h = S / rows, n = 8, w = S / n;
    for (let j = 0; j < rows; j++) for (let i = -1; i <= n; i++) {
      const x = i * w + (j % 2) * w / 2, y = j * h;
      const gr = c.createLinearGradient(0, y, 0, y + h); const top = j % 3 === 0 ? '#f6f1e4' : j % 3 === 1 ? '#3fc1c4' : '#e9cf8f';
      gr.addColorStop(0, top); gr.addColorStop(0.55, j % 3 === 1 ? '#17868f' : '#bfa577'); gr.addColorStop(1, '#2a3a6a');
      c.fillStyle = gr; c.beginPath(); c.moveTo(x + 3, y + h); c.lineTo(x + 3, y + h * 0.5); c.quadraticCurveTo(x + 3, y + 6, x + w / 2, y + 3); c.quadraticCurveTo(x + w - 3, y + 6, x + w - 3, y + h * 0.5); c.lineTo(x + w - 3, y + h); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,230,160,.6)'; c.lineWidth = 2; c.stroke();
    }
  },

  // O'zbekiston bayrog'i (tepa yarmida 2:1)
  FLAG(c) {
    for (const y0 of [0, 256]) {
      c.fillStyle = '#0099b5'; c.fillRect(0, y0, S, 85); c.fillStyle = '#ce1126'; c.fillRect(0, y0 + 85, S, 5); c.fillStyle = '#ffffff'; c.fillRect(0, y0 + 90, S, 76);
      c.fillStyle = '#ce1126'; c.fillRect(0, y0 + 166, S, 5); c.fillStyle = '#1eb53a'; c.fillRect(0, y0 + 171, S, 85);
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(70, y0 + 42, 30, 0, 7); c.fill(); c.fillStyle = '#0099b5'; c.beginPath(); c.arc(81, y0 + 42, 26, 0, 7); c.fill();
      c.fillStyle = '#ffffff'; const rows = [[3, 18], [4, 42], [5, 66]];
      for (const [n, y] of rows) for (let i = 0; i < n; i++) { star(c, 186 - i * 24 + (5 - n) * 0, y0 + y, 7, 2.9, 5, -Math.PI / 2); c.fill(); }
    }
  },

  // Barglar: daraxt shoxlari uchun (rangi uchi bilan beriladi)
  LEAVES(c, g, r) {
    c.fillStyle = gray(120); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const x = r.range(0, S), y = r.range(0, S), q = r.range(5, 11), a = r.range(0, 6.3), v = r.int(150, 255);
      for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) {
        const X = x + ox, Y = y + oy; if (X < -12 || X > S + 12 || Y < -12 || Y > S + 12) continue;
        c.fillStyle = `rgba(40,40,40,.35)`; c.beginPath(); c.ellipse(X + 1.5, Y + 2, q, q * 0.45, a, 0, 7); c.fill();
        c.fillStyle = gray(v); c.beginPath(); c.ellipse(X, Y, q, q * 0.45, a, 0, 7); c.fill();
      }
    }
  },

  // G'isht yotqizilgan yo'lak (juft-juft, galma-galdan)
  BRICKPAVE(c, g, r) {
    c.fillStyle = gray(150); c.fillRect(0, 0, S, S);
    const q = 64;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) {
      const v = r.int(215, 250), hz = (i + j) % 2, x = i * q + (hz ? 2 : k * 32 + 2), y = j * q + (hz ? k * 32 + 2 : 2), w = hz ? q - 4 : 28, h = hz ? 28 : q - 4;
      c.fillStyle = `rgb(${v},${v - 6},${v - 14})`; c.fillRect(x, y, w, h);
    }
    noise(c, r, 2500, 150, 255, 3, 0.22);
  },

  // Notekis tosh plitalar
  SLABS(c, g, r, k) { cells(c, r, 6, 6, (v, e, id) => { const t = 226 + (id * 53 % 26); return e < 3 ? [150, 146, 140] : [t - v * 18, t - 2 - v * 18, t - 8 - v * 18]; }, k); noise(c, r, 2000, 150, 255, 3, 0.2); },
};

/** Voronoy kataklari (tosh, plita): n×m katakdagi tasodifiy nuqtalar; color(yorug'lik, chegaragacha px, raqam) */
function cells(c, r, n, m, color, k) {
  const pts = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) pts.push([(i + r.range(0.15, 0.85)) / n * S, (j + r.range(0.15, 0.85)) / m * S]);
  const N = Math.min(k?.size || S, 256), sc = S / N, img = c.createImageData(N, N), d = img.data, cw = S / n, ch = S / m;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = (x + 0.5) * sc, py = (y + 0.5) * sc, ci = Math.floor(px / cw), cj = Math.floor(py / ch);
    let a = 1e9, b = 1e9, id = 0, ax = 0, ay = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj, wi = (i + n) % n, wj = (j + m) % m, p = pts[wj * n + wi];
      const qx = p[0] + (i - wi) / n * S, qy = p[1] + (j - wj) / m * S, dx = px - qx, dy = py - qy, q = dx * dx + dy * dy;
      if (q < a) { b = a; a = q; id = wj * n + wi; ax = dx; ay = dy; } else if (q < b) b = q;
    }
    const e = Math.sqrt(b) - Math.sqrt(a), shade = Math.max(-1, Math.min(1, -(ax + ay) / cw));
    const [R, G, B] = color(shade * 0.5 + 0.5, e, id), o = (y * N + x) * 4;
    d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
  }
  const t = document.createElement('canvas'); t.width = t.height = N; t.getContext('2d').putImageData(img, 0, 0);
  c.save(); c.imageSmoothingEnabled = true; c.drawImage(t, 0, 0, S, S); c.restore();
}


function rr(c, x, y, w, h, q) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, q) : c.rect(x, y, w, h); }

function drawSigns(c, g, from) {
  c.fillStyle = '#333'; c.fillRect(0, 0, S, S);
  SIGNS.slice(from, from + 8).forEach(([text, bg, fg, lit], k) => {
    const x = (k % 2) * 256, y = Math.floor(k / 2) * 128;
    c.fillStyle = bg; c.fillRect(x, y, 256, 128);
    c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(x + 9, y + 9, 238, 110);
    let size = 70; const words = text.split(' ');
    const lines = text.length > 9 && words.length > 1 ? (words.length === 2 ? words : [words[0], words.slice(1).join(' ')]) : [text];
    do { size -= 2; c.font = `900 ${size}px ${FONT}`; } while ((Math.max(...lines.map((t) => c.measureText(t).width)) > 212 || size * lines.length > 96) && size > 14);
    for (const k2 of [c, g]) {
      if (k2 === g && !lit) continue;
      k2.font = c.font; k2.textAlign = 'center'; k2.textBaseline = 'middle';
      k2.fillStyle = k2 === c ? fg : gray(128);
      lines.forEach((t, i) => k2.fillText(t, x + 128, y + 67 + (i - (lines.length - 1) / 2) * size * 0.98));
    }
  });
}

/** Qatlamli teksturani yasaydi. size — 512 (asl o'lcham) yoki kuchsiz telefonlarda 384. */
export async function makeAtlas(size, onStep) {
  const mk = () => { const k = document.createElement('canvas'); k.width = k.height = size; return k.getContext('2d', { willReadFrequently: true }); };
  const c = mk(), g = mk(), n = NAMES.length, data = new Uint8Array(size * size * 4 * n), k2d = { size };
  for (let i = 0; i < n; i++) {
    for (const k of [c, g]) { k.setTransform(size / S, 0, 0, size / S, 0, 0); k.globalAlpha = 1; k.fillStyle = '#fff'; k.fillRect(0, 0, S, S); }
    const name = NAMES[i];
    if (name.startsWith('SIGN')) drawSigns(c, g, +name[4] * 8); else draw[name](c, g, makeRng(100 + i), k2d);
    const a = c.getImageData(0, 0, size, size).data, m = g.getImageData(0, 0, size, size).data;
    const row = size * 4, base = i * size * row;
    for (let y = 0; y < size; y++) {                     // canvasda tepadan, teksturada pastdan
      const src = (size - 1 - y) * row, dst = base + y * row;
      for (let x = 0; x < row; x += 4) { data[dst + x] = a[src + x]; data[dst + x + 1] = a[src + x + 1]; data[dst + x + 2] = a[src + x + 2]; data[dst + x + 3] = m[src + x]; }
    }
    if (i % 4 === 3) { onStep?.((i + 1) / n); await new Promise((r) => setTimeout(r)); }
  }
  const t = new THREE.DataArrayTexture(data, size, size, n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; };            // videokartaga o'tgach, xotirani bo'shatamiz
  return t;
}

/** Yumshoq dog', uchqun va halqa: zarralar uchun 2×2 jadval */
export function makeParticleTexture() {
  const k = document.createElement('canvas'); k.width = k.height = 256; const c = k.getContext('2d');
  const soft = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); a.forEach(([p, v]) => g.addColorStop(p, `rgba(255,255,255,${v})`)); c.fillStyle = g; c.fillRect(x - 64, y - 64, 128, 128); };
  soft(64, 64, 62, [[0, 1], [0.35, 0.75], [1, 0]]);
  c.save(); c.translate(192, 64); c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 10; star(c, 0, 0, 56, 11, 4); c.fill(); c.restore();
  soft(64, 192, 62, [[0, 0], [0.7, 0], [0.84, 1], [1, 0]]);
  c.fillStyle = '#fff'; c.save(); c.translate(192, 192); star(c, 0, 0, 52, 40, 8); c.fill(); c.restore();
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.NoColorSpace; return t;
}
