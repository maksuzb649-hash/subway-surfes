// UPGRADE CENTER: 10 qobiliyat, har biri 10 bosqich. Narx tangada; har bosqich foiz ko'rinishida oshadi.
//  • QALQON, MAGNET, TURBO (jetpak), MULTIPLIER (2X) — eski do'kon kuchaytirgichlari: har bosqich eski darajaning yarmi
//    (eski 5-daraja = yangi 10-bosqich, davomiyligi aynan bir xil). Asosiy vaqt va qadam admin "powers" bo'limidan.
//  • BONUS — boshqa vaqtli bonuslar davomiyligi, JUMP — Sakrash va Oy bonuslari davomiyligi, COIN BOOST — tangalar,
//    REVIVE — yurak sarflanmasdan tiklanish ehtimoli, LUCK — noyob bonuslar chiqishi, EXPERIENCE — tajriba.
// Kuch cheksiz emas: har bir qobiliyat 10 bosqichda to'xtaydi, rank bonuslari bilan birga ham TOTAL_CAPS dan oshmaydi.
import { POWERS } from '../config.js';

export const MAX_ABIL = 10;
/** kind: dur — bonus vaqti (soniya), pct — foiz. step — har bosqichda necha foiz (pct uchun), lim — admin chegarasi */
export const ABILITIES = [
  { id: 'shield', kind: 'dur', power: 'shield', icon: 'shield' },
  { id: 'magnet', kind: 'dur', power: 'magnet', icon: 'magnet' },
  { id: 'turbo', kind: 'dur', power: 'jetpack', icon: 'jetpack' },
  { id: 'multi', kind: 'dur', power: 'double', icon: 'double' },
  { id: 'bonus', kind: 'pct', step: 5, lim: 8, icon: 'bolt' },
  { id: 'jump', kind: 'pct', step: 8, lim: 12, icon: 'superJump' },
  { id: 'coin', kind: 'pct', step: 2, lim: 4, icon: 'coin' },
  { id: 'revive', kind: 'pct', step: 3, lim: 5, icon: 'heart' },
  { id: 'luck', kind: 'pct', step: 5, lim: 8, icon: 'mystery' },
  { id: 'xp', kind: 'pct', step: 3, lim: 5, icon: 'star' },
];
export const ABIL_IDS = ABILITIES.map((a) => a.id);
export const abilityById = (id) => ABILITIES.find((a) => a.id === id) || null;
/** Eski kuchaytirgich nomi → qobiliyat */
export const LEGACY = { shield: 'shield', magnet: 'magnet', jetpack: 'turbo', double: 'multi' };
/** 10 bosqich narxi: yig'indisi eski 5 darajaning yig'indisiga teng (8250), yangi qobiliyatlar biroz qimmatroq */
export const BASE_COSTS = [120, 180, 280, 400, 560, 760, 1000, 1300, 1600, 2050];
const COST_MUL = { shield: 1, magnet: 1, turbo: 1, multi: 1, bonus: 1.2, jump: 1, coin: 1.5, revive: 1.5, luck: 1.3, xp: 1.1 };
export const defaultCosts = (id) => BASE_COSTS.map((c) => Math.round(c * (COST_MUL[id] || 1) / 10) * 10);
/** Qobiliyat va ranklar birga beradigan eng katta qiymat (foiz) */
export const TOTAL_CAPS = { coin: 50, xp: 50, luck: 80, revive: 40 };

// ---------- Admin sozlamasi (server "abilities" bo'limi + eski prices.upgrades) ----------
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d);
const AC = { list: {}, legacy: {} };
export const abilityConfig = () => AC;
const okCosts = (c, n) => Array.isArray(c) && c.length === n && c.every((x) => Number.isInteger(x) && x >= 0 && x <= 1e6);

export function applyAbilitiesConfig(v, legacyUpgrades) {
  v = isObj(v) ? v : {}; AC.list = {}; AC.legacy = {};
  for (const a of ABILITIES) { const o = v[a.id]; if (isObj(o)) AC.list[a.id] = o; }
  // eski bo'lim (4 ta kuchaytirgich, 5 daraja): yangi sozlama bo'lmasa narxlari 10 bosqichga bo'linadi
  for (const [k, id] of Object.entries(LEGACY)) if (isObj(legacyUpgrades?.[k])) AC.legacy[id] = legacyUpgrades[k];
}
export const abilityEnabled = (id) => (AC.list[id] || AC.legacy[id])?.enabled !== false;
/** pct qobiliyatining bir bosqichdagi foizi (admin o'zgartirgan bo'lishi mumkin) */
export function abilityStep(a) { return a.kind === 'pct' ? num(AC.list[a.id]?.step, 0, a.lim, a.step) : 0; }
function costsOf(id) {
  const o = AC.list[id], old = AC.legacy[id];
  if (okCosts(o?.costs, MAX_ABIL)) return o.costs;
  if (okCosts(old?.costs, 5)) return old.costs.flatMap((c) => [Math.floor(c / 2), c - Math.floor(c / 2)]);
  return defaultCosts(id);
}
/** level dan keyingi bosqich narxi: { base, cost, discount, currency, enabled } yoki null (to'liq yoki sotuvda yo'q) */
export function abilityCost(id, level, eventDiscount = 0) {
  if (!abilityById(id) || !abilityEnabled(id) || !(level >= 0 && level < MAX_ABIL)) return null;
  const o = AC.list[id] || AC.legacy[id] || {}, own = Number.isInteger(o.discount) && o.discount >= 0 && o.discount <= 90 ? o.discount : 0;
  const d = Math.min(90, Math.round((1 - (1 - own / 100) * (1 - eventDiscount / 100)) * 100)), base = costsOf(id)[level];
  return { base, cost: Math.max(0, Math.round(base * (100 - d) / 100)), discount: d, currency: 'coins', enabled: true };
}

// ---------- Ta'siri ----------
/** Qobiliyat qiymati L bosqichda: dur — soniya, pct — foiz */
export function abilityValue(a, L) {
  if (a.kind === 'dur') { const P = POWERS[a.power]; return P.base + P.per / 2 * L; }
  return abilityStep(a) * L;
}
/** Asl qiymatga nisbatan oshish (foiz): ekranda "+32%" ko'rinishida */
export function abilityPct(a, L) {
  if (a.kind === 'dur') { const P = POWERS[a.power]; return P.base > 0 ? P.per / 2 * L / P.base * 100 : 0; }
  return abilityStep(a) * L;
}
/** Saqlangan bosqichlardan hamma ta'sir: { dur: { shield, magnet, jetpack, double } (s), bonus, jump, coin, revive, luck, xp } (%) */
export function abilityEffects(abil = {}) {
  const lv = (id) => (abilityEnabled(id) ? Math.max(0, Math.min(MAX_ABIL, abil[id] | 0)) : 0), out = { dur: {} };
  for (const a of ABILITIES) {
    if (a.kind === 'dur') out.dur[a.power] = abilityValue(a, lv(a.id));
    else out[a.id] = abilityValue(a, lv(a.id));
  }
  return out;
}

// ---------- Saqlanadigan holat (save.data.abil) ----------
export const freshAbil = () => Object.fromEntries(ABIL_IDS.map((id) => [id, 0]));
/** Tozalash. Eski saqlanganda (abil yo'q) eski kuchaytirgich darajalari ×2 qilib ko'chiriladi */
export function cleanAbil(o, oldUpgrades) {
  const f = freshAbil();
  if (isObj(o)) { for (const id of ABIL_IDS) f[id] = Math.max(0, Math.min(MAX_ABIL, Math.floor(Number.isFinite(o[id]) ? o[id] : 0))); return f; }
  if (isObj(oldUpgrades)) for (const [k, id] of Object.entries(LEGACY)) f[id] = Math.max(0, Math.min(MAX_ABIL, Math.floor(Number.isFinite(oldUpgrades[k]) ? oldUpgrades[k] : 0) * 2));
  return f;
}
export const abilTotal = (abil) => ABIL_IDS.reduce((s, id) => s + (abil?.[id] | 0), 0);
