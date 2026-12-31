// Online interfeys uchun kichik yordamchilar: element yaratish, belgilar, avatar, vaqt, oynalar (pastdan chiquvchi ro'yxat,
// tasdiqlash, matn kiritish) va qisqa xabarlar. Hammasi o'yinning dizayn tokenlaridan foydalanadi (css/online.css).
import { tt } from '../i18n.js';
import { lang, date as fullDate } from '../../ui/i18n.js';

/** h('div.card.x', { on: { click }, title: '…' }, ...bolalar) */
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'on') for (const ev in v) e.addEventListener(ev, v[ev]);
      else if (k === 'style') Object.assign(e.style, v);
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k === 'cls') e.className += ` ${v}`;
      else if (typeof v === 'boolean' || (k in e && typeof v !== 'string')) e[k] = v;
      else e.setAttribute(k, v);
    }
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}

export function ic(name, cls = 'ic') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#${name}`); s.append(u); return s;
}

/** Tugma: belgi + matn (yoki faqat belgi, aria-label bilan) */
export function btn(cls, icon, text, fn, aria) {
  const b = h(`button.${cls}`, { type: 'button', on: { click: (e) => { e.stopPropagation(); fn?.(e); } } });
  if (icon) b.append(ic(icon)); if (text) b.append(h('span', null, text));
  if (aria || !text) b.setAttribute('aria-label', aria || text || '');
  return b;
}

const COLORS = ['#ff8a5c', '#ffcf3f', '#6ee04f', '#3fe0d6', '#5fb2ff', '#b48cff', '#ff7ab6', '#ff6b73'];
const hash = (s) => { let x = 7; for (const ch of String(s || '')) x = (x * 31 + ch.codePointAt(0)) | 0; return Math.abs(x); };
/** Avatar: rasm bo'lsa rasm, bo'lmasa ismning birinchi harfi rangli doirada */
export function avatar(name, url, size = 44, online = false) {
  const a = h('span.av', { style: { width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.42)}px` } });
  a.style.setProperty('--avc', COLORS[hash(name) % COLORS.length]);
  const letter = (String(name || '?').trim()[0] || '?').toUpperCase();
  if (url) {
    const im = h('img', { alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', draggable: false });
    im.addEventListener('error', () => { im.remove(); a.textContent = letter; if (online) a.append(h('i.onl')); });
    im.src = url; a.append(im);
  } else a.textContent = letter;
  if (online) a.append(h('i.onl'));
  return a;
}

// ---------- vaqt ----------
const two = (n) => String(n).padStart(2, '0');
export const hm = (ts) => { const d = new Date(ts); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export function dayLabel(ts) {
  const d = new Date(ts), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return tt('today'); if (sameDay(d, y)) return tt('yesterday');
  return fullDate(d.getTime());
}
/** Ro'yxat uchun qisqa vaqt: bugun — soat, kecha — "Kecha", aks holda kun.oy */
export function shortTime(ts) {
  if (!ts) return '';
  const d = new Date(ts), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return hm(ts); if (sameDay(d, y)) return tt('yesterday');
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}${d.getFullYear() !== now.getFullYear() ? `.${String(d.getFullYear()).slice(2)}` : ''}`;
}
/** Sana-vaqt: bugun — soat, aks holda kun.oy soat */
export function stamp(ts) { if (!ts) return ''; const d = new Date(ts); return sameDay(d, new Date()) ? hm(ts) : `${shortTime(ts)} ${hm(ts)}`; }
export function seen(ts) {
  if (!ts) return tt('recently');
  const s = (Date.now() - new Date(ts).getTime()) / 1000;
  if (s < 3600) return tt('lastSeen', { t: tt('minutes', { n: Math.max(1, Math.round(s / 60)) }) });
  const d = new Date(ts), now = new Date();
  return tt('lastSeen', { t: sameDay(d, now) ? hm(ts) : `${shortTime(ts)} ${hm(ts)}` });
}
export const dur = (sec) => { const s = Math.max(0, Math.round(sec || 0)); return `${Math.floor(s / 60)}:${two(s % 60)}`; };
export const num = (n) => new Intl.NumberFormat(lang() === 'en' ? 'en-US' : 'ru-RU').format(Math.round(n || 0)).replace(/\u00a0/g, ' ');
export const bytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n > 1024 ? `${Math.round(n / 1024)} KB` : `${n || 0} B`);

// ---------- oynalar (online qatlamida) ----------
let layer = null;
function root() { if (!layer) { layer = h('div.on-layer', { id: 'onLayer' }); document.body.append(layer); } return layer; }
const stack = [];
/** Ochiq oyna bo'lsa yopadi (telefonning "orqaga" tugmasi uchun) */
export function closeTop() { const t = stack.at(-1); if (!t) return false; t.close(null); return true; }
export const hasModal = () => stack.length > 0;

function modal(content, cls = '') {
  return new Promise((resolve) => {
    const veil = h(`div.on-modal${cls ? `.${cls}` : ''}`, { role: 'dialog', 'aria-modal': 'true' });
    const item = { close: (v) => { veil.classList.remove('show'); stack.splice(stack.indexOf(item), 1); setTimeout(() => veil.remove(), 200); resolve(v); } };
    veil.addEventListener('click', (e) => { if (e.target === veil) item.close(null); });
    veil.append(content(item.close)); root().append(veil); stack.push(item);
    requestAnimationFrame(() => veil.classList.add('show'));
    setTimeout(() => veil.querySelector('[autofocus]')?.focus({ preventScroll: true }), 60);
  });
}

/** Pastdan chiquvchi amallar ro'yxati: items = [{ key, icon, text, danger }] → tanlangan key yoki null */
export function sheet(title, items, head) {
  return modal((close) => h('div.on-sheet',
    null,
    head || null,
    title ? h('div.sh-title', null, title) : null,
    items.filter(Boolean).map((it) => btn(`sh-item${it.danger ? '.bad' : ''}`, it.icon, it.text, () => close(it.key))),
    btn('sh-item.cancel', null, tt('cancel'), () => close(null))), 'bottom');
}

export function confirmBox(title, text, yes, danger = true) {
  return modal((close) => h('div.card.panel.on-dialog', null,
    h('h3', null, title), text ? h('p', null, text) : null,
    btn(`btn.wide${danger ? '.danger-btn' : '.gold'}`, null, yes || tt('yes'), () => close(true)),
    btn('btn.wide.ghost', null, tt('cancel'), () => close(false)))).then((v) => !!v);
}

/** Matn kiritish: { value, placeholder, max, multi, hint } → matn yoki null */
export function promptBox(title, o = {}) {
  return modal((close) => {
    const f = h(o.multi ? 'textarea.on-input' : 'input.on-input', { value: o.value || '', placeholder: o.placeholder || '', maxLength: o.max || 200, rows: o.multi ? 4 : undefined, autofocus: true, enterkeyhint: 'done' });
    const ok = () => { const v = f.value.trim(); if (o.min && v.length < o.min) { f.classList.add('bad'); f.focus(); return; } close(v); };
    if (!o.multi) f.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    // ixtiyoriy tekshiruv (masalan, taxallus bandmi): yozish to'xtagach serverdan so'raladi, faqat ko'rsatma — saqlashni server baribir tekshiradi
    const chk = o.check ? h('small.phint.chk', { role: 'status', 'aria-live': 'polite' }) : null; let ct = 0, cseq = 0;
    if (o.check) f.addEventListener('input', () => {
      clearTimeout(ct); chk.textContent = ''; chk.className = 'phint chk'; const v = f.value.trim(); if (v.length < (o.min || 1) || v === (o.value || '')) return;
      ct = setTimeout(async () => { const my = ++cseq; let m = ''; try { m = await o.check(v); } catch { return; } if (my !== cseq) return; chk.textContent = m || '✓'; chk.className = `phint chk ${m ? 'bad' : 'ok'}`; }, 450);
    });
    return h('div.card.panel.on-dialog', null, h('h3', null, title), o.text ? h('p', null, o.text) : null, f, chk, o.hint ? h('small.phint', null, o.hint) : null,
      btn('btn.wide.gold', null, o.yes || tt('save'), ok), btn('btn.wide.ghost', null, tt('cancel'), () => close(null)));
  });
}

/** Erkin tarkibli oyna: build(close) → element */
export const custom = (build, cls) => modal(build, cls);

// ---------- qisqa xabar ----------
let toastEl = null, toastT = 0;
export function toast(text, o = {}) {
  if (!toastEl) { toastEl = h('div.on-toast', { role: 'status', 'aria-live': 'polite' }); document.body.append(toastEl); }
  toastEl.replaceChildren(); toastEl.className = `on-toast${o.bad ? ' bad' : ''}${o.tap ? ' tap' : ''}`;
  if (o.avatar) toastEl.append(o.avatar);
  toastEl.append(h('div.tx', null, o.title ? h('b', null, o.title) : null, h('span', null, text)));
  toastEl.onclick = o.tap ? () => { toastEl.classList.remove('go'); o.tap(); } : null;
  void toastEl.offsetWidth; toastEl.classList.add('go');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('go'), o.ms || 2600);
}

export const spinner = (text) => h('div.on-wait', null, h('i.spin'), text ? h('span', null, text) : null);
export function empty(icon, text, action) { return h('div.on-empty', null, ic(icon), h('p', null, text), action || null); }

/** Nusxa olish (clipboard yopiq bo'lsa ham ishlaydigan zaxira bilan) */
export async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* eski usul */ }
  const t = h('textarea', { value: s, style: { position: 'fixed', opacity: '0' } }); document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* yo'q */ } t.remove(); return ok;
}
