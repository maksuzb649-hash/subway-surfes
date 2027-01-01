// O'yinchi va server aloqasi: qurilma ID si, o'yin sozlamalari (narx, tadbir, reklama), sovg'alar, xabarlar, statistika.
// Hisob yaratish oynasi yo'q: birinchi ochilishda server qurilmaga ID va maxfiy kalit beradi (kalitning faqat izi serverda).
// Internet bo'lmasa o'yin odatdagidek ishlayveradi: tugagan yugurishlar navbatda turadi, sozlamalar oxirgi nusxadan olinadi.
import { rpc, RpcError, transient } from './net.js';
import { applyConfig, live as econ, subTier } from '../logic/economy.js';
import { topRank } from '../logic/ranks.js';
import { productById, owns } from '../logic/premium.js';
import { fixMissionSlots } from '../logic/progress.js';
import { VERSION } from '../config.js';

const ID_KEY = 'tr-auth-player', CFG_KEY = 'tr-config', RUNS_KEY = 'tr-runs', CLAIM_KEY = 'tr-claims', READ_KEY = 'tr-read', REF_KEY = 'tr-ref';
export const SYNC_MS = 180000;                       // o'yin ochiq turganda har 3 daqiqada
const IN_RUN = ['count', 'play', 'dying', 'pause', 'revive'];

const bridge = () => (typeof window !== 'undefined' && window.AndroidApp) || null;
export const platform = () => (bridge() ? 'android-app' : typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'web-mobile' : 'web');
const readJSON = (store, k, d) => { try { const v = JSON.parse(store.getItem(k) ?? 'null'); return v ?? d; } catch { return d; } };
const writeJSON = (store, k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

/** Yugurish uchun takrorlanmas ID (serverda ikki marta hisoblanmasligi uchun) */
export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const okId = (o) => !!o && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(o.id) && /^[0-9a-f]{64}$/.test(o.secret);
/** Qurilma ID si: Android ilovada Keystore bilan shifrlangan joyda, brauzerda localStorage da */
export function readId(store) {
  let o = null;
  try { const raw = bridge()?.secureGet?.(ID_KEY); if (raw) o = JSON.parse(raw); } catch { o = null; }
  if (!okId(o)) o = readJSON(store, ID_KEY, null);
  return okId(o) ? { id: o.id, secret: o.secret, code: typeof o.code === 'string' && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(o.code) ? o.code : '' } : null;
}
function writeId(store, v) {
  const s = JSON.stringify(v);
  try { if (bridge()?.secureSet?.(ID_KEY, s)) { store.removeItem?.(ID_KEY); return; } } catch { /* brauzer xotirasiga yoziladi */ }
  try { store.setItem(ID_KEY, s); } catch { /* xotira to'la: keyingi safar qayta urinadi */ }
}
function dropId(store) { try { bridge()?.secureRemove?.(ID_KEY); } catch { /* yo'q */ } try { store.removeItem(ID_KEY); } catch { /* yo'q */ } }

/** Birinchi ochilishdagi manba (?ref=... yoki utm_source=...): reklamadan kelganlar statistikasi uchun, bir marta yoziladi */
export function firstRef(store, search = typeof location !== 'undefined' ? location.search : '') {
  try {
    let r = store.getItem(REF_KEY);
    if (r === null) {
      const q = new URLSearchParams(search);
      r = (q.get('ref') || q.get('utm_source') || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40).toLowerCase();
      store.setItem(REF_KEY, r);
    }
    return r || null;
  } catch { return null; }
}

/** Oxirgi olingan sozlama: o'yin ochilishi bilan (internetni kutmasdan) qo'llanadi */
export function bootConfig(store) {
  const c = readJSON(store, CFG_KEY, null);
  if (c && typeof c === 'object') { try { applyConfig(c); } catch { /* buzilgan nusxa: asl qiymatlar qoladi */ } }
}

export class Live {
  /**
   * save — o'yin xotirasi, store — localStorage (yoki o'rnini bosuvchi), game — o'yin holati (state),
   * view — ko'rinish (sovg'a, xabar, sozlama o'zgargani haqida xabar oladi)
   */
  constructor({ save, store, game = null, view = null }) {
    Object.assign(this, { save, store, game, view });
    this.me = readId(store);
    this.queue = readJSON(store, RUNS_KEY, []).filter((r) => r && typeof r.id === 'string').slice(-50);
    this.claims = readJSON(store, CLAIM_KEY, []).filter(Number.isInteger).slice(-50);
    this.read = readJSON(store, READ_KEY, []).filter(Number.isInteger).slice(-100);
    this.inbox = []; this.shown = new Set(); this.fails = 0; this.cfgOk = false; this.wantVersion = 0; this.errN = 0; this.timer = 0; this.busy = null;
  }
  get code() { return this.me?.code || ''; }
  get online() { return this.fails === 0 && this.cfgOk; }

  /** Ishga tushirish: darhol bir aloqa, keyin har 3 daqiqada (ekran ko'rinib turganda) */
  start() {
    if (this.started) return; this.started = true;
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) this.kick(1500); });
    if (typeof addEventListener === 'function') addEventListener('online', () => this.kick(500));
    this.kick(0);
  }
  kick(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => { this.tick(); }, ms); }
  /** Bitta aloqa sikli (sinovlarda to'g'ridan-to'g'ri chaqiriladi) */
  tick() {
    if (this.busy) return this.busy;
    if (typeof document !== 'undefined' && document.hidden) return Promise.resolve();
    this.busy = (async () => {
      let next = SYNC_MS;
      try {
        await this.ensureId();
        await this.loadConfig(!this.cfgOk);
        await this.sync();
        await this.flushRuns();
        this.fails = 0;
      } catch (e) {
        this.fails++;
        if (e instanceof RpcError && e.code === 'player_auth') { dropId(this.store); this.me = null; next = 5000; }
        else next = Math.min(SYNC_MS, 15000 * 2 ** Math.min(this.fails - 1, 3));      // 15, 30, 60, 120 soniya
      } finally { this.busy = null; if (this.started) this.kick(next); }
    })();
    return this.busy;
  }

  async ensureId() {
    if (this.me) return;
    const r = await rpc('tr_register', { p_platform: platform(), p_version: VERSION, p_lang: this.save.data.settings.lang, p_ref: firstRef(this.store) });
    if (!okId(r)) throw new RpcError('server');
    this.me = { id: r.id, secret: r.secret, code: r.code || '' }; writeId(this.store, this.me);
    this.view?.playerCode?.(this.me.code);
  }
  auth() { return { p_id: this.me.id, p_secret: this.me.secret }; }

  /** O'yin sozlamasi: birinchi aloqada va server versiyasi o'zgarganda */
  async loadConfig(force) {
    if (!force && this.wantVersion <= econ().version) return;
    const cfg = await rpc('tr_config');
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new RpcError('server');
    this.cfgOk = true; writeJSON(this.store, CFG_KEY, cfg);
    this.apply(cfg);
  }
  apply(cfg) {
    applyConfig(cfg, { game: !IN_RUN.includes(this.game?.state) });     // yugurish davom etsa tezlik va bonuslar keyingi o'yindan
    if (fixMissionSlots(this.save.data.prog)) this.save.write();
    this.view?.configChanged?.();
  }

  async sync() {
    const d = this.save.data, tier = subTier(d.sub);
    // rank holati (admin "o'yinchi rankini tekshirish" uchun): ranklar, nishon, kiyim, qobiliyatlar, premium buyumlar
    const rank = { top: topRank(d)?.id || null, own: d.rank.own, badge: d.rank.badge || null, outfit: d.rank.outfit || null, abil: d.abil, prem: d.prem.own };
    const r = await rpc('tr_sync', { ...this.auth(), p_state: { coins: d.coins, diamonds: d.diamonds, sub: tier, subUntil: tier ? d.sub.until : 0, platform: platform(), version: VERSION, lang: d.settings.lang, rank } });
    if (!r || typeof r !== 'object') throw new RpcError('server');
    if (typeof r.code === 'string' && r.code !== this.me.code && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(r.code)) { this.me.code = r.code; writeId(this.store, this.me); this.view?.playerCode?.(r.code); }
    this.wantVersion = Number(r.config_version) || 0;
    if (this.wantVersion > econ().version) await this.loadConfig(true);
    this.items(Array.isArray(r.items) ? r.items : []);
    const ids = [...new Set([...this.claims, ...(Array.isArray(r.grants) ? r.grants : []).map((g) => g.id).filter(Number.isInteger)])];
    for (const id of ids) await this.claim(id);
    this.receive(Array.isArray(r.messages) ? r.messages : []);
  }

  /**
   * Sovg'ani olish. Avval "olinmoqda" ro'yxatiga yoziladi: javob yo'lda yo'qolsa keyingi aloqada qayta so'raladi,
   * server "already" bilan qaytaradi — o'yin `granted` ro'yxatiga qarab faqat bir marta qo'shadi.
   */
  async claim(id) {
    if (!this.claims.includes(id)) { this.claims.push(id); writeJSON(this.store, CLAIM_KEY, this.claims); }
    let res;
    try { res = await rpc('tr_claim', { ...this.auth(), p_grant: id }); } catch (e) {
      if (transient(e)) throw e;
      this.claims = this.claims.filter((x) => x !== id); writeJSON(this.store, CLAIM_KEY, this.claims); return null;      // muddati o'tgan yoki topilmadi
    }
    const d = this.save.data, coins = Math.max(0, Math.floor(+res?.coins || 0)), diamonds = Math.max(0, Math.floor(+res?.diamonds || 0));
    const items = (Array.isArray(res?.items) ? res.items : []).filter((x) => typeof x === 'string' && productById(x)).slice(0, 20);
    let added = false, got = [];
    if (!d.granted.includes(id)) {
      d.granted.push(id); if (d.granted.length > 300) d.granted.splice(0, d.granted.length - 300);
      this.save.reward(coins, diamonds);
      // rank / premium mahsulot: doimiylari bir marta qo'shiladi, bonus paketi — shu sovg'a uchun bir marta
      for (const x of items) { const p = productById(x); if (p.type === 'bundle' || !owns(d, p)) { const g = this.save.grantProduct(x); if (g) got.push(x); } }
      this.save.write(); added = true;
    }
    this.claims = this.claims.filter((x) => x !== id); writeJSON(this.store, CLAIM_KEY, this.claims);
    if (added) this.view?.gift?.({ coins, diamonds, items: got, note: typeof res.note === 'string' ? res.note : '' });
    if (got.length) this.game?.wear?.();
    return added;
  }

  /** Akkauntdagi doimiy mahsulotlar (admin bergan yoki sotib olingan): qurilmada yo'q bo'lsa qo'shiladi (hech qachon olib tashlanmaydi) */
  items(list) {
    const d = this.save.data, got = [];
    for (const x of list.slice(0, 200)) {
      const p = typeof x === 'string' ? productById(x) : null;
      if (!p || p.type === 'bundle' || owns(d, p)) continue;
      if (this.save.grantProduct(x)) got.push(x);
    }
    if (got.length) { this.view?.gift?.({ coins: 0, diamonds: 0, items: got, note: '' }); this.game?.wear?.(); }
    return got;
  }

  /** Egadan kelgan xabarlar: menyuda bittadan ko'rsatiladi */
  receive(list) {
    for (const m of list) {
      if (!m || !Number.isInteger(m.id) || this.shown.has(m.id) || this.inbox.some((x) => x.id === m.id)) continue;
      if (this.read.includes(m.id)) { this.markRead(m.id); continue; }       // o'qilgan, lekin server bilmay qolgan
      this.inbox.push({ id: m.id, title: String(m.title || '').slice(0, 60), body: String(m.body || '').slice(0, 500) });
    }
    if (this.inbox.length) this.view?.messages?.();
  }
  nextMessage() { const m = this.inbox.shift(); if (m) this.shown.add(m.id); return m || null; }
  /** Xabar ko'rsatilgan, lekin o'qilmay yopildi (ekran almashdi): navbat boshiga qaytadi */
  requeue(m) { this.shown.delete(m.id); if (!this.inbox.some((x) => x.id === m.id)) this.inbox.unshift(m); }
  markRead(id) {
    if (!this.read.includes(id)) { this.read.push(id); if (this.read.length > 100) this.read.shift(); writeJSON(this.store, READ_KEY, this.read); }
    if (!this.me) return Promise.resolve();
    return rpc('tr_read', { ...this.auth(), p_message: id }).then(() => {
      this.read = this.read.filter((x) => x !== id); writeJSON(this.store, READ_KEY, this.read);
    }).catch(() => { /* keyingi aloqada qayta yuboriladi */ });
  }

  /** Tugagan yugurish: navbatga qo'yiladi va imkon bo'lishi bilan serverga yuboriladi (statistika) */
  run(r) {
    const item = { id: uuid(), distance: r.distance | 0, score: Math.floor(r.score) || 0, coins: r.coins | 0, diamonds: r.diamonds | 0, seconds: r.seconds | 0 };
    this.queue.push(item); if (this.queue.length > 50) this.queue.splice(0, this.queue.length - 50);
    writeJSON(this.store, RUNS_KEY, this.queue);
    if (this.me && !this.busy) setTimeout(() => { if (!this.busy) this.flushRuns().catch(() => {}); }, 1500);
  }
  async flushRuns() {
    if (!this.me || this.flushing) return; this.flushing = true;
    try {
      while (this.queue.length) {
        const r = this.queue[0];
        try { await rpc('tr_run', { ...this.auth(), p_run: r }); } catch (e) { if (transient(e) || (e instanceof RpcError && e.code === 'player_auth')) throw e; }   // 'bad_value' — tashlab yuboriladi
        this.queue.shift(); writeJSON(this.store, RUNS_KEY, this.queue);
      }
    } finally { this.flushing = false; }
  }

  /** Reklama ko'rildi/bosildi (server o'yinchi boshiga kunlik chegarani o'zi qo'yadi) */
  adEvent(ad, kind) { if (this.me) rpc('tr_ad_event', { ...this.auth(), p_ad: ad, p_kind: kind }).catch(() => {}); }
  /** Reklama rasmi (shu sessiya davomida xotirada saqlanadi) */
  adImage(ad) {
    this.imgs ||= new Map(); const k = `${ad.id}:${ad.img}`;
    if (!this.imgs.has(k)) this.imgs.set(k, rpc('tr_ad_image', { p_ad: ad.id }).then((s) => (typeof s === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : null)).catch(() => { this.imgs.delete(k); return null; }));
    return this.imgs.get(k);
  }
  /** Kutilmagan xato (admin panelidagi "Xatolar" uchun; bir sessiyada ko'pi bilan 5 ta) */
  logError(message, stack) {
    if (this.errN >= 5 || !message) return; this.errN++;
    rpc('tr_log_error', { p_message: String(message).slice(0, 500), p_stack: String(stack || '').slice(0, 4000), p_version: VERSION, p_platform: platform(), p_player: this.me?.id || null }).catch(() => {});
  }
}
