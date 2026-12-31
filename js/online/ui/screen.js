// ONLINE ekrani: kirish (mehmon avtomatik yoki Google), profilni sozlash, blok holati va asosiy bo'lim
// (Chatlar va do'stlar / Bildirishnomalar / Profil / MINFIK ega paneli). Ovozli qo'ng'iroqlar CallManager'da.
// Ekran ichida o'z "orqaga" navbati bor: suhbat → guruh ma'lumoti → ...; telefonning "orqaga" tugmasi avval shuni yopadi.
import { h, ic, btn, closeTop, toast, spinner, avatar, confirmBox } from './dom.js';
import { tt, errText } from '../i18n.js';
import { onLang } from '../../ui/i18n.js';
import { inApp } from '../config.js';
import { Signer } from '../media.js';
import { chatsView } from './chats.js';
import { convView } from './conv.js';
import { profileView, notifsView } from './profile.js';
import { adminView } from './admin.js';
import { CallManager } from './call.js';

const $ = (id) => document.getElementById(id);

export class OnlineUI {
  /** hooks: { close(), badges(counts), audio, playing(), localStats() } */
  constructor(online, hooks) {
    this.o = online; this.hooks = hooks; this.visible = false; this.stack = []; this.tab = 'chats'; this.tabs = {};
    this.signer = new Signer(online);
    this.calls = new CallManager(this);
    this.body = $('onBody'); this.titleEl = $('onTitle'); this.actEl = $('onAct');
    $('onBack').addEventListener('click', () => { hooks.audio?.play('back'); if (!this.back()) hooks.close(); });
    online.on('state', () => this.render());
    online.on('me', () => { if (this.o.state === 'ready' && this.baseKey === 'home') this.home?.refreshTabs(); });
    online.on('counts', (c) => { hooks.badges(c); this.home?.badges(c); });
    online.on('msg', (m) => this.incoming(m));
    online.on('notif', (n) => this.notified(n));
    online.on('oauthWait', () => this.loginStatus(tt('lgWait'), true));
    online.on('oauthError', (e) => { this.loginStatus(tt('lgFail', { e }), false); if (this.o.state === 'ready') toast(tt('lgFail', { e }), { bad: true }); });
    online.on('linked', (ok) => { if (ok) toast(tt('lnkDone')); });
    online.on('linkConflict', async () => {
      // bu Google akkaunt boshqa profilga bog'langan: o'sha profilga kirish (mehmon profili shu qurilmadan chiqadi)
      if (await confirmBox(tt('lnkConflictQ'), tt('lnkConflictText'), tt('lgGoogle'), false)) { await this.o.signOut(); this.o.signIn().catch((e) => toast(errText(e), { bad: true })); }
    });
    onLang(() => this.relabel());
    addEventListener('online', () => { if (['offline', 'error'].includes(this.o.state) && this.o.session) this.o.loadMe(); });
  }

  // ---------- ochish, yopish, orqaga ----------
  open(tab, target) {
    this.visible = true; if (tab) this.tab = tab;
    try { window.AndroidApp?.setChatMode?.(true); } catch { /* eski ilova */ }
    if (this.o.state === 'signedout' || this.o.state === 'idle') this.o.ensure().then(() => this.autoGuest()).catch(() => {});
    const before = this.top();
    this.render();
    if (before && this.top() === before) before.show?.();       // yangi ko'rinish qurilmagan bo'lsa — ko'rsatilgan holatga qaytadi
    if (target) this.openTarget(target);
  }
  /** Google akkauntsiz ham kirish: bo'lim birinchi ochilganda mehmon akkaunt avtomatik yaratiladi (o'zi chiqqan bo'lsa — yo'q) */
  async autoGuest() {
    if (!this.visible || this.o.state !== 'signedout' || this.o.session || !this.o.autoGuestAllowed() || !navigator.onLine || this.guesting) return;
    this.guesting = true;
    try { await this.o.signInGuest(); }
    catch (e) { this.guestErr = e.message; this.render(); this.loginStatus(e.message === 'anonymous_disabled' ? tt('gstOff') : errText(e), false); }
    finally { this.guesting = false; }
  }
  hide() {
    this.visible = false;
    try { window.AndroidApp?.setChatMode?.(false); } catch { /* eski ilova */ }
    for (const v of this.stack) v.hide?.();
  }
  /** true — ekran ichida orqaga qaytildi; false — ekrandan chiqish kerak */
  back() {
    if (closeTop()) return true;
    const t = this.top(); if (t?.back?.()) return true;
    if (this.stack.length > 1) { this.pop(); return true; }
    return false;
  }
  top() { return this.stack.at(-1); }
  push(v) { this.top()?.hide?.(); this.stack.push(v); this.mount(); v.show?.(); }
  pop() { const v = this.stack.pop(); v?.hide?.(); v?.destroy?.(); this.mount(); this.top()?.show?.(); }
  /** Asosiy ko'rinishni almashtirish (holat o'zgarganda) */
  setBase(key, v) {
    if (this.baseKey === key && this.stack[0]) { this.mount(); return; }
    for (const x of this.stack) { x.hide?.(); x.destroy?.(); }
    this.baseKey = key; this.stack = [v]; this.home = key === 'home' ? v : null; this.mount(); v.show?.();
  }
  mount() {
    const v = this.top(); if (!v) return;
    if (this.body.childNodes.length !== 1 || this.body.firstChild !== v.el) this.body.replaceChildren(v.el);   // bir xil element qayta qo'yilmaydi (aylantirish joyi saqlanadi)
    this.retitle();
    $('online').dataset.view = v.key || '';
  }
  /** Faqat sarlavha va o'ngdagi tugmalar (masalan, "yozmoqda…" o'zgarganda) */
  retitle() {
    const v = this.top(); if (!v) return;
    this.titleEl.replaceChildren(typeof v.title === 'function' ? v.title() : v.title || tt('title'));
    this.titleEl.className = v.head ? 'on-head' : '';
    this.actEl.replaceChildren(...(v.act ? v.act() : []));
    this.actEl.className = v.act ? 'on-acts' : 'gap';
  }

  // ---------- holatga qarab ----------
  render() {
    if (!this.visible) return;                      // yopiq ekran keyingi ochilishda chiziladi
    const s = this.o.state;
    if (s === 'framed') return this.setBase('framed', this.msgView(tt('framed'), 'o-lock'));
    if (s === 'libfail') return this.setBase('libfail', this.msgView(tt('libFail'), 'o-warn', () => this.o.ensure().catch(() => {})));
    if (s === 'idle' || s === 'loading') return this.setBase('loading', { key: 'loading', el: h('div.on-pad', null, spinner(tt('loading'))) });
    if (s === 'signedout') return this.setBase('login', this.loginView());
    if (s === 'offline' || s === 'error') return this.setBase(`err-${s}`, this.msgView(s === 'offline' ? tt('offline') : errText(this.o.lastErr), 'o-warn', () => this.o.loadMe()));
    if (s === 'setup') return this.setBase('setup', this.setupView());
    if (s === 'banned') return this.setBase('banned', this.bannedView());
    if (s === 'ready') return this.setBase('home', this.homeView());
  }

  msgView(text, icon, retry) {
    const el = h('div.on-pad.on-center', null, h('div.card.on-msg', null, ic(icon || 'o-warn', 'ic big'), h('p', null, text), retry ? btn('btn.gold', 'i-again', tt('retry'), retry) : null));
    return { key: 'msg', el };
  }

  loginView() {
    this.statusEl = h('p.lg-status', { role: 'status', 'aria-live': 'polite' });
    const go = btn('btn.play.lg-google', 'o-key', tt('lgGoogle'), async () => {
      this.hooks.audio?.play('click');
      if (!navigator.onLine) { this.loginStatus(tt('offline'), false); return; }
      go.disabled = true; this.loginStatus(tt('loading'), true);
      try { await this.o.signIn(); if (!inApp()) this.loginStatus(tt('loading'), true); }
      catch (e) { this.loginStatus(e.message === 'google_disabled' ? tt('lgNotReady') : e.message === 'network' ? tt('offline') : tt('lgFail', { e: errText(e) }), false); }
      finally { setTimeout(() => { go.disabled = false; }, 1500); }
    });
    const guest = btn('btn.ghost.lg-guest', 'o-user', tt('lgGuest'), async () => {
      this.hooks.audio?.play('click');
      if (!navigator.onLine) { this.loginStatus(tt('offline'), false); return; }
      guest.disabled = true; this.loginStatus(tt('loading'), true);
      try { await this.o.signInGuest(); } catch (e) { this.loginStatus(e.message === 'anonymous_disabled' ? tt('gstOff') : errText(e), false); }
      finally { setTimeout(() => { guest.disabled = false; }, 1500); }
    });
    const li = (icon, text) => h('li', null, ic(icon), h('span', null, text));
    const el = h('div.on-pad.on-scroll', null,
      h('div.card.lg-card', null,
        h('div.lg-badge', null, ic('o-chat', 'ic')),
        h('h3', null, tt('lgTitle')), h('p', null, tt('lgText')), go, guest, this.statusEl,
        h('ul.lg-list', null, li('o-lock', tt('lgP1')), li('o-shield', tt('lgP2')), li('o-flag', tt('lgP3')))),
      h('details.card.rules', null, h('summary', null, tt('pfRules')), h('p', null, tt('rules'))));
    return { key: 'login', el, title: tt('title') };
  }
  loginStatus(text, busy) { if (!this.statusEl) return; this.statusEl.replaceChildren(busy ? h('i.spin') : '', text || ''); this.statusEl.classList.toggle('bad', !busy && !!text); }

  setupView() {
    const p = this.o.me?.profile || {}; let age = p.age_group || null;
    const nick = h('input.on-input', { value: p.nickname || '', maxLength: 20, autocomplete: 'off', autocapitalize: 'words', spellcheck: false, enterkeyhint: 'done', 'aria-label': tt('stNick') });
    const note = h('p.on-note'), err = h('p.on-err', { role: 'alert' });
    const opts = [['u13', tt('stU13')], ['13_17', tt('st1317')], ['18p', tt('st18')]].map(([k, text]) => {
      const b = btn('opt', null, text, () => { age = k; paint(); }); b.dataset.k = k; return b;
    });
    const paint = () => { for (const b of opts) b.setAttribute('aria-pressed', String(b.dataset.k === age)); note.textContent = age === 'u13' ? tt('stU13Note') : age === '13_17' ? tt('stMinor') : ''; };
    const go = btn('btn.play', 'i-play', tt('stGo'), async () => {
      err.textContent = '';
      if (!age) { err.textContent = tt('stPick'); return; }
      go.disabled = true;
      try {
        const me = await this.o.api.profileSetup(nick.value, age);
        this.o.applyMe(me); this.o.startLive();
        this.importLocal();
      } catch (e) { err.textContent = errText(e); } finally { go.disabled = false; }
    });
    paint();
    const el = h('div.on-pad.on-scroll', null, h('div.card.on-form', null,
      h('h3', null, tt('stTitle')),
      h('label.fl', null, h('span', null, tt('stNick')), nick, h('small', null, tt('stNickHint'))),
      h('div.fl', null, h('span', null, tt('stAge')), h('div.opts', null, opts), note),
      err, go));
    return { key: 'setup', el, title: tt('profile') };
  }
  /** Ro'yxatdan o'tgunga qadar shu qurilmada o'ynalgan natijalar bir marta profilga qo'shiladi */
  importLocal() {
    const s = this.hooks.localStats?.(); if (!s || !s.runs) return;
    this.o.api.importLocal(s).then(() => this.o.refreshMe().catch(() => {})).catch(() => {});
  }

  bannedView() {
    const b = this.o.me?.ban || {}, until = b.until ? new Date(b.until) : null;
    const list = notifsView(this);
    const el = h('div.on-col', null,
      h('div.card.on-ban', null, ic('o-block', 'ic big'), h('h3', null, tt('bnTitle')), h('p', null, tt('bnReason', { r: b.reason || '—' })),
        h('p', null, until ? tt('bnUntil', { t: until.toLocaleString() }) : tt('bnForever')), h('p.on-note', null, tt('bnNote')),
        btn('btn.ghost', 'o-logout', tt('pfLogout'), () => this.o.signOut())),
      list.el);
    return { key: 'banned', el, title: tt('profile'), show: () => list.show?.(), hide: () => list.hide?.() };
  }

  // ---------- asosiy bo'lim (yorliqlar) ----------
  homeView() {
    const ui = this, box = h('div.on-tabbody'), bar = h('div.tabs.col.on-tabs', { role: 'tablist' });
    const defs = () => [['chats', 'o-chat', tt('chats')], ['notifs', 'o-bell', tt('notifs')], ['profile', 'o-user', tt('profile')]];
    let cur = null;
    const make = (k) => (ui.tabs[k] ||= k === 'chats' ? chatsView(ui) : k === 'notifs' ? notifsView(ui) : profileView(ui));
    const select = (k) => {
      if (k === 'admin') { ui.openAdmin(); k = cur || 'chats'; if (cur) return; }
      if (cur) ui.tabs[cur]?.hide?.();
      cur = k; ui.tab = k;
      for (const b of bar.children) b.setAttribute('aria-selected', String(b.dataset.tab === k));
      const v = make(k); box.replaceChildren(v.el); v.show?.(); ui.mount();
    };
    const view = {
      key: 'home', el: h('div.on-col', null, bar, box),
      title: () => tt('title'),
      act: () => [...(cur && ui.tabs[cur]?.act ? ui.tabs[cur].act() : []),
        ...(ui.o.me?.is_admin ? [btn('btn.round.sm.gold', 'o-crown', null, () => { ui.hooks.audio?.play('click'); ui.openAdmin(); }, tt('admin'))] : [])],
      show: () => { if (!cur || cur !== ui.tab) select(ui.tab); else ui.tabs[cur]?.show?.(); },
      hide: () => { if (cur) ui.tabs[cur]?.hide?.(); },
      back: () => (cur && ui.tabs[cur]?.back?.()) || false,
      select,
      refreshTabs: () => {
        bar.replaceChildren(...defs().map(([k, icon, text]) => { const b = btn('tab', icon, text, () => { ui.hooks.audio?.play('click'); select(k); }); b.dataset.tab = k; b.setAttribute('role', 'tab'); b.append(h('i.cnt', { hidden: true })); return b; }));
        if (!defs().some(([k]) => k === ui.tab)) ui.tab = 'chats';
        for (const b of bar.children) b.setAttribute('aria-selected', String(b.dataset.tab === cur));
        view.badges(ui.o.counts);
      },
      badges: (c) => {
        for (const b of bar.children) {
          const n = b.dataset.tab === 'chats' ? c.chats + c.requests : b.dataset.tab === 'notifs' ? c.notifs : 0, i = b.querySelector('.cnt');
          if (i) { i.hidden = !n; i.textContent = n > 99 ? '99+' : String(n); }
        }
      },
      destroy: () => { for (const k in ui.tabs) ui.tabs[k]?.destroy?.(); ui.tabs = {}; },
    };
    view.refreshTabs();
    return view;
  }

  /** Ega paneli: faqat server ega deb tasdiqlagan akkauntda (har bir amal serverda yana tekshiriladi) */
  openAdmin() {
    if (!this.o.me?.is_admin || this.o.state !== 'ready') return;
    while (this.stack.length > 1) this.pop();
    this.adminV = adminView(this); this.push(this.adminV);
  }

  /** Suhbatni ochish (ro'yxatdan, bildirishnomadan, profil kartasidan) */
  openConv(id, preset) {
    if (this.o.state !== 'ready') return;
    const t = this.top(); if (t?.key === 'conv' && t.id === id) return;
    while (this.stack.length > 1) this.pop();
    this.push(convView(this, id, preset));
  }
  openTarget(target) {
    if (!target) return;
    if (target.startsWith('chat:')) { const id = target.slice(5); if (this.o.state === 'ready') this.openConv(id); else this.pending = target; }
    else if (target === 'notifs') { this.tab = 'notifs'; this.home?.select('notifs'); }
  }

  // ---------- kelgan xabarlar ----------
  incoming(m) {
    if (m.sender_id === this.o.uid || m.kind === 'system' || this.hooks.playing()) return;
    const t = this.top(); if (this.visible && t?.key === 'conv' && t.id === m.conversation_id) return;
    const c = this.o.chats?.items?.find((x) => x.id === m.conversation_id);
    if (c?.muted || (this.o.me?.blocked || []).includes(m.sender_id)) return;
    const text = m.kind === 'text' ? m.body : m.kind === 'sticker' ? tt('sticker') : tt({ image: 'photo', video: 'video', voice: 'voice' }[m.kind] || 'system');
    setTimeout(() => {
      const c2 = this.o.chats?.items?.find((x) => x.id === m.conversation_id);
      toast(String(text || '').slice(0, 90), { title: c2?.title || 'Toshkent Runner', avatar: avatar(c2?.title || '?', c2?.avatar_url, 34), tap: () => { this.hooks.openOnline?.(); this.openConv(m.conversation_id); } });
      this.hooks.audio?.play('mile');
    }, 500);
  }
  notified(n) {
    if (this.hooks.playing()) return;
    toast(n.body.slice(0, 100), { title: n.title, tap: () => { this.hooks.openOnline?.('notifs'); this.home?.select('notifs'); } });
    this.hooks.audio?.play('mile');
  }
  /** Til almashdi: hamma ko'rinish yangi tilda qayta quriladi */
  relabel() {
    for (const v of this.stack) { v.hide?.(); v.destroy?.(); }
    this.stack = []; this.baseKey = null; this.home = null; this.tabs = {};
    if (this.visible) this.render();
  }
}
