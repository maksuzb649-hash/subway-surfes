import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, Y, N, T } from './common.js';

// XORAZM (Xiva, Ichan qal'a): paxsa devorlar, dumaloq burjlar, Kalta Minor, Islom Xo'ja minorasi,
// o'ymakor yog'och ustunlar, feruza majolika. Jazirama tush.

const { C } = F;
const ADOBE = 0xd8bf94;
const K = {
  walkL: L.SLABS, walkC: 0xdcc7a2, walkT: 2.6, farL: L.ADOBE, farC: 0xd6bd92, farT: 8, curb: 0xc4ab84, curbTop: 0xe6d2ae,
  lamp: 'brass', water: 0x6a9a86, rail: 'stone', dome: C.turq, facadeFace: L.ADOBE, facadeFrame: L.MAJOLICA, facadeC: ADOBE,
  bankTrees: [N.terek, N.willow],
  tunnel: { style: 'gallery', mood: 'hall', wall: 0xdcc39a, ceil: 0xe6cfa6, layer: L.ADOBE, ceilLayer: L.BRICK, trim: C.turq, trimLayer: L.MAJOLICA, rib: 0xcdb084, panels: L.MAJOLICA, goods: ['ceramic', 'hats', 'carpet', 'melons'] },
  facade: null,
};
const adobe = (b, r, w) => F.house(b, r, w, r.range(4, 6), 8, { style: 'adobe', dome: r.chance(0.25), doorC: 0x7a4a24 });
function street(b, r, s, from = 0, to = 40) { Y.trees(b, r, [N.terek, N.tut], s, from + 5, to, 8.2, 14); Y.lamps(b.d, 'brass', s, from + 10, to, 5.7, 14); }

/** Ichan qal'a devori: tishli devor va har 13 m da burj */
function cityWall(b, len = 40) {
  F.wallCren(b, len, 9, { c: ADOBE, slits: true });
  for (let x = -len / 2 + 6.5; x < len / 2; x += 13.3) F.bastion(b, x, -0.6, 2.9, 10.5, { c: ADOBE });
}
/** Tosh hovli: majolika devor oldida baland o'ymakor ustunli ayvon */
function toshHovli(b, w = 14) {
  b.box(0, 0, -4.6, w, 8.4, 0.6, { c: 0xffffff, layer: L.MAJOLICA, tile: 1.8, skip: 'b', gloss: 0.45 });
  b.box(0, 0, -7, w + 1, 9.4, 4.6, { c: ADOBE, layer: L.ADOBE, tile: 3, skip: 'bf' });
  F.aivan(b, w, 4.4, 8.8, { floor: 0xc8b48c, beam: 0x5a381f, ceilLayer: L.CARVE });
  b.box(0, 8.8, -2.3, w + 1.4, 0.6, 5.4, { c: ADOBE, skip: 'b' });
}

export default {
  sky: {
    top: '#1862c8', mid: '#5aa6e8', hor: '#eaf1ef', fog: '#e8e2d0', sun: '#fffaf0', sunI: 3.6, sky: '#e4efff', gnd: '#dcc298', hemi: 1.8,
    cloud: '#ffffff', cloudA: 0.35, hill: '#cbb796', city: '#c3ab88', snow: '#ffffff', dir: [0.3, 1.5, 0.32], disc: [0.25, 0.78, -1], near: 78, far: 192, envI: 0.6, haze: 0.35,
  },
  skyline(k) {
    k.range({ base: 10, amp: 8, freq: 4, rough: 0.4, seed: 2 });
    for (let x = 0; x < k.W; x += 512) {
      for (let i = 0; i < 10; i++) { k.box(x + 260 + i * 22, 18, 30, 0); k.box(x + 262 + i * 22, 5, 36, 0); }
      k.box(x + 90, 70, 52, 0); k.minaret(x + 60, 160, 9); k.dome(x + 130, 18, 40);
      k.dome(x + 200, 34, 34, 0.25);
      for (let i = 0; i < 5; i++) k.poplar(x + 440 + i * 12, 40 + (i % 2) * 10);
    }
  },
  bed: 'desert', K, first: [0, 1],
  scenes: {
    old: [
      // Ichan qal'a devori va Kalta Minor
      function* (b, r) {
        Y.base(b, K, { walk: 3.8 });
        Y.side(b, -1, 11.5, 20, () => cityWall(b)); yield;
        F.minaret(b, 24, -22, { kind: 'kalta', h: 15, r0: 5 }); yield;
        Y.side(b, 1, 12.5, 6, () => F.portal(b, { w: 10, h: 12, d: 1.8, ow: 4.8, oh: 8, depth: 2.4, face: L.MAJOLICA, frame: L.KUFIC, turrets: true, tile: 1.8 }));
        Y.row(b, r, 1, 34, 40, 10.6, () => 6, adobe);
        street(b, r, 1, 10, 34);
        Y.people(b, r, -1, 2, 38, 3, { x0: 5.4, x1: 8.2 }); Y.people(b, r, 1, 2, 38, 3);
        T.camel(b.d, -8.2, -26, -0.2, true);
      },
      // Islom Xo'ja minorasi, Tosh hovli ayvoni, qovun rastalari
      function* (b, r) {
        Y.base(b, K);
        F.minaret(b, -20, -14, { kind: 'banded', h: 38, r0: 2.4, r1: 1.05 });
        Y.side(b, -1, 12.5, 30, () => F.portal(b, { w: 11, h: 12, d: 1.8, ow: 5, oh: 8, depth: 2.6, face: L.MAJOLICA, frame: L.GIRIH, body: { w: 18, h: 8, d: 10 }, bodyC: ADOBE }));
        yield;
        Y.side(b, 1, 11, 20, () => toshHovli(b, 16)); yield;
        for (const t of [6, 34]) Y.side(b.d, 1, 7.4, t, () => T.stall(b.d, r, 'melons', 3.6));
        Y.side(b.d, -1, 7.6, 12, () => T.stall(b.d, r, 'hats', 3.2));
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 4, { x0: 5.4, x1: 8 }); Y.group(b, r, 9, -20);
        Y.overhead(b.d, r, 'banner', -22, { layers: [L.MAJOLICA, L.CARPET, L.SUZANI] });
      },
      // Ota darvoza: ikki burj orasida ravoq, aravalar va tuyalar
      function* (b, r) {
        Y.base(b, K);
        Y.side(b, -1, 12, 20, () => {
          F.wallCren(b, 40, 8.6, { c: ADOBE });
          for (const x of [-4.6, 4.6]) F.bastion(b, x, 0.4, 3.4, 12, { c: ADOBE });
          b.arch(0, 0, 0.9, 6.6, 9, 3.6, 6.8, 1.4, { c: ADOBE, layer: L.ADOBE, tile: 2.6, innerLayer: L.BRICK, back: 0x3a2a1c, depth: 3, noBack: true });
          b.box(0, 9, 0.9, 7, 0.7, 1.6, { c: 0xffffff, layer: L.MAJOLICA, fit: [5, 1], skip: 'b', gloss: 0.4 });
        });
        yield;
        Y.row(b, r, 1, 0, 40, 10.6, (q) => q.range(7, 9), adobe);
        street(b, r, 1, 0, 40);
        T.arava(b.d, 8.3, -8, 0.15, 'melons'); T.camel(b.d, 8.6, -30, Math.PI + 0.2); T.donkey(b.d, -8, -33, 0.4);
        Y.people(b, r, -1, 2, 38, 3, { x0: 5.4, x1: 8.4 }); Y.people(b, r, 1, 2, 38, 3, { x0: 5.4, x1: 7 });
      },
    ],
    city: [
      // Dishan qal'a: paxsa uylar, o'ymakor eshiklar, ariq
      function* (b, r) {
        Y.base(b, K, { aryk: true, walk: 3.6 });
        for (const s of [-1, 1]) {
          Y.row(b, r, s, 0, 40, 10.4, (q) => q.range(7, 9.5), (bb, q, w) => { adobe(bb, q, w); if (q.chance(0.35)) { bb.push(0, 0.55, 0.05); F.column(bb, -1.2, 0, 0.6, 3); F.column(bb, 1.2, 0, 0.6, 3); bb.box(0, 3.4, 0.6, 3.2, 0.3, 1.4, { c: C.woodD, skip: '' }); bb.pop(); } });
          yield;
          Y.trees(b, r, [N.tut, N.willow], s, 6, 40, 9.8, 13);
        }
        Y.side(b.d, 1, 7, 20, () => T.tapchan(b.d, 0, 0.32, 0)); b.npc(6.5, -19.6, { y: 0.44, mode: 4, ry: -Math.PI / 2 });
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 2);
      },
    ],
    park: [
      // Qovun dalasi, teraklar, Pahlavon Mahmud uslubidagi feruza gumbaz
      function* (b, r) {
        Y.open(b, K, { far: false });
        for (const s of [-1, 1]) {
          Y.ground(b, s < 0 ? -90 : 7.2, s < 0 ? -7.2 : 90, -0.45, L.FIELD, 0xb89a6a, 4);
          for (let i = 0; i < 26; i++) b.d.ball(s * r.range(9, 26), -0.3, -r.range(1, 39), 0.34, 0.24, 0.24, { seg: 7, rows: 4, c: 0xc9a83a, top: 0xf0d878 });
          for (let t = 3; t < 40; t += 3.4) N.terek(b, s * 28, -t, r);
          yield;
        }
        Y.side(b, -1, 34, 20, () => { b.box(0, -0.45, -6, 12, 6, 12, { c: ADOBE, layer: L.ADOBE, tile: 3, skip: 'b' }); F.dome(b, 0, 5.55, -6, { r: 4.2, kind: 'melon', drum: 2, c: C.turq, ribs: 28 }); });
        T.arava(b.d, 10, -18, 1.2, 'melons'); b.npc(9, -14, { y: -0.45, mode: 0, ry: 1.2 }); b.npc(12, -24, { y: -0.45, mode: 3, ry: -0.5 });
      },
    ],
    bridge: [bridge(K, (b, r) => T.sluice(b.d, -24, -12, 4))],
    metro: metro(K, (b, from, to, r) => { Y.base(b, K); street(b, r, -1, from, to); street(b, r, 1, from, to); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'XORAZM', signY: 12.2,
      pylon: (bb) => F.bastion(bb, 0, 0, 2.6, 16, { c: ADOBE }),
      top: (bb) => {
        bb.box(0, 10.6, 0, 13.6, 5, 2.2, { c: ADOBE, layer: L.ADOBE, tile: 3, skip: '' });
        bb.box(0, 15.6, 0, 14.2, 0.7, 2.6, { c: 0xffffff, layer: L.MAJOLICA, fit: [9, 1], skip: '', gloss: 0.4 });
        for (let i = 0; i < 7; i++) { const x = -6 + i * 2; bb.box(x, 16.3, 0, 1, 0.7, 0.8, { c: ADOBE, skip: 'b' }); bb.ball(x, 17, 0, 0.5, 0.4, 0.38, { seg: 7, rows: 4, c: ADOBE }); }
      },
    });
  },
  people: [
    { o: man({ hat: 'telpak', hatC: 0x1e1a18, robeLayer: L.STRIPES, beard: 0x2a1c12 }), tints: [[0xffd0c8, 0x8a2020], [0xd8e0ff, 0x1a2a6a], [0xffffff, 0x2a5a2a]], weight: 1.8 },
    { o: man({ hat: 'telpak', hatC: 0xf0ece4, robeLayer: 0, long: true, beard: 0xe0dcd2 }), tints: [[0xb83a2a, 0x2a2a2a], [0x2a4a8a, 0x6a1a1a]], weight: 0.9 },
    { o: woman({ dressLayer: 0, scarfLayer: L.FLORAL }), tints: [[0xc8202a, 0xffffff], [0xd83a6a, 0xfff0c0], [0x2a6ab8, 0xffffff]], weight: 1.6 },
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: 0 }), tints: [[0xffffff, 0xf0d8c8], [0xffe8e0, 0xe8f0ff]], weight: 1 },
    { o: man({ top: 'vest', shirt: 0xf6f0e4, hat: 'doppi', pants: 0x3a3226 }), tints: [[0xf8f4ea, 0x5a3a1a], [0xeef2f6, 0x1a1a1a]], weight: 1 },
  ],
  birds: ['pigeon', 'swallow'], motes: 'dust',
};
