// Kod chiqaradigan matnlar: joriy tilga qarab i18n.js dan olinadi
import { t, region, date } from './i18n.js';

export const powerText = (k) => ({ name: t(`p.${k}`), note: t(`p.${k}.note`), take: t(`p.${k}.take`) });
export const POWER_ICON = { magnet: 'magnet', shield: 'shield', double: 'double', jetpack: 'jetpack', lightning: 'bolt' };
export const itemText = (k) => ({ name: t(`i.${k}`), note: t(`i.${k}.note`), icon: { heart: 'heart', boost: 'jetpack' }[k] });
const HINT_KEY = { side: 'Side', jump: 'Jump', slide: 'Slide' };
export const hintText = (type, touch) => t(`hint${HINT_KEY[type]}${touch ? 'T' : 'K'}`);

// Viloyat belgisining rangi
export const REGION_COLOR = {
  samarqand: '#1f63b8', buxoro: '#b5652a', xorazm: '#0f8f8a', fargona: '#c2185b', andijon: '#c0392b', namangan: '#d81b60',
  toshkent: '#1a4fa8', jizzax: '#2e7d32', navoiy: '#d9822b', qashqadaryo: '#183f8c', surxondaryo: '#a8452a', sirdaryo: '#1f7fae',
};
export function regionText(key) { const r = region(key); return r && { ...r, color: REGION_COLOR[key] }; }
export const QUALITY_KEYS = { auto: 'qAuto', low: 'qLow', medium: 'qMedium', high: 'qHigh' };

/** 12345 → "12 345" */
export const fmt = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
export const fmtDate = date;
