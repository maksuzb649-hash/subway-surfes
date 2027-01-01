import { ZONES, ZONE_LOOP_FROM, CHUNK } from '../config.js';

// Muhitlar jadvali: qaysi masofada qaysi muhit turishini aytadi.
// Har bir o'yin rejimi o'z jadvaliga ega bo'lishi mumkin (asosiy o'yin — ZONES, MULTIDUNYO — o'z jadvali),
// shu sabab jadval "zonalar to'plami" sifatida yasaladi: { at(s), nextMetro(s) }.
export function makeZones(table, loopFrom = 0) {
  const cache = [], hasMetro = table.some((z) => z.biome === 'metro');
  function byIndex(i) {
    while (cache.length <= i) {
      const n = cache.length;
      const src = n < table.length ? n : loopFrom + ((n - table.length) % (table.length - loopFrom));
      const z = table[src];
      const start = n ? cache[n - 1].end : 0;
      cache.push({ index: n, biome: z.biome, mood: z.mood, start, end: start + z.chunks * CHUNK });
    }
    return cache[i];
  }
  function at(s) {
    let i = 0;
    while (byIndex(i).end <= s) i++;
    return cache[i];
  }
  /** s dan keyingi (yoki s turgan) metro qayerda boshlanadi (jadvalda metro bo'lmasa — hech qachon) */
  function nextMetro(s) {
    if (!hasMetro) return Infinity;
    let z = at(s);
    while (z.biome !== 'metro') z = byIndex(z.index + 1);
    return z.start;
  }
  return { at, nextMetro };
}

/** Asosiy o'yin (Toshkent va viloyatlar) jadvali */
export const CLASSIC_ZONES = makeZones(ZONES, ZONE_LOOP_FROM);
export const zoneAt = CLASSIC_ZONES.at;
export const nextMetroStart = CLASSIC_ZONES.nextMetro;
