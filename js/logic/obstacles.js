// Yangi to'siqlar katalogi. Har bir to'siqning to'qnashuv qutisi (kind) config.js dagi KINDS dan olinadi.
//
// Harakatlanuvchi to'siqlarning ikki xili bor:
//  1) "ko'rinishi o'zgaradigan" (beh: drop, rise, lower, lateral, rotate, collapse, swing): o'yinchi yaqinlashganda
//     tushadi, ko'tariladi, yo'lakka suriladi va hokazo. Harakat o'yinchi yetib kelishidan kamida ~1 soniya oldin
//     (SETTLE masofasida) tugaydi — shundan keyin to'siq qimirlamaydi. To'qnashuv qutisi doim oxirgi holatda turadi,
//     shuning uchun generator ularni oddiy to'siqdek hisoblaydi va o'tib bo'ladigan yo'l kafolatlanadi.
//  2) "o'yinchi tomon keladigan" (k > 0: bochka, shina, platforma, forklift, katok, tezyurar poyezd) —
//     poyezdlar kabi uchrashuv nuqtasi oldindan hisoblanadi.

import { WORLD_CATALOG } from '../multi/catalog.js';
export const START = 2.7, SETTLE = 1.05;     // harakat boshlanadi / tugaydi: o'yinchigacha shuncha soniyalik masofa

// id: kind (to'qnashuv), beh (harakat), stage (qaysi bosqichdan), w (vazn), metro (tunnelda ham chiqadi),
// regions (faqat shu viloyatlarda), k (o'yinchi tomon kelish tezligi)
export const CATALOG = {
  // --- Qo'zg'almas, yangi shakllar ---
  'wideLow:barrier':   { kind: 'wideLow', stage: 1, w: 1, metro: true },
  'wideLow:sandbags':  { kind: 'wideLow', stage: 2, w: 1 },
  'wideHigh:banner':   { kind: 'wideHigh', stage: 1, w: 1 },
  'wideHigh:pipeline': { kind: 'wideHigh', stage: 2, w: 1, metro: true },
  'pit:pit':           { kind: 'pit', stage: 1, w: 1 },
  'log:log':           { kind: 'log', stage: 1, w: 1, regions: ['jizzax', 'fargona', 'surxondaryo', 'qashqadaryo', 'namangan', 'andijon', 'sirdaryo'] },
  'log:pipe':          { kind: 'log', stage: 1, w: 1, metro: true },
  'low:hay':           { kind: 'low', stage: 0, w: 0.8, regions: ['sirdaryo', 'jizzax', 'qashqadaryo', 'surxondaryo', 'xorazm', 'navoiy'] },
  'low:tyres':         { kind: 'low', stage: 0, w: 0.7, metro: true },
  'low:sandbag':       { kind: 'low', stage: 1, w: 0.7 },
  'high:lanterns':     { kind: 'high', stage: 0, w: 0.8 },
  'high:pipeline':     { kind: 'high', stage: 1, w: 0.7, metro: true },
  'mid:arch':          { kind: 'mid', stage: 1, w: 1, metro: true },
  'block:rubble':      { kind: 'block', stage: 1, w: 0.8 },
  'block:pipes':       { kind: 'block', stage: 0, w: 0.8, metro: true },
  'block:buffer':      { kind: 'block', stage: 1, w: 0.6, metro: true },
  'block:tank':        { kind: 'block', stage: 1, w: 0.6 },
  'block:container':   { kind: 'block', stage: 2, w: 0.7 },
  // --- Ko'rinishi o'zgaradigan ---
  'block:craneCrate':  { kind: 'block', beh: 'drop', stage: 2, w: 1.1 },
  'block:rockfall':    { kind: 'block', beh: 'drop', stage: 2, w: 1.2, regions: ['jizzax', 'surxondaryo', 'fargona', 'qashqadaryo', 'namangan'] },
  'low:fallSign':      { kind: 'low', beh: 'drop', stage: 2, w: 1 },
  'block:bollards':    { kind: 'block', beh: 'rise', stage: 1, w: 1, metro: true },
  'low:popBarrier':    { kind: 'low', beh: 'rise', stage: 1, w: 1.1, metro: true },
  'block:geyser':      { kind: 'block', beh: 'rise', stage: 3, w: 0.9 },
  'high:crossArm':     { kind: 'high', beh: 'lower', stage: 1, w: 1.2 },
  'high:boomGate':     { kind: 'high', beh: 'lower', stage: 2, w: 1, metro: true },
  'block:slideGate':   { kind: 'block', beh: 'lateral', stage: 2, w: 1.1, metro: true },
  'block:excavator':   { kind: 'block', beh: 'lateral', stage: 3, w: 1 },
  'block:damas':       { kind: 'block', beh: 'lateral', stage: 2, w: 1 },
  'block:vendorCart':  { kind: 'block', beh: 'lateral', stage: 1, w: 1, regions: ['samarqand', 'buxoro', 'andijon', 'fargona', 'namangan', 'qashqadaryo', 'toshkent', 'xorazm'] },
  'low:rotLow':        { kind: 'low', beh: 'rotate', stage: 3, w: 1, metro: true },
  'high:rotHigh':      { kind: 'high', beh: 'rotate', stage: 3, w: 1, metro: true },
  'block:scaffold':    { kind: 'block', beh: 'collapse', stage: 3, w: 0.9 },
  'block:wreckBall':   { kind: 'block', beh: 'swing', stage: 4, w: 0.9 },
  'mid:swingSign':     { kind: 'mid', beh: 'swing', stage: 2, w: 1 },
  'high:drones':       { kind: 'high', beh: 'hover', stage: 3, w: 0.9, metro: true },
  'block:door':        { kind: 'block', beh: 'lateral', stage: 2, w: 0.9, metro: true },
  // --- O'yinchi tomon keladigan ---
  'low:barrel':        { kind: 'low', k: 0.35, stage: 2, w: 1, metro: true },
  'low:tyreRoll':      { kind: 'low', k: 0.5, stage: 3, w: 1 },
  'cart:flatcar':      { kind: 'cart', k: 0.3, stage: 2, w: 1, metro: true },
  'cart:forklift':     { kind: 'cart', k: 0.22, stage: 2, w: 0.9 },
  'block:roller':      { kind: 'block', k: 0.2, stage: 3, w: 0.9 },
  'train:express':     { kind: 'train', k: 0.95, stage: 2, w: 1, metro: true },
};

export const CATALOG_IDS = Object.keys(CATALOG);
/** Yangi to'siq turlari soni (hisobot va testlar uchun) */
export const NEW_TYPES = CATALOG_IDS.length;

/** s nuqtadagi qatorga (kind bo'yicha) mos yangi to'siqlar ro'yxati: [[skin, vazn], ...] */
export function candidates(kind, stage, region, metro, dyn) {
  const out = [];
  for (const id of CATALOG_IDS) {
    const c = CATALOG[id];
    if (c.kind !== kind || c.k || c.stage > stage) continue;
    if (metro ? !c.metro : c.regions && !c.regions.includes(region)) continue;
    out.push([id.slice(id.indexOf(':') + 1), c.w * (c.beh ? 1.6 * dyn : 0.55)]);
  }
  return out;
}
export const catalog = (kind, skin) => CATALOG[`${kind}:${skin}`] || WORLD_CATALOG[`${kind}:${skin}`];

/**
 * Ko'rinishi o'zgaradigan to'siqning harakat ulushi 0..1 (0 — boshlang'ich holat, 1 — joyiga tushgan).
 * d — o'yinchigacha masofa, v — shu joydagi tezlik. Grafika va ogohlantirish ovozlari shundan foydalanadi.
 */
export function motion(d, v) {
  const a = v * START, b = v * SETTLE;
  return d >= a ? 0 : d <= b ? 1 : (a - d) / (a - b);
}
