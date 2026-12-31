import { CHUNK } from '../../config.js';
import { L } from '../textures.js';
import * as P from '../props.js';

const { side, PAL } = P;
const BLOSSOM = [[0xe79ab4, 0xffe0ea], [0xf1d4dd, 0xffffff]];

function base(b) {
  for (const s of [-1, 1]) {
    P.strip(b, s * 4.66, -0.1, 0.34, 0.36, { c: 0xd8d2c2, top: 0xf7f3e8, skip: 'bfk' });
    P.ground(b, s < 0 ? -6.2 : 4.83, s < 0 ? -4.83 : 6.2, 0.22, L.GRASS, 0x8cc152, 3);
    P.ground(b, s < 0 ? -8.8 : 6.2, s < 0 ? -6.2 : 8.8, 0.24, L.PAVE, 0xf0dcc0, 2.6);
    P.ground(b, s < 0 ? -80 : 8.8, s < 0 ? -8.8 : 80, 0.2, L.GRASS, 0x86bd4f, 5);
  }
}
function trees(b, r, s, near = 10, n = 9) {
  for (let i = 0; i < n; i++) {
    const x = s * r.range(near, near + 16), z = -(i + r.range(0.1, 0.9)) * CHUNK / n, k = r.next();
    if (k < 0.5) P.tree(b, x, z, r, { h: r.range(6, 9.5) }); else if (k < 0.72) P.tree(b, x, z, r, { h: r.range(4.4, 5.6), leaf: r.pick(BLOSSOM) }); else if (k < 0.88) P.archa(b, x, z, r, r.range(5, 8)); else P.poplar(b, x, z, r);
  }
}
const beds = (b, r, s) => { for (let t = 5; t < CHUNK; t += 10) P.tulips(b, s * 5.5, -t, 0.95, 6, r, r.pick([[0xe23b3b, 0xffb03a], [0xf6c02c, 0xffffff], [0xe85d9a, 0xffd1e3], [0x8b5fd0, 0xffffff]]), 0.12); };
const lamps = (b, s, o = 0) => { for (let t = 3 + o; t < CHUNK; t += 13) P.lampOld(b, s * 6.5, -t, 0.22); };

export default {
  variants: [
    function* (b, r) { base(b); yield; for (const s of [-1, 1]) { beds(b, r, s); trees(b, r, s); lamps(b, s, s > 0 ? 6 : 0); side(b, s, 8.7, 15 + s * 5, () => P.bench(b, 0, 0.24, 0, 0)); } for (let i = 0; i < 4; i++) P.person(b, r.pick([-1, 1]) * r.range(6.6, 8.2), 0.24, -r.range(1, 39), r.range(0, 6), r); },
    // Favvora va shiypon
    function* (b, r) {
      base(b); beds(b, r, -1); beds(b, r, 1); lamps(b, -1); lamps(b, 1, 6); yield;
      P.fountain(b, -12.5, -20, 1.35); P.tulips(b, -12.5, -31, 5, 3, r); P.tulips(b, -12.5, -9, 5, 3, r); trees(b, r, -1, 19, 6); yield;
      b.push(14, 0.2, -20); b.cyl(0, 0, 0, 5, 4.8, 0.7, 8, { c: 0xe6d9bd }); yield;
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; b.lathe(Math.sin(a) * 4, 0.7, Math.cos(a) * 4, [[0.26, 0], [0.11, 0.35], [0.18, 1.1], [0.1, 3], [0.36, 3.6]], 7, { c: PAL.wood }); }
      b.lathe(0, 4.3, 0, [[5.3, 0], [5.3, 0.7]], 8, { layer: L.BAND, repU: 10 }); b.lathe(0, 5, 0, [[5.6, 0], [5.2, 0.2], [3.2, 1.5], [0.3, 2.6]], 8, { c: PAL.turk }); P.dome(b, 0, 7, 0, 1.3, { drum: 0.6, ribs: 14 }); yield;
      b.pop(); trees(b, r, 1, 22, 5); P.person(b, 7, 0.24, -16, 3, r); P.person(b, -7.4, 0.24, -24, 1, r); yield;
    },
    // Charxpalak
    function* (b, r) {
      base(b); beds(b, r, -1); lamps(b, -1); lamps(b, 1, 5); trees(b, r, -1); trees(b, r, 1, 9.6, 4); yield;
      b.push(27, 14.5, -22, -0.75); yield;
      for (const z of [-0.9, 0.9]) { const p = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2; p.push([Math.cos(a) * 12, Math.sin(a) * 12, z]); } b.tube(p, 0.16, 5, { c: 0xffffff }); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.tube([[0, 0, z], [Math.cos(a) * 12, Math.sin(a) * 12, z]], 0.06, 3, { c: 0xe9eef2 }); } }
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.cos(a) * 12, y = Math.sin(a) * 12; b.lathe(x, y - 1.7, 0, [[0.5, 0], [0.8, 0.3], [0.8, 0.9]], 8, { c: [0xe2483d, 0xf2b632, 0x1f9fd6, 0x35a85a][i % 4] }); b.lathe(x, y - 0.35, 0, [[0.95, 0], [0.1, 0.45]], 8, { c: 0xffffff }); b.ball(x, y, 0.95, 0.14, 0.14, 0.14, { seg: 5, rows: 3, c: 0xffe08a, glow: 1 }); }
      b.push(0, 0, 0, 0, 1, Math.PI / 2); b.cyl(0, -1.4, 0, 1, 1, 2.8, 12, { c: PAL.turk, top: PAL.gold }); b.pop(); yield;
      for (const z of [-1.8, 1.8]) for (const x of [-5.5, 5.5]) b.tube([[x, -14.4, z], [0, 0, z]], 0.24, 5, { c: PAL.turk }); yield;
      b.pop(); yield;
      side(b, 1, 9.2, 32, () => { b.push(0, 0.2, 0); P.stall(b, r, 4.6); b.pop(); }); P.person(b, 7.2, 0.24, -29, 2, r); P.person(b, 7.7, 0.24, -30.2, 4, r); yield;
    },
    // Uzumzor ishkomi
    function* (b, r) {
      base(b); beds(b, r, 1); lamps(b, 1); trees(b, r, 1); trees(b, r, -1, 15, 7); yield;
      for (let t = 1.5; t < CHUNK; t += 4) {
        const p = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; p.push([-9.8 + Math.cos(a) * 2.3, 0.2 + 1.6 + Math.sin(a) * 2.1, -t]); } b.tube([[-7.5, 0.2, -t], ...p, [-12.1, 0.2, -t]], 0.07, 4, { c: 0xf4efe3 });
      }
      for (let i = 0; i < 34; i++) { const a = r.range(0.25, Math.PI - 0.1), z = -r.range(0.5, 39.5); b.ball(-9.8 + Math.cos(a) * 2.35, 1.8 + Math.sin(a) * 2.15, z, 0.75, 0.42, 0.95, { seg: 6, rows: 4, c: 0x4d8c37, top: 0x9ccb55 }); if (r.chance(0.6)) b.lathe(-9.8 + Math.cos(a) * 2.0, 1.2 + Math.sin(a) * 1.9, z, [[0.02, 0], [0.13, 0.2], [0.16, 0.42], [0.04, 0.5]], 6, { c: r.pick([0x6a2c70, 0x9bbf3a]) }); }
      side(b, -1, 7, 20, () => P.bench(b, 0, 0.24, 0, 0)); yield;
      for (let i = 0; i < 3; i++) P.person(b, 7.4, 0.24, -r.range(2, 38), r.range(0, 6), r); yield;
    },
    // Hovuz va majnuntollar
    function* (b, r) {
      base(b); beds(b, r, -1); lamps(b, -1); lamps(b, 1, 4); trees(b, r, -1); yield;
      b.lathe(20, 0, -20, [[11, 0.22], [10.4, 0.42], [10, 0.4], [9.9, 0.1]], 22, { c: 0xe9dfc8 }); b.disc(20, 0.3, -20, 10, 22, { c: 0x49b3cf }); yield;
      for (const [x, z] of [[11, -8], [12, -33], [30, -30], [31, -9]]) P.willow(b, x, z, r, r.range(6, 8)); yield;
      for (let i = 0; i < 5; i++) { const a = i * 1.3; b.push(20 + Math.sin(a) * 5, 0.34, -20 + Math.cos(a) * 5, a); b.ball(0, 0.16, 0, 0.26, 0.18, 0.42, { seg: 7, rows: 4, c: 0xffffff }); b.tube([[0, 0.2, 0.32], [0, 0.55, 0.46], [0, 0.62, 0.62]], 0.06, 4, { c: 0xffffff }); b.ball(0, 0.62, 0.7, 0.09, 0.07, 0.13, { seg: 5, rows: 3, c: 0xf08a24 }); b.pop(); }
      side(b, 1, 8.8, 20, () => P.bench(b, 0, 0.24, 0, Math.PI)); P.person(b, 7.4, 0.24, -14, 2, r); yield;
      P.pennants(b, 34, 11.4, 9, r); yield;
    },
  ],
};
