// Premium ko'rinishlar: magnit dizaynlari (qo'ldagi magnit modeli), qalqon naqshlari va kosmik skinlar raqami.
// Qalqon naqshi effects.js dagi qalqon shaderida, skin — Bola materialida (bola.js) chiziladi.
import { Builder } from './builder.js';
import { MODELS } from './models.js';

const TAU = Math.PI * 2;
/** Taqasimon magnit asosi (asl magnit bilan bir xil o'lcham): cols — [chap, o'ng] rang, o — qo'shimcha bezak */
function horseshoe(b, cL, cR, tip, o = {}) {
  const p = [], c = []; for (let i = 0; i <= 12; i++) { const a = Math.PI + Math.PI * i / 12; p.push([Math.cos(a) * 0.32, Math.sin(a) * 0.32 - 0.02, 0]); c.push(i <= 6 ? cL : cR); }
  b.tube([[-0.32, 0.18, 0], ...p, [0.32, 0.18, 0]], o.r || 0.13, o.seg || 8, { colors: [cL, ...c, cR], glow: o.glow || 0 });
  for (const s of [-1, 1]) b.cyl(s * 0.32, 0.18, 0, 0.135, 0.135, 0.2, o.seg || 8, { c: tip, glow: o.tipGlow || 0 });
}
export const MAGNETS = {
  /** Kosmik: binafsha-ko'k, nurli uchlar va atrofida orbital halqa */
  cosmic(b) {
    horseshoe(b, 0x6b2cff, 0x22d3ff, 0xfff3c8, { tipGlow: 1 });
    const p = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * TAU; p.push([Math.cos(a) * 0.55, 0.1 + Math.sin(a) * 0.12, Math.sin(a) * 0.55]); } b.tube(p, 0.018, 5, { c: 0xffd166, glow: 1 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.ball(Math.cos(a) * 0.55, 0.1 + Math.sin(a) * 0.12, Math.sin(a) * 0.55, 0.05, 0.05, 0.05, { seg: 8, rows: 5, c: 0xffffff, glow: 1 }); }
  },
  /** Kristall: qirrali muz taqasi (6 qirrali kesim) va uchlaridagi kristallar */
  crystal(b) {
    horseshoe(b, 0x9fe8ff, 0xd8f6ff, 0xffffff, { seg: 5, glow: 0.25 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { b.push(s * (0.28 + i * 0.05), 0.38, 0, 0, 1, 0, -s * (0.2 + i * 0.25)); b.lathe(0, 0, 0, [[0.05, 0], [0.04, 0.16 - i * 0.03], [0.001, 0.24 - i * 0.04]], 5, { c: 0xc9f6ff, glow: 0.5 }); b.pop(); }
  },
  /** Oltin: sayqallangan oltin taqa, qizil javohirlar va oltin chaqmoqlar */
  gold(b) {
    horseshoe(b, 0xffc93c, 0xffb21f, 0xfff0b0, { glow: 0.05 });
    for (const s of [-1, 1]) b.ball(s * 0.32, 0.02, -0.12, 0.06, 0.06, 0.04, { seg: 8, rows: 5, c: 0xff2e4d, glow: 0.4 });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.tube([[s * 0.38, 0.48 + i * 0.1, 0], [s * 0.52, 0.56 + i * 0.12, 0]], 0.03, 4, { c: 0xfff0b0, glow: 1 });
  },
};
const cache = {};
/** Magnit geometriyasi (key — '' asl magnit) */
export function magnetGeometry(key) {
  if (!MAGNETS[key]) return cache[''] || (cache[''] = MODELS['pick:magnet']());
  if (!cache[key]) { const b = new Builder(); MAGNETS[key](b); cache[key] = b.build(); }
  return cache[key];
}
/** Qalqon naqshi raqami (effects.js shaderida): 0 — asl girih */
export const SHIELD_STYLE = { '': 0, hex: 1, crystal: 2, flame: 3 };
/** Skin raqami (bola.js materialida): 0 — asl */
export const SKIN_ID = { '': 0, galaxy: 1, gold: 2, neon: 3 };
