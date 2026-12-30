import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, Y, N, T } from './common.js';

// FARG'ONA: Marg'ilon atlasi quritilayotgan hovlilar, Rishton kulolchiligi, ariqlar, teraklar,
// gullagan o'rikzorlar, uzum so'rilari va qorli tog'lar. Yumshoq tong.

const K = {
  walkL: L.PAVE, walkC: 0xe2ddd0, walkT: 3, farL: L.GRASS, farC: 0x8fb45c, farT: 6, curb: 0xbbb5a6, curbTop: 0xe4ded2,
  lamp: 'wood', water: 0x5aa2b2, rail: 'metal', shoulder: 0x9a9484, bankTrees: [N.terek, N.willow],
  tunnel: { style: 'pergola', mood: null },
};
const home = (b, r, w) => { F.house(b, r, w, r.range(4.4, 6.2), 9, { style: 'mahalla' }); if (r.chance(0.45)) { b.push(0, 0.55, 0.05); F.aivan(b, w * 0.7, 2.4, 3.8, { colC: 0x8a5a33, ceilLayer: L.CARVE }); b.pop(); } };
function street(b, r, s, from = 0, to = 40) { Y.trees(b, r, [N.terek, N.terek, N.tut], s, from + 3, to, 9.9, 7); Y.lamps(b.d, 'wood', s, from + 10, to, 5.6, 15); }

export default {
  sky: {
    top: '#3f86c8', mid: '#9cc9df', hor: '#f4efd6', fog: '#e6e6cc', sun: '#ffe6b0', sunI: 2.9, sky: '#e6f0e0', gnd: '#93b56a', hemi: 1.85,
    night: 0.05, lamp: 0.4, cloud: '#fffaf0', cloudA: 0.75, hill: '#7f9ab8', city: '#6f9470', snow: '#ffffff', dir: [-0.85, 0.6, 0.45], disc: [-0.55, 0.2, -1], near: 58, far: 172, envI: 0.6, haze: 0.85,
  },
  skyline(k) {
    k.range({ base: 92, amp: 78, freq: 2, snow: 124, seed: 7, sharp: 1.4 });
    for (let x = 0; x < k.W; x += 256) { for (let i = 0; i < 6; i++) k.poplar(x + 30 + i * 11, 34 + (i % 3) * 8); k.box(x + 120, 40, 14, 0.05); k.tree(x + 190, 14, 26); }
  },
  bed: 'wood', K, first: [0, 1],
  scenes: {
    old: [
      // Atlas ustaxonasi: arqonlarda quritilayotgan xon-atlaslar, ayvonlar
      function* (b, r) {
        Y.base(b, K, { aryk: true, walk: 3.6 });
        Y.side(b, -1, 19, 20, () => { b.box(0, 0, -3, 36, 5.2, 6, { c: 0xf2eadc, layer: L.PLASTER, tile: 3, skip: 'b', ao: 0.2 }); b.push(0, 0, 0.1); F.aivan(b, 30, 3.2, 4.6, { ceilLayer: L.CARVE }); b.pop(); });
        yield;
        for (const [x, t0, t1] of [[-11.6, 3, 19], [-11.6, 21, 37], [-14.6, 5, 35]]) { b.d.push(x, 0.3, -t0, Math.PI / 2); T.silkLine(b.d, 0, t1 - t0, 0, 4.2, r); b.d.pop(); }
        yield;
        Y.row(b, r, 1, 0, 40, 10.6, (q) => q.range(8, 11), home);
        street(b, r, 1, 0, 40); Y.trees(b, r, [N.tut], -1, 4, 40, 9.9, 18);
        b.npc(-12.6, -9, { y: 0.3, mode: 3, ry: Math.PI / 2 }); b.npc(-13.2, -27, { y: 0.3, mode: 3, ry: -Math.PI / 2 }); b.npc(-13.6, -15, { y: 0.3, mode: 0, ry: 1 });
        Y.people(b, r, -1, 2, 38, 2, { x0: 5.4, x1: 7.6 }); Y.people(b, r, 1, 2, 38, 3);
      },
      // Rishton kulollari: devorlarda laganlar, kulolchilik rastalari, xumdon
      function* (b, r) {
        Y.base(b, K);
        Y.row(b, r, -1, 0, 40, 10.8, (q) => q.range(9, 12), (bb, q, w) => { F.house(bb, q, w, 5.6, 9, { style: 'mahalla', win: 'arched' }); T.plates(bb, 0, 2.2, 0.06, Math.max(2, Math.floor(w / 2.2)), 2, 0.42); });
        yield;
        for (let t = 5; t < 38; t += 8) Y.side(b.d, -1, 7.5, t, () => T.stall(b.d, r, 'ceramic', 3.6));
        Y.side(b, 1, 16, 12, () => T.tandir(b, 0, -1)); Y.side(b, 1, 16, 28, () => T.tandir(b, 0, -1));
        for (let t = 4; t < 40; t += 7) N.anor(b, 11 + r.range(0, 3), -t, r);
        for (let t = 2; t < 40; t += 9) N.blossom(b, r.range(18, 24), -t, r, r.pick([0xf6c2d0, 0xffffff, 0xf4b6c8]));
        street(b, r, -1, 0, 40);
        Y.people(b, r, -1, 2, 38, 4, { x0: 5.4, x1: 6.8 }); Y.people(b, r, 1, 2, 38, 2);
        Y.side(b.d, 1, 7.2, 20, () => T.flagPole(b.d, 0, 0, 7.5, 1));
      },
      // Mahalla bog'lari: darvozalar, uzum so'ri, ariq bo'yida majnuntollar
      function* (b, r) {
        Y.base(b, K, { aryk: true, walk: 3.4 });
        for (const s of [-1, 1]) {
          Y.side(b, s, 10.6, 20, () => { b.box(0, 0, -0.3, 40, 3, 0.6, { c: 0xf0e6d4, layer: L.PLASTER, tile: 3, skip: 'b' }); for (const x of [-12, 9]) { b.push(x, 0, 0.35); F.darvoza(b, 3.2, 2.9, { c: [0x2a6ab0, 0x2a8a6a, 0x8a4a2a][Math.abs(x) % 3] }); b.pop(); } });
          yield;
          Y.side(b, s, 15, 20, () => { F.house(b, r, 14, 5, 8, { style: 'mahalla' }); });
          N.vineRow(b.d, s * 7.6, -2, -38, r, 2.6);
          Y.trees(b, r, [N.willow, N.tut], s, 6, 40, 9.9, 14);
        }
        Y.side(b.d, -1, 6.4, 20, () => T.tapchan(b.d, 0, 0.32, 0)); b.npc(-6, -20.4, { y: 0.44, mode: 4, ry: Math.PI / 2 });
        Y.people(b, r, -1, 2, 38, 2); Y.people(b, r, 1, 2, 38, 3);
      },
    ],
    city: [
      // Farg'ona shahri: chinorli xiyobon, oq binolar
      function* (b, r) {
        Y.base(b, K, { aryk: true, walk: 3.8 });
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 11.4, (q) => q.range(12, 18), (bb, q, w) => q.chance(0.5) ? F.panjaraBlock(bb, w, q.range(10, 15), 10, { c: 0xf2eadc }) : F.house(bb, q, w, q.range(6, 9), 10, { style: 'modern' })); yield; Y.trees(b, r, [N.chinor], s, 5, 40, 9.9, 10); }
        Y.lamps(b.d, 'modern', -1, 8, 40, 5.5, 14); Y.lamps(b.d, 'modern', 1, 15, 40, 5.5, 14);
        T.damas(b.d, 7.6, -14, Math.PI); Y.people(b, r, -1, 2, 38, 4); Y.people(b, r, 1, 2, 38, 3);
      },
    ],
    park: [
      // Gullagan o'rikzor, asalarichilik, qorli tog'lar
      function* (b, r) {
        Y.open(b, K);
        for (const s of [-1, 1]) {
          for (let row = 0; row < 3; row++) for (let t = 3 + row * 2; t < 40; t += 7) N.blossom(b, s * (10 + row * 6 + r.range(-0.6, 0.6)), -t, r, r.pick([0xf6c2d0, 0xffffff, 0xf8d0dc]));
          yield;
          N.grass(b.d, s * 7.5, s * 20, -1, -39, 40, r, { y: -0.45 });
        }
        for (let i = 0; i < 6; i++) T.beehive(b.d, -9 - (i % 3) * 1.4, -12 - Math.floor(i / 3) * 1.6);
        b.npc(-8.6, -16, { y: -0.45, mode: 0, ry: 0.6 }); b.npc(11, -25, { y: -0.45, mode: 1, walk: [-25, -35] });
      },
    ],
    bridge: [bridge(K, (b, r) => { for (let t = 4; t < 40; t += 5) N.terek(b, -44 - r.range(0, 4), -t, r); })],
    metro: metro(K, (b, from, to, r) => { Y.base(b, K, { aryk: true, walk: 3.6 }); street(b, r, -1, from, to); street(b, r, 1, from, to); }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: "FARG'ONA",
      pylon: (bb) => { bb.box(0, 0, 0, 1.6, 0.8, 1.6, { c: 0xd8d0c0, layer: L.STONE, tile: 1.2, skip: 'b' }); F.column(bb, 0, 0.8, 0, 15, { colC: 0x8a5a33 }); },
      top: (bb) => {
        bb.box(0, 13.6, 0, 16.4, 1.0, 1.2, { c: 0x6a4024, layer: L.CARVE, fit: [8, 1], skip: '' });
        bb.box(0, 14.6, 0.3, 17.6, 0.25, 2.6, { c: 0x5a381f, skip: '' });
        for (let i = 0; i < 6; i++) T.hanging(bb, -6.25 + i * 2.5, 10.6, 0.5, 1.5, 2.9, i % 2 ? L.ADRAS : L.IKAT);
      },
      signY: 15.9,
    });
  },
  people: [
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: L.FLORAL }), tints: [[0xffffff, 0xffffff], [0xffffff, 0xffe8f0], [0xfff4e8, 0xe8f4ff]], weight: 2.6 },
    { o: woman({ dressLayer: L.IKAT, hat: 'braids', hairC: 0x1a120c }), tints: [[0xffffff, 0xffffff]], weight: 1 },
    { o: man({ robeLayer: 0, mustache: true }), tints: [[0x2a2a3a, 0x2a6a3a], [0x1e3050, 0x8a2a2a], [0x3a2a2a, 0x2a4a8a]], weight: 1.6 },
    { o: man({ top: 'vest', shirt: 0xf4f2ec, pants: 0x2d3340 }), tints: [[0xf8f6f0, 0x2a2a2a], [0xeaf2fa, 0x4a2a1a]], weight: 1.4 },
  ],
  birds: ['swallow', 'pigeon'], motes: 'petals',
};
