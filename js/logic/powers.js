// Barcha kuchaytirgichlar va maxsus buyumlar.
//  kind: time — soniya davom etadi (paneldagi halqa bilan), dist — masofa bilan (chaqmoq),
//        jet — jetpak, now — darhol ta'sir qiladi (tanga portlashi, yurak, sirli quti...)
//  w — yo'lda chiqish vazni, stage — qaysi bosqichdan chiqadi, up — do'konda darajasi oshiriladi
//
// Bir-biri bilan ta'siri:
//  • Ochko ko'paytmalari qo'shilmaydi, eng kattasi ishlaydi (2X, 3X, 5X).
//  • Tanga qiymati: 2X — ×2, Tanga yomg'iri — ×3 (eng kattasi).
//  • Himoya: Chaqmoq, Yulduz, Avtopilot — to'siqni uchirib yuboradi; Arvoh — to'siqdan o'tib ketadi;
//    Qobiq — faqat ular bo'lmaganda ishlaydi va bitta zarbada sinadi.
//  • Prujina (balandroq) va Oy (uzoqroq havoda) birga ishlasa, ikkalasining ta'siri ko'paytiriladi.
//  • Super magnit oddiy magnitni o'z ichiga oladi; Changyutgich hammasidan uzoqqa tortadi.
export const POWER_DEFS = {
  magnet:      { kind: 'time', w: 30, stage: 0, up: true },
  shield:      { kind: 'time', w: 25, stage: 0, up: true },
  double:      { kind: 'time', w: 24, stage: 0, up: true },
  jetpack:     { kind: 'jet', w: 18, stage: 0, up: true },
  lightning:   { kind: 'dist', w: 12, stage: 0 },
  superJump:   { kind: 'time', dur: 12, w: 11, stage: 0 },
  lowGrav:     { kind: 'time', dur: 10, w: 8, stage: 1 },
  slowmo:      { kind: 'time', dur: 7, w: 7, stage: 2 },
  star:        { kind: 'time', dur: 8, w: 6, stage: 1 },
  ghost:       { kind: 'time', dur: 7, w: 6, stage: 2 },
  shrink:      { kind: 'time', dur: 10, w: 6, stage: 1 },
  triple:      { kind: 'time', dur: 12, w: 6, stage: 1 },
  quint:       { kind: 'time', dur: 8, w: 2.5, stage: 3 },
  coinRush:    { kind: 'time', dur: 15, w: 9, stage: 0 },
  superMagnet: { kind: 'time', dur: 12, w: 7, stage: 1 },
  vacuum:      { kind: 'time', dur: 8, w: 5, stage: 1 },
  coinTrail:   { kind: 'time', dur: 10, w: 8, stage: 0 },
  autopilot:   { kind: 'time', dur: 8, w: 3.5, stage: 2 },
  coinBomb:    { kind: 'now', w: 9, stage: 0, coins: 40 },
  extraLife:   { kind: 'now', w: 1.6, stage: 2 },
  mystery:     { kind: 'now', w: 7, stage: 0 },
  scorePack:   { kind: 'now', w: 6, stage: 0, points: 1000 },
  bonusDist:   { kind: 'now', w: 4, stage: 1, meters: 250 },
  clearPath:   { kind: 'now', w: 5, stage: 2, reach: 90 },
};
export const ALL_POWERS = Object.keys(POWER_DEFS);
/** Soniya bilan o'lchanadiganlar (run.power da turadi, panelda halqa bilan ko'rinadi) */
export const TIMED = ALL_POWERS.filter((k) => POWER_DEFS[k].kind === 'time' || POWER_DEFS[k].kind === 'jet');

/** Bosqichga qarab chiqish ro'yxati: [[tur, vazn], ...] */
export const pickList = (stage) => ALL_POWERS.filter((k) => POWER_DEFS[k].stage <= stage).map((k) => [k, POWER_DEFS[k].w]);

export const SLOWMO = 0.62;            // Sekinlik paytida vaqt shunchalik sekin o'tadi
export const SHRINK = 0.5;             // Kichrayganda bo'y shunchaga kamayadi
