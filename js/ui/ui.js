import { HEROES, ITEMS, MAX_UPGRADE, POWER_TYPES, UPGRADE_COST, powerTime, VERSION } from '../config.js';
import { logoSVG } from './logo.js';
import { powerText, itemText, hintText, regionText, QUALITY_KEYS, POWER_ICON, fmt, fmtDate } from './text.js';
import { t, LANGS, lang, heroName, heroNote, onLang } from './i18n.js';
import { STAGES } from '../logic/difficulty.js';
import { ALL_POWERS, POWER_DEFS } from '../logic/powers.js';
import { ProgressUI } from './progressUI.js';

// hodisalar rangi va belgisi
const EV_COL = { coinRush: '#ffd34d', doubleScore: '#ff7a8a', celebration: '#ff9ad5', powerParade: '#b48cff', goldenDoppi: '#ffc21f', gemHunt: '#7fe8ff', magnetStorm: '#ff8a80', trainChase: '#ff6b4a', obstacleRush: '#ff6b4a', zigzagRun: '#ffb35c', crossingRush: '#ffb35c', rooftop: '#8ff0e0', fog: '#cfd8de', rain: '#9fc7ff', night: '#9fb8ff', snow: '#e8f4ff', sandstorm: '#e8b878', storm: '#c5b8ff', highSpeed: '#ff6b4a', slowZone: '#8ff0e0', gauntletRun: '#ff6b4a', construction: '#ffb35c', mysteryDrop: '#b48cff', heartChance: '#ff7a8a', comboFever: '#ffd34d' };
const EV_ICON = { coinRush: 'coinRush', doubleScore: 'double', celebration: 'coin', powerParade: 'mystery', goldenDoppi: 'coin', gemHunt: 'star', magnetStorm: 'magnet', trainChase: 'bolt', obstacleRush: 'shield', zigzagRun: 'superJump', crossingRush: 'superJump', rooftop: 'jetpack', fog: 'ghost', rain: 'shield', night: 'star', snow: 'star', sandstorm: 'ghost', storm: 'bolt', highSpeed: 'bolt', slowZone: 'slowmo', gauntletRun: 'shield', construction: 'clearPath', mysteryDrop: 'mystery', heartChance: 'heart', comboFever: 'triple' };
const STAGE_COL = ['#8ff0a0', '#7fe8ff', '#ffe08a', '#ff9d5c', '#ff6b8a', '#d58cff'];

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ic'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${name}`); s.append(u); return s; };
const tag = (e, key) => { e.dataset.t = key; e.textContent = t(key); return e; };

/** Hamma ekranlar va tugmalar. O'yin mantig'ini bilmaydi: bosilganini `on` ga xabar qiladi. */
export class UI {
  constructor(save, audio, on) {
    this.save = save; this.audio = audio; this.on = on; this.cur = 'loading'; this.prog = new ProgressUI(this); this.pw = {}; this.hero = 0; this.last = {}; this.pend = 0; this.popT = 0;
    document.querySelectorAll('.logo-slot').forEach((s, i) => { s.innerHTML = logoSVG('l' + i); });
    const click = (id, fn, snd = 'click') => $(id).addEventListener('click', () => { audio.unlock(); if (snd) audio.play(snd); fn(); });
    click('btnPlay', () => on.play()); click('btnHeroes', () => on.open('heroes')); click('btnShop', () => on.open('shop')); click('btnSettings', () => on.open('settings')); click('btnRecords', () => on.open('records')); click('btnMissions', () => on.open('missions')); click('btnInventory', () => on.open('inventory')); click('menuLevel', () => on.open('missions'));
    click('tabMissions', () => this.prog.missions('missions')); click('tabAch', () => this.prog.missions('ach'));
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
    const fill = { menu: () => this.menu(), shop: () => this.shop(), records: () => this.records(), heroes: () => this.heroCard(), missions: () => this.prog.missions(), inventory: () => this.prog.inventory() }[this.cur];
    fill?.();
    this.last = {}; this.hintNow = undefined;
    if (this.regionKey) this.region(this.regionKey, 'chip');
  }

  // ---------- Umumiy ----------
  show(name) {
    this.cur = name;
    for (const s of document.querySelectorAll('.screen')) if (s.id !== 'confirm') s.classList.toggle('show', s.id === name || (s.id === 'hud' && ['pause', 'revive'].includes(name)));
    const fill = { menu: () => this.menu(), shop: () => this.shop(), records: () => this.records(), heroes: () => this.heroes(), settings: () => this.settings(), missions: () => this.prog.missions('missions'), inventory: () => this.prog.inventory() }[name];
    fill?.();
    const f = { menu: 'btnPlay', pause: 'btnResume', over: 'btnAgain', revive: 'btnRevive' }[name];
    if (f && matchMedia('(hover: hover)').matches) $(f).focus({ preventScroll: true }); else document.activeElement?.blur?.();
  }
  coins() { for (const e of document.querySelectorAll('[data-coins]')) e.textContent = fmt(this.save.data.coins); }
  progress(p, text) { $('loadBar').style.width = `${Math.round(4 + p * 96)}%`; $('loadText').textContent = text ?? t('loadingP', { p: Math.round(p * 100) }); }
  error(msg) { $('errorText').textContent = msg; this.show('error'); }

  confirm(title, text, yes, fn) { $('confirmTitle').textContent = title; $('confirmText').textContent = text; $('confirmYes').textContent = yes; this.confirmFn = fn; $('confirm').classList.add('show'); $('confirmNo').focus({ preventScroll: true }); }
  closeConfirm() { $('confirm').classList.remove('show'); this.confirmFn = null; }
  get confirming() { return $('confirm').classList.contains('show'); }

  /** Viloyat sarlavhasi: kind — 'welcome' (XUSH KELIBSIZ), 'next' (KEYINGI MANZIL) yoki 'chip' (faqat chapdagi nom) */
  region(key, kind, delay = 0) {
    const r = regionText(key); if (!r) return;
    const play = (e) => { e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); };
    if (kind === 'next') {
      const n = $('regionNext'); n.style.setProperty('--accent', r.color); n.querySelector('use').setAttribute('href', `#e-${key}`);
      n.querySelector('span').textContent = t('nextStop', { r: r.up }); play(n); return;
    }
    this.regionKey = key;
    const c = $('regionChip'); c.style.setProperty('--accent', r.color); c.querySelector('use').setAttribute('href', `#e-${key}`); c.querySelector('span').textContent = r.name;
    if (kind === 'chip') return;                       // mashq paytida katta yozuv mashq ko'rsatmasini to'smasin
    const e = $('region'); e.style.setProperty('--accent', r.color); e.style.setProperty('--delay', `${delay}s`);
    e.querySelector('.medal use').setAttribute('href', `#e-${key}`); e.querySelector('b').textContent = `${lang() === 'ru' ? r.acc : r.up}!`; e.querySelector('em').textContent = r.tag;
    e.setAttribute('aria-label', t('welcomeAria', { r: r.accName })); play(e); $('regionNext').classList.remove('go');
    if (!delay) { const w = $('sweep'); w.style.setProperty('--accent', r.color); play(w); }
  }

  /** Yangi qiyinlik bosqichi banneri */
  stage(i) {
    const e = $('stageBanner'); e.style.setProperty('--stg', STAGE_COL[i]);
    e.querySelector('small').textContent = t('stageN', { n: i + 1 }); e.querySelector('b').textContent = t(`st.${STAGES[i].id}`).toUpperCase(); e.querySelector('em').textContent = t('stageTip');
    e.classList.remove('go'); void e.offsetWidth; e.classList.add('go');
  }

  /** Maxsus hodisa boshlandi: katta banner va o'ng tomonda qolgan masofa */
  event(id) {
    const e = $('evBanner'), col = EV_COL[id] || '#ffd34d';
    e.style.setProperty('--ev', col); e.querySelector('b').textContent = t(`ev.${id}`).toUpperCase(); e.querySelector('em').textContent = t(`ev.${id}.tip`);
    e.classList.remove('go'); void e.offsetWidth; e.classList.add('go');
    const c = $('evChip'); c.style.setProperty('--ev', col); c.querySelector('small').textContent = t(`ev.${id}`); c.querySelector('use').setAttribute('href', `#i-${EV_ICON[id] || 'star'}`); c.hidden = false; this.last.ev = null;
  }
  /** Hodisa tugadi: toza o'tilgan bo'lsa mukofot, aks holda qisqa xabar */
  eventEnd(e) {
    $('evChip').hidden = true;
    if (e.clean) this.toast(e.ok ? t('evClean', { n: fmt(e.reward) }) : t('evOver'), e.ok);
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
    const W = innerWidth, H = innerHeight, box = (s) => document.querySelector(s).getBoundingClientRect(), wide = W > H;
    let l = 0, r = W, tp, b;
    if (name === 'heroes') { const c = box('#heroes .hero-card'); tp = box('#heroes .top').bottom; b = wide ? H * 0.98 : c.top; if (wide) r = c.left; }
    else { const n = box('#menu .menu-nav'), g = box('#menu .logo'); tp = g.bottom + 8; b = wide ? H * 0.98 : n.top; if (wide) { r = n.left; if (H - tp < H * 0.42) { tp = box('#menu .top').bottom; l = g.right; } } }
    return { cx: (l + r) / W - 1, cy: 1 - (tp + b) / H, h: Math.max(0.2, (b - tp) / H * 0.97) };
  }

  // ---------- Menyu ----------
  menu() { this.coins(); $('menuBest').querySelector('b').textContent = t('meters', { n: fmt(this.save.data.best) }); this.prog.menu(); }

  // ---------- Qahramonlar ----------
  /** Bola modeli yuklanmasa, u ro'yxatda ko'rinmaydi */
  get list() { return HEROES.filter((h) => !h.model || this.hasBola !== false); }
  heroes() { this.coins(); const L = this.list; this.hero = Math.max(0, L.findIndex((h) => h.id === this.save.data.hero)); $('heroDots').replaceChildren(...L.map(() => el('i'))); this.heroCard(); }
  heroMove(d) { const L = this.list; this.hero = (this.hero + d + L.length) % L.length; this.heroCard(); this.on.preview(L[this.hero].id); }
  heroCard() {
    const L = this.list, h = L[this.hero], d = this.save.data, own = d.heroes.includes(h.id), cur = d.hero === h.id, b = $('heroAct');
    if (!h) return;
    $('heroName').textContent = heroName(h); $('heroNote').textContent = heroNote(h);
    [...$('heroDots').children].forEach((e, i) => { e.className = `${d.heroes.includes(L[i].id) ? 'own ' : ''}${i === this.hero ? 'cur' : ''}`; });
    b.className = `btn wide ${cur ? 'on' : own ? '' : 'buy'}`; b.disabled = cur;
    if (cur) b.replaceChildren(t('selected')); else if (own) b.replaceChildren(t('select')); else b.replaceChildren(t('buy'), icon('coin'), fmt(h.cost));
  }
  heroAct() {
    const h = this.list[this.hero], d = this.save.data;
    if (d.heroes.includes(h.id)) { this.save.selectHero(h.id); this.audio.play('click'); this.on.heroPicked(h.id); }
    else if (this.save.buyHero(h.id)) { this.audio.play('buy'); this.on.heroPicked(h.id, true); }
    else { this.audio.play('deny'); this.toast(t('needCoins', { n: fmt(h.cost - d.coins) })); }
    this.coins(); this.heroCard();
  }

  // ---------- Do'kon ----------
  shop() {
    this.coins(); const d = this.save.data, list = $('shopList'), top = list.scrollTop;
    const buy = (cost, label, fn) => {
      const b = el('button', 'btn buy');
      if (cost === null) { b.textContent = t('full'); b.disabled = true; b.className = 'btn on'; return b; }
      b.append(icon('coin'), fmt(cost)); b.setAttribute('aria-label', t('price', { label, n: fmt(cost) }));
      b.addEventListener('click', () => { this.audio.unlock(); if (fn()) { this.audio.play('buy'); this.shop(); } else { this.audio.play('deny'); this.toast(t('needCoins', { n: fmt(cost - d.coins) })); } });
      return b;
    };
    const card = (ic, name, note, btn, extra) => { const c = el('div', 'card item'), m = el('div'); m.append(el('h3', '', name), el('p', '', note)); if (extra) m.append(extra); c.append(icon(ic), m); if (btn) c.append(btn); return c; };
    const sec = (v) => t('sec', { v: String(v).replace('.', lang() === 'en' ? '.' : ',') });
    const nodes = [el('p', 'sub', t('powersSub'))];
    for (const k of POWER_TYPES) {
      const l = d.upgrades[k], p = powerText(k), pips = el('div', 'pips'); for (let i = 0; i < MAX_UPGRADE; i++) pips.append(el('i', i < l ? 'f' : ''));
      const note = l < MAX_UPGRADE ? `${p.note}. ${sec(powerTime(k, l))} → ${sec(powerTime(k, l + 1))}` : `${p.note}. ${sec(powerTime(k, l))}`;
      nodes.push(card(POWER_ICON[k], p.name, note, l < MAX_UPGRADE ? buy(UPGRADE_COST[l], t('upgrade', { name: p.name }), () => this.save.buyUpgrade(k)) : buy(null), pips));
    }
    nodes.push(el('p', 'sub', t('onTrack')));
    const bolt = powerText('lightning'); nodes.push(card('bolt', bolt.name, `${bolt.note}. ${t('shopBolt')}.`, null));
    for (const k of ALL_POWERS) {
      if (POWER_TYPES.includes(k) || k === 'lightning') continue;
      const p = powerText(k), D = POWER_DEFS[k];
      nodes.push(card(POWER_ICON[k], p.name, D.dur ? `${p.note}. ${sec(D.dur)}` : `${p.note}.`, null));
    }
    nodes.push(el('p', 'sub', t('itemsSub')));
    for (const k in ITEMS) { const it = itemText(k), n = d.items[k]; nodes.push(card(it.icon, t('itemCount', { name: it.name, n }), `${it.note}.`, n < ITEMS[k].max ? buy(ITEMS[k].cost, t('buyThing', { name: it.name }), () => this.save.buyItem(k)) : buy(null))); }
    list.replaceChildren(...nodes); list.scrollTop = top;
  }

  // ---------- Sozlamalar ----------
  settingsRows() {
    const box = $('settingsList'), s = () => this.save.data.settings; this.sync = [];
    const changed = (k) => { this.save.write(); this.on.setting(k); };
    const range = (key, label, lo, hi, step, show, dim) => {
      const r = el('div', 'card row'), i = el('input'), id = `set-${key}`, l = tag(el('label'), label); l.htmlFor = id;
      Object.assign(i, { type: 'range', id, min: lo, max: hi, step });
      const paint = () => { i.style.setProperty('--v', `${(i.value - lo) / (hi - lo) * 100}%`); if (dim) r.classList.toggle('dim', !dim()); };
      i.addEventListener('input', () => { s()[key] = +i.value; paint(); changed(key); }); i.addEventListener('change', () => { this.audio.unlock(); show?.(); });
      this.sync.push(() => { i.value = s()[key]; paint(); }); r.append(l, i); return r;
    };
    const toggle = (key, label, get, set) => {
      const r = el('div', 'card row'), b = el('button', 'switch'), l = tag(el('span', 'lab'), label); l.id = `lab-${key}`; b.id = `set-${key}`;
      b.setAttribute('role', 'switch'); b.setAttribute('aria-labelledby', l.id); const g = get || (() => s()[key]);
      const paint = () => b.setAttribute('aria-checked', String(!!g()));
      b.addEventListener('click', async () => { this.audio.unlock(); if (set) await set(!g()); else { s()[key] = !s()[key]; changed(key); } this.audio.play('click'); this.sync.forEach((f) => f()); });
      this.sync.push(paint); r.append(l, b); return r;
    };
    const segment = (label, opts, get, setv, cls = '') => {
      const q = el('div', `card row col ${cls}`), seg = el('div', 'seg'); q.append(tag(el('span', 'lab'), label), seg);
      for (const [k, text, keyed] of opts) {
        const b = el('button'); if (keyed) tag(b, text); else b.textContent = text; b.dataset.v = k;
        if (!keyed) b.lang = k;
        b.addEventListener('click', () => { this.audio.unlock(); setv(k); this.audio.play('click'); paint(); }); seg.append(b);
      }
      const paint = () => { for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.v === get())); }; this.sync.push(paint);
      return q;
    };
    const langRow = segment('lang', Object.entries(LANGS).map(([k, n]) => [k, n, false]), () => s().lang, (k) => { s().lang = k; changed('lang'); }, 'lang');
    const quality = segment('quality', Object.entries(QUALITY_KEYS).map(([k, key]) => [k, key, true]), () => s().quality, (k) => { s().quality = k; changed('quality'); });
    const wipe = tag(el('button', 'btn wide danger-btn'), 'wipe'); wipe.id = 'btnWipe';
    wipe.addEventListener('click', () => { this.audio.play('click'); this.confirm(t('wipeTitle'), t('wipeText'), t('wipeYes'), () => { this.save.reset(); this.on.wiped(); this.toast(t('wiped')); }); });
    const about = el('p', 'fine'); this.sync.push(() => { about.textContent = t('about', { v: VERSION }); });
    const rows = [
      langRow,
      toggle('soundOn', 'sound'), range('sound', 'soundVol', 0, 1, 0.05, () => this.audio.play('mile'), () => s().soundOn),
      toggle('musicOn', 'music'), range('music', 'musicVol', 0, 1, 0.05, null, () => s().musicOn),
    ];
    if (navigator.vibrate) rows.push(toggle('vibrate', 'vibrate'));
    rows.push(quality, toggle('weather', 'weather'), range('swipe', 'swipe', 0.6, 1.8, 0.1));
    if (document.fullscreenEnabled) rows.push(toggle('full', 'fullscreen', () => !!document.fullscreenElement, (v) => this.on.fullscreen(v)));
    rows.push(toggle('fps', 'fps'), wipe, about);
    box.append(...rows);
    document.addEventListener('fullscreenchange', () => this.sync.forEach((f) => f()));
    this.sync.forEach((f) => f());
  }
  settings() { this.sync.forEach((f) => f()); }

  // ---------- Rekordlar ----------
  records() {
    const d = this.save.data, box = $('recordsList');
    if (!d.records.length) {
      const c = el('div', 'card empty'), b = el('button', 'btn play', t('play'));
      b.addEventListener('click', () => { this.audio.unlock(); this.audio.play('click'); this.on.play(); });
      c.append(el('h3', '', t('noRecords')), el('p', '', t('noRecordsText')), b); box.replaceChildren(c); return;
    }
    const sum = el('div', 'sum');
    for (const [a, v] of [[t('bestScore'), fmt(d.bestScore)], [t('totalDist'), t('meters', { n: fmt(d.stats.meters) })], [t('runs'), fmt(d.stats.runs)], [t('totalCoins'), fmt(d.stats.coins)]]) { const c = el('div', 'card'); c.append(el('small', '', a), el('b', '', v)); sum.append(c); }
    const list = d.records.map((r, i) => {
      const c = el('article', 'card rec'), h = HEROES.find((x) => x.id === r.h), n = h ? heroName(h) : '';
      const k = el('span', 'c'); k.append(icon('coin'), fmt(r.c));
      c.append(el('span', 'n', String(i + 1)), el('b', '', t('meters', { n: fmt(r.m) })), k, el('small', '', [r.p ? t('pts', { n: fmt(r.p) }) : '', n, fmtDate(r.t)].filter(Boolean).join(', ')));
      return c;
    });
    box.replaceChildren(sum, ...this.prog.stats(), ...list); box.scrollTop = 0;
  }

  // ---------- O'yin paneli ----------
  hudReset() { this.last = {}; $('powers').replaceChildren(); this.pw = {}; this.pend = 0; this.hint(null); $('danger').classList.remove('on'); $('boltMeter').hidden = true; $('stageBanner').classList.remove('go'); $('evBanner').classList.remove('go'); $('evChip').hidden = true; $('combo').hidden = true; this.count(''); }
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
        const lab = el('em'); n.append(icon(POWER_ICON[k]), lab); $('powers').append(n); e = this.pw[k] = { n, c: n.querySelectorAll('circle')[1], lab };
      }
      if (!e) continue;
      if (v <= 0) { e.n.remove(); delete this.pw[k]; continue; }
      const p = Math.round(100 - v / run.powerMax[k] * 100); if (e.p !== p) { e.p = p; e.c.style.strokeDashoffset = p; }
      const sLeft = Math.ceil(v); if (e.s !== sLeft) { e.s = sLeft; e.lab.textContent = sLeft; }
      const end = v < 2; if (e.end !== end) { e.end = end; e.n.classList.toggle('end', end); }
    }
  }
  hint(type, touch) { const h = $('hint'); if (this.hintNow === type) return; this.hintNow = type; h.hidden = !type; if (type) { h.dataset.kind = type; h.querySelector('p').textContent = hintText(type, touch); } }
  fps(text) { const f = $('fps'); f.hidden = !text; if (text) f.textContent = text; }

  // ---------- Yakun ----------
  revive(n) { $('reviveText').textContent = t('reviveText', { n }); this.show('revive'); }
  reviveTime(k) { $('reviveBar').style.transform = `scaleX(${k})`; }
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

