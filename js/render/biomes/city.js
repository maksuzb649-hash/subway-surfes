import { CHUNK } from '../../config.js';
import { L } from '../textures.js';
import * as P from '../props.js';

const { side, PAL } = P;

function base(b) {
  for (const s of [-1, 1]) {
    P.strip(b, s * 4.66, -0.1, 0.34, 0.38, { c: 0xb9bdc0, top: 0xf1f3f4, skip: 'bfk' });
    P.ground(b, s < 0 ? -6.5 : 4.83, s < 0 ? -4.83 : 6.5, 0.25, L.GRASS, 0x7fb24c, 3);
    P.ground(b, s < 0 ? -10.4 : 6.5, s < 0 ? -6.5 : 10.4, 0.27, L.PAVE, 0xe9e6df, 3.4);
    P.ground(b, s < 0 ? -70 : 10.4, s < 0 ? -10.4 : 70, 0.2, L.ASPHALT, 0x8d9398, 9);
  }
}
function row(b, r, s, step = 8, kind = 'tree') {
  for (let t = r.range(1, 4); t < CHUNK; t += step) {
    if (kind === 'tree') P.tree(b, s * 5.8, -t, r, { h: r.range(6, 8.4), leaf: [0x4b8a36, 0x9ccc52], trunk: 0xb3a58c });
    else P.archa(b, s * 5.8, -t, r);
  }
  for (let t = 6; t < CHUNK; t += 14) P.lampNew(b, s * 6.9, -t, -s, true);
}
const people = (b, r, n) => { for (let i = 0; i < n; i++) P.person(b, r.pick([-1, 1]) * r.range(7.2, 9.6), 0.27, -r.range(1, 39), r.range(0, 6), r); };
const COLORS = [0xf4f5f6, 0xf4f5f6, 0xd8dcdf, 0x2f6fb5, 0xb7312c, 0x3b4248, 0xe0b23c];

export default {
  variants: [
    function* (b, r) {
      base(b); row(b, r, -1); row(b, r, 1); yield;
      side(b, -1, 11, 10.5, () => P.tower(b, r, 18, 30, 13, { style: 'PANJARA', mural: true })); yield;
      side(b, -1, 11.6, 31, () => P.tower(b, r, 15, 22, 13, { style: 'FLATS' })); yield;
      side(b, 1, 11, 9, () => P.tower(b, r, 15, 45, 14, { style: 'GLASS' })); yield;
      side(b, 1, 11.6, 29, () => P.tower(b, r, 19, 27, 13, { style: 'FLATS', mural: true })); yield;
      people(b, r, 4); yield;
    },
    function* (b, r) {
      base(b); row(b, r, -1, 9); row(b, r, 1, 7); yield;
      side(b, -1, 21, 20, () => P.slab(b, 32, 43)); yield;
      P.fountain(b, -11.6, -20, 1); P.tulips(b, -8.6, -9, 2.4, 7, r); P.tulips(b, -8.6, -31, 2.4, 7, r); yield;
      side(b, 1, 11, 11, () => P.tower(b, r, 19, 24, 13, { style: 'PANJARA' })); yield;
      side(b, 1, 11, 31, () => P.tower(b, r, 16, 33, 13, { style: 'FLATS' })); yield;
      side(b, 1, 8.6, 21, () => { b.push(0, 0.27, 0); P.busStop(b, r); b.pop(); }); yield;
      people(b, r, 4); yield;
    },
    // Ko'priksimon metro yo'li tepadan o'tadi
    function* (b, r) {
      base(b); row(b, r, -1, 10, 'archa'); row(b, r, 1, 10); yield;
      side(b, -1, 11, 7, () => P.tower(b, r, 13, 36, 12, { style: 'GLASS' })); yield;
      side(b, 1, 11, 7, () => P.tower(b, r, 13, 24, 12, { style: 'PANJARA', mural: true })); yield;
      side(b, -1, 11, 34, () => P.tower(b, r, 11, 21, 12, { style: 'PANJARA' })); yield;
      side(b, 1, 11, 34, () => P.tower(b, r, 11, 39, 12, { style: 'GLASS' })); yield;
      b.box(0, 11.2, -20.5, 90, 1.1, 5, { c: 0xe3e6e8, skip: '' }); yield;
      b.box(0, 12.3, -18.2, 90, 0.9, 0.25, { c: 0xffffff, layer: L.BAND, fit: [60, 1], skip: '' }); yield;
      for (const x of [-8.6, 8.6, -26, 26]) { b.cyl(x, 0, -20.5, 0.75, 0.75, 9.8, 12, { c: 0xdfe3e6, cap: false }); b.box(x, 9.8, -20.5, 3.2, 1.4, 4.4, { c: 0xd2d7da, skip: '' }); }
      b.push(-9, 12.3, -21, Math.PI / 2); b.extrude([[-1.1, 0.5], [1.1, 0.5], [1.15, 2.6], [0.7, 3.2], [-0.7, 3.2], [-1.15, 2.6]], -14, 14, { c: 0x1f8fb8, capC: 0x1f8fb8, style: (i) => (i === 1 || i === 4 ? { layer: L.TRAIN, uRep: 4, vFit: (p) => (p[1] - 0.5) / 2.3, c: 0xffffff } : null) }); b.pop(); yield;
      for (const [x, c] of [[-14, 0], [-19.5, 1], [13, 2], [19, 3], [25, 4]]) P.car(b, x, -14.5, Math.PI / 2, COLORS[c + 2]); yield;
      side(b, 1, 6.9, 15, () => { b.box(0, 0.25, 0, 0.12, 3.6, 0.12, { c: PAL.dark }); b.box(0, 3, 0.12, 0.34, 0.95, 0.22, { c: 0x1d2226, skip: '' }); for (const [y, c] of [[3.68, 0xff3b30], [3.4, 0xffcc00], [3.12, 0x34c759]]) b.ball(0, y, 0.24, 0.1, 0.1, 0.05, { seg: 6, rows: 3, c, glow: 1 }); }); yield;
      people(b, r, 3); yield;
    },
    // Keng xiyobon: mashinalar va reklama
    function* (b, r) {
      base(b); row(b, r, -1, 7); row(b, r, 1, 7); yield;
      for (let t = 4; t < 38; t += 5.4) { if (r.chance(0.8)) P.car(b, -12, -t, r.chance(0.5) ? 0 : Math.PI, r.pick(COLORS)); if (r.chance(0.8)) P.car(b, 12, -t, r.chance(0.5) ? 0 : Math.PI, r.pick(COLORS)); }
      side(b, -1, 15.5, 10, () => P.tower(b, r, 18, 25, 13, { style: 'FLATS', mural: true })); yield;
      side(b, -1, 15.5, 31, () => P.tower(b, r, 17, 40, 13, { style: 'GLASS' })); yield;
      side(b, 1, 15.5, 11, () => P.tower(b, r, 20, 34, 13, { style: 'PANJARA', mural: true })); yield;
      side(b, 1, 15.5, 32, () => P.tower(b, r, 15, 22, 13, { style: 'FLATS' })); yield;
      side(b, -1, 9.4, 21, () => { b.push(0, 0.27, 0, 0.5); P.billboard(b, null, L.MURAL); b.pop(); }); yield;
      side(b, 1, 9.4, 33, () => { b.push(0, 0.27, 0, -0.5); P.billboard(b, 'XUSH KELIBSIZ!'); b.pop(); }); yield;
      people(b, r, 4); yield;
    },
    // Metro kirishi va maydon
    function* (b, r) {
      base(b); row(b, r, -1, 8); row(b, r, 1, 9); yield;
      side(b, -1, 11, 9, () => P.tower(b, r, 16, 28, 13, { style: 'FLATS' })); yield;
      side(b, -1, 11, 30, () => P.tower(b, r, 18, 36, 13, { style: 'PANJARA' })); yield;
      side(b, 1, 8.9, 13, () => {
        b.push(0, 0.27, 0);
        for (const x of [-2.4, 2.4]) b.box(x, 0, -1, 0.3, 1.1, 5, { c: 0xe9e4d8, layer: L.MARBLE, tile: 3 });
        b.box(0, 0, -3.6, 5.1, 3.4, 0.4, { c: 0xffffff, layer: L.STAR, tile: 2.2, skip: '' }); b.box(0, 3.3, -1.4, 5.6, 0.25, 5, { c: 0x0f58c4, skip: '' });
        P.board(b, 'METRO', 0, 3.55, 1, 3.2, 1.0);
        b.pop();
      }); yield;
      side(b, 1, 16, 8, () => P.tower(b, r, 15, 26, 12, { style: 'PANJARA' })); yield;
      side(b, 1, 11, 31, () => P.tower(b, r, 17, 48, 14, { style: 'GLASS' })); yield;
      P.pennants(b, 22, 12, 10.4, r); yield;
      people(b, r, 6); yield;
    },
  ],
};
