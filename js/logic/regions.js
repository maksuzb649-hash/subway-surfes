import { CHUNK, speedAt } from '../config.js';
import { zoneAt } from './zones.js';

/**
 * O'zbekistonning 12 viloyati. Har 180 soniyalik (3 daqiqalik) faol o'yindan keyin keyingi viloyatga o'tiladi.
 * O'yin mantig'i masofada ishlaydi, shu sabab "180 soniya" oldindan masofaga aylantiriladi:
 * tezlik faqat masofaga bog'liq (speedAt), demak o'yinchi qachon qayerda bo'lishini aniq hisoblash mumkin.
 * Chegara har doim 40 metrlik bo'lak boshiga tushadi va metro (tunnel) ichida bo'lmaydi.
 */
export const REGIONS = ['samarqand', 'buxoro', 'xorazm', 'fargona', 'andijon', 'namangan', 'toshkent', 'jizzax', 'navoiy', 'qashqadaryo', 'surxondaryo', 'sirdaryo'];
export const REGION_SEC = 180;
const MIN_LEN = 6 * CHUNK;          // juda sekin yugurilganda ham viloyat kamida shuncha davom etadi

export class RegionClock {
  constructor(first = 0) {
    this.first = ((first % REGIONS.length) + REGIONS.length) % REGIONS.length;
    this.bounds = [0];               // bounds[k] — k-viloyat boshlanadigan masofa
    this.front = 0;                  // shu masofagacha javob berilgan: undan oldingi chegaralar endi o'zgarmaydi
    this.time = 0; this.s = 0;
  }

  sync(time, s) { this.time = time; this.s = s; }

  /** Hozirgi joydan `to` masofagacha yetib borish vaqti (o'yin soati bo'yicha) */
  eta(to) {
    let t = this.time, x = this.s;
    while (x < to) { const h = Math.min(5, to - x); t += h / speedAt(x + h / 2); x += h; }
    return t;
  }

  /** `to` masofagacha bo'lgan chegaralarni belgilaydi. Faqat oldinga qarab ishlaydi */
  plan(to) {
    for (;;) {
      const k = this.bounds.length, T = k * REGION_SEC;
      let b = Math.ceil(Math.max(this.front, this.s, this.bounds[k - 1] + MIN_LEN) / CHUNK) * CHUNK, found = false;
      for (; b <= to; b += CHUNK) if (this.eta(b) >= T) { found = true; break; }
      if (!found) { this.front = Math.max(this.front, to); return; }
      const z = zoneAt(b);
      if (z.biome === 'metro' && b > z.start) b = z.end;          // tunnel ichida emas: chiqishida almashadi
      this.bounds.push(b);
    }
  }

  /** s masofadagi viloyat tartib raqami (0, 1, 2 … — aylanib qaytsa ham o'sib boradi) */
  at(s) { const B = this.bounds; let k = B.length - 1; while (k > 0 && B[k] > s) k--; return k; }
  start(k) { return this.bounds[k]; }
  key(k) { return REGIONS[(this.first + k) % REGIONS.length]; }
  index(k) { return (this.first + k) % REGIONS.length; }
}
