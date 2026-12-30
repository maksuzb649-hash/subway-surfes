import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, Y, N, T } from './common.js';

// QASHQADARYO — Shahrisabz: Oqsaroyning ulkan peshtoq qoldiqlari, Ko'k gumbaz (Dorut tilovat),
// so'zana va kashtachilik, anor va yong'oq bog'lari, Hisor tog'lari. Oltin soat.

const { C } = F;
const K = {
  walkL: L.BRICKPAVE, walkC: 0xe0c49a, walkT: 2.4, farL: L.SLABS, farC: 0xdcc296, farT: 6, curb: 0xc6aa82, curbTop: 0xead6b4,
  lamp: 'tile', water: 0x5a9aa8, rail: 'tile', dome: C.azure, facadeFace: L.GIRIH, facadeFrame: L.KUFIC, facadeC: 0xffffff, bankTrees: [N.yongoq, N.terek],
  tunnel: { style: 'gallery', mood: 'hall', wall: 0xe8cfa0, ceil: 0xf0dcb4, layer: L.BRICK, ceilLayer: L.MAJOLICA, trim: C.cobalt, trimLayer: L.GIRIH, rib: 0xdcc08e, panels: L.SUZANI, goods: ['textile', 'carpet', 'hats'] },
};
const home = (b, r, w) => F.house(b, r, w, r.range(4.8, 6.8), 8, { style: r.chance(0.6) ? 'brick' : 'mahalla' });
function street(b, r, s, from = 0, to = 40) { Y.trees(b, r, [N.chinor, N.yongoq], s, from + 4, to, 8.2, 11); Y.lamps(b.d, 'tile', s, from + 9, to, 5.7, 11); }

/** Oqsaroy: ikki ulkan koshinli ustun (peshtoq qoldig'i) */
function akSaray(b) {
  for (const s of [-1, 1]) {
    b.box(s * 9, 0, -2, 7, 31, 7, { c: 0xffffff, layer: L.GIRIH, tile: 2.2, skip: 'b', gloss: 0.35 });
    b.box(s * 9, 0, 1.55, 7.2, 31, 0.3, { c: 0xffffff, layer: L.MAJOLICA, tile: 2, skip: 'bk', gloss: 0.4 });
    for (const y of [6, 14, 22, 29.5]) b.box(s * 9, y, -2, 7.3, 0.9, 7.3, { c: 0xffffff, layer: L.KUFIC, fit: [5, 1], skip: 'b', gloss: 0.3 });
    for (let i = 0; i < 4; i++) b.box(s * 9 + (i - 1.5) * 1.7, 31, -2, 1.6, 0.6 + Math.abs(Math.sin(i * 2.3 + s)) * 2.2, 7, { c: C.brick, layer: L.BRICK, tile: 2.4, skip: 'b' });
    b.box(s * 5.2, 18, -2, 1.2, 6, 6.6, { c: C.brick, layer: L.BRICK, tile: 2.4, skip: 'b' });
  }
  b.box(0, -0.2, 4, 26, 0.5, 6, { c: 0xd8c4a2, layer: L.SLABS, tile: 1.6, skip: 'b' });
}

export default {
  sky: {
    top: '#2b5cb0', mid: '#9cb8d8', hor: '#ffe0b0', fog: '#f2d0a4', sun: '#ffcc80', sunI: 3.1, sky: '#ffe4c0', gnd: '#b89a6a', hemi: 1.6,
    night: 0.15, lamp: 0.6, cloud: '#ffe8d0', cloudA: 0.7, hill: '#8a8aa8', city: '#a8967e', snow: '#fff4e8', dir: [-0.85, 0.55, 0.45], disc: [-0.3, 0.15, -1], near: 64, far: 178, envI: 0.55, haze: 0.65,
  },
  skyline(k) {
    k.range({ base: 64, amp: 52, freq: 2.2, snow: 100, seed: 29 });
    for (let x = 0; x < k.W; x += 512) { k.box(x + 120, 18, 92, 0); k.box(x + 170, 18, 88, 0); k.dome(x + 300, 30, 40); k.portal(x + 300, 40, 58); for (let i = 0; i < 6; i++) k.tree(x + 380 + i * 16, 10, 28); }
  },
  bed: 'wood', K, first: [0, 1],
  scenes: {
    old: [
      // Oqsaroy qoldiqlari va bog'
      function* (b, r) {
        Y.base(b, K); yield;
        Y.side(b, -1, 22, 20, () => akSaray(b)); yield;
        for (const t of [6, 34]) N.chinor(b, -12, -t, r, { h: 13 });
        Y.side(b, 1, 10.8, 20, () => F.arcade(b, 39, 8, { floors: 1, back: L.SUZANI }));
        street(b, r, 1, 0, 40);
        Y.people(b, r, -1, 2, 38, 4, { x0: 5.5, x1: 10 }); Y.people(b, r, 1, 2, 38, 3); Y.group(b, r, -12, -20);
        T.flagPole(b.d, -9.6, -2, 9, 1);
      },
      // Ko'k gumbaz masjidi
      function* (b, r) {
        Y.base(b, K);
        Y.side(b, -1, 15, 20, () => F.portal(b, { w: 14, h: 16, d: 2.2, ow: 6.6, oh: 10.6, depth: 3, face: L.GIRIH, frame: L.KUFIC, body: { w: 30, h: 11, d: 18 } }));
        F.dome(b, -36, 11.3, -20, { r: 8, kind: 'hemi', c: C.azure, drum: 4.5 });
        yield;
        Y.row(b, r, 1, 0, 40, 10.8, (q) => q.range(8, 11), home);
        street(b, r, -1, 0, 9); street(b, r, -1, 31, 40); street(b, r, 1, 0, 40);
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 3);
      },
      // So'zana bozori
      function* (b, r) {
        Y.base(b, K);
        for (const s of [-1, 1]) {
          for (let t = 4; t < 38; t += 6.6) Y.side(b.d, s, 7.4, t, () => T.stall(b.d, r, r.pick(['textile', 'carpet', 'hats', 'textile']), 4));
          Y.row(b, r, s, 0, 40, 11.6, (q) => q.range(8, 10), (bb, q, w) => { home(bb, q, w); T.hanging(bb, 0, 1.4, 0.06, Math.min(3.6, w - 2), 2.4, q.pick([L.SUZANI, L.SUZANI, L.CARPET])); });
          yield;
        }
        Y.overhead(b.d, r, 'banner', -10, { layers: [L.SUZANI] }); Y.overhead(b.d, r, 'banner', -30, { layers: [L.SUZANI, L.CARPET] });
        Y.people(b, r, -1, 2, 38, 5, { x0: 5.3, x1: 6.4, walk: 0.6 }); Y.people(b, r, 1, 2, 38, 5, { x0: 5.3, x1: 6.4, walk: 0.6 });
      },
    ],
    city: [
      function* (b, r) {
        Y.base(b, K, { aryk: true, walk: 3.6 });
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 10.4, (q) => q.range(7.5, 10), (bb, q, w) => { home(bb, q, w); if (q.chance(0.4)) { bb.push(0, 0, 0.3); F.darvoza(bb, 2.8, 3); bb.pop(); } }); yield; street(b, r, s, 0, 40); }
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 2);
      },
    ],
    park: [
      // Anor va yong'oq bog'lari, uzumzor
      function* (b, r) {
        Y.open(b, { ...K, farL: L.GRASS, farC: 0x8a9a52 });
        for (const s of [-1, 1]) {
          for (let x = 10; x < 30; x += 4) N.vineRow(b.d, s * x, -2, -38, r, 2.2);
          yield;
          for (let t = 4; t < 40; t += 8) N.anor(b, s * 8.4, -t, r);
          for (let t = 6; t < 40; t += 12) N.yongoq(b, s * 34, -t, r);
        }
        b.npc(-12, -14, { y: -0.45, mode: 0, ry: 1.2 }); b.npc(13.8, -26, { y: -0.45, mode: 3, ry: -1 });
      },
    ],
    bridge: [bridge(K)],
    metro: metro(K, (b, from, to, r) => { Y.base(b, K); street(b, r, -1, from, to); street(b, r, 1, from, to); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'QASHQADARYO',
      pylon: (bb) => { bb.box(0, 0, 0, 2.8, 17, 2.8, { c: 0xffffff, layer: L.GIRIH, tile: 1.8, skip: 'b', gloss: 0.35 }); for (const y of [4, 10, 16]) bb.box(0, y, 0, 3, 0.6, 3, { c: 0xffffff, layer: L.KUFIC, fit: [3, 1], skip: 'b' }); },
      top: (bb) => { bb.box(0, 11, 0, 12, 4.6, 1.6, { c: 0xffffff, layer: L.MAJOLICA, tile: 1.8, skip: '', gloss: 0.4 }); bb.box(0, 15.6, 0, 9, 0.8, 1.8, { c: C.brick, layer: L.BRICK, tile: 2, skip: '' }); },
      signY: 12.3,
    });
  },
  people: [
    { o: man({ robeLayer: L.STRIPES, hat: 'doppi', hatC: 0x7a1a2a, hatPat: 0xf2c14e, mustache: true }), tints: [[0xffffff, 0x2a3a6a], [0xffe8d8, 0x6a2a2a], [0xe8ffe8, 0x2a4a2a]], weight: 1.8 },
    { o: woman({ dressLayer: L.SUZANI, scarfLayer: 0 }), tints: [[0xffd0c8, 0xc0392b], [0xffffff, 0x8e1b2c], [0xffe8d0, 0xd8452a]], weight: 1.8 },
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: L.FLORAL }), tints: [[0xffffff, 0xffffff]], weight: 1 },
    { o: man({ top: 'vest', shirt: 0xf4f0e8, hat: 'doppi', hatC: 0x1a3a7a, hatPat: 0xffffff, pants: 0x2d3340 }), tints: [[0xf6f2ea, 0x2a2a2a]], weight: 1.2 },
  ],
  birds: ['stork', 'pigeon'], motes: 'dust',
};
