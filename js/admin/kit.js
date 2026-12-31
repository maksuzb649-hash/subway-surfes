// MAXFIY ADMIN PANEL uchun kichik to'plam: element yaratish, belgilar, son va sana formati, maydonlar,
// tasdiqlash oynasi, qisqa xabar va server xatolarini o'zbekcha tushuntirish. Foydalanuvchi matni faqat textContent bilan
// qo'yiladi (innerHTML ishlatilmaydi) — reklama yoki xabar matnidagi belgilar sahifaga kod bo'lib tushmaydi.
import { RpcError } from '../live/net.js';

const SVG = 'http://www.w3.org/2000/svg';
/** h('div.adm-card', { onclick, title }, ...bolalar) */
export function h(spec, attrs, ...kids) {
  const [tag, ...cls] = spec.split('.'); const e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className += (e.className ? ' ' : '') + v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  add(e, kids); return e;
}
function add(e, kids) { for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : String(k)); }
/** Belgi: ic('o-shield') yoki ic('i-coin') */
export function ic(id, cls = '') {
  const s = document.createElementNS(SVG, 'svg'); s.setAttribute('class', `ic ${cls}`.trim()); s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(SVG, 'use'); u.setAttribute('href', `#${id}`); s.append(u); return s;
}

// ---------- format ----------
export const num = (n) => (Number.isFinite(+n) ? String(Math.round(+n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') : '—');
export const dec = (n) => (Number.isFinite(+n) ? String(Math.round(+n * 100) / 100).replace('.', ',') : '—');
const MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const two = (x) => String(x).padStart(2, '0');
/** 14:32 (bugun), kecha 14:32, 12-dekabr 14:32, 12-dekabr 2026 */
export function when(ts) {
  const d = new Date(ts); if (!ts || Number.isNaN(d.getTime())) return '—';
  const now = new Date(), hm = `${two(d.getHours())}:${two(d.getMinutes())}`, day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return hm; if (diff === 1) return `kecha ${hm}`;
  return d.getFullYear() === now.getFullYear() ? `${d.getDate()}-${MON[d.getMonth()]} ${hm}` : `${d.getDate()}-${MON[d.getMonth()]} ${d.getFullYear()}`;
}
/** hozir, 5 daq oldin, 3 soat oldin, 2 kun oldin */
export function ago(ts) {
  const s = (Date.now() - new Date(ts).getTime()) / 1000; if (!ts || !Number.isFinite(s)) return '—';
  if (s < 90) return 'hozir'; if (s < 3600) return `${Math.round(s / 60)} daq oldin`; if (s < 86400) return `${Math.round(s / 3600)} soat oldin`;
  return `${Math.round(s / 86400)} kun oldin`;
}
/** <input type="datetime-local"> qiymati ↔ ISO vaqt */
export const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''; return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`; };
export const fromLocalInput = (v) => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
export const host = (url) => { try { return new URL(url).host; } catch { return url; } };

// ---------- xatolar ----------
const FIELD = {
  title: 'sarlavha', body: 'matn', url: 'havola (https:// bilan boshlansin)', placements: 'joylashuv', dates: 'sana', image: 'rasm', image_size: 'rasm hajmi (ko‘pi bilan 300 KB)',
  priority: 'ustuvorlik', audience: 'kimga', amount: 'miqdor', effects: 'tadbir ta’siri', section: 'bo‘lim',
};
/** Server xatosini tushunarli matnga aylantiradi */
export function errText(e) {
  const c = e instanceof RpcError ? e.code : 'client', d = e instanceof RpcError ? e.detail : null;
  switch (c) {
    case 'offline': return 'Internet yo‘q. Ulanishni tekshirib, qayta urining.';
    case 'timeout': return 'Server javob bermadi. Amal bajarilgan bo‘lishi mumkin — tarixni tekshiring.';
    case 'rate_limit': return 'Juda ko‘p so‘rov yuborildi. Bir necha daqiqadan so‘ng urining.';
    case 'admin_required': case 'admin_expired': return 'Sessiya tugadi. Qaytadan kiring.';
    case 'admin_bad_password': return 'Parol noto‘g‘ri.';
    case 'admin_locked': return `Juda ko‘p noto‘g‘ri urinish. ${Math.max(1, Math.ceil((d?.retry_after || 900) / 60))} daqiqadan so‘ng urining.`;
    case 'admin_not_configured': return 'Admin paroli serverda hali o‘rnatilmagan.';
    case 'weak_password': return 'Yangi parol kamida 10 belgi bo‘lsin va harf hamda raqamdan iborat bo‘lsin.';
    case 'bad_value': return `Noto‘g‘ri qiymat: ${typeof d === 'string' ? FIELD[d] || d : 'maydonlarni tekshiring'}.`;
    case 'not_found': return 'Topilmadi (o‘chirilgan bo‘lishi mumkin).';
    case 'no_targets': return 'Tanlangan guruhda o‘yinchi yo‘q.';
    case 'not_deployed': return 'Serverda kerakli funksiya topilmadi: bazaga yangilanish qo‘llanmagan.';
    case 'server': return 'Serverda xatolik. Birozdan so‘ng qayta urining.';
    default: return 'Kutilmagan xatolik. Qayta urining.';
  }
}

// ---------- maydonlar ----------
/** Sarlavhali maydon: field('Narx', input, 'izoh') */
export const field = (label, input, hint, cls = '') => h(`label.adm-field${cls ? `.${cls}` : ''}`, h('span.adm-label', label), input, hint ? h('small.adm-hint', hint) : null);
/** Son maydoni: qiymati .val (chegaradan tashqari yoki bo'sh bo'lsa — null) */
export function numIn({ value, min = 0, max = 1e6, step = 1, int = true, placeholder = '', onInput } = {}) {
  const i = h('input.adm-in.num', { type: 'number', inputmode: int ? 'numeric' : 'decimal', min, max, step, placeholder, value: value ?? '', enterkeyhint: 'done' });
  Object.defineProperty(i, 'val', {
    get() { if (i.value.trim() === '') return null; const v = Number(i.value.replace(',', '.')); return Number.isFinite(v) && v >= min && v <= max && (!int || Number.isInteger(v)) ? v : null; },
  });
  i.addEventListener('input', () => { i.classList.toggle('bad', i.value.trim() !== '' && i.val === null); onInput?.(); });
  return i;
}
export function textIn({ value = '', max = 200, placeholder = '', area = false, type = 'text', onInput } = {}) {
  const i = h(area ? 'textarea.adm-in' : 'input.adm-in', { maxlength: max, placeholder, autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'false', ...(area ? { rows: 3 } : { type }) });
  i.value = value; if (onInput) i.addEventListener('input', onInput); return i;
}
/** Kalit (yoqish/o'chirish): .on qiymati */
export function toggle(on, onChange, label = '') {
  const b = h('button.switch.adm-switch', { type: 'button', role: 'switch', 'aria-label': label || null });
  const paint = () => b.setAttribute('aria-checked', String(b.on));
  b.on = !!on; paint();
  b.addEventListener('click', () => { b.on = !b.on; paint(); onChange?.(b.on); });
  b.set = (v) => { b.on = !!v; paint(); };
  return b;
}
/** Segment tugmalar: seg([[qiymat, matn], ...], tanlangan, o'zgarganda) — .value */
export function seg(opts, value, onChange, cls = '') {
  const s = h(`div.adm-seg${cls ? `.${cls}` : ''}`, { role: 'radiogroup' });
  const paint = () => { for (const b of s.children) b.setAttribute('aria-checked', String(b.dataset.v === s.value)); };
  for (const [v, text, icon] of opts) {
    s.append(h('button', { type: 'button', role: 'radio', 'data-v': v, onclick: () => { s.value = v; paint(); onChange?.(v); } }, icon ? ic(icon) : null, h('span', text)));
  }
  s.value = value; paint(); s.set = (v) => { s.value = v; paint(); };
  return s;
}
/** Holat belgisi: chip('Faol', 'live') */
export const chip = (text, kind = '') => h(`span.adm-chip${kind ? `.${kind}` : ''}`, text);
export const loading = (text = 'Yuklanmoqda…') => h('div.adm-loading', h('i'), h('span', text));
export const empty = (icon, text) => h('div.adm-empty', ic(icon), h('p', text));
export function failBox(e, retry) { return h('div.adm-fail', ic('o-warn'), h('p', errText(e)), retry ? h('button.adm-btn', { type: 'button', onclick: retry }, ic('o-pulse'), 'Qayta urinish') : null); }

/** Tugma: btn('Saqlash', fn, 'gold', 'o-save') */
export const btn = (text, onclick, kind = '', icon = null, attrs = {}) => h(`button.adm-btn${kind ? `.${kind}` : ''}`, { type: 'button', onclick, ...attrs }, icon ? ic(icon) : null, text ? h('span', text) : null);
/** Ishlayotgan tugma: amal tugaguncha o'chirilgan va "…" ko'rsatadi */
export async function busy(b, fn) {
  if (b.disabled) return undefined;
  const old = b.querySelector('span')?.textContent; b.disabled = true; b.classList.add('wait');
  try { return await fn(); } finally { b.disabled = false; b.classList.remove('wait'); if (old !== undefined && b.querySelector('span')) b.querySelector('span').textContent = old; }
}

// ---------- oyna va xabar ----------
let toastT = 0;
/** Qisqa xabar (panel tepasida) */
export function toast(text, kind = 'ok') {
  let t = document.getElementById('admToast');
  if (!t) { t = h('div.adm-toast', { id: 'admToast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.className = `adm-toast ${kind}`; t.replaceChildren(ic(kind === 'err' ? 'o-warn' : 'o-check'), h('span', text));
  void t.offsetWidth; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), kind === 'err' ? 5200 : 3200);
}
let openDialog = null;
/** Tasdiqlash oynasi: true — tasdiqlandi */
export function confirmBox({ title, text, yes = 'Tasdiqlash', no = 'Bekor qilish', danger = false, details = null }) {
  closeDialog();
  return new Promise((resolve) => {
    const done = (v) => { if (openDialog?.el !== v0) return; closeDialog(v); };
    const yb = h(`button.btn.wide.${danger ? 'danger-btn' : 'gold'}`, { type: 'button', onclick: () => done(true) }, yes);
    const nb = h('button.btn.wide.ghost', { type: 'button', onclick: () => done(false) }, no);
    const v0 = h('div.adm-dialog', { role: 'alertdialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === v0) done(false); } },
      h('div.adm-dialog-card', h(`div.adm-dialog-ic${danger ? '.danger' : ''}`, ic(danger ? 'o-warn' : 'o-shield')), h('h3', title), text ? h('p', text) : null, details, yb, nb));
    document.body.append(v0); void v0.offsetWidth; v0.classList.add('show'); nb.focus({ preventScroll: true });
    openDialog = { el: v0, resolve };
  });
}
/** Ochiq tasdiq oynasini yopadi (orqaga tugmasi): ochiq bo'lsa true */
export function closeDialog(v = false) {
  const d = openDialog; if (!d) return false;
  openDialog = null; d.el.classList.remove('show'); setTimeout(() => d.el.remove(), 200); d.resolve(v);
  return true;
}
