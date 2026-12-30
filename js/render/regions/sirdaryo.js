import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { metro, bridge, man, woman, Y, N, T } from './common.js';

// SIRDARYO — daryo bo'yi: paxta va bug'doy dalalari, ihota teraklari, sug'orish kanallari, shlyuzlar,
// oq uylar va tunuka tomlar, traktorlar; Sirdaryo ustidan po'lat ko'prik. Mayin tong tumani.

const Y0 = -0.45;
const K = {
  farL: L.FIELD, farC: 0x8a7a5a, farT: 5, shoulder: 0x9a9284, lamp: 'wood', water: 0x6aa6b8, rail: 'metal', bankC: 0x7a9a52, bankTrees: [N.willow, N.terek],
  tunnel: { style: 'truss', mood: null }, walkL: L.ASPHALT, walkC: 0xc8c6c0, curb: 0xb8b4aa,
};
function fields(b, r, kind = 'cotton') {
  Y.open(b, K, { far: false });
  for (const s of [-1, 1]) {
    Y.ground(b, s < 0 ? -95 : 7.2, s < 0 ? -7.2 : 95, Y0, L.FIELD, 0x8a7458, 4);
    const top = kind === 'cotton' ? 0xf6f4ee : 0xe8c868, side = kind === 'cotton' ? 0x4a7a32 : 0xc8a048;
    N.cropRows(b, s < 0 ? -34 : 9, s < 0 ? -9 : 34, { y: Y0, top, side, h: kind === 'cotton' ? 0.8 : 0.9 });
    for (let t = 2; t < 40; t += 3.2) N.terek(b, s * 36, -t, r);
  }
}
const village = (b, r, w) => F.house(b, r, w, r.range(3.6, 4.6), 8, { style: 'village' });

export default {
  sky: {
    top: '#4a86d0', mid: '#9cc8ec', hor: '#f4f0e6', fog: '#e8e8e0', sun: '#fff2dc', sunI: 3.0, sky: '#e0eefc', gnd: '#a8b27a', hemi: 1.85,
    cloud: '#ffffff', cloudA: 0.8, hill: '#a0b4c4', city: '#7f9e86', snow: '#ffffff', dir: [-0.75, 0.7, 0.5], disc: [-0.55, 0.25, -1], near: 60, far: 178, envI: 0.6, haze: 0.85,
  },
  skyline(k) {
    k.range({ base: 14, amp: 10, freq: 3, rough: 0.5, seed: 37 });
    for (let x = 0; x < k.W; x += 6) k.poplar(x, 22 + (Math.sin(x * 0.05) * 0.5 + 0.5) * 16);
    for (let x = 0; x < k.W; x += 512) { k.box(x + 200, 50, 12, 0.1); k.box(x + 320, 6, 36, 0); k.box(x + 306, 34, 6, 0); }
  },
  bed: 'wood', K, first: [0, 1],
  scenes: {
    old: [
      // Paxta dalalari: kanal, shlyuz, terimchilar
      function* (b, r) {
        fields(b, r, 'cotton'); yield;
        T.poles(b, 1, 7.9, Y0); for (let t = 3; t < 40; t += 3.2) N.terek(b, 21, -t, r, r.range(11, 15));
        for (let t = 4; t < 40; t += 8) { b.push(0, Y0, 0); N.tut(b, -13.6, -t, r, { h: 5.5 }); b.pop(); }
        b.push(18, Y0, -30, -Math.PI / 2); F.house(b, r, 5, 3, 4, { style: 'village', win: 'small' }); b.pop();
        N.water(b, 9.2, 12.2, Y0 - 0.35, { c: 0x6aa6b8 }); b.box(8.9, Y0 - 0.6, -20, 0.3, 0.6, 40, { c: 0xb8b2a6, seg: 8, skip: 'b' }); b.box(12.5, Y0 - 0.6, -20, 0.3, 0.6, 40, { c: 0xb8b2a6, seg: 8, skip: 'b' });
        b.d.push(0, Y0, 0); T.sluice(b.d, 10.7, -24, 3.4); T.bale(b.d, -11, -8, 0.2, true); T.bale(b.d, -11.4, -11, 0.1, true); T.tractor(b.d, -15, -30, 0.4); b.d.pop();
        for (let i = 0; i < 5; i++) b.npc(-r.range(12, 26), -r.range(4, 36), { y: Y0 + 0.2, mode: i % 2 ? 3 : 0, ry: r.range(0, 6) });
        for (let i = 0; i < 3; i++) b.npc(r.range(14, 28), -r.range(4, 36), { y: Y0 + 0.2, mode: 0, ry: r.range(0, 6) });
      },
    ],
    city: [
      // Qishloq: oq uylar, pichan g'aramlari, suv minorasi, elektr ustunlari
      function* (b, r) {
        Y.base(b, K, { walk: 3.2 });
        for (const s of [-1, 1]) { Y.row(b, r, s, 0, 40, 10, (q) => q.range(8, 10), village); yield; Y.trees(b, r, [N.terek, N.tut], s, 3, 40, 9, 8); }
        T.waterTower(b, -22, -18); T.haystack(b.d, 22, -10, 1.1); T.haystack(b.d, 25, -14, 0.9);
        for (let t = 0; t < 40; t += 20) T.pylon(b, 18, -t);
        T.damas(b.d, 7.5, -30, Math.PI); b.d.push(0, 0.32, 0); for (let i = 0; i < 4; i++) T.sheep(b.d, -7.6 - (i % 2), -12 - i * 1.1, 0.5); b.d.pop();
        Y.people(b, r, -1, 2, 38, 2); Y.people(b, r, 1, 2, 38, 3);
      },
    ],
    park: [
      // Bug'doyzor va tutzor
      function* (b, r) {
        fields(b, r, 'wheat'); yield;
        T.poles(b, -1, 7.9, Y0); for (let t = 2; t < 40; t += 3.2) N.terek(b, 22, -t, r, r.range(11, 15));
        for (let t = 4; t < 40; t += 9) { b.push(0, Y0, 0); N.tut(b, -11, -t, r, { h: 6 }); b.pop(); }
        b.d.push(0, Y0, 0); T.haystack(b.d, 14, -20, 1.2); T.tractor(b.d, 20, -8, -0.3, 0xd8232a); b.d.pop();
        b.npc(11, -16, { y: Y0, mode: 1, walk: [-16, -26] });
      },
    ],
    bridge: [bridge({ ...K, rail: 'metal' }, (b, r) => { for (let i = 0; i < 3; i++) Y.side(b.d, 1, r.range(16, 40), r.range(5, 35), () => T.boat(b.d, 0, 0, r.range(0, 3), 0xf2f2ee)); })],
    metro: metro(K, (b, from, to, r) => fields(b, r, 'cotton')),
  },
  gate(b) {
    Y.gateFrame(b, {
      name: 'SIRDARYO',
      pylon: (bb) => { bb.box(0, 0, 0, 2.2, 15.2, 1.8, { c: 0xe8e6e0, layer: L.PLASTER, tile: 2, skip: 'b' }); bb.box(0, 9, 0.95, 2.3, 4, 0.1, { c: 0x2f8a4a, skip: 'b' }); },
      top: (bb) => {
        bb.box(0, 13.6, 0, 16.6, 1.6, 1.4, { c: 0xe8e6e0, layer: L.PLASTER, tile: 2, skip: '' });
        for (let i = 0; i < 5; i++) { const x = -6 + i * 3; for (const [dx, dy, q] of [[0, 0.5, 0.42], [-0.4, 0.2, 0.34], [0.4, 0.2, 0.34]]) bb.ball(x + dx, 15.4 + dy, 0.3, q, q, q, { seg: 7, rows: 5, c: 0xf8f8f4 }); bb.box(x, 15.0, 0.3, 0.12, 0.4, 0.12, { c: 0x5a7a2a }); }
      },
      signY: 11.6,
    });
  },
  people: [
    { o: man({ top: 'jacket', hat: 'cap', pants: 0x3a4a3a }), tints: [[0x4a5a3a, 0x2a2a2a], [0x3a4a6a, 0x2a2a2a], [0x6a5a4a, 0x2a2a2a]], weight: 1.6 },
    { o: woman({ dressLayer: L.FLORAL, scarfLayer: 0 }), tints: [[0xffe8c8, 0xffffff], [0xc8e0ff, 0xfff0c8], [0xffd8e0, 0xffffff]], weight: 1.8 },
    { o: man({ top: 'vest', shirt: 0xeeeae2, hat: 'doppi', pants: 0x2a2a30 }), tints: [[0xefebe3, 0x2a2a2a]], weight: 1 },
    { o: woman({ dressLayer: L.IKAT, scarfLayer: L.FLORAL }), tints: [[0xffffff, 0xffffff]], weight: 0.8 },
  ],
  birds: ['gull', 'stork'], motes: 'cotton',
};
