// Rank kiyimlari: 25 ta alohida to'plam (bir xil kiyimning rangini almashtirish emas — har birining o'z shakli va qismlari).
// Har bir qism Bola suyagiga biriktiriladi (Turish pozasida o'lchangan joyga qo'yiladi, keyin suyak bilan harakatlanadi)
// va o'z animatsiyasiga ega (aylanish, tebranish, hilpirash, orbita, nur urishi). Kiyimlar koddan yasalgan 3D geometriya —
// tashqi fayl kerak emas. Faqat Bola modelida ko'rinadi (bosh kiyim kabi: koddan yasalgan qahramonlar shakli boshqacha).
import * as THREE from 'three';
import { Builder } from './builder.js';

const TAU = Math.PI * 2, { sin, cos, PI } = Math;

// ---------- Bola tanasidagi nuqtalar (guruh koordinatalarida, Turish pozasi; yuz −Z ga qaragan, +X — o'ng) ----------
const A = {
  crown: ['Head', -0.005, 1.56, 0.015], top: ['Head', -0.005, 1.69, 0.02], halo: ['Head', -0.005, 1.87, 0.03],
  headBack: ['Head', -0.005, 1.5, 0.27], face: ['Head', -0.005, 1.5, -0.2], horns: ['Head', -0.005, 1.6, 0.02],
  back: ['Spine2', -0.02, 1.1, 0.12], chest: ['Spine2', -0.02, 1.08, -0.11], neck: ['Spine2', -0.02, 1.2, 0.0],
  waist: ['Hips', -0.013, 0.86, 0.01],
  shL: ['LeftArm', -0.19, 1.19, 0.01], shR: ['RightArm', 0.15, 1.19, 0.0],
  wrL: ['LeftForeArm', -0.238, 0.83, -0.04], wrR: ['RightForeArm', 0.18, 0.84, -0.095],
  hdL: ['LeftHand', -0.246, 0.72, -0.07], hdR: ['RightHand', 0.189, 0.73, -0.125],
  anL: ['LeftFoot', -0.131, 0.13, -0.05], anR: ['RightFoot', 0.136, 0.13, 0.044],
  ftL: ['LeftFoot', -0.131, 0.015, -0.07], ftR: ['RightFoot', 0.136, 0.015, 0.0],
  body: ['pivot', 0, 1.0, 0.02], ground: ['pivot', 0, 0.02, 0.02], above: ['pivot', 0, 2.05, 0.02],
};

// ---------- Yordamchi shakllar ----------
/** Qirrali javohir (yuqori va pastki konus) */
function gem(b, x, y, z, r, h, c, glow = 0.5, seg = 6) { b.lathe(x, y, z, [[0.0005, -h * 0.55], [r, 0], [r * 0.62, h * 0.3], [0.0005, h * 0.42]], seg, { c, glow, gloss: 1 }); }
/** Konus (tikan, shox) */
function cone(b, x, y, z, r, h, c, o = {}) { b.lathe(x, y, z, [[r, 0], [r * (o.mid ?? 0.55), h * 0.55], [0.0006, h]], o.seg || 6, { c, ...o }); }
/** Halqa (torus) XZ tekisligida */
function ring(b, r, tr, c, o = {}, seg = 28) { const p = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; p.push([cos(a) * r, o.y || 0, sin(a) * r * (o.sz || 1)]); } b.tube(p, tr, o.ts || 6, { c, ...o }); }
/** Yassi shakl: XY tekislikdagi ko'pburchak, qalinligi t (markazi z = 0). Birinchi nuqtadan hamma nuqta ko'rinishi kerak */
function plate(b, pts, t, c, o = {}) { b.extrude(pts, -t / 2, t / 2, { c, ...o }); }
/** Pat: ildizdan uchigacha cho'zilgan yaproqsimon yassi shakl (uzunligi L, eni w) */
function feather(b, L, w, c, o = {}) { plate(b, [[0, 0], [w * 0.5, L * 0.18], [w * 0.55, L * 0.55], [w * 0.28, L * 0.88], [0, L], [-w * 0.28, L * 0.88], [-w * 0.55, L * 0.55], [-w * 0.5, L * 0.18]], o.t || 0.012, c, o); }
/** Plash: yoy bo'ylab bir nechta ikki tomonlama bo'lak (yuqori cheti ildizda, pastga osilgan) */
function cape(b, w, h, c, c2, o = {}) {
  const n = o.n || 5, arc = o.arc ?? 1.1, R = w / arc, flare = o.flare ?? 1.35;
  for (let i = 0; i < n; i++) {
    const a0 = -arc / 2 + i / n * arc, a1 = a0 + arc / n, P = (a, y, k) => [sin(a) * R * k, y, (1 - cos(a)) * R * 0.5 * k + (o.z || 0)];
    b.sheet(P(a0, 0, 1), P(a1, 0, 1), P(a1, -h, flare), P(a0, -h, flare), 1, 3, { c: c2 ?? c, top: c, glow: o.glow || 0, gloss: o.gloss });
  }
}
/** Yelka sovuti: qatlamli yarim gumbaz */
function pauldron(b, s, r, c, c2, layers = 3) { for (let i = 0; i < layers; i++) b.ball(s * i * 0.01, -i * 0.04, 0, r - i * 0.012, r * 0.55, r - i * 0.008, { seg: 12, rows: 6, c: i ? c2 : c, top: c }); }
/** Bilakuzuk (bilakka kiyiladigan halqa) */
function cuff(b, r, h, c, c2, o = {}) { b.lathe(0, -h / 2, 0, [[r, 0], [r * 1.08, h * 0.5], [r, h]], o.seg || 12, { c, top: c2 ?? c, glow: o.glow || 0 }); }
/** Yulduz: n uchli yassi yulduz (XY tekisligida) */
function star(b, r, n, c, o = {}) { const p = [[0, 0]]; for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU + PI / 2, q = i % 2 ? r * (o.inner ?? 0.45) : r; p.push([cos(a) * q, sin(a) * q]); } plate(b, p, o.t || 0.02, c, o); }

/** Kiyim qismi: at — nuqta nomi, build — geometriya (nuqta atrofida), anim — animatsiya, tag — back/head/handL/handR (yashirish uchun) */
const part = (at, build, o = {}) => ({ at, build, ...o });
/** Qanotlar: har tomon alohida qism (simmetrik qoqiladi). build(b, s) — s: −1 chap, 1 o'ng */
const wings = (build, a = 0.12) => [-1, 1].map((s) => part('back', (b) => build(b, s), { tag: 'back', anim: { wing: a * s } }));

// ---------- 25 ta kiyim ----------
// Har bir kiyim: { parts: [...], aura?: effekt turi, style?: yugurish uslubi }
export const OUTFITS = {
  // 1. DIAMOND — kristall toj, yelkalarda olmos, kristall bilakuzuklar
  diamond: { parts: [
    part('crown', (b) => { ring(b, 0.232, 0.014, 0xc9f6ff, { gloss: 1 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, h = i % 2 ? 0.08 : 0.15; b.push(cos(a) * 0.232, 0.01, sin(a) * 0.232); gem(b, 0, h * 0.42, 0, 0.03, h, 0x8fe9ff, 0.35, 5); b.pop(); } }, { tag: 'head' }),
    part('shL', (b) => gem(b, 0, 0.02, 0, 0.06, 0.14, 0x9ff0ff, 0.45)), part('shR', (b) => gem(b, 0, 0.02, 0, 0.06, 0.14, 0x9ff0ff, 0.45)),
    part('wrL', (b) => { cuff(b, 0.05, 0.05, 0xdffaff, 0x7fe3ff); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; gem(b, cos(a) * 0.056, 0, sin(a) * 0.056, 0.012, 0.03, 0xffffff, 0.6, 4); } }),
    part('wrR', (b) => { cuff(b, 0.05, 0.05, 0xdffaff, 0x7fe3ff); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; gem(b, cos(a) * 0.056, 0, sin(a) * 0.056, 0.012, 0.03, 0xffffff, 0.6, 4); } }),
    part('above', (b) => gem(b, 0, 0, 0, 0.05, 0.12, 0xbff6ff, 0.9, 8), { anim: { spin: 1.6, bob: 0.03 } }),
  ] },
  // 2. MYTHIC — ajdar: egilgan shoxlar, qatlamli tangachali yelkalar, tikanli quyruq-plash
  mythic: { parts: [
    part('horns', (b) => { for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([s * (0.12 + t * 0.12), 0.02 + t * 0.2 - t * t * 0.06, 0.05 + t * t * 0.16]); } b.tube(p, p.map((_, i) => 0.034 * (1 - i / 9) + 0.004), 7, { c: 0x2e1a47, top: 0xb06cff }); } }, { tag: 'head' }),
    part('shL', (b) => { for (let i = 0; i < 4; i++) { b.push(-i * 0.018, -i * 0.03, 0, 0, 1, 0, 0.25 * i); b.ball(0, 0, 0, 0.085 - i * 0.01, 0.03, 0.08, { seg: 8, rows: 4, c: i % 2 ? 0x1f8f5f : 0x3ddc97, top: 0x7dffc4 }); b.pop(); } }),
    part('shR', (b) => { for (let i = 0; i < 4; i++) { b.push(i * 0.018, -i * 0.03, 0, 0, 1, 0, -0.25 * i); b.ball(0, 0, 0, 0.085 - i * 0.01, 0.03, 0.08, { seg: 8, rows: 4, c: i % 2 ? 0x1f8f5f : 0x3ddc97, top: 0x7dffc4 }); b.pop(); } }),
    part('back', (b) => { for (let i = 0; i < 6; i++) { b.push(0, 0.08 - i * 0.07, 0.02); cone(b, 0, 0, 0, 0.03 - i * 0.003, 0.09 - i * 0.008, 0xb06cff, { seg: 4 }); b.pop(); } cape(b, 0.32, 0.42, 0x3ddc97, 0x14523a, { n: 4, arc: 0.9, flare: 1.2, z: 0.01 }); }, { tag: 'back', anim: { flutter: -0.18 } }),
  ] },
  // 3. DIVINE — aylanuvchi oltin halo, patli farishta qanotlari, oltin bilakuzuklar
  divine: { parts: [
    part('halo', (b) => { ring(b, 0.16, 0.016, 0xffe08a, { glow: 1 }); ring(b, 0.13, 0.006, 0xfffdf2, { glow: 1 }); }, { anim: { spin: 0.8, bob: 0.02 } }),
    ...wings((b, s) => { for (let i = 0; i < 7; i++) { b.push(s * 0.04, 0.02, 0.02, 0, 1, 0, s * (-0.35 - i * 0.2)); b.push(0, 0, 0, s * 0.35); feather(b, 0.42 - i * 0.03, 0.09, i % 2 ? 0xfff6dc : 0xffffff, { glow: 0.08 }); b.pop(); b.pop(); } }, 0.12),
    part('wrL', (b) => { cuff(b, 0.05, 0.06, 0xffd76a, 0xfff3c2); ring(b, 0.058, 0.006, 0xffffff, { glow: 0.6 }); }),
    part('wrR', (b) => { cuff(b, 0.05, 0.06, 0xffd76a, 0xfff3c2); ring(b, 0.058, 0.006, 0xffffff, { glow: 0.6 }); }),
  ] },
  // 4. CELESTIAL — bosh atrofida uch yulduz orbitasi, yulduzli to'q ko'k plash, orqada yarim oy
  celestial: { parts: [
    part('top', (b) => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.push(cos(a) * 0.3, 0.02 + (i - 1) * 0.02, sin(a) * 0.3, a); star(b, 0.05, 5, 0xeaf2ff, { glow: 1, t: 0.015 }); b.pop(); } ring(b, 0.3, 0.003, 0x8fb4ff, { glow: 0.8, seg: 40 }); }, { anim: { spin: 1.2 } }),
    part('back', (b) => { cape(b, 0.34, 0.5, 0x1b2a6b, 0x0c1338, { n: 5, arc: 1.0, flare: 1.35 }); for (let i = 0; i < 14; i++) { const x = ((i * 37) % 11 - 5) * 0.026, y = -0.06 - ((i * 53) % 9) * 0.05; b.ball(x, y, 0.03 + Math.abs(x) * 0.5, 0.008, 0.008, 0.004, { seg: 5, rows: 3, c: 0xffffff, glow: 1 }); } }, { tag: 'back', anim: { flutter: -0.22 } }),
    part('headBack', (b) => { const p = []; for (let i = 0; i <= 14; i++) { const a = -2.3 + i / 14 * 4.6; p.push([sin(a) * 0.16, 0.02 + cos(a) * 0.16, 0]); } b.tube(p, p.map((_, i) => 0.006 + 0.028 * sin(i / 14 * PI)), 6, { c: 0xdfe8ff, glow: 0.7 }); }, { anim: { bob: 0.015 } }),
  ] },
  // 5. IMMORTAL — feniks: olovli qanotlar, boshda olov tarog'i, cho'g'li etik halqalari
  immortal: { parts: [
    ...wings((b, s) => { for (let i = 0; i < 6; i++) { b.push(s * 0.05, 0.05 - i * 0.02, 0.03, 0, 1, 0, s * (-0.6 - i * 0.22)); b.push(0, 0, 0, s * 0.5); plate(b, [[0, 0], [0.05, 0.12], [0.03, 0.3 - i * 0.02], [0, 0.42 - i * 0.03], [-0.03, 0.22], [-0.04, 0.08]], 0.014, i % 2 ? 0xff8a3d : 0xffd23f, { glow: 0.85 }); b.pop(); b.pop(); } }, 0.2),
    part('top', (b) => { for (let i = 0; i < 5; i++) { b.push(0, -0.02, -0.12 + i * 0.07, 0, 1, -0.5 + i * 0.22); cone(b, 0, 0, 0, 0.035, 0.12 + sin(i / 4 * PI) * 0.08, i % 2 ? 0xff5a1f : 0xffc531, { glow: 0.9, seg: 5, mid: 0.7 }); b.pop(); } }, { tag: 'head', anim: { pulse: 0.06 } }),
    part('anL', (b) => { ring(b, 0.07, 0.012, 0xffb347, { glow: 1 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.push(cos(a) * 0.07, 0, sin(a) * 0.07, -a); cone(b, 0, 0, 0, 0.015, 0.06, 0xff6a1f, { glow: 1, seg: 4 }); b.pop(); } }),
    part('anR', (b) => { ring(b, 0.07, 0.012, 0xffb347, { glow: 1 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.push(cos(a) * 0.07, 0, sin(a) * 0.07, -a); cone(b, 0, 0, 0, 0.015, 0.06, 0xff6a1f, { glow: 1, seg: 4 }); b.pop(); } }),
  ], aura: 'embers' },
  // 6. ETERNAL — orqada suzuvchi qum soati, ko'krakda soat siferblati, bronza tishli g'ildirak yelkalar
  eternal: { parts: [
    part('back', (b) => { b.push(0, 0.02, 0.16); b.cyl(0, 0.13, 0, 0.09, 0.09, 0.02, 10, { c: 0xc08552, top: 0xe0a870 }); b.cyl(0, -0.15, 0, 0.09, 0.09, 0.02, 10, { c: 0xc08552, top: 0xe0a870 }); b.lathe(0, -0.13, 0, [[0.07, 0], [0.015, 0.13], [0.07, 0.26]], 12, { c: 0x9ff3ea, glow: 0.35, gloss: 1 }); b.lathe(0, -0.13, 0, [[0.05, 0], [0.008, 0.08]], 10, { c: 0xf2d38a, glow: 0.4 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.cyl(cos(a) * 0.085, -0.13, sin(a) * 0.085, 0.008, 0.008, 0.26, 5, { c: 0xa06a3a }); } b.pop(); }, { tag: 'back', anim: { bob: 0.025, spinY: 0.6 } }),
    part('chest', (b) => { b.push(0, 0, -0.01, 0, 1, PI / 2); b.cyl(0, 0, 0, 0.07, 0.07, 0.015, 16, { c: 0xc08552, top: 0xf6efe0 }); b.pop(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(cos(a) * 0.055, sin(a) * 0.055 - 0.004, -0.027, 0.008, 0.008, 0.005, { c: 0x2ec4b6, glow: 0.8 }); } }),
    part('chest', (b) => { b.box(0, 0, -0.032, 0.008, 0.05, 0.004, { c: 0x123, glow: 0.2 }); }, { anim: { spinZ: -1.2 } }),
    part('shL', (b) => { b.push(0, 0.01, 0, 0, 1, 0, PI / 2); b.cyl(0, -0.02, 0, 0.075, 0.075, 0.04, 12, { c: 0xa06a3a, top: 0xc08552 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(cos(a) * 0.082, -0.02, sin(a) * 0.082, 0.022, 0.04, 0.022, { c: 0xc08552 }); } b.pop(); }, { anim: { spinX: 0.8 } }),
    part('shR', (b) => { b.push(0, 0.01, 0, 0, 1, 0, PI / 2); b.cyl(0, -0.02, 0, 0.075, 0.075, 0.04, 12, { c: 0xa06a3a, top: 0xc08552 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(cos(a) * 0.082, -0.02, sin(a) * 0.082, 0.022, 0.04, 0.022, { c: 0xc08552 }); } b.pop(); }, { anim: { spinX: -0.8 } }),
  ] },
  // 7. TRANSCENDENT — aylanib yuradigan lotus barglari, peshonada uchinchi ko'z diademasi, bilakda suzuvchi lentalar
  transcendent: { parts: [
    part('body', (b) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.push(cos(a) * 0.42, sin(i * 1.7) * 0.15, sin(a) * 0.42, -a, 1, 0.5); plate(b, [[0, 0], [0.04, 0.05], [0.03, 0.12], [0, 0.16], [-0.03, 0.12], [-0.04, 0.05]], 0.01, i % 2 ? 0xff9ecf : 0xd27cff, { glow: 0.6 }); b.pop(); } }, { anim: { spin: 0.9 } }),
    part('face', (b) => { const p = []; for (let i = 0; i <= 12; i++) { const a = -1.2 + i / 12 * 2.4; p.push([sin(a) * 0.2, 0.08 + (1 - cos(a)) * 0.05, 0.2 - cos(a) * 0.2]); } b.tube(p, 0.008, 5, { c: 0xffd3f0, glow: 0.4 }); b.push(0, 0.1, -0.012, 0, 1, PI / 2); gem(b, 0, 0, 0, 0.022, 0.05, 0xd27cff, 1, 6); b.pop(); }, { tag: 'head' }),
    part('wrL', (b) => { for (let k = 0; k < 2; k++) { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * TAU * 1.5 + k * PI; p.push([cos(a) * (0.07 + t * 0.03), -0.04 + t * 0.12, sin(a) * (0.07 + t * 0.03)]); } b.tube(p, 0.006, 4, { c: k ? 0xff9ecf : 0xe6b3ff, glow: 0.7 }); } }, { anim: { spin: 2 } }),
    part('wrR', (b) => { for (let k = 0; k < 2; k++) { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * TAU * 1.5 + k * PI; p.push([cos(a) * (0.07 + t * 0.03), -0.04 + t * 0.12, sin(a) * (0.07 + t * 0.03)]); } b.tube(p, 0.006, 4, { c: k ? 0xff9ecf : 0xe6b3ff, glow: 0.7 }); } }, { anim: { spin: -2 } }),
  ], aura: 'petals' },
  // 8. SUPREME — xochli katta qirol toji, og'ir yelka zirhi, oltin hoshiyali qizil plash, qo'lqoplar
  supreme: { parts: [
    part('crown', (b) => { b.lathe(0, 0, 0, [[0.235, 0], [0.24, 0.05], [0.236, 0.06]], 20, { c: 0xffcf4a, top: 0xffe58a, gloss: 1 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.push(cos(a) * 0.238, 0.055, sin(a) * 0.238, -a + PI / 2); plate(b, [[0, 0], [0.045, 0], [0.03, 0.08], [0, 0.13], [-0.03, 0.08], [-0.045, 0]], 0.014, 0xffcf4a, { gloss: 1 }); b.pop(); b.ball(cos(a) * 0.24, 0.03, sin(a) * 0.24, 0.016, 0.016, 0.01, { seg: 6, rows: 4, c: i % 2 ? 0xff4d5e : 0x3b82f6, glow: 0.3 }); } b.push(0, 0.2, -0.05); b.box(0, 0, 0, 0.018, 0.09, 0.018, { c: 0xffcf4a }); b.box(0, 0.045, 0, 0.06, 0.018, 0.018, { c: 0xffcf4a }); b.pop(); }, { tag: 'head' }),
    part('shL', (b) => pauldron(b, -1, 0.1, 0xb8232f, 0xffcf4a, 3)), part('shR', (b) => pauldron(b, 1, 0.1, 0xb8232f, 0xffcf4a, 3)),
    part('back', (b) => { cape(b, 0.38, 0.55, 0xd7263d, 0x7a0f1c, { n: 6, arc: 1.15, flare: 1.4 }); b.push(0, 0.01, 0.01); ring(b, 0.15, 0.012, 0xffcf4a, { sz: 0.35 }); b.pop(); }, { tag: 'back', anim: { flutter: -0.25 } }),
    part('hdL', (b) => { b.ball(0, 0.02, 0, 0.055, 0.05, 0.055, { seg: 10, rows: 6, c: 0xffcf4a, top: 0xffe58a }); }, { tag: 'handL' }),
    part('hdR', (b) => { b.ball(0, 0.02, 0, 0.055, 0.05, 0.055, { seg: 10, rows: 6, c: 0xffcf4a, top: 0xffe58a }); }),
  ] },
  // 9. INFINITY — orqada suzuvchi ∞ halqasi, yorug' vizor, etikda nurli chiziqlar
  infinity: { parts: [
    part('back', (b) => { b.push(0, 0.05, 0.14); const p = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * TAU, d = 1 + sin(t) ** 2; p.push([cos(t) / d * 0.2, sin(t) * cos(t) / d * 0.2, sin(t * 2) * 0.02]); } b.tube(p, 0.018, 6, { c: 0x9d7bff, glow: 0.9 }); b.pop(); }, { tag: 'back', anim: { bob: 0.03, spinZ: 0 } }),
    part('face', (b) => { const p = []; for (let i = 0; i <= 14; i++) { const a = -1.15 + i / 14 * 2.3; p.push([sin(a) * 0.205, 0, 0.205 - cos(a) * 0.205]); } b.tube(p, [0.018, 0.024, 0.026, 0.027, 0.027, 0.027, 0.027, 0.027, 0.027, 0.027, 0.027, 0.027, 0.026, 0.024, 0.018], 6, { c: 0x4de1ff, glow: 0.8 }); }, { tag: 'head' }),
    part('anL', (b) => { ring(b, 0.068, 0.01, 0x4de1ff, { glow: 1 }); ring(b, 0.068, 0.008, 0x9d7bff, { glow: 1, y: -0.05 }); }),
    part('anR', (b) => { ring(b, 0.068, 0.01, 0x4de1ff, { glow: 1 }); ring(b, 0.068, 0.008, 0x9d7bff, { glow: 1, y: -0.05 }); }),
  ] },
  // 10. OMNIPOTENT — kosmik xudo: uzun tumanlik plash, yetti sharli orbital toj, bosh ortida aylanuvchi galaktika gardishi,
  //     energiya qo'lqoplari, oyoq ostida uchuvchi halqalar + o'ziga xos yugurish (havoda sirpanib uchish) va kosmik aura
  omnipotent: { parts: [
    part('top', (b) => { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.ball(cos(a) * 0.26, 0.04, sin(a) * 0.26, 0.03, 0.03, 0.03, { seg: 8, rows: 5, c: i % 2 ? 0xffd166 : 0xb98cff, glow: 1 }); } ring(b, 0.26, 0.004, 0xffe6a8, { glow: 1, seg: 42 }); }, { anim: { spin: 1.4 } }),
    part('headBack', (b) => { for (let k = 0; k < 3; k++) { const p = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = t * TAU * 0.9 + k * TAU / 3, r = 0.04 + t * 0.24; p.push([cos(a) * r, sin(a) * r, 0]); } b.tube(p, p.map((_, i) => 0.004 + 0.012 * (1 - i / 31)), 5, { c: k === 0 ? 0xffd166 : k === 1 ? 0xb98cff : 0x7fd8ff, glow: 1 }); } b.ball(0, 0, 0, 0.045, 0.045, 0.02, { seg: 10, rows: 6, c: 0xfff3c8, glow: 1 }); }, { anim: { spinZ: 0.7 } }),
    part('back', (b) => { cape(b, 0.4, 0.7, 0x2a0f5c, 0x0b0420, { n: 7, arc: 1.2, flare: 1.55, glow: 0.05 }); for (let i = 0; i < 24; i++) { const x = ((i * 29) % 13 - 6) * 0.025, y = -0.05 - ((i * 47) % 13) * 0.05; b.ball(x * (1 + -y * 0.6), y, 0.02 + Math.abs(x) * 0.4 - y * 0.08, 0.007, 0.007, 0.004, { seg: 5, rows: 3, c: i % 3 ? 0xffffff : 0xffd166, glow: 1 }); } b.push(0, 0.02, 0.01); ring(b, 0.17, 0.012, 0xffd166, { sz: 0.35, glow: 0.6 }); b.pop(); }, { tag: 'back', anim: { flutter: -0.32 } }),
    part('wrL', (b) => { cuff(b, 0.055, 0.08, 0x3a1a7a, 0xffd166, { glow: 0.2 }); ring(b, 0.07, 0.008, 0xb98cff, { glow: 1 }); }, { anim: { pulse: 0.05 } }),
    part('wrR', (b) => { cuff(b, 0.055, 0.08, 0x3a1a7a, 0xffd166, { glow: 0.2 }); ring(b, 0.07, 0.008, 0xb98cff, { glow: 1 }); }, { anim: { pulse: 0.05 } }),
    part('ftL', (b) => { ring(b, 0.1, 0.008, 0xffd166, { glow: 1 }); ring(b, 0.065, 0.006, 0xb98cff, { glow: 1, y: -0.03 }); }, { anim: { spin: 3 } }),
    part('ftR', (b) => { ring(b, 0.1, 0.008, 0xffd166, { glow: 1 }); ring(b, 0.065, 0.006, 0xb98cff, { glow: 1, y: -0.03 }); }, { anim: { spin: -3 } }),
  ], aura: 'cosmic', style: 'hover' },
  // 11. ABSOLUTE — atrofida uchuvchi kublar, burchakli kristall vizor, yelkada prizma piramidalar
  absolute: { parts: [
    part('body', (b) => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.push(cos(a) * 0.45, 0.35 - i * 0.25, sin(a) * 0.45, a, 1, 0.6, 0.6); b.box(0, -0.045, 0, 0.09, 0.09, 0.09, { c: i === 1 ? 0x1a1c24 : 0xf4f7ff, top: 0xffffff, glow: i === 1 ? 0 : 0.2, gloss: 1 }); b.pop(); } }, { anim: { spin: 1.1, bob: 0.04 } }),
    part('face', (b) => plate(b, [[0, -0.03], [0.2, 0.0], [0.19, 0.045], [0.06, 0.06], [0, 0.03], [-0.06, 0.06], [-0.19, 0.045], [-0.2, 0.0]], 0.03, 0x1a1c24, { glow: 0.05, gloss: 1 }), { tag: 'head' }),
    part('face', (b) => plate(b, [[0, -0.005], [0.17, 0.012], [0.16, 0.032], [0, 0.02], [-0.16, 0.032], [-0.17, 0.012]], 0.036, 0xf4f7ff, { glow: 0.9 }), { tag: 'head' }),
    part('shL', (b) => b.lathe(0, 0, 0, [[0.085, 0], [0.0005, 0.13]], 4, { c: 0xf4f7ff, gloss: 1, glow: 0.1 })),
    part('shR', (b) => b.lathe(0, 0, 0, [[0.085, 0], [0.0005, 0.13]], 4, { c: 0x1a1c24, gloss: 1 })),
  ] },
  // 12. OMNIVERSAL — qiya halqalarda aylanadigan uchta sayyora, belda sayyora halqasi, fazogir dubulg'a gardishi
  omniversal: { parts: [
    part('body', (b) => { const P = [[0x4aa8ff, 0.055, 0.5, 0.4], [0xff9f43, 0.042, 0.56, -0.5], [0x7bd88f, 0.035, 0.62, 1.2]]; P.forEach(([c, r, R, tilt], i) => { b.push(0, 0.1 * (i - 1), 0, i * 2.1, 1, tilt); b.ball(R, 0, 0, r, r, r, { seg: 10, rows: 7, c, top: 0xffffff }); if (i === 1) { b.push(R, 0, 0, 0, 1, 0.4); ring(b, r * 1.7, 0.005, 0xffd9a8); b.pop(); } ring(b, R, 0.0025, 0x9fd4ff, { glow: 0.6, seg: 48 }); b.pop(); }); }, { anim: { spin: 0.7 } }),
    part('waist', (b) => { b.push(0, 0, 0, 0, 1, 0.15); ring(b, 0.27, 0.012, 0xff9f43, { glow: 0.3 }); ring(b, 0.3, 0.006, 0x4aa8ff, { glow: 0.6 }); b.pop(); }, { anim: { spin: 0.5 } }),
    part('crown', (b) => { b.lathe(0, -0.1, 0, [[0.245, 0], [0.252, 0.03], [0.25, 0.06], [0.24, 0.07]], 24, { c: 0xe8eef7, top: 0xffffff }); ring(b, 0.252, 0.01, 0x4aa8ff, { y: -0.05, glow: 0.5 }); for (const s of [-1, 1]) b.cyl(s * 0.25, -0.08, 0.03, 0.025, 0.025, 0.05, 8, { c: 0xff9f43, top: 0xffd9a8 }); }, { tag: 'head' }),
  ] },
  // 13. GODLIKE — chaqmoq tikanli toj, bulutdek yumshoq yelkalar, o'ng qo'lda chaqmoq
  godlike: { parts: [
    part('crown', (b) => { ring(b, 0.232, 0.012, 0xffffff, { glow: 0.2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.push(cos(a) * 0.232, 0.01, sin(a) * 0.232, -a + PI / 2); plate(b, [[0, 0], [0.03, 0.06], [0.005, 0.07], [0.035, 0.15], [-0.02, 0.07], [0.005, 0.06]], 0.014, 0x5cc8ff, { glow: 0.95 }); b.pop(); } }, { tag: 'head' }),
    part('shL', (b) => { for (let i = 0; i < 4; i++) b.ball(-0.02 + (i % 2) * 0.05 - 0.025, 0.02 + (i >> 1) * 0.03, (i % 2 ? 1 : -1) * 0.03, 0.055, 0.045, 0.05, { seg: 8, rows: 5, c: 0xdfe9f5, top: 0xffffff }); }),
    part('shR', (b) => { for (let i = 0; i < 4; i++) b.ball(0.02 - (i % 2) * 0.05 + 0.025, 0.02 + (i >> 1) * 0.03, (i % 2 ? 1 : -1) * 0.03, 0.055, 0.045, 0.05, { seg: 8, rows: 5, c: 0xdfe9f5, top: 0xffffff }); }),
    part('hdR', (b) => { b.push(0, 0, 0, 0, 1, 0.3); plate(b, [[0, -0.2], [0.05, -0.02], [0.015, -0.02], [0.06, 0.2], [-0.03, 0.0], [0.005, 0.0], [-0.02, -0.18]], 0.025, 0x9be7ff, { glow: 1 }); b.pop(); }, { tag: 'handR', anim: { pulse: 0.08 } }),
  ], aura: 'sparks' },
  // 14. BEYOND INFINITY — orqada vertikal portal halqasi (ichi aylanuvchi), ko'z vizori, runali bilakuzuklar
  beyondInfinity: { parts: [
    part('back', (b) => { b.push(0, 0.08, 0.15, 0, 1, PI / 2); ring(b, 0.24, 0.022, 0x22e0ff, { glow: 0.8, seg: 36 }); ring(b, 0.2, 0.01, 0xff3dd6, { glow: 1, seg: 32 }); b.pop(); }, { tag: 'back' }),
    part('back', (b) => { b.push(0, 0.08, 0.152, 0, 1, PI / 2); for (let k = 0; k < 4; k++) { const p = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * PI * 1.4 + k * PI / 2; p.push([cos(a) * t * 0.19, 0, sin(a) * t * 0.19]); } b.tube(p, 0.008, 4, { c: k % 2 ? 0xff3dd6 : 0x22e0ff, glow: 1 }); } b.pop(); }, { tag: 'back', anim: { spinZ: -2 } }),
    part('face', (b) => { for (const s of [-1, 1]) { b.push(s * 0.07, 0.0, 0.0, 0, 1, PI / 2); b.cyl(0, 0, 0, 0.042, 0.042, 0.02, 14, { c: 0x1a0d2a, top: 0xff3dd6, topGlow: 0.9 }); b.pop(); } b.box(0, -0.01, 0.0, 0.06, 0.018, 0.02, { c: 0x22e0ff, glow: 0.6 }); }, { tag: 'head' }),
    part('wrL', (b) => { cuff(b, 0.052, 0.06, 0x231040, 0x22e0ff); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.box(cos(a) * 0.056, -0.012, sin(a) * 0.056, 0.012, 0.024, 0.01, { c: 0xff3dd6, glow: 1 }); } }, { anim: { spin: 1.5 } }),
    part('wrR', (b) => { cuff(b, 0.052, 0.06, 0x231040, 0x22e0ff); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.box(cos(a) * 0.056, -0.012, sin(a) * 0.056, 0.012, 0.024, 0.01, { c: 0xff3dd6, glow: 1 }); } }, { anim: { spin: -1.5 } }),
  ] },
  // 15. UNRIVALED — dafna gulchambari, chempion kamari (katta to'qa), kubok shaklidagi yelka plastinkalari
  unrivaled: { parts: [
    part('crown', (b) => { for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = PI / 2 + s * (0.25 + i * 0.3); b.push(cos(a) * 0.235, 0.02 + i * 0.004, sin(a) * 0.235, -a + PI / 2 + s * 0.6, 1, 0, s * 0.9); plate(b, [[0, 0], [0.02, 0.025], [0, 0.06], [-0.02, 0.025]], 0.008, i % 2 ? 0x2bb673 : 0x43d68a); b.pop(); } ring(b, 0.235, 0.006, 0xffc93c, { sz: 1 }); }, { tag: 'head' }),
    part('waist', (b) => { b.lathe(0, -0.03, 0, [[0.185, 0], [0.19, 0.03], [0.185, 0.06]], 20, { c: 0x2b2b33, top: 0x3a3a44 }); b.push(0, 0, -0.18); b.ball(0, 0.0, 0, 0.09, 0.07, 0.025, { seg: 14, rows: 6, c: 0xffc93c, top: 0xfff0b0 }); star(b, 0.04, 5, 0xffffff, { glow: 0.3, t: 0.03 }); b.pop(); }),
    part('shL', (b) => { b.lathe(0, -0.03, 0, [[0.03, 0], [0.04, 0.02], [0.085, 0.07], [0.09, 0.08]], 12, { c: 0xffc93c, top: 0xfff0b0, gloss: 1 }); for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 6; i++) { const a = -PI / 2 + i / 6 * PI; p.push([s * (0.09 + cos(a) * 0.03), 0.05 + sin(a) * 0.03, 0]); } b.tube(p, 0.007, 4, { c: 0xffc93c }); } }),
    part('shR', (b) => { b.lathe(0, -0.03, 0, [[0.03, 0], [0.04, 0.02], [0.085, 0.07], [0.09, 0.08]], 12, { c: 0xffc93c, top: 0xfff0b0, gloss: 1 }); for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 6; i++) { const a = -PI / 2 + i / 6 * PI; p.push([s * (0.09 + cos(a) * 0.03), 0.05 + sin(a) * 0.03, 0]); } b.tube(p, 0.007, 4, { c: 0xffc93c }); } }),
  ] },
  // 16. PRIMORDIAL — yelkada tosh xarsanglar, tanaga o'ralgan chirmoviq, moxli tosh toj, nur sochuvchi runalar
  primordial: { parts: [
    part('shL', (b) => { b.ball(-0.02, 0.02, 0, 0.1, 0.075, 0.09, { seg: 7, rows: 5, c: 0x6e4a27, top: 0x4f8f2f, warp: (x, y, z) => 1 + 0.18 * sin(x * 7 + z * 5) }); b.box(-0.02, 0.0, -0.09, 0.03, 0.03, 0.006, { c: 0x7cff6b, glow: 1 }); }),
    part('shR', (b) => { b.ball(0.02, 0.02, 0, 0.1, 0.075, 0.09, { seg: 7, rows: 5, c: 0x6e4a27, top: 0x4f8f2f, warp: (x, y, z) => 1 + 0.18 * sin(x * 6 - z * 7) }); b.box(0.02, 0.0, -0.09, 0.03, 0.03, 0.006, { c: 0x7cff6b, glow: 1 }); }),
    part('crown', (b) => { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; b.push(cos(a) * 0.235, 0, sin(a) * 0.235, -a); b.ball(0, 0.04, 0, 0.045, 0.07 + (i % 3) * 0.02, 0.04, { seg: 6, rows: 4, c: 0x7a5a3a, top: 0x5c9a34, warp: (x, y) => 1 + 0.15 * sin(y * 9) }); b.pop(); } ring(b, 0.236, 0.012, 0x3d6b24); }, { tag: 'head' }),
    part('waist', (b) => { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * TAU * 2.2; p.push([cos(a) * 0.19, -0.1 + t * 0.42, sin(a) * 0.15]); } b.tube(p, 0.012, 5, { c: 0x2f7d2a }); for (let i = 0; i < 9; i++) { const t = i / 9, a = t * TAU * 2.2; b.push(cos(a) * 0.2, -0.1 + t * 0.42, sin(a) * 0.16, -a); plate(b, [[0, 0], [0.025, 0.02], [0, 0.05], [-0.025, 0.02]], 0.006, 0x4fbf3a); b.pop(); } }),
    part('chest', (b) => { for (let i = 0; i < 3; i++) b.box(-0.04 + i * 0.04, -0.02 + (i % 2) * 0.03, -0.012, 0.012, 0.04, 0.006, { c: 0x7cff6b, glow: 1 }); }, { anim: { pulse: 0.1 } }),
  ] },
  // 17. ALMIGHTY — titan: katta qo'chqor shoxlari, tikanli ulkan yelka zirhi, ko'krakdagi zanjirlar
  almighty: { parts: [
    part('horns', (b) => { for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * TAU * 0.85; p.push([s * (0.19 + t * 0.06 + sin(a) * 0.03 * 0), -0.02 + sin(a) * (0.08 + t * 0.03), 0.05 - cos(a) * (0.08 + t * 0.03) + 0.08]); } b.tube(p, p.map((_, i) => 0.042 * (1 - i / 15) + 0.008), 8, { c: 0x5b5f6b, top: 0xd7263d }); } }, { tag: 'head' }),
    part('shL', (b) => { pauldron(b, -1, 0.12, 0x4a4f5c, 0x6e7585, 2); for (let i = 0; i < 3; i++) { b.push(-0.03 - i * 0.03, 0.04, -0.04 + i * 0.04, 0, 1, 0, 0.5); cone(b, 0, 0, 0, 0.02, 0.1, 0xd7263d, { seg: 5 }); b.pop(); } }),
    part('shR', (b) => { pauldron(b, 1, 0.12, 0x4a4f5c, 0x6e7585, 2); for (let i = 0; i < 3; i++) { b.push(0.03 + i * 0.03, 0.04, -0.04 + i * 0.04, 0, 1, 0, -0.5); cone(b, 0, 0, 0, 0.02, 0.1, 0xd7263d, { seg: 5 }); b.pop(); } }),
    part('chest', (b) => { for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) { const t = i / 6; b.push(s * (0.13 - t * 0.12), 0.1 - t * 0.2, -0.01 - sin(t * PI) * 0.015, 0, 1, 0, s * 0.8 + (i % 2) * PI / 2); ring(b, 0.016, 0.005, 0x9aa4b5, { seg: 10 }); b.pop(); } } }),
  ] },
  // 18. SUPREME ETERNAL — baland pagoda toj, suzuvchi lenta halqalari, nefrit medalonlar
  supremeEternal: { parts: [
    part('crown', (b) => { for (let i = 0; i < 3; i++) { const y = i * 0.075, r = 0.2 - i * 0.05; b.lathe(0, y, 0, [[r * 0.8, 0], [r, 0.02], [r * 1.25, 0.045], [r * 0.6, 0.05]], 8, { c: 0x2fbf71, top: 0xffd166 }); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + PI / 8; cone(b, cos(a) * r * 1.22, y + 0.04, sin(a) * r * 1.22, 0.008, 0.03, 0xffd166, { seg: 4 }); } } b.cyl(0, 0.2, 0, 0.012, 0.004, 0.08, 6, { c: 0xffd166 }); b.ball(0, 0.29, 0, 0.02, 0.02, 0.02, { seg: 8, rows: 5, c: 0xff4d4d, glow: 0.5 }); }, { tag: 'head' }),
    part('body', (b) => { for (let k = 0; k < 2; k++) { const p = []; for (let i = 0; i <= 50; i++) { const t = i / 50, a = t * TAU + k * PI; p.push([cos(a) * (0.36 + 0.05 * sin(t * TAU * 3)), -0.3 + t * 0.6 + sin(a * 2) * 0.06, sin(a) * (0.32 + 0.05 * cos(t * TAU * 2))]); } b.tube(p, 0.011, 4, { c: k ? 0xffd166 : 0x2fbf71, glow: 0.35 }); } }, { anim: { spin: 0.6 } }),
    part('chest', (b) => { b.push(0, 0, -0.012, 0, 1, PI / 2); b.cyl(0, 0, 0, 0.05, 0.05, 0.016, 14, { c: 0x2fbf71, top: 0x7dffb5, topGlow: 0.3 }); b.pop(); ring(b, 0.052, 0.006, 0xffd166); }),
    part('waist', (b) => { for (const s of [-1, 1]) { b.push(s * 0.14, -0.02, -0.11, 0, 1, PI / 2); b.cyl(0, 0, 0, 0.035, 0.035, 0.012, 12, { c: 0x2fbf71, top: 0xffd166 }); b.pop(); } }),
  ] },
  // 19. TRANSCENDENCE — burchakli nur qanotlari (yassi nur panellari), bosh ustida olmos, bilakda nur halqalari
  transcendence: { parts: [
    ...wings((b, s) => { for (let i = 0; i < 5; i++) { b.push(s * 0.06, 0.06, 0.03, 0, 1, 0, s * (-0.25 - i * 0.28)); b.push(0, 0, 0, s * 0.3); plate(b, [[0, 0], [0.06, 0.05], [0.04, 0.38 - i * 0.04], [-0.02, 0.3 - i * 0.04]], 0.01, i % 2 ? 0x9fd8ff : 0xcfeeff, { glow: 1 }); b.pop(); b.pop(); } }, 0.08),
    part('above', (b) => { gem(b, 0, -0.05, 0, 0.06, 0.16, 0xe9f6ff, 1, 4); ring(b, 0.09, 0.004, 0x79c7ff, { glow: 1 }); }, { anim: { spin: 1.3, bob: 0.03 } }),
    part('wrL', (b) => { ring(b, 0.075, 0.007, 0xffffff, { glow: 1 }); ring(b, 0.09, 0.005, 0x79c7ff, { glow: 1, y: 0.04 }); }, { anim: { spin: 2.2 } }),
    part('wrR', (b) => { ring(b, 0.075, 0.007, 0xffffff, { glow: 1 }); ring(b, 0.09, 0.005, 0x79c7ff, { glow: 1, y: 0.04 }); }, { anim: { spin: -2.2 } }),
  ], aura: 'light' },
  // 20. ABSOLUTE INFINITY — orqada fraktal uchburchaklar (Serpinskiy), har xil o'lchamli fraktal toj tikanlari
  absoluteInfinity: { parts: [
    part('back', (b) => { b.push(0, 0.0, 0.16); const tri = (x, y, s, d) => { if (d === 0) { plate(b, [[x, y + s * 0.577], [x + s / 2, y - s * 0.289], [x - s / 2, y - s * 0.289]], 0.01, [0xff5fa2, 0x5ff0ff, 0xffe45f][(Math.round(x * 100) + Math.round(y * 100) + 300) % 3], { glow: 0.85 }); return; } const h = s / 2; tri(x, y + h * 0.577, h, d - 1); tri(x - h / 2, y - h * 0.289, h, d - 1); tri(x + h / 2, y - h * 0.289, h, d - 1); }; tri(0, 0.05, 0.42, 3); b.pop(); }, { tag: 'back', anim: { bob: 0.02 } }),
    part('crown', (b) => { ring(b, 0.232, 0.01, 0x1a1030); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, lv = [0.16, 0.06, 0.1, 0.06][i % 4]; b.push(cos(a) * 0.232, 0.01, sin(a) * 0.232); cone(b, 0, 0, 0, 0.018 + lv * 0.08, lv, i % 2 ? 0x5ff0ff : 0xff5fa2, { glow: 0.8, seg: 3 }); b.pop(); } }, { tag: 'head' }),
    part('body', (b) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.push(cos(a) * 0.5, sin(a * 3) * 0.2, sin(a) * 0.5, -a); plate(b, [[0, 0.05], [0.043, -0.025], [-0.043, -0.025]], 0.008, i % 2 ? 0x5ff0ff : 0xff5fa2, { glow: 1 }); b.pop(); } }, { anim: { spin: -1 } }),
  ] },
  // 21. CREATOR — yaratilish toji (nur nayzalari), ikki qo'lda yaratilayotgan mitti galaktika sharlari, uzun xalat etagi
  creator: { parts: [
    part('crown', (b) => { ring(b, 0.232, 0.014, 0xfff1c1, { glow: 0.3 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.push(cos(a) * 0.232, 0.01, sin(a) * 0.232, 0, 1, cos(a) * 0.35, -sin(a) * 0.35 * 0); cone(b, 0, 0, 0, 0.01, 0.16 + (i % 3) * 0.04, 0xfff8e0, { glow: 1, seg: 4, mid: 0.4 }); b.pop(); } }, { tag: 'head' }),
    part('hdL', (b) => { b.ball(0, -0.06, -0.02, 0.055, 0.055, 0.055, { seg: 12, rows: 8, c: 0x8a5cff, glow: 0.8 }); b.push(0, -0.06, -0.02, 0, 1, 0.5); ring(b, 0.08, 0.005, 0xfff1c1, { glow: 1 }); b.pop(); }, { tag: 'handL', anim: { pulse: 0.1 } }),
    part('hdR', (b) => { b.ball(0, -0.06, -0.02, 0.055, 0.055, 0.055, { seg: 12, rows: 8, c: 0xffd27a, glow: 0.8 }); b.push(0, -0.06, -0.02, 0, 1, -0.5); ring(b, 0.08, 0.005, 0x8a5cff, { glow: 1 }); b.pop(); }, { tag: 'handR', anim: { pulse: 0.1 } }),
    part('waist', (b) => { for (const s of [-1, 1]) { b.push(s * 0.08, 0.02, 0.12, 0, 1, -0.15); b.sheet([-0.07, 0, 0], [0.07, 0, 0], [0.09, -0.45, 0.06], [-0.09, -0.45, 0.06], 1, 3, { c: 0x5a3bb0, top: 0xfff1c1 }); b.pop(); } }, { tag: 'back', anim: { flutter: -0.3 } }),
  ], aura: 'forge' },
  // 22. THE ONE — uzun qora palto etaklari, orqada yagona oltin belgi gardishi, nur chiziqli ko'zoynak
  theOne: { parts: [
    part('waist', (b) => { for (let i = 0; i < 4; i++) { const a = -0.7 + i * 0.47; b.push(sin(a) * 0.17, 0.02, cos(a) * 0.15, a, 1, -0.12); b.sheet([-0.055, 0, 0], [0.055, 0, 0], [0.07, -0.55, 0.05], [-0.07, -0.55, 0.05], 1, 3, { c: 0x0b0b12, top: 0x1c1c28, gloss: 1 }); b.pop(); } }, { tag: 'back', anim: { flutter: -0.35 } }),
    part('neck', (b) => { b.lathe(0, -0.02, 0.02, [[0.15, 0], [0.16, 0.06], [0.17, 0.1]], 16, { c: 0x0b0b12, top: 0x2a2a36, arc: [-2.2, 2.2] }); }),
    part('back', (b) => { b.push(0, 0.12, 0.2, 0, 1, PI / 2); b.cyl(0, 0, 0, 0.13, 0.13, 0.01, 30, { c: 0xd4af37, top: 0xd4af37, topGlow: 0.15 }); b.pop(); b.push(0, 0.12, 0.207); b.box(0, -0.08, 0, 0.03, 0.16, 0.006, { c: 0x0b0b12 }); b.box(-0.025, 0.06, 0, 0.045, 0.02, 0.006, { c: 0x0b0b12 }); b.pop(); }, { tag: 'back', anim: { bob: 0.02 } }),
    part('face', (b) => { for (const s of [-1, 1]) b.ball(s * 0.075, 0, 0.0, 0.055, 0.032, 0.012, { seg: 12, rows: 6, c: 0x05050a, gloss: 1 }); b.box(0, 0.006, 0.0, 0.05, 0.008, 0.01, { c: 0xd4af37 }); b.box(0, -0.002, -0.013, 0.3, 0.004, 0.002, { c: 0xd4af37, glow: 0.9 }); }, { tag: 'head' }),
  ] },
  // 23. BOUNDLESS — shamol: ulkan pat tasmalari, uzun to'lqinli sharf, bulut etiklar
  boundless: { parts: [
    ...wings((b, s) => { for (let i = 0; i < 4; i++) { b.push(s * 0.05, 0.0, 0.03, 0, 1, 0, s * (-1.1 - i * 0.16)); b.push(0, 0, 0, s * 0.7); feather(b, 0.55 - i * 0.06, 0.1, i % 2 ? 0xc9ecff : 0xffffff, { glow: 0.15 }); b.pop(); b.pop(); } }, 0.22),
    part('neck', (b) => { ring(b, 0.13, 0.03, 0x7fd1ff, { sz: 0.9 }); const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([0.05 + sin(t * 9) * 0.04, -0.02 - t * 0.15, 0.12 + t * 0.55]); } b.tube(p, p.map((_, i) => 0.032 - i * 0.0012), 6, { c: 0x7fd1ff, top: 0xffffff }); }, { anim: { sway: 0.2 } }),
    part('anL', (b) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.ball(cos(a) * 0.065, -0.02 + (i % 2) * 0.02, sin(a) * 0.065, 0.045, 0.04, 0.045, { seg: 8, rows: 5, c: 0xf2f9ff, top: 0xffffff }); } }),
    part('anR', (b) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.ball(cos(a) * 0.065, -0.02 + (i % 2) * 0.02, sin(a) * 0.065, 0.045, 0.04, 0.045, { seg: 8, rows: 5, c: 0xf2f9ff, top: 0xffffff }); } }),
  ], aura: 'wind' },
  // 24. GENESIS — ko'krakda nurli kosmik tuxum yadro, yelkada o'sib chiqqan kristallar, boshda nurdan daraxt shoxlari
  genesis: { parts: [
    part('chest', (b) => { b.ball(0, 0, -0.03, 0.05, 0.065, 0.03, { seg: 12, rows: 8, c: 0xffe9a8, glow: 1 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.push(cos(a) * 0.075, sin(a) * 0.09, -0.02, 0, 1, 0, a - PI / 2); plate(b, [[0, 0], [0.012, 0.03], [0, 0.05], [-0.012, 0.03]], 0.006, 0x8cff7a, { glow: 0.8 }); b.pop(); } }, { anim: { pulse: 0.12 } }),
    part('shL', (b) => { for (let i = 0; i < 4; i++) { b.push(-0.02 - i * 0.015, 0, -0.03 + i * 0.02, 0, 1, 0.3 - i * 0.2, 0.3 + i * 0.25); gem(b, 0, 0.06, 0, 0.022, 0.16 - i * 0.025, i % 2 ? 0x8cff7a : 0xd9ffd0, 0.5, 5); b.pop(); } }),
    part('shR', (b) => { for (let i = 0; i < 4; i++) { b.push(0.02 + i * 0.015, 0, -0.03 + i * 0.02, 0, 1, 0.3 - i * 0.2, -0.3 - i * 0.25); gem(b, 0, 0.06, 0, 0.022, 0.16 - i * 0.025, i % 2 ? 0x8cff7a : 0xd9ffd0, 0.5, 5); b.pop(); } }),
    part('top', (b) => { const branch = (x, y, z, a, e, L, d) => { const x2 = x + sin(a) * cos(e) * L, y2 = y + sin(e) * L, z2 = z + cos(a) * cos(e) * L; b.tube([[x, y, z], [x2, y2, z2]], [0.012 * (d + 1) / 3, 0.008 * (d + 1) / 3], 4, { c: 0xffe9a8, glow: 0.9 }); if (d > 0) { branch(x2, y2, z2, a + 0.7, e - 0.15, L * 0.7, d - 1); branch(x2, y2, z2, a - 0.7, e - 0.15, L * 0.7, d - 1); } else b.ball(x2, y2, z2, 0.016, 0.016, 0.016, { seg: 6, rows: 4, c: 0x8cff7a, glow: 1 }); }; for (let i = 0; i < 3; i++) branch(0, -0.02, 0, i / 3 * TAU, 1.1, 0.09, 2); }, { tag: 'head', anim: { pulse: 0.05 } }),
  ], aura: 'sprout' },
  // 25. OVERLORD — baland qora toj (qizil javohirlar), baland yoqali ulkan plash, tikanli yelkalar, qizil ko'zli vizor,
  //     atrofida qizil yadroli qora sharlar
  overlord: { parts: [
    part('crown', (b) => { b.lathe(0, 0, 0, [[0.228, 0], [0.236, 0.06]], 7, { c: 0x120810, top: 0x2a0d18 }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.push(cos(a) * 0.235, 0.05, sin(a) * 0.235, -a + PI / 2); plate(b, [[0, 0], [0.045, 0], [0.012, 0.2 + (i === 5 ? 0.08 : 0)], [-0.012, 0.2 + (i === 5 ? 0.08 : 0)], [-0.045, 0]], 0.016, 0x120810, { gloss: 1 }); b.pop(); b.push(cos(a) * 0.24, 0.1, sin(a) * 0.24); gem(b, 0, 0, 0, 0.016, 0.04, 0xff2e4d, 0.9, 5); b.pop(); } }, { tag: 'head' }),
    part('back', (b) => { cape(b, 0.42, 0.68, 0x120810, 0x3a0612, { n: 7, arc: 1.25, flare: 1.55 }); }, { tag: 'back', anim: { flutter: -0.3 } }),
    part('neck', (b) => { for (let i = 0; i < 7; i++) { const a = -1.3 + i / 6 * 2.6; b.push(sin(a) * 0.16, 0.0, cos(a) * 0.12 + 0.03, a, 1, -0.2); plate(b, [[0, 0], [0.04, 0.02], [0.03, 0.2], [0, 0.24], [-0.03, 0.2], [-0.04, 0.02]], 0.012, 0x1f0a12, { gloss: 1 }); b.pop(); } }, { tag: 'back' }),
    part('shL', (b) => { pauldron(b, -1, 0.105, 0x1a0a10, 0x2e0f18, 2); for (let i = 0; i < 4; i++) { b.push(-0.02 - i * 0.025, 0.03, -0.05 + i * 0.035, 0, 1, 0, 0.6); cone(b, 0, 0, 0, 0.016, 0.11, 0xff2e4d, { seg: 4 }); b.pop(); } }),
    part('shR', (b) => { pauldron(b, 1, 0.105, 0x1a0a10, 0x2e0f18, 2); for (let i = 0; i < 4; i++) { b.push(0.02 + i * 0.025, 0.03, -0.05 + i * 0.035, 0, 1, 0, -0.6); cone(b, 0, 0, 0, 0.016, 0.11, 0xff2e4d, { seg: 4 }); b.pop(); } }),
    part('face', (b) => { plate(b, [[0, -0.045], [0.2, 0.0], [0.18, 0.04], [0, 0.03], [-0.18, 0.04], [-0.2, 0.0]], 0.03, 0x120810, { gloss: 1 }); for (const s of [-1, 1]) { b.push(s * 0.075, 0.01, -0.017, 0, 1, 0, s * -0.2); plate(b, [[-0.045, 0], [0.045, 0.008], [0.04, 0.02], [-0.04, 0.014]], 0.006, 0xff2e4d, { glow: 1 }); b.pop(); } }, { tag: 'head' }),
    part('body', (b) => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.ball(cos(a) * 0.46, 0.25 * sin(a * 2), sin(a) * 0.46, 0.045, 0.045, 0.045, { seg: 10, rows: 6, c: 0x0a0508, gloss: 1 }); b.ball(cos(a) * 0.46 - cos(a) * 0.03, 0.25 * sin(a * 2), sin(a) * 0.46 - sin(a) * 0.03, 0.02, 0.02, 0.02, { seg: 8, rows: 5, c: 0xff2e4d, glow: 1 }); } }, { anim: { spin: 0.8 } }),
  ], aura: 'eclipse' },
};
export const OUTFIT_IDS = Object.keys(OUTFITS);

// ---------- Kiyimni Bola'ga kiydirish ----------
/** Bitta kiyim (geometriya bir marta yasaladi va saqlanadi) */
function buildOutfit(id, mat) {
  const def = OUTFITS[id]; if (!def) return null;
  return def.parts.map((p) => {
    const b = new Builder(); p.build(b);
    const mesh = new THREE.Mesh(b.build(), mat); mesh.castShadow = false;
    const inner = new THREE.Group(); inner.add(mesh);
    const outer = new THREE.Group(); outer.add(inner);
    return { def: p, outer, inner, mesh };
  });
}

/** Bola ustidagi kiyim boshqaruvchisi: kiyish, yechish, har kadr animatsiya, reaktiv/magnit paytida xalaqit beradigan qismni yashirish */
export class Wardrobe {
  constructor(bola, mat) { this.bola = bola; this.mat = mat; this.cache = {}; this.id = ''; this.parts = []; this.t = 0; }
  get def() { return OUTFITS[this.id] || null; }
  /** id — rank id ('' — yechish). Bosh qismli kiyimda bosh kiyim (do'ppi) yashiriladi */
  wear(id) {
    if (id === this.id) return;
    for (const p of this.parts) p.outer.removeFromParent();
    this.id = OUTFITS[id] ? id : ''; this.parts = [];
    if (!this.id) return;
    const parts = this.cache[this.id] || (this.cache[this.id] = buildOutfit(this.id, this.mat));
    const B = this.bola;
    B.inRest((inv) => {
      for (const p of parts) {
        const [bone, x, y, z] = A[p.def.at];
        const parent = bone === 'pivot' ? B.pivot : B.bones[bone];
        if (!parent) continue;
        p.outer.removeFromParent(); B.group.add(p.outer);
        p.outer.position.set(x, y, z); p.outer.rotation.set(0, 0, 0); p.outer.scale.setScalar(1);
        B.group.updateWorldMatrix(true, true); parent.attach(p.outer);
        this.parts.push(p);
      }
    });
  }
  hasHead() { return this.parts.some((p) => p.def.tag === 'head'); }
  /** Har kadr: k — tezlik (0..1), hide — { back: reaktiv uchganda, handL: magnit qo'lda } */
  update(dt, k = 0, hide = {}) {
    if (!this.parts.length) return;
    const t = (this.t += dt);
    for (const p of this.parts) {
      const a = p.def.anim, m = p.inner;
      p.outer.visible = !(hide.back && p.def.tag === 'back') && !(hide.handL && p.def.tag === 'handL');
      if (!a) continue;
      if (a.spin) m.rotation.y = t * a.spin;
      if (a.spinX) m.rotation.x = t * a.spinX;
      if (a.spinY) m.rotation.y = t * a.spinY;
      if (a.spinZ) m.rotation.z = t * a.spinZ;
      if (a.bob) m.position.y = sin(t * 2.4) * a.bob;
      if (a.pulse) m.scale.setScalar(1 + sin(t * 4) * a.pulse);
      if (a.flutter) m.rotation.x = a.flutter * (0.4 + k) - Math.abs(a.flutter) * 0.25 * sin(t * (5 + k * 7)) * (0.3 + k);
      if (a.wing) m.rotation.y = sin(t * (2 + k * 3)) * a.wing;
      if (a.sway) m.rotation.y = sin(t * (3 + k * 5)) * a.sway * (0.4 + k);
    }
  }
}
