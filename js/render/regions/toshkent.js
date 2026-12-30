import { L } from '../textures.js';
import * as F from '../kit/forms.js';
import { man, woman, Y, T } from './common.js';
import old from '../biomes/old.js';
import city from '../biomes/city.js';
import bridge from '../biomes/bridge.js';
import park from '../biomes/park.js';
import metro from '../biomes/metro.js';

// TOSHKENT — poytaxt: Chorsu, eski mahallalar, yangi shahar minoralari, Anhor ko'prigi, bog'lar va
// mashhur metro bekatlari. Kechki shahar: derazalar va chiroqlar yonadi.

const { C } = F;
const more = (list, n = 2) => list.map((fn) => (b, r) => { fn(b, r); Y.people(b, r, -1, 2, 38, n); Y.people(b, r, 1, 2, 38, n); });
const K = { lamp: 'modern', tunnel: { style: 'metro', mood: 'metro' } };

export default {
  sky: {
    top: '#16245e', mid: '#5a4f9a', hor: '#ffae78', fog: '#c98a7c', sun: '#ffb070', sunI: 2.1, sky: '#9aa6e6', gnd: '#8a6a5a', hemi: 1.45,
    night: 0.78, lamp: 1.35, stars: 0.35, cloud: '#ff9e8c', cloudA: 0.7, hill: '#5e5486', city: '#2e3466', snow: '#e8d8f0',
    dir: [-0.85, 0.45, 0.45], disc: [-0.2, 0.08, -1], near: 60, far: 172, envI: 0.45, haze: 0.6,
  },
  skyline(k) {
    k.range({ base: 26, amp: 18, freq: 3, rough: 0.6, seed: 17 });
    for (let x = 0; x < k.W;) { const w = k.r.range(18, 44); k.box(x, w * 0.4 + k.r.range(30, 70) * (k.r.chance(0.15) ? 1.6 : 1), w, 0.35); x += w * k.r.range(0.8, 1.1); }
    for (let x = 0; x < k.W; x += 1024) { k.tvTower(x + 500); k.dome(x + 180, 24, 48); k.minaret(x + 140, 112); k.minaret(x + 222, 112); k.box(x + 760, 26, 150, 0.4); k.box(x + 800, 22, 132, 0.4); }
  },
  bed: 'concrete', K,
  first: [1, 0, 2],
  scenes: { old: more(old.variants), city: more(city.variants), bridge: bridge.variants, park: more(park.variants, 1), metro: metro.variants },
  metroOrder: metro.order,
  gate(b) {
    Y.gateFrame(b, {
      name: 'TOSHKENT',
      pylon: (bb) => {
        for (const dx of [-0.9, 0.9]) { bb.cyl(dx, 0, 0, 0.42, 0.38, 13.4, 10, { c: 0xf4f2ec, cap: false, gloss: 0.4 }); bb.lathe(dx, 13.4, 0, [[0.38, 0], [0.6, 0.4], [0.62, 0.6]], 10, { c: C.gold, gloss: 0.7, metal: 0.6 }); }
        bb.box(0, 0, 0, 3.2, 0.8, 1.6, { c: 0xe8e4dc, skip: 'b' });
      },
      top: (bb) => {
        bb.box(0, 14, 0, 17.4, 1.4, 1.6, { c: 0xf4f2ec, skip: '', gloss: 0.4 });
        bb.box(0, 13.8, 0, 17.6, 0.25, 1.7, { c: C.gold, skip: '', gloss: 0.7, metal: 0.6 });
        for (const x of [-6, 0, 6]) T.storkNest(bb, x, 15.4, 0, x * 0.2);
      },
      signY: 11.6,
    });
  },
  people: [
    { o: man({ top: 'jacket', hat: 'hair', pants: 0x2a3a5a, shoe: 0x1a1a1a, skin: 0xd9a273 }), tints: [[0x2a2a30, 0xffffff], [0x3a4a6a, 0xffffff], [0x6a4a2a, 0xffffff], [0x1a3a2a, 0xffffff]], weight: 2 },
    { o: woman({ top: 'dress', dressLayer: 0, hat: 'bun', hairC: 0x2a1a10 }), tints: [[0xc8202a, 0xffffff], [0x1e3a8a, 0xffffff], [0x2a2a2a, 0xffffff], [0xe0c8a8, 0xffffff]], weight: 1.8 },
    { o: man({ top: 'shirt', shirt: 0xffffff, hat: 'cap', pants: 0x26324a, short: true }), tints: [[0xffffff, 0xffffff], [0x9ac0e8, 0xffffff], [0xe8e0c8, 0xffffff]], weight: 1.4 },
    { o: woman({ dressLayer: L.ADRAS, scarfLayer: 0 }), tints: [[0xffffff, 0xf0e0d0], [0xffe8f0, 0xffffff]], weight: 1 },
    { o: man({ robeLayer: L.STRIPES, long: true, hat: 'doppi', beard: 0xd8d4cc }), tints: [[0xffffff, 0x2a4a2a]], weight: 0.7 },
  ],
  birds: ['pigeon'], motes: null,
};
