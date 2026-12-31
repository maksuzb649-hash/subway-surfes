import { HEROES, ITEMS, MAX_UPGRADE, POWER_TYPES, powerTime, VERSION } from '../config.js';
import { heroPrice, upgradeCost, itemPrice, subPlans, coinPacks, diamondPacks, tabEnabled, subTier, PERKS, ECONOMY, SHOP_TABS } from '../logic/economy.js';
import { logoSVG } from './logo.js';
import { powerText, itemText, hintText, regionText, QUALITY_KEYS, POWER_ICON, fmt, fmtDate } from './text.js';
import { t, LANGS, lang, heroName, heroNote, onLang } from './i18n.js';
import { STAGES } from '../logic/difficulty.js';
import { ALL_POWERS, POWER_DEFS } from '../logic/powers.js';
import { ProgressUI } from './progressUI.js';
import { motif } from './motifs.js';
import { Notifier } from './notify.js';
import { fitIcon } from './iconfit.js';

// hodisalar rangi va belgisi
const EV_COL = { coinRush: '#ffd34d', doubleScore: '#ff7a8a', celebration: '#ff9ad5', powerParade: '#b48cff', goldenDoppi: '#ffc21f', gemHunt: '#7fe8ff', magnetStorm: '#ff8a80', trainChase: '#ff6b4a', obstacleRush: '#ff6b4a', zigzagRun: '#ffb35c', crossingRush: '#ffb35c', rooftop: '#8ff0e0', fog: '#cfd8de', rain: '#9fc7ff', night: '#9fb8ff', snow: '#e8f4ff', sandstorm: '#e8b878', storm: '#c5b8ff', highSpeed: '#ff6b4a', slowZone: '#8ff0e0', gauntletRun: '#ff6b4a', construction: '#ffb35c', mysteryDrop: '#b48cff', heartChance: '#ff7a8a', comboFever: '#ffd34d' };
const EV_ICON = { coinRush: 'coinRush', doubleScore: 'double', celebration: 'coin', powerParade: 'mystery', goldenDoppi: 'coin', gemHunt: 'star', magnetStorm: 'magnet', trainChase: 'bolt', obstacleRush: 'shield', zigzagRun: 'superJump', crossingRush: 'superJump', rooftop: 'jetpack', fog: 'ghost', rain: 'shield', night: 'star', snow: 'star', sandstorm: 'ghost', storm: 'bolt', highSpeed: 'bolt', slowZone: 'slowmo', gauntletRun: 'shield', construction: 'clearPath', mysteryDrop: 'mystery', heartChance: 'heart', comboFever: 'triple' };
const STAGE_COL = ['#8ff0a0', '#7fe8ff', '#ffe08a', '#ff9d5c', '#ff6b8a', '#d58cff'];

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ic'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${name}`); s.append(u); return s; };
const tag = (e, key) => { e.dataset.t = key; e.textContent = t(key); return e; };
/** O'zbekcha o' va g' harflarini chiroyli belgi bilan yozadi: FARG'ONA → FARG‘ONA */
const uzq = (s) => (lang() === 'uz' ? s.replace(/([OoGg])'/g, '$1\u2018') : s);
const portrait = (url) => { const i = new Image(); i.src = url; i.alt = ''; i.draggable = false; return i; };
const symIcon = (id) => { const s = icon(''); s.firstChild.setAttribute('href', `#${id}`); return fitIcon(s); };
const CUR_ICON = { coins: 'coin', diamonds: 'gem' };
/** Narx: valyuta belgisi, narx va (chegirma bo'lsa) chizilgan eski narx */
const priceNodes = (p) => { const out = [icon(CUR_ICON[p.currency] || 'coin'), fmt(p.cost)]; if (p.discount > 0 && p.base > p.cost) out.push(el('s', 'old', fmt(p.base))); return out; };

/** Hamma ekranlar va tugmalar. O'yin mantig'ini bilmaydi: bosilganini `on` ga xabar qiladi. */
export class UI {
  constructor(save, audio, on) {
    this.save = save; this.audio = audio; this.on = on; this.cur = 'loading'; this.prog = new ProgressUI(this); this.notifier = new Notifier($('notify'), $('hud'), (n) => this.notice(n)); this.pw = {}; this.hero = 0; this.last = {}; this.pend = 0; this.popT = 0;
    document.querySelectorAll('.logo-slot').forEach((s, i) => { s.innerHTML = logoSVG('l' + i); });
    for (const s of document.querySelectorAll('.btn.round > svg.ic')) fitIcon(s);       // dumaloq tugmalar: belgi doira bo'yicha markazda
    const click = (id, fn, snd = 'click') => $(id).addEventListener('click', () => { audio.unlock(); if (snd) audio.play(snd); fn(); });
    click('btnPlay', () => on.play()); click('btnHeroes', () => on.open('heroes')); click('btnShop', () => on.open('shop')); click('btnSettings', () => on.open('settings')); click('btnRecords', () => on.open('records')); click('btnMissions', () => on.open('missions')); click('btnInventory', () => on.open('inventory')); click('menuLevel', () => on.open('missions'));
    click('tabMissions', () => this.prog.missions('missions')); click('tabAch', () => this.prog.missions('ach'));
    for (const b of $('shopTabs').children) b.addEventListener('click', () => { audio.unlock(); audio.play('click'); this.shop(b.dataset.tab); });
    document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { audio.unlock(); audio.play('back'); on.back(); }));
    click('btnPause', () => on.pause(), null); click('btnResume', () => on.resume()); click('btnPauseRestart', () => on.restart()); click('btnPauseSettings', () => on.open('settings')); click('btnPauseMenu', () => on.menu());
    click('btnAgain', () => on.restart()); click('btnMenu', () => on.menu()); click('btnRevive', () => on.revive(true), null); click('btnReviveNo', () => on.revive(false), 'back');
    click('heroPrev', () => this.heroMove(-1)); click('heroNext', () => this.heroMove(1)); click('heroAct', () => this.heroAct(), null);
    click('confirmNo', () => this.closeConfirm(), 'back'); click('confirmYes', () => { const f = this.confirmFn; this.closeConfirm(); f?.(); });
    $('hudBars').replaceChildren(...Array.from({ length: 10 }, () => el('i')));
    this.floats = Array.from({ length: 10 }, () => { const f = el('b', 'float'); $('floats').append(f); return f; }); this.floatI = 0;
    this.settingsRows();
    onLang(() => this.relabel());
  }

  /** Til almashganda: belgilangan matnlar i18n.applyDom bilan almashadi, kod yozganlari shu yerda qayta chiziladi */
  relabel() {
    this.sync?.forEach((f) => f());
    const fill = { menu: () => this.menu(), shop: () => this.shop(), records: () => this.records(), heroes: () => { this.heroStrip(); this.heroCard(); }, missions: () => this.prog.missions(), inventory: () => this.prog.inventory() }[this.cur];
    fill?.();
    this.last = {}; this.hintNow = undefined;
    if (this.regionKey) this.region(this.regionKey, 'chip');
  }

  // ---------- Umumiy ----------
  show(name) {
    this.cur = name;
    for (const s of document.querySelectorAll('.screen')) if (s.id !== 'confirm') s.classList.toggle('show', s.id === name || (s.id === 'hud' && ['pause', 'revive'].includes(name)));
    const fill = { menu: () => this.menu(), shop: () => this.shop(), records: () => this.records(), heroes: () => this.heroes(), settings: () => this.settings(), missions: () => { this.prog.missions(this.prog.next || 'missions'); this.prog.next = null; }, inventory: () => this.prog.inventory() }[name];
    fill?.();
    const f = { menu: 'btnPlay', pause: 'btnResume', over: 'btnAgain', revive: 'btnRevive' }[name];
    if (f && matchMedia('(hover: hover)').matches) $(f).focus({ preventScroll: true }); else document.activeElement?.blur?.();
    this.onScreen?.(name);                                   // server qismi: menyu tasmasi, reklama, xabarlar
  }
  /** O'yinchi ID si (server bergan qisqa kod): sozlamalarning pastida ko'rinadi */
  setPlayerCode(code) { this.playerCode = code || ''; if (this.cur === 'settings') this.sync.forEach((f) => f()); }
  copyId() {
    const c = this.playerCode; if (!c) return;
    const done = () => { this.audio.play('click'); this.toast(t('copied'), true); };
    const old = () => { const a = el('textarea'); a.value = c; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); if (ok) done(); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(c).then(done, old); else old();
  }
  /** Tanga hisoblagichlari: qiymat o'zgarsa, raqam sanab boradi */
  coins() {
    for (const e of document.querySelectorAll('[data-gems]')) e.textContent = fmt(this.save.data.diamonds);
    const n = this.save.data.coins, from = this.coinShown ?? n, els = document.querySelectorAll('[data-coins]'); this.coinShown = n;
    const token = this.coinAnim = (this.coinAnim || 0) + 1;
    if (from === n || matchMedia('(prefers-reduced-motion: reduce)').matches) { for (const e of els) e.textContent = fmt(n); return; }
    for (const e of els) { e.classList.remove('tick'); void e.offsetWidth; e.classList.add('tick'); }
    const t0 = performance.now(), step = (now) => {
      if (token !== this.coinAnim) return; const k = Math.min(1, (now - t0) / 650), v = from + (n - from) * (1 - (1 - k) ** 3);
      for (const e of els) e.textContent = fmt(v); if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  progress(p, text) { $('loadBar').style.width = `${Math.round(4 + p * 96)}%`; $('loadText').textContent = text ?? t('loadingP', { p: Math.round(p * 100) }); }
  error(msg) { $('errorText').textContent = msg; this.show('error'); }

  confirm(title, text, yes, fn) { $('confirmTitle').textContent = title; $('confirmText').textContent = text; $('confirmYes').textContent = yes; this.confirmFn = fn; $('confirm').classList.add('show'); $('confirmNo').focus({ preventScroll: true }); }
  closeConfirm() { $('confirm').classList.remove('show'); this.confirmFn = null; }
  get confirming() { return $('confirm').classList.contains('show'); }

  // ---------- O'yin paytidagi bildirishnomalar (markaziy navbat orqali, ekran tepasida) ----------
  /** Viloyat: chapdagi joriy viloyat belgisi yangilanadi; kind — 'welcome' (kelish xabari), 'next' (keyingi manzil), 'chip' (faqat belgi) */
  region(key, kind, k = 0) {
    const r = regionText(key); if (!r) return;
    const name = uzq(r.name), up = uzq(lang() === 'ru' ? r.acc : r.up);
    if (kind === 'next') { this.notify('next', { key: `next:${k}`, once: true, label: t('nextStopL'), text: r.up, emblem: key, color: r.color }); return; }
    this.regionKey = key;
    const c = $('regionChip'); c.style.setProperty('--accent', r.color); c.querySelector('use').setAttribute('href', `#e-${key}`); c.querySelector('span').textContent = name;
    if (kind === 'chip') return;
    // har bir almashinuv o'z raqami bilan: ilgari bo'lingan viloyatga qaytganda ham xabar chiqadi
    this.notify('region', { key: `region:${k}`, once: true, label: t('welcome'), text: `${up}!`, sub: r.tag, emblem: key, color: r.color, motif: motif(key, r.color), aria: t('welcomeAria', { r: r.accName }) });
    const w = $('sweep'); w.style.setProperty('--accent', r.color); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
  }
  /** Yangi qiyinlik bosqichi */
  stage(i) { this.notify('stage', { key: `stage:${i}`, once: true, label: t('stageN', { n: i + 1 }), text: t(`st.${STAGES[i].id}`).toUpperCase(), sub: t('stageTip'), icon: 'bolt', color: STAGE_COL[i] }); }
  /** Maxsus hodisa boshlandi: xabar va o'ng tomonda qolgan masofa */
  event(id, at = 0) {
    const col = EV_COL[id] || '#ffd34d';
    // avval o'ngdagi belgi — xabar yo'lagi uni hisobga olib joylashadi
    const c = $('evChip'); c.style.setProperty('--ev', col); c.querySelector('small').textContent = t(`ev.${id}`); c.querySelector('use').setAttribute('href', `#i-${EV_ICON[id] || 'star'}`); c.hidden = false; this.last.ev = null;
    this.notify('event', { key: `event:${id}:${Math.round(at)}`, once: true, label: t('evStart'), text: t(`ev.${id}`).toUpperCase(), sub: t(`ev.${id}.tip`), icon: EV_ICON[id] || 'star', color: col });
  }
  /** Hodisa tugadi: toza o'tilgan bo'lsa mukofot, aks holda qisqa xabar */
  eventEnd(e) {
    $('evChip').hidden = true;
    if (!e.clean) return;
    if (e.ok) this.notify('eventEnd', { text: t('evClean', { n: fmt(e.reward) }), icon: 'check', gold: true });
    else this.notify('feedback', { key: 'evOver', text: t('evOver'), icon: 'star', color: '#9fb8e8' });
  }
  /** Xabarni navbatga qo'yadi. kind — notifyQueue.js dagi turlar */
  notify(kind, d = {}) { return this.notifier.push({ kind, ...d }); }
  /** O'yin kadri: run — o'yin davom etyaptimi (pauza, mashq ko'rsatmasi, tirilish paytida vaqt to'xtaydi) */
  notifyTick(dt, run) { this.notifier.tick(dt, run); }
  /** Bildirishnoma elementi: belgi (gerb yoki kuchaytirgich), kichik sarlavha, asosiy yozuv, izoh */
  notice(n) {
    const e = el('div', `nt-${n.kind}${n.gold ? ' nt-gold' : ''}`); e.style.setProperty('--ac', n.gold ? '#fff4c4' : n.color || '#ffd84a');
    if (n.motif) e.style.setProperty('--motif', n.motif);
    if (n.icon || n.emblem) { const i = el('div', 'ni'), ic = icon(n.icon || ''); if (n.emblem) ic.querySelector('use').setAttribute('href', `#e-${n.emblem}`); else fitIcon(ic); i.append(ic); e.append(i); }
    const x = el('div', 'nx'), b = el('b'); b.append(el('span', '', uzq(n.text || '')));
    if (n.count > 1 && n.kind === 'feedback') b.append(el('i', 'cnt', `×${n.count}`));      // faqat qisqa javob xabarlarida (MUKAMMAL! ×3)
    if (n.points) b.append(el('span', 'pts', `+${fmt(n.points)}`));
    if (n.label) x.append(el('small', '', uzq(n.label))); x.append(b); if (n.sub) x.append(el('em', '', uzq(n.sub)));
    e.append(x); e.setAttribute('aria-label', n.aria || [n.label, n.text, n.sub].filter(Boolean).join(' '));
    return e;
  }

  toast(text, gold) { const e = $('toast'); e.textContent = text; e.className = `toast${gold ? ' gold' : ''}`; void e.offsetWidth; e.classList.add('go'); }
  count(text) { const c = $('count'); c.textContent = text; c.className = 'count'; void c.offsetWidth; if (text) c.classList.add('go'); }

  /** Ekranda uchib chiqadigan yozuv (+25, 2X OCHKO! ...): x, y — ekrandagi nuqta, px */
  float(text, x, y, kind = '') {
    const f = this.floats[this.floatI++ % this.floats.length];
    f.textContent = text; f.className = `float ${kind}`; f.style.left = `${x}px`; f.style.top = `${y}px`; void f.offsetWidth; f.classList.add('go');
  }
  /** Tangalardan kelgan ochkolar yig'ilib, ochko yonida "+N" bo'lib chiqadi */
  addPoints(n) { this.pend += n; }

  /** Qahramon uchun bo'sh qolgan joy: markazi (cx, cy: -1..1) va balandligi (h: 0..1) */
  frame(name) {
    const W = innerWidth, H = innerHeight, box = (q) => document.querySelector(q).getBoundingClientRect(), wide = W > H;
    let l = 0, r = W, tp, b;
    if (name === 'heroes') {
      const c = box('#heroCard'), st = box('#heroStrip'); tp = box('#heroes .top').bottom;
      b = wide ? (st.height ? st.top : H * 0.98) : Math.min(st.height ? st.top : c.top, c.top); if (wide) r = c.left;
    } else {
      const g = box('#menu .logo'), L = box('#menu .menu-side.left'), R = box('#menu .menu-side.right'), P = box('#menu .menu-play');
      if (!wide) { l = L.right; r = R.left; tp = g.bottom + 4; b = P.top; }
      else { r = L.left; tp = g.bottom + 8; b = H * 0.98; if (H - tp < H * 0.42) { tp = box('#menu .top').bottom; l = g.right; } }
    }
    return { cx: (l + r) / W - 1, cy: 1 - (tp + b) / H, h: Math.max(0.2, (b - tp) / H * 0.97) };
  }

  // ---------- Menyu ----------
  menu() { this.coins(); $('menuBest').querySelector('b').textContent = t('meters', { n: fmt(this.save.data.best) }); this.prog.menu(); }

  // ---------- Qahramonlar ----------
  /** Bola modeli yuklanmasa, u ro'yxatda ko'rinmaydi */
  get list() { const own = this.save.data.heroes; return HEROES.filter((h) => (!h.model || this.hasBola !== false) && (own.includes(h.id) || heroPrice(h).enabled)); }
  heroes() { this.coins(); const L = this.list; this.hero = Math.max(0, L.findIndex((h) => h.id === this.save.data.hero)); this.heroStrip(); this.heroCard(); }
  heroMove(d) { const L = this.list; this.hero = (this.hero + d + L.length) % L.length; this.heroCard(true); this.on.preview(L[this.hero].id); }
  /** Pastdagi kartalar qatori: 3D portret, ism, kamyoblik rangi, holati (tanlangan — toj, yopiq — qulf) */
  heroStrip() {
    const L = this.list;
    this.hcards = L.map((h, i) => {
      const c = el('button', `hcard r-${h.rarity}`), ph = el('div', 'ph'); ph.append(icon('hero'));
      c.setAttribute('role', 'option'); c.append(ph, el('b', '', heroName(h)), el('i', 'rb'), el('span', 'st'));
      c.addEventListener('click', () => { this.audio.unlock(); this.audio.play('click'); if (i !== this.hero) { this.hero = i; this.heroCard(true); this.on.preview(L[i].id); } });
      return c;
    });
    $('heroStrip').replaceChildren(...this.hcards);
    this.portraits(L.map((h) => h.id), (id, url) => { const c = this.hcards[L.findIndex((h) => h.id === id)]; c?.querySelector('.ph')?.replaceWith(portrait(url)); });
  }
  /** Portretlar: o'yin ularni bir kadrda bittadan chizadi */
  portraits(ids, cb) { this.on.portraits?.(ids, cb); }
  heroCard(anim) {
    const L = this.list, h = L[this.hero], d = this.save.data, own = d.heroes.includes(h.id), cur = d.hero === h.id, b = $('heroAct');
    if (!h) return;
    $('heroName').textContent = heroName(h); $('heroNote').textContent = heroNote(h);
    const r = $('heroRarity'); r.className = `rarity r-${h.rarity}`; r.textContent = t(`r.${h.rarity}`);
    (this.hcards || []).forEach((c, i) => {
      const x = L[i], o = d.heroes.includes(x.id), sel = d.hero === x.id, st = c.querySelector('.st');
      c.classList.toggle('cur', i === this.hero); c.classList.toggle('sel', sel); c.classList.toggle('lock', !o); c.setAttribute('aria-selected', String(i === this.hero));
      const xp = heroPrice(x); c.setAttribute('aria-label', `${heroName(x)}, ${t(`r.${x.rarity}`)}, ${sel ? t('selected') : o ? t('ownedT') : `${t('buy')} ${fmt(xp.cost)} ${t(xp.currency === 'diamonds' ? 'gemsWord' : 'coinsWord')}`}`);
      st.hidden = o && !sel; st.replaceChildren(sel ? icon('check') : o ? '' : icon('lock'));
    });
    this.hcards?.[this.hero]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: anim ? 'smooth' : 'auto' });
    const hp = heroPrice(h);
    b.className = `btn wide ${cur ? 'on' : own ? 'gold' : 'buy'}${!own && hp.currency === 'diamonds' ? ' gem' : ''}`; b.disabled = cur;
    if (cur) b.replaceChildren(icon('check'), t('selected')); else if (own) b.replaceChildren(t('select')); else b.replaceChildren(t('buy'), ...priceNodes(hp));
    if (anim) { const c = $('heroCard'); c.classList.remove('pick'); void c.offsetWidth; c.classList.add('pick'); }
  }
  heroAct() {
    const h = this.list[this.hero], d = this.save.data;
    if (d.heroes.includes(h.id)) { this.save.selectHero(h.id); this.audio.play('click'); this.on.heroPicked(h.id); }
    else if (this.save.buyHero(h.id)) { this.audio.play('buy'); this.on.heroPicked(h.id, true); this.toast(t('boughtT', { name: heroName(h) }), true); }
    else { this.audio.play('deny'); this.toast(this.needText(heroPrice(h))); }
    this.coins(); this.heroCard(true);
  }

  // ---------- Do'kon: bonuslar, qahramonlar, aksessuarlar, maxsus buyumlar ----------
  shop(tab = this.shopTab || 'powers') {
    // admin o'chirgan bo'limlar ko'rinmaydi; tanlangan bo'lim o'chirilgan bo'lsa — birinchi ochiq bo'lim
    for (const b of $('shopTabs').children) b.hidden = !tabEnabled(b.dataset.tab);
    if (!tabEnabled(tab)) tab = SHOP_TABS.find((k) => tabEnabled(k)) || 'powers';
    const list = $('shopList'), keep = tab === this.shopTab ? list.scrollTop : 0; this.shopTab = tab; this.coins();
    for (const b of $('shopTabs').children) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    const nodes = tab === 'heroes' ? this.shopHeroes() : tab === 'style' ? this.prog.cosmetics(() => this.shop('style')) : tab === 'items' ? this.shopItems()
      : tab === 'coins' ? this.shopCoins() : tab === 'vip' ? this.shopVip() : this.shopPowers();
    this.onShop?.(nodes);                                    // reklama (agar admin do'konga joylagan bo'lsa)
    list.replaceChildren(...nodes); list.scrollTop = keep;
  }
  /** Pul yetmaganda xabar (valyutaga qarab) */
  needText(p) { const d = this.save.data; return p.currency === 'diamonds' ? t('needGems', { n: fmt(Math.max(0, p.cost - d.diamonds)) }) : t('needCoins', { n: fmt(Math.max(0, p.cost - d.coins)) }); }
  /** Narx tugmasi: p — narx (son yoki { cost, base, discount, currency }), null — to'liq. Bosilganda fn() sotib oladi */
  buyBtn(p, label, fn, done) {
    const b = el('button', 'btn buy');
    if (p === null) { b.className = 'btn on'; b.disabled = true; b.append(icon('check'), t('full')); return b; }
    if (typeof p === 'number') p = { cost: p, base: p, discount: 0, currency: 'coins' };
    if (p.currency === 'diamonds') b.classList.add('gem');
    b.append(...priceNodes(p)); b.setAttribute('aria-label', t(p.currency === 'diamonds' ? 'priceGems' : 'price', { label, n: fmt(p.cost) }));
    b.addEventListener('click', () => {
      this.audio.unlock();
      if (fn()) { this.audio.play('buy'); this.toast(t('boughtT', { name: label }), true); done?.(); const c = b.closest('.card'); this.shop(); this.flash(c?.dataset.k); }
      else { this.audio.play('deny'); this.toast(this.needText(p)); }
    });
    return b;
  }
  /** Chegirma belgisi (-20%) */
  saleTag(p) { return p && p.discount > 0 ? el('span', 'tag sale', t('saleTag', { n: p.discount })) : null; }
  flash(k) { if (!k) return; const c = $('shopList').querySelector(`[data-k="${k}"]`); if (c) { c.classList.remove('bought'); void c.offsetWidth; c.classList.add('bought'); } }
  shopCard(k, ic, name, note, right, extra, sale) {
    const c = el('div', 'card item'), m = el('div'), ti = el('div', 'tile-ic'), h3 = el('h3', '', name); c.dataset.k = k; ti.append(icon(ic));
    if (sale) h3.append(' ', sale);
    m.append(h3, el('p', '', note)); if (extra) m.append(extra); c.append(ti, m); if (right) c.append(right); return c;
  }
  shopPowers() {
    const d = this.save.data, sec = (v) => t('sec', { v: String(v).replace('.', lang() === 'en' ? '.' : ',') });
    const nodes = [el('p', 'sub', t('powersSub'))];
    for (const k of POWER_TYPES) {
      const l = d.upgrades[k], p = powerText(k), pips = el('div', 'pips'); for (let i = 0; i < MAX_UPGRADE; i++) pips.append(el('i', i < l ? 'f' : ''));
      const note = l < MAX_UPGRADE ? `${p.note}. ${sec(powerTime(k, l))} → ${sec(powerTime(k, l + 1))}` : `${p.note}. ${sec(powerTime(k, l))}`;
      const up = upgradeCost(k, l), right = l >= MAX_UPGRADE ? this.buyBtn(null) : up ? this.buyBtn(up, p.name, () => this.save.buyUpgrade(k)) : el('span', 'tag', t('notForSale'));
      nodes.push(this.shopCard(`up-${k}`, POWER_ICON[k], p.name, note, right, pips, this.saleTag(up)));
    }
    nodes.push(el('p', 'sub', t('onTrack')));
    const bolt = powerText('lightning'); nodes.push(this.shopCard('pw-bolt', 'bolt', bolt.name, `${bolt.note}. ${t('shopBolt')}.`, el('span', 'tag', '100–1000 m')));
    for (const k of ALL_POWERS) {
      if (POWER_TYPES.includes(k) || k === 'lightning') continue;
      const p = powerText(k), D = POWER_DEFS[k];
      nodes.push(this.shopCard(`pw-${k}`, POWER_ICON[k], p.name, `${p.note}.`, el('span', 'tag', D.dur ? sec(D.dur) : t('instant'))));
    }
    return nodes;
  }
  shopHeroes() {
    const d = this.save.data, L = this.list, nodes = [el('p', 'sub', t('heroes'))], imgs = {};
    for (const h of L) {
      const own = d.heroes.includes(h.id), cur = d.hero === h.id, c = el('div', `card hero-row${cur ? ' item on' : ''}`), m = el('div'), ph = el('div', 'ph'), h3 = el('h3', '', heroName(h));
      c.dataset.k = `hero-${h.id}`; ph.append(icon('hero')); imgs[h.id] = ph;
      const rr = el('span', `rarity r-${h.rarity}`, t(`r.${h.rarity}`)); h3.append(rr); m.append(h3, el('p', '', heroNote(h)));
      let b;
      if (cur) { b = el('button', 'btn on'); b.disabled = true; b.append(icon('check')); b.setAttribute('aria-label', t('selected')); }
      else if (own) { b = el('button', 'btn gold', t('select')); b.addEventListener('click', () => { this.audio.unlock(); this.save.selectHero(h.id); this.audio.play('click'); this.on.heroPicked(h.id); this.shop(); }); }
      else { const hp = heroPrice(h); b = this.buyBtn(hp, heroName(h), () => this.save.buyHero(h.id), () => this.on.heroPicked(h.id, true)); const sl = this.saleTag(hp); if (sl) h3.append(' ', sl); }
      c.append(ph, m, b); nodes.push(c);
    }
    this.portraits(L.map((h) => h.id), (id, url) => { const ph = imgs[id]; if (ph?.parentNode) { const im = portrait(url); ph.replaceWith(im); imgs[id] = im; } });
    return nodes;
  }
  shopItems() {
    const d = this.save.data, nodes = [el('p', 'sub', t('itemsSub'))];
    for (const k in ITEMS) {
      const it = itemText(k), n = d.items[k], p = itemPrice(k); if (!p.enabled) continue;
      nodes.push(this.shopCard(`it-${k}`, it.icon, t('itemCount', { name: it.name, n }), `${it.note}.`, this.buyBtn(n < p.max ? p : null, it.name, () => this.save.buyItem(k)), null, this.saleTag(p)));
    }
    return nodes;
  }
  /** Olmos: tanga paketlari (olmosga), olmos qanday olinadi; pullik olmos paketlari faqat to'lov tizimi ulanganda */
  shopCoins() {
    const nodes = [el('p', 'sub', t('coinPacksSub'))];
    for (const p of coinPacks()) nodes.push(this.shopCard(`cp-${p.id}`, 'coin', t('coinPack', { n: fmt(p.coins) }), t('coinPackNote', { d: fmt(p.cost) }), this.buyBtn(p, t('coinPack', { n: fmt(p.coins) }), () => this.save.buyCoinPack(p.id)), null, this.saleTag(p)));
    const dp = diamondPacks();
    if (dp.length) {             // to'lov tizimi ulanganda (hozircha serverda o'chiq)
      nodes.push(el('p', 'sub', t('diamondPacksSub')));
      for (const p of dp) nodes.push(this.shopCard(`dp-${p.id}`, 'gem', t('diamondPack', { n: fmt(p.diamonds) }), t('priceUzs', { n: fmt(p.cost) }), null));
    }
    const how = el('div', 'card note'); how.append(icon('gem'), el('p', '', ECONOMY.gemDiamonds ? t('gemsHow', { g: ECONOMY.gemDiamonds, d: ECONOMY.dailyDiamonds }) : t('gemsHowNoGem', { d: ECONOMY.dailyDiamonds })));
    nodes.push(how);
    return nodes;
  }
  /** VIP va Premium: holat, imtiyozlar, tariflar (olmosga) */
  shopVip() {
    const d = this.save.data, now = Date.now(), tier = subTier(d.sub, now), nodes = [el('p', 'sub', t('vipSub'))];
    const st = el('div', `card vipstat${tier ? ` on ${tier}` : ''}`), name = (k) => t(k === 'vip' ? 'tierVip' : 'tierPremium');
    const left = tier ? Math.floor((d.sub.until - now) / 864e5) : 0;
    st.append(icon('crown'), el('b', '', tier ? t(left ? 'vipNow' : 'vipToday', { t: name(tier), d: left }) : t('vipNone')));
    nodes.push(st);
    for (const k of ['premium', 'vip']) {
      const P = PERKS[k], perks = el('ul', 'perks');
      perks.append(el('li', '', t('perkCoins', { m: String(P.coinMul).replace('.', lang() === 'en' ? '.' : ',') })), el('li', '', P.dailyDiamonds ? t('perkDailyD', { c: fmt(P.dailyCoins), d: P.dailyDiamonds }) : t('perkDaily', { c: fmt(P.dailyCoins) })));
      for (const p of subPlans(now).filter((x) => x.tier === k && x.enabled)) {
        const blocked = tier === 'vip' && k === 'premium';
        const btn = blocked ? el('span', 'tag', t('vipBlocked')) : this.buyBtn(p, `${name(k)} — ${t('planDays', { n: p.days })}`, () => this.save.buySub(p.id), () => this.toast(t('subBought', { t: name(k), d: p.days }), true));
        nodes.push(this.shopCard(`sub-${p.id}`, 'crown', `${name(k)} — ${t('planDays', { n: p.days })}`, '', btn, perks.cloneNode(true), this.saleTag(p)));
      }
    }
    return nodes;
  }

  // ---------- Sozlamalar: bo'limlarga ajratilgan, har biri darhol saqlanadi ----------
  settingsRows() {
    const box = $('settingsList'), s = () => this.save.data.settings; this.sync = [];
    const changed = (k) => { this.save.write(); this.on.setting(k); };
    const range = (key, label, lo, hi, step, show, dim) => {
      const r = el('div', 'row'), i = el('input'), id = `set-${key}`, l = tag(el('label'), label); l.htmlFor = id;
      Object.assign(i, { type: 'range', id, min: lo, max: hi, step });
      const paint = () => { i.style.setProperty('--v', `${(i.value - lo) / (hi - lo) * 100}%`); if (dim) r.classList.toggle('dim', !dim()); };
      i.addEventListener('input', () => { s()[key] = +i.value; paint(); changed(key); }); i.addEventListener('change', () => { this.audio.unlock(); show?.(); });
      this.sync.push(() => { i.value = s()[key]; paint(); }); r.append(l, i); return r;
    };
    const toggle = (key, label, get, set, when) => {
      const r = el('div', 'row'), b = el('button', 'switch'), l = tag(el('span', 'lab'), label); l.id = `lab-${key}`; b.id = `set-${key}`;
      b.setAttribute('role', 'switch'); b.setAttribute('aria-labelledby', l.id); const g = get || (() => s()[key]);
      const paint = () => { b.setAttribute('aria-checked', String(!!g())); if (when) r.hidden = !when(); };
      b.addEventListener('click', async () => { this.audio.unlock(); if (set) await set(!g()); else { s()[key] = !s()[key]; changed(key); } this.audio.play('click'); this.sync.forEach((f) => f()); });
      this.sync.push(paint); r.append(l, b); return r;
    };
    const segment = (label, opts, get, setv, cls = '') => {
      const q = el('div', `row col ${cls}`), seg = el('div', 'seg'); q.append(tag(el('span', 'lab'), label), seg);
      for (const [k, text, keyed, flag] of opts) {
        const b = el('button'); if (flag) { const f = icon(flag); f.setAttribute('class', 'flag'); b.append(f); }
        const sp = el('span'); if (keyed) tag(sp, text); else sp.textContent = text; b.append(sp); b.dataset.v = k;
        if (!keyed) b.lang = k;
        b.addEventListener('click', () => { this.audio.unlock(); setv(k); this.audio.play('click'); paint(); }); seg.append(b);
      }
      const paint = () => { for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.v === get())); }; this.sync.push(paint);
      return q;
    };
    const group = (ic, key, rows) => { const g = el('section', 'card group'), h = el('div', 'ghead'); h.append(icon(ic), tag(el('span'), key)); g.append(h, ...rows.filter(Boolean)); return g; };
    const langRow = segment('lang', Object.entries(LANGS).map(([k, n]) => [k, n, false, `flag-${k}`]), () => s().lang, (k) => { s().lang = k; changed('lang'); }, 'lang');
    const quality = segment('quality', Object.entries(QUALITY_KEYS).map(([k, key]) => [k, key, true]), () => s().quality, (k) => { s().quality = k; changed('quality'); });
    const wipe = el('button', 'btn wide danger-btn'); wipe.append(icon('trash'), tag(el('span'), 'wipe')); wipe.id = 'btnWipe';
    wipe.addEventListener('click', () => { this.audio.play('click'); this.confirm(t('wipeTitle'), t('wipeText'), t('wipeYes'), () => { this.save.reset(); this.on.wiped(); this.toast(t('wiped')); }); });
    const wipeRow = el('div', 'row col'); wipeRow.append(wipe);
    const about = el('p', 'fine'); this.sync.push(() => { about.textContent = t('about', { v: VERSION }); });
    // o'yinchi ID si: sovg'a yoki yordam so'ralganda egaga aytiladi (internet bo'lmasa — hali berilmagan)
    const pid = el('div', 'row col pid'), pidLine = el('div', 'pid-line'), pidCode = el('b', 'pid-code'), pidNote = el('p', 'fine'), copy = el('button', 'btn round pid-copy');
    copy.id = 'btnCopyId'; copy.append(symIcon('o-copy')); copy.addEventListener('click', () => this.copyId());
    this.sync.push(() => { const c = this.playerCode || ''; pidCode.textContent = c || '—'; copy.hidden = !c; copy.setAttribute('aria-label', t('copyId')); pidNote.textContent = c ? t('playerIdNote') : t('idWait'); });
    pidLine.append(pidCode, copy); pid.append(pidLine, pidNote);
    box.append(
      group('sound', 'secSound', [toggle('soundOn', 'sound'), range('sound', 'soundVol', 0, 1, 0.05, () => this.audio.play('mile'), () => s().soundOn), toggle('musicOn', 'music'), range('music', 'musicVol', 0, 1, 0.05, null, () => s().musicOn),
        // aholi ovozlari: bitta kalit — odamlar gapi va viloyat salomlari; ovoz fayllari bo'lmasa ko'rinmaydi
        toggle('voices', 'voices', null, null, () => !!this.voicesAvail?.())]),
      group('globe', 'secLang', [langRow]),
      group('display', 'secGraphics', [quality, toggle('weather', 'weather'), toggle('fps', 'fps')]),
      group('pad', 'secControls', [range('swipe', 'swipe', 0.6, 1.8, 0.1), navigator.vibrate ? toggle('vibrate', 'vibrate') : null, document.fullscreenEnabled ? toggle('full', 'fullscreen', () => !!document.fullscreenElement, (v) => this.on.fullscreen(v)) : null]),
      group('trash', 'secData', [wipeRow]),
      group('hero', 'secId', [pid]),
      about,
    );
    document.addEventListener('fullscreenchange', () => this.sync.forEach((f) => f()));
    this.sync.forEach((f) => f());
  }
  settings() { this.sync.forEach((f) => f()); }
  /** Ovoz fayllari topildi — sozlamalardagi kalit ko'rinadi */
  voicesReady() { this.sync?.forEach((f) => f()); }

  // ---------- Rekordlar va statistika (hamma qiymat saqlangan haqiqiy ma'lumotdan) ----------
  records() {
    const d = this.save.data, box = $('recordsList');
    if (!d.records.length && !d.prog.history.length) {
      const c = el('div', 'card empty'), b = el('button', 'btn play'); b.append(icon('play'), t('play'));
      b.addEventListener('click', () => { this.audio.unlock(); this.audio.play('click'); this.on.play(); });
      c.append(icon('cup'), el('h3', '', t('noRecords')), el('p', '', t('noRecordsText')), b); c.querySelector('.ic').style.cssText = 'width:72px;height:72px;justify-self:center;color:var(--gold)';
      box.replaceChildren(c); return;
    }
    const list = d.records.map((r, i) => {
      const c = el('article', 'card rec'), h = HEROES.find((x) => x.id === r.h), n = h ? heroName(h) : '';
      const k = el('span', 'c'); k.append(icon('coin'), fmt(r.c));
      c.append(el('span', `n${i < 3 ? ` m${i + 1}` : ''}`, String(i + 1)), el('b', '', t('meters', { n: fmt(r.m) })), k, el('small', '', [r.p ? t('pts', { n: fmt(r.p) }) : '', n, fmtDate(r.t)].filter(Boolean).join(', ')));
      return c;
    });
    box.replaceChildren(...this.prog.stats(), ...list); box.scrollTop = 0;
  }

  // ---------- O'yin paneli ----------
  hudReset() { this.last = {}; $('powers').replaceChildren(); this.pw = {}; this.pend = 0; this.hint(null); $('danger').classList.remove('on'); $('boltMeter').hidden = true; this.notifier.clear(); $('evChip').hidden = true; $('combo').hidden = true; this.count(''); }
  hud(run, dt = 0) {
    const L = this.last, m = run.distance, pts = run.points;
    if (L.m !== m) { L.m = m; $('hudDist').textContent = t('meters', { n: fmt(m) }); }
    if (L.p !== pts) { L.p = pts; $('hudScore').textContent = fmt(pts); }
    const mu = run.mult, x2 = mu > 1; if (L.mu !== mu) { L.mu = mu; $('hudX2').hidden = !x2; $('hudX2').textContent = `×${mu}`; $('hudScoreBox').classList.toggle('x2on', x2); }
    if (L.c !== run.coins) { const up = L.c !== undefined; L.c = run.coins; $('hudCoins').textContent = fmt(run.coins); if (up) { const b = $('hudCoinBox'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } }
    // tangalar ochkosi: yig'ilib, har 0,35 soniyada bir marta "+N"
    this.popT -= dt;
    if (this.pend > 0 && this.popT <= 0) { const r = $('hudScoreBox').getBoundingClientRect(); this.float(`+${fmt(this.pend)}`, r.left - 8, r.top + r.height * 0.55, `side${x2 ? ' x2' : ''}`); this.pend = 0; this.popT = 0.35; }
    // tezlik darajasi va km/soat
    if (L.lv !== run.level) { const up = L.lv !== undefined && run.level > L.lv; L.lv = run.level; $('hudLevel').textContent = run.level; [...$('hudBars').children].forEach((b, i) => b.classList.toggle('f', i < run.level)); if (up) { const e = $('hudSpeed'); e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); } }
    if (L.st !== run.stage) { L.st = run.stage; const h = $('hudStage'); h.textContent = `${run.stage + 1} · ${t(`st.${STAGES[run.stage].id}`)}`; $('hudSpeed').style.setProperty('--stg', STAGE_COL[run.stage]); }
    const kmh = Math.round(run.speed * 3.6 / 2) * 2; if (L.k !== kmh) { L.k = kmh; $('hudKmh').textContent = `${kmh} ${t('kmh')}`; $('hudSpeed').classList.toggle('hot', run.bolt > 0); }
    // chaqmoq: qolgan masofa
    const bolt = run.bolt > 0; if (L.b !== bolt) { L.b = bolt; $('boltMeter').hidden = !bolt; }
    if (bolt) { const left = Math.ceil(run.bolt); if (L.bl !== left) { L.bl = left; $('boltLeft').textContent = t('meters', { n: fmt(left) }); $('boltBar').style.transform = `scaleX(${run.bolt / run.boltMax})`; } }
    // hodisa: qolgan masofa
    if (run.ev) { const left = Math.max(0, Math.ceil(run.ev.b - run.s)); if (L.ev !== left) { L.ev = left; const c = $('evChip'); c.querySelector('b').textContent = t('meters', { n: fmt(left) }); c.querySelector('i').style.transform = `scaleX(${left / Math.max(1, run.ev.b - run.ev.a)})`; } }
    // kombo: ketma-ket toza o'tilgan to'siqlar (3 dan boshlab ko'rinadi)
    const cb = run.over ? 0 : run.combo; if (L.cb !== cb) { const up = cb > (L.cb || 0); L.cb = cb; const e = $('combo'); e.hidden = cb < 3; if (cb >= 3) { e.querySelector('b').textContent = `×${cb}`; e.classList.toggle('hot', cb >= 20 || !!run.evDef?.combo); if (up) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } } }
    const dng = run.stumble > 0 && !run.over; if (L.d !== dng) { L.d = dng; $('danger').classList.toggle('on', dng); }
    for (const k in run.power) {
      const v = run.power[k]; let e = this.pw[k];
      if (v > 0 && !e) {
        const n = el('div', `pw pw-${k}`); n.innerHTML = '<svg class="ring" viewBox="0 0 58 58"><circle cx="29" cy="29" r="25"/><circle cx="29" cy="29" r="25" pathLength="100" stroke-dasharray="100"/></svg>';
        const lab = el('em'); n.append(fitIcon(icon(POWER_ICON[k])), lab); $('powers').append(n); e = this.pw[k] = { n, c: n.querySelectorAll('circle')[1], lab };
      }
      if (!e) continue;
      if (v <= 0) { e.n.remove(); delete this.pw[k]; continue; }
      const p = Math.round(100 - v / run.powerMax[k] * 100); if (e.p !== p) { e.p = p; e.c.style.strokeDashoffset = p; }
      const sLeft = Math.ceil(v); if (e.s !== sLeft) { e.s = sLeft; e.lab.textContent = sLeft; }
      const end = v < 2; if (e.end !== end) { e.end = end; e.n.classList.toggle('end', end); }
    }
  }
  hint(type, touch) { const h = $('hint'); if (this.hintNow === type) return; this.hintNow = type; h.hidden = !type; $('hud').classList.toggle('hinting', !!type); if (type) { this.notifier.layout(); h.dataset.kind = type; h.querySelector('p').textContent = uzq(hintText(type, touch)); } }
  fps(text) { const f = $('fps'); f.hidden = !text; if (text) f.textContent = text; }

  // ---------- Yakun ----------
  revive(n) { $('reviveText').textContent = t('reviveText', { n }); this.show('revive'); }
  reviveTime(k) { $('reviveBar').style.transform = `scaleX(${k})`; $('reviveRing').style.strokeDashoffset = String(100 - 100 * k); }
  /** Pauza oynasida hozirgi yugurish: masofa, tangalar, ochko */
  pauseSum(run) {
    const cell = (ic, v, key) => { const c = el('div'), b = el('b', '', v); c.append(icon(ic), b, el('small', 'sr', t(key))); return c; };
    $('pauseSum').replaceChildren(cell('flag', t('meters', { n: fmt(run.distance) }), 'distance'), cell('coin', fmt(run.coins), 'coins'), cell('star', fmt(run.points), 'score'));
  }
  over(m, c, pts, best, res, gains, xpBefore) {
    this.prog.over(gains, xpBefore);
    $('overRecord').hidden = !res.best && !res.bestScore; $('overRecord').textContent = res.best ? t('newRecord') : t('newBestScore');
    $('overBest').textContent = t('meters', { n: fmt(best) }); $('overBestScore').textContent = res.bestScore ? '★' : '';
    this.show('over');
    const t0 = performance.now(), D = $('overDist'), C = $('overCoins'), S = $('overScore');
    const tick = (now) => {
      if (this.cur !== 'over') return; const k = Math.min(1, (now - t0) / 900), e = 1 - (1 - k) ** 3;
      D.textContent = t('meters', { n: fmt(m * e) }); C.textContent = fmt(c * e); S.textContent = fmt(pts * e);
      if (k < 1) requestAnimationFrame(tick); else { D.textContent = t('meters', { n: fmt(m) }); C.textContent = fmt(c); S.textContent = fmt(pts); }
    };
    D.textContent = t('meters', { n: 0 }); C.textContent = '0'; S.textContent = '0'; requestAnimationFrame(tick);
  }
}

