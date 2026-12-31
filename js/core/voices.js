// Aholi ovozlari menejeri: viloyat salomlari va odamlar gapi.
// Bitta kalit — sozlamalardagi "Aholi ovozlari" — hamma odam ovozini boshqaradi; boshqa ovozlar va musiqa bunga bog'liq emas.
// Ovozlar effektlar ovoz balandligiga bo'ysunadi (Audio.sfx orqali o'tadi), bir vaqtda faqat bitta odam gapiradi.

import { VoicePicker, GAP, SETTING, ROLES, lineFile, welcomeFile, wait, VOICE_DIR } from '../logic/voices.js';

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
  /** Hozir gapirayotgan odam (aholi joyi id'si) — u gapirish harakatini qiladi */
  get who() { return this.cur?.who ?? null; }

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
  start(buf, { pan = 0, vol = 1, at = 0, who = null } = {}) {
    const c = this.A.ctx; if (!c || !buf || !this.on || !this.A.sfx) return 0;
    this.stop(0.06);
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf;
    let node = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
    node.connect(this.A.sfx); src.connect(g); g.gain.value = vol;
    const t = c.currentTime + at; src.start(t);
    const cur = { src, g, end: t + buf.duration, who }; this.cur = cur;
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
  say(line, opts) {
    const file = lineFile(line.id), born = this.A.ctx?.currentTime ?? 0;
    this.load(file).then((buf) => { if (buf && this.on && !this.cur && !this.paused && (this.A.ctx.currentTime - born) < 1.5) this.start(buf, opts); });
  }

  /**
   * Har kadrda (faqat yugurish paytida). region — viloyat kaliti, near — yaqindagi aholi
   * [{x, z, f, id, role, act, greet}] (z < 0 — oldinda). Yaqinidan o'tilayotgan odam o'z ovozida gapiradi; vaqti-vaqti bilan
   * uzoqroqdan bolalar, sotuvchilar, dehqonlar, quruvchilar ovozi o'sha tomondan eshitiladi.
   */
  update(dt, region, near) {
    this.paused = false;
    if (!this.on) return;
    this.next -= dt; this.amb -= dt;
    if (this.cur || this.loading.size > 2) return;
    const setting = SETTING[region] || 'city';
    // gapiradigan odam: o'z roli (bobo, buvi, sotuvchi, dehqon, bola...) bo'yicha ovoz fayli bor bo'lsa — o'z ovozida.
    // Mos ovoz bo'lmasa jim turadi (yosh yigit bobo ovozida gapirmaydi).
    const speaks = (n) => n.role && this.picker.avail(n.role).length > 0;
    if (this.next <= 0) {
      const p = near?.find((n) => n.z > -15 && n.z < -5 && !this.used.has(n.id) && speaks(n) && (ROLES[n.role]?.greet || n.greet || n.act === 'vend'));
      if (p) {
        this.used.add(p.id); if (this.used.size > 64) this.used.delete(this.used.values().next().value);
        const line = Math.random() < 0.7 ? this.picker.line(p.role) : null;
        if (line) { this.say(line, { pan: p.x / 6, vol: 0.95, who: p.id }); this.next = wait(GAP.greet); this.amb = Math.max(this.amb, 7); return; }
      }
      this.next = 0.8;   // hozir yaqinda hech kim yo'q — birozdan keyin yana qaraymiz
    }
    if (this.amb <= 0) {
      // uzoqroqdan eshitiladigan gap: yo'l chetidagi sotuvchi, dehqon, quruvchi yoki o'ynayotgan bola — o'sha tomondan
      const q = near?.find((n) => n.z > -26 && n.z < -3 && !this.used.has(n.id) && speaks(n) && (!ROLES[n.role]?.greet || n.role === 'bola'));
      const line = q ? this.picker.line(q.role) : this.picker.pick(setting, 'ambient');
      if (line) {
        if (q) this.used.add(q.id);
        const side = q ? Math.sign(q.x) || 1 : Math.random() < 0.5 ? -1 : 1;
        this.say(line, { pan: q ? q.x / 6 : side * (0.45 + Math.random() * 0.35), vol: 0.7, who: q?.id ?? null });
      }
      this.amb = wait(GAP.ambient); this.next = Math.max(this.next, 4);
    }
  }

  /** Pauza, yiqilish, menyu: gap to'xtaydi */
  pause() { this.paused = true; this.stop(0.08); }
}
