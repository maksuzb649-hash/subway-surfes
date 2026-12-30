import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import * as N from '../kit/nature.js';
import * as T from '../kit/things.js';
import * as Y from '../kit/layout.js';
import { fountain, bench } from '../props.js';

// SAMARQAND: Registon, moviy gumbazlar, girih koshinlar, Shohizinda, Siyob bozori. Musaffo tong.

const { C } = F;
const K = {
  walkL: L.BRICKPAVE, walkC: 0xe8d2b0, walkT: 2.4, farL: L.SLABS, farC: 0xe0cba6, farT: 6, curb: 0xc9b493, curbTop: 0xeedcbc,
  lamp: 'tile', water: 0x4f9fb4, rail: 'tile', dome: C.turq, facadeFace: L.GIRIH, facadeC: 0xffffff,
  bankTrees: [N.chinor, N.cypress],
  tunnel: { style: 'gallery', mood: 'hall', wall: 0xf2e4c8, ceil: 0xf7ecd8, layer: L.BRICK, ceilLayer: L.GIRIH, trim: C.turq, trimLayer: L.MAJOLICA, rib: 0xe9cf9c, panels: L.MAJOLICA, goods: ['ceramic', 'textile', 'carpet', 'hats'] },
};
const TREES = [N.chinor, N.chinor, N.cypress];

/** Kichik maqbara: koshinli peshtoq, orqasida baraban ustida gumbaz */
export function mausoleum(b, w = 6.5, h = 9, o = {}) {
  F.portal(b, { w, h, d: 1.2, ow: w * 0.5, oh: h * 0.62, depth: 1.6, face: o.face ?? L.MAJOLICA, frame: L.KUFIC, back: L.GIRIH, turrets: false, tile: 1.6 });
  b.box(0, 0, -4.2, w - 0.4, h * 0.72, 6.4, { c: C.brick, layer: L.BRICK, tile: 2.4, skip: 'b', ao: 0.2 });
  F.dome(b, 0, h * 0.72, -4.2, { r: w * 0.3, kind: o.kind ?? 'melon', c: o.domeC ?? C.turq, drum: w * 0.26, ribs: 22 });
  b.box(0, -0.4, 0.9, w + 0.6, 0.72, 1.6, { c: 0xd8c4a2, layer: L.SLABS, tile: 1.2, skip: 'b' });
}

function street(b, r, s, from = 0, to = 40, x = 7.8) {
  Y.trees(b, r, TREES, s, from + 3, to, x, 10);
  Y.lamps(b.d, 'tile', s, from + 8, to, 5.7, 10);
}

export default {
  sky: {
    top: '#1b6fd0', mid: '#62b0ec', hor: '#e4f2f6', fog: '#d6ebf2', sun: '#fff2d4', sunI: 3.3, sky: '#d2e8ff', gnd: '#dcbf92', hemi: 1.75,
    cloud: '#ffffff', cloudA: 0.85, hill: '#8fadc8', city: '#a3bed3', snow: '#f4f8ff', dir: [-0.6, 1, 0.42], disc: [-0.45, 0.42, -1], near: 72, far: 188, envI: 0.65, haze: 0.4,
  },
  skyline(k) {
    k.range({ base: 52, amp: 46, freq: 2, snow: 96, seed: 3 });
    for (let x = 0; x < k.W; x += 512) {
      k.portal(x + 120, 70, 66); k.minaret(x + 78, 98); k.minaret(x + 162, 98); k.dome(x + 205, 22, 54); k.dome(x + 250, 15, 46);
      k.portal(x + 330, 46, 48); k.dome(x + 330, 18, 62); k.minaret(x + 300, 80); k.minaret(x + 360, 80);
      for (let i = 0; i < 9; i++) k.tree(x + 390 + i * 13, 8, 26 + (i % 3) * 6);
      k.dome(x + 470, 28, 40);
    }
  },
  bed: 'wood', K,
  first: [0, 3, 1],
  scenes: {
    old: [
      // 0. Registon: madrasa peshtoqi, burchak minoralari, ikki gumbaz; o'ngda hujralar
      function* (b, r) {
        Y.base(b, K); yield;
        Y.side(b, -1, 15.5, 20, () => {
          F.portal(b, { w: 16, h: 19, d: 2.4, ow: 7.6, oh: 12.6, depth: 3.4, body: { w: 36, h: 11.5, d: 15 } });
          F.minaret(b, -18.2, -1.5, { kind: 'slim', h: 29 }); F.minaret(b, 18.2, -1.5, { kind: 'slim', h: 29 });
        });
        yield;
        Y.side(b, -1, 15.5, 20, () => { F.dome(b, -10.5, 11.5, -10, { r: 3.6, kind: 'melon', drum: 3.4 }); F.dome(b, 10.5, 11.5, -10, { r: 3.6, kind: 'melon', drum: 3.4 }); });
        yield;
        Y.side(b, 1, 10.6, 20, () => F.arcade(b, 39, 8.6, { floors: 2, back: L.PANJARA }));
        street(b, r, -1, 0, 8); street(b, r, -1, 32, 40); street(b, r, 1, 0, 40);
        yield;
        for (const t of [13, 27]) Y.side(b.d, 1, 7.5, t, () => T.stall(b.d, r, r.pick(['ceramic', 'textile', 'hats']), 3.4));
        Y.overhead(b.d, r, 'bunting', -7, { half: 9.4 }); Y.overhead(b.d, r, 'bunting', -33, { half: 9.4 });
        Y.people(b, r, -1, 2, 38, 4); Y.people(b, r, 1, 2, 38, 3, { x0: 5.5, x1: 6.6 }); Y.group(b, r, -11.5, -18);
        T.flagPole(b.d, -10.2, -3, 9, 1); T.flagPole(b.d, -10.2, -37, 9, 1);
      },
      // 1. Shohizinda: ikki tomonda koshinli maqbaralar qatori, sarvlar
      function* (b, r) {
        Y.base(b, K, { walk: 3.6 });
        for (const s of [-1, 1]) {
          let t = 1;
          while (t < 38) {
            const w = r.range(6, 7.6); const h = r.range(8, 10.5), f = r.pick([L.MAJOLICA, L.GIRIH, L.MAJOLICA]), dc = r.pick([C.turq, C.azure, C.turq]);
            Y.side(b, s, 9.4, t + w / 2, () => mausoleum(b, w - 0.3, h, { face: f, domeC: dc, kind: r.chance(0.6) ? 'melon' : 'onion' }));
            t += w; yield;
          }
          for (let t2 = 4; t2 < 40; t2 += 13) N.cypress(b, s * 8.1, -t2, r, r.range(6, 8));
        }
        Y.lamps(b.d, 'tile', -1, 6, 40, 5.6, 13); Y.lamps(b.d, 'tile', 1, 12, 40, 5.6, 13);
        Y.people(b, r, -1, 2, 38, 3, { x0: 5.5, x1: 7.6, walk: 0.7 }); Y.people(b, r, 1, 2, 38, 3, { x0: 5.5, x1: 7.6, walk: 0.7 });
        Y.overhead(b.d, r, 'lanterns', -20, { half: 8.6 });
      },
      // 2. Siyob bozori va Bibixonim: rastalar, ulkan gumbaz
      function* (b, r) {
        Y.base(b, K);
        Y.side(b, -1, 26, 20, () => { F.portal(b, { w: 22, h: 27, d: 3, ow: 11, oh: 18, depth: 3.8, body: { w: 30, h: 15, d: 22 }, face: L.KUFIC, frame: L.GIRIH }); });
        yield;
        F.dome(b, -48, 15, -20, { r: 9.5, kind: 'melon', drum: 6, ribs: 48, c: C.azure });
        F.minaret(b, -27, -6, { kind: 'slim', h: 33, r0: 1.6, r1: 1.4 }); F.minaret(b, -27, -34, { kind: 'slim', h: 33, r0: 1.6, r1: 1.4 });
        yield;
        for (const s of [-1, 1]) for (let t = 3.5; t < 39; t += 6.4) Y.side(b.d, s, 7.4, t, () => T.stall(b.d, r, r.pick(['bread', 'fruit', 'spice', 'melons', 'bread']), 4.4));
        Y.row(b, r, 1, 0, 40, 12.2, (q) => q.range(8, 11), (bb, q, w) => F.house(bb, q, w, q.range(5, 7.5), 8, { style: 'brick', dome: q.chance(0.3) }));
        yield;
        Y.overhead(b.d, r, 'lanterns', -10); Y.overhead(b.d, r, 'lanterns', -30);
        Y.people(b, r, -1, 2, 38, 5, { x0: 5.4, x1: 6.4, walk: 0.6 }); Y.people(b, r, 1, 2, 38, 5, { x0: 5.4, x1: 6.4, walk: 0.6 });
      },
      // 3. Go'ri Amir: sakkiz qirrali asos, baland baraban, qovurg'ali gumbaz; chapda bog'
      function* (b, r) {
        Y.base(b, K);
        b.lathe(22, 0.3, -20, [[7.4, 0], [7.4, 9]], 8, { c: C.brick, layer: L.KUFIC, repU: 10, repV: 4, hard: true });
        F.dome(b, 22, 9.3, -20, { r: 6.4, kind: 'melon', drum: 7.5, ribs: 64, c: C.azure });
        F.minaret(b, 13.4, -9, { kind: 'slim', h: 22 }); F.minaret(b, 13.4, -31, { kind: 'slim', h: 22 });
        yield;
        Y.side(b, 1, 10.4, 20, () => { b.box(0, 0, -0.4, 40, 3.2, 0.8, { c: C.brick, layer: L.KUFIC, tile: 1.6, skip: 'b' }); F.portal(b, { w: 9, h: 11, d: 1.6, ow: 4.4, oh: 7, depth: 2, turrets: true, tile: 1.8 }); });
        Y.lamps(b.d, 'tile', 1, 4, 40, 5.7, 12);
        yield;
        Y.side(b, -1, 9.5, 20, () => { b.box(0, 0, -6, 40, 0.3, 12, { c: 0x6f9a4a, topLayer: L.GRASS, tile: 3, skip: 'b' }); });
        N.roses(b.d, -11, -8, 3, 3, r); N.roses(b.d, -11, -32, 3, 3, r);
        b.d.push(-13, 0.32, -20); fountain(b.d, 0, 0, 1.2); b.d.pop();
        for (const t of [5, 15, 25, 35]) N.chinor(b, -7.9, -t, r, { h: r.range(10, 13) });
        for (const t of [10, 30]) Y.side(b.d, -1, 6.4, t, () => bench(b.d, 0, 0.32, 0, 0));
        b.npc(-6.6, -10, { y: 0.32, mode: 4, ry: -Math.PI / 2 }); b.npc(-6.6, -30.4, { y: 0.32, mode: 4, ry: -Math.PI / 2 });
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 3, { x0: 5.4, x1: 7 });
      },
    ],
    city: [
      // Mahalla: g'isht uylar, darvozalar, ariq, tut daraxtlari
      function* (b, r) {
        Y.base(b, K, { aryk: true, walk: 3.6 });
        for (const s of [-1, 1]) {
          Y.row(b, r, s, 0, 40, 10.4, (q) => q.range(7.5, 10.5), (bb, q, w) => { F.house(bb, q, w, q.range(4.5, 7.5), 8, { style: q.chance(0.6) ? 'brick' : 'mahalla' }); if (q.chance(0.4)) { bb.push(0, 0, 0.3); F.darvoza(bb, 2.8, 3.0); bb.pop(); } });
          yield;
          Y.trees(b, r, [N.tut, N.chinor], s, 5, 40, 9.6, 11);
          Y.lamps(b.d, 'tile', s, 10, 40, 5.6, 11);
        }
        Y.side(b.d, 1, 6.8, 20, () => T.tapchan(b.d, 0, 0.32, 0)); b.npc(6.2, -19.6, { y: 0.32 + 0.12, mode: 4, ry: -Math.PI / 2 }); b.npc(7.4, -20.6, { y: 0.32 + 0.12, mode: 4, ry: Math.PI });
        Y.people(b, r, -1, 2, 38, 3); Y.people(b, r, 1, 2, 38, 2);
        Y.overhead(b.d, r, 'wires', -14);
      },
      // Hunarmandlar ko'chasi: kulolchilik va so'zana do'konlari
      function* (b, r) {
        Y.base(b, K);
        for (const s of [-1, 1]) {
          Y.row(b, r, s, 0, 40, 10.8, (q) => q.range(8, 10), (bb, q, w) => { F.house(bb, q, w, q.range(5, 6.5), 8, { style: 'brick', win: 'arched' }); T.plates(bb, 0, 3.6, 0.05, 3, 1, 0.34); });
          yield;
          for (let t = 5; t < 38; t += 9) Y.side(b.d, s, 7.6, t, () => T.stall(b.d, r, r.pick(['ceramic', 'textile', 'carpet', 'ceramic']), 3.6));
        }
        Y.overhead(b.d, r, 'banner', -20, { layers: [L.SUZANI, L.ADRAS, L.ZARDOZI] });
        street(b, r, -1, 0, 40, 9.9);
        Y.people(b, r, -1, 2, 38, 4, { x0: 5.4, x1: 6.6 }); Y.people(b, r, 1, 2, 38, 4, { x0: 5.4, x1: 6.6 });
      },
    ],
    park: [
      // Atirgul bog'i: favvora, sarvlar, gulzorlar, o'rindiqlar
      function* (b, r) {
        Y.base(b, K, { walk: 3.4 });
        for (const s of [-1, 1]) {
          b.box(s * 18, 0.3, -20, 17, 0.05, 40, { c: 0x6f9a4a, topLayer: L.GRASS, tile: 3, skip: 'b', seg: 8 });
          for (let t = 3; t < 40; t += 6) N.cypress(b, s * 9.3, -t, r);
          for (let t = 8; t < 36; t += 14) N.flowerBed(b.d, s * 14, -t, 6, 4);
          N.roses(b.d, s * 20, -20, 5, 8, r);
          yield;
          for (let t = 6; t < 40; t += 16) N.chinor(b, s * r.range(16, 24), -t, r);
          Y.lamps(b.d, 'tile', s, 6, 40, 5.6, 12);
        }
        b.push(14.5, 0.32, -20); fountain(b, 0, 0, 1.6); b.pop();
        Y.side(b, -1, 25, 20, () => mausoleum(b, 8, 11, { kind: 'onion' }));
        for (const t of [12, 28]) { Y.side(b.d, 1, 7.6, t, () => bench(b.d, 0, 0.32, 0, 0)); b.npc(7.7, -t + 0.4, { y: 0.32, mode: 4, ry: Math.PI / 2 }); }
        Y.people(b, r, -1, 2, 38, 3, { walk: 0.7 }); Y.people(b, r, 1, 2, 38, 2, { walk: 0.7 });
      },
    ],
    bridge: [function* (b, r) { Y.bridge(b, r, K); yield; Y.people(b, r, -1, 4, 36, 2, { x0: 6, x1: 8.2, walk: 0.8 }); Y.people(b, r, 1, 4, 36, 2, { x0: 6, x1: 8.2, walk: 0.8 }); }],
    metro: ['in', 'mid', 'hall', 'out'].map((part) => function* (b, r) {
      Y.tunnel(b, r, K, part, (bb, from, to) => { Y.base(bb, K); street(bb, r, -1, from, to); street(bb, r, 1, from, to); });
      yield;
      if (part === 'hall') { Y.people(b, r, -1, 4, 36, 3, { x0: 5.2, x1: 5.6, walk: 0.8 }); Y.people(b, r, 1, 4, 36, 3, { x0: 5.2, x1: 5.6, walk: 0.8 }); }
    }),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'SAMARQAND',
      pylon: (bb) => { F.minaret(bb, 0, 0, { kind: 'slim', h: 19, r0: 1.15, r1: 1.0 }); },
      top: (bb) => {
        bb.box(0, 10.9, 0, 15.6, 4.6, 1.3, { c: 0xffffff, layer: L.GIRIH, tile: 2.2, skip: '', gloss: 0.35 });
        bb.box(0, 15.5, 0, 16.2, 0.7, 1.8, { c: C.cream, layer: L.KUFIC, fit: [10, 1], skip: '' });
        F.dome(bb, 0, 16.2, 0, { r: 1.6, kind: 'melon', drum: 1.2, ribs: 16, c: C.turq });
      },
    });
  },
  people: [
    { o: { man: true, top: 'chapan', robeLayer: L.STRIPES, hat: 'doppi', pants: 0x2a2a30, shoe: 0x2a2018, skin: 0xd9a273, mustache: true }, tints: [[0xffffff, 0x2a6a3a], [0xc8d8ff, 0xb8322a], [0xffe0c8, 0x23408a], [0xe8ffe8, 0x7a2a5a]], weight: 2 },
    { o: { top: 'dress', dressLayer: L.ADRAS, hat: 'scarf', scarfLayer: L.FLORAL, pants: 0x3a2030, shoe: 0x3a2a20, skin: 0xe2ad84 }, tints: [[0xffffff, 0xffffff], [0xffe8f0, 0xe0f0ff], [0xf0f8ff, 0xfff0c8]], weight: 2 },
    { o: { man: true, top: 'vest', hat: 'doppi', shirt: 0xf6f4ee, pants: 0x2d3340, shoe: 0x1a1a1a, skin: 0xc98d62 }, tints: [[0xf6f6f2, 0x1a1a2a], [0xdce8f6, 0x3a2a20], [0xfff6e8, 0x22303a]], weight: 1.5 },
    { o: { top: 'dress', dressLayer: L.IKAT, hat: 'braids', hairC: 0x1a120c, pants: 0x2a2a40, shoe: 0x5a2a2a, skin: 0xe9b98f }, tints: [[0xffffff, 0xffffff], [0xffe0e0, 0xffffff]], weight: 1 },
    { o: { man: true, top: 'chapan', long: true, robeLayer: L.STRIPES, hat: 'salla', beard: 0xd8d4cc, pants: 0x2a2a30, shoe: 0x2a2018, skin: 0xc98d62 }, tints: [[0xc0c8ff, 0x2a4a8a], [0xffffff, 0x5a2a2a]], weight: 0.8 },
  ],
  birds: ['pigeon', 'swallow'], motes: null,
};
