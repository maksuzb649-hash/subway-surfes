// O'yin iqtisodi: tangalar va olmoslar, narxlar (asl narx → admin belgilagan narx → chegirma), VIP va premium obunalar,
// tanga paketlari (olmosga), tadbirlar va serverdan keladigan o'yin sozlamalari. DOM'ga bog'liq emas — testlanadi.
//
// Server sozlamasi (tr_config) kelganda applyConfig() chaqiriladi: har bir qiymat bu yerda ham chegaraga tekshiriladi
// (server tekshiruvidan tashqari), noma'lum maydonlar e'tiborsiz qoldiriladi. Bo'lim yo'q bo'lsa — asl qiymat tiklanadi.
import { HEROES, ITEMS, UPGRADE_COST, MAX_UPGRADE, POWER_TYPES, POWERS, PHYS } from '../config.js';
import { MISSIONS, ACHIEVEMENTS, DAILY, COSMETICS, REWARD } from './progress.js';
import { applyRanksConfig } from './ranks.js';
import { applyAbilitiesConfig } from './abilities.js';
import { applyPremiumConfig } from './premium.js';

// ---------- Asl katalog ----------
/** Obunalar (olmosga olinadi): tier — premium yoki vip, days — necha kun */
export const SUB_PLANS = [
  { id: 'premium7', tier: 'premium', days: 7, cost: 30 },
  { id: 'premium30', tier: 'premium', days: 30, cost: 100 },
  { id: 'vip7', tier: 'vip', days: 7, cost: 60 },
  { id: 'vip30', tier: 'vip', days: 30, cost: 200 },
];
/** Obuna imtiyozlari: yugurishdagi tangalar ko'paytmasi va har kuni beriladigan sovg'a */
export const PERKS = { premium: { coinMul: 1.5, dailyCoins: 200, dailyDiamonds: 0 }, vip: { coinMul: 2, dailyCoins: 400, dailyDiamonds: 2 } };
/** Tanga paketlari: olmos evaziga tanga */
export const COIN_PACKS = [{ id: 'cp1', diamonds: 10, coins: 1000 }, { id: 'cp2', diamonds: 45, coins: 5000 }, { id: 'cp3', diamonds: 80, coins: 10000 }];
/** Olmos paketlari (haqiqiy pulga, so'm). To'lov tizimi ulanmaguncha o'yinchiga ko'rsatilmaydi */
export const DIAMOND_PACKS = [{ id: 'dp1', diamonds: 50, price: 9000 }, { id: 'dp2', diamonds: 150, price: 24000 }, { id: 'dp3', diamonds: 400, price: 59000 }];
/** Umumiy iqtisod: tangalar ko'paytmasi, yo'ldagi har bir javohir necha olmos, kunlik sinov olmosi, yangi o'yinchi sovg'asi */
export const ECONOMY = { coinMul: 1, gemDiamonds: 1, dailyDiamonds: 2, welcomeCoins: 0, welcomeDiamonds: 0 };
export const SHOP_TABS = ['powers', 'heroes', 'style', 'items', 'coins', 'vip'];
/** Boshlang'ich (bepul) qahramonlar — har doim ochiq, narxi o'zgartirilmaydi */
export const FREE_HEROES = HEROES.filter((h) => h.cost === 0 && !h.premium).map((h) => h.id);

const clone = (o) => JSON.parse(JSON.stringify(o));
/** Asl qiymatlar: admin panelida "asl narx" sifatida ko'rsatiladi va sozlama olib tashlansa shular tiklanadi */
export const DEFAULTS = Object.freeze({
  heroes: Object.fromEntries(HEROES.filter((h) => !h.premium).map((h) => [h.id, h.cost])),
  upgrades: [...UPGRADE_COST],
  items: Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, { cost: v.cost, max: v.max }])),
  cosmetics: Object.fromEntries(COSMETICS.filter((c) => c.cost).map((c) => [c.id, c.cost])),
  subs: Object.fromEntries(SUB_PLANS.map((p) => [p.id, p.cost])),
  coinPacks: clone(COIN_PACKS), diamondPacks: clone(DIAMOND_PACKS),
  missions: Object.fromEntries(MISSIONS.map((m) => [m.id, { coins: m.coins, xp: m.xp }])),
  achievements: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a.coins])),
  daily: { coins: DAILY.coins },
  powers: Object.fromEntries(POWER_TYPES.map((k) => [k, { base: POWERS[k].base, per: POWERS[k].per }])),
  speed: { start: PHYS.speedStart, max: PHYS.speedMax, ramp: PHYS.speedRamp },
  economy: { ...ECONOMY }, perks: clone(PERKS),
});

// ---------- Hozirgi (serverdan kelgan) holat ----------
const L = { heroes: {}, upgrades: {}, items: {}, cosmetics: {}, subs: {}, coinPacks: null, diamondPacks: null, tabs: {}, events: [], notice: null, ads: [], payments: false, version: 0 };
export const live = () => L;

const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
/** Son: chegarada bo'lsa — o'zi, aks holda d */
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d);
const int = (v, lo, hi, d) => { const n = num(v, lo, hi, null); return n === null || n !== Math.floor(n) ? d : n; };
const disc = (v) => int(v, 0, 90, 0);

// ---------- Narxlar ----------
export const applyDiscount = (base, d) => Math.max(0, Math.round(base * (100 - d) / 100));
/** Umumiy chegirma: mahsulotning o'z chegirmasi va faol tadbir chegirmasi birga (ko'pi bilan 90%) */
export function totalDiscount(own, now = Date.now()) {
  const k = (1 - disc(own) / 100) * (1 - eventEffects(now).discount / 100);
  return Math.min(90, Math.round((1 - k) * 100));
}
function price(base, o, currency, now) {
  const d = totalDiscount(o?.discount, now);
  return { base, cost: applyDiscount(base, d), discount: d, currency, enabled: o?.enabled !== false };
}
/** Qahramon narxi: { base, cost, discount, currency: 'coins'|'diamonds', enabled } */
export function heroPrice(h, now) {
  if (FREE_HEROES.includes(h.id)) return { base: 0, cost: 0, discount: 0, currency: 'coins', enabled: true };
  if (h.premium) return { base: 0, cost: 0, discount: 0, currency: 'coins', enabled: false };      // faqat PREMIUM SHOP orqali
  const o = L.heroes[h.id] || {};
  return price(int(o.cost, 0, 1e6, h.cost), o, o.currency === 'diamonds' ? 'diamonds' : 'coins', now);
}
/** Kuchaytirgich darajasini oshirish narxi (null — eng yuqori daraja yoki sotuv o'chirilgan) */
export function upgradeCost(k, level, now) {
  const o = L.upgrades[k] || {};
  if (o.enabled === false || !(level < MAX_UPGRADE)) return null;
  const costs = Array.isArray(o.costs) && o.costs.length === MAX_UPGRADE && o.costs.every((c) => int(c, 0, 1e6, null) !== null) ? o.costs : UPGRADE_COST;
  return price(costs[level], o, 'coins', now);
}
export const upgradeEnabled = (k) => L.upgrades[k]?.enabled !== false;
/** Bir martalik buyum (yurak, tezlashtirgich): narx va ko'pi bilan nechta */
export function itemPrice(k, now) {
  const o = L.items[k] || {}, d = DEFAULTS.items[k]; if (!d) return null;
  return { ...price(int(o.cost, 0, 1e6, d.cost), o, 'coins', now), max: int(o.max, 1, 99, d.max) };
}
/** Aksessuar (skin) narxi — faqat sotiladiganlari uchun (daraja yoki yutuq bilan ochiladiganlari — null) */
export function cosmeticPrice(id, now) {
  const c = COSMETICS.find((x) => x.id === id); if (!c || !c.cost) return null;
  const o = L.cosmetics[id] || {};
  return price(int(o.cost, 0, 1e6, c.cost), o, 'coins', now);
}
/** Obunalar (narxi olmosda) */
export function subPlans(now) {
  return SUB_PLANS.map((p) => { const o = L.subs[p.id] || {}; return { ...p, ...price(int(o.cost, 0, 1e5, p.cost), o, 'diamonds', now) }; });
}
/** Tanga paketlari (olmosga): faqat yoqilganlari */
export function coinPacks(now) {
  return (L.coinPacks || COIN_PACKS).map((p) => ({ ...p, ...price(p.diamonds, p, 'diamonds', now) })).filter((p) => p.enabled);
}
/** Olmos paketlari (haqiqiy pulga): to'lov tizimi ulanmaguncha bo'sh */
export function diamondPacks() {
  return L.payments ? (L.diamondPacks || DIAMOND_PACKS).filter((p) => p.enabled !== false).map((p) => ({ ...p, cost: applyDiscount(p.price, disc(p.discount)) })) : [];
}
export const tabEnabled = (k) => L.tabs[k] !== false;

// ---------- Tadbirlar ----------
export function activeEvents(now = Date.now()) {
  return L.events.filter((e) => e.from <= now && e.to > now);
}
/** Faol tadbirlar ta'siri: tangalar va olmoslar ko'paytmasi, do'kon chegirmasi (bir nechta bo'lsa — eng kattasi) */
export function eventEffects(now = Date.now()) {
  let coin = 1, diamond = 1, discount = 0;
  for (const e of activeEvents(now)) { coin = Math.max(coin, e.coinMul); diamond = Math.max(diamond, e.diamondMul); discount = Math.max(discount, e.discount); }
  return { coin, diamond, discount };
}

// ---------- Obuna va yugurish mukofoti ----------
/** Faol obuna turi yoki null: sub — { tier, until (ms) } */
export const subTier = (sub, now = Date.now()) => (sub && (sub.tier === 'premium' || sub.tier === 'vip') && sub.until > now ? sub.tier : null);
/**
 * Yugurish yakunidagi qo'shimcha mukofot: tangalar ko'paytmasi (iqtisod × tadbir × obuna) va javohirlardan olmos.
 * Qaytaradi: { coins: qo'shimcha tanga (manfiy bo'lishi ham mumkin), diamonds, parts: [{ key, mul }] }
 */
export function runBonus(coins, gems, sub, now = Date.now(), boostPct = 0) {
  const ev = eventEffects(now), tier = subTier(sub, now), parts = [];
  if (ECONOMY.coinMul !== 1) parts.push({ key: 'economy', mul: ECONOMY.coinMul });
  if (boostPct > 0) parts.push({ key: 'boost', mul: 1 + boostPct / 100 });      // qobiliyat (COIN BOOST) + rank bonusi
  if (ev.coin > 1) parts.push({ key: 'event', mul: ev.coin });
  if (tier && PERKS[tier].coinMul > 1) parts.push({ key: tier, mul: PERKS[tier].coinMul });
  const mul = parts.reduce((m, p) => m * p.mul, 1);
  return { coins: Math.round(coins * mul) - coins, diamonds: Math.round(gems * ECONOMY.gemDiamonds * ev.diamond), parts };
}

// ---------- Server sozlamasini qo'llash ----------
function applyPrices(p) {
  p = isObj(p) ? p : {};
  const pick = (src, ok, max) => {
    const out = {}; if (!isObj(src)) return out;
    for (const [k, v] of Object.entries(src)) if (ok(k) && isObj(v)) out[k] = { cost: int(v.cost, 0, max, undefined), enabled: v.enabled === false ? false : undefined, discount: disc(v.discount), currency: v.currency === 'diamonds' ? 'diamonds' : undefined, max: int(v.max, 1, 99, undefined), costs: Array.isArray(v.costs) ? v.costs : undefined };
    return out;
  };
  L.heroes = pick(p.heroes, (k) => HEROES.some((h) => h.id === k && !h.premium) && !FREE_HEROES.includes(k), 1e6);
  L.upgrades = pick(p.upgrades, (k) => POWER_TYPES.includes(k), 1e6);
  L.items = pick(p.items, (k) => k in ITEMS, 1e6);
  L.cosmetics = pick(p.cosmetics, (k) => COSMETICS.some((c) => c.id === k && c.cost), 1e6);
  L.subs = pick(p.subs, (k) => SUB_PLANS.some((s) => s.id === k), 1e5);
  const packs = (arr, re, fields) => (Array.isArray(arr) ? arr.slice(0, 6).filter((x) => isObj(x) && re.test(x.id || '')).map((x) => {
    const o = { id: x.id, enabled: x.enabled !== false, discount: disc(x.discount) };
    for (const [f, lo, hi] of fields) { o[f] = int(x[f], lo, hi, null); if (o[f] === null) return null; }
    return o;
  }).filter(Boolean) : null);
  L.coinPacks = packs(p.coinPacks, /^cp\d{1,2}$/, [['diamonds', 1, 1e5], ['coins', 1, 1e7]]);
  L.diamondPacks = packs(p.diamondPacks, /^dp\d{1,2}$/, [['diamonds', 1, 1e5], ['price', 100, 1e7]]);
}
function applyEconomy(e) {
  e = isObj(e) ? e : {}; const D = DEFAULTS.economy;
  ECONOMY.coinMul = num(e.coinMul, 0.5, 5, D.coinMul); ECONOMY.gemDiamonds = int(e.gemDiamonds, 0, 10, D.gemDiamonds);
  ECONOMY.dailyDiamonds = int(e.dailyDiamonds, 0, 100, D.dailyDiamonds);
  ECONOMY.welcomeCoins = int(e.welcomeCoins, 0, 1e5, D.welcomeCoins); ECONOMY.welcomeDiamonds = int(e.welcomeDiamonds, 0, 1000, D.welcomeDiamonds);
  for (const t of ['premium', 'vip']) {
    const o = isObj(e.perks?.[t]) ? e.perks[t] : {}, d = DEFAULTS.perks[t];
    PERKS[t] = { coinMul: num(o.coinMul, 1, 5, d.coinMul), dailyCoins: int(o.dailyCoins, 0, 1e5, d.dailyCoins), dailyDiamonds: int(o.dailyDiamonds, 0, 1000, d.dailyDiamonds) };
  }
}
function applyMissions(m) {
  m = isObj(m) ? m : {}; const list = isObj(m.list) ? m.list : {};
  REWARD.mission = num(m.rewardMul, 0, 10, 1); REWARD.ach = num(m.achMul, 0, 10, 1); REWARD.level = num(m.levelMul, 0, 10, 1);
  DAILY.coins = int(m.dailyCoins, 0, 1e5, DEFAULTS.daily.coins);
  for (const x of MISSIONS) {
    const o = isObj(list[x.id]) ? list[x.id] : {}, d = DEFAULTS.missions[x.id];
    x.coins = int(o.coins, 0, 1e5, d.coins); x.xp = int(o.xp, 0, 1e5, d.xp); x.off = o.enabled === false;
  }
  if (MISSIONS.filter((x) => !x.off).length < 3) for (const x of MISSIONS) x.off = false;     // uchta joyga yetadigan missiya qoladi
  for (const a of ACHIEVEMENTS) a.coins = Math.round(DEFAULTS.achievements[a.id] * REWARD.ach);
}
/** Tezlik va bonus davomiyligi — faqat yugurishlar orasida qo'llanadi (o'yin paytida o'zgarmaydi) */
function applySpeed(s) {
  s = isObj(s) ? s : {}; const D = DEFAULTS.speed;
  PHYS.speedStart = num(s.start, 10, 16, D.start); PHYS.speedMax = num(s.max, 24, 32, D.max); PHYS.speedRamp = num(s.ramp, 2500, 5000, D.ramp);
}
function applyPowers(p) {
  p = isObj(p) ? p : {};
  for (const k of POWER_TYPES) {
    const o = isObj(p[k]) ? p[k] : {}, d = DEFAULTS.powers[k], jet = k === 'jetpack';
    POWERS[k].base = num(o.base, 3, jet ? 8 : 40, d.base); POWERS[k].per = num(o.per, 0, jet ? 1.5 : 8, d.per);
  }
}
function applyShop(s) {
  const tabs = isObj(s?.tabs) ? s.tabs : {};
  L.tabs = Object.fromEntries(SHOP_TABS.map((k) => [k, tabs[k] !== false]));
  if (!SHOP_TABS.some((k) => L.tabs[k])) for (const k of SHOP_TABS) L.tabs[k] = true;
}
function applyNotice(n, now) {
  const until = n?.until ? Date.parse(n.until) : 0, text = typeof n?.text === 'string' ? n.text.trim().slice(0, 140) : '';
  L.notice = isObj(n) && n.enabled === true && text && (!until || until > now) ? { text, color: ['gold', 'blue', 'green', 'red'].includes(n.color) ? n.color : 'gold', until: until || 0 } : null;
}
function cleanEvents(list) {
  return (Array.isArray(list) ? list : []).filter(isObj).map((e) => ({
    id: e.id, title: String(e.title || '').slice(0, 60), body: String(e.body || '').slice(0, 200), from: Date.parse(e.from), to: Date.parse(e.to),
    coinMul: num(+e.coinMul, 1, 5, 1), diamondMul: num(+e.diamondMul, 1, 5, 1), discount: disc(+e.discount),
  })).filter((e) => e.title && Number.isFinite(e.from) && Number.isFinite(e.to) && e.to > e.from).slice(0, 20);
}
/** Reklama: faqat https havola va ma'lum joylar */
export const safeUrl = (u) => typeof u === 'string' && u.length <= 500 && /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:\d{2,5})?([/?#][^\s]*)?$/.test(u);
const PLACES = ['menu', 'shop', 'over', 'popup'];
function cleanAds(list) {
  return (Array.isArray(list) ? list : []).filter((a) => isObj(a) && Number.isInteger(a.id) && safeUrl(a.url) && typeof a.title === 'string' && a.title.trim()).map((a) => ({
    id: a.id, title: a.title.slice(0, 60), body: String(a.body || '').slice(0, 200), button: String(a.button || '').slice(0, 24) || 'Batafsil', url: a.url,
    placements: (Array.isArray(a.placements) ? a.placements : []).filter((p) => PLACES.includes(p)), img: int(a.img, 0, 1e6, 0), priority: int(a.priority, 0, 100, 0),
    to: a.to ? Date.parse(a.to) : 0,
  })).filter((a) => a.placements.length).slice(0, 30);
}

/**
 * Server sozlamasini qo'llaydi. cfg: { version, sections: {...}, events, ads, payments }.
 * game: false bo'lsa tezlik va bonuslar o'zgarmaydi (yugurish davom etmoqda) — keyin applyGame() bilan qo'llanadi.
 */
export function applyConfig(cfg, { game = true, now = Date.now() } = {}) {
  const S = isObj(cfg?.sections) ? cfg.sections : {};
  applyPrices(S.prices); applyEconomy(S.economy); applyMissions(S.missions); applyShop(S.shop); applyNotice(S.notice, now);
  // ranklar, UPGRADE CENTER qobiliyatlari (eski prices.upgrades ham hisobga olinadi), premium mahsulotlar
  applyRanksConfig(S.ranks); applyAbilitiesConfig(S.abilities, isObj(S.prices) ? S.prices.upgrades : null); applyPremiumConfig(S.premium);
  L.events = cleanEvents(cfg?.events); L.ads = cleanAds(cfg?.ads); L.payments = cfg?.payments === true; L.version = int(cfg?.version, 0, 1e12, 0);
  L.game = { speed: S.speed, powers: S.powers };
  if (game) applyGame();
}
/** Tezlik va bonus davomiyligini qo'llash (yugurishlar orasida) */
export function applyGame() { applySpeed(L.game?.speed); applyPowers(L.game?.powers); }
/** Hammasini asl holatga qaytarish (sinovlar va sozlama o'chirilganda) */
export function resetConfig() { applyConfig({}); }
/** Joy bo'yicha reklamalar (ustuvorligi bo'yicha, muddati o'tganlarsiz) */
export const adsFor = (place, now = Date.now()) => L.ads.filter((a) => a.placements.includes(place) && (!a.to || a.to > now));
