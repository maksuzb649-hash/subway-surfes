import { CHUNK } from '../../config.js';
import { L } from '../textures.js';
import * as P from '../props.js';

const { side, PAL } = P;
const WY = -7;

function base(b, r, arcs) {
  P.ground(b, -5.6, 5.6, -0.07, L.ASPHALT, 0xb9bcbf, 5);
  P.rails(b, { sc: 0x8b8f93, st: 0xb7bbbe });
  for (const s of [-1, 1]) {
    // Suv: oqib turadigan yuza
    const x0 = s < 0 ? -48 : 5.6, x1 = s < 0 ? -5.6 : 48, n = 8, d = CHUNK / n;
    for (let i = 0; i < n; i++) b.quad([x0, WY, -i * d], [x1, WY, -i * d], [x1, WY, -(i + 1) * d], [x0, WY, -(i + 1) * d], { c: 0x2f9fbf, layer: L.WATER, flow: true, uv: [x0 / 13, i * d / 13.3333, x1 / 13, (i + 1) * d / 13.3333] });
    // Ko'prik cheti va panjara
    P.strip(b, s * 5.7, -1.3, 0.5, 1.6, { c: 0xe6e0d2, top: 0xf7f2e6, skip: 'bfk' });
    for (let t = 1.25; t < CHUNK; t += 2.5) {
      b.box(s * 5.7, 0.3, -t + 1.25, 0.2, 1.25, 0.2, { c: 0xf4efe3 }); b.ball(s * 5.7, 1.64, -t + 1.25, 0.15, 0.15, 0.15, { seg: 6, rows: 4, c: PAL.gold });
      const z0 = -t + 1.1, z1 = -t - 1.1;
      b.quad([s * 5.7, 0.42, s < 0 ? z0 : z1], [s * 5.7, 0.42, s < 0 ? z1 : z0], [s * 5.7, 1.3, s < 0 ? z1 : z0], [s * 5.7, 1.3, s < 0 ? z0 : z1], { layer: L.BAND, uv: [0, 0, 1.6, 1], two: true });
    }
    P.strip(b, s * 5.7, 1.34, 0.16, 0.1, { c: 0xffffff, skip: 'fk' });
    // Qirg'oq
    P.ground(b, s < 0 ? -90 : 44, s < 0 ? -44 : 90, WY + 1.2, L.GRASS, 0x79a84a, 6);
    b.quad(s < 0 ? [-48, WY - 0.5, 0] : [44, WY + 1.2, 0], s < 0 ? [-44, WY + 1.2, 0] : [48, WY - 0.5, 0], s < 0 ? [-44, WY + 1.2, -CHUNK] : [48, WY - 0.5, -CHUNK], s < 0 ? [-48, WY - 0.5, -CHUNK] : [44, WY + 1.2, -CHUNK], { c: 0xcfc19a });
    for (let i = 0; i < 4; i++) { b.push(s * r.range(48, 60), WY + 1.2, 0); if (r.chance(0.5)) P.poplar(b, 0, -r.range(0, 40), r, r.range(10, 15)); else P.willow(b, 0, -r.range(0, 40), r, r.range(7, 10)); b.pop(); }
    if (arcs) {
      const pts = [], N = 12; for (let i = 0; i <= N; i++) { const u = i / N; pts.push([s * 6.1, 0.2 + 4 * u * (1 - u) * 9.6, -u * CHUNK]); }
      b.tube(pts, 0.3, 6, { c: PAL.turk }); b.tube(pts.map((p) => [p[0], p[1] - 0.9, p[2]]), 0.14, 5, { c: 0xf4efe3 });
      for (let i = 1; i < N; i++) b.tube([[s * 6.1, 0.3, pts[i][2]], pts[i]], 0.05, 4, { c: 0xf4efe3 });
    }
  }
  for (const t of [0, 20]) b.box(0, WY - 1, -t - 1.5, 9, 6, 2.4, { c: 0xd9cfba });
}

export default {
  variants: [
    (b, r) => {
      base(b, r, true);
      for (const s of [-1, 1]) for (const t of [0.5, 20]) P.lampOld(b, s * 5.0, -t);
      side(b, -1, 62, 22, () => { b.push(0, WY + 1.2, 0); P.portal(b, 13, 16); b.pop(); });
      P.dome(b, 64, WY + 1.2, -18, 8, { drum: 6 });
    },
    (b, r) => {
      base(b, r, false);
      for (const s of [-1, 1]) for (const t of [2, 12, 22, 32]) P.lampNew(b, s * 5.2, -t, s, true);
      // Suv ustidagi shiypon
      b.push(-20, WY, -20); b.cyl(0, 0, 0, 5, 5, 1, 12, { c: 0xd9c49a, top: 0xc89b64 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.lathe(Math.sin(a) * 4, 1, Math.cos(a) * 4, [[0.22, 0], [0.12, 0.4], [0.16, 1.6], [0.1, 3.2], [0.3, 3.6]], 6, { c: PAL.wood }); }
      b.lathe(0, 4.6, 0, [[5.4, 0], [5.2, 0.4], [2.6, 1.7], [0.1, 3.4]], 16, { c: PAL.turk, ribs: 16 }); b.ball(0, 8.2, 0, 0.3, 0.4, 0.3, { seg: 6, c: PAL.gold });
      b.cyl(0, 1, 0, 1.2, 1.2, 0.7, 10, { c: PAL.woodL }); for (let i = 0; i < 6; i++) b.ball(Math.sin(i) * 3.6, 4.1, Math.cos(i) * 3.6, 0.22, 0.28, 0.22, { seg: 6, c: 0xffd27a, glow: 1 });
      b.pop();
      P.minaret(b, 58, -30, 24, 1.8);
    },
    (b, r) => {
      base(b, r, true);
      for (const s of [-1, 1]) for (const t of [10, 30]) P.lampOld(b, s * 5.0, -t);
      for (let i = 0; i < 2; i++) { // qayiqlar
        const x = [18, -26][i], z = [-12, -28][i]; b.push(x, WY, z, 0.5 + i);
        b.loft([{ x: 0, y: -0.3, rx: 0.8, rz: 2.2 }, { x: 0, y: 0.7, rx: 1.3, rz: 3.2 }], 10, { c: i ? 0xb8432f : 0xf2efe6 }); b.disc(0, 0.6, 0, 1.2, 10, { c: PAL.woodL });
        b.box(0, 2.6, 0, 2.4, 0.1, 3.4, { c: i ? 0xf0b93a : 0x1f8fb8, skip: '' }); for (const [a, c] of [[-1, -1.5], [1, -1.5], [-1, 1.5], [1, 1.5]]) b.box(a, 0.6, c, 0.08, 2, 0.08, { c: 0xffffff }); b.pop();
      }
      P.dome(b, -62, WY + 1.2, -26, 6, { drum: 4, c: PAL.cobalt });
    },
  ],
};
