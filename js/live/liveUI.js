// Server qismining o'yinchiga ko'rinadigan tomoni: menyudagi tasma (bildirishnoma, tadbir, reklama), maxsus reklama oynasi,
// do'kon va "o'yin tugadi" oynasidagi reklama, egadan kelgan xabarlar, sovg'alar va obunaning kunlik sovg'asi.
// Reklama va xabarlar faqat menyuda ochiladi: yugurish paytida hech narsa chiqmaydi (o'yinga xalaqit bermaydi).
import { adsFor, activeEvents, live as econ, safeUrl, subTier } from '../logic/economy.js';
import { dayKey } from '../logic/progress.js';
import { productById } from '../logic/premium.js';
import { productName } from '../ui/rankUI.js';
import { t } from '../ui/i18n.js';
import { fmt } from '../ui/text.js';
import { fitIcon } from '../ui/iconfit.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const sym = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#${id}`); s.append(u); return s; };
const IN_RUN = ['count', 'play', 'dying', 'pause', 'revive'];

/** Reklama havolasi: Android ilovada tizim brauzerida, brauzerda yangi oynada (faqat https) */
export function openUrl(url) {
  if (!safeUrl(url)) return false;
  const b = window.AndroidApp;
  if (b?.openExternal) b.openExternal(url); else window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}
/** Qolgan vaqt: 3 kun / 5 soat / 20 daqiqa */
export function leftText(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000));
  return m >= 1440 ? t('leftD', { n: Math.floor(m / 1440) }) : m >= 60 ? t('leftH', { n: Math.floor(m / 60) }) : t('leftM', { n: m });
}
const mulText = (m) => String(Math.round(m * 100) / 100).replace('.', ',');

export class LiveView {
  constructor({ ui, game, live, save, audio }) {
    Object.assign(this, { ui, game, live, save, audio });
    this.feedI = 0; this.feedT = 0; this.popupDone = false; this.seen = new Map(); this.gifts = []; this.modal = null;
    ui.onScreen = (name) => this.screen(name);
    ui.onShop = (nodes) => this.shopAd(nodes);
    ui.liveModal = () => this.closeModal();
    live.view = this;
  }

  // ---------- ekran almashganda ----------
  screen(name) {
    if (name !== 'menu') { this.closeModal('screen'); this.stopFeed(); }
    if (name === 'menu') { this.feed(); this.subGift(); this.flushGifts(); clearTimeout(this.menuT); this.menuT = setTimeout(() => this.menuModals(), 1100); }
    if (name === 'over') { this.overAd(); this.flushGifts(); }
  }
  get inMenu() { return this.game?.state === 'menu' && this.ui.cur === 'menu' && !this.ui.confirming; }

  // ---------- server xabarlari ----------
  playerCode(code) { this.ui.setPlayerCode?.(code); }
  configChanged() {
    const c = this.ui.cur;
    if (c === 'menu') this.feed();
    else if (['shop', 'heroes', 'inventory'].includes(c) && !IN_RUN.includes(this.game?.state)) this.ui.show(c);
  }
  gift(g) { this.gifts.push(g); if (!IN_RUN.includes(this.game?.state)) this.flushGifts(); }
  flushGifts() {
    if (!this.gifts.length) return;
    const all = this.gifts.splice(0), coins = all.reduce((s, g) => s + g.coins, 0), diamonds = all.reduce((s, g) => s + g.diamonds, 0);
    const items = [...new Set(all.flatMap((g) => g.items || []))].map((id) => productById(id)).filter(Boolean).map(productName);
    const what = [coins ? t('giftCoins', { n: fmt(coins) }) : '', diamonds ? t('giftGems', { n: fmt(diamonds) }) : '', ...items].filter(Boolean).join(', ');
    this.ui.coins(); if (what) { this.ui.toast(t('giftT', { what }), true); this.audio?.play?.('achieve'); }
  }
  messages() { if (this.inMenu && !this.modal) this.menuModals(); }

  /** Obunaning kunlik sovg'asi (menyuga kelganda, kuniga bir marta) */
  subGift() {
    const tier = subTier(this.save.data.sub); if (!tier) return;
    const g = this.save.subDaily(dayKey(Date.now())); if (!g) return;
    const what = [g.coins ? t('giftCoins', { n: fmt(g.coins) }) : '', g.diamonds ? t('giftGems', { n: fmt(g.diamonds) }) : ''].filter(Boolean).join(', ');
    this.ui.coins(); if (what) this.ui.toast(t('subDaily', { t: t(tier === 'vip' ? 'tierVip' : 'tierPremium'), what }), true);
  }

  // ---------- menyu: navbat bilan xabar, keyin maxsus reklama (sessiyada bir marta) ----------
  menuModals() {
    if (!this.inMenu || this.modal) return;
    const m = this.live.nextMessage();
    if (m) { this.showMessage(m); return; }
    if (this.popupDone) return;
    const ad = adsFor('popup')[0];
    if (ad) { this.popupDone = true; this.showAd(ad); }
  }
  openModal(panel, onClose) {
    this.closeModal();
    const v = el('div', 'lmodal'); v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.append(panel);
    v.addEventListener('click', (e) => { if (e.target === v) this.closeModal('user'); });
    document.body.append(v); void v.offsetWidth; v.classList.add('show');
    this.modal = { v, onClose }; panel.querySelector('button')?.focus({ preventScroll: true });
  }
  /**
   * Ochiq oynani yopadi; yopilgan bo'lsa true (orqaga tugmasi uchun).
   * why: 'user' — o'yinchi yopdi (xabar o'qilgan hisoblanadi), 'screen' — ekran almashdi (xabar navbatga qaytadi)
   */
  closeModal(why = 'user') {
    const m = this.modal; if (!m) return false;
    this.modal = null; m.v.classList.remove('show'); setTimeout(() => m.v.remove(), 220); m.onClose?.(why);
    return true;
  }
  showMessage(m) {
    const p = el('div', 'card panel lpanel msg'), ic = el('div', 'msg-ic'), ok = el('button', 'btn wide play', t('msgOk'));
    ic.append(sym('o-mail'));
    const body = el('p', 'msg-body', m.body); p.append(ic, el('small', 'msg-from', t('msgFrom')), el('h2', '', m.title), body, ok);
    p.setAttribute('aria-label', t('newMsg'));
    ok.addEventListener('click', () => { this.audio?.play?.('click'); this.closeModal('user'); });
    this.openModal(p, (why) => {
      if (why === 'screen') { this.live.requeue(m); return; }                 // o'qilmadi: menyuga qaytganda yana chiqadi
      this.live.markRead(m.id); setTimeout(() => this.menuModals(), 450);
    });
  }
  showAd(ad) {
    const p = el('div', 'card panel lpanel adpop'), x = el('button', 'btn round x'), go = el('button', 'btn wide play', ad.button);
    x.append(fitIcon(sym('o-close'))); x.setAttribute('aria-label', t('adClose'));
    const media = this.adMedia(ad, 'adpop-img');
    p.append(x, el('span', 'tag adtag', t('adTag')), media, el('h2', '', ad.title)); if (ad.body) p.append(el('p', '', ad.body)); p.append(go);
    x.addEventListener('click', () => { this.audio?.play?.('click'); this.closeModal('user'); });
    go.addEventListener('click', () => { this.click(ad); this.closeModal('user'); });
    this.openModal(p); this.view(ad, 'popup');
  }

  // ---------- reklama ----------
  /** Rasm (bo'lsa) yoki belgi; rasm serverdan bir marta olinadi */
  adMedia(ad, cls) {
    const box = el('div', `${cls}${ad.img ? ' loading' : ' noimg'}`);
    if (!ad.img) { box.append(sym('o-mega')); return box; }
    const img = new Image(); img.alt = ''; img.decoding = 'async'; img.draggable = false; box.append(img);
    this.live.adImage(ad).then((src) => { if (src) { img.src = src; box.classList.remove('loading'); } else { box.classList.replace('loading', 'noimg'); box.replaceChildren(sym('o-mega')); } });
    return box;
  }
  /** Ko'rish: bir reklama bir joyda daqiqasiga ko'pi bilan bir marta hisoblanadi */
  view(ad, place) { const k = `${ad.id}:${place}`, now = Date.now(); if (now - (this.seen.get(k) || 0) < 60000) return; this.seen.set(k, now); this.live.adEvent(ad.id, 'view'); }
  click(ad) { this.audio?.play?.('click'); this.live.adEvent(ad.id, 'click'); openUrl(ad.url); }
  adCard(ad, place) {
    const c = el('button', `card adcard ad-${place}`), m = el('span', 'adcard-txt'), h = el('b', '', ad.title);
    c.type = 'button'; c.setAttribute('aria-label', `${t('adTag')}: ${ad.title}. ${ad.button}`);
    m.append(h); if (ad.body) m.append(el('small', '', ad.body));
    const go = el('span', 'adcard-go', ad.button);
    c.append(this.adMedia(ad, 'adcard-img'), m, go, el('span', 'tag adtag', t('adTag')));
    c.addEventListener('click', () => this.click(ad));
    this.view(ad, place);
    return c;
  }
  shopAd(nodes) { const ad = adsFor('shop')[0]; if (ad) nodes.unshift(this.adCard(ad, 'shop')); }
  overAd() {
    const box = $('overAd'); if (!box) return;
    const ad = adsFor('over')[0]; box.hidden = !ad; box.replaceChildren(...(ad ? [this.adCard(ad, 'over')] : []));
  }

  // ---------- menyudagi tasma: bildirishnoma, faol tadbirlar, reklama (bir nechta bo'lsa — navbat bilan) ----------
  items() {
    const L = econ(), now = Date.now(), out = [];
    if (L.notice) out.push({ k: 'notice', n: L.notice });
    for (const e of activeEvents(now)) out.push({ k: 'event', e });
    const ad = adsFor('menu', now)[0]; if (ad) out.push({ k: 'ad', ad });
    return out;
  }
  stopFeed() { clearInterval(this.feedT); this.feedT = 0; }
  feed() {
    const box = $('menuFeed'); if (!box) return;
    this.stopFeed();
    const items = this.items(); box.hidden = !items.length;
    if (!items.length) { box.replaceChildren(); return; }
    const paint = () => {
      if (this.ui.cur !== 'menu') { this.stopFeed(); return; }
      const list = this.items(); if (!list.length) { box.hidden = true; box.replaceChildren(); this.stopFeed(); return; }
      this.feedI %= list.length; const node = this.feedItem(list[this.feedI]); this.feedI++;
      if (list.length > 1) { const dots = el('span', 'feed-dots'); list.forEach((_, i) => dots.append(el('i', i === (this.feedI - 1) % list.length ? 'on' : ''))); node.append(dots); }
      box.replaceChildren(node);
    };
    paint(); if (items.length > 1) this.feedT = setInterval(paint, 7000);
  }
  feedItem(it) {
    if (it.k === 'notice') { const d = el('div', `feed-item notice c-${it.n.color}`); d.setAttribute('role', 'status'); d.append(sym('o-mega'), el('span', 'ft', it.n.text)); return d; }
    if (it.k === 'event') {
      const e = it.e, d = el('div', 'feed-item event'), m = el('span', 'ft');
      const fx = [e.coinMul > 1 ? t('evCoin', { m: mulText(e.coinMul) }) : '', e.diamondMul > 1 ? t('evGem', { m: mulText(e.diamondMul) }) : '', e.discount ? t('evSale', { n: e.discount }) : ''].filter(Boolean);
      m.append(el('b', '', e.title), el('small', '', [...fx, leftText(e.to - Date.now())].join(' · ')));
      d.append(sym('i-star'), m); return d;
    }
    const ad = it.ad, d = el('button', 'feed-item ad'), m = el('span', 'ft');
    d.type = 'button'; d.setAttribute('aria-label', `${t('adTag')}: ${ad.title}. ${ad.button}`);
    m.append(el('b', '', ad.title), el('small', '', ad.button));
    d.append(this.adMedia(ad, 'feed-img'), m, el('span', 'tag adtag', t('adTag')));
    d.addEventListener('click', () => this.click(ad)); this.view(ad, 'menu');
    return d;
  }
}
