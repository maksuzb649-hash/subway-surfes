// Yugurishga ta'sir qiladigan hamma kuchaytirishlar bir joyda: qobiliyatlar (UPGRADE CENTER) + ranklar (+ rank tadbiri).
// Natija — oddiy obyekt; Run, yakuniy mukofot va tiklanish shundan foydalanadi. DOM'ga bog'liq emas — testlanadi.
import { POWERS } from '../config.js';
import { abilityEffects, TOTAL_CAPS } from './abilities.js';
import { rankPerks } from './ranks.js';

/**
 * d — save.data. Qaytaradi:
 *  dur: { shield, magnet, jetpack, double } — bonus vaqti (s, qobiliyat bosqichi bilan), durPct — hamma vaqtli bonuslarga (rank),
 *  bonusPct — boshqa vaqtli bonuslar, jumpPct — Sakrash/Oy bonuslari, coinPct, xpPct, scorePct, luck, revive (%),
 *  shield — yugurish boshidagi qalqon (s), hits — qo'shimcha jon, world — MULTIDUNYO da har dunyo uchun tanga
 */
export function runMods(d, now = Date.now()) {
  const A = abilityEffects(d.abil), P = rankPerks(d, now), cap = (k, v) => Math.min(TOTAL_CAPS[k], v);
  return {
    dur: { ...A.dur }, durPct: P.dur, bonusPct: A.bonus, jumpPct: A.jump,
    coinPct: cap('coin', A.coin + P.coin), xpPct: cap('xp', A.xp + P.xp), luck: cap('luck', A.luck + P.luck), revive: cap('revive', A.revive + P.revive),
    scorePct: P.score, shield: P.shield, hits: P.hit, world: P.world,
  };
}

/** Eski (kuchaytirgichlar 0..5) ko'rinishidan: sinovlar va eski chaqiruvlar uchun */
export function legacyMods(upgrades = {}) {
  const dur = {};
  for (const k of ['shield', 'magnet', 'jetpack', 'double']) dur[k] = POWERS[k].base + POWERS[k].per * Math.max(0, upgrades[k] | 0);
  return { dur, durPct: 0, bonusPct: 0, jumpPct: 0, coinPct: 0, xpPct: 0, scorePct: 0, luck: 0, revive: 0, shield: 0, hits: 0, world: 0 };
}

/** Omad: noyob bonuslarning (vazni 10 dan kichik) chiqish vazni oshadi. list — [[tur, vazn], ...] */
export const luckList = (list, luck) => (luck > 0 ? list.map(([k, w]) => [k, w < 10 ? w * (1 + luck / 100) : w]) : list);
