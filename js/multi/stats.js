import { WORLDS } from './worlds.js';

// MULTIDUNYO natijalari (telefon xotirasida saqlanadi): har dunyodagi rekord, ko'rilgan dunyolar, AVTOSAYOHAT da
// nechta dunyo o'tilgani va to'liq aylanishlar soni. Ranklar shartlari ham shulardan foydalanadi.

const num = (v, lo = 0, hi = 1e9) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : 0);

export const freshMulti = () => ({ best: {}, visited: [], runs: 0, meters: 0, tourBest: 0, tourWorlds: 0, tours: 0 });

export function cleanMulti(o) {
  const f = freshMulti(); if (!o || typeof o !== 'object') return f;
  for (const w of WORLDS) if (o.best?.[w] > 0) f.best[w] = num(o.best[w]);
  if (Array.isArray(o.visited)) f.visited = WORLDS.filter((w) => o.visited.includes(w));
  for (const k of ['runs', 'meters', 'tourBest', 'tourWorlds', 'tours']) f[k] = num(o[k]);
  return f;
}

/**
 * Yugurish tugaganda. run: { mode, multi: { world, auto }, distance, regions (dunyolar soati), region (nechanchi dunyo), visited }
 * Bitta dunyo tanlangan bo'lsa — o'sha dunyo rekordi; AVTOSAYOHAT da — umumiy rekord, o'tilgan dunyolar va to'liq aylanishlar.
 */
export function recordMulti(m, run) {
  if (run.mode !== 'multi') return { newBest: false, worlds: 0 };
  const d = Math.floor(run.distance || 0), seen = [...(run.visited || [])].filter((w) => WORLDS.includes(w));
  m.runs += 1; m.meters += d;
  for (const w of seen) if (!m.visited.includes(w)) m.visited.push(w);
  m.visited = WORLDS.filter((w) => m.visited.includes(w));
  let newBest = false;
  if (run.multi?.auto) {
    const passed = (run.region | 0);                           // portal orqali o'tilgan dunyolar soni
    if (d > m.tourBest) { m.tourBest = d; newBest = true; }
    m.tourWorlds = Math.max(m.tourWorlds, passed + 1);
    m.tours += Math.floor(passed / WORLDS.length);
  } else {
    const w = run.regions.key(0);
    if (d > (m.best[w] || 0)) { m.best[w] = d; newBest = true; }
  }
  return { newBest, worlds: Math.min(WORLDS.length, (run.region | 0) + 1) };
}
