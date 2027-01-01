import { MAX_UPGRADE, POWER_TYPES, ITEMS, HEROES } from '../config.js';
import { freshProgress, cleanProgress } from '../logic/progress.js';
import { freshMulti, cleanMulti } from '../multi/stats.js';
import { heroPrice, upgradeCost, itemPrice, subPlans, coinPacks, subTier, PERKS, eventEffects } from '../logic/economy.js';
import { freshRank, cleanRank, checkRanks, rankDaily, rankById } from '../logic/ranks.js';
import { freshAbil, cleanAbil, abilityCost, LEGACY, MAX_ABIL } from '../logic/abilities.js';
import { freshPrem, cleanPrem, buyProduct, equipProduct, grantProduct, outfitsOwned, PREMIUM_TRAILS } from '../logic/premium.js';

const KEY = 'toshkent-runner-v1';
const SAVE_V = 2;                                   // 2: Bola qo'shildi
const FREE = HEROES.filter((h) => h.cost === 0 && !h.premium).map((h) => h.id);
const fresh = () => ({
  v: SAVE_V, coins: 0, diamonds: 0, best: 0, bestScore: 0, hero: 'bola', heroes: [...FREE],
  sub: { tier: '', until: 0 }, subDay: '', granted: [],                // obuna, obunaning kunlik sovg'asi, olingan server mukofotlari
  upgrades: { magnet: 0, shield: 0, double: 0, jetpack: 0 },
  items: { heart: 1, boost: 0 },
  records: [], stats: { runs: 0, meters: 0, coins: 0, diamonds: 0 },
  settings: { sound: 0.8, music: 0.6, soundOn: true, musicOn: true, lang: guessLang(), vibrate: true, quality: 'auto', swipe: 1, fps: false, weather: true, voices: true },
  tutorial: false, prog: freshProgress(),
  multi: freshMulti(),                                                   // MULTIDUNYO natijalari
  abil: freshAbil(),                                                     // UPGRADE CENTER: 10 qobiliyat bosqichlari (0..10)
  rank: freshRank(),                                                     // ranklar, nishon, kiyilgan rank kiyimi
  prem: freshPrem(),                                                     // premium mahsulotlar va tanlanganlari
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
    f.diamonds = Math.floor(num(o.diamonds, 0, 0, 1e8));
    if (o.sub && (o.sub.tier === 'premium' || o.sub.tier === 'vip') && Number.isFinite(o.sub.until)) f.sub = { tier: o.sub.tier, until: num(o.sub.until, 0, 0, 9e15) };
    f.subDay = typeof o.subDay === 'string' ? o.subDay.slice(0, 10) : '';
    if (Array.isArray(o.granted)) f.granted = o.granted.filter((x) => Number.isInteger(x) && x > 0).slice(-300);
    const ids = HEROES.map((h) => h.id);
    if (Array.isArray(o.heroes)) f.heroes = [...new Set([...FREE, ...o.heroes.filter((h) => ids.includes(h))])];
    // Eski saqlanganlarda (v < 2) Bola bir marta tanlab qo'yiladi; keyin o'yinchi tanlagani qoladi
    if (f.heroes.includes(o.hero) && (o.v ?? 1) >= SAVE_V) f.hero = o.hero;
    for (const k of POWER_TYPES) f.upgrades[k] = Math.floor(num(o.upgrades?.[k], 0, 0, MAX_UPGRADE));
    for (const k in ITEMS) f.items[k] = Math.floor(num(o.items?.[k], f.items[k], 0, ITEMS[k].max));
    if (Array.isArray(o.records)) f.records = o.records.filter((r) => r && Number.isFinite(r.m)).map((r) => ({ m: Math.floor(num(r.m, 0)), c: Math.floor(num(r.c, 0)), p: Math.floor(num(r.p, 0)), t: num(r.t, 0, 0, 9e15), h: ids.includes(r.h) ? r.h : 'bola' })).sort((a, b) => b.m - a.m).slice(0, 10);
    for (const k of ['runs', 'meters', 'coins', 'diamonds']) f.stats[k] = Math.floor(num(o.stats?.[k], 0));
    const s = o.settings || {}; f.settings.sound = num(s.sound, 0.8, 0, 1); f.settings.music = num(s.music, 0.6, 0, 1); f.settings.swipe = num(s.swipe, 1, 0.5, 2);
    f.settings.vibrate = s.vibrate !== false; f.settings.fps = s.fps === true; if (['auto', 'low', 'medium', 'high'].includes(s.quality)) f.settings.quality = s.quality;
    f.settings.soundOn = s.soundOn !== false; f.settings.musicOn = s.musicOn !== false; if (LANG_IDS.includes(s.lang)) f.settings.lang = s.lang;
    f.settings.weather = s.weather !== false; f.settings.voices = s.voices !== false;
    f.prog = cleanProgress(o.prog);
    f.multi = cleanMulti(o.multi);
    // eski kuchaytirgichlar (0..5) yangi qobiliyatlarga bir marta ko'chiriladi (×2: davomiyligi aynan bir xil qoladi)
    f.abil = cleanAbil(o.abil, o.abil ? null : o.upgrades);
    for (const [k, id] of Object.entries(LEGACY)) f.upgrades[k] = Math.min(MAX_UPGRADE, Math.ceil(f.abil[id] / 2));
    f.rank = cleanRank(o.rank); f.prem = cleanPrem(o.prem);
    if (f.rank.outfit && !outfitsOwned(f).includes(f.rank.outfit)) f.rank.outfit = '';
    return f;
  }
  write() { try { this.store.setItem(KEY, JSON.stringify(this.data)); this.ok = true; } catch { this.ok = false; } }

  /** To'lov: currency — 'coins' yoki 'diamonds' */
  spend(n, currency = 'coins') { const k = currency === 'diamonds' ? 'diamonds' : 'coins'; if (!(n >= 0) || this.data[k] < n) return false; this.data[k] -= n; return true; }
  /** Narx admin panelidan (chegirma, valyuta, sotuvda bor-yo'qligi) — economy.js orqali */
  buyHero(id) {
    const h = HEROES.find((x) => x.id === id); if (!h || this.data.heroes.includes(id)) return false;
    const p = heroPrice(h); if (!p.enabled || !this.spend(p.cost, p.currency)) return false;
    this.data.heroes.push(id); this.data.hero = id; this.write(); return true;
  }
  selectHero(id) { if (!this.data.heroes.includes(id)) return false; this.data.hero = id; this.write(); return true; }
  buyUpgrade(k) { const l = this.data.upgrades[k], p = upgradeCost(k, l); if (!p || !(l < MAX_UPGRADE) || !this.spend(p.cost)) return false; this.data.upgrades[k]++; this.write(); return true; }
  /** UPGRADE CENTER: qobiliyatni bir bosqich oshirish (narx admin sozlamasi va tadbir chegirmasi bilan) */
  buyAbility(id, now = Date.now()) {
    const d = this.data, l = d.abil[id]; if (!(l >= 0 && l < MAX_ABIL)) return false;
    const p = abilityCost(id, l, eventEffects(now).discount); if (!p || !this.spend(p.cost)) return false;
    d.abil[id] = l + 1;
    const old = Object.entries(LEGACY).find(([, a]) => a === id)?.[0]; if (old) d.upgrades[old] = Math.min(MAX_UPGRADE, Math.ceil(d.abil[id] / 2));
    this.write(); return true;
  }
  /** Ochilgan ranklarni tekshiradi (mukofot shu yerda qo'shiladi): [{ id, coins, diamonds }] */
  checkRanks() { const got = checkRanks(this.data); if (got.length) this.write(); return got; }
  rankDaily(day, now = Date.now()) { const g = rankDaily(this.data, day, now); if (g) this.write(); return g; }
  setBadge(id) { const R0 = this.data.rank; if (!R0.own.includes(id)) return false; R0.badge = R0.badge === id ? '' : id; this.write(); return true; }
  /** Rank kiyimini kiyish (bir xil bo'lsa — yechish) */
  wearOutfit(id) { const R0 = this.data.rank; if (id && !outfitsOwned(this.data).includes(id)) return false; R0.outfit = R0.outfit === id ? '' : id; this.write(); return true; }
  seeRanks() { const R0 = this.data.rank, n = R0.seen.length; for (const id of R0.own) if (!R0.seen.includes(id)) R0.seen.push(id); if (R0.seen.length !== n) this.write(); }
  /** Premium: olmos/tangaga sotib olish, tanlash, admin/server bergan mahsulot */
  buyProduct(id, now = Date.now()) { const g = buyProduct(this.data, id, eventEffects(now).discount); if (g) this.write(); return g; }
  equipProduct(id) { const ok = equipProduct(this.data, id); if (ok) this.write(); return ok; }
  grantProduct(id) { const g = grantProduct(this.data, id); if (g) this.write(); return g; }
  hasRank(id) { return !!rankById(id) && this.data.rank.own.includes(id); }
  buyItem(k) { const p = itemPrice(k); if (!p || !p.enabled || this.data.items[k] >= p.max || !this.spend(p.cost)) return false; this.data.items[k]++; this.write(); return true; }
  /** Obuna (olmosga): bir xil tur faol bo'lsa — muddati uzayadi, boshqa tur — bugundan boshlanadi */
  buySub(planId, now = Date.now()) {
    const p = subPlans(now).find((x) => x.id === planId); if (!p || !p.enabled) return false;
    const cur = subTier(this.data.sub, now);
    if (cur === 'vip' && p.tier === 'premium') return false;                    // VIP faol paytida premium olinmaydi
    if (!this.spend(p.cost, 'diamonds')) return false;
    const from = cur === p.tier ? this.data.sub.until : now;
    this.data.sub = { tier: p.tier, until: from + p.days * 864e5 }; this.write(); return true;
  }
  /** Tanga paketi: olmos evaziga tanga */
  buyCoinPack(id, now = Date.now()) {
    const p = coinPacks(now).find((x) => x.id === id); if (!p || !this.spend(p.cost, 'diamonds')) return false;
    this.data.coins += p.coins; this.write(); return true;
  }
  /** Sovg'a (server mukofoti, obuna sovg'asi): manfiy bo'lmaydi */
  reward(coins = 0, diamonds = 0) {
    const d = this.data; d.coins = Math.max(0, d.coins + Math.round(coins)); d.diamonds = Math.max(0, d.diamonds + Math.round(diamonds));
    if (diamonds > 0) d.stats.diamonds += Math.round(diamonds);
  }
  /** Obunaning kunlik sovg'asi (kuniga bir marta): { tier, coins, diamonds } yoki null */
  subDaily(day, now = Date.now()) {
    const tier = subTier(this.data.sub, now); if (!tier || this.data.subDay === day) return null;
    const P = PERKS[tier]; this.data.subDay = day; this.reward(P.dailyCoins, P.dailyDiamonds); this.write();
    return { tier, coins: P.dailyCoins, diamonds: P.dailyDiamonds };
  }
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
  // olingan server mukofotlari ro'yxati saqlanib qoladi: o'chirib qayta boshlash ularni ikkinchi marta bermaydi
  // Premium (pulga olingan yoki admin bergan) ranklar va mahsulotlar ham saqlanib qoladi: ular akkauntga biriktirilgan
  reset() {
    const old = this.data, s = old.settings, g = old.granted;
    this.data = fresh(); this.data.settings = s; this.data.granted = g;
    this.data.rank.own = old.rank.own.filter((id) => rankById(id)?.tier === 'premium'); this.data.rank.rewarded = [...this.data.rank.own]; this.data.rank.seen = [...this.data.rank.own];
    this.data.prem.own = [...old.prem.own];
    this.data.heroes = [...new Set([...this.data.heroes, ...old.heroes.filter((h) => HEROES.find((x) => x.id === h)?.premium)])];
    this.data.prog.cos.own = old.prog.cos.own.filter((id) => PREMIUM_TRAILS.includes(id));
    this.write();
  }
}

/** localStorage yopiq bo'lgan joylar uchun vaqtinchalik xotira */
export function safeStore() {
  try { const s = window.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; } catch { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; }
}
