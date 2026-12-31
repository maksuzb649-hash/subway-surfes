// Online yadro: Supabase kutubxonasini kechiktirib yuklaydi, sessiya, Google orqali kirish (brauzer va Android ilova),
// "online" belgisi (har daqiqada), realtime obunalar va nishonlar soni. Interfeys bu yerdagi hodisalarni tinglaydi.
import { SUPABASE_URL, SUPABASE_KEY, AUTH_KEY, APP_REDIRECT, LIB, inApp, framed, platform } from './config.js';
import { makeApi } from './api.js';
import { VERSION } from '../config.js';

const KNOWN = /^[a-z][a-z0-9_]{2,40}$/;
const PUSH_KEY = 'tr-push';

/** Server xatosidan qisqa kod: 'rate_limit', 'network', ... */
export function errCode(e) {
  if (!e) return 'unknown';
  const m = String(e.message || e.msg || e.error_description || e || '');
  if (KNOWN.test(m)) return m;
  if (/Failed to fetch|NetworkError|Load failed|network|fetch/i.test(m) || e.name === 'TypeError') return 'network';
  if (/JWT|token|session|auth/i.test(m) && /expired|invalid|missing/i.test(m)) return 'not_authenticated';
  return m.slice(0, 160) || 'unknown';
}

function randHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join(''); }
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const h = randHex(16); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${'89ab'[parseInt(h[16], 16) & 3]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

let errSent = 0; const errSeen = new Set();
/** Xatoni serverga yozish (kutubxonasiz, oddiy so'rov): sessiyada ko'pi bilan 8 ta, bir xili bir marta */
export function logError(message, stack, token) {
  const msg = String(message || '').slice(0, 500);
  if (!msg || errSeen.has(msg) || errSent >= 8 || framed()) return;
  errSeen.add(msg); errSent++;
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  fetch(`${SUPABASE_URL}/rest/v1/rpc/log_error`, { method: 'POST', headers, keepalive: true,
    body: JSON.stringify({ p_message: msg, p_stack: String(stack || '').slice(0, 4000), p_version: VERSION, p_platform: platform() }) }).catch(() => {});
}

export class Online {
  constructor() {
    this.sb = null; this.api = null; this.session = null; this.me = null; this.state = 'idle'; this.rt = 'off';
    this.subs = new Map(); this.counts = { chats: 0, requests: 0, notifs: 0 }; this.chats = null; this.markT = new Map();
  }

  // ---------- hodisalar ----------
  on(ev, fn) { if (!this.subs.has(ev)) this.subs.set(ev, new Set()); this.subs.get(ev).add(fn); return () => this.subs.get(ev)?.delete(fn); }
  emit(ev, d) { for (const f of this.subs.get(ev) || []) { try { f(d); } catch (e) { console.error(e); } } }
  setState(s) { if (this.state !== s) { this.state = s; this.emit('state', s); } }
  get uid() { return this.session?.user?.id || null; }
  get email() { return this.session?.user?.email || ''; }
  get signedIn() { return !!this.session; }

  /** O'yin yuklangach: saqlangan sessiya yoki kirishdan qaytish bo'lsa, kutubxona darhol yuklanadi; aks holda bo'lim ochilganda */
  async boot() {
    if (framed()) { this.setState('framed'); return; }
    let stored = false; try { stored = !!localStorage.getItem(AUTH_KEY); } catch { /* xotira yopiq */ }
    const back = /[?&](code|error)=/.test(location.search) || (inApp() && !!window.AndroidApp.peekAuth?.());
    if (stored || back) await this.ensure().catch(() => {});
    else this.setState('signedout');
  }

  /** Kutubxonani yuklab, mijozni bir marta yaratadi */
  ensure() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      if (framed()) { this.setState('framed'); throw new Error('framed'); }
      this.setState('loading');
      let mod;
      try { mod = await import(LIB); } catch (e) { this.ready = null; this.setState('libfail'); throw e; }
      this.sb = mod.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { flowType: 'pkce', storageKey: AUTH_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: !inApp() },
        realtime: { params: { eventsPerSecond: 10 } },
        global: { headers: { 'x-client-info': `toshkent-runner/${VERSION}` } },
      });
      this.api = makeApi((name, args) => this.rpc(name, args));
      // auth hodisasi ichida boshqa Supabase chaqiruvi qilinmaydi (qulf): keyingi navbatga qoldiriladi
      this.sb.auth.onAuthStateChange((ev, session) => setTimeout(() => this.authChanged(ev, session), 0));
      if (inApp()) {
        window.__oauthReturn = (url) => this.finishOAuth(url);
        const p = window.AndroidApp.takePendingAuth?.();
        if (p) await this.finishOAuth(p);
      }
      const { data } = await this.sb.auth.getSession();
      this.cleanUrl();
      await this.authChanged('INIT', data.session);
    })();
    return this.ready;
  }

  cleanUrl() {
    if (!/[?&](code|error|error_description)=/.test(location.search)) return;
    const q = new URLSearchParams(location.search); const err = q.get('error_description');
    for (const k of ['code', 'error', 'error_code', 'error_description', 'state']) q.delete(k);
    try { history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash); } catch { /* muhim emas */ }
    if (err) this.emit('oauthError', err);
  }

  async rpc(name, args) {
    if (!this.sb) await this.ensure();
    let res;
    try { res = await this.sb.rpc(name, args || {}); } catch (e) { const x = new Error(errCode(e)); x.raw = e; throw x; }
    if (res.error) { const x = new Error(errCode(res.error)); x.raw = res.error; if (x.message === 'not_authenticated') this.expired(); throw x; }
    return res.data;
  }

  // ---------- kirish va chiqish ----------
  /** Supabase'da Google yoqilganmi (sozlanmagan bo'lsa foydalanuvchiga xato sahifasi o'rniga tushunarli xabar) */
  async googleEnabled() {
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
      if (!r.ok) return true;
      const j = await r.json(); return j?.external?.google !== false;
    } catch { throw new Error('network'); }
  }

  async signIn() {
    await this.ensure();
    if (!(await this.googleEnabled())) throw new Error('google_disabled');
    const opts = { queryParams: { prompt: 'select_account' } };
    if (inApp()) {
      const { data, error } = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { ...opts, redirectTo: APP_REDIRECT, skipBrowserRedirect: true } });
      if (error) throw new Error(errCode(error));
      window.AndroidApp.openExternal(data.url);
      this.emit('oauthWait');
      return;
    }
    const { error } = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { ...opts, redirectTo: location.origin + location.pathname } });
    if (error) throw new Error(errCode(error));
  }

  /** Android: tashqi brauzerdan uz.toshkentrunner.game://auth?code=... bilan qaytildi */
  async finishOAuth(url) {
    try {
      const q = new URL(url.replace(/^uz\.toshkentrunner\.game:\/\/auth\/?/, 'https://x/')).searchParams;
      const code = q.get('code'), err = q.get('error_description') || q.get('error');
      if (err) { this.emit('oauthError', err); return; }
      if (!code || (this.codes ||= new Set()).has(code)) return;      // bir xil havola ikki marta kelsa (ilova + sahifa) qayta ishlanmaydi
      this.codes.add(code);
      const { error } = await this.sb.auth.exchangeCodeForSession(code);
      if (error) this.emit('oauthError', errCode(error));
    } catch (e) { this.emit('oauthError', errCode(e)); }
  }

  async signOut() {
    const dev = this.pushDevice();
    if (dev) { try { await this.api.pushUnregister(dev.id); } catch { /* tarmoq bo'lmasa ham chiqamiz */ } }
    try { window.AndroidApp?.clearPushDevice?.(); } catch { /* yo'q */ }
    try { await this.sb.auth.signOut({ scope: 'local' }); } catch { /* sessiya baribir o'chadi */ }
    await this.authChanged('SIGNED_OUT', null);
  }

  expired() { if (this.session && !this.expiring) { this.expiring = true; this.sb.auth.refreshSession().catch(() => {}).finally(() => { this.expiring = false; }); } }

  async authChanged(ev, session) {
    if (ev === 'INITIAL_SESSION') return;                 // ensure() o'zi getSession() bilan tekshiradi
    const was = this.uid; this.session = session || null;
    if (!session) {
      if (was || this.state !== 'signedout') this.teardown();
      this.setState('signedout'); return;
    }
    if (was === session.user.id && this.me && ev !== 'INIT') return;     // token yangilandi — boshqa ish yo'q
    if (was && was !== session.user.id) this.teardown();
    await this.loadMe();
  }

  loadMe() {
    if (this.loadingMe) return this.loadingMe;
    this.loadingMe = (async () => {
      try {
        let me = await this.api.me();
        if (!me?.profile) { await this.api.profileEnsure(); me = await this.api.me(); }
        this.applyMe(me);
        this.startLive();
      } catch (e) {
        this.lastErr = errCode(e); this.setState(this.lastErr === 'network' ? 'offline' : 'error');
      }
    })().finally(() => { this.loadingMe = null; });
    return this.loadingMe;
  }

  applyMe(me) {
    this.me = me;
    this.counts.notifs = me.unread_notifications || 0;
    this.setState(me.ban?.scope === 'all' ? 'banned' : !me.profile.age_group ? 'setup' : 'ready');
    this.emit('me', me); this.emit('counts', this.counts);
  }

  /** Profil o'zgargach yoki sozlangach qayta o'qish */
  async refreshMe() { const me = await this.api.me(); this.applyMe(me); return me; }

  teardown() {
    clearInterval(this.hb); this.hb = null;
    if (this.ch) { this.sb?.removeChannel(this.ch); this.ch = null; }
    this.me = null; this.chats = null; this.counts = { chats: 0, requests: 0, notifs: 0 }; this.rt = 'off';
    this.emit('counts', this.counts); this.emit('me', null);
  }

  // ---------- jonli qism: heartbeat, realtime, bildirishnoma qurilmasi ----------
  startLive() {
    if (!this.hb) {
      const beat = async () => {
        if (document.hidden || !this.session) return;
        try { const r = await this.api.touch(VERSION, platform()); this.applyTouch(r); } catch { /* keyingi daqiqada */ }
      };
      this.hb = setInterval(beat, 60000); beat();
      if (!this.visHook) { this.visHook = true; document.addEventListener('visibilitychange', () => { if (!document.hidden && this.session) { beat(); this.refreshChats(); } }); }
    }
    if (!this.ch) this.subscribe();
    if (this.state === 'ready') {
      this.refreshChats();
      this.api.markAllDelivered().catch(() => {});
      this.registerPush().catch(() => {});
    }
  }

  applyTouch(r) {
    if (!r || !this.me) return;
    const banChanged = JSON.stringify(r.ban || null) !== JSON.stringify(this.me.ban || null);
    this.counts.notifs = r.unread_notifications || 0; this.emit('counts', this.counts);
    if (banChanged || !!r.is_admin !== !!this.me.is_admin) this.refreshMe().catch(() => {});
  }

  subscribe() {
    const uid = this.uid; if (!uid) return;
    this.ch = this.sb.channel(`tr-db-${uid.slice(0, 8)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => this.onMessage(p.new))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (p) => this.emit('msgUpdate', p.new))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_members' }, (p) => { this.emit('member', p.new); this.refreshChatsSoon(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations' }, (p) => { this.emit('conv', p.new); this.refreshChatsSoon(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'user_notifications', filter: `user_id=eq.${uid}` }, (p) => this.onNotif(p.new))
      .subscribe((status) => {
        const prev = this.rt; this.rt = status; this.emit('rt', status);
        if (status === 'SUBSCRIBED' && prev !== 'SUBSCRIBED' && prev !== 'off') { this.refreshChats(); this.emit('resync'); }
      });
    this.rt = 'connecting';
  }

  onMessage(m) {
    this.emit('msg', m);
    if (m.sender_id !== this.uid && m.kind !== 'system') {
      // yetkazildi belgisi (har suhbat uchun bir oz kutib, bitta so'rov)
      clearTimeout(this.markT.get(m.conversation_id));
      this.markT.set(m.conversation_id, setTimeout(() => { this.api.mark(m.conversation_id, null, m.id).catch(() => {}); }, 700));
      if (document.hidden) this.webNotify(m);
    }
    this.refreshChatsSoon();
  }

  onNotif(n) {
    this.counts.notifs++; this.emit('counts', this.counts); this.emit('notif', n);
    if (document.hidden) this.webNotify(null, n);
  }

  refreshChatsSoon() { clearTimeout(this.rcT); this.rcT = setTimeout(() => this.refreshChats(), 450); }
  async refreshChats() {
    if (this.state !== 'ready' && this.state !== 'banned') return this.chats;
    if (this.me?.ban?.scope === 'all') return null;
    try {
      const r = await this.api.chatList(); this.chats = r;
      let unread = 0, req = 0;
      for (const c of r.items || []) { if (c.state === 'pending') req++; else if (!c.muted) unread += c.unread; }
      this.counts.chats = unread; this.counts.requests = req;
      this.emit('chats', r); this.emit('counts', this.counts);
    } catch { /* keyinroq */ }
    return this.chats;
  }

  // ---------- telefon bildirishnomalari ----------
  pushDevice() { try { return JSON.parse(localStorage.getItem(PUSH_KEY) || 'null'); } catch { return null; } }
  /** Android: qurilmani ro'yxatdan o'tkazib, ilovaning fon tekshiruviga kalitni beradi */
  async registerPush() {
    if (!inApp() || !window.AndroidApp.setPushDevice || this.pushOk) return;
    let d = this.pushDevice();
    if (!d) { d = { id: uuid(), secret: randHex(32) }; localStorage.setItem(PUSH_KEY, JSON.stringify(d)); }
    try { await this.api.pushRegister(d.id, d.secret, 'android', VERSION); }
    catch (e) {
      if (e.message === 'device_conflict' && !this.pushRetry) { this.pushRetry = true; localStorage.removeItem(PUSH_KEY); return this.registerPush(); }
      throw e;
    }
    window.AndroidApp.setPushDevice(d.id, d.secret, SUPABASE_URL, SUPABASE_KEY);
    this.pushOk = true;
  }
  /** Bildirishnoma ruxsati: 'granted' | 'denied' | 'default' | 'unsupported' */
  notifPermission() {
    if (inApp()) { try { return JSON.parse(window.AndroidApp.info() || '{}').notif || 'unsupported'; } catch { return 'unsupported'; } }
    return 'Notification' in window && 'serviceWorker' in navigator ? Notification.permission : 'unsupported';
  }
  async askNotifPermission() {
    if (inApp()) {
      return new Promise((res) => { window.__androidNotifPerm = (ok) => res(ok ? 'granted' : 'denied'); try { window.AndroidApp.requestNotifPermission(); } catch { res('unsupported'); } setTimeout(() => res(this.notifPermission()), 20000); });
    }
    if (!('Notification' in window)) return 'unsupported';
    try { return await Notification.requestPermission(); } catch { return 'denied'; }
  }
  /** Brauzer orqada turganda: tizim bildirishnomasi (service worker orqali) */
  async webNotify(m, n) {
    if (inApp() || !('Notification' in window) || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration(); if (!reg) return;
      if (n) { await reg.showNotification(n.title, { body: n.body, tag: `n${n.id}`, icon: 'assets/icons/icon-192.png', data: { open: 'notifs' } }); return; }
      const c = this.chats?.items?.find((x) => x.id === m.conversation_id); if (c?.muted) return;
      const body = m.kind === 'text' ? String(m.body || '').slice(0, 120) : `[${m.kind}]`;
      await reg.showNotification(c?.title || 'Toshkent Runner', { body, tag: `c${m.conversation_id}`, renotify: true, icon: 'assets/icons/icon-192.png', data: { open: `chat:${m.conversation_id}` } });
    } catch { /* ruxsat yoki SW yo'q */ }
  }

  // ---------- o'yin bilan bog'lanish ----------
  /** Yugurish tugadi: kirgan va bloklanmagan bo'lsa serverga yoziladi */
  submitRun(r) {
    if (!this.session || !this.me || this.me.ban?.scope === 'all') return;
    this.api.submitRun({ ...r, version: VERSION }).then(() => { if (this.me?.stats) { this.me.stats.runs++; this.me.stats.best_distance = Math.max(this.me.stats.best_distance, r.distance); } }).catch(() => {});
  }
}
