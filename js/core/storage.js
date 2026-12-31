import { MAX_UPGRADE, POWER_TYPES, UPGRADE_COST, ITEMS, HEROES } from '../config.js';
import { freshProgress, cleanProgress } from '../logic/progress.js';

const KEY = 'toshkent-runner-v1';
const SAVE_V = 2;                                   // 2: Bola qo'shildi
const FREE = HEROES.filter((h) => h.cost === 0).map((h) => h.id);
const fresh = () => ({
  v: SAVE_V, coins: 0, best: 0, bestScore: 0, hero: 'bola', heroes: [...FREE],
  upgrades: { magnet: 0, shield: 0, double: 0, jetpack: 0 },
  items: { heart: 1, boost: 0 },
  records: [], stats: { runs: 0, meters: 0, coins: 0 },
  settings: { sound: 0.8, music: 0.6, soundOn: true, musicOn: true, lang: guessLang(), vibrate: true, quality: 'auto', swipe: 1, fps: false, weather: true, voices: true },
  tutorial: false, prog: freshProgress(),
});
const num = (v, d, lo = 0, hi = 1e9) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export const LANG_IDS = ['uz', 'en', 'ru'];
/** O'yin o'zbekcha ochiladi; boshqa tilni sozlamalarda tanlash mumkin va u saqlanib qoladi */
const guessLang = () => 'uz';

/** Yutuqlar telefon xotirasida saqlanadi. Xotira yopiq bo'lsa ham o'yin ishlayveradi. */
export class Save {
  constructor(store) {
    this.store = store; this.ok = true;
    this.data = this.clean(this.read());
  }
  read() { try { return JSON.parse(this.store.getItem(KEY)) || {}; } catch { this.ok = false; return {}; } }

  /** Buzilgan yoki eski yozuvlarni to'g'rilaydi */
  clean(d) {
    const f = fresh(), o = d && typeof d === 'object' ? d : {};
    f.coins = Math.floor(num(o.coins, 0)); f.best = Math.floor(num(o.best, 0)); f.bestScore = Math.floor(num(o.bestScore, 0)); f.tutorial = o.tutorial === true;
    const ids = HEROES.map((h) => h.id);
    if (Array.isArray(o.heroes)) f.heroes = [...new Set([...FREE, ...o.heroes.filter((h) => ids.includes(h))])];
    // Eski saqlanganlarda (v < 2) Bola bir marta tanlab qo'yiladi; keyin o'yinchi tanlagani qoladi
    if (f.heroes.includes(o.hero) && (o.v ?? 1) >= SAVE_V) f.hero = o.hero;
    for (const k of POWER_TYPES) f.upgrades[k] = Math.floor(num(o.upgrades?.[k], 0, 0, MAX_UPGRADE));
    for (const k in ITEMS) f.items[k] = Math.floor(num(o.items?.[k], f.items[k], 0, ITEMS[k].max));
    if (Array.isArray(o.records)) f.records = o.records.filter((r) => r && Number.isFinite(r.m)).map((r) => ({ m: Math.floor(num(r.m, 0)), c: Math.floor(num(r.c, 0)), p: Math.floor(num(r.p, 0)), t: num(r.t, 0, 0, 9e15), h: ids.includes(r.h) ? r.h : 'bola' })).sort((a, b) => b.m - a.m).slice(0, 10);
    for (const k of ['runs', 'meters', 'coins']) f.stats[k] = Math.floor(num(o.stats?.[k], 0));
    const s = o.settings || {}; f.settings.sound = num(s.sound, 0.8, 0, 1); f.settings.music = num(s.music, 0.6, 0, 1); f.settings.swipe = num(s.swipe, 1, 0.5, 2);
    f.settings.vibrate = s.vibrate !== false; f.settings.fps = s.fps === true; if (['auto', 'low', 'medium', 'high'].includes(s.quality)) f.settings.quality = s.quality;
    f.settings.soundOn = s.soundOn !== false; f.settings.musicOn = s.musicOn !== false; if (LANG_IDS.includes(s.lang)) f.settings.lang = s.lang;
    f.settings.weather = s.weather !== false; f.settings.voices = s.voices !== false;
    f.prog = cleanProgress(o.prog);
    return f;
  }
  write() { try { this.store.setItem(KEY, JSON.stringify(this.data)); this.ok = true; } catch { this.ok = false; } }

  spend(n) { if (this.data.coins < n) return false; this.data.coins -= n; return true; }
  buyHero(id) { const h = HEROES.find((x) => x.id === id); if (!h || this.data.heroes.includes(id) || !this.spend(h.cost)) return false; this.data.heroes.push(id); this.data.hero = id; this.write(); return true; }
  selectHero(id) { if (!this.data.heroes.includes(id)) return false; this.data.hero = id; this.write(); return true; }
  buyUpgrade(k) { const l = this.data.upgrades[k]; if (!(l < MAX_UPGRADE) || !this.spend(UPGRADE_COST[l])) return false; this.data.upgrades[k]++; this.write(); return true; }
  buyItem(k) { const it = ITEMS[k]; if (!it || this.data.items[k] >= it.max || !this.spend(it.cost)) return false; this.data.items[k]++; this.write(); return true; }
  useItem(k) { if (!(this.data.items[k] > 0)) return false; this.data.items[k]--; this.write(); return true; }

  /** Yugurish natijasini yozadi: { best: masofa rekordi, bestScore: ochko rekordi } */
  finish(meters, coins, now, points = 0) {
    const d = this.data, isBest = meters > d.best, isBestScore = points > d.bestScore;
    d.coins += coins; d.stats.runs++; d.stats.meters += meters; d.stats.coins += coins; d.tutorial = true;
    if (isBest) d.best = meters;
    if (isBestScore) d.bestScore = points;
    if (meters > 0) { d.records.push({ m: meters, c: coins, p: points, t: now, h: d.hero }); d.records.sort((a, b) => b.m - a.m); d.records.length = Math.min(10, d.records.length); }
    this.write(); return { best: isBest, bestScore: isBestScore };
  }
  reset() { const s = this.data.settings; this.data = fresh(); this.data.settings = s; this.write(); }
}

/** localStorage yopiq bo'lgan joylar uchun vaqtinchalik xotira */
export function safeStore() {
  try { const s = window.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; } catch { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; }
}
