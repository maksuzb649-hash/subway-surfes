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
// Viloyatlar: nomi, katta harflarda, qisqa tavsif va belgi rangi
export const REGION_TEXT = {
  samarqand:   { name: 'Samarqand',   up: 'SAMARQAND',   tag: 'Registon va moviy gumbazlar',   color: '#1f63b8' },
  buxoro:      { name: 'Buxoro',      up: 'BUXORO',      tag: 'Minorai Kalon va qadimiy toqlar', color: '#b5652a' },
  xorazm:      { name: 'Xorazm',      up: 'XORAZM',      tag: "Ichan qal'a devorlari",           color: '#0f8f8a' },
  fargona:     { name: "Farg'ona",    up: "FARG'ONA",    tag: "Atlas va bog'lar vodiysi",        color: '#c2185b' },
  andijon:     { name: 'Andijon',     up: 'ANDIJON',     tag: 'Gavjum bozorlar va mahallalar',   color: '#c0392b' },
  namangan:    { name: 'Namangan',    up: 'NAMANGAN',    tag: 'Gullar shahri',                   color: '#d81b60' },
  toshkent:    { name: 'Toshkent',    up: 'TOSHKENT',    tag: 'Poytaxt: metro va yangi shahar',  color: '#1a4fa8' },
  jizzax:      { name: 'Jizzax',      up: 'JIZZAX',      tag: "Zomin tog'lari va archazorlar",   color: '#2e7d32' },
  navoiy:      { name: 'Navoiy',      up: 'NAVOIY',      tag: 'Qizilqum va Raboti Malik',        color: '#d9822b' },
  qashqadaryo: { name: 'Qashqadaryo', up: 'QASHQADARYO', tag: 'Shahrisabz va Oqsaroy',           color: '#183f8c' },
  surxondaryo: { name: 'Surxondaryo', up: 'SURXONDARYO', tag: "Boysun tog' qishloqlari",         color: '#a8452a' },
  sirdaryo:    { name: 'Sirdaryo',    up: 'SIRDARYO',    tag: "Daryo bo'yi va paxta dalalari",   color: '#1f7fae' },
};
export const QUALITY_TEXT = { auto: 'Avto', low: 'Past', medium: "O'rta", high: 'Yuqori' };

/** 12345 → "12 345" */
export const fmt = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export function fmtDate(t) { const d = new Date(t); return Number.isNaN(d.getTime()) || !t ? '' : `${d.getDate()}-${MONTHS[d.getMonth()]}, ${d.getFullYear()}`; }
