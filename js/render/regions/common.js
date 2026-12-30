import * as Y from '../kit/layout.js';
import * as N from '../kit/nature.js';
import * as T from '../kit/things.js';

// Viloyatlar uchun umumiy bo'laklar: tunnel (4 qism), ko'prik, kiyim andozalari

/** Tunnel zonasi: kirish, o'rta, zal (bozor/bekat), chiqish. outside(b, from, to, r) — tunnel tashqarisidagi ko'cha */
export function metro(K, outside, extra) {
  return ['in', 'mid', 'hall', 'out'].map((part) => function* (b, r) {
    Y.tunnel(b, r, K, part, (bb, from, to) => outside(bb, from, to, r));
    yield;
    if (part === 'hall' || K.tunnel.style === 'pergola' || K.tunnel.style === 'flowers') { Y.people(b, r, -1, 4, 36, 2, { x0: 5.3, x1: 6.2, walk: 0.8 }); Y.people(b, r, 1, 4, 36, 2, { x0: 5.3, x1: 6.2, walk: 0.8 }); }
    extra?.(b, r, part);
  });
}

export function bridge(K, extra) {
  return function* (b, r) {
    Y.bridge(b, r, K); yield;
    Y.people(b, r, -1, 4, 36, 2, { x0: 6, x1: 8.4, walk: 0.85 }); Y.people(b, r, 1, 4, 36, 2, { x0: 6, x1: 8.4, walk: 0.85 });
    extra?.(b, r);
  };
}

export const man = (o = {}) => ({ man: true, top: 'chapan', hat: 'doppi', pants: 0x2a2a30, shoe: 0x2a2018, skin: 0xd9a273, ...o });
export const woman = (o = {}) => ({ top: 'dress', hat: 'scarf', pants: 0x3a2030, shoe: 0x3a2a20, skin: 0xe2ad84, ...o });

/** Ochiq joyda yon tomondan ko'tariladigan yer (tog' etagi, tepalik, barxan). fn bo'lak uchun 40 m davriy */
export function slopes(b, K, o) {
  for (const s of [-1, 1]) {
    const x0 = o.x0 ?? 7.2, x1 = o.x1 ?? 90;
    N.terrain(b, s * x0, s * x1, o.nx ?? 10, (x, z) => o.h(Math.abs(x), z, s), (x, y, sl) => o.col(Math.abs(x), y, sl, s), { layer: o.layer, tile: o.tile ?? 5, nz: o.nz ?? 10 });
  }
}
export { Y, N, T };
