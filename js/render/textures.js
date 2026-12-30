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
];
/** Yozuvning teksturadagi o'rni: {layer, uv} */
export function sign(text) {
  const i = SIGNS.findIndex((s) => s[0] === text);
  const k = i % 8, col = k % 2, row = Math.floor(k / 2), e = 0.004;
  return { layer: L.SIGN0 + Math.floor(i / 8), uv: [col / 2 + e, 1 - (row + 1) / 4 + e, (col + 1) / 2 - e, 1 - row / 4 - e] };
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

  GRAVEL(c, g, r) {
    c.fillStyle = gray(196); c.fillRect(0, 0, S, S);
    for (let i = 0; i < 4200; i++) {
      const v = r.int(176, 250), x = r.range(0, S), y = r.range(0, S), q = r.range(3, 7.5);
      c.fillStyle = 'rgba(60,50,42,.28)'; c.beginPath(); c.ellipse(x + 1.5, y + 2.2, q, q * 0.75, r.range(0, 3), 0, 7); c.fill();
      c.fillStyle = `rgb(${v},${v - 5},${v - 12})`; c.beginPath(); c.ellipse(x, y, q, q * 0.75, r.range(0, 3), 0, 7); c.fill();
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
};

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

/** Qatlamli teksturani yasaydi. size — 512 yoki kuchsizroq telefonlarda 256. */
export async function makeAtlas(size, onStep) {
  const mk = () => { const k = document.createElement('canvas'); k.width = k.height = size; return k.getContext('2d', { willReadFrequently: true }); };
  const c = mk(), g = mk(), n = NAMES.length, data = new Uint8Array(size * size * 4 * n);
  for (let i = 0; i < n; i++) {
    for (const k of [c, g]) { k.setTransform(size / S, 0, 0, size / S, 0, 0); k.globalAlpha = 1; k.fillStyle = '#fff'; k.fillRect(0, 0, S, S); }
    const name = NAMES[i];
    if (name.startsWith('SIGN')) drawSigns(c, g, +name[4] * 8); else draw[name](c, g, makeRng(100 + i));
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
