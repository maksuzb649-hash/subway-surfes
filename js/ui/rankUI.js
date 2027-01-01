// Ranklar, UPGRADE CENTER va PREMIUM SHOP interfeysi.
//  • Menyu: RANKLAR va KUCHAYTIRISH tugmalari (RANKLAR tugmasida — profil nishoni, yangi rank bo'lsa — nuqta), rank kunlik sovg'asi.
//  • Ranklar ekrani: profil kartasi (nishon, keyingi rank progressi), rank tadbiri, 25 ta kartochka (har birining rangi, nishoni,
//    ramkasi va animatsiyasi alohida; yuqori ranklar noyobroq ko'rinadi).
//  • Sahifa ("look"): tepada 3D qahramon — rank kiyimi, skin, uslub, iz, qalqon, magnit yoki effekt bilan aylanib turadi;
//    pastda bonuslar, shartlar (progress), mukofot, narx va tugmalar (OCHISH / SOTIB OLISH / KIYISH / NISHON QILISH).
//  • UPGRADE CENTER: 10 qobiliyat, narx, hozirgi va keyingi bosqich, foiz, oshirish tugmasi; jami kuchaytirish kartasi.
//  • PREMIUM SHOP: do'konning "Premium" bo'limi (faqat sotuvdagi mahsulot bo'lsa ko'rinadi) va admin ko'rish rejimi.
import { t, lang, onLang, heroName } from './i18n.js';
import { fmt } from './text.js';
import { fitIcon } from './iconfit.js';
import { emblem } from './rankArt.js';
import { RANKS, rankById, rankState, rankPerks1, rankReward, rankPrice, isPremium, badgeRank, unseenRanks, activeRankEvents, PERK_KEYS } from '../logic/ranks.js';
import { ABILITIES, MAX_ABIL, abilityCost, abilityValue, abilityPct, abilityEnabled } from '../logic/abilities.js';
import { allProducts, productPrice, productById, sellable, owns, PRODUCT_TYPES, productText, outfitsOwned, outfitEnabled, SLOTS } from '../logic/premium.js';
import { runMods } from '../logic/boosts.js';
import { live as econ, eventEffects } from '../logic/economy.js';
import { dayKey } from '../logic/progress.js';
import { HEROES } from '../config.js';
import { OUTFITS } from '../render/outfits.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ic'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${name}`); s.append(u); return fitIcon(s); };
const num = (v) => String(Math.round(v * 10) / 10).replace('.', lang() === 'en' ? '.' : ',');
const uzq = (s) => (lang() === 'uz' ? s.replace(/([OoGg])'/g, '$1\u2018') : s);
const TYPE_ICON = { rank: 'rank', outfit: 'hat', hero: 'hero', skin: 'star', trail: 'trail', style: 'superJump', shield: 'shield', magnet: 'magnet', bundle: 'gift', fx: 'bolt' };
const TYPE_COL = { skin: ['#b48cff', '#22d3ff'], trail: ['#7fd8ff', '#ffd166'], style: ['#ff9ecf', '#7b2cff'], shield: ['#3ddc97', '#5cc8ff'], magnet: ['#ff5a5f', '#4aa8ff'], bundle: ['#ffd166', '#ff8a3d'], fx: ['#9d7bff', '#ffe27a'], hero: ['#4de1ff', '#ffd86a'] };
/** Mahsulot nomi (admin bergan bo'lsa — o'sha) */
export function productName(p) {
  const own = productText(p).name; if (own) return own;
  if (p.type === 'rank') return rankById(p.rank).name;
  if (p.type === 'outfit') return t('pp.outfit', { r: rankById(p.rank).name });
  if (p.type === 'hero') return heroName(HEROES.find((h) => h.id === p.key));
  if (p.type === 'magnet' && p.key !== 'cosmic') return t(`pp.${p.key}M`);
  if (p.type === 'bundle' && p.key === 'cosmic') return t('pp.cosmicB');
  return t(`pp.${p.key}`);
}
function bundleWhat(b) {
  return [b.coins ? t('giftCoins', { n: fmt(b.coins) }) : '', b.diamonds ? t('giftGems', { n: fmt(b.diamonds) }) : '', b.heart ? t('heartsN', { n: b.heart }) : '', b.boost ? t('boostsN', { n: b.boost }) : '',
    ...b.items.map((id) => productName(productById(id)))].filter(Boolean).join(', ');
}
export function productDesc(p) {
  const own = productText(p).desc; if (own) return own;
  if (p.type === 'rank') return `${t(`rd.${p.rank}`)}. ${t('ppd.rank')}`;
  if (p.type === 'outfit') return `${t(`rd.${p.rank}`)}. ${t('ppd.outfit')}`;
  if (p.type === 'hero') return `${HEROES.find((h) => h.id === p.key)?.note || ''}. ${t('ppd.hero')}`;
  if (p.type === 'bundle') return t('ppd.bundle', { what: bundleWhat(p.bundle) });
  if (p.type === 'magnet' && p.key !== 'cosmic') return t(`ppd.${p.key}M`);
  return t(`ppd.${p.key}`);
}
const perkText = (k, v) => t(`perk.${k}`, { v: fmt(v) });
const condText = (k, g) => t(`cond.${k}`, { g: fmt(g) });
/** Narx yozuvi (so'm / olmos / tanga) */
function priceNode(x) {
  const b = el('span', `pr ${x.currency}`);
  if (x.currency === 'som') b.textContent = t('somV', { n: fmt(x.cost) });
  else b.append(icon(x.currency === 'diamonds' ? 'gem' : 'coin'), fmt(x.cost));
  if (x.discount > 0 && x.base > x.cost) b.append(el('s', 'old', x.currency === 'som' ? fmt(x.base) : fmt(x.base)));
  return b;
}

export class RankUI {
  constructor({ ui, game, save, audio, live }) {
    Object.assign(this, { ui, game, save, audio, live });
    this.lk = null; this.previewMode = false;
    $('btnRanks').addEventListener('click', () => { audio?.unlock?.(); audio?.play?.('click'); game.open('ranks'); });
    $('btnUpgrades').addEventListener('click', () => { audio?.unlock?.(); audio?.play?.('click'); game.open('upgrades'); });
    $('lookPrev').addEventListener('click', () => this.step(-1)); $('lookNext').addEventListener('click', () => this.step(1));
    const prev = ui.onScreen;
    ui.onScreen = (name) => {
      prev?.(name);
      if (name === 'menu') { this.menu(); this.dailyGift(); }
      if (name === 'ranks') this.ranks();
      if (name === 'upgrades') this.upgrades();
      if (name === 'premium') this.premium();
      if (name === 'look') this.fillLook();
    };
    // do'kon: "Bonuslar" bo'limi — UPGRADE CENTER qobiliyatlari; "Premium" bo'limi — sotuvdagi premium mahsulotlar
    ui.abilityNodes = () => this.abilityNodes(() => ui.shop('powers'));
    ui.premiumNodes = () => this.premiumNodes(false, () => ui.shop('premium'));
    ui.premiumVisible = () => this.anySellable();
    game.onRanks = (list) => this.celebrate(list);
    onLang(() => { const c = ui.cur; if (c === 'ranks') this.ranks(); else if (c === 'upgrades') this.upgrades(); else if (c === 'premium') this.premium(); else if (c === 'look') this.fillLook(); else if (c === 'menu') this.menu(); });
  }
  get d() { return this.save.data; }
  click() { this.audio?.unlock?.(); this.audio?.play?.('click'); }

  // ---------- Menyu ----------
  menu() {
    const b = $('btnRanks'), slot = b.querySelector('.rb-ic'), r = badgeRank(this.d);
    slot.replaceChildren(r ? emblem(r.id, r.c, r.c2, 'ic emb') : icon('rank'));
    b.classList.toggle('has-new', unseenRanks(this.d).length > 0);
    if (r) b.style.setProperty('--rc', r.c); else b.style.removeProperty('--rc');
  }
  dailyGift() {
    const g = this.save.rankDaily(dayKey(Date.now())); if (!g) return;
    const what = [g.coins ? t('giftCoins', { n: fmt(g.coins) }) : '', g.diamonds ? t('giftGems', { n: fmt(g.diamonds) }) : ''].filter(Boolean).join(', ');
    this.ui.coins(); this.ui.toast(t('rankDaily', { what }), true);
  }
  /** Yugurish oxirida yangi rank ochilganda */
  celebrate(list) {
    if (!list?.length) return;
    const r = rankById(list[list.length - 1].id);
    this.ui.toast(`${t('rankGot')} ${t('rankGotSub', { r: r.name })}`, true); this.audio?.play?.('achieve');
    this.game.effects?.confetti(0, 0.8, -1.4, 80);
  }

  // ---------- Ranklar ekrani ----------
  ranks() {
    const box = $('rankList'), top = box.scrollTop; this.ui.coins();
    const nodes = [this.profileCard()];
    for (const e of activeRankEvents()) {
      const r = rankById(e.rank), left = e.to - Date.now(), days = Math.floor(left / 864e5);
      const c = el('div', 'card rank-event'); c.style.setProperty('--c', r.c); c.style.setProperty('--c2', r.c2);
      c.append(emblem(r.id, r.c, r.c2), el('div', 'ev-t', uzq(e.title || r.name)), el('p', '', t('rankEvent', { r: r.name, t: days >= 1 ? t('evLeftD', { n: days }) : t('evLeftH', { n: Math.max(1, Math.ceil(left / 36e5)) }) })));
      nodes.push(c);
    }
    nodes.push(el('p', 'sub', t('ranksSub')));
    const grid = (list) => { const g = el('div', 'rgrid'); for (const r of list) g.append(this.rankCard(r)); return g; };
    nodes.push(grid(RANKS.slice(0, 10)), el('p', 'sub prem-sub', `${t('rankPremium')} · 11–25`), grid(RANKS.slice(10)));
    box.replaceChildren(...nodes); box.scrollTop = top;
    this.save.seeRanks(); this.menu();
  }
  profileCard() {
    const d = this.d, r = badgeRank(d), c = el('div', 'card rank-profile');
    const own = d.rank.own.length, next = RANKS.find((x) => !isPremium(x) && !d.rank.own.includes(x.id));
    if (r) { c.style.setProperty('--c', r.c); c.style.setProperty('--c2', r.c2); c.classList.add(`fx-${r.fx}`); }
    const em = el('div', 'rp-em'); em.append(r ? emblem(r.id, r.c, r.c2) : icon('rank'));
    const m = el('div', 'rp-m'); m.append(el('small', '', t('rankCur')), el('b', '', r ? r.name : t('rankNone')), el('span', 'rp-n', t('rankCount', { a: own, b: RANKS.length })));
    if (next) {
      const s = rankState(d, next), bar = el('div', 'rbar'), i = el('i'); i.style.width = `${Math.round(s.k * 100)}%`; bar.append(i);
      m.append(el('span', 'rp-next', `${t('rankNext', { r: next.name })} · ${Math.floor(s.k * 100)}%`), bar);
    } else m.append(el('span', 'rp-next', t('rankAllFree')));
    c.append(em, m); return c;
  }
  rankCard(r) {
    const d = this.d, s = rankState(d, r), prem = isPremium(r);
    const c = el('button', `rcard tier-${r.tier} fx-${r.fx}${s.own ? ' own' : ''}${!d.rank.seen.includes(r.id) && s.own ? ' new' : ''}`);
    c.style.setProperty('--c', r.c); c.style.setProperty('--c2', r.c2); c.style.setProperty('--lv', String(r.n / 25));
    const fr = el('i', 'rframe'), em = el('div', 'rem'); em.append(emblem(r.id, r.c, r.c2));
    const st = el('div', 'rst');
    if (s.own) { st.classList.add('ok'); st.append(icon('check'), t('rankOwned')); }
    else if (prem) { const x = rankPrice(r); if (x && sellable({ type: 'rank', rank: r.id }, econ().payments, eventEffects().discount)) st.append(priceNode(x)); else st.append(el('span', 'soon', t('rankPremium'))); }
    else if (!s.open) { st.classList.add('locked'); st.append(icon('lock'), `${Math.floor(s.k * 100)}%`); }
    else { const bar = el('div', 'rbar'), i = el('i'); i.style.width = `${Math.round(s.k * 100)}%`; bar.append(i); st.append(bar, el('span', 'pc', `${Math.floor(s.k * 100)}%`)); }
    c.append(fr, el('span', 'rn', t('rankN', { n: r.n })), em, el('b', 'rname', r.name), el('p', 'rdesc', t(`rd.${r.id}`)), st);
    c.setAttribute('aria-label', `${r.name}. ${t(`rd.${r.id}`)}`);
    c.addEventListener('click', () => { this.click(); this.openLook('rank', r.id, RANKS.map((x) => x.id), 'ranks'); });
    return c;
  }

  // ---------- Sahifa (rank yoki mahsulot) ----------
  openLook(kind, id, list, from) {
    this.lk = { kind, id, list, from };
    this.game.lookFrom = from; this.game.open('look');
  }
  step(dir) {
    const L = this.lk; if (!L) return;
    const i = L.list.indexOf(L.id), j = (i + dir + L.list.length) % L.list.length; L.id = L.list[j];
    this.click(); this.fillLook();
  }
  /** 3D ko'rinish: nimani kiydirib ko'rsatish */
  spec() {
    const L = this.lk, d = this.d;
    if (L.kind === 'rank') { const o = OUTFITS[L.id] && outfitEnabled(L.id) ? L.id : ''; return { outfit: o, bola: true, run: !!OUTFITS[o]?.style }; }
    const p = productById(L.id); if (!p) return {};
    switch (p.type) {
      case 'rank': case 'outfit': { const o = outfitEnabled(p.rank) ? p.rank : ''; return { outfit: o, bola: true, run: !!OUTFITS[o]?.style }; }
      case 'hero': return { hero: p.key };
      case 'skin': return { skin: p.key, bola: true };
      case 'trail': return { trail: p.key, run: true };
      case 'style': return { style: p.key, run: true, bola: true, outfit: d.rank.outfit };
      case 'shield': return { shield: p.key, showShield: true };
      case 'magnet': return { magnet: p.key, showMagnet: true };
      case 'fx': return { fx: p.key };
      default: return {};
    }
  }
  fillLook() {
    const L = this.lk, item = L && (L.kind === 'rank' ? rankById(L.id) : productById(L.id));
    if (!item) { this.lk = null; this.game.back(); return; }                              // noma'lum id (masalan, admin o'chirgan paket) — sahifa ochilmaydi
    this.ui.coins(); this.game.look?.(this.spec());
    $('lookPrev').hidden = $('lookNext').hidden = L.list.length < 2;
    const sheet = $('lookSheet');
    sheet.replaceChildren(...(L.kind === 'rank' ? this.rankSheet(item) : this.productSheet(item)));
    sheet.scrollTop = 0; this.game.layout?.();
  }
  rankSheet(r) {
    const d = this.d, s = rankState(d, r), prem = isPremium(r), nodes = [];
    $('lookTitle').textContent = r.name;
    const head = el('div', `lk-head fx-${r.fx} tier-${r.tier}`); head.style.setProperty('--c', r.c); head.style.setProperty('--c2', r.c2);
    const em = el('div', 'rem'); em.append(emblem(r.id, r.c, r.c2));
    const hm = el('div'); hm.append(el('span', 'chip', `${t('rankN', { n: r.n })} · ${t(prem ? 'rankPremium' : r.tier === 'omni' ? 'rankTierOmni' : 'rankTierFree')}`), el('p', '', t(`rd.${r.id}`)));
    head.append(em, hm); nodes.push(head);
    // bonuslar
    const P = rankPerks1(r), perks = el('div', 'perks');
    for (const k of PERK_KEYS) if (P[k]) { const c = el('span', 'perk'); c.append(icon(PERK_ICON[k]), perkText(k, P[k])); perks.append(c); }
    nodes.push(el('h4', '', t('rankPerks')), perks);
    // shartlar va mukofot
    if (!prem) {
      const list = el('ul', 'conds');
      for (const c of s.conds) {
        const li = el('li', c.done ? 'done' : ''), bar = el('div', 'rbar'), i = el('i'); i.style.width = `${Math.min(100, c.v / c.goal * 100)}%`; bar.append(i);
        li.append(el('span', 'ct', condText(c.key, c.goal)), el('span', 'cv', `${fmt(Math.min(c.v, c.goal))}/${fmt(c.goal)}`), bar); list.append(li);
      }
      nodes.push(el('h4', '', t('rankConds')), list);
    }
    const g = rankReward(r);
    if (g.coins || g.diamonds) {
      const rw = el('div', 'reward'); rw.append(el('span', '', t('rankReward')));
      if (g.coins) { const b = el('b', 'c'); b.append(icon('coin'), fmt(g.coins)); rw.append(b); }
      if (g.diamonds) { const b = el('b', 'g'); b.append(icon('gem'), fmt(g.diamonds)); rw.append(b); }
      nodes.push(rw);
    }
    // tugmalar
    const acts = el('div', 'lk-acts');
    if (s.own) {
      acts.append(this.wearBtn(r.id), this.badgeBtn(r.id));
    } else if (prem) {
      const p = productById(`rank:${r.id}`), x = rankPrice(r);
      if (p && sellable(p, econ().payments || this.previewMode, eventEffects().discount)) acts.append(this.buyBtn(p)); else acts.append(el('p', 'soon', t('rankSoon')));
      if (this.previewMode) acts.append(this.grantBtn(`rank:${r.id}`, r.name));
      if (x) acts.prepend(priceNode(x));
    } else if (!s.open) acts.append(el('p', 'soon', t('rankLocked', { r: RANKS[r.n - 2].name })));
    else if (s.conds.every((c) => c.done)) {
      const b = el('button', 'btn play'); b.append(icon('rank'), t('rankOpen'));
      b.addEventListener('click', () => { this.click(); const got = this.save.checkRanks(); if (got.length) { this.celebrate(got); this.ui.coins(); } this.fillLook(); });
      acts.append(b);
    }
    nodes.push(acts);
    if (OUTFITS[r.id] && (!outfitEnabled(r.id) || d.hero !== 'bola')) nodes.push(el('p', 'note', t(outfitEnabled(r.id) ? 'outfitNote' : 'outfitOff')));
    return nodes;
  }
  wearBtn(id) {
    const on = this.d.rank.outfit === id, ok = outfitsOwned(this.d).includes(id), b = el('button', `btn ${on ? 'on' : 'gold'}`);
    b.append(icon('hat'), t(on ? 'outfitOn' : 'wearOutfit')); b.disabled = !ok; b.setAttribute('aria-pressed', String(on));
    b.addEventListener('click', () => { this.click(); if (this.save.wearOutfit(id)) { this.game.wear(); this.fillLook(); } });
    return b;
  }
  badgeBtn(id) {
    const on = badgeRank(this.d)?.id === id && this.d.rank.badge === id, b = el('button', `btn ${on ? 'on' : ''}`);
    b.append(icon('rank'), t(on ? 'badgeOn' : 'setBadge')); b.setAttribute('aria-pressed', String(on));
    b.addEventListener('click', () => { this.click(); if (this.save.setBadge(id)) { this.menu(); this.fillLook(); } });
    return b;
  }
  productSheet(p) {
    const d = this.d, nodes = [], x = productPrice(p, eventEffects().discount), have = owns(d, p);
    $('lookTitle').textContent = productName(p);
    const head = el('div', `lk-head ptype-${p.type}`), col = p.rank ? [rankById(p.rank).c, rankById(p.rank).c2] : TYPE_COL[p.type] || ['#ffd166', '#7b2cff'];
    head.style.setProperty('--c', col[0]); head.style.setProperty('--c2', col[1]);
    const em = el('div', 'rem'); em.append(p.rank ? emblem(p.rank, col[0], col[1]) : icon(TYPE_ICON[p.type]));
    const hm = el('div'); hm.append(el('span', 'chip', t(`pc.${p.type}`)), el('p', '', productDesc(p))); head.append(em, hm); nodes.push(head);
    if (p.type === 'rank') { const P = rankPerks1(rankById(p.rank)), perks = el('div', 'perks'); for (const k of PERK_KEYS) if (P[k]) { const c = el('span', 'perk'); c.append(icon(PERK_ICON[k]), perkText(k, P[k])); perks.append(c); } nodes.push(el('h4', '', t('rankPerks')), perks); }
    if (p.type === 'bundle') { const ul = el('ul', 'conds'); for (const s of bundleWhat(p.bundle).split(', ')) ul.append(el('li', 'done', s)); nodes.push(el('h4', '', t('premContents')), ul); }
    const acts = el('div', 'lk-acts');
    if (have) {
      acts.append(el('span', 'tag own', t('premOwned')));
      if (SLOTS.includes(p.type)) { const on = d.prem.on[p.type] === p.key, b = el('button', `btn ${on ? 'on' : 'gold'}`); b.append(...(on ? [icon('check'), t('equipped')] : [t('equip')])); b.addEventListener('click', () => { this.click(); if (this.save.equipProduct(p.id)) { this.game.wear(); this.fillLook(); } }); acts.append(b); }
      if (p.type === 'outfit' || p.type === 'rank') acts.append(this.wearBtn(p.rank));
      if (p.type === 'trail') acts.append(el('p', 'note', t('trails')));
      if (p.type === 'hero') acts.append(el('p', 'note', t('premHero')));
    } else {
      acts.append(priceNode(x));
      if (sellable(p, econ().payments || this.previewMode, eventEffects().discount) && x.currency !== 'som') acts.append(this.buyBtn(p));
      else if (x.currency === 'som') acts.append(el('p', 'soon', econ().payments ? t('premBuy') : t('premNoPay')));
      if (this.previewMode) acts.append(this.grantBtn(p.id, productName(p)));
    }
    nodes.push(acts);
    return nodes;
  }
  buyBtn(p) {
    const x = productPrice(p, eventEffects().discount), b = el('button', `btn buy${x.currency === 'diamonds' ? ' gem' : ''}`);
    if (x.currency === 'som') { b.append(t('premBuy')); b.disabled = true; return b; }              // to'lov tizimi orqali — ulanganda
    b.append(icon(x.currency === 'diamonds' ? 'gem' : 'coin'), fmt(x.cost));
    b.addEventListener('click', () => {
      this.audio?.unlock?.();
      const g = this.save.buyProduct(p.id);
      if (g) { this.audio?.play?.('buy'); this.ui.toast(t('boughtT', { name: productName(p) }), true); if (p.type === 'rank') this.celebrate([g]); this.game.wear(); this.ui.coins(); this.fillLook(); }
      else { this.audio?.play?.('deny'); this.ui.toast(x.currency === 'diamonds' ? t('needGems', { n: fmt(Math.max(0, x.cost - this.d.diamonds)) }) : t('needCoins', { n: fmt(Math.max(0, x.cost - this.d.coins)) })); }
    });
    return b;
  }
  /** Admin ko'rish rejimi: mahsulotni o'ziga berish (serverda yoziladi, keyingi aloqada keladi) */
  grantBtn(id, name) {
    const b = el('button', 'btn ghost admin-grant'); b.append(icon('gift'), t('premGrantSelf'));
    b.addEventListener('click', async () => {
      this.click(); b.disabled = true;
      try { await this.game.adminUI?.grantSelf?.(id); this.ui.toast(t('premGranted', { name }), true); } catch (e) { this.ui.toast(t('premGrantFail', { e: e?.message || '?' })); }
      b.disabled = false;
    });
    return b;
  }

  // ---------- UPGRADE CENTER ----------
  upgrades() { const box = $('upList'), top = box.scrollTop; this.ui.coins(); box.replaceChildren(...this.abilityNodes(() => this.upgrades())); box.scrollTop = top; }
  abilityNodes(refresh) {
    const d = this.d, M = runMods(d), nodes = [el('p', 'sub', `${t('upTitle')} — ${t('upSub')}`)];
    // jami kuchaytirish (qobiliyat + rank)
    const tot = el('div', 'card up-total'), chips = el('div', 'perks');
    const add = (ic, text) => { const c = el('span', 'perk'); c.append(icon(ic), text); chips.append(c); };
    for (const [k, ic] of [['coinPct', 'coin'], ['xpPct', 'star'], ['luck', 'mystery'], ['revive', 'heart'], ['scorePct', 'flag'], ['durPct', 'bolt']]) if (M[k] > 0) add(ic, t('pctV', { v: num(M[k]) }) + ' ' + t({ coinPct: 'coins', xpPct: 'xpShort', luck: 'ab.luck', revive: 'ab.revive', scorePct: 'score', durPct: 'ab.bonus' }[k]).toLowerCase());
    if (M.shield > 0) add('shield', perkText('shield', M.shield)); if (M.hits > 0) add('crown', perkText('hit', M.hits));
    tot.append(el('b', '', t('upTotals')), chips.childElementCount ? chips : el('p', 'note', '—')); nodes.push(tot);
    const ev = eventEffects().discount;
    for (const a of ABILITIES) {
      const L = d.abil[a.id] | 0, off = !abilityEnabled(a.id), c = el('div', `card item abil${L >= MAX_ABIL ? ' full' : ''}`), m = el('div');
      c.dataset.k = `ab-${a.id}`;
      const ti = el('div', 'tile-ic'); ti.append(icon(a.icon));
      const val = (lv) => (a.kind === 'dur' ? t('secV', { v: num(abilityValue(a, lv)) }) : t('pctV', { v: num(abilityValue(a, lv)) }));
      const pct = (lv) => (a.kind === 'dur' ? ` (${t('pctV', { v: num(abilityPct(a, lv)) })})` : '');
      const h3 = el('h3', '', t(`ab.${a.id}`)); h3.append(' ', el('span', 'tag lv', t('upLevel', { n: L })));
      const pips = el('div', 'pips p10'); for (let i = 0; i < MAX_ABIL; i++) pips.append(el('i', i < L ? 'f' : ''));
      const line = L >= MAX_ABIL ? `${t('upNow', { v: val(L) })}${pct(L)}` : `${t('upNow', { v: val(L) })}${pct(L)} → ${t('upNext', { v: val(L + 1) })}${pct(L + 1)}`;
      m.append(h3, el('p', '', `${t(`abd.${a.id}`)}. ${line}`), pips);
      let right;
      if (L >= MAX_ABIL) { right = el('button', 'btn on'); right.disabled = true; right.append(icon('check'), t('upMax')); }
      else if (off) right = el('span', 'tag', t('upOff'));
      else {
        const x = abilityCost(a.id, L, ev); right = el('button', 'btn buy'); right.append(icon('coin'), fmt(x.cost)); if (x.discount > 0 && x.base > x.cost) right.append(el('s', 'old', fmt(x.base)));
        right.setAttribute('aria-label', t('price', { label: t(`ab.${a.id}`), n: fmt(x.cost) }));
        right.addEventListener('click', () => {
          this.audio?.unlock?.();
          if (this.save.buyAbility(a.id)) { this.audio?.play?.('buy'); this.ui.toast(t('upBought', { name: t(`ab.${a.id}`), n: L + 1 }), true); this.ui.coins(); const got = this.save.checkRanks(); if (got.length) this.celebrate(got); refresh(); const n = document.querySelector(`[data-k="ab-${a.id}"]`); if (n) { n.classList.remove('bought'); void n.offsetWidth; n.classList.add('bought'); } }
          else { this.audio?.play?.('deny'); this.ui.toast(t('needCoins', { n: fmt(Math.max(0, x.cost - d.coins)) })); }
        });
      }
      c.append(ti, m, right); nodes.push(c);
    }
    return nodes;
  }

  // ---------- PREMIUM SHOP ----------
  anySellable() { const P = econ().payments, ev = eventEffects().discount; return allProducts().some((p) => sellable(p, P, ev)); }
  /** Admin ko'rish rejimi (hamma mahsulot, narxi bilan, "o'zimga berish" tugmasi) */
  openPreview() { this.previewMode = true; this.game.open('premium'); }
  premium() { const box = $('premList'); this.ui.coins(); box.replaceChildren(...this.premiumNodes(true, () => this.premium())); }
  premiumNodes(preview, refresh) {
    const d = this.d, P = econ().payments, ev = eventEffects().discount, nodes = [];
    if (preview) nodes.push(el('p', 'prem-banner', t(P ? 'premSub' : 'premPreview'))); else nodes.push(el('p', 'sub', t('premSub')));
    const from = preview ? 'premium' : 'shop';
    for (const type of PRODUCT_TYPES) {
      const list = allProducts().filter((p) => p.type === type && (preview || sellable(p, P, ev) || owns(d, p)));
      if (!list.length) continue;
      nodes.push(el('p', 'sub', t(`pc.${type}`)));
      const g = el('div', 'pgrid');
      for (const p of list) {
        const x = productPrice(p, ev), col = p.rank ? [rankById(p.rank).c, rankById(p.rank).c2] : TYPE_COL[type] || ['#ffd166', '#7b2cff'];
        const c = el('button', `pcard ptype-${type}${owns(d, p) ? ' own' : ''}${!x.enabled ? ' off' : ''}`); c.style.setProperty('--c', col[0]); c.style.setProperty('--c2', col[1]);
        const em = el('div', 'rem'); em.append(p.rank ? emblem(p.rank, col[0], col[1]) : icon(TYPE_ICON[type]));
        const st = el('div', 'rst'); if (owns(d, p)) { st.classList.add('ok'); st.append(icon('check'), t('premOwned')); } else st.append(priceNode(x));
        c.append(em, el('b', 'rname', productName(p)), st);
        c.addEventListener('click', () => { this.click(); this.openLook('product', p.id, list.map((q) => q.id), from); });
        g.append(c);
      }
      nodes.push(g);
    }
    if (nodes.length === 1) nodes.push(el('p', 'note', t('premEmpty')));
    void refresh;
    return nodes;
  }
}

const PERK_ICON = { coin: 'coin', score: 'flag', xp: 'star', dur: 'bolt', luck: 'mystery', revive: 'heart', shield: 'shield', hit: 'crown', dailyCoins: 'gift', dailyGems: 'gem', world: 'multi' };
