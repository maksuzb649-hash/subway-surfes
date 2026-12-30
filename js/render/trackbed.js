import { CHUNK, LANE_X } from '../config.js';
import { Builder, mixHex } from './builder.js';
import { L } from './textures.js';
import { makeRng } from '../logic/rng.js';

// Temir yo'l to'shamasi: O'zbekistondagidek 1520 mm iz, haqiqiy rels kesimi, zich shpallar va shag'al uyumi.
// Har viloyat o'z turini tanlaydi (yog'och yoki beton shpal). Yaqin bo'laklar batafsil, uzoqdagilari soddaroq.

const GAUGE = 0.76;
export const BEDS = {
  wood:     { gravel: 0xc8b89e, trough: 0x9a8a72, oil: 0xa8977d, sleeper: 0x7a5a3d, top: 0x9c7852, wood: true },
  concrete: { gravel: 0x8c8881, trough: 0x67635e, oil: 0x77736d, sleeper: 0x6d7174, top: 0x8b8f92, wood: false },
  desert:   { gravel: 0xd9c49c, trough: 0xb59c74, oil: 0xa38a66, sleeper: 0x85664a, top: 0xa9875e, wood: true },
  tunnel:   { gravel: 0x80858c, trough: 0x5e6268, oil: 0x55595f, sleeper: 0x70757b, top: 0x8d9298, wood: false },
};

// Rels kesimi (taglik, bo'yin, kallak) — soat miliga teskari
const RAIL = [[-0.072, 0], [0.072, 0], [0.072, 0.011], [0.014, 0.024], [0.009, 0.098], [0.034, 0.108], [0.036, 0.146], [0.029, 0.156],
  [-0.029, 0.156], [-0.036, 0.146], [-0.034, 0.108], [-0.009, 0.098], [-0.014, 0.024], [-0.072, 0.011]];

export function trackBed(type = 'wood', far = false) {
  const T = BEDS[type] || BEDS.wood, b = new Builder(), r = makeRng(type.length * 31 + (far ? 7 : 0));
  // Shag'al: har yo'l ostida do'mboq, orasida chuqurcha; relslar orasida moy dog'i
  const prof = [[-4.66, -0.2, T.trough], [-4.02, -0.1, T.gravel]];
  for (const X of LANE_X) prof.push([X - 1.3 + (X < 0 ? 0.05 : 0.6), -0.07, T.gravel], [X - 0.45, -0.06, T.oil], [X + 0.45, -0.06, T.oil], [X + 1.3 - (X > 0 ? 0.05 : 0.6), -0.07, T.gravel]);
  for (let i = 0; i < 2; i++) prof.splice(4 + i * 5, 0, [LANE_X[i] + 1.3, -0.13, T.trough]);
  prof.push([4.02, -0.1, T.gravel], [4.66, -0.2, T.trough]);
  b.extrude(prof.reverse(), -CHUNK, 0, { closed: false, smooth: true, seg: 4, layer: L.GRAVEL, tile: 1.5 });

  const step = far ? 1.25 : 0.625, n = Math.round(CHUNK / step);
  for (const X of LANE_X) {
    for (let i = 0; i < n; i++) {
      const z = -(i + 0.5) * step, k = r.range(0, T.wood ? 0.22 : 0.12);
      b.push(X + (T.wood ? r.range(-0.03, 0.03) : 0), 0, z, T.wood ? r.range(-0.025, 0.025) : 0);
      b.box(0, -0.135, 0, T.wood ? 2.6 : 2.7, 0.135, T.wood ? 0.24 : 0.27, { c: mixHex(T.sleeper, 0x000000, k), top: mixHex(T.top, 0x000000, k * 0.8), layer: T.wood ? L.WOOD : 0, topLayer: T.wood ? L.WOOD : 0, tile: 0.9, skip: 'b' });
      if (!far) for (const s of [-1, 1]) {
        b.box(s * GAUGE, 0, 0, T.wood ? 0.3 : 0.36, 0.016, T.wood ? 0.17 : 0.19, { c: 0x3b3a3a, top: 0x55524f, skip: 'bfklr' });
        if (!T.wood) for (const q of [-1, 1]) b.box(s * GAUGE + q * 0.12, 0.016, 0, 0.05, 0.03, 0.08, { c: 0x2a2a2c, top: 0x6b6b6e, skip: 'bfk' });
      }
      b.pop();
    }
    for (const s of [-1, 1]) {
      b.push(X + s * GAUGE, 0.016, 0);
      b.extrude(RAIL, -CHUNK, 0, { seg: 4, caps: false, style: (i, a, p) => a[1] > 0.15 && p[1] > 0.15 ? { c: 0xe6ecef, gloss: 1, metal: 1 } : a[1] > 0.1 && p[1] > 0.1 ? { c: 0x9aa1a6, gloss: 0.6, metal: 0.85 } : { c: 0x6e4b36, gloss: 0.1, metal: 0.3 } });
      if (!far && T.wood) for (const z of [-6.25, -18.75, -31.25]) for (const q of [-1, 1]) b.box(q * 0.024, 0.03, z, 0.018, 0.07, 0.62, { c: 0x4a3c34, skip: 'b' });
      b.pop();
    }
  }
  return b.build();
}
