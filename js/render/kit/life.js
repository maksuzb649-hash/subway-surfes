import { CHUNK } from '../../config.js';
import { makeRng } from '../../logic/rng.js';
import { Solid } from '../../logic/spots.js';
import { SETTING } from '../../logic/voices.js';
import { bench } from '../props.js';
import { side } from './layout.js';
import { tapchan, site } from './things.js';

// Kundalik hayot: har bir ko'cha bo'lagi tayyor bo'lgach, yo'l chetidagi BO'SH joylarga suhbatlashayotgan buvilar va
// yoshlar, o'ynayotgan bolalar, skameyka yoki so'rida o'tirgan bobolar, qurilish va quruvchilar qo'shiladi.
// Joy bo'shligi bo'lak geometriyasi bilan tekshiriladi: hech narsa ustma-ust tushmaydi, mavjud manzara o'zgarmaydi
// (bu yerda bo'lakning o'z tasodif manbai emas, alohida manba ishlatiladi).

const TAU = Math.PI * 2;
const PERSON = [0.35, 0.8, 0.35];                 // bir odamning yarim o'lchami (oyoqdan 0,45 m yuqoridan)

/** Bir martada (sinovlar uchun): lifeSteps oxirigacha */
export function life(b, o) { const it = lifeSteps(b, o); while (!it.next().done); }

/**
 * Qadamlab (o'yinda: har qadam orasida kadr chiziladi, qotish bo'lmaydi).
 * b — bo'lak quruvchisi (b.d — mayda narsalar), o — { key: viloyat, index: viloyat raqami, scene: old/city/park, k: variant }
 */
export function* lifeSteps(b, o) {
  const r = makeRng(o.index * 977 + o.k * 61 + o.scene.length * 13 + 7), d = b.d || b, village = SETTING[o.key] === 'village';
  const S = new Solid([b, b.d].filter((x) => x && x.p && x.vc).map((x) => ({ p: x.p, i: x.i })));
  const spots = [...b.npcs, ...(b.d?.npcs || [])];
  // mavjud odamlar band qilgan joylar (yuruvchilar — yo'li bo'ylab)
  for (const p of spots) {
    if (p.walk) { const [ax, az, bx, bz] = p.walk; S.take([(ax + bx) / 2, p.y + 1, (az + bz) / 2], [Math.abs(bx - ax) / 2 + 0.45, 0.8, Math.abs(bz - az) / 2 + 0.45]); }
    else S.take([p.x, p.y + 1, p.z], [0.4, 0.8, 0.4]);
  }
  const seats = spots.filter((p) => p.act === 'sit').length;
  yield;

  /** Yo'lka sathi: (x, z) atrofida 4 nuqtada bir xil balandlikdagi yer bo'lsa — o'sha, aks holda null */
  const level = (x, z, hw, hd) => {
    const y = S.floor(x, z, -1.4, 1.2); if (y === null) return null;
    for (const [dx, dz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) { const q = S.floor(x + dx, z + dz, y - 0.12, y + 0.12); if (q === null) return null; }
    return y;
  };
  /** Bo'sh joy: yer tekis, tananing balandligida (lo..hi) hech narsa yo'q */
  const vacant = (x, z, hw, hd, lo = 0.45, hi = 1.85) => {
    const y = level(x, z, hw, hd); if (y === null) return null;
    const c = [x, y + (lo + hi) / 2, z], h = [hw, (hi - lo) / 2, hd];
    return S.hits(c, h) ? null : y;
  };
  const sideX = (s, min, max) => s * r.range(min, max);
  const tryN = (n, fn) => { for (let i = 0; i < n; i++) if (fn(i)) return true; return false; };

  // 1) Suhbat: 2–3 kishi bir-biriga qarab turadi (buvilar, yoshlar, oqsoqollar yoki bolalar — logic/residents.js tanlaydi)
  const groups = village ? 1 + (r.chance(0.6) ? 1 : 0) : 1 + (r.chance(0.45) ? 1 : 0);
  for (let g = 0; g < groups; g++) {
    tryN(6, () => {
      const s = r.chance(0.5) ? -1 : 1, x = sideX(s, 6.3, 8.6), z = -r.range(4, CHUNK - 4), n = r.chance(0.6) ? 3 : 2, rad = 0.7;
      const y = vacant(x, z, rad + 0.35, rad + 0.35); if (y === null) return false;
      const id = 5000 + o.k * 10 + g, a0 = r.range(0, TAU);
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; d.npc(x + Math.sin(a) * rad, z + Math.cos(a) * rad, { y, act: 'chat', group: id, idx: i, ry: a + Math.PI }); }
      S.take([x, y + 1, z], [rad + 0.4, 0.8, rad + 0.4]);
      return true;
    });
  }

  yield;
  // 2) O'ynayotgan bolalar: yo'l bo'ylab (to'p yo'lga emas, yo'lka bo'ylab uchadi)
  if (r.chance(village ? 0.45 : 0.3)) {
    tryN(6, () => {
      const s = r.chance(0.5) ? -1 : 1, x = sideX(s, 6.4, 9), z = -r.range(5, CHUNK - 6), dir = r.chance(0.5) ? 0 : Math.PI;
      const y = vacant(x, z - (dir === 0 ? 1.1 : -1.1), 0.45, 1.6); if (y === null) return false;
      d.npc(x, z, { y, act: 'play', ry: dir });
      if (r.chance(0.5)) d.npc(x + s * 0.2, z - (dir === 0 ? 2.4 : -2.4), { y, act: 'play', ry: dir + Math.PI });
      S.take([x, y + 1, z - (dir === 0 ? 1.2 : -1.2)], [0.5, 0.8, 1.8]);
      return true;
    });
  }

  yield;
  // 3) O'rindiq: bo'lakda o'tiradigan joy bo'lmasa — qishloqda so'ri, shaharda skameyka (yo'lga qarab)
  if (!seats && r.chance(0.7)) {
    tryN(8, () => {
      const s = r.chance(0.5) ? -1 : 1, so = village && r.chance(0.6), dist = so ? r.range(8.2, 9.8) : r.range(7.2, 8.8), t = r.range(5, CHUNK - 5);
      const w = so ? 2.6 : 2.0, back = so ? 1.0 : 0.45, front = so ? 1.5 : 1.0;   // oldinda oyoq uchun joy
      if (dist - front < 5.6) return false;
      const x = s * (dist + (back - front) / 2), z = -t, hx = (back + front) / 2, hz = w / 2;
      const y = vacant(x, z, hx, hz, 0.1, 1.8); if (y === null) return false;
      side(d, s, dist, t, () => { d.push(0, y, 0); if (so) tapchan(d, 0, 0, 0); else bench(d, 0, 0, 0, 0); d.pop(); });
      S.take([x, y + 1, z], [hx, 1, hz]);
      return true;
    });
  }

  yield;
  // 4) Qurilish: g'isht devor terayotgan quruvchi va quti tashiyotgan sherigi (har bo'lakda emas).
  //    Hamma mos joylar ko'rib chiqiladi: yer tekis, joy bo'sh, tepasi ochiq (uy ichida emas), yo'ldan ko'rinadi.
  if (r.chance(village ? 0.4 : 0.5)) {
    const ok = []; let tried = 0;
    for (const s of [-1, 1]) for (const dist of [8.6, 9.4, 10.4, 11.6, 13, 14.6]) for (let t = 6; t <= CHUNK - 6; t += 2.5) {
      if (++tried % 24 === 0) yield;
      const x = s * (dist + 0.5), z = -t;
      const y = vacant(x, z, 1.35, 3.7, 0.1, 2.2); if (y === null) continue;
      if (S.hits([x, y + 5.6, z], [0.5, 3.4, 1.2])) continue;
      const near = 5.8, front = dist - 0.8;
      if (front > near + 0.3) {
        let open = 0;
        for (const dz of [-2.2, 0, 2.2]) if (!S.hits([s * (near + front) / 2, y + 1.1, z + dz], [(front - near) / 2, 0.6, 0.35])) open++;
        if (open < 2) continue;
      }
      ok.push([s, dist, t, x, y, z]);
    }
    if (ok.length) {
      const [s, dist, t, x, y, z] = ok[Math.floor(r.next() * ok.length) % ok.length];
      side(d, s, dist, t, () => { d.push(0, y, 0); site(d); d.pop(); });
      S.take([x, y + 1, z], [1.35, 1.1, 3.7]);
    }
  }

  // 5) Shaharda: chorrahada tartib saqlayotgan militsioner (ba'zan)
  if (!village && r.chance(0.25)) {
    tryN(4, () => {
      const s = r.chance(0.5) ? -1 : 1, x = sideX(s, 5.8, 6.8), z = -r.range(4, CHUNK - 4);
      const y = vacant(x, z, PERSON[0], PERSON[2]); if (y === null) return false;
      d.npc(x, z, { y, act: 'police', greet: true, ry: s < 0 ? -Math.PI / 2 : Math.PI / 2 });
      S.take([x, y + 1, z], [0.4, 0.8, 0.4]);
      return true;
    });
  }
}
