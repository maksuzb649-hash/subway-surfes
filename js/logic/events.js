// Maxsus hodisalar. Yo'l generatori ularni oldindan joylashtiradi (masofa bo'yicha), o'yinchi o'sha joyga yetganda
// hodisa boshlanadi: banner chiqadi, o'z qoidasi (ochko ko'paytmasi, tezlik, ob-havo...) ishlaydi, oxirida mukofot.
//  stage — qaysi bosqichdan, w — vazn, len — taxminiy uzunligi (m), score/coins — ko'paytma, speed — tezlik ko'paytmasi,
//  time — vaqt ko'paytmasi, weather — ob-havo, clean — to'siqqa tegmasdan o'tilsa mukofot (ochko), regions — faqat shu viloyatlarda
export const EVENTS = {
  coinRush:     { stage: 0, w: 1.2, len: 260 },
  doubleScore:  { stage: 0, w: 1.0, len: 420, score: 2 },
  celebration:  { stage: 0, w: 1.0, len: 320, coins: 2 },
  powerParade:  { stage: 0, w: 0.8, len: 200 },
  goldenDoppi:  { stage: 1, w: 0.7, len: 160 },
  gemHunt:      { stage: 1, w: 0.8, len: 360 },
  magnetStorm:  { stage: 1, w: 0.8, len: 300 },
  trainChase:   { stage: 1, w: 1.0, len: 360, clean: 300 },
  obstacleRush: { stage: 1, w: 1.0, len: 320, score: 2, clean: 400 },
  zigzagRun:    { stage: 1, w: 0.9, len: 260, clean: 250 },
  crossingRush: { stage: 1, w: 0.8, len: 300, clean: 250 },
  rooftop:      { stage: 1, w: 0.8, len: 320, coins: 2 },
  fog:          { stage: 1, w: 0.7, len: 450, score: 1.5, weather: 'fog' },
  rain:         { stage: 1, w: 0.8, len: 500, score: 1.5, weather: 'rain' },
  night:        { stage: 2, w: 0.6, len: 500, score: 1.5, weather: 'night' },
  snow:         { stage: 1, w: 0.7, len: 500, score: 1.5, weather: 'snow', regions: ['jizzax', 'surxondaryo', 'fargona', 'namangan', 'qashqadaryo', 'toshkent', 'andijon'] },
  sandstorm:    { stage: 2, w: 0.7, len: 450, score: 1.5, weather: 'sand', regions: ['navoiy', 'xorazm', 'buxoro', 'qashqadaryo'] },
  storm:        { stage: 3, w: 0.6, len: 500, score: 2, weather: 'storm' },
  highSpeed:    { stage: 2, w: 0.8, len: 320, score: 2, speed: 1.22 },
  slowZone:     { stage: 2, w: 0.7, len: 280, time: 0.78 },
  gauntletRun:  { stage: 2, w: 0.8, len: 280, clean: 350 },
  construction: { stage: 2, w: 0.8, len: 320, clean: 300 },
  mysteryDrop:  { stage: 2, w: 0.6, len: 220 },
  heartChance:  { stage: 3, w: 0.5, len: 240 },
  comboFever:   { stage: 2, w: 0.7, len: 360, combo: 2 },
};
export const EVENT_IDS = Object.keys(EVENTS);

/**
 * Bosqichga mos hodisalar ro'yxati. Viloyatga qaramaydi (yo'l viloyatga bog'liq bo'lmasin): qor va qum bo'roni
 * mos kelmaydigan viloyatda boshlansa, o'yin vaqtida yomg'ir/tumanga almashadi, qoidasi o'zgarmaydi.
 */
export const eventList = (stage, metro) => EVENT_IDS.filter((k) => EVENTS[k].stage <= stage && !(metro && (EVENTS[k].weather || k === 'rooftop'))).map((k) => [k, EVENTS[k].w]);
/** Hodisa shu viloyatda qanday ko'rinadi: qor faqat tog'li/sovuq viloyatlarda, qum bo'roni cho'lda; boshqa joyda — yomg'ir/tuman */
export function shownAs(id, region) {
  const e = EVENTS[id]; if (!e?.regions || e.regions.includes(region)) return id;
  return id === 'snow' ? 'rain' : 'fog';
}
/** Ob-havo hodisasining shu viloyatdagi ko'rinishi */
export function weatherFor(id, region) { return EVENTS[shownAs(id, region)]?.weather || null; }

// Maxsus yig'iladiganlar (tanga kabi yig'iladi): oltin do'ppi va javohir
export const SPECIAL_COINS = { doppi: { coins: 250, points: 500 }, gem: { coins: 50, points: 150 } };
