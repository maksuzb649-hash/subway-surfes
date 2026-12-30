// O'yinning barcha sozlamalari shu yerda: o'lchamlar metrda, vaqt soniyada.

export const VERSION = '1.0.0';

// --- Yo'l o'lchamlari ---
export const LANE_W = 2.6;
export const LANE_X = [-LANE_W, 0, LANE_W];
export const CHUNK = 40;          // bitta muhit bo'lagi uzunligi
export const CAR_LEN = 14;        // bitta vagon uzunligi (ulagich bilan)
export const ROOF_Y = 3.35;       // vagon tomi balandligi
export const RAMP_LEN = 8.5;      // tomga chiqish rampasi
export const VIEW_AHEAD = 190;    // oldinda ko'rinadigan masofa
export const GEN_AHEAD = 240;     // yo'l shuncha oldindan yaratiladi
export const KEEP_BEHIND = 16;    // orqada shuncha masofadan keyin o'chiriladi

// --- Harakat ---
export const PHYS = {
  speedStart: 13, speedMax: 29, speedRamp: 2300,
  jumpH: 2.2,                      // sakrash balandligi
  jumpT0: 0.74, jumpT1: 0.60,      // havoda turish vaqti (sekin / tez paytda)
  slideT0: 0.74, slideT1: 0.60,
  laneT0: 0.20, laneT1: 0.15,
  standH: 1.7, slideH: 0.8,
  halfW: 0.32, halfD: 0.28,        // o'yinchi "qutisi"ning yarmi
  step: 0.42,                      // shu balandlikkacha oyoq o'zi chiqib ketadi
  diveV: 24,                       // havoda pastga surilganda tushish tezligi
  buffer: 0.18,                    // erta bosilgan buyruq shuncha vaqt eslab qolinadi
  coyote: 0.08,
  maxStep: 1 / 120,                // to'qnashuv shu qadamdan yirik tekshirilmaydi
  flyY: 5.8, flyBoost: 1.45, glideV: 7.5,
  trainK: 0.5,                     // kelayotgan poyezd tezligi (o'yinchi tezligiga nisbatan)
  trainAct: 100,                   // poyezd shu masofadan yura boshlaydi
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);

/** Masofaga qarab yugurish tezligi: asta-sekin oshib, chegaraga yaqinlashadi. */
export function speedAt(s) {
  return PHYS.speedStart + (PHYS.speedMax - PHYS.speedStart) * (1 - Math.exp(-Math.max(0, s) / PHYS.speedRamp));
}
/** Qiyinlik darajasi 0..1 */
export function diffAt(s) {
  return 1 - Math.exp(-Math.max(0, s) / PHYS.speedRamp);
}

// --- To'siqlar o'lchami: hw — yarim eni, depth — uzunligi, y0..y1 — balandlik oralig'i ---
export const KINDS = {
  low:    { hw: 1.05, depth: 0.5, y0: 0,    y1: 0.95, walk: true },   // ustidan sakraladi
  cart:   { hw: 0.95, depth: 2.4, y0: 0,    y1: 1.0,  walk: true },   // uzunroq, ustidan sakraladi
  high:   { hw: 1.12, depth: 0.5, y0: 1.15, y1: 3.0,  walk: false },  // tagidan sirpanib o'tiladi
  mid:    { hw: 1.15, depth: 0.3, y0: 1.0,  y1: 1.3,  walk: true },   // sakrasa ham, sirpansa ham bo'ladi
  block:  { hw: 0.98, depth: 1.5, y0: 0,    y1: 2.6,  walk: true },   // faqat chetlab o'tiladi
  gantry: { hw: 4.3,  depth: 0.6, y0: 1.15, y1: 3.2,  walk: false },  // uch yo'lakni ham to'sadi
  train:  { hw: 1.08, depth: CAR_LEN, y0: 0, y1: ROOF_Y, walk: true },
  ramp:   { hw: 1.08, depth: RAMP_LEN, y0: 0, y1: ROOF_Y, walk: true },
};

// Har bir muhitda qaysi ko'rinishdagi to'siqlar chiqadi
export const SKINS = {
  low:   { old: ['barrier', 'melons', 'pots'], metro: ['barrier', 'bench'], city: ['barrier', 'cones', 'bench'], bridge: ['barrier', 'cones'], park: ['flowers', 'bench', 'barrier'] },
  high:  { old: ['carpet', 'board'], metro: ['hanging', 'board'], city: ['board', 'pipes'], bridge: ['pipes', 'board'], park: ['vine', 'board'] },
  mid:   { any: ['gate'] },
  block: { old: ['crates', 'tandoor'], metro: ['kiosk', 'crates'], city: ['kiosk', 'concrete'], bridge: ['concrete', 'crates'], park: ['kiosk', 'tandoor'] },
  cart:  { old: ['arava'], metro: ['pallet'], city: ['pallet'], bridge: ['pallet'], park: ['arava'] },
};

// --- Muhitlar navbati: har safar shu tartibda almashadi, oxirida boshidan (2-dan) aylanadi ---
export const ZONES = [
  { biome: 'old',    mood: 'day',     chunks: 10 },
  { biome: 'metro',  mood: 'metro',   chunks: 7 },
  { biome: 'city',   mood: 'noon',    chunks: 10 },
  { biome: 'bridge', mood: 'sunset',  chunks: 7 },
  { biome: 'city',   mood: 'night',   chunks: 10 },
  { biome: 'metro',  mood: 'metro2',  chunks: 7 },
  { biome: 'park',   mood: 'dawn',    chunks: 10 },
  { biome: 'old',    mood: 'sunset',  chunks: 9 },
  { biome: 'bridge', mood: 'day',     chunks: 7 },
  { biome: 'metro',  mood: 'metro',   chunks: 6 },
  { biome: 'old',    mood: 'night',   chunks: 9 },
  { biome: 'park',   mood: 'noon',    chunks: 9 },
];
export const ZONE_LOOP_FROM = 1;

// --- Kuchaytirgichlar: base — boshlang'ich davomiyligi, per — har daraja qo'shadigan soniya ---
export const POWERS = {
  magnet:  { base: 9,   per: 2,   weight: 30 },
  shield:  { base: 14,  per: 3,   weight: 25 },
  double:  { base: 11,  per: 2.5, weight: 25 },
  jetpack: { base: 5.5, per: 0.9, weight: 20 },
};
export const POWER_TYPES = Object.keys(POWERS);
export const MAX_UPGRADE = 5;
export const UPGRADE_COST = [250, 600, 1200, 2200, 4000];
export const powerTime = (type, level = 0) => POWERS[type].base + POWERS[type].per * level;

// --- Bir martalik buyumlar ---
export const ITEMS = {
  heart: { cost: 400, max: 9 },     // yiqilganda davom ettiradi
  boost: { cost: 300, max: 9 },     // o'yin boshida jetpak bilan uchirib o'tadi
};
export const BOOST_TIME = 7;

// --- Qahramonlar ---
export const HEROES = [
  { id: 'jasur',    name: 'Jasur',    cost: 0,    note: "Chorsu ko'chalarining eng chaqqon yuguruvchisi" },
  { id: 'nilufar',  name: 'Nilufar',  cost: 500,  note: "Atlas ko'ylak kiygan, shamoldan tez qiz" },
  { id: 'sardor',   name: 'Sardor',   cost: 1200, note: 'Mahalla jamoasining futbolchisi' },
  { id: 'polvon',   name: 'Polvon',   cost: 2500, note: "Kurash ustasi: baquvvat, lekin yengil yuguradi" },
  { id: 'zuhra',    name: 'Zuhra',    cost: 4500, note: 'Yulduzlarga uchishni orzu qilgan fazogir' },
  { id: 'temirjon', name: 'Temirjon', cost: 8000, note: "Koshinkor ustalar yasagan robot" },
];
