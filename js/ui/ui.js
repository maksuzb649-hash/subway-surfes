import { HEROES, ITEMS, MAX_UPGRADE, POWER_TYPES, UPGRADE_COST, powerTime, VERSION } from '../config.js';
import { logoSVG } from './logo.js';
import { POWER_TEXT, ITEM_TEXT, HINTS, QUALITY_TEXT, REGION_TEXT, fmt, fmtDate } from './text.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ic'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${name}`); s.append(u); return s; };

/** Hamma ekranlar va tugmalar. O'yin mantig'ini bilmaydi: bosilganini `on` ga xabar qiladi. */
export class UI {
  constructor(save, audio, on) {
    this.save = save; this.audio = audio; this.on = on; this.cur = 'loading'; this.pw = {}; this.hero = 0; this.last = {};
    document.querySelectorAll('.logo-slot').forEach((s, i) => { s.innerHTML = logoSVG('l' + i); });
    const click = (id, fn, snd = 'click') => $(id).addEventListener('click', () => { audio.unlock(); if (snd) audio.play(snd); fn(); });
    click('btnPlay', () => on.play()); click('btnHeroes', () => on.open('heroes')); click('btnShop', () => on.open('shop')); click('btnSettings', () => on.open('settings')); click('btnRecords', () => on.open('records'));
    document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { audio.unlock(); audio.play('back'); on.back(); }));
    click('btnPause', () => on.pause(), null); click('btnResume', () => on.resume()); click('btnPauseRestart', () => on.restart()); click('btnPauseSettings', () => on.open('settings')); click('btnPauseMenu', () => on.menu());
    click('btnAgain', () => on.restart()); click('btnMenu', () => on.menu()); click('btnRevive', () => on.revive(true), null); click('btnReviveNo', () => on.revive(false), 'back');
    click('heroPrev', () => this.heroMove(-1)); click('heroNext', () => this.heroMove(1)); click('heroAct', () => this.heroAct(), null);
    click('confirmNo', () => this.closeConfirm(), 'back'); click('confirmYes', () => { const f = this.confirmFn; this.closeConfirm(); f?.(); });
    this.settingsRows();
  }

  // ---------- Umumiy ----------
  show(name) {
    this.cur = name;
    for (const s of document.querySelectorAll('.screen')) if (s.id !== 'confirm') s.classList.toggle('show', s.id === name || (s.id === 'hud' && ['pause', 'revive'].includes(name)));
    const fill = { menu: () => this.menu(), shop: () => this.shop(), records: () => this.records(), heroes: () => this.heroes(), settings: () => this.settings() }[name];
    fill?.();
    const f = { menu: 'btnPlay', pause: 'btnResume', over: 'btnAgain', revive: 'btnRevive' }[name];
    if (f && matchMedia('(hover: hover)').matches) $(f).focus({ preventScroll: true }); else document.activeElement?.blur?.();
  }
  coins() { for (const e of document.querySelectorAll('[data-coins]')) e.textContent = fmt(this.save.data.coins); }
  progress(p, text) { $('loadBar').style.width = `${Math.round(4 + p * 96)}%`; $('loadText').textContent = text ?? `Yuklanmoqda… ${Math.round(p * 100)}%`; }
  error(msg) { $('errorText').textContent = msg; this.show('error'); }

  confirm(title, text, yes, fn) { $('confirmTitle').textContent = title; $('confirmText').textContent = text; $('confirmYes').textContent = yes; this.confirmFn = fn; $('confirm').classList.add('show'); $('confirmNo').focus({ preventScroll: true }); }
  closeConfirm() { $('confirm').classList.remove('show'); this.confirmFn = null; }
  get confirming() { return $('confirm').classList.contains('show'); }

  /** Viloyat sarlavhasi: kind — 'welcome' (XUSH KELIBSIZ) yoki 'next' (KEYINGI MANZIL) */
  region(key, kind, delay = 0) {
    const t = REGION_TEXT[key]; if (!t) return;
    const play = (el) => { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); };
    if (kind === 'next') {
      const n = $('regionNext'); n.style.setProperty('--accent', t.color); n.querySelector('use').setAttribute('href', `#e-${key}`);
      n.querySelector('span').textContent = `KEYINGI MANZIL: ${t.up}!`; play(n); return;
    }
    const c = $('regionChip'); c.style.setProperty('--accent', t.color); c.querySelector('use').setAttribute('href', `#e-${key}`); c.querySelector('span').textContent = t.name;
    if (kind === 'chip') return;                       // mashq paytida katta yozuv mashq ko'rsatmasini to'smasin
    const el = $('region'); el.style.setProperty('--accent', t.color); el.style.setProperty('--delay', `${delay}s`);
    el.querySelector('.medal use').setAttribute('href', `#e-${key}`); el.querySelector('b').textContent = `${t.up}!`; el.querySelector('em').textContent = t.tag;
    el.setAttribute('aria-label', `Xush kelibsiz, ${t.name}!`); play(el); $('regionNext').classList.remove('go');
    if (!delay) { const w = $('sweep'); w.style.setProperty('--accent', t.color); play(w); }
  }

  toast(text, gold) { const t = $('toast'); t.textContent = text; t.className = `toast${gold ? ' gold' : ''}`; void t.offsetWidth; t.classList.add('go'); }
  count(text) { const c = $('count'); c.textContent = text; c.className = 'count'; void c.offsetWidth; if (text) c.classList.add('go'); }

  /** Qahramon uchun bo'sh qolgan joy: markazi (cx, cy: -1..1) va balandligi (h: 0..1) */
  frame(name) {
    const W = innerWidth, H = innerHeight, box = (s) => document.querySelector(s).getBoundingClientRect(), wide = W > H;
    let l = 0, r = W, t, b;
    if (name === 'heroes') { const c = box('#heroes .hero-card'); t = box('#heroes .top').bottom; b = wide ? H * 0.98 : c.top; if (wide) r = c.left; }
    else { const n = box('#menu .menu-nav'), g = box('#menu .logo'); t = g.bottom + 8; b = wide ? H * 0.98 : n.top; if (wide) { r = n.left; if (H - t < H * 0.42) { t = box('#menu .top').bottom; l = g.right; } } }
    return { cx: (l + r) / W - 1, cy: 1 - (t + b) / H, h: Math.max(0.2, (b - t) / H * 0.97) };
  }

  // ---------- Menyu ----------
  menu() { this.coins(); $('menuBest').querySelector('b').textContent = `${fmt(this.save.data.best)} m`; }

  // ---------- Qahramonlar ----------
  /** Bola modeli yuklanmasa, u ro'yxatda ko'rinmaydi */
  get list() { return HEROES.filter((h) => !h.model || this.hasBola !== false); }
  heroes() { this.coins(); const L = this.list; this.hero = Math.max(0, L.findIndex((h) => h.id === this.save.data.hero)); $('heroDots').replaceChildren(...L.map(() => el('i'))); this.heroCard(); }
  heroMove(d) { const L = this.list; this.hero = (this.hero + d + L.length) % L.length; this.heroCard(); this.on.preview(L[this.hero].id); }
  heroCard() {
    const L = this.list, h = L[this.hero], d = this.save.data, own = d.heroes.includes(h.id), cur = d.hero === h.id, b = $('heroAct');
    $('heroName').textContent = h.name; $('heroNote').textContent = h.note;
    [...$('heroDots').children].forEach((e, i) => { e.className = `${d.heroes.includes(L[i].id) ? 'own ' : ''}${i === this.hero ? 'cur' : ''}`; });
    b.className = `btn wide ${cur ? 'on' : own ? '' : 'buy'}`; b.disabled = cur;
    if (cur) b.replaceChildren('TANLANGAN'); else if (own) b.replaceChildren('TANLASH'); else b.replaceChildren('SOTIB OLISH', icon('coin'), fmt(h.cost));
  }
  heroAct() {
    const h = this.list[this.hero], d = this.save.data;
    if (d.heroes.includes(h.id)) { this.save.selectHero(h.id); this.audio.play('click'); this.on.heroPicked(h.id); }
    else if (this.save.buyHero(h.id)) { this.audio.play('buy'); this.on.heroPicked(h.id, true); }
    else { this.audio.play('deny'); this.toast(`Yana ${fmt(h.cost - d.coins)} tanga kerak`); }
    this.coins(); this.heroCard();
  }

  // ---------- Do'kon ----------
  shop() {
    this.coins(); const d = this.save.data, list = $('shopList'), top = list.scrollTop;
    const buy = (cost, label, fn) => { const b = el('button', 'btn buy'); if (cost === null) { b.textContent = label; b.disabled = true; b.className = 'btn on'; } else { b.append(icon('coin'), fmt(cost)); b.setAttribute('aria-label', `${label}: ${fmt(cost)} tanga`); b.addEventListener('click', () => { this.audio.unlock(); if (fn()) { this.audio.play('buy'); this.shop(); } else { this.audio.play('deny'); this.toast(`Yana ${fmt(cost - d.coins)} tanga kerak`); } }); } return b; };
    const card = (ic, name, note, btn, extra) => { const c = el('div', 'card item'), m = el('div'); m.append(el('h3', '', name), el('p', '', note)); if (extra) m.append(extra); c.append(icon(ic), m, btn); return c; };
    const nodes = [el('p', 'sub', 'Kuchaytirgichlar')];
    for (const k of POWER_TYPES) {
      const l = d.upgrades[k], t = POWER_TEXT[k], pips = el('div', 'pips'); for (let i = 0; i < MAX_UPGRADE; i++) pips.append(el('i', i < l ? 'f' : ''));
      const sec = (v) => `${String(v).replace('.', ',')} s`, note = l < MAX_UPGRADE ? `${t.note}. ${sec(powerTime(k, l))} → ${sec(powerTime(k, l + 1))}` : `${t.note}. ${sec(powerTime(k, l))}`;
      nodes.push(card(k, t.name, note, l < MAX_UPGRADE ? buy(UPGRADE_COST[l], `${t.name} darajasini oshirish`, () => this.save.buyUpgrade(k)) : buy(null, "TO'LIQ"), pips));
    }
    nodes.push(el('p', 'sub', 'Buyumlar'));
    for (const k in ITEMS) { const t = ITEM_TEXT[k], n = d.items[k]; nodes.push(card(t.icon, `${t.name}: ${n} ta`, `${t.note}.`, n < ITEMS[k].max ? buy(ITEMS[k].cost, `${t.name} sotib olish`, () => this.save.buyItem(k)) : buy(null, "TO'LIQ"))); }
    list.replaceChildren(...nodes); list.scrollTop = top;
  }

  // ---------- Sozlamalar ----------
  settingsRows() {
    const box = $('settingsList'), s = () => this.save.data.settings; this.sync = [];
    const changed = (k) => { this.save.write(); this.on.setting(k); };
    const range = (key, label, lo, hi, step, show) => { const r = el('div', 'card row'), i = el('input'), id = `set-${key}`, l = el('label', '', label); l.htmlFor = id; Object.assign(i, { type: 'range', id, min: lo, max: hi, step }); const paint = () => i.style.setProperty('--v', `${(i.value - lo) / (hi - lo) * 100}%`); i.addEventListener('input', () => { s()[key] = +i.value; paint(); changed(key); }); i.addEventListener('change', () => { this.audio.unlock(); show?.(); }); this.sync.push(() => { i.value = s()[key]; paint(); }); r.append(l, i); return r; };
    const toggle = (key, label, get, set) => { const r = el('div', 'card row'), b = el('button', 'switch'), l = el('span', 'lab', label); l.id = `lab-${key}`; b.id = `set-${key}`; b.setAttribute('role', 'switch'); b.setAttribute('aria-labelledby', l.id); const g = get || (() => s()[key]); const paint = () => b.setAttribute('aria-checked', String(!!g())); b.addEventListener('click', async () => { this.audio.unlock(); this.audio.play('click'); if (set) await set(!g()); else { s()[key] = !s()[key]; changed(key); } paint(); }); this.sync.push(paint); r.append(l, b); return r; };
    const q = el('div', 'card row col'), seg = el('div', 'seg'); q.append(el('span', 'lab', 'Tasvir sifati'), seg);
    for (const k in QUALITY_TEXT) { const b = el('button', '', QUALITY_TEXT[k]); b.dataset.q = k; b.addEventListener('click', () => { this.audio.unlock(); this.audio.play('click'); s().quality = k; changed('quality'); paintQ(); }); seg.append(b); }
    const paintQ = () => { for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.q === s().quality)); }; this.sync.push(paintQ);
    const wipe = el('button', 'btn wide danger-btn', "YUTUQLARNI O'CHIRISH"); wipe.id = 'btnWipe';
    wipe.addEventListener('click', () => { this.audio.play('click'); this.confirm("Yutuqlar o'chirilsinmi?", "Tangalar, qahramonlar, darajalar va rekordlar butunlay o'chadi. Ularni qaytarib bo'lmaydi.", "HA, O'CHIRISH", () => { this.save.reset(); this.on.wiped(); this.toast("Yutuqlar o'chirildi"); }); });
    const rows = [range('sound', 'Ovoz', 0, 1, 0.05, () => this.audio.play('mile')), range('music', 'Musiqa', 0, 1, 0.05)];
    if (navigator.vibrate) rows.push(toggle('vibrate', 'Tebranish'));
    rows.push(q, range('swipe', 'Surish sezgirligi', 0.6, 1.8, 0.1));
    if (document.fullscreenEnabled) rows.push(toggle('full', "To'liq ekran", () => !!document.fullscreenElement, (v) => this.on.fullscreen(v)));
    rows.push(toggle('fps', "Kadrlar sonini ko'rsatish"), wipe, el('p', 'fine', `Toshkent Runner ${VERSION}. Grafika: Three.js. Shrift: Kufam.`));
    box.append(...rows);
    document.addEventListener('fullscreenchange', () => this.sync.forEach((f) => f()));
  }
  settings() { this.sync.forEach((f) => f()); }

  // ---------- Rekordlar ----------
  records() {
    const d = this.save.data, box = $('recordsList');
    if (!d.records.length) { const c = el('div', 'card empty'), b = el('button', 'btn play', "O'YNASH"); b.addEventListener('click', () => { this.audio.unlock(); this.audio.play('click'); this.on.play(); }); c.append(el('h3', '', "Hali rekord yo'q"), el('p', '', 'Birinchi marta yuguring, natijangiz shu yerda turadi.'), b); box.replaceChildren(c); return; }
    const sum = el('div', 'sum'); for (const [a, v] of [['Jami masofa', `${fmt(d.stats.meters)} m`], ["O'yinlar", fmt(d.stats.runs)], ['Jami tanga', fmt(d.stats.coins)]]) { const c = el('div', 'card'); c.append(el('small', '', a), el('b', '', v)); sum.append(c); }
    const list = d.records.map((r, i) => { const c = el('article', 'card rec'), n = HEROES.find((h) => h.id === r.h)?.name ?? ''; const k = el('span', 'c'); k.append(icon('coin'), fmt(r.c)); c.append(el('span', 'n', String(i + 1)), el('b', '', `${fmt(r.m)} m`), k, el('small', '', [n, fmtDate(r.t)].filter(Boolean).join(', '))); return c; });
    box.replaceChildren(sum, ...list); box.scrollTop = 0;
  }

  // ---------- O'yin paneli ----------
  hudReset() { this.last = {}; $('powers').replaceChildren(); this.pw = {}; this.hint(null); $('danger').classList.remove('on'); this.count(''); }
  hud(run) {
    const L = this.last, m = run.distance;
    if (L.m !== m) { L.m = m; $('hudDist').textContent = `${fmt(m)} m`; }
    if (L.c !== run.coins) { const up = L.c !== undefined; L.c = run.coins; $('hudCoins').textContent = fmt(run.coins); if (up) { const b = $('hudCoinBox'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } }
    const dng = run.stumble > 0 && !run.over; if (L.d !== dng) { L.d = dng; $('danger').classList.toggle('on', dng); }
    for (const k in run.power) {
      const v = run.power[k]; let e = this.pw[k];
      if (v > 0 && !e) { const n = el('div', 'pw'); n.innerHTML = `<svg class="ring" viewBox="0 0 58 58"><circle cx="29" cy="29" r="25"/><circle cx="29" cy="29" r="25" pathLength="100" stroke-dasharray="100"/></svg>`; n.append(icon(k)); $('powers').append(n); e = this.pw[k] = { n, c: n.querySelectorAll('circle')[1] }; }
      if (!e) continue;
      if (v <= 0) { e.n.remove(); delete this.pw[k]; continue; }
      const p = Math.round(100 - v / run.powerMax[k] * 100); if (e.p !== p) { e.p = p; e.c.style.strokeDashoffset = p; } const end = v < 2; if (e.end !== end) { e.end = end; e.n.classList.toggle('end', end); }
    }
  }
  hint(type, touch) { const h = $('hint'); if (this.hintNow === type) return; this.hintNow = type; h.hidden = !type; if (type) { h.dataset.t = type; h.querySelector('p').textContent = HINTS[touch ? 'touch' : 'keys'][type]; } }
  fps(text) { const f = $('fps'); f.hidden = !text; if (text) f.textContent = text; }

  // ---------- Yakun ----------
  revive(n) { $('reviveText').textContent = `Sizda ${n} ta yurak bor. Bittasi bilan turgan joyingizdan davom etasiz.`; this.show('revive'); }
  reviveTime(k) { $('reviveBar').style.transform = `scaleX(${k})`; }
  over(m, c, best, isBest) {
    $('overRecord').hidden = !isBest; $('overBest').textContent = `${fmt(best)} m`; this.show('over');
    const t0 = performance.now(), D = $('overDist'), C = $('overCoins');
    const tick = (now) => { if (this.cur !== 'over') return; const k = Math.min(1, (now - t0) / 800), e = 1 - (1 - k) ** 3; D.textContent = `${fmt(m * e)} m`; C.textContent = fmt(c * e); if (k < 1) requestAnimationFrame(tick); else { D.textContent = `${fmt(m)} m`; C.textContent = fmt(c); } };
    D.textContent = '0 m'; C.textContent = '0'; requestAnimationFrame(tick);
  }
}
