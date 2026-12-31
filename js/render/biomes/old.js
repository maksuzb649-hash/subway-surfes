import { CHUNK } from '../../config.js';
import { L } from '../textures.js';
import * as P from '../props.js';

const { side, PAL } = P;

function base(b) {
  for (const s of [-1, 1]) {
    P.strip(b, s * 4.66, -0.1, 0.34, 0.42, { c: 0xcbb591, top: 0xf0e0bf, skip: 'bfk' });
    P.ground(b, s < 0 ? -9 : 4.8, s < 0 ? -4.8 : 9, 0.3, L.PAVE, 0xecd9b8, 3.2);
    P.ground(b, s < 0 ? -70 : 9, s < 0 ? -9 : 70, 0.28, L.PLASTER, 0xe0c99c, 14);
  }
}

function houses(b, r, s, from = 0, to = CHUNK, dist = 9.2) {
  let t = from;
  while (t < to - 5) {
    const w = Math.min(to - t, r.range(7.5, 12.5));
    side(b, s, dist + r.range(0, 0.8), t + w / 2, () => P.house(b, r, w - 0.25, r.range(4.2, 8.6), 8));
    t += w;
  }
}

function street(b, r, s, step = 10) {
  for (let t = r.range(2, 5); t < CHUNK; t += step) {
    P.tree(b, s * r.range(7.6, 8.2), -t, r, { h: r.range(5.5, 7.5) });
    if (t + step / 2 < CHUNK) P.lampOld(b, s * 5.6, -t - step / 2, 0.3);
  }
}

/** Ravoqli devor (madrasa hovlisi) */
function arcade(b, w, h = 6.4) {
  const n = Math.round(w / 3.6), q = w / n;
  for (let i = 0; i < n; i++) b.arch(-w / 2 + (i + 0.5) * q, 0, -0.4, q, h, q * 0.66, h * 0.72, 0.8, { c: 0xe9cb97, layer: L.BRICK, tile: 2.6, inner: PAL.cream, back: 0xf3e4c4, backLayer: L.PLASTER, depth: 0.7, noBack: true, ao: 0.3, noSides: true, noTop: true });
  b.box(0, h, -0.4, w, 0.7, 0.9, { c: 0xffffff, layer: L.BAND, fit: [Math.round(w / 1.6), 1], skip: 'b' });
  b.box(0, 0, -4, w, h + 0.2, 6.2, { c: 0xe2c08a, skip: 'bf' });
}

export default {
  variants: [
    // Mahalla ko'chasi
    function* (b, r) {
      base(b); yield;
      for (const s of [-1, 1]) { houses(b, r, s); street(b, r, s); }
      for (let i = 0; i < 4; i++) P.person(b, r.pick([-1, 1]) * r.range(5.6, 7.4), 0.3, -r.range(2, 38), r.range(0, 6), r); yield;
      P.pennants(b, 20, 11.6, 9, r); yield;
      side(b, -1, 8.7, 6, () => { P.jar(b, 0, 0.3, 0, 1.3); P.jar(b, 0.9, 0.3, 0.1, 1); P.jar(b, -0.8, 0.3, 0.1, 0.8, 0xc98352); }); yield;
      side(b, 1, 8.6, 31, () => P.bench(b, 0, 0.3, 0, 0)); yield;
    },
    // Peshtoq (katta koshinli darvoza) va bozor rastalari
    function* (b, r) {
      base(b); yield;
      houses(b, r, -1, 0, 11); houses(b, r, -1, 29, 40); yield;
      side(b, -1, 10.6, 20, () => P.portal(b, 12, 15)); yield;
      houses(b, r, 1, 0, 40, 11.4); yield;
      for (let t = 4; t < 38; t += 6.4) side(b, 1, 7.6, t, () => { b.push(0, 0.3, 0); P.stall(b, r); b.pop(); }); yield;
      for (const t of [4, 36]) P.tree(b, -7.7, -t, r); yield;
      for (const t of [10.5, 29.5]) P.lampOld(b, -5.7, -t, 0.3); yield;
      P.lanterns(b, 9, 11.4, 9); P.lanterns(b, 31, 11.4, 9); yield;
    },
    // Ko'k gumbazlar va minora
    function* (b, r) {
      base(b); yield;
      houses(b, r, -1); street(b, r, -1, 11); yield;
      side(b, 1, 10.2, 20, () => arcade(b, 38)); yield;
      P.dome(b, 16, 6.4, -12, 4.4, { drum: 2.8 }); P.dome(b, 16.5, 6.4, -27, 3.2, { drum: 2.2, c: PAL.cobalt }); yield;
      P.minaret(b, 11.6, -36.5, 25, 1.35); yield;
      for (const t of [6, 15, 24]) { P.archa(b, 7.4, -t, r); }
      for (const t of [10.5, 19.5, 28.5]) P.lampOld(b, 5.7, -t, 0.3); yield;
      P.person(b, 6.8, 0.3, -13, 2, r); P.person(b, 7.3, 0.3, -13.6, 5, r); yield;
    },
    // Chorsu: bozor va ulkan gumbaz
    function* (b, r) {
      base(b); yield;
      for (const s of [-1, 1]) for (let t = 3.5; t < 39; t += 6.2) side(b, s, 7.7, t, () => { b.push(0, 0.3, 0); P.stall(b, r, 5); b.pop(); }); yield;
      P.dome(b, -25, 0.3, -20, 13, { drum: 5, ribs: 40 }); yield;
      houses(b, r, 1, 0, 40, 11.6); houses(b, r, -1, 0, 7, 11.6); houses(b, r, -1, 33, 40, 11.6); yield;
      for (let i = 0; i < 5; i++) P.person(b, r.pick([-1, 1]) * r.range(5.3, 6.3), 0.3, -r.range(2, 38), r.range(0, 6), r); yield;
      side(b, -1, 5.5, 20, () => P.board(b, 'BOZOR', 0, 3.6, 0, 3.4, 1.1, { two: true })); yield;
      for (const z of [-18.2, -21.8]) b.box(-5.5, 0.3, z, 0.14, 3.6, 0.14, { c: PAL.woodD }); yield;
      P.lanterns(b, 6, 11.4, 9); P.lanterns(b, 20, 11.6, 9); P.lanterns(b, 34, 11.4, 9); yield;
    },
    // Teraklar va choyxona
    function* (b, r) {
      base(b); yield;
      houses(b, r, 1); street(b, r, 1, 12); yield;
      side(b, -1, 9.4, 14, () => { P.house(b, r, 14, 5.4, 9, { porch: true, c: 0xf0d8ac }); P.board(b, 'CHOYXONA', 0, 4.1, 2.5, 4.6, 0.95); }); yield;
      for (let t = 23; t < 40; t += 3.4) P.poplar(b, -9.6, -t, r); yield;
      houses(b, r, -1, 23, 40, 13.5); yield;
      for (const t of [9, 14, 19]) side(b, -1, 6.5, t, () => { // so'ri
        b.push(0, 0.3, 0); b.box(0, 0.28, 0, 2.4, 0.12, 1.7, { c: PAL.woodL, skip: '' });
        b.box(0, 0.4, 0, 2.2, 0.06, 1.5, { c: 0xffffff, topLayer: L.CARPET, topTile: 2.2 });
        for (const x of [-1.1, 1.1]) for (const z of [-0.75, 0.75]) b.box(x, 0, z, 0.1, z < 0 ? 0.85 : 0.32, 0.1, { c: PAL.wood });
        b.box(0, 0.62, -0.78, 2.3, 0.1, 0.05, { c: PAL.wood, skip: '' }); b.box(0, 0.46, 0.05, 0.9, 0.22, 0.6, { c: PAL.wood }); b.ball(0.1, 0.76, 0.05, 0.11, 0.1, 0.11, { seg: 6, rows: 4, c: 0x1f5fb0, top: 0xffffff });
        b.pop(); }); yield;
      P.pennants(b, 30, 11.6, 9, r); yield;
      P.person(b, -6, 0.3, -11.6, 1, r); yield;
    },
  ],
};
