// AVTOMATIK YARATILGAN (tools/iconfit.py): har bir belgining o'rab oluvchi doirasi — [markaz x, markaz y, radius], 24 birlikda.
// Dumaloq tugmalarda belgi shu doira bo'yicha markazga qo'yiladi va bir xil nisbatda to'ldiradi (qalqon, magnit, orqaga ...).
export const ICON_FIT = {
  again: [13.55, 10.1, 11.37],
  alert: [12.0, 12.24, 9.98],
  autopilot: [12.0, 11.03, 10.83],
  back: [13.41, 12.0, 10.57],
  bag: [12.0, 13.6, 12.3],
  bolt: [11.48, 12.1, 11.87],
  bonusDist: [12.0, 12.36, 11.36],
  chart: [12.0, 17.1, 12.14],
  check: [12.42, 10.79, 10.42],
  clearPath: [12.2, 12.36, 12.88],
  coin: [11.96, 12.1, 11.54],
  coinBomb: [13.79, 10.74, 12.83],
  coinRush: [12.0, 13.26, 11.33],
  coinTrail: [12.32, 11.68, 13.89],
  crown: [12.0, 12.48, 12.17],
  cup: [12.0, 10.92, 12.15],
  display: [12.0, 11.07, 12.93],
  double: [11.96, 12.3, 11.54],
  extraLife: [12.2, 10.48, 11.7],
  flag: [11.43, 12.25, 12.95],
  gear: [12.0, 12.0, 11.21],
  gem: [12.0, 11.79, 11.61],
  ghost: [12.0, 14.02, 11.29],
  globe: [12.0, 12.0, 11.15],
  hat: [12.0, 12.69, 9.44],
  heart: [12.0, 10.66, 11.14],
  hero: [12.0, 13.89, 12.81],
  home: [12.0, 13.52, 12.36],
  jetpack: [12.0, 12.25, 12.32],
  lock: [12.0, 13.42, 11.64],
  lowGrav: [13.55, 11.77, 10.33],
  magnet: [12.0, 10.82, 12.62],
  music: [11.8, 11.42, 13.19],
  mystery: [12.0, 12.0, 13.72],
  pad: [12.0, 14.45, 11.11],
  pause: [12.0, 12.0, 11.39],
  pin: [12.02, 11.98, 10.52],
  play: [12.78, 11.5, 10.42],
  quint: [12.0, 12.0, 11.54],
  scorePack: [12.0, 12.35, 9.68],
  shield: [12.0, 11.85, 12.16],
  shop: [12.0, 11.97, 13.09],
  shrink: [12.0, 12.0, 14.23],
  slowmo: [12.0, 12.0, 13.03],
  sound: [11.57, 12.0, 9.72],
  star: [12.0, 12.49, 12.45],
  step: [11.38, 12.0, 10.25],
  superJump: [11.4, 11.48, 12.01],
  superMagnet: [12.0, 10.38, 12.33],
  task: [12.0, 13.0, 11.71],
  touch: [12.0, 11.36, 12.48],
  trail: [12.77, 13.52, 12.66],
  trash: [12.0, 11.83, 11.92],
  triple: [12.0, 12.0, 11.54],
  vacuum: [12.0, 10.4, 12.43],
};

/**
 * Belgini doiraga moslaydi: tashqi <svg> ko'rinish oynasi belgining o'rab oluvchi doirasiga teng bo'ladi
 * (belgi markazda, doira diametri = svg o'lchami). Jadvalda yo'q belgi o'zgarmaydi.
 */
export function fitIcon(svg) {
  const use = svg?.querySelector?.('use'), id = use?.getAttribute('href')?.replace(/^#i-/, ''), f = id && ICON_FIT[id];
  if (!f) return svg;
  const [cx, cy, r] = f;
  svg.setAttribute('viewBox', `${(cx - r).toFixed(2)} ${(cy - r).toFixed(2)} ${(2 * r).toFixed(2)} ${(2 * r).toFixed(2)}`);
  use.setAttribute('width', '24'); use.setAttribute('height', '24');
  return svg;
}
