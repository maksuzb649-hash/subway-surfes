// O'yinning barcha sozlamalari shu yerda: o'lchamlar metrda, vaqt soniyada.

export const VERSION = '2.2.0';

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
  speedStart: 13, speedMax: 29, speedRamp: 3480, speedLegend: 2,   // Afsonaviy bosqichda (10 km dan keyin) yana +2 m/s
  jumpH: 2.2,                      // sakrash balandligi
  jumpT0: 0.74, jumpT1: 0.60,      // havoda turish vaqti (sekin / tez paytda)
  slideT0: 0.74, slideT1: 0.60,
  laneT0: 0.20, laneT1: 0.15,
  standH: 1.7,                     // tik turgandagi bo'y (Bola modeli o'yinda 1,70 m)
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

// --- Bola: o'yinchining 3D modeli (assets/models/bola.glb) ---
export const BOLA = {
  url: 'assets/models/bola.glb',
  bytes: 3432524,            // server hajmini aytmasa, yuklanish chizig'i shunga qarab yuradi
  scale: 1.09,               // asl bo'yi 1,56 m → o'yinda 1,70 m (PHYS.standH bilan bir xil)
  fps: 30,
  // Yugurish: QOLLANMA bo'yicha 1x tezlik ≈ 2,9 m/s. Qadam chastotasi haqiqiy siljishdan olinadi:
  // sekin paytda (mashq, joyidan qo'zg'alish) tezlikka mutanosib, keyin asta oshib, ~4,3 sikl/s da to'xtaydi —
  // aks holda 47–100 km/soatda oyoqlar ko'rinmay qoladi.
  runRef: 2.9, cadence: { base: 2.2, per: 0.065, max: 4.3, slow: 3 },
  // Sakrash kadrlari: 0–4 — o'tirib olish (o'yinda sakrash darhol boshlanadi, shu sabab tashlab ketiladi),
  // 5 — yerdan uzilish, 21 — yerga tegish, 26 — oxiri (Yugurishning 8-kadri bilan bir xil holat)
  jump: { from: 5, land: 21, end: 26 },
  runAfter: 8,               // Sakrash va Sirgalish Yugurishning 8-kadri holatida tugaydi
};

// --- Sirg'alish: animatsiya va to'qnashuv qutisi bitta jadvaldan oladi ---
export const SLIDE = {
  frames: 30,
  // [sirg'alish vaqtining ulushi, Sirgalish kadri]: tez cho'kadi, eng past holatda (10–20-kadr) turadi, keyin turadi
  warp: [[0, 0], [0.12, 10], [0.84, 20], [1, 30]],
  // Har kadrdagi bo'y, m (o'yin masshtabida). bola.glb dan o'lchangan; model almashsa: tools/measure_bola.html
  height: [1.658, 1.61, 1.546, 1.5, 1.439, 1.358, 1.246, 1.124, 1.044, 0.973, 0.93, 0.926, 0.926, 0.925, 0.925, 0.924,
    0.924, 0.925, 0.925, 0.926, 0.926, 0.947, 1.126, 1.267, 1.343, 1.379, 1.434, 1.492, 1.545, 1.551, 1.658],
};
/** Sirg'alish ulushi (0..1) → Sirgalish animatsiyasining kadri (0..30) */
export function slideFrame(p) {
  const w = SLIDE.warp; p = clamp(p, 0, 1);
  for (let i = 1; i < w.length; i++) if (p <= w[i][0]) return lerp(w[i - 1][1], w[i][1], (p - w[i - 1][0]) / (w[i][0] - w[i - 1][0]));
  return w[w.length - 1][1];
}
/** Sirg'alish ulushi → to'qnashuv qutisining balandligi: animatsiyadagi bo'y bilan aynan bir xil */
export function slideHeight(p) {
  const f = slideFrame(p), h = SLIDE.height, i = Math.min(SLIDE.frames - 1, Math.floor(f));
  return Math.min(PHYS.standH, lerp(h[i], h[i + 1], f - i));
}

/**
 * Qiyinlik 0..1: silliq egri chiziq, bosqich chegaralariga mos keladi
 * (500 m ≈ 0,13 · 1500 m ≈ 0,35 · 3000 m ≈ 0,58 · 5000 m ≈ 0,76 · 10 000 m ≈ 0,94).
 */
export function diffAt(s) {
  return 1 - Math.exp(-Math.max(0, s) / PHYS.speedRamp);
}
/** Masofaga qarab yugurish tezligi: asta-sekin oshib, chegaraga yaqinlashadi; Afsonaviy bosqichda yana ozgina */
export function speedAt(s) {
  const legend = Math.min(1, Math.max(0, s - 10000) / 10000);
  return PHYS.speedStart + (PHYS.speedMax - PHYS.speedStart) * diffAt(s) + PHYS.speedLegend * legend * legend * (3 - 2 * legend);
}

// --- To'siqlar o'lchami: hw — yarim eni, depth — uzunligi, y0..y1 — balandlik oralig'i ---
export const KINDS = {
  low:    { hw: 1.05, depth: 0.5, y0: 0,    y1: 0.95, walk: true },   // ustidan sakraladi
  cart:   { hw: 0.95, depth: 2.4, y0: 0,    y1: 1.0,  walk: true },   // uzunroq, ustidan sakraladi
  high:   { hw: 1.12, depth: 0.5, y0: 1.15, y1: 3.0,  walk: false },  // tagidan sirpanib o'tiladi
  mid:    { hw: 1.15, depth: 0.3, y0: 1.05, y1: 1.35, walk: true },   // sakrasa ham, sirpansa ham bo'ladi (osti ≥ 1,035 m: QOLLANMA)
  block:  { hw: 0.98, depth: 1.5, y0: 0,    y1: 2.6,  walk: true },   // faqat chetlab o'tiladi
  gantry: { hw: 4.3,  depth: 0.6, y0: 1.15, y1: 3.2,  walk: false },  // uch yo'lakni ham to'sadi
  train:  { hw: 1.08, depth: CAR_LEN, y0: 0, y1: ROOF_Y, walk: true },
  ramp:   { hw: 1.08, depth: RAMP_LEN, y0: 0, y1: ROOF_Y, walk: true },
  // Ikki yo'lakni egallaydiganlar (markazi ikki yo'lak o'rtasida): biri ustidan sakraladi, biri tagidan sirpaniladi
  wideLow:  { hw: 2.35, depth: 0.5, y0: 0, y1: 0.95, walk: true },
  wideHigh: { hw: 2.4,  depth: 0.5, y0: 1.15, y1: 3.0, walk: false },
  pit:      { hw: 1.05, depth: 1.6, y0: 0, y1: 0.45, walk: false },   // ochiq chuqur: faqat sakrab o'tiladi
  log:      { hw: 1.0,  depth: 0.9, y0: 0, y1: 0.8,  walk: true },    // yiqilgan yog'och yoki quvur
};

// Har bir muhitda qaysi ko'rinishdagi to'siqlar chiqadi
export const SKINS = {
  low:   { old: ['barrier', 'melons', 'pots'], metro: ['barrier', 'bench'], city: ['barrier', 'cones', 'bench'], bridge: ['barrier', 'cones'], park: ['flowers', 'bench', 'barrier'] },
  high:  { old: ['carpet', 'board'], metro: ['hanging', 'board'], city: ['board', 'pipes'], bridge: ['pipes', 'board'], park: ['vine', 'board'] },
  mid:   { any: ['gate'] },
  block: { old: ['crates', 'tandoor'], metro: ['kiosk', 'crates'], city: ['kiosk', 'concrete'], bridge: ['concrete', 'crates'], park: ['kiosk', 'tandoor'] },
  cart:  { old: ['arava'], metro: ['pallet'], city: ['pallet'], bridge: ['pallet'], park: ['arava'] },
};

// Viloyatlarda to'siqlarning ko'rinishi (o'lchami o'zgarmaydi). Toshkentda — yuqoridagi muhitlar bo'yicha.
// Tunnel ichida doim metro ko'rinishlari ishlatiladi.
export const REGION_SKINS = {
  samarqand:   { low: ['pots', 'barrier', 'flowers'], high: ['carpet', 'board'], block: ['crates', 'kiosk'], cart: ['arava'] },
  buxoro:      { low: ['pots', 'melons', 'barrier'], high: ['carpet', 'hanging'], block: ['tandoor', 'crates'], cart: ['arava'] },
  xorazm:      { low: ['melons', 'pots', 'barrier'], high: ['carpet', 'vine'], block: ['tandoor', 'crates'], cart: ['arava'] },
  fargona:     { low: ['flowers', 'pots', 'barrier'], high: ['vine', 'carpet'], block: ['kiosk', 'crates'], cart: ['arava'] },
  andijon:     { low: ['melons', 'barrier', 'bench'], high: ['board', 'carpet'], block: ['kiosk', 'tandoor'], cart: ['arava', 'pallet'] },
  namangan:    { low: ['flowers', 'bench', 'barrier'], high: ['vine', 'board'], block: ['kiosk', 'crates'], cart: ['arava'] },
  jizzax:      { low: ['barrier', 'bench', 'pots'], high: ['board', 'vine'], block: ['crates', 'concrete'], cart: ['arava', 'pallet'] },
  navoiy:      { low: ['pots', 'barrier', 'melons'], high: ['carpet', 'board'], block: ['crates', 'tandoor'], cart: ['arava'] },
  qashqadaryo: { low: ['pots', 'flowers', 'barrier'], high: ['carpet', 'board'], block: ['tandoor', 'crates'], cart: ['arava'] },
  surxondaryo: { low: ['pots', 'melons', 'barrier'], high: ['carpet', 'vine'], block: ['crates', 'tandoor'], cart: ['arava'] },
  sirdaryo:    { low: ['melons', 'barrier', 'cones'], high: ['pipes', 'board'], block: ['crates', 'concrete'], cart: ['pallet', 'arava'] },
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
  shield:  { base: 14,  per: 3,   weight: 25 },   // Qobiq: shu vaqt ichida bitta zarbani yutadi
  double:  { base: 20,  per: 2.5, weight: 25 },   // 2X: ochko va tangalar ikki barobar
  jetpack: { base: 5.5, per: 0.9, weight: 20 },
};
export const POWER_TYPES = Object.keys(POWERS);   // do'konda darajasi oshiriladiganlar

// Chaqmoq: vaqt bilan emas, masofa bilan o'lchanadi. Har bir chaqmoqning masofasi yo'lda paydo bo'lganda belgilanadi.
export const LIGHTNING = {
  weight: 13, dist: [100, 1000], bigChance: 0.25,
  mul: 2.2, maxSpeed: 62,          // tezlik ko'paytmasi va eng katta tezlik, m/s
  grace: 1.4,                      // tugagach shuncha soniya to'siqlar ham urmaydi
};
export const PICK_TYPES = [...POWER_TYPES, 'lightning'];

// Ochko: har metr, tanga, sindirilgan to'siq va har 500/1000 m uchun. 2X paytida hammasi ikki barobar.
export const SCORE = { meter: 1, coin: 10, smash: 25, mile: 100 };
/** Tezlik darajasi 1..10: masofa oshgan sari ko'tariladi */
export const speedLevel = (s) => Math.min(10, 1 + Math.floor((speedAt(s) - PHYS.speedStart) / (PHYS.speedMax + PHYS.speedLegend - PHYS.speedStart) * 10));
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
// rarity — kamyoblik (narxiga qarab): common — oddiy, rare — noyob, epic — epik, legendary — afsonaviy
export const HEROES = [
  { id: 'bola',     name: 'Bola',     cost: 0,    rarity: 'common', note: "Do'ppi kiygan, sport kiyimli toshkentlik bola", model: true },
  { id: 'jasur',    name: 'Jasur',    cost: 0,    rarity: 'common', note: "Chorsu ko'chalarining eng chaqqon yuguruvchisi" },
  { id: 'nilufar',  name: 'Nilufar',  cost: 500,  rarity: 'rare', note: "Atlas ko'ylak kiygan, shamoldan tez qiz" },
  { id: 'sardor',   name: 'Sardor',   cost: 1200, rarity: 'rare', note: 'Mahalla jamoasining futbolchisi' },
  { id: 'polvon',   name: 'Polvon',   cost: 2500, rarity: 'epic', note: "Kurash ustasi: baquvvat, lekin yengil yuguradi" },
  { id: 'zuhra',    name: 'Zuhra',    cost: 4500, rarity: 'epic', note: 'Yulduzlarga uchishni orzu qilgan fazogir' },
  { id: 'temirjon', name: 'Temirjon', cost: 8000, rarity: 'legendary', note: "Koshinkor ustalar yasagan robot" },
  // Premium qahramonlar: faqat PREMIUM SHOP orqali (yoki admin beradi); oddiy qahramonlar ro'yxatida egasi bo'lsagina ko'rinadi
  { id: 'nurbek', name: 'Nurbek', cost: 0, premium: true, rarity: 'mythic', note: 'Yulduzlar zirhini kiygan kosmik ritsar' },
  { id: 'oyqiz', name: 'Oyqiz', cost: 0, premium: true, rarity: 'mythic', note: "Oy nuridan to'qilgan libosdagi yulduz malikasi" },
];
