import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, slopes, Y, N, T } from './common.js';
import { mixHex } from '../builder.js';

// NAVOIY — Qizilqum: barxanlar, saksovul, tuyalar, Raboti Malik karvonsaroyi va Sardoba,
// paxsa uylar, cho'ldagi o'tov oromgohlari. Iliq shafaq.

const TAU = Math.PI * 2, Y0 = -0.45;
const SAND = 0xe2bf8a;
const K = {
  farL: L.SAND, farC: SAND, farT: 7, shoulder: 0xc9a878, lamp: 'brass', water: 0x5a98a0, rail: 'stone', bankC: 0xd8b880, bankTrees: [N.saxaul],
  tunnel: { style: 'gallery', mood: 'hall', wall: 0xd8ac76, ceil: 0xcf9f68, layer: L.BRICK, ceilLayer: L.BRICKPAT, trim: 0xb07a48, trimLayer: L.KUFIC, rib: 0xc0905c, panels: L.CARPET, goods: ['carpet', 'textile', 'ceramic'] },
  walkL: L.SAND, walkC: 0xe0c48e, curb: 0xc8a878, facadeFace: L.BRICK, facadeFrame: L.BRICKPAT, facadeC: 0xd8b07a, dome: 0xc89a60,
};
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dune = (ax, z) => Y0 + sm(9, 18, ax) * (2.2 + 2.6 * Math.sin(ax * 0.17 + z * TAU / 40) + 1.6 * Math.sin(ax * 0.06 - z * TAU / 20) + (ax - 9) * 0.04);
const duneCol = (ax, y, sl) => mixHex(mixHex(0xd9b07a, 0xf0d2a0, Math.min(1, Math.max(0, (y + 0.5) / 6))), 0xb88a5a, Math.min(0.5, sl * 0.5));
function desert(b) { Y.open(b, K, { far: false }); slopes(b, K, { h: dune, col: duneCol, layer: L.SAND, tile: 6, nx: 12 }); }
function shrubs(b, r, s, n = 8) { for (let i = 0; i < n; i++) { const ax = r.range(8, 34), z = -r.range(1, 39); b.push(0, dune(ax, z) - Y0, 0); N.saxaul(b, s * ax, z, r, r.range(0.7, 1.2)); b.pop(); } }
const adobe = (b, r, w) => { b.push(0, Y0, 0); F.house(b, r, w, r.range(3.8, 5), 8, { style: 'adobe', dome: r.chance(0.5), c: r.pick([0xdcbf90, 0xd2b080, 0xe2c69a]) }); b.pop(); };

export default {
  sky: {
    top: '#2a3a7a', mid: '#e0806a', hor: '#ffc98a', fog: '#f0b07a', sun: '#ffa45a', sunI: 3.0, sky: '#ffcaa0', gnd: '#a8704a', hemi: 1.45,
    night: 0.4, lamp: 0.95, stars: 0.1, cloud: '#ffb39a', cloudA: 0.55, hill: '#a8607a', city: '#a8665e', snow: '#ffd8c0',
    dir: [0.95, 0.45, 0.4], disc: [0.15, 0.06, -1], near: 60, far: 176, envI: 0.5, haze: 0.75,
  },
  skyline(k) {
    k.range({ base: 30, amp: 26, freq: 3, rough: 0.8, seed: 23 });
    k.rolling({ base: 8, amp: 14, freq: 7, layer: 'city', seed: 5 });
    for (let x = 0; x < k.W; x += 512) { k.portal(x + 150, 60, 48); k.dome(x + 230, 26, 14, 0.9); for (let i = 0; i < 4; i++) k.yurt(x + 340 + i * 26, 9); k.box(x + 450, 12, 40, 0.3); k.box(x + 470, 8, 52, 0.3); }
  },
  bed: 'desert', K, first: [0, 1],
  scenes: {
    old: [
      // Raboti Malik va Sardoba, dam olayotgan tuyalar
      function* (b, r) {
        desert(b); yield;
        Y.side(b, -1, 18, 20, () => { b.push(0, Y0, 0); F.rabat(b, 18, 14); b.box(-15, 0, -6, 12, 4.5, 1.6, { c: 0xd2a874, layer: L.BRICK, tile: 2.4, skip: 'b' }); b.box(15, 0, -6, 12, 3.2, 1.6, { c: 0xd2a874, layer: L.BRICK, tile: 2.4, skip: 'b' }); b.pop(); });
        yield;
        Y.side(b, 1, 16, 22, () => { b.push(0, Y0, 0); F.sardoba(b, 6); b.pop(); });
        shrubs(b, r, -1, 5); shrubs(b, r, 1, 5); T.poles(b, 1, 7.9, Y0);
        for (let i = 0; i < 4; i++) { b.push(0, Y0, 0); N.saxaul(b, r.range(8.5, 12), -r.range(2, 38), r, 0.8); b.pop(); }
        b.d.push(0, Y0, 0); T.camel(b.d, -9.5, -6, 1.2, true); T.camel(b.d, -10.5, -9, 0.6); T.camel(b.d, 9.6, -36, -1.4, true); b.d.pop();
        b.npc(-9, -10.6, { y: Y0, mode: 3, ry: 2.4 }); b.npc(9.8, -8, { y: Y0, mode: 0, ry: -1.6, greet: true });
      },
    ],
    city: [
      // Karvon qishlog'i: paxsa uylar, gumbazchalar, devorlar
      function* (b, r) {
        desert(b); yield;
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 10, (q) => q.range(7, 9), adobe); yield; shrubs(b, r, s, 4); }
        Y.lamps(b.d, 'brass', -1, 8, 40, 7.5, 16, Y0); Y.lamps(b.d, 'brass', 1, 16, 40, 7.5, 16, Y0);
        b.d.push(0, Y0, 0); T.arava(b.d, 8.4, -20, 0.2, 'hay'); T.donkey(b.d, 8.2, -16.6, 0); b.d.pop();
        Y.people(b, r, -1, 2, 38, 2, { x0: 7.4, x1: 8.6, y: Y0 }); Y.people(b, r, 1, 2, 38, 2, { x0: 7.4, x1: 8.4, y: Y0 });
      },
    ],
    park: [
      // Qizilqum: barxanlar, o'tov oromgohi, karvon
      function* (b, r) {
        desert(b); yield; T.poles(b, -1, 7.9, Y0);
        shrubs(b, r, -1, 10); shrubs(b, r, 1, 10); yield;
        for (const [x, t] of [[16, 10], [21, 14], [17, 22]]) { b.push(x, dune(x, -t), -t); F.yurt(b, 2.7); b.pop(); }
        b.d.push(0, Y0, 0); for (let i = 0; i < 4; i++) T.camel(b.d, -9.4, -8 - i * 3.6, 0); b.d.pop();
        b.npc(-9.4, -4.6, { y: Y0, mode: 1, walk: [-4.6, -2] }); b.npc(15, -17, { y: dune(15, -17), mode: 3, ry: 1 });
        N.rocks(b.d, -12, -30, 1.4, r, 0xb88a5a);
      },
    ],
    bridge: [bridge(K, (b, r) => { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) N.saxaul(b, s * r.range(44, 60), -r.range(2, 38), r); })],
    metro: metro(K, (b, from, to, r) => { desert(b); shrubs(b, r, -1, 2); shrubs(b, r, 1, 2); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'NAVOIY',
      pylon: (bb) => { bb.box(0, 0, 0, 2.6, 15.5, 2.4, { c: 0xd4aa74, layer: L.BRICK, tile: 2, skip: 'b' }); for (let i = 0; i < 3; i++) bb.cyl(-0.8 + i * 0.8, 0, 1.2, 0.36, 0.34, 15.5, 8, { c: 0xd9b07a, layer: L.BRICK, cap: false }); },
      top: (bb) => { bb.box(0, 13, 0, 16.4, 2.4, 1.8, { c: 0xd4aa74, layer: L.BRICKPAT, tile: 1.4, skip: '' }); bb.box(0, 15.4, 0, 16.8, 0.6, 2.2, { c: 0xc8945e, layer: L.KUFIC, fit: [10, 1], skip: '' }); },
      signY: 11.7,
    });
  },
  people: [
    { o: man({ robeLayer: 0, hat: 'salla', hatC: 0xf2ece0, beard: 0x2a1c12 }), tints: [[0xe8dcc4, 0x6a4a2a], [0xc8b090, 0x8a2a2a], [0xf2ece0, 0x3a5a6a]], weight: 1.6 },
    { o: woman({ dressLayer: L.SUZANI, scarfLayer: 0 }), tints: [[0xffe0c8, 0xd8452a], [0xffd8b0, 0xf2c14e], [0xffffff, 0xc0392b]], weight: 1.5 },
    { o: man({ top: 'vest', shirt: 0xf0e8d8, hat: 'doppi', pants: 0x4a3a2a }), tints: [[0xf2eadc, 0x5a3a1a]], weight: 1 },
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: L.FLORAL }), tints: [[0xffffff, 0xffe8d0]], weight: 0.8 },
  ],
  birds: ['eagle'], motes: 'dust',
};
