import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, slopes, Y, N, T } from './common.js';
import { mixHex } from '../builder.js';

// SURXONDARYO — Boysun tog' qishloqlari: qizg'ish qoyalar, zinapoya tosh uylar, yong'oqzorlar,
// Boysun bahori bezaklari, Termiz stupasi, Darband darasi. Tiniq tog' havosi.

const TAU = Math.PI * 2, Y0 = -0.45;
const K = {
  farL: L.GRASS, farC: 0x9a8a52, shoulder: 0xa08a74, lamp: 'wood', water: 0x5a9ab0, rail: 'stone', bankC: 0x8a8a4a, bankTrees: [N.yongoq, N.terek],
  tunnel: { style: 'rock', mood: 'cave', wall: 0xb8704a, ceil: 0xa8603c, layer: L.ROCK, ceilLayer: L.ROCK, floor: 0xc8a080, rib: 0x8a3e24 },
  walkL: L.SAND, walkC: 0xc8a888, curb: 0xa88a70,
};
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mount = (ax, z) => Y0 + sm(13, 26, ax) * ((ax - 13) * 0.9 + 3.2 * Math.sin(ax * 0.23 + z * TAU / 40) + 2.4 * Math.sin(ax * 0.11 - z * TAU / 20) + 1.2 * Math.sin(ax * 0.7 + z * TAU / 13.333));
const mountCol = (ax, y, sl) => sl > 0.9 ? mixHex(0xa8603e, 0x7a4430, Math.min(1, (sl - 0.9) * 2)) : mixHex(0x8a8a4a, 0xb8784a, Math.min(1, Math.max(0, y / 18)));
function valley(b) { Y.open(b, K, { far: false, path: true }); slopes(b, K, { h: mount, col: mountCol, layer: L.ROCK, tile: 7, nx: 12 }); }
const stone = (b, r, w) => { b.push(0, Y0, 0); F.house(b, r, w, r.range(3.4, 4.4), 7, { style: 'stone', c: r.pick([0xd8b898, 0xcfa888, 0xe0c4a4]) }); b.pop(); };

/** Zinapoya qishloq: tog' yonbag'riga tirab qurilgan tosh uylar */
function terraces(b, r, s) {
  for (let k = 0; k < 3; k++) {
    const ax = 15 + k * 6, y = mount(ax, -20) - Y0 - 0.6;
    for (let t = 4; t < 38; t += r.range(7, 10)) {
      b.push(s * ax, y + Y0, -t, s < 0 ? Math.PI / 2 : -Math.PI / 2);
      b.box(0, -y - 0.2, -2, 8, y + 0.4, 6, { c: 0xb89a7a, layer: L.STONE, tile: 1.8, skip: 'b' });
      F.house(b, r, r.range(5, 7), r.range(3.2, 4.2), 5.4, { style: 'stone', c: r.pick([0xd8b898, 0xcfa888, 0xe0c4a4]) });
      b.pop();
    }
  }
}

export default {
  sky: {
    top: '#0f58c4', mid: '#4fa0e8', hor: '#d8ecf6', fog: '#cfe0ea', sun: '#fff6e0', sunI: 3.5, sky: '#d0e6ff', gnd: '#a87a5a', hemi: 1.7,
    cloud: '#ffffff', cloudA: 0.6, hill: '#9a7276', city: '#86624e', snow: '#fff8f0', dir: [0.6, 1.1, 0.4], disc: [0.45, 0.55, -1], near: 70, far: 186, envI: 0.6, haze: 0.35,
  },
  skyline(k) {
    k.range({ base: 92, amp: 86, freq: 2.6, snow: 150, seed: 31, sharp: 1.8, rough: 1.4 });
    k.rolling({ base: 26, amp: 30, freq: 5, layer: 'city', seed: 9 });
    for (let x = 0; x < k.W; x += 128) { k.box(x + 40, 14, 40 + (x % 3) * 6, 0.05); k.tree(x + 90, 10, 50); }
  },
  bed: 'wood', K, first: [0, 1],
  scenes: {
    old: [
      // Boysun qishlog'i: zinapoya uylar, yong'oqlar, bahor bayrami bezaklari
      function* (b, r) {
        valley(b); yield;
        for (const s of [-1, 1]) { terraces(b, r, s); yield; Y.row(b, r, s, 0, 40, 9.6, (q) => q.range(7, 9), stone); for (let t = 8; t < 40; t += 14) { b.push(0, Y0, 0); N.yongoq(b, s * 12.5, -t, r); b.pop(); } }
        Y.overhead(b.d, r, 'banner', -14, { half: 8.4, layers: [L.SUZANI, L.ADRAS, L.CARPET] }); Y.overhead(b.d, r, 'bunting', -30, { half: 8.4, cols: [0xd8232a, 0xff8a1f, 0xffd23f, 0x23a455, 0xb14dff] });
        b.d.push(0, Y0, 0); T.donkey(b.d, 8.2, -10, 0.3); T.horse(b.d, -8.4, -26, 2.8); for (let i = 0; i < 3; i++) T.beehive(b.d, 8.4, -30 - i * 1.3); b.d.pop();
        Y.people(b, r, -1, 2, 38, 3, { x0: 7.4, x1: 8.4, y: Y0, greet: 0.6 }); Y.people(b, r, 1, 2, 38, 3, { x0: 7.4, x1: 8.4, y: Y0, greet: 0.6 });
      },
    ],
    city: [
      // Termiz: Fayoztepa stupasi, paxsa qal'a qoldiqlari
      function* (b, r) {
        valley(b); yield;
        Y.side(b, -1, 17, 20, () => { b.push(0, Y0, 0); F.stupa(b, 9); b.pop(); });
        Y.side(b, 1, 16, 20, () => { b.push(0, Y0, 0); F.wallCren(b, 30, 6, { c: 0xc8a07a, bat: 1.6 }); F.bastion(b, -14, -1, 2.6, 7.5, { c: 0xc8a07a }); F.bastion(b, 14, -1, 2.6, 6.5, { c: 0xc8a07a }); b.pop(); });
        for (const s of [-1, 1]) for (let t = 4; t < 40; t += 9) { b.push(0, Y0, 0); N.terek(b, s * 9.6, -t, r); b.pop(); }
        b.npc(-12, -14, { y: Y0, mode: 3, ry: 1 }); b.npc(-12.8, -15, { y: Y0, mode: 0, ry: 2.4 }); Y.people(b, r, 1, 2, 38, 2, { x0: 7.4, x1: 8.6, y: Y0 });
      },
    ],
    park: [
      // Darband darasi: tik qoyalar, tog' soyi, burgutlar
      function* (b, r) {
        Y.open(b, K, { far: false });
        for (const s of [-1, 1]) { N.terrain(b, s * 7.2, s * 60, 10, (x, z) => Y0 + Math.max(0, Math.abs(x) - 10) * 2.2 + 2.5 * Math.sin(Math.abs(x) * 0.4 + z * TAU / 40) * Math.min(1, Math.max(0, Math.abs(x) - 10) / 4), (x, y) => mixHex(0x9a5a3a, 0xc88a5a, Math.min(1, y / 40)), { layer: L.ROCK, tile: 6 }); yield; }
        N.water(b, 7.4, 9.8, Y0 - 0.2, { c: 0x5a9ab0 }); N.rocks(b.d, 8.6, -12, 0.7, r, 0xa8603e); N.rocks(b.d, 8.2, -31, 0.6, r, 0xa8603e);
        for (let t = 6; t < 40; t += 16) { b.push(0, Y0, 0); N.yongoq(b, -9.2, -t, r); b.pop(); }
      },
    ],
    bridge: [bridge(K, (b, r) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) N.yongoq(b, s * r.range(46, 60), -r.range(4, 36), r); })],
    metro: metro(K, (b, from, to, r) => { valley(b); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'SURXONDARYO',
      pylon: (bb) => { bb.box(0, 0, 0, 2.4, 15.4, 2.4, { c: 0xc8a888, layer: L.STONE, tile: 1.6, skip: 'b' }); },
      top: (bb) => {
        bb.box(0, 13.6, 0, 17, 1.0, 1.2, { c: 0x6a4024, layer: L.WOOD, tile: 1, skip: '' }); bb.box(0, 14.6, 0, 17.6, 0.3, 1.8, { c: 0x4a2a14, skip: '' });
        for (let i = 0; i < 5; i++) T.hanging(bb, -6 + i * 3, 10.6, 0.4, 2.4, 2.9, [L.SUZANI, L.ADRAS, L.CARPET][i % 3]);
      },
      signY: 15.9,
    });
  },
  people: [
    { o: man({ robeLayer: L.STRIPES, hat: 'telpak', hatC: 0xc8a878, beard: 0x2a1c12 }), tints: [[0xffffff, 0x8a2a1a], [0xffe8c8, 0x2a4a2a]], weight: 1.4 },
    { o: woman({ dressLayer: L.SUZANI, scarfLayer: 0 }), tints: [[0xffffff, 0xd8232a], [0xffd8c0, 0xff8a1f], [0xffe0e0, 0x8e1b2c]], weight: 1.6 },
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: 0 }), tints: [[0xffffff, 0xd81b60], [0xffffff, 0xf6c100]], weight: 1.2 },
    { o: man({ top: 'vest', shirt: 0xf2ece2, hat: 'doppi', pants: 0x3a3226 }), tints: [[0xf4eee4, 0x6a2a1a]], weight: 1 },
  ],
  birds: ['eagle'], motes: null,
};
