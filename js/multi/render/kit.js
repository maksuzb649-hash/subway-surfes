import { CHUNK, LANE_X, LANE_W, CAR_LEN, ROOF_Y, RAMP_LEN } from '../../config.js';
import { mixHex } from '../../render/builder.js';

// Dunyolar uchun umumiy qurilish bo'laklari. Hammasi Builder ga yoziladi (bitta geometriya — bitta chizish buyrug'i).
// Model boshi z=0 da, uzunligi -z tomonga; o'yinchi +z tomondan keladi. Yo'lak markazlari LANE_X.

export { CHUNK, LANE_X, LANE_W, CAR_LEN, ROOF_Y, RAMP_LEN, mixHex };
export const PI = Math.PI;

/** X o'qi bo'ylab silindr (markazi x,y,z) */
export const hcyl = (b, x, y, z, r, len, seg, o) => { b.push(x, y, z, 0, 1, 0, PI / 2); b.cyl(0, -len / 2, 0, r, r, len, seg, o); b.pop(); };
/** Z o'qi bo'ylab silindr (markazi x,y,z) */
export const zcyl = (b, x, y, z, r, len, seg, o) => { b.push(x, y, z, 0, 1, PI / 2); b.cyl(0, -len / 2, 0, r, r, len, seg, o); b.pop(); };

/** Notekis tosh (asteroid, bazalt, muz bo'lagi): seed — shakli, s — o'lchami */
export function rock(b, x, y, z, sx, sy, sz, o = {}, seed = 1) {
  const k = seed * 1.37;
  b.ball(x, y, z, sx, sy, sz, { seg: o.seg || 9, rows: o.rows || 6, ...o,
    warp: (nx, ny, nz) => 1 + 0.16 * Math.sin(nx * 5.1 + k) * Math.cos(ny * 4.3 + k * 2) + 0.1 * Math.sin(nz * 7.7 + ny * 3 + k * 3) + (o.flat && ny < -0.4 ? -0.25 * (ny + 0.4) : 0) });
}

/** Kristall: olti qirrali, uchli (h — balandligi, w — eni) */
export function crystal(b, x, y, z, h, w, o = {}, rx = 0, rz = 0, ry = 0) {
  b.push(x, y, z, ry, 1, rx, rz);
  b.lathe(0, 0, 0, [[w * 0.55, 0], [w, h * 0.2], [w * 0.82, h * 0.78], [0.001, h]], o.seg || 6, { hard: true, ...o });
  b.pop();
}

/** Kristallar to'dasi */
export function cluster(b, r, x, y, z, n, h, w, o = {}) {
  crystal(b, x, y, z, h, w, o);
  for (let i = 1; i < n; i++) {
    const a = r.range(0, PI * 2), d = r.range(0.2, 0.55) * w * 2.2;
    crystal(b, x + Math.cos(a) * d, y, z + Math.sin(a) * d, h * r.range(0.45, 0.8), w * r.range(0.5, 0.8), o, Math.sin(a) * r.range(0.2, 0.5), -Math.cos(a) * r.range(0.2, 0.5));
  }
}

/** Halqa (torus): ko'ndalang (yo'l ustidan o'tadigan) — axis 'z', gorizontal — 'y' */
export function ring(b, x, y, z, R, t, o = {}, axis = 'z', seg = 28, arc = [0, PI * 2]) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const a = arc[0] + (arc[1] - arc[0]) * (i / seg);
    pts.push(axis === 'z' ? [x + Math.cos(a) * R, y + Math.sin(a) * R, z] : axis === 'x' ? [x, y + Math.sin(a) * R, z + Math.cos(a) * R] : [x + Math.cos(a) * R, y, z + Math.sin(a) * R]);
  }
  b.tube(pts, t, o.tseg || 6, o);
}

/** Yo'l bo'yidagi narsalarni tarqatish: fn(x, z, s) — s tomon (-1 chap, 1 o'ng) */
export function scatter(r, n, x0, x1, fn, sides = [-1, 1]) {
  for (const s of sides) for (let i = 0; i < n; i++) fn(s * r.range(x0, x1), -r.range(1, CHUNK - 1), s, i);
}

/** Bir xil narsani bo'lak bo'ylab qadam bilan takrorlash */
export function along(step, fn, from = step / 2) { for (let t = from; t < CHUNK; t += step) fn(-t); }

/** Ikki yo'lakli past to'siq: bitta yo'lakli modelning ikki nusxasi */
export const wideOf = (fn) => (b, r) => { for (const x of [-LANE_W / 2, LANE_W / 2]) { b.push(x, 0, 0); fn(b, r); b.pop(); } };

/**
 * Yuqoridagi to'siq (tagidan sirpanib o'tiladi) har xil enda: high 2.24, wideHigh 4.8, gantry 8.6 m.
 * fn(b, w, r) dunyo tomonidan beriladi — bitta uslubdagi uch xil to'siq.
 */
export const spanOf = (fn, w) => (b, r) => fn(b, w, r);
export const SPAN = { high: 2.3, wideHigh: 4.9, gantry: 8.7 };

/** Rampa: poyezd tomiga chiqish (uzunligi RAMP_LEN, balandligi ROOF_Y). o: c/top/side ranglar, deco(b, hw, L) — bezak */
export function ramp(b, o, deco) {
  const hw = 1.08, L = RAMP_LEN, h = ROOF_Y;
  b.quad([-hw, 0.04, 0], [hw, 0.04, 0], [hw, h, -L], [-hw, h, -L], { c: o.top ?? o.c, glow: o.topGlow || 0, gloss: o.gloss, metal: o.metal });
  for (const s of [-1, 1]) { const q = [[s * hw, 0, 0], [s * hw, 0, -L], [s * hw, h, -L], [s * hw, 0.04, 0]]; if (s < 0) q.reverse(); b.quad(...q, { c: o.side ?? o.c }); }
  b.quad([hw, 0, -L], [-hw, 0, -L], [-hw, h, -L], [hw, h, -L], { c: o.side ?? o.c });
  deco?.(b, hw, L, h);
}

/** Poyezd vagoni uchun o'lchamlar: bosh vagon -1.0 dan, oddiysi -0.15 dan boshlanadi, -CAR_LEN+0.15 da tugaydi */
export const carSpan = (head) => [head ? -1.0 : -0.15, -CAR_LEN + 0.15];

/** Dumaloq kesimli korpus (kapsula, suv osti kemasi): extrude uchun profil */
export function roundProfile(w, h, y0 = 0.5, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = -PI / 2 + PI * i / n; out.push([Math.cos(a) * w, y0 + h / 2 + Math.sin(a) * h / 2]); }
  for (let i = 0; i <= n; i++) { const a = PI / 2 + PI * i / n; out.push([Math.cos(a) * w, y0 + h / 2 + Math.sin(a) * h / 2]); }
  return out;
}

/** G'ildirak juftligi (yon tomonda): x — yon masofa, z — joyi, r — radiusi */
export function wheels(b, x, z, r, o) { for (const s of [-1, 1]) { b.push(s * x, r, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, r, r, 0.14, 12, o); b.pop(); } }
