import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, Y, N, T } from './common.js';
import { board } from '../props.js';

// ANDIJON: Jahon bozori (meva tog'lari, non, ziravorlar, tandir), mahalla darvozalari, Jome madrasasi,
// Asaka mashinalari (Damas). Charog'on tush.

const { C } = F;
const K = {
  walkL: L.ASPHALT, walkC: 0xc8c2b8, walkT: 3.4, farL: L.PLASTER, farC: 0xdccdb0, farT: 12, curb: 0xb84a3a, curbTop: 0xe8e0d4,
  lamp: 'modern', water: 0x5f9fb0, rail: 'metal', bankTrees: [N.willow, N.chinor],
  tunnel: { style: 'gallery', mood: 'hall', wall: 0xf0e6d0, ceil: 0xfff8e8, layer: L.PLASTER, ceilLayer: L.GLASS, trim: 0xc0392b, rib: 0xd8c8a8, panels: L.CARPET, goods: ['fruit', 'melons', 'bread', 'spice'] },
  facadeFace: L.BRICK, facadeC: C.brick,
};
const shop = (b, r, w) => { F.house(b, r, w, r.range(5.5, 8), 9, { style: 'mahalla', roof: r.chance(0.5) ? 'flat' : 'tin' }); if (r.chance(0.5)) board(b, r.pick(['BOZOR', 'NON', 'MEVALAR', 'CHOYXONA', 'OSHXONA']), 0, 3.4, 0.2, 3.4, 0.9); };
function street(b, r, s, from = 0, to = 40) { Y.trees(b, r, [N.chinor, N.tut], s, from + 6, to, 9.9, 13); Y.lamps(b.d, 'modern', s, from + 12, to, 5.5, 14); }

export default {
  sky: {
    top: '#2a6fc4', mid: '#88bde6', hor: '#f6f2e4', fog: '#ece6d4', sun: '#fffaec', sunI: 3.6, sky: '#e6eefc', gnd: '#d0b490', hemi: 1.8,
    cloud: '#ffffff', cloudA: 0.45, hill: '#b2b8c0', city: '#bdb4a6', snow: '#ffffff', dir: [0.3, 1.6, 0.35], disc: [0.2, 0.8, -1], near: 72, far: 188, envI: 0.6, haze: 0.55,
  },
  skyline(k) {
    k.range({ base: 46, amp: 34, freq: 3, snow: 84, seed: 11 });
    for (let x = 0; x < k.W; x += 512) { for (let i = 0; i < 14; i++) k.box(x + i * 30, 18 + (i * 7 % 5) * 6, 20 + (i * 11 % 4) * 6, 0.15); k.dome(x + 300, 22, 34); k.minaret(x + 270, 70, 6); k.minaret(x + 330, 70, 6); }
  },
  bed: 'concrete', K, first: [0, 1],
  scenes: {
    old: [
      // Jahon bozori: rastalar, meva tog'lari, tandirlar, olomon
      function* (b, r) {
        Y.base(b, K);
        for (const s of [-1, 1]) {
          for (let t = 3; t < 39; t += 5.2) Y.side(b.d, s, 7.2, t, () => T.stall(b.d, r, r.pick(['fruit', 'melons', 'fruit', 'bread', 'spice']), 4.6));
          yield;
          Y.row(b, r, s, 0, 40, 12.6, (q) => q.range(9, 12), shop);
          Y.side(b, s, 10.4, 14, () => T.tandir(b, 0, 0)); 
        }
        Y.overhead(b.d, r, 'lanterns', -8, { cols: [0xff5a3c, 0xffc23a, 0x23a455] }); Y.overhead(b.d, r, 'bunting', -24); Y.overhead(b.d, r, 'lanterns', -36);
        Y.people(b, r, -1, 1, 39, 6, { x0: 5.3, x1: 6.2, walk: 0.6, greet: 0.5 }); Y.people(b, r, 1, 1, 39, 6, { x0: 5.3, x1: 6.2, walk: 0.6, greet: 0.5 });
        for (let i = 0; i < 4; i++) b.npc((i % 2 ? 1 : -1) * 8.6, -6 - i * 9, { y: 0.32, mode: 3, ry: (i % 2 ? -1 : 1) * Math.PI / 2 });
      },
      // Mahalla darvozalari: o'ymakor rangli darvozalar, ariq, Damas
      function* (b, r) {
        Y.base(b, K, { aryk: true, walk: 3.6 });
        for (const s of [-1, 1]) {
          Y.side(b, s, 10.6, 20, () => {
            b.box(0, 0, -0.3, 40, 3.2, 0.6, { c: 0xf2e8d6, layer: L.PLASTER, tile: 3, skip: 'b' });
            for (const x of [-14, -1, 12]) { b.push(x, 0, 0.35); F.darvoza(b, 3.6, 3.2, { c: r.pick([0x1f5fa8, 0x2a8a6a, 0x9a3a2a, 0x6a3a8a]) }); b.pop(); }
          });
          yield;
          Y.side(b, s, 15, 20, () => F.house(b, r, 18, 6, 9, { style: 'mahalla' }));
          Y.trees(b, r, [N.willow, N.tut], s, 5, 40, 9.9, 12);
        }
        T.damas(b.d, 8.1, -27, Math.PI, 0xf6f6f4); T.damas(b.d, -8.1, -8, 0, 0xe8eef2);
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 3);
      },
      // Jome madrasasi va do'konlar
      function* (b, r) {
        Y.base(b, K);
        Y.side(b, -1, 14, 20, () => { F.arcade(b, 36, 8.4, { floors: 2 }); b.push(0, 0, 0.6); F.portal(b, { w: 12, h: 14, d: 2, ow: 5.6, oh: 9, depth: 2.6, face: L.GIRIH, frame: L.KUFIC }); b.pop(); });
        F.dome(b, -24, 8.4, -10, { r: 3.6, kind: 'hemi', c: C.azure, drum: 2 }); F.dome(b, -24, 8.4, -30, { r: 3.6, kind: 'hemi', c: C.azure, drum: 2 });
        yield;
        Y.row(b, r, 1, 0, 40, 10.8, (q) => q.range(9, 12), shop);
        street(b, r, -1, 0, 40); street(b, r, 1, 0, 40);
        T.damas(b.d, 8, -32, Math.PI);
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 4);
      },
    ],
    city: [
      // Asaka ko'chasi: zamonaviy binolar, mashinalar, bekat
      function* (b, r) {
        Y.base(b, K, { walk: 4 });
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 11.6, (q) => q.range(12, 16), (bb, q, w) => q.chance(0.5) ? F.panjaraBlock(bb, w, q.range(12, 18), 10, { c: r.pick([0xf2e6d0, 0xe8ecef, 0xf0dcc8]) }) : F.glassTower(bb, w, q.range(14, 22), 10)); yield; street(b, r, s, 0, 40); }
        for (const [x, t, c] of [[8.3, 6, 0xf6f6f4], [8.3, 12, 0xd8232a], [-8.3, 26, 0xf6f6f4], [-8.3, 33, 0x2a6ab8]]) T.damas(b.d, x, -t, x > 0 ? Math.PI : 0, c);
        Y.people(b, r, -1, 2, 38, 4); Y.people(b, r, 1, 2, 38, 4);
      },
    ],
    park: [
      // Bobur bog'i: zinapoyali gulzorlar, ayvon, favvora
      function* (b, r) {
        Y.base(b, K, { walk: 3.4 });
        for (const s of [-1, 1]) {
          for (let k = 0; k < 3; k++) b.box(s * (14 + k * 6), 0.3, -20, 6, 0.6 + k * 1.2, 40, { c: 0xc8b8a0, top: 0x6f9a4a, topLayer: L.GRASS, layer: L.STONE, tile: 2, skip: 'b', seg: 8 });
          for (let t = 6; t < 36; t += 10) N.flowerBed(b.d, s * 15.5, -t, 3, 4, { y: 0.9 });
          yield;
          for (let t = 4; t < 40; t += 9) N.chinor(b, s * (21 + r.range(0, 4)), -t, r, { h: 12 });
        }
        Y.side(b, 1, 26, 20, () => F.aivan(b, 10, 5, 5.5, { ceilLayer: L.CARVE }));
        Y.people(b, r, -1, 2, 38, 3, { walk: 0.7 }); Y.people(b, r, 1, 2, 38, 3, { walk: 0.7 });
      },
    ],
    bridge: [bridge(K)],
    metro: metro(K, (b, from, to, r) => { Y.base(b, K); street(b, r, -1, from, to); street(b, r, 1, from, to); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'ANDIJON',
      pylon: (bb) => { bb.box(0, 0, 0, 1.8, 15, 1.4, { c: 0x6a3a1c, layer: L.CARVE, fit: [1, 6], skip: 'b' }); bb.box(0, 15, 0, 2.2, 0.5, 1.8, { c: 0x4a2a14, skip: '' }); },
      top: (bb) => {
        bb.box(0, 13.2, 0, 16.6, 1.6, 1.2, { c: 0x7a4422, layer: L.CARVE, fit: [8, 1], skip: '' });
        bb.box(0, 14.8, 0.2, 18, 0.25, 2.4, { c: 0x4a2a14, skip: '' });
        for (let i = 0; i < 7; i++) bb.ball(-6 + i * 2, 15.5, 0.2, 0.42, 0.4, 0.42, { seg: 8, rows: 5, c: 0x9e1b22, top: 0xe2453a, gloss: 0.5 });
      },
      signY: 15.8,
    });
  },
  people: [
    { o: man({ top: 'vest', shirt: 0xf6f2ea, pants: 0x2d3340, mustache: true }), tints: [[0xf8f6f0, 0x2a2a3a], [0xfff2e0, 0x6a2a1a], [0xeaf2fa, 0x1a3a2a]], weight: 2 },
    { o: woman({ dressLayer: L.FLORAL, scarfLayer: 0 }), tints: [[0xffd8e0, 0xffffff], [0xd8e8ff, 0xfff0c8], [0xfff0c8, 0xd8f0d8]], weight: 2 },
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: L.FLORAL }), tints: [[0xffffff, 0xffffff]], weight: 1.2 },
    { o: man({ robeLayer: L.STRIPES, beard: 0xd8d4cc, long: true, hat: 'doppi' }), tints: [[0xffffff, 0x2a4a2a], [0xd8e0ff, 0x6a2a2a]], weight: 0.9 },
    { o: man({ top: 'shirt', shirt: 0xffffff, pants: 0x2a3a5a, hat: 'cap', short: true }), tints: [[0x2a6ab8, 0xd8232a], [0xffffff, 0x1a1a1a], [0x3a8a4a, 0xffffff]], weight: 1 },
  ],
  birds: ['pigeon'], motes: null,
};
