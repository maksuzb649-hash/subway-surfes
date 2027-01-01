import { speedAt } from '../config.js';
import { makeZones } from '../logic/zones.js';
import { WORLD_SKINS, WORLD_CATALOG, WORLD_TRAINS, rollerOf } from './catalog.js';

// MULTIDUNYO — asosiy o'yindan alohida rejim: 10 ta fantastik olam.
// AVTOSAYOHAT da har bir dunyo aniq 120 soniya (o'yin soati bo'yicha) davom etadi va portal orqali keyingisiga o'tiladi;
// 10-dunyodan keyin yana 1-dunyo. Bitta dunyo tanlansa — o'sha dunyoda cheksiz yuguriladi.
//
// Aniqlik: asosiy o'yindagidek tezlik faqat masofaga bog'liq (speedAt), shu sabab "120 soniya" oldindan aniq masofaga
// aylantiriladi va portal aynan o'sha nuqtaga qo'yiladi (40 m lik bo'lak boshiga yaxlitlanmaydi). Tezlatuvchi bonus
// (jetpak, chaqmoq) oxirgi ~20 soniyada olinsa, o'yinchi portalga bir necha soniya oldin yetib keladi.

export const WORLDS = ['galaktika', 'osmon', 'lava', 'muz', 'kelajak', 'suvosti', 'begona', 'saturn', 'portal', 'sehrli'];
export const WORLD_SEC = 120;
/** Portal atrofidagi to'siqsiz masofa, m (o'tish animatsiyasi shu yerda: ~3–5 soniya) */
export const PORTAL = { before: 40, after: 48 };
/** Portal oldidan shuncha masofadan o'tish boshlanadi va keyin tugaydi (osmon, yorug'lik, tuman aralashadi) */
export const BLEND = { before: 46, after: 38 };

/**
 * accent — kartochka va HUD rangi, glow — ikkinchi rang, bonus — shu dunyoning maxsus bonusi (mavjud kuchaytirgich
 * mexanikasi, lekin o'z nomi, modeli va ko'proq chiqishi bilan).
 */
export const WORLD_META = {
  galaktika: { accent: '#8f7bff', glow: '#5be0ff', bonus: 'lowGrav' },
  osmon:     { accent: '#4fb8ff', glow: '#ffe08a', bonus: 'superJump' },
  lava:      { accent: '#ff5a1f', glow: '#ffc23a', bonus: 'star' },
  muz:       { accent: '#7fdcff', glow: '#e8fbff', bonus: 'slowmo' },
  kelajak:   { accent: '#ff3fd0', glow: '#3ff2ff', bonus: 'autopilot' },
  suvosti:   { accent: '#19c2c9', glow: '#7dffcf', bonus: 'ghost' },
  begona:    { accent: '#8ee23a', glow: '#d46bff', bonus: 'shrink' },
  saturn:    { accent: '#e8b96a', glow: '#fff1c9', bonus: 'superMagnet' },
  portal:    { accent: '#b45cff', glow: '#4dffb4', bonus: 'bonusDist' },
  sehrli:    { accent: '#ffcf4a', glow: '#ff7ad9', bonus: 'coinRush' },
};
export const worldIndex = (id) => WORLDS.indexOf(id);
export const worldId = (i) => WORLDS[((i % WORLDS.length) + WORLDS.length) % WORLDS.length];

// ---------- Zonalar: metro (tunnel) yo'q — har dunyo o'z tunnelini manzara sifatida chizadi ----------
// old — ochiq joy (A), city — ikkinchi manzara (B), park — uchinchi (C), bridge — ko'prik yoki tunnel (maxsus)
export const MULTI_ZONES = makeZones([
  { biome: 'old', mood: 'a', chunks: 8 }, { biome: 'city', mood: 'b', chunks: 7 }, { biome: 'bridge', mood: 'c', chunks: 5 },
  { biome: 'park', mood: 'd', chunks: 8 }, { biome: 'city', mood: 'b', chunks: 6 }, { biome: 'old', mood: 'a', chunks: 7 },
  { biome: 'bridge', mood: 'c', chunks: 4 }, { biome: 'park', mood: 'd', chunks: 6 },
], 0);

// ---------- Dunyolar soati ----------

export class WorldClock {
  /** first — boshlang'ich dunyo tartib raqami, auto — AVTOSAYOHAT (aks holda bitta dunyoda qoladi) */
  constructor(first = 0, auto = true, sec = WORLD_SEC) {
    this.first = ((first % WORLDS.length) + WORLDS.length) % WORLDS.length;
    this.auto = auto; this.sec = sec;            // sec faqat sinovlarda qisqartiriladi (o'yinda doim 120)
    this.bounds = [0];               // bounds[k] — k-dunyo boshlanadigan (portal turadigan) masofa
    this.time = 0; this.s = 0;
    this.horizon = 560;              // yo'l generatori portalga yetguncha uning joyi aniq bo'lishi kerak
  }

  sync(time, s) { this.time = time; this.s = s; }

  /** Hozirgi joydan `to` masofagacha yetib borish vaqti (o'yin soati bo'yicha) */
  eta(to) {
    let t = this.time, x = this.s;
    while (x < to) { const h = Math.min(5, to - x); t += h / speedAt(x + h / 2); x += h; }
    return t;
  }

  /** O'yin soati aynan T bo'ladigan masofa (santimetr aniqlikda) */
  solve(T) {
    let t = this.time, x = this.s;
    if (t >= T) return x;
    for (;;) {
      const h = 5, dt = h / speedAt(x + h / 2);
      if (t + dt >= T) return x + h * (T - t) / dt;
      t += dt; x += h;
    }
  }

  /** `to` masofagacha bo'lgan portallarni belgilaydi. Bir marta belgilangan portal joyidan siljimaydi */
  plan(to) {
    if (!this.auto) return;
    for (;;) {
      const k = this.bounds.length, T = k * this.sec;
      const b = Math.max(this.solve(T), this.bounds[k - 1] + PORTAL.before + PORTAL.after + 40);
      if (b > to) return;
      this.bounds.push(b);
    }
  }

  at(s) { const B = this.bounds; let k = B.length - 1; while (k > 0 && B[k] > s) k--; return k; }
  start(k) { return this.bounds[k]; }
  key(k) { return WORLDS[(this.first + k) % WORLDS.length]; }
  index(k) { return (this.first + k) % WORLDS.length; }

  /** s nuqta portal zonasida bo'lsa — o'sha zona {a, b, at} */
  portalAt(s) {
    for (let k = 1; k < this.bounds.length; k++) { const p = this.bounds[k]; if (s >= p - PORTAL.before && s < p + PORTAL.after) return { a: p - PORTAL.before, b: p + PORTAL.after, at: p }; }
    return null;
  }
  portalsIn(a, b) {
    const out = [];
    for (let k = 1; k < this.bounds.length; k++) { const p = this.bounds[k]; if (p + PORTAL.after > a && p - PORTAL.before < b) out.push({ a: p - PORTAL.before, b: p + PORTAL.after, at: p }); }
    return out;
  }
}

// ---------- Yo'l generatori uchun dunyo ko'rinishlari ----------

const DYN = Object.keys(WORLD_CATALOG).filter((id) => !WORLD_CATALOG[id].k);
const isWorldSkin = (world, kind, skin) => WORLD_SKINS[world]?.[kind]?.includes(skin) || WORLD_CATALOG[`${kind}:${skin}`]?.world === world;

export const MULTI = {
  /** To'siq ko'rinishi: dunyoning qo'zg'almas va harakatlanadigan turlaridan (tasodifiy son doim bitta olinadi) */
  skin(track, kind, s, onlyDyn, t) {
    const world = track.region(s), set = WORLD_SKINS[world]?.[kind];
    let list = [];
    for (const id of DYN) {
      const c = WORLD_CATALOG[id];
      if (c.world !== world || c.kind !== kind || c.stage > t.stage) continue;
      list.push([id.slice(id.indexOf(':') + 1), c.w * 1.6 * (onlyDyn ? 1 : t.dyn)]);
    }
    if (!onlyDyn || !list.length) { if (set) list = list.concat(set.map((k) => [k, 1])); }
    if (!list.length) { track.rng.next(); return kind; }
    return track.rng.weighted(list);
  },

  /** Asosiy o'yin nomi bilan berilgan ko'rinishni (poyezd, bochka, platforma...) shu dunyonikiga almashtiradi */
  remap(world, kind, skin) {
    if (!WORLD_SKINS[world]) return skin;
    if (kind === 'train') return skin === 'express' ? WORLD_TRAINS[world].fast : WORLD_TRAINS[world].still;
    if (isWorldSkin(world, kind, skin)) return skin;
    if (kind === 'low' && (skin === 'barrel' || skin === 'tyreRoll')) return rollerOf(world);
    return WORLD_SKINS[world][kind]?.[0] ?? skin;
  },

  /** Dunyoning maxsus bonusi bosqichdan qat'i nazar va ko'proq chiqadi */
  powers(list, world) {
    const sig = WORLD_META[world]?.bonus;
    if (!sig) return list;
    return list.filter(([k]) => k !== sig).concat([[sig, 60]]);
  },
  bonus: (world) => WORLD_META[world]?.bonus,
};
