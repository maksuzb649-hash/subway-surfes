// MAXFIY ADMIN PANEL: kirish oynasi, panel qobig'i (bo'limlar, sessiya, chiqish) va Xavfsizlik bo'limi.
// Parol koddagi biror joyda yo'q: u faqat serverga yuboriladi va serverda bcrypt izi bilan solishtiriladi.
// Sessiya kaliti faqat xotirada turadi (saqlanmaydi): panel yopilsa yoki ilova qayta ochilsa — qaytadan kirish kerak.
// Serverda ham sessiya 30 daqiqa harakatsizlikdan va 8 soatdan keyin yopiladi, noto'g'ri urinishlar cheklangan.
import { rpc, RpcError } from '../live/net.js';
import { h, ic, num, when, ago, errText, field, textIn, seg, chip, loading, empty, failBox, btn, busy, toast, confirmBox, closeDialog } from './kit.js';
import { statsView, pricesView, grantsView, adsView, gameView, messagesView, playersView } from './views.js';
import { ranksView, abilitiesView, premiumView, grantSelf } from './views2.js';

const TABS = [
  ['stats', 'Statistika', 'o-chart', statsView],
  ['prices', 'Narxlar', 'i-coin', pricesView],
  ['ranks', 'Ranklar', 'i-rank', ranksView],
  ['abilities', 'Qobiliyatlar', 'i-up', abilitiesView],
  ['premium', 'Premium', 'o-crown', premiumView],
  ['grants', 'Tarqatish', 'i-gem', grantsView],
  ['ads', 'Reklama', 'o-mega', adsView],
  ['game', 'O‘yin', 'i-gear', gameView],
  ['messages', 'Xabarlar', 'o-mail', messagesView],
  ['players', 'O‘yinchilar', 'o-users', playersView],
  ['security', 'Xavfsizlik', 'o-lock', securityView],
];
const IDLE_MS = 30 * 60000;
const inputMode = (on) => { try { window.AndroidApp?.setInputMode?.(on); } catch { /* brauzerda kerak emas */ } };

let cssP = null;
/** Panel uslubi faqat kerak bo'lganda yuklanadi */
function loadCss() {
  return (cssP ||= new Promise((res) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/admin.css';
    l.onload = () => res(true); l.onerror = () => { cssP = null; res(false); }; document.head.append(l);
  }));
}

/** Server sessiyasi: har chaqiruvda kalit qo'shiladi; sessiya tugasa — panel yopilib, kirish oynasi qayta chiqadi */
class Session {
  constructor(token, expiresAt, onEnd) { this.token = token; this.exp = new Date(expiresAt).getTime() || Date.now() + 8 * 36e5; this.last = Date.now(); this.onEnd = onEnd; this.alive = true; }
  async call(fn, args = {}) {
    if (!this.alive) throw new RpcError('admin_required');
    try { const r = await rpc(fn, { p_token: this.token, ...args }); this.last = Date.now(); return r; } catch (e) {
      // xato bilan tugagan so'rovda server sessiya vaqtini yangilamaydi (tranzaksiya bekor bo'ladi), shuning uchun bu yerda ham yo'q
      if (e instanceof RpcError && (e.code === 'admin_required' || e.code === 'admin_expired')) { this.alive = false; this.onEnd?.(e.code); }
      throw e;
    }
  }
  get left() { return Math.max(0, Math.min(this.last + IDLE_MS, this.exp) - Date.now()); }
  async logout() { if (!this.alive) return; this.alive = false; try { await rpc('tr_admin_logout', { p_token: this.token }, { timeout: 6000 }); } catch { /* server baribir 30 daqiqada yopadi */ } }
}

// =====================================================================================================================
// Kirish oynasi
// =====================================================================================================================
let login = null;
function showLogin(ctx, reason = '') {
  closeLogin();
  const pw = h('input.adm-in.pw', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 200, enterkeyhint: 'go', 'aria-label': 'Parol', placeholder: 'Parol' });
  const eye = h('button.adm-eye', { type: 'button', 'aria-label': 'Parolni ko‘rsatish', 'aria-pressed': 'false' }, ic('o-eye'));
  eye.addEventListener('click', () => { const show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(show)); pw.focus(); });
  const err = h('p.adm-login-err', { role: 'alert' }, reason);
  const go = h('button.btn.wide.gold', { type: 'submit' }, h('span', 'KIRISH'));
  const no = h('button.btn.wide.ghost', { type: 'button' }, 'BEKOR QILISH');
  const form = h('form.adm-login-card', { novalidate: true },
    h('div.adm-seal', ic('o-shield')), h('h2', 'MAXFIY ADMIN PANEL'), h('p', 'Ega ekanligingizni tasdiqlang.'),
    h('div.adm-pwrow', pw, eye), err, go, no);
  const v = h('div.adm-login', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'MAXFIY ADMIN PANEL' }, form);
  const close = () => { closeLogin(); };
  no.addEventListener('click', () => { ctx.audio?.play?.('click'); close(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (go.disabled) return;
    const p = pw.value; if (!p) { err.textContent = 'Parolni kiriting.'; pw.focus(); return; }
    go.disabled = true; no.disabled = true; go.firstChild.textContent = 'TEKSHIRILMOQDA…'; err.textContent = '';
    try {
      const r = await rpc('tr_admin_login', { p_password: p });
      pw.value = '';
      if (!r || typeof r.token !== 'string' || !/^[0-9a-f]{64}$/.test(r.token)) throw new RpcError('server');
      close(); openPanel(ctx, r);
    } catch (ex) {
      pw.value = ''; pw.focus();
      err.textContent = ex instanceof RpcError && ex.code === 'admin_bad_password' && Number.isInteger(ex.detail?.left)
        ? (ex.detail.left > 0 ? `Parol noto‘g‘ri. Yana ${ex.detail.left} ta urinish qoldi.` : 'Parol noto‘g‘ri. Kirish 15 daqiqaga qulflandi.') : errText(ex);
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); navigator.vibrate?.(60);
    } finally { if (go.isConnected) { go.disabled = false; no.disabled = false; go.firstChild.textContent = 'KIRISH'; } }
  });
  document.body.append(v); void v.offsetWidth; v.classList.add('show'); inputMode(true);
  setTimeout(() => pw.focus({ preventScroll: true }), 250);
  login = { v, close };
  ctx.game.adminLogin = { close: () => { if (!login) return false; closeLogin(); return true; } };
}
function closeLogin() {
  const l = login; if (!l) return; login = null;
  l.v.classList.remove('show'); setTimeout(() => l.v.remove(), 220);
  if (!document.getElementById('admin')?.classList.contains('show')) inputMode(false);
}

// =====================================================================================================================
// Panel
// =====================================================================================================================
let panel = null;
function openPanel(ctx, auth) {
  panel?.destroy();
  const P = {}; panel = P;
  const S = new Session(auth.token, auth.expires_at, (code) => { if (panel === P) end(code === 'admin_expired' ? 'Sessiya vaqti tugadi. Qaytadan kiring.' : 'Sessiya yopildi. Qaytadan kiring.'); });
  const vctx = { S, game: ctx.game, ui: ctx.ui, live: ctx.live, save: ctx.save, sel: new Map(), nav: (tab, opts) => go(tab, opts), refreshGame: () => ctx.live?.kick?.(800) };
  let cur = null;
  const body = h('main.adm-body', { id: 'admBody' });
  const nav = h('nav.adm-nav', { role: 'tablist', 'aria-label': 'Bo‘limlar' }, TABS.map(([k, label, icon]) => h('button', { type: 'button', role: 'tab', 'data-k': k, onclick: () => go(k) }, ic(icon), h('span', label))));
  const timer = h('small.adm-timer');
  const out = btn('Chiqish', () => exit(true), 'ghost.danger', 'o-logout');
  const head = h('header.adm-top', h('div.adm-brand', h('span.adm-brand-ic', ic('o-shield')), h('div', h('b', 'MAXFIY ADMIN PANEL'), timer)), out);
  let sec = document.getElementById('admin');
  if (!sec) { sec = h('section.screen.solid.adm', { id: 'admin', 'aria-label': 'MAXFIY ADMIN PANEL' }); document.body.append(sec); }
  sec.replaceChildren(head, nav, body);
  async function go(tab, opts) {
    const def = TABS.find((t) => t[0] === tab); if (!def) return;
    if (cur?.leave && !(await cur.leave())) return;
    for (const b of nav.children) b.setAttribute('aria-selected', String(b.dataset.k === tab));
    nav.querySelector(`[data-k="${tab}"]`)?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
    cur = def[3](vctx, opts || {}); body.replaceChildren(cur.el); body.scrollTop = 0;
  }
  const tick = () => {
    const l = S.left; if (!S.alive) return;
    if (l <= 0) { S.alive = false; end('30 daqiqa harakatsizlik: sessiya yopildi. Qaytadan kiring.'); return; }
    const m = Math.ceil(l / 60000); timer.textContent = `Sessiya: ${m} daqiqa · har amalda yangilanadi`; timer.classList.toggle('warn', m <= 3);
  };
  const iv = setInterval(tick, 15000); tick();
  // ilova fonda uzoq tursa: qaytganda server sessiyani tekshiradi
  const vis = () => { if (!document.hidden && S.alive) S.call('tr_admin_check').catch(() => {}); };
  document.addEventListener('visibilitychange', vis);
  async function exit(ask) {
    if (ask && !await confirmBox({ title: 'Paneldan chiqish', text: 'Admin sessiyasi yopiladi. Qayta kirish uchun parol kerak bo‘ladi.', yes: 'Chiqish', danger: true })) return;
    if (cur?.leave && !(await cur.leave())) return;
    await S.logout(); P.destroy(); toast('Admin paneldan chiqildi.');
    ctx.game.state = 'settings'; ctx.ui.show('settings');
  }
  function end(msg) { P.destroy(); ctx.game.state = 'settings'; ctx.ui.show('settings'); showLogin(ctx, msg); }
  P.destroy = () => {
    if (panel === P) panel = null;
    clearInterval(iv); document.removeEventListener('visibilitychange', vis); closeDialog();
    sec.replaceChildren(); sec.classList.remove('show'); inputMode(false); ctx.game.adminUI = null;
  };
  /** Orqaga: ochiq oyna → bo'lim ichidagi oyna → chiqishni so'rash */
  ctx.game.adminUI = {
    back: () => { if (closeDialog()) return true; if (cur?.back?.()) return true; exit(true); return true; },
    hide: () => { P.destroy(); },
    grantSelf: (id) => grantSelf(vctx, id),          // premium ko'rish rejimidagi "O'ZIMGA BERISH"
  };
  inputMode(true);
  ctx.game.open('admin');
  go('stats');
}

// =====================================================================================================================
// Xavfsizlik: sessiyalar, parol, kirish va o'zgarishlar tarixi, zaxira, xatolar
// =====================================================================================================================
const LOGIN_R = { ok: ['Kirdi', 'live'], bad_password: ['Noto‘g‘ri parol', 'bad'], locked: ['Qulflangan', 'bad'], expired: ['Sessiya tugadi', 'soon'], logout: ['Chiqdi', 'off'], unlock: ['Qulf ochildi', 'soon'], not_configured: ['Parol o‘rnatilmagan', 'bad'] };
const ACTION = { config: 'Sozlama o‘zgardi', grant: 'Sovg‘a yuborildi', grant_items: 'Rank/mahsulot berildi', message: 'Xabar yuborildi', ad_save: 'Reklama saqlandi', ad_delete: 'Reklama o‘chirildi', event_save: 'Tadbir saqlandi', event_delete: 'Tadbir o‘chirildi', password: 'Parol almashtirildi', session_revoke: 'Sessiya yopildi', backup: 'Zaxira olindi', backup_export: 'Zaxira yuklab olindi' };
const SECTION = { prices: 'Narxlar', economy: 'Iqtisod', missions: 'Missiyalar', speed: 'Tezlik', powers: 'Bonuslar', shop: 'Do‘kon', notice: 'Bildirishnoma', ranks: 'Ranklar', abilities: 'Qobiliyatlar', premium: 'Premium do‘kon' };
const ua = (s) => { if (!s) return 'noma’lum qurilma'; const m = /Android [\d.]+/.exec(s) || /iPhone|iPad|Windows NT [\d.]+|Mac OS X|Linux/.exec(s); const app = /ToshkentRunnerApp/.test(s) ? 'ilova' : /Chrome\/\d+/.exec(s)?.[0] || ''; return [m?.[0], app].filter(Boolean).join(' · ') || s.slice(0, 40); };
const card = (title, icon, ...kids) => h('section.adm-card', h('header.adm-card-h', ic(icon), h('h3', title)), ...kids);

function securityView(ctx) {
  const S = ctx.S, el = h('div.adm-view');
  // sessiyalar
  const sess = h('div.adm-list');
  const loadSess = async () => {
    sess.replaceChildren(loading());
    try {
      const list = await S.call('tr_admin_sessions');
      sess.replaceChildren(...list.map((s) => h('div.adm-li', h('div.adm-li-ic', ic(s.current ? 'o-shield' : 'o-devices')), h('div.adm-li-m', h('b', ua(s.ua), ' ', s.current ? chip('shu qurilma', 'live') : null), h('small', `${s.ip || '?'} · kirgan: ${when(s.created_at)} · faol: ${ago(s.last_at)}`)),
        s.current ? null : btn('Yopish', async () => { try { await S.call('tr_admin_session_revoke', { p_session: s.id }); toast('Sessiya yopildi.'); loadSess(); } catch (e) { toast(errText(e), 'err'); } }, 'ghost.danger'))));
      if (list.length > 1) sess.append(btn('Boshqa hamma sessiyalarni yopish', async () => { try { const r = await S.call('tr_admin_session_revoke', { p_all_others: true }); toast(`${r.revoked} ta sessiya yopildi.`); loadSess(); } catch (e) { toast(errText(e), 'err'); } }, 'ghost.danger', 'o-logout'));
    } catch (e) { sess.replaceChildren(failBox(e, loadSess)); }
  };
  // parol
  const oldP = textIn({ type: 'password', max: 200 }), newP = textIn({ type: 'password', max: 72 }), repP = textIn({ type: 'password', max: 72 });
  for (const i of [oldP, newP, repP]) { i.autocomplete = 'off'; i.autocapitalize = 'off'; }
  const change = btn('Parolni almashtirish', null, 'gold', 'o-key');
  change.addEventListener('click', () => busy(change, async () => {
    const n = newP.value;
    if (!oldP.value) { toast('Hozirgi parolni kiriting.', 'err'); return; }
    if (n.length < 10 || !/[A-Za-z]/.test(n) || !/\d/.test(n)) { toast('Yangi parol kamida 10 belgi, harf va raqamdan iborat bo‘lsin.', 'err'); return; }
    if (n !== repP.value) { toast('Yangi parol takrori mos emas.', 'err'); return; }
    if (n === oldP.value) { toast('Yangi parol eskisidan farq qilsin.', 'err'); return; }
    try { await S.call('tr_admin_password', { p_old: oldP.value, p_new: n }); oldP.value = newP.value = repP.value = ''; toast('Parol almashtirildi. Boshqa sessiyalar yopildi.'); loadSess(); loadHist(); }
    catch (e) { toast(e instanceof RpcError && e.code === 'admin_bad_password' ? 'Hozirgi parol noto‘g‘ri.' : errText(e), 'err'); }
  }));
  // tarix
  const hist = h('div.adm-list'); let kind = 'logins', off = 0;
  const kinds = seg([['logins', 'Kirishlar'], ['changes', 'O‘zgarishlar']], kind, (v) => { kind = v; off = 0; loadHist(); }, 'small');
  const item = (x) => {
    if (kind === 'logins') { const [t, c] = LOGIN_R[x.reason] || [x.reason, '']; return h('div.adm-li', h('div.adm-li-ic', ic(x.ok ? 'o-check' : 'o-warn')), h('div.adm-li-m', h('b', chip(t, c), ' ', ua(x.ua)), h('small', `${when(x.at)} · ${x.ip || '?'}`))); }
    const what = x.action === 'config' ? `${ACTION.config}: ${SECTION[x.target] || x.target}` : `${ACTION[x.action] || x.action}${x.action === 'grant' && x.detail ? ` — ${[x.detail.coins ? `${num(x.detail.coins)} tanga` : '', x.detail.diamonds ? `${num(x.detail.diamonds)} olmos` : ''].filter(Boolean).join(' + ')}, ${num(x.detail.targets)} kishi` : ''}${x.action === 'message' && x.detail?.title ? ` — “${x.detail.title}”` : ''}${['ad_save', 'ad_delete'].includes(x.action) && x.detail?.title ? ` — “${x.detail.title}”` : ''}`;
    return h('div.adm-li', h('div.adm-li-ic', ic('o-edit')), h('div.adm-li-m', h('b', what), h('small', `${when(x.at)} · ${x.ip || '?'}`)));
  };
  async function loadHist(more) {
    if (!more) hist.replaceChildren(loading());
    try {
      const list = await S.call('tr_admin_history', { p_kind: kind, p_offset: off });
      if (!more) hist.replaceChildren(); hist.querySelector('.adm-more')?.remove();
      if (!list.length && !off) hist.append(empty('o-clock', 'Yozuv yo‘q'));
      hist.append(...list.map(item));
      if (list.length === 50) hist.append(btn('Ko‘proq', () => { off += 50; loadHist(true); }, 'ghost.adm-more'));
    } catch (e) { hist.replaceChildren(failBox(e, () => loadHist())); }
  }
  // zaxira
  const backs = h('div.adm-list');
  const android = !!window.AndroidApp;
  const exportB = async (b) => {
    let d; try { d = await S.call('tr_admin_backup_export', { p_id: b.id }); } catch (e) { toast(errText(e), 'err'); return; }
    const text = JSON.stringify(d, null, 1), name = `toshkent-runner-zaxira-${b.id}.json`;
    if (android) { try { await navigator.clipboard.writeText(text); toast('Zaxira (JSON) buferga nusxalandi.'); } catch { toast('Buferga nusxalab bo‘lmadi. Zaxirani brauzer versiyasida yuklab oling.', 'err'); } return; }
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  const loadBacks = async () => {
    backs.replaceChildren(loading());
    try {
      const list = await S.call('tr_admin_backups');
      backs.replaceChildren(...(list.length ? list.map((b) => h('div.adm-li', h('div.adm-li-ic', ic('o-server')), h('div.adm-li-m', h('b', when(b.at), ' ', chip(b.kind === 'auto' ? 'avtomatik' : 'qo‘lda', b.kind === 'auto' ? '' : 'gold')), h('small', `${num(b.counts?.players)} o‘yinchi · ${num(b.counts?.ads)} reklama · ${num(b.counts?.events)} tadbir · ${Math.max(1, Math.round(b.size / 1024))} KB`)),
        btn(android ? 'Nusxa' : 'Yuklab olish', () => exportB(b), 'ghost', android ? 'o-copy' : 'o-down'))) : [empty('o-server', 'Hali zaxira yo‘q (har kuni avtomatik olinadi)')]));
    } catch (e) { backs.replaceChildren(failBox(e, loadBacks)); }
  };
  const mk = btn('Hozir zaxira olish', null, 'ghost', 'o-save');
  mk.addEventListener('click', () => busy(mk, async () => { try { await S.call('tr_admin_backup_create'); toast('Zaxira olindi.'); loadBacks(); } catch (e) { toast(errText(e), 'err'); } }));
  // xatolar
  const errs = h('div.adm-list');
  const loadErrs = async () => {
    errs.replaceChildren(loading());
    try { const list = await S.call('tr_admin_errors'); errs.replaceChildren(...(list.length ? list.map((x) => h('div.adm-li', h('div.adm-li-ic', ic('o-warn')), h('div.adm-li-m', h('b.mono', x.message), h('small', `${num(x.n)} marta · oxirgisi ${when(x.last)} · ${(x.versions || []).filter(Boolean).join(', ')}`)))) : [empty('o-check', 'So‘nggi 7 kunda xato yozilmagan')])); } catch (e) { errs.replaceChildren(failBox(e, loadErrs)); }
  };
  el.append(
    h('div.adm-head', h('div', h('h2', 'Xavfsizlik'), h('p', 'Parol faqat serverda tekshiriladi (bcrypt). 15 daqiqada 5 ta noto‘g‘ri urinishdan keyin kirish qulflanadi. Har bir kirish va o‘zgarish tarixga yoziladi va o‘chirib bo‘lmaydi.'))),
    h('div.adm-grid2', card('Faol sessiyalar', 'o-devices', sess), card('Parolni almashtirish', 'o-key', field('Hozirgi parol', oldP), field('Yangi parol', newP, 'kamida 10 belgi, harf va raqam'), field('Yangi parol (takror)', repP), h('div.adm-actions', change))),
    card('Tarix', 'o-clock', kinds, hist),
    h('div.adm-grid2', card('Zaxira nusxalar', 'o-server', h('p.adm-sub', 'Har kuni avtomatik (oxirgi 7 tasi) va qo‘lda (oxirgi 10 tasi). O‘yinchilarning maxfiy kalitlari zaxiraga kirmaydi.'), h('div.adm-actions', mk), backs), card('Xatolar (7 kun)', 'o-warn', errs)),
  );
  loadSess(); loadHist(); loadBacks(); loadErrs();
  return { el };
}

/** Maxfiy harakatdan keyin chaqiriladi: kirish oynasi (panel ochiq bo'lsa — o'zi) */
export async function openAdmin(ctx) {
  const ok = await loadCss();
  if (!ok) { ctx.ui.toast('Fayllarni yuklab bo‘lmadi'); return; }
  if (panel) { ctx.game.open('admin'); return; }
  showLogin(ctx);
}
