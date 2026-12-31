// Aholi ovozlari menejeri: viloyat salomlari va odamlar gapi.
// Bitta kalit — sozlamalardagi "Aholi ovozlari" — hamma odam ovozini boshqaradi; boshqa ovozlar va musiqa bunga bog'liq emas.
// Ovozlar effektlar ovoz balandligiga bo'ysunadi (Audio.sfx orqali o'tadi), bir vaqtda faqat bitta odam gapiradi.

import { VoicePicker, GAP, SETTING, lineFile, welcomeFile, wait, VOICE_DIR } from '../logic/voices.js';

const CACHE_MAX = 28;          // xotirada saqlanadigan ovozlar (telefon xotirasi uchun cheklangan)
const WELCOME_DELAY = 0.45;    // viloyat jarangidan keyin salom shuncha soniyadan so'ng boshlanadi

export class Voices {
  /** settings — sozlamalarni qaytaruvchi funksiya (ma'lumot tozalansa ham eng yangisi o'qiladi) */
  constructor(audio, settings) {
    this.A = audio; this.s = settings; this.have = new Set(); this.ready = false; this.onready = null;
    this.picker = new VoicePicker((f) => this.have.has(f));
    this.cache = new Map(); this.loading = new Map(); this.cur = null; this.said = new Set(); this.used = new Set();
    this.reset();
    if (typeof fetch === 'function') {
      fetch(`${VOICE_DIR}/manifest.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((m) => {
        for (const f of m?.files || []) if (typeof f === 'string') this.have.add(f);
        this.ready = this.have.size > 0; this.onready?.();
      }).catch(() => {});
    }
  }

  /** Kalit yoqilgan va ovoz fayllari bor */
  get on() { return this.s().voices !== false && this.ready; }
  get speaking() { return !!this.cur; }

  /** Yangi yugurish: salomlar ro'yxati va kutish vaqtlari boshidan */
  reset() { this.said.clear(); this.used.clear(); this.next = 5; this.amb = 12; this.stop(0.05); }

  setEnabled(on) { if (!on) this.stop(0.08); }

  /** Faylni yuklab, ochib, xotirada saqlaydi (oxirgi ishlatilganlar qoladi) */
  load(file) {
    const ctx = this.A.ctx; if (!ctx || !this.have.has(file)) return Promise.resolve(null);
    const hit = this.cache.get(file); if (hit) { this.cache.delete(file); this.cache.set(file, hit); return Promise.resolve(hit); }
    if (this.loading.has(file)) return this.loading.get(file);
    const p = fetch(file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => { this.cache.set(file, buf); while (this.cache.size > CACHE_MAX) this.cache.delete(this.cache.keys().next().value); return buf; })
      .catch(() => { this.have.delete(file); return null; })      // ochilmagan fayl qayta so'ralmaydi
      .finally(() => this.loading.delete(file));
    this.loading.set(file, p); return p;
  }
  preload(file) { if (this.on) this.load(file); }

  /** Ovozni chalish: avvalgi gap yumshoq o'chadi, yangisi chap/o'ng tomondan eshitiladi */
  start(buf, { pan = 0, vol = 1, at = 0 } = {}) {
    const c = this.A.ctx; if (!c || !buf || !this.on || !this.A.sfx) return 0;
    this.stop(0.06);
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf;
    let node = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
    node.connect(this.A.sfx); src.connect(g); g.gain.value = vol;
    const t = c.currentTime + at; src.start(t);
    const cur = { src, g, end: t + buf.duration }; this.cur = cur;
    src.onended = () => { if (this.cur === cur) this.cur = null; try { node.disconnect(); g.disconnect(); } catch { /* allaqachon uzilgan */ } };
    return at + buf.duration;
  }

  stop(fade = 0.1) {
    const cur = this.cur; if (!cur) return; this.cur = null;
    const c = this.A.ctx; if (!c) return;
    try { const t = c.currentTime; cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0, t + fade); cur.src.stop(t + fade + 0.02); } catch { /* to'xtagan */ }
  }

  /** Viloyatga kirish salomi: har almashinuvda (k — almashinuv raqami) faqat bir marta, odamlar gapidan ustun */
  welcome(key, k, delay = WELCOME_DELAY) {
    if (this.said.has(k)) return; this.said.add(k);
    if (!this.on) return;
    const file = welcomeFile(key);
    this.next = Math.max(this.next, 3); this.amb = Math.max(this.amb, 6);
    this.load(file).then((buf) => {
      if (!buf || !this.on) return;
      const len = this.start(buf, { vol: 1, at: delay });
      this.next = Math.max(this.next, len + GAP.afterWelcome); this.amb = Math.max(this.amb, len + 8);
    });
  }

  /** Gapni aytish (yuklangan bo'lsa darhol, bo'lmasa yuklangach — agar hali o'rinli bo'lsa) */
  say(line, opts, who) {
    const file = lineFile(line.id), born = this.A.ctx?.currentTime ?? 0;
    this.load(file).then((buf) => {
      if (!buf || !this.on || this.cur || this.paused || (this.A.ctx.currentTime - born) >= 1.5) return;
      const len = this.start(buf, opts); if (len && who) this.onsay?.(who, len);    // o'sha odam gapirayotgandek qimirlaydi
    });
  }

  /**
   * Har kadrda (faqat yugurish paytida). region — viloyat kaliti, near — yaqindagi qo'l silkitadigan odamlar
   * [{x, z, f, id}] (z < 0 — oldinda). Yaqinidan o'tilayotgan odam salom beradi; vaqti-vaqti bilan uzoqdan
   * bolalar, sotuvchilar, dehqonlar ovozi eshitiladi.
   */
  update(dt, region, near) {
    this.paused = false;
    if (!this.on) return;
    this.next -= dt; this.amb -= dt;
    if (this.cur || this.loading.size > 2) return;
    const setting = SETTING[region] || 'city';
    if (this.next <= 0) {
      const p = near?.find((n) => n.z > -15 && n.z < -5 && !this.used.has(n.id));
      if (p) {
        this.used.add(p.id); if (this.used.size > 64) this.used.delete(this.used.values().next().value);
        // Gapiradigan odamning o'z roli (bobo, buvi, sotuvchi, quruvchi...) bo'yicha; fayli bo'lmasa — jinsiga mos salom
        const own = p.role && this.picker.avail(p.role).length ? this.picker.line(p.role) : null;
        const line = own || (Math.random() < 0.7 && !p.kid ? this.picker.pick(setting, 'greet', p.f ? 'f' : 'm') : null);
        if (line) { this.say(line, { pan: p.x / 6, vol: 0.95 }, p.id); this.next = wait(GAP.greet); this.amb = Math.max(this.amb, 7); return; }
      }
      this.next = 0.8;   // hozir yaqinda hech kim yo'q — birozdan keyin yana qaraymiz
    }
    if (this.amb <= 0) {
      const line = this.picker.pick(setting, 'ambient');
      if (line) { const side = Math.random() < 0.5 ? -1 : 1; this.say(line, { pan: side * (0.45 + Math.random() * 0.35), vol: 0.7 }); }
      this.amb = wait(GAP.ambient); this.next = Math.max(this.next, 4);
    }
  }

  /** Pauza, yiqilish, menyu: gap to'xtaydi */
  pause() { this.paused = true; this.stop(0.08); }
}
