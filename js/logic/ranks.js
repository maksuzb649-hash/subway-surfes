// Ranklar: 1–9 o'yin davomida ochiladi (ketma-ket), 10 — OMNIPOTENT (eng qiyini), 11–25 — premium (sotib olinadi yoki
// admin beradi; oldingi rankni olish shart emas). Rank bir marta olinsa — akkauntga biriktiriladi va hech qachon yo'qolmaydi.
//
// Bonuslar (perks) qo'shilmaydi: bir nechta rank bo'lsa har bir bonusning eng kattasi ishlaydi va PERK_CAPS dan oshmaydi.
// Admin panelidan (server sozlamasi "ranks") shartlar, bonuslar, mukofotlar, premium narxlari va vaqtinchalik rank tadbirlari
// o'zgartiriladi — bu yerda har bir qiymat yana chegaraga tekshiriladi. DOM va Three.js'ga bog'liq emas — testlanadi.
import { ACHIEVEMENTS } from './progress.js';

/** Bonuslar: coin/score/xp/dur/luck/revive — foiz, shield — yugurish boshidagi qalqon (s), hit — bir yugurishdagi qo'shimcha
 *  "jon" (halokatdan bir marta saqlaydi), dailyCoins/dailyGems — kunlik sovg'a, world — MULTIDUNYO da har bir dunyo uchun tanga */
export const PERK_KEYS = ['coin', 'score', 'xp', 'dur', 'luck', 'revive', 'shield', 'hit', 'dailyCoins', 'dailyGems', 'world'];
/** Ranklar beradigan eng katta qiymat (admin ham bundan oshira olmaydi) */
export const PERK_CAPS = { coin: 30, score: 20, xp: 20, dur: 25, luck: 30, revive: 10, shield: 8, hit: 2, dailyCoins: 1000, dailyGems: 5, world: 150 };
/** Shart turlari (rankStats dagi kalitlar) va admin kiritishi mumkin bo'lgan eng katta maqsad */
export const COND_KEYS = { level: 99, meters: 1e8, best: 1e6, runs: 1e6, missions: 1e5, ach: ACHIEVEMENTS.length, coins: 1e9, worlds: 10, tour: 50, tours: 1000, abil: 100, score: 1e10, regions: 12, streak: 365 };

// c, c2 — kartochka ranglari; fx — kartochka animatsiyasi; price — premium narxi (so'm)
const R = (n, id, name, tier, c, c2, fx, o) => ({ n, id, name, tier, c, c2, fx, cond: [], reward: { coins: 0, diamonds: 0 }, perks: {}, price: 0, ...o });
export const RANKS = [
  R(1, 'diamond', 'DIAMOND', 'free', '#7fe3ff', '#e8fbff', 'shine', {
    cond: [['level', 3], ['meters', 2500], ['runs', 5]], reward: { coins: 500, diamonds: 0 }, perks: { coin: 3, xp: 3 } }),
  R(2, 'mythic', 'MYTHIC', 'free', '#3ddc97', '#b06cff', 'sway', {
    cond: [['level', 6], ['meters', 10000], ['missions', 6]], reward: { coins: 1000, diamonds: 0 }, perks: { coin: 5, xp: 5, luck: 5 } }),
  R(3, 'divine', 'DIVINE', 'free', '#ffe08a', '#fffdf2', 'halo', {
    cond: [['level', 10], ['best', 1500], ['worlds', 2]], reward: { coins: 2000, diamonds: 5 }, perks: { coin: 6, xp: 6, luck: 8, dur: 3 } }),
  R(4, 'celestial', 'CELESTIAL', 'free', '#8fb4ff', '#1b2a6b', 'twinkle', {
    cond: [['level', 15], ['meters', 40000], ['worlds', 4], ['ach', 5]], reward: { coins: 3000, diamonds: 10 },
    perks: { coin: 8, xp: 8, luck: 10, dur: 5, dailyCoins: 50 } }),
  R(5, 'immortal', 'IMMORTAL', 'free', '#ff8a3d', '#ffd23f', 'flame', {
    cond: [['level', 20], ['best', 3000], ['missions', 20], ['abil', 12]], reward: { coins: 5000, diamonds: 15 },
    perks: { coin: 10, xp: 10, luck: 12, dur: 6, dailyCoins: 80, revive: 3 } }),
  R(6, 'eternal', 'ETERNAL', 'free', '#2ec4b6', '#c08552', 'tick', {
    cond: [['level', 26], ['meters', 120000], ['worlds', 7], ['ach', 8]], reward: { coins: 7500, diamonds: 20 },
    perks: { coin: 12, xp: 12, luck: 14, dur: 8, dailyCoins: 120, revive: 4, score: 3 } }),
  R(7, 'transcendent', 'TRANSCENDENT', 'free', '#d27cff', '#ff9ecf', 'bloom', {
    cond: [['level', 33], ['best', 5000], ['tour', 3], ['missions', 40]], reward: { coins: 10000, diamonds: 30 },
    perks: { coin: 13, xp: 13, luck: 16, dur: 9, dailyCoins: 150, revive: 5, score: 5, world: 20 } }),
  R(8, 'supreme', 'SUPREME', 'free', '#ff4d5e', '#ffcf4a', 'royal', {
    cond: [['level', 40], ['meters', 300000], ['abil', 40], ['regions', 12], ['ach', 12]], reward: { coins: 15000, diamonds: 40 },
    perks: { coin: 14, xp: 14, luck: 18, dur: 10, dailyCoins: 200, revive: 6, score: 6, world: 30, shield: 3 } }),
  R(9, 'infinity', 'INFINITY', 'free', '#9d7bff', '#4de1ff', 'loop', {
    cond: [['level', 50], ['best', 8000], ['tour', 5], ['missions', 70], ['streak', 7]], reward: { coins: 20000, diamonds: 60 },
    perks: { coin: 15, xp: 15, luck: 20, dur: 12, dailyCoins: 250, revive: 7, score: 8, world: 40, shield: 4, dailyGems: 1 } }),
  R(10, 'omnipotent', 'OMNIPOTENT', 'omni', '#ffd166', '#7b2cff', 'cosmos', {
    cond: [['level', 65], ['meters', 1000000], ['best', 15000], ['tour', 6], ['abil', 100], ['ach', ACHIEVEMENTS.length]],
    reward: { coins: 50000, diamonds: 150 },
    perks: { coin: 18, xp: 18, luck: 22, dur: 15, dailyCoins: 300, revive: 8, score: 10, world: 60, shield: 6, dailyGems: 2, hit: 1 } }),
  R(11, 'absolute', 'ABSOLUTE', 'premium', '#f4f7ff', '#1a1c24', 'prism', { price: 15000, reward: { coins: 5000, diamonds: 20 },
    perks: { coin: 16, xp: 14, luck: 18, dur: 12, dailyCoins: 250, revive: 6, score: 8, world: 40, shield: 4, dailyGems: 1 } }),
  R(12, 'omniversal', 'OMNIVERSAL', 'premium', '#4aa8ff', '#ff9f43', 'orbit', { price: 20000, reward: { coins: 6000, diamonds: 25 },
    perks: { coin: 17, xp: 15, luck: 19, dur: 13, dailyCoins: 280, revive: 6, score: 9, world: 60, shield: 4, dailyGems: 1 } }),
  R(13, 'godlike', 'GODLIKE', 'premium', '#5cc8ff', '#ffffff', 'storm', { price: 25000, reward: { coins: 7000, diamonds: 30 },
    perks: { coin: 18, xp: 15, luck: 20, dur: 14, dailyCoins: 300, revive: 7, score: 10, world: 60, shield: 5, dailyGems: 1 } }),
  R(14, 'beyondInfinity', 'BEYOND INFINITY', 'premium', '#22e0ff', '#ff3dd6', 'portal', { price: 30000, reward: { coins: 8000, diamonds: 35 },
    perks: { coin: 19, xp: 16, luck: 21, dur: 15, dailyCoins: 320, revive: 7, score: 11, world: 70, shield: 5, dailyGems: 2 } }),
  R(15, 'unrivaled', 'UNRIVALED', 'premium', '#ffc93c', '#2bb673', 'laurel', { price: 35000, reward: { coins: 9000, diamonds: 40 },
    perks: { coin: 20, xp: 16, luck: 22, dur: 16, dailyCoins: 350, revive: 7, score: 12, world: 70, shield: 5, dailyGems: 2 } }),
  R(16, 'primordial', 'PRIMORDIAL', 'premium', '#a0713c', '#7cff6b', 'rune', { price: 45000, reward: { coins: 10000, diamonds: 45 },
    perks: { coin: 21, xp: 17, luck: 23, dur: 17, dailyCoins: 380, revive: 8, score: 13, world: 80, shield: 5, dailyGems: 2 } }),
  R(17, 'almighty', 'ALMIGHTY', 'premium', '#9aa4b5', '#d7263d', 'quake', { price: 55000, reward: { coins: 12000, diamonds: 50 },
    perks: { coin: 22, xp: 17, luck: 24, dur: 18, dailyCoins: 420, revive: 8, score: 14, world: 90, shield: 6, dailyGems: 2, hit: 1 } }),
  R(18, 'supremeEternal', 'SUPREME ETERNAL', 'premium', '#2fbf71', '#ffd166', 'silk', { price: 65000, reward: { coins: 14000, diamonds: 55 },
    perks: { coin: 23, xp: 18, luck: 25, dur: 19, dailyCoins: 460, revive: 8, score: 15, world: 90, shield: 6, dailyGems: 3, hit: 1 } }),
  R(19, 'transcendence', 'TRANSCENDENCE', 'premium', '#e9f6ff', '#79c7ff', 'radiant', { price: 75000, reward: { coins: 16000, diamonds: 60 },
    perks: { coin: 24, xp: 18, luck: 26, dur: 20, dailyCoins: 500, revive: 9, score: 16, world: 100, shield: 6, dailyGems: 3, hit: 1 } }),
  R(20, 'absoluteInfinity', 'ABSOLUTE INFINITY', 'premium', '#ff5fa2', '#5ff0ff', 'fractal', { price: 90000, reward: { coins: 18000, diamonds: 70 },
    perks: { coin: 25, xp: 19, luck: 27, dur: 21, dailyCoins: 550, revive: 9, score: 17, world: 110, shield: 7, dailyGems: 3, hit: 1 } }),
  R(21, 'creator', 'CREATOR', 'premium', '#fff1c1', '#8a5cff', 'forge', { price: 110000, reward: { coins: 20000, diamonds: 80 },
    perks: { coin: 26, xp: 19, luck: 28, dur: 22, dailyCoins: 600, revive: 9, score: 18, world: 120, shield: 7, dailyGems: 4, hit: 1 } }),
  R(22, 'theOne', 'THE ONE', 'premium', '#d4af37', '#0b0b12', 'sigil', { price: 130000, reward: { coins: 22000, diamonds: 90 },
    perks: { coin: 27, xp: 20, luck: 28, dur: 23, dailyCoins: 700, revive: 10, score: 18, world: 130, shield: 7, dailyGems: 4, hit: 2 } }),
  R(23, 'boundless', 'BOUNDLESS', 'premium', '#7fd1ff', '#ffffff', 'wind', { price: 150000, reward: { coins: 25000, diamonds: 100 },
    perks: { coin: 28, xp: 20, luck: 29, dur: 24, dailyCoins: 800, revive: 10, score: 19, world: 140, shield: 8, dailyGems: 4, hit: 2 } }),
  R(24, 'genesis', 'GENESIS', 'premium', '#8cff7a', '#ffe9a8', 'sprout', { price: 175000, reward: { coins: 28000, diamonds: 120 },
    perks: { coin: 29, xp: 20, luck: 30, dur: 25, dailyCoins: 900, revive: 10, score: 20, world: 150, shield: 8, dailyGems: 5, hit: 2 } }),
  R(25, 'overlord', 'OVERLORD', 'premium', '#ff2e4d', '#120810', 'eclipse', { price: 199000, reward: { coins: 30000, diamonds: 150 },
    perks: { coin: 30, xp: 20, luck: 30, dur: 25, dailyCoins: 1000, revive: 10, score: 20, world: 150, shield: 8, dailyGems: 5, hit: 2 } }),
];
export const RANK_IDS = RANKS.map((r) => r.id);
export const rankById = (id) => RANKS.find((r) => r.id === id) || null;
export const isPremium = (r) => r?.tier === 'premium';
const FREE = RANKS.filter((r) => !isPremium(r));

// ---------- Admin sozlamasi (server "ranks" bo'limi) ----------
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d);
const int = (v, lo, hi, d) => { const x = num(v, lo, hi, null); return x === null || x !== Math.floor(x) ? d : x; };
/** Hozirgi (admin o'zgartirgan) qiymatlar. Yo'q bo'lsa — yuqoridagi asl qiymat */
const RC = { ranks: {}, events: [] };
export const rankConfig = () => RC;

/** Rank shartlari: [[tur, maqsad], ...] */
export function rankCond(r) {
  const o = RC.ranks[r.id]?.cond;
  return r.cond.map(([k, goal]) => [k, int(o?.[k], 1, COND_KEYS[k], goal)]);
}
export function rankPerk(r, k) { return Math.min(PERK_CAPS[k], num(RC.ranks[r.id]?.perks?.[k], 0, PERK_CAPS[k], r.perks[k] || 0)); }
export function rankPerks1(r) { return Object.fromEntries(PERK_KEYS.map((k) => [k, rankPerk(r, k)]).filter(([, v]) => v > 0)); }
export function rankReward(r) {
  const o = RC.ranks[r.id]?.reward;
  return { coins: int(o?.coins, 0, 1e6, r.reward.coins), diamonds: int(o?.diamonds, 0, 1e5, r.reward.diamonds) };
}
/** Premium narxi: { base, cost, discount, currency: 'som' | 'diamonds', enabled } */
export function rankPrice(r) {
  if (!isPremium(r)) return null;
  const o = RC.ranks[r.id] || {}, diamonds = o.currency === 'diamonds';
  const base = diamonds ? int(o.cost, 1, 1e5, null) : int(o.price, 1000, 1e8, r.price);
  if (base === null) return { base: r.price, cost: r.price, discount: 0, currency: 'som', enabled: o.enabled !== false };
  const disc = int(o.discount, 0, 90, 0);
  return { base, cost: Math.max(0, Math.round(base * (100 - disc) / 100)), discount: disc, currency: diamonds ? 'diamonds' : 'som', enabled: o.enabled !== false };
}

/** Vaqtinchalik rank tadbiri: tadbir davomida hamma o'yinchi shu rank bonuslarini oladi (rank o'zi berilmaydi) */
export function activeRankEvents(now = Date.now()) { return RC.events.filter((e) => e.from <= now && e.to > now); }

export function applyRanksConfig(v) {
  v = isObj(v) ? v : {};
  RC.ranks = {};
  const src = isObj(v.ranks) ? v.ranks : {};
  for (const r of RANKS) {
    const o = src[r.id]; if (!isObj(o)) continue;
    RC.ranks[r.id] = { cond: isObj(o.cond) ? o.cond : undefined, perks: isObj(o.perks) ? o.perks : undefined, reward: isObj(o.reward) ? o.reward : undefined,
      price: o.price, cost: o.cost, currency: o.currency, discount: o.discount, enabled: o.enabled === false ? false : undefined };
  }
  RC.events = (Array.isArray(v.events) ? v.events : []).filter(isObj).map((e) => ({
    id: String(e.id || '').slice(0, 24), rank: e.rank, title: String(e.title || '').slice(0, 60), from: Date.parse(e.from), to: Date.parse(e.to),
  })).filter((e) => rankById(e.rank) && Number.isFinite(e.from) && Number.isFinite(e.to) && e.to > e.from).slice(0, 10);
}

// ---------- Saqlanadigan holat (save.data.rank) ----------
/** own — olingan ranklar (o'yinda ochilgan, sotib olingan yoki admin bergan), rewarded — mukofoti berilganlar,
 *  seen — o'yinchiga ko'rsatilganlar (yangi rank xabari bir marta), badge — profildagi nishon, outfit — kiyilgan rank kiyimi,
 *  day — rank kunlik sovg'asi berilgan kun */
export const freshRank = () => ({ own: [], rewarded: [], seen: [], badge: '', outfit: '', day: '' });
export function cleanRank(o) {
  const f = freshRank(); if (!isObj(o)) return f;
  const ids = (a) => (Array.isArray(a) ? RANK_IDS.filter((id) => a.includes(id)) : []);
  f.own = ids(o.own); f.rewarded = ids(o.rewarded); f.seen = ids(o.seen);
  if (f.own.includes(o.badge)) f.badge = o.badge;
  if (typeof o.outfit === 'string' && o.outfit.length <= 30) f.outfit = o.outfit;      // kiyim mavjudligi kiyimlar ro'yxatida tekshiriladi
  f.day = typeof o.day === 'string' ? o.day.slice(0, 10) : '';
  return f;
}

// ---------- Progress va ochilish ----------
/** Shartlar uchun qiymatlar. d — save.data */
export function rankStats(d) {
  const p = d.prog, m = d.multi || {};
  return {
    level: p.level, meters: Math.floor(p.life.meters), best: d.best, runs: p.life.runs, missions: p.life.missions, ach: p.ach.length,
    coins: Math.floor(p.life.coins), worlds: (m.visited || []).length, tour: m.tourWorlds || 0, tours: m.tours || 0,
    abil: Object.values(d.abil || {}).reduce((s, x) => s + (x | 0), 0), score: d.bestScore, regions: p.regions.length, streak: p.daily.best,
  };
}
/** Rank holati: { r, own, open (ochish mumkin: oldingisi bor), conds: [{ key, v, goal, done }], k (0..1) } */
export function rankState(d, r, stats = rankStats(d)) {
  const own = d.rank.own.includes(r.id);
  if (isPremium(r)) return { r, own, open: true, conds: [], k: own ? 1 : 0 };
  const conds = rankCond(r).map(([key, goal]) => ({ key, v: stats[key] || 0, goal, done: (stats[key] || 0) >= goal }));
  const prev = FREE[FREE.indexOf(r) - 1], open = !prev || d.rank.own.includes(prev.id);
  const k = own ? 1 : conds.reduce((s, c) => s + Math.min(1, c.v / c.goal), 0) / conds.length;
  return { r, own, open, conds, k };
}

/** Bajarilgan ranklarni ochadi (ketma-ket) va mukofotini beradi. Qaytaradi: [{ id, coins, diamonds }] — yangi ochilganlar */
export function checkRanks(d) {
  const out = [], stats = rankStats(d);
  for (const r of FREE) {
    if (d.rank.own.includes(r.id)) continue;
    const s = rankState(d, r, stats);
    if (!s.open || !s.conds.every((c) => c.done)) break;
    out.push(addRank(d, r.id));
  }
  return out;
}
/** Rankni akkauntga qo'shadi (o'yinda ochilganda, sotib olinganda yoki admin berganda). Mukofot faqat bir marta */
export function addRank(d, id) {
  const r = rankById(id); if (!r) return null;
  const R0 = d.rank; if (!R0.own.includes(id)) R0.own.push(id);
  R0.own = RANK_IDS.filter((x) => R0.own.includes(x));
  let gift = { coins: 0, diamonds: 0 };
  if (!R0.rewarded.includes(id)) {
    R0.rewarded.push(id); gift = rankReward(r);
    d.coins = Math.max(0, d.coins + gift.coins); d.diamonds = Math.max(0, d.diamonds + gift.diamonds);
    if (gift.diamonds > 0 && d.stats) d.stats.diamonds += gift.diamonds;
  }
  return { id, ...gift };
}

/** Eng yuqori rank (raqami bo'yicha) yoki null */
export function topRank(d) { let best = null; for (const id of d.rank.own) { const r = rankById(id); if (r && (!best || r.n > best.n)) best = r; } return best; }
/** Profil nishoni: tanlangani, bo'lmasa eng yuqorisi */
export function badgeRank(d) { return (d.rank.badge && d.rank.own.includes(d.rank.badge) && rankById(d.rank.badge)) || topRank(d); }
/** Hali ko'rsatilmagan yangi ranklar */
export function unseenRanks(d) { return d.rank.own.filter((id) => !d.rank.seen.includes(id)); }

/** Ranklar beradigan bonuslar: egalik qilinganlar + faol tadbir rankining bonuslari. Har biri — eng kattasi, chegarada */
export function rankPerks(d, now = Date.now()) {
  const out = Object.fromEntries(PERK_KEYS.map((k) => [k, 0]));
  const ids = new Set([...d.rank.own, ...activeRankEvents(now).map((e) => e.rank)]);
  for (const id of ids) { const r = rankById(id); if (r) for (const k of PERK_KEYS) out[k] = Math.max(out[k], rankPerk(r, k)); }
  return out;
}

/** Rankning kunlik sovg'asi (kuniga bir marta): { coins, diamonds } yoki null */
export function rankDaily(d, day, now = Date.now()) {
  if (d.rank.day === day) return null;
  const P = rankPerks(d, now); if (!(P.dailyCoins > 0 || P.dailyGems > 0)) return null;
  d.rank.day = day; d.coins += P.dailyCoins; d.diamonds += P.dailyGems; if (P.dailyGems > 0 && d.stats) d.stats.diamonds += P.dailyGems;
  return { coins: P.dailyCoins, diamonds: P.dailyGems };
}
