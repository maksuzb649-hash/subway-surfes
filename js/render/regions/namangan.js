import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, Y, N, T } from './common.js';
import { fountain, bench, tulips } from '../props.js';
import { makeRng } from '../../logic/rng.js';

const R0 = makeRng(9);

// NAMANGAN — gullar shahri: gulli ravoqlar, gulzorlar, gullagan daraxtlar, Mulla Qirg'iz madrasasi,
// Chust do'ppisi va pichoqlari. Bahor kuni, pushti tus.

const { C } = F;
const FL = [0xff4f7b, 0xffd23f, 0xffffff, 0xd81b60, 0xff8a1f, 0xb14dff];
const K = {
  walkL: L.SLABS, walkC: 0xeee4dc, walkT: 2.6, farL: L.GRASS, farC: 0x8fbf5a, farT: 6, curb: 0xd0c6bc, curbTop: 0xf2ece6,
  lamp: 'flower', water: 0x60a8c0, rail: 'metal', bankTrees: [N.blossom, N.willow],
  tunnel: { style: 'flowers', mood: null },
};
const home = (b, r, w) => { F.house(b, r, w, r.range(4.6, 7), 8, { style: 'village', roof: r.chance(0.5) ? 'tin' : 'flat' }); for (let x = -w / 2 + 1.4; x < w / 2 - 1; x += 2.7) T.potFlowers(b, x, 1.6, 0.35, r); };
const pink = (b, x, z, r) => N.blossom(b, x, z, r, r.pick([0xf4a6c0, 0xffffff, 0xf8c8d8, 0xe878a8]));
function street(b, r, s, from = 0, to = 40) { Y.trees(b, r, [pink, pink, N.chinor], s, from + 4, to, 8.3, 9); Y.lamps(b.d, 'flower', s, from + 8, to, 5.6, 9); }
function beds(b, r, s, from = 2, to = 38) { for (let t = from; t < to; t += 6) N.flowerBed(b.d, s * 6.9, -t - 2, 1.4, 3.6, { y: 0.32 }); }

export default {
  sky: {
    top: '#5a78d0', mid: '#c8a8e0', hor: '#ffe2ea', fog: '#f6dce4', sun: '#fff0e8', sunI: 3.0, sky: '#ffe2f0', gnd: '#c0b090', hemi: 1.85,
    night: 0.05, lamp: 0.45, cloud: '#fff0f6', cloudA: 0.9, hill: '#b09ac8', city: '#c4a0b8', snow: '#fff4fa', dir: [-0.5, 1.0, 0.5], disc: [-0.35, 0.4, -1], near: 64, far: 178, envI: 0.6, haze: 0.7,
  },
  skyline(k) {
    k.range({ base: 54, amp: 44, freq: 2.5, snow: 92, seed: 13 });
    for (let x = 0; x < k.W; x += 256) { for (let i = 0; i < 5; i++) k.tree(x + 20 + i * 18, 10, 24 + (i % 2) * 6); k.box(x + 130, 46, 16, 0.05); k.dome(x + 200, 14, 26); }
  },
  bed: 'concrete', K, first: [0, 1],
  scenes: {
    old: [
      // Gullar ko'chasi: gulli ravoqlar, gul to'shaklari, gullagan daraxtlar
      function* (b, r) {
        Y.base(b, K);
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 10.6, (q) => q.range(8, 11), home); yield; street(b, r, s, 0, 40); beds(b, r, s); }
        Y.overhead(b.d, r, 'garland', -6, { half: 9.2 }); Y.overhead(b.d, r, 'garland', -20, { half: 9.2 }); Y.overhead(b.d, r, 'garland', -34, { half: 9.2 });
        Y.people(b, r, -1, 2, 38, 4); Y.people(b, r, 1, 2, 38, 3);
      },
      // Mulla Qirg'iz madrasasi va gul bozori
      function* (b, r) {
        Y.base(b, K);
        Y.side(b, -1, 14, 20, () => { F.arcade(b, 36, 9, { floors: 2, face: L.BRICK, back: L.PANJARA }); b.push(0, 0, 0.6); F.portal(b, { w: 12, h: 14, d: 2, ow: 5.6, oh: 9.4, depth: 2.6, face: L.MAJOLICA, frame: L.KUFIC }); b.pop(); });
        F.dome(b, -25, 9, -12, { r: 3.2, kind: 'melon', drum: 2, c: C.turq, ribs: 24 }); F.dome(b, -25, 9, -28, { r: 3.2, kind: 'melon', drum: 2, c: C.turq, ribs: 24 });
        yield;
        for (let t = 4; t < 38; t += 6.5) Y.side(b.d, 1, 7.3, t, () => T.stall(b.d, r, 'flowers', 3.8));
        Y.row(b, r, 1, 0, 40, 12, (q) => q.range(8, 11), home);
        b.push(-10.5, 0.3, -20); fountain(b, 0, 0, 1.3); b.pop();
        street(b, r, -1, 0, 8); street(b, r, -1, 32, 40);
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 5, { x0: 5.3, x1: 6.4 });
      },
      // Chust do'ppi va pichoq bozori, gulli darvozalar
      function* (b, r) {
        Y.base(b, K);
        for (const s of [-1, 1]) {
          for (let t = 5; t < 38; t += 7) Y.side(b.d, s, 7.4, t, () => T.stall(b.d, r, r.pick(['hats', 'knives', 'hats', 'textile']), 3.8));
          Y.side(b, s, 11, 20, () => { b.box(0, 0, -0.3, 40, 3.2, 0.6, { c: 0xf6f0ea, layer: L.PLASTER, tile: 3, skip: 'b' }); for (const x of [-10, 10]) { b.push(x, 0, 0.35); F.darvoza(b, 3.2, 3, { c: 0x2a6ab0 }); b.pop(); for (let k = 0; k < 7; k++) N.bush(b, x - 2 + k * 0.66, 3.5 + Math.sin(k / 6 * Math.PI) * 0.6, 0.4, 0.38, r, 0x2f6a2a, r.pick(FL)); } });
          yield;
          Y.side(b, s, 15.5, 20, () => F.house(b, r, 20, 6, 8, { style: 'village' }));
        }
        Y.overhead(b.d, r, 'bunting', -12, { cols: [0xff4f7b, 0xffffff, 0xffd23f, 0x23a455] }); Y.overhead(b.d, r, 'garland', -28, { half: 9.2 });
        Y.people(b, r, -1, 2, 38, 4, { x0: 5.3, x1: 6.4 }); Y.people(b, r, 1, 2, 38, 4, { x0: 5.3, x1: 6.4 });
      },
    ],
    city: [
      // Gul sayli xiyoboni: katta gulzorlar, favvoralar
      function* (b, r) {
        Y.base(b, K, { walk: 4.2 });
        for (const s of [-1, 1]) {
          b.box(s * 16, 0.3, -20, 13, 0.08, 40, { c: 0x7faf4a, topLayer: L.GRASS, tile: 3, skip: 'b', seg: 8 });
          for (let t = 4; t < 40; t += 12) { N.flowerBed(b.d, s * 15, -t, 7, 5, { y: 0.32 }); b.d.push(s * 15, 0.62, -t); N.roses(b.d, 0, 0, 5, 3, r); b.d.pop(); }
          yield;
          Y.row(b, r, s, 0, 40, 23, (q) => q.range(14, 18), (bb, q, w) => F.panjaraBlock(bb, w, q.range(10, 14), 10, { c: 0xf6ece6 }));
          street(b, r, s, 0, 40);
        }
        b.push(15, 0.3, -20); fountain(b, 0, 0, 1.6); b.pop();
        for (const t of [10, 30]) { Y.side(b.d, -1, 9.2, t, () => bench(b.d, 0, 0.32, 0, 0)); b.npc(-9.3, -t - 0.3, { y: 0.32, mode: 4, ry: -Math.PI / 2 }); }
        Y.people(b, r, -1, 2, 38, 4); Y.people(b, r, 1, 2, 38, 4);
      },
    ],
    park: [
      // Bobur bog'i: lolazor, atirgullar, gullagan bog'
      function* (b, r) {
        Y.base(b, K, { walk: 3.2 });
        for (const s of [-1, 1]) {
          for (let t = 4; t < 38; t += 9) tulips(b.d, s * r.range(12, 22), -t, 6, 4, r, [0xe23b3b, 0xf6c02c, 0xe85d9a, 0xffffff], 0.3);
          yield;
          for (let t = 2; t < 40; t += 6) pink(b, s * r.range(9, 26), -t, r);
          N.roses(b.d, s * 9.6, -20, 1.8, 16, r);
        }
        for (const t of [12, 28]) { Y.side(b.d, 1, 7.6, t, () => bench(b.d, 0, 0.32, 0, 0)); b.npc(7.7, -t + 0.4, { y: 0.32, mode: 4, ry: Math.PI / 2 }); }
        Y.people(b, r, -1, 2, 38, 3, { walk: 0.7 }); Y.people(b, r, 1, 2, 38, 2, { walk: 0.7 });
      },
    ],
    bridge: [bridge(K, (b, r) => { for (const s of [-1, 1]) for (let t = 3; t < 40; t += 4) N.bush(b.d, s * 9.25, 1.46, -t, 0.3, r, 0x2f6a2a, r.pick(FL)); })],
    metro: metro(K, (b, from, to, r) => { Y.base(b, K); street(b, r, -1, from, to); street(b, r, 1, from, to); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'NAMANGAN',
      pylon: (bb) => { bb.cyl(0, 0, 0, 0.7, 0.6, 15, 8, { c: 0xf2f2ee, cap: false }); for (let y = 1; y < 15; y += 1.1) N.bush(bb, Math.sin(y * 2) * 0.45, y, Math.cos(y * 2) * 0.45, 0.48, R0, 0x2f6a2a, FL[Math.floor(y) % FL.length]); },
      top: (bb) => {
        const pts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; pts.push([-Math.cos(a) * 7.4, 14.6 + Math.sin(a) * 3, 0]); }
        bb.tube(pts, 0.3, 6, { c: 0xf2f2ee });
        for (const p of pts) N.bush(bb, p[0], p[1], 0.3, 0.6, R0, 0x2f6a2a, FL[Math.abs(Math.round(p[0])) % FL.length]);
        bb.box(0, 11.0, 0, 15, 2.8, 0.5, { c: 0xffffff, skip: '' });
      },
      signY: 12.0,
    });
  },
  people: [
    { o: woman({ dressLayer: L.FLORAL, scarfLayer: L.FLORAL }), tints: [[0xffd8e4, 0xffffff], [0xd8f0ff, 0xffe8f0], [0xfff4c8, 0xffffff], [0xffffff, 0xffd8e4]], weight: 2.4 },
    { o: woman({ dressLayer: L.ADRAS, hat: 'braids', hairC: 0x1a120c }), tints: [[0xffffff, 0xffffff]], weight: 1 },
    { o: man({ top: 'vest', shirt: 0xf8f6f0, hat: 'doppi', hatC: 0x111111, hatPat: 0xffffff, pants: 0x2d3340 }), tints: [[0xf8f6f0, 0x1a1a1a], [0xeef4fa, 0x2a3a2a]], weight: 1.6 },
    { o: man({ robeLayer: L.STRIPES, hat: 'doppi', mustache: true }), tints: [[0xffffff, 0x2a4a8a], [0xd8e8d8, 0x8a2a2a]], weight: 1.2 },
  ],
  birds: ['pigeon', 'swallow'], motes: 'petals',
};
