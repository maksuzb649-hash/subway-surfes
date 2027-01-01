// PREMIUM SHOP katalogi: premium ranklar, noyob kiyimlar, maxsus qahramonlar, kosmik skinlar, yugurish izlari, yugurish
// animatsiyalari, qalqon va magnit dizaynlari, bonus paketlari, premium effektlar.
//
// Narx odatda so'mda (haqiqiy pul): to'lov tizimi ulanmaguncha bunday mahsulot o'yinchiga ko'rsatilmaydi va sotilmaydi —
// admin ko'rib chiqishi ("ko'rish rejimi") va o'yinchiga (o'ziga ham) berishi mumkin. Admin mahsulot narxini olmos yoki
// tangaga o'tkazsa — o'yinchi hozirning o'zida sotib oladi. Olingan mahsulot doimiy (bonus paketlaridan tashqari — ular
// har safar mazmunini beradi). DOM va Three.js'ga bog'liq emas — testlanadi.
import { RANKS, isPremium, rankById, rankPrice, addRank } from './ranks.js';

export const PRODUCT_TYPES = ['rank', 'outfit', 'hero', 'skin', 'trail', 'style', 'shield', 'magnet', 'bundle', 'fx'];
/** Maxsus qahramonlar (config.HEROES da premium: true) */
export const PREMIUM_HEROES = ['nurbek', 'oyqiz'];
export const SKINS = ['galaxy', 'gold', 'neon'];
export const PREMIUM_TRAILS = ['trCosmic', 'trPlasma', 'trAurora'];
export const STYLES = ['ninja', 'glide'];
export const SHIELDS = ['hex', 'crystal', 'flame'];
export const MAGNETS = ['cosmic', 'crystal', 'gold'];
export const FXS = ['nova', 'stars', 'thunder'];
/** Bonus paketlari: tangalar, olmoslar, yurak, tezlashtirgich (+ ixtiyoriy mahsulotlar) */
export const BUNDLES = {
  starter: { price: 12000, coins: 15000, diamonds: 0, heart: 3, boost: 3, items: [] },
  mega: { price: 39000, coins: 60000, diamonds: 150, heart: 6, boost: 6, items: [] },
  cosmic: { price: 59000, coins: 30000, diamonds: 250, heart: 5, boost: 5, items: ['trail:trCosmic', 'fx:nova'] },
};
const P = (type, key, price, o) => ({ id: `${type}:${key}`, type, key, price, ...o });
/** Asl katalog (premium rank narxi ranks.js dan olinadi) */
export const PRODUCTS = [
  ...RANKS.filter(isPremium).map((r) => P('rank', r.id, r.price, { rank: r.id })),
  ...RANKS.filter(isPremium).map((r) => P('outfit', r.id, Math.round(r.price * 0.6 / 1000) * 1000, { rank: r.id })),
  P('hero', 'nurbek', 29000), P('hero', 'oyqiz', 29000),
  P('skin', 'galaxy', 25000), P('skin', 'gold', 19000), P('skin', 'neon', 19000),
  P('trail', 'trCosmic', 9000), P('trail', 'trPlasma', 9000), P('trail', 'trAurora', 12000),
  P('style', 'ninja', 15000), P('style', 'glide', 15000),
  P('shield', 'hex', 9000), P('shield', 'crystal', 12000), P('shield', 'flame', 12000),
  P('magnet', 'cosmic', 7000), P('magnet', 'crystal', 7000), P('magnet', 'gold', 9000),
  ...Object.entries(BUNDLES).map(([k, b]) => P('bundle', k, b.price, { bundle: b })),
  P('fx', 'nova', 9000), P('fx', 'stars', 9000), P('fx', 'thunder', 12000),
];
/** Kiyiladigan (tanlanadigan) turlar va ularning joyi save.data.prem.on da */
export const SLOTS = ['skin', 'style', 'shield', 'magnet', 'fx'];

// ---------- Admin sozlamasi (server "premium" bo'limi) ----------
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
const text = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : '');
const PC = { products: {}, custom: [], outfits: {} };
export const premiumConfig = () => PC;
const CUSTOM_RE = /^c\d{1,2}$/;

export function applyPremiumConfig(v) {
  v = isObj(v) ? v : {}; PC.products = {}; PC.custom = []; PC.outfits = {};
  // rank kiyimlarini yoqish/o'chirish: o'chirilgan kiyim kiyilmaydi va sotilmaydi (rank bonuslari qoladi)
  if (isObj(v.outfits)) for (const r of RANKS) if (v.outfits[r.id]?.enabled === false) PC.outfits[r.id] = false;
  const src = isObj(v.products) ? v.products : {};
  for (const p of PRODUCTS) if (isObj(src[p.id])) PC.products[p.id] = src[p.id];
  // admin qo'shgan bonus paketlari (mavjud mahsulotlar va resurslardan)
  PC.custom = (Array.isArray(v.bundles) ? v.bundles : []).filter((b) => isObj(b) && CUSTOM_RE.test(b.id || '')).slice(0, 12).map((b) => ({
    ...P('bundle', b.id, int(b.price, 1000, 1e8, 10000), {
      custom: true, name: text(b.name, 40), desc: text(b.desc, 160),
      bundle: { coins: int(b.coins, 0, 1e7, 0), diamonds: int(b.diamonds, 0, 1e5, 0), heart: int(b.heart, 0, 9, 0), boost: int(b.boost, 0, 9, 0),
        items: (Array.isArray(b.items) ? b.items : []).filter((id) => PRODUCTS.some((p) => p.id === id && p.type !== 'bundle' && p.type !== 'rank')).slice(0, 6) },
    }),
    cfg: b,
  })).filter((b) => b.bundle.coins || b.bundle.diamonds || b.bundle.heart || b.bundle.boost || b.bundle.items.length);
}
export const outfitEnabled = (rankId) => PC.outfits[rankId] !== false;
export const allProducts = () => [...PRODUCTS, ...PC.custom];
export const productById = (id) => allProducts().find((p) => p.id === id) || null;
const cfgOf = (p) => (p.custom ? p.cfg : PC.products[p.id]) || {};
/** Admin bergan nom/tavsif (bo'lmasa — o'yin tilidagi matn ishlatiladi) */
export const productText = (p) => ({ name: text(cfgOf(p).name, 40) || p.name || '', desc: text(cfgOf(p).desc, 160) || p.desc || '' });

/** Narx: { base, cost, discount, currency: 'som' | 'diamonds' | 'coins', enabled } */
export function productPrice(p, eventDiscount = 0) {
  if (p.type === 'rank') return rankPrice(rankById(p.rank));
  if (p.type === 'outfit' && !outfitEnabled(p.rank)) return { base: p.price, cost: p.price, discount: 0, currency: 'som', enabled: false };
  const o = cfgOf(p), cur = ['diamonds', 'coins'].includes(o.currency) ? o.currency : 'som';
  const base = cur === 'som' ? int(o.price, 1000, 1e8, p.price) : int(o.cost, 1, cur === 'coins' ? 1e7 : 1e5, null);
  if (base === null) return { base: p.price, cost: p.price, discount: 0, currency: 'som', enabled: o.enabled !== false };
  const own = int(o.discount, 0, 90, 0), ev = cur === 'som' ? 0 : eventDiscount;
  const d = Math.min(90, Math.round((1 - (1 - own / 100) * (1 - ev / 100)) * 100));
  return { base, cost: Math.max(0, Math.round(base * (100 - d) / 100)), discount: d, currency: cur, enabled: o.enabled !== false };
}
/** O'yinchi ko'radigan mahsulotlar: yoqilgan va (so'mdagi bo'lsa) to'lov tizimi ulangan */
export const sellable = (p, payments, ev) => { const x = productPrice(p, ev); return x.enabled && (x.currency !== 'som' || payments); };

// ---------- Saqlanadigan holat (save.data.prem) ----------
export const freshPrem = () => ({ own: [], on: Object.fromEntries(SLOTS.map((s) => [s, ''])), bought: 0 });
const KEYS = { skin: SKINS, style: STYLES, shield: SHIELDS, magnet: MAGNETS, fx: FXS };
const validOwn = (id) => { const p = PRODUCTS.find((x) => x.id === id); return !!p && ['outfit', 'skin', 'style', 'shield', 'magnet', 'fx'].includes(p.type); };
export function cleanPrem(o) {
  const f = freshPrem(); if (!isObj(o)) return f;
  if (Array.isArray(o.own)) f.own = [...new Set(o.own.filter(validOwn))];
  for (const s of SLOTS) { const k = o.on?.[s]; if (KEYS[s].includes(k) && f.own.includes(`${s}:${k}`)) f.on[s] = k; }
  f.bought = int(o.bought, 0, 1e6, 0);
  return f;
}

/** Mahsulot o'yinchida bormi (bonus paketi — hech qachon "bor" emas, har safar olinadi) */
export function owns(d, p) {
  switch (p.type) {
    case 'rank': return d.rank.own.includes(p.rank);
    case 'hero': return d.heroes.includes(p.key);
    case 'trail': return d.prog.cos.own.includes(p.key);
    case 'bundle': return false;
    default: return d.prem.own.includes(p.id);
  }
}

/** Mahsulotni berish (sotib olinganda yoki admin berganda). Qaytaradi: { id, coins, diamonds, items: [...] } */
export function grantProduct(d, id) {
  const p = productById(id); if (!p) return null;
  const out = { id, coins: 0, diamonds: 0, items: [] };
  if (p.type === 'rank') { const g = addRank(d, p.rank); out.coins = g.coins; out.diamonds = g.diamonds; return out; }
  if (p.type === 'hero') { if (!d.heroes.includes(p.key)) d.heroes.push(p.key); return out; }
  if (p.type === 'trail') { if (!d.prog.cos.own.includes(p.key)) d.prog.cos.own.push(p.key); return out; }
  if (p.type === 'bundle') {
    const b = p.bundle; d.coins += b.coins; d.diamonds += b.diamonds; if (b.diamonds > 0 && d.stats) d.stats.diamonds += b.diamonds;
    d.items.heart = Math.min(9, (d.items.heart | 0) + b.heart); d.items.boost = Math.min(9, (d.items.boost | 0) + b.boost);
    out.coins = b.coins; out.diamonds = b.diamonds;
    for (const x of b.items) { grantProduct(d, x); out.items.push(x); }
    d.prem.bought++; return out;
  }
  if (!d.prem.own.includes(p.id)) d.prem.own.push(p.id);
  return out;
}

/** Olmos yoki tangaga sotib olish (so'mdagi mahsulot — faqat to'lov tizimi orqali, bu yerda emas) */
export function buyProduct(d, id, ev = 0) {
  const p = productById(id); if (!p || owns(d, p)) return null;
  const x = productPrice(p, ev); if (!x.enabled || x.currency === 'som') return null;
  const k = x.currency === 'diamonds' ? 'diamonds' : 'coins'; if (d[k] < x.cost) return null;
  d[k] -= x.cost; return grantProduct(d, id);
}

/** Kiyish / tanlash (bir xil bo'lsa — yechadi) */
export function equipProduct(d, id) {
  const p = productById(id); if (!p || !SLOTS.includes(p.type) || !owns(d, p)) return false;
  d.prem.on[p.type] = d.prem.on[p.type] === p.key ? '' : p.key; return true;
}

/** Kiyimlar: olingan ranklar va alohida olingan premium kiyimlar (rank id lari) */
export function outfitsOwned(d) { return RANKS.filter((r) => outfitEnabled(r.id) && (d.rank.own.includes(r.id) || d.prem.own.includes(`outfit:${r.id}`))).map((r) => r.id); }
