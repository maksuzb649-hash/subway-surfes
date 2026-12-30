import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, Y, N, T } from './common.js';
import { bench } from '../props.js';

// BUXORO: Poi Kalon, Minorai Kalon, toqlar, Chor Minor, Labi hovuz, Ark. Oltin rang kechqurun.

const { C } = F;
const K = {
  walkL: L.BRICKPAVE, walkC: 0xd9b98e, walkT: 2.4, farL: L.ADOBE, farC: 0xd2b386, farT: 8, curb: 0xbca07a, curbTop: 0xe2c9a2,
  lamp: 'brass', water: 0x5f9a8e, rail: 'stone', dome: C.turq, facadeFace: L.BRICK, facadeFrame: L.BRICKPAT, facadeC: C.brick,
  bankTrees: [N.tut, N.terek],
  tunnel: { style: 'gallery', mood: 'hall', wall: 0xe2c497, ceil: 0xd8b68a, layer: L.BRICK, ceilLayer: L.BRICKPAT, trim: 0xb98f5f, trimLayer: L.KUFIC, rib: 0xc9a070, panels: L.SUZANI, goods: ['carpet', 'textile', 'ceramic', 'knives'] },
};
const adobe = (b, r, w) => F.house(b, r, w, r.range(4.2, 6.5), 8, { style: r.chance(0.7) ? 'adobe' : 'brick', dome: r.chance(0.35) });
function street(b, r, s, from = 0, to = 40) { Y.trees(b, r, [N.tut, N.tut, N.terek], s, from + 4, to, 8.2, 12); Y.lamps(b.d, 'brass', s, from + 9, to, 5.7, 12); }

/** Chor Minor: to'rt burchagida feruza gumbazli minoracha */
function chorMinor(b) {
  b.box(0, 0, -4, 8.4, 7.2, 8, { c: C.brick, layer: L.BRICK, tile: 2.4, skip: 'b', ao: 0.25 });
  b.arch(0, 0, 0.15, 4.4, 6, 2.6, 4.4, 0.6, { c: C.brick, layer: L.BRICKPAT, tile: 1.6, back: 0x4a3420, depth: 1, noBack: true });
  b.box(0, 7.2, -4, 8.8, 0.5, 8.4, { c: 0xffffff, layer: L.KUFIC, tile: 1.4, skip: 'b' });
  for (const x of [-4.2, 4.2]) for (const z of [0, -8]) F.minaret(b, x, z, { kind: 'chor', h: 9.4, r0: 1.05 });
  F.dome(b, 0, 7.7, -4, { r: 2.6, kind: 'hemi', c: C.brickD, layer: L.BRICK, finial: false });
}

export default {
  sky: {
    top: '#2f6cbc', mid: '#8fbcdc', hor: '#f7e3bd', fog: '#eed5a6', sun: '#ffd596', sunI: 3.2, sky: '#ffe7c6', gnd: '#c99d6c', hemi: 1.6,
    night: 0.05, lamp: 0.5, cloud: '#fff2de', cloudA: 0.55, hill: '#bba083', city: '#c6a47a', snow: '#fff4e2', dir: [0.8, 0.72, 0.42], disc: [0.55, 0.26, -1], near: 66, far: 182, envI: 0.55, haze: 0.75,
  },
  skyline(k) {
    k.range({ base: 18, amp: 12, freq: 3, rough: 0.5, seed: 5 });
    for (let x = 0; x < k.W; x += 512) {
      k.minaret(x + 140, 150, 10); k.dome(x + 200, 20, 42); k.dome(x + 250, 20, 42); k.portal(x + 225, 52, 56);
      for (let i = 0; i < 5; i++) k.dome(x + 300 + i * 24, 12, 20, 0.6);
      k.box(x + 420, 70, 36, 0); k.box(x + 416, 8, 44, 0); k.box(x + 486, 8, 44, 0);
      for (let i = 0; i < 6; i++) k.tree(x + 20 + i * 16, 9, 30);
    }
  },
  bed: 'desert', K, first: [0, 1],
  scenes: {
    old: [
      // Poi Kalon: Minorai Kalon, Mir Arab madrasasining egizak feruza gumbazlari
      function* (b, r) {
        Y.base(b, K); yield;
        F.minaret(b, 19, -21, { kind: 'kalyan', h: 42, r0: 2.5, r1: 1.5 });
        T.storkNest(b.d, 19, 42 * 0.8 + 6.6, -21, 1.2);
        Y.side(b, 1, 12, 8, () => F.arcade(b, 14, 8, { floors: 1, face: L.BRICK, back: L.CARPET }));
        Y.side(b, 1, 12, 33, () => F.arcade(b, 12, 8, { floors: 1, face: L.BRICK, back: L.CARPET }));
        yield;
        Y.side(b, -1, 15, 20, () => { F.portal(b, { w: 14, h: 17, d: 2.2, ow: 6.6, oh: 11, depth: 3, face: L.KUFIC, frame: L.BRICKPAT, body: { w: 34, h: 10, d: 14 }, bodyC: C.brick, turretDome: C.turq }); });
        Y.side(b, -1, 15, 20, () => { F.dome(b, -9, 10.5, -9, { r: 3.4, kind: 'melon', drum: 2.6, c: C.turq, ribs: 26 }); F.dome(b, 9, 10.5, -9, { r: 3.4, kind: 'melon', drum: 2.6, c: C.turq, ribs: 26 }); });
        yield;
        street(b, r, -1, 0, 8); street(b, r, -1, 32, 40);
        Y.people(b, r, -1, 2, 38, 4); Y.people(b, r, 1, 2, 38, 3, { x0: 5.5, x1: 7.2 }); Y.group(b, r, 9.5, -20);
        Y.overhead(b.d, r, 'lanterns', -6, { half: 9.4, cols: [0xffc23a, 0xff8a3c, 0x2fb5a8] });
      },
      // Toqi Zargaron: savdo gumbazlari, gilam va pichoq rastalari
      function* (b, r) {
        Y.base(b, K);
        for (const s of [-1, 1]) {
          Y.side(b, s, 10.2, 9, () => F.toki(b, 12)); yield;
          Y.side(b, s, 10.2, 30, () => F.toki(b, 12, { h: 5.6 })); yield;
          for (let t = 4; t < 38; t += 7.5) Y.side(b.d, s, 7.5, t, () => T.stall(b.d, r, r.pick(['carpet', 'knives', 'ceramic', 'textile']), 3.6));
        }
        Y.overhead(b.d, r, 'banner', -20, { layers: [L.SUZANI, L.ZARDOZI, L.CARPET] });
        Y.people(b, r, -1, 2, 38, 5, { x0: 5.3, x1: 6.3, walk: 0.6 }); Y.people(b, r, 1, 2, 38, 5, { x0: 5.3, x1: 6.3, walk: 0.6 });
      },
      // Chor Minor va laylaklar
      function* (b, r) {
        Y.base(b, K);
        Y.side(b, -1, 13, 20, () => chorMinor(b));
        T.storkNest(b.d, -13 + 0, 9.4 + 2.8, -15.8, 0.4);
        Y.row(b, r, -1, 0, 13, 10.5, (q) => q.range(7, 9), adobe); Y.row(b, r, -1, 27, 40, 10.5, (q) => q.range(7, 9), adobe);
        yield;
        Y.row(b, r, 1, 0, 40, 10.5, (q) => q.range(7.5, 10), adobe);
        street(b, r, 1, 0, 40); Y.trees(b, r, [N.tut], -1, 6, 40, 8.4, 14);
        for (const t of [8, 31]) { Y.side(b.d, 1, 7.4, t, () => T.tapchan(b.d, 0, 0.32, 0)); b.npc(6.9, -t + 0.3, { y: 0.44, mode: 4, ry: -Math.PI / 2 }); }
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 2);
      },
      // Labi hovuz: hovuz, qari tutlar, so'rilar, Nodir Devonbegi madrasasi
      function* (b, r) {
        Y.base(b, K, { walk: 3.4 });
        b.box(-21, -0.2, -20, 18, 0.5, 30, { c: 0xc9b08a, layer: L.SLABS, tile: 1.6, skip: 'b' });
        for (let i = 0; i < 3; i++) b.box(-21, 0.05 - i * 0.25, -20, 16 - i * 1.4, 0.25, 28 - i * 1.4, { c: 0xbfa680, layer: L.SLABS, tile: 1.4, skip: 'b' });
        N.water(b, -27.5, -14.5, -0.55, { c: 0x5f9a8e });
        yield;
        for (const [x, t] of [[-11, 6], [-11.5, 22], [-11, 35], [-30.5, 10], [-30.5, 30]]) N.tut(b, x, -t, r, { h: 7.5 });
        Y.side(b, -1, 33, 20, () => F.portal(b, { w: 16, h: 16, d: 2, ow: 7.4, oh: 10.4, depth: 3, face: L.MAJOLICA, frame: L.KUFIC, body: { w: 30, h: 10, d: 10 } }));
        yield;
        for (const t of [10, 28]) { Y.side(b.d, -1, 10.6, t, () => T.tapchan(b.d, 0, 0.32, 0)); b.npc(-10.1, -t, { y: 0.44, mode: 4, ry: Math.PI / 2 }); b.npc(-11.2, -t - 0.7, { y: 0.44, mode: 4, ry: 0 }); }
        Y.row(b, r, 1, 0, 40, 10.8, (q) => q.range(8, 11), adobe);
        Y.side(b.d, 1, 7.2, 20, () => { T.samovar(b.d, 0.6, 0.32, 0); bench(b.d, -0.6, 0.32, 0.4, 0); });
        street(b, r, 1, 0, 40);
        Y.people(b, r, -1, 2, 38, 3, { x0: 5.4, x1: 8 }); Y.people(b, r, 1, 2, 38, 3);
      },
    ],
    city: [
      // Ark qal'asi: qiya devorlar va burjlar
      function* (b, r) {
        Y.base(b, K);
        Y.side(b, 1, 14, 20, () => {
          F.wallCren(b, 40, 13, { c: 0xd0ae7e, bat: 2.4, slits: true });
          F.bastion(b, -13, -2, 3.4, 15, { c: 0xd0ae7e }); F.bastion(b, 13, -2, 3.4, 15, { c: 0xd0ae7e });
          b.arch(0, 0, 0.6, 6, 9, 3.2, 6.4, 1.2, { c: 0xd0ae7e, layer: L.BRICK, tile: 2.4, back: 0x4a3420, depth: 2, noBack: true });
        });
        yield;
        Y.row(b, r, -1, 0, 40, 10.5, (q) => q.range(7.5, 10), adobe);
        street(b, r, -1, 0, 40);
        T.camel(b.d, 9.2, -6, 0.3); T.arava(b.d, 8.4, -31, 0.1, 'melons');
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 3, { x0: 5.4, x1: 7.6 });
      },
      // Mahalla: paxsa uylar, gumbazchalar, misgarlar
      function* (b, r) {
        Y.base(b, K);
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 10.4, (q) => q.range(7, 9.5), adobe); yield; street(b, r, s, 0, 40); }
        for (const t of [12, 27]) Y.side(b.d, 1, 7.6, t, () => T.stall(b.d, r, r.pick(['knives', 'ceramic']), 3.2));
        Y.overhead(b.d, r, 'wires', -18);
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 3);
      },
    ],
    park: [
      // Somoniylar bog'i
      function* (b, r) {
        Y.base(b, K, { walk: 3.4 });
        for (const s of [-1, 1]) { b.box(s * 20, 0.3, -20, 20, 0.05, 40, { c: 0x7f9a4a, topLayer: L.GRASS, tile: 3, skip: 'b', seg: 8 }); for (let t = 4; t < 40; t += 9) N.terek(b, s * 9.4, -t, r); yield; }
        Y.side(b, -1, 18, 20, () => F.samanid(b, 9.5));
        for (const t of [8, 32]) N.chinor(b, 16, -t, r);
        Y.lamps(b.d, 'brass', -1, 6, 40, 5.6, 12); Y.lamps(b.d, 'brass', 1, 12, 40, 5.6, 12);
        for (const t of [12, 28]) { Y.side(b.d, 1, 7.4, t, () => bench(b.d, 0, 0.32, 0, 0)); b.npc(7.5, -t + 0.4, { y: 0.32, mode: 4, ry: Math.PI / 2 }); }
        Y.people(b, r, -1, 2, 38, 3, { walk: 0.7 }); Y.people(b, r, 1, 2, 38, 2, { walk: 0.7 });
      },
    ],
    bridge: [bridge(K)],
    metro: metro(K, (b, from, to, r) => { Y.base(b, K); street(b, r, -1, from, to); street(b, r, 1, from, to); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'BUXORO',
      pylon: (bb) => F.minaret(bb, 0, 0, { kind: 'kalyan', h: 21, r0: 1.5, r1: 1.0 }),
      top: (bb) => {
        bb.box(0, 10.9, 0, 15.4, 4.6, 1.4, { c: C.brick, layer: L.BRICKPAT, tile: 1.6, skip: '' });
        bb.box(0, 10.9, 0, 15.6, 0.6, 1.6, { c: 0xffffff, layer: L.KUFIC, fit: [10, 1], skip: '' });
        bb.box(0, 15.5, 0, 16, 0.6, 1.8, { c: C.turq, skip: '', gloss: 0.6 });
        for (const x of [-4.5, 0, 4.5]) F.dome(bb, x, 16.1, 0, { r: 1.1, kind: 'hemi', c: C.turq, seg: 10 });
      },
    });
  },
  people: [
    { o: man({ robeLayer: L.STRIPES, mustache: true }), tints: [[0xffffff, 0x8a2a2a], [0xffe8c8, 0x2a4a8a], [0xd8e8ff, 0x6a4a1a]], weight: 2 },
    { o: man({ robeLayer: L.ZARDOZI, hat: 'doppi', hatC: 0x2a1a4a, beard: 0x2a1a10 }), tints: [[0xffffff, 0xe0b13a]], weight: 0.6 },
    { o: man({ long: true, hat: 'salla', beard: 0xdedad0, robeLayer: L.STRIPES }), tints: [[0xc8b8a0, 0x4a3a2a], [0xb0c0d8, 0x2a2a3a]], weight: 0.9 },
    { o: woman({ dressLayer: L.SUZANI, scarfLayer: L.FLORAL }), tints: [[0xffffff, 0xffffff], [0xfff0e0, 0xffe0d0]], weight: 1.6 },
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: 0 }), tints: [[0xffffff, 0xf2e6d0], [0xffe8e8, 0xd8e8f8]], weight: 1.4 },
    { o: man({ top: 'vest', shirt: 0xf4f0e8, pants: 0x2d3340, skin: 0xc98d62 }), tints: [[0xf6f2ea, 0x3a2a1a], [0xe8eef6, 0x1a2a3a]], weight: 1.2 },
  ],
  birds: ['stork', 'pigeon'], motes: 'dust',
};
