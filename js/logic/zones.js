import { ZONES, ZONE_LOOP_FROM, CHUNK } from '../config.js';

// Muhitlar jadvali: qaysi masofada qaysi muhit turishini aytadi.
const cache = [];
function zoneByIndex(i) {
  while (cache.length <= i) {
    const n = cache.length;
    const src = n < ZONES.length ? n : ZONE_LOOP_FROM + ((n - ZONES.length) % (ZONES.length - ZONE_LOOP_FROM));
    const z = ZONES[src];
    const start = n ? cache[n - 1].end : 0;
    cache.push({ index: n, biome: z.biome, mood: z.mood, start, end: start + z.chunks * CHUNK });
  }
  return cache[i];
}

export function zoneAt(s) {
  let i = 0;
  while (zoneByIndex(i).end <= s) i++;
  return cache[i];
}

/** s dan keyingi (yoki s turgan) metro qayerda boshlanadi */
export function nextMetroStart(s) {
  let z = zoneAt(s);
  while (z.biome !== 'metro') z = zoneByIndex(z.index + 1);
  return z.start;
}
