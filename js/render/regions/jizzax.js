import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, slopes, Y, N, T } from './common.js';
import { mixHex } from '../builder.js';

// JIZZAX — Zomin tog'lari: archazor yon bag'irlar, qoyalar, tog' soyi, tosh uylar, o'tovlar, qo'ylar.
// Salqin, tumanli tong.

const TAU = Math.PI * 2, Y0 = -0.45;
const K = {
  farL: L.GRASS, farC: 0x6f9a4a, farT: 6, shoulder: 0x9a9284, lamp: 'wood', water: 0x6aaec4, rail: 'metal', bankTrees: [N.archa],
  tunnel: { style: 'rock', mood: 'cave', wall: 0x9a948a, ceil: 0x8a847a, layer: L.ROCK, ceilLayer: L.ROCK, floor: 0xb0a898, beams: true },
};
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hill = (ax, z) => Y0 + sm(12, 30, ax) * ((ax - 12) * 0.55 + 2.2 * Math.sin(ax * 0.21 + z * TAU / 40) + 1.4 * Math.sin(ax * 0.09 - z * TAU / 20));
const hillCol = (ax, y, sl) => sl > 0.75 ? mixHex(0x8f8a80, 0x6f6a62, Math.min(1, sl - 0.75)) : mixHex(0x5f8f3f, 0x8fae5a, Math.min(1, Math.max(0, (y - 2) / 14)));
function land(b, K2 = K) { Y.open(b, K2, { far: false, path: true }); slopes(b, K2, { h: hill, col: hillCol, layer: L.GRASS, tile: 5, nx: 12 }); }
function forestAt(b, r, s, n) { for (let i = 0; i < n; i++) { const ax = r.range(15, 42), z = -r.range(1, 39); b.push(0, hill(ax, z) - Y0, 0); N.archa(b, s * ax, z, r, r.range(5, 9)); b.pop(); } }
const stoneHouse = (b, r, w) => F.house(b, r, w, r.range(3.6, 4.6), 7, { style: 'stone' });

export default {
  sky: {
    top: '#3a76c4', mid: '#8ab8de', hor: '#e6eef2', fog: '#cfdbe2', sun: '#fff0d8', sunI: 2.9, sky: '#d6e6f6', gnd: '#7a8a5a', hemi: 1.9,
    cloud: '#ffffff', cloudA: 0.9, hill: '#6a8aa8', city: '#4f6f5e', snow: '#ffffff', dir: [-0.7, 0.8, 0.55], disc: [-0.5, 0.3, -1], near: 48, far: 165, envI: 0.55, haze: 0.95,
  },
  skyline(k) {
    k.range({ base: 96, amp: 80, freq: 2, snow: 128, seed: 19, sharp: 1.5 });
    k.rolling({ base: 18, amp: 22, freq: 6, layer: 'city', seed: 3 });
    for (let x = 0; x < k.W; x += 22) { const h = 30 + (x * 7 % 13); k.city.beginPath(); k.city.moveTo(x - 6, k.H - h * 0.4); k.city.lineTo(x, k.H - h); k.city.lineTo(x + 6, k.H - h * 0.4); k.city.fill(); }
  },
  bed: 'wood', K, first: [0, 1],
  scenes: {
    old: [
      // Zomin qishlog'i: tosh uylar, olma daraxtlari, pichan g'aramlari, asalari uyalari
      function* (b, r) {
        land(b); yield;
        for (const s of [-1, 1]) {
          Y.row(b, r, s, 0, 40, 10.4, (q) => q.range(7, 9.5), (bb, q, w) => { bb.push(0, Y0, 0); stoneHouse(bb, q, w); bb.pop(); });
          yield;
          forestAt(b, r, s, 8);
          for (let t = 6; t < 40; t += 13) { b.push(0, Y0, 0); N.blossom(b, s * 8.4, -t, r, 0xffffff); b.pop(); }
        }
        b.d.push(0, Y0, 0); T.haystack(b.d, -9, -6, 1); T.haystack(b.d, 9.2, -33, 0.9); for (let i = 0; i < 4; i++) T.beehive(b.d, -8.4, -16 - i * 1.3); b.d.pop();
        for (let i = 0; i < 5; i++) b.d.push(0, Y0, 0), T.sheep(b.d, 8.6 + r.range(0, 2), -18 - r.range(0, 8), r.range(0, 6)), b.d.pop();
        Y.people(b, r, -1, 2, 38, 2, { x0: 7.4, x1: 8.6, y: Y0 }); Y.people(b, r, 1, 2, 38, 2, { x0: 7.4, x1: 8.6, y: Y0 });
        T.poles(b, 1, 7.9, Y0);
      },
    ],
    city: [
      // Qishloq ko'chasi: tunuka tomli uylar, suv minorasi, Damas
      function* (b, r) {
        Y.base(b, { walkL: L.ASPHALT, walkC: 0xc8c6c0, walkT: 4, farL: L.GRASS, farC: 0x7a9a52, curb: 0xb8b4aa }, { walk: 3.4 });
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 10.2, (q) => q.range(8, 10), (bb, q, w) => F.house(bb, q, w, q.range(3.8, 4.8), 8, { style: 'village' })); yield; Y.trees(b, r, [N.terek, N.tut], s, 4, 40, 9.2, 9); }
        T.waterTower(b, 24, -20); T.damas(b.d, 7.6, -12, Math.PI);
        for (let t = 0; t < 40; t += 20) T.pylon(b, -20, -t);
        Y.people(b, r, -1, 2, 38, 2); Y.people(b, r, 1, 2, 38, 2);
      },
    ],
    park: [
      // Archazor: tog' yon bag'irlari, soy, o'tovlar, otlar
      function* (b, r) {
        land(b); yield; T.poles(b, -1, 7.9, Y0);
        for (let i = 0; i < 6; i++) { b.push(0, Y0, 0); N.archa(b, r.range(9, 13), -r.range(2, 38), r, r.range(4.5, 7)); b.pop(); }
        for (const s of [-1, 1]) { forestAt(b, r, s, 16); yield; for (let i = 0; i < 5; i++) { const ax = r.range(9, 30), z = -r.range(2, 38); b.push(0, hill(ax, z) - Y0, 0); N.rocks(b, s * ax, z, r.range(0.8, 1.8), r, 0x9a948a); b.pop(); } }
        N.water(b, 9.4, 11.6, Y0 - 0.25, { c: 0x6aaec4 }); N.rocks(b.d, 10.5, -8, 0.6, r); N.rocks(b.d, 10.2, -27, 0.5, r);
        for (const t of [10, 18]) { b.push(-12, Y0, -t); F.yurt(b, 2.8); b.pop(); }
        b.d.push(0, Y0, 0); T.horse(b.d, -9, -28, 0.7); T.horse(b.d, -9.5, -30.4, 2.2, 0xe8e0d0); b.d.pop();
        b.npc(-9.4, -14, { y: Y0, mode: 3, ry: 0.8 }); b.npc(-10.6, -21.6, { y: Y0, mode: 0, ry: 2 });
      },
    ],
    bridge: [bridge({ ...K, bankC: 0x6f9a4a, rail: 'metal' }, (b, r) => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) N.archa(b, s * r.range(44, 70), -r.range(2, 38), r, r.range(6, 9)); })],
    metro: metro(K, (b, from, to, r) => { land(b); for (const s of [-1, 1]) forestAt(b, r, s, 3); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'JIZZAX',
      pylon: (bb) => { bb.box(0, 0, 0, 2.2, 15, 2.2, { c: 0xcfc6b6, layer: L.STONE, tile: 1.6, skip: 'b' }); bb.box(0, 15, 0, 2.6, 0.4, 2.6, { c: 0x8a7a64, skip: '' }); },
      top: (bb) => { bb.box(0, 13.2, 0, 17, 1.3, 1.4, { c: 0x6a4a2c, layer: L.CARVE, fit: [8, 1], skip: '' }); bb.box(0, 14.5, 0.1, 18, 0.22, 2.2, { c: 0x4a3420, skip: '' }); },
      signY: 11.7,
    });
  },
  people: [
    { o: man({ robeLayer: L.STRIPES, hat: 'telpak', hatC: 0x3a2a1a, beard: 0x2a1c12 }), tints: [[0x5a5a6a, 0x2a2a2a], [0x6a4a3a, 0x8a2a2a]], weight: 1.4 },
    { o: woman({ top: 'dress', dressLayer: L.FLORAL, scarfLayer: 0 }), tints: [[0xc8d8ff, 0xffffff], [0xffd8d8, 0xfff0c8], [0xd8f0d8, 0xffffff]], weight: 1.4 },
    { o: man({ top: 'jacket', hat: 'cap', pants: 0x3a4a3a }), tints: [[0x3a5a3a, 0x2a2a2a], [0x2a3a5a, 0xd8232a]], weight: 1.2 },
    { o: man({ top: 'vest', shirt: 0xeeeae2, hat: 'doppi', pants: 0x2a2a30 }), tints: [[0xefebe3, 0x2a2a2a]], weight: 1 },
  ],
  birds: ['eagle'], motes: 'pollen',
};
