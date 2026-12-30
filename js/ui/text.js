// O'yindagi matnlar (sahifada turmaydigan, kod chiqaradiganlari)
export const POWER_TEXT = {
  magnet:  { name: 'Magnit',    note: "Atrofdagi hamma tangani o'ziga tortadi", take: 'MAGNIT!' },
  shield:  { name: 'Qalqon',    note: "Bitta to'qnashuvdan saqlab qoladi",      take: 'QALQON!' },
  double:  { name: '2X tanga',  note: 'Har bir tanga ikki barobar sanaladi',    take: '2X TANGA!' },
  jetpack: { name: 'Jetpak',    note: "Poyezdlar ustidan uchirib o'tadi",       take: 'JETPAK!' },
};
export const ITEM_TEXT = {
  heart: { name: 'Yurak',     note: 'Yiqilsangiz, turgan joyingizdan davom etasiz', icon: 'heart' },
  boost: { name: 'Tez start', note: "Keyingi o'yin jetpakda uchib boshlanadi",      icon: 'jetpack' },
};
export const HINTS = {
  touch: { side: "Chapga yoki o'ngga suring", jump: 'Sakrash uchun tepaga suring', slide: 'Sirpanish uchun pastga suring' },
  keys:  { side: 'Chap yoki o\'ng strelkani bosing', jump: 'Sakrash: tepaga strelka', slide: 'Sirpanish: pastga strelka' },
};
export const ZONE_TEXT = { old: 'ESKI SHAHAR', metro: 'METRO', city: 'YANGI SHAHAR', bridge: "ANHOR KO'PRIGI", park: "BOG'" };
export const QUALITY_TEXT = { auto: 'Avto', low: 'Past', medium: "O'rta", high: 'Yuqori' };

/** 12345 → "12 345" */
export const fmt = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export function fmtDate(t) { const d = new Date(t); return Number.isNaN(d.getTime()) || !t ? '' : `${d.getDate()}-${MONTHS[d.getMonth()]}, ${d.getFullYear()}`; }
