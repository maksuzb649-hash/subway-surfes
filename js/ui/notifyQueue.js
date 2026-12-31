// O'yin paytidagi bildirishnomalar navbati (DOM'siz, testlanadi).
// Qoidalar: ekranda bir vaqtda faqat bitta xabar; ustuvorligi yuqorisi oldin chiqadi; viloyatga kelish xabari
// hammasidan muhim — kelishi bilan joriy xabarni qisqartirib, darhol chiqadi va hech qachon tashlab yuborilmaydi;
// bir xil xabar takrorlanmaydi (kalit bo'yicha); qisqa javob xabarlari (MUKAMMAL! va h.k.) birlashadi (×2, ochkolar
// qo'shiladi); navbatda uzoq kutib eskirgan xabar o'chadi; pauza va mashq ko'rsatmasi paytida vaqt to'xtaydi.

/** Ustuvorlik */
export const PRI = { region: 100, record: 90, ach: 85, stage: 80, event: 75, mission: 70, daily: 70, power: 60, eventEnd: 55, next: 50, fast: 45, level: 35, milestone: 30, feedback: 10 };
/** Ekranda turish vaqti, s */
export const DUR = { region: 3.2, record: 2.4, ach: 2.6, stage: 2.6, event: 2.6, mission: 2.4, daily: 2.4, power: 1.7, eventEnd: 2.2, next: 2.6, fast: 1.8, level: 1.5, milestone: 1.7, feedback: 1.0 };
/** Navbatda kutishi mumkin bo'lgan eng uzoq vaqt, s (undan keyin eskirgan hisoblanib o'chadi) */
export const TTL = { region: Infinity, record: 8, ach: 10, stage: 9, event: 9, mission: 9, daily: 9, power: 2.8, eventEnd: 5, next: 3.5, fast: 3, level: 2.2, milestone: 2.6, feedback: 0.9 };
/** Birlashadigan turlar: bir xil kalitli yangi xabar ko'rinib turganini yangilaydi */
const MERGE = new Set(['feedback', 'power', 'level', 'milestone']);
const GAP = 0.16;                 // ikki xabar orasidagi tanaffus, s
const RESUME = 1.0;               // pauza yoki ko'rsatmadan keyin joriy xabar kamida shuncha turadi, s

export class NoticeQueue {
  constructor() { this.clear(); }
  clear() { this.cur = null; this.q = []; this.t = 0; this.gap = 0; this.held = false; this.seen = new Map(); this.out = []; }

  /** Pauza, mashq ko'rsatmasi: vaqt to'xtaydi, yangi xabar chiqmaydi. Davom etganda ko'rinib turgan xabar o'qishga ulgurilsin */
  hold(on) { if (this.held && !on && this.cur) this.cur.left = Math.max(this.cur.left, RESUME); this.held = !!on; }

  /**
   * Yangi xabar. n: { kind, key?, ...ma'lumot }. Qaytaradi: 'shown' | 'queued' | 'merged' | 'dup'
   * key — takrorlanishni aniqlash uchun (masalan "region:13" — har bir viloyat almashinuvi o'z raqami bilan,
   * shuning uchun ilgari bo'lingan viloyatga qaytganda ham xabar chiqadi).
   */
  push(n) {
    const kind = n.kind, key = n.key || `${kind}:${n.text || ''}`;
    const item = { ...n, key, pri: n.pri ?? PRI[kind] ?? 20, dur: n.dur ?? DUR[kind] ?? 1.6, ttl: n.ttl ?? TTL[kind] ?? 3, born: this.t, count: 1, points: n.points || 0 };
    // bir martalik xabarlar (viloyat, bosqich, hodisa...) bir o'yinda qayta chiqmaydi
    if (n.once && this.seen.has(key)) return 'dup';
    if (this.cur && this.cur.key === key) return this.merge(this.cur, item, true);
    const q = this.q.find((x) => x.key === key);
    if (q) return this.merge(q, item, false);
    if (n.once) this.seen.set(key, this.t);
    this.q.push(item); this.q.sort((a, b) => b.pri - a.pri || a.born - b.born);
    // muhimroq xabar kelsa, joriy past darajali xabar tezroq yakunlanadi; viloyat xabari esa darhol chiqadi
    const c = this.cur;
    if (c && item.pri > c.pri) {
      if (item.kind === 'region') c.left = Math.min(c.left, 0.05);
      else if (item.pri - c.pri >= 20) c.left = Math.min(c.left, 0.45);
    }
    return c || this.gap > 0 || this.held ? 'queued' : (this.tick(0), this.cur === item ? 'shown' : 'queued');
  }

  merge(target, item, visible) {
    if (!MERGE.has(item.kind)) return 'dup';
    target.count++; target.points += item.points;
    Object.assign(target, { ...item, key: target.key, born: target.born, count: target.count, points: target.points });
    if (visible) { target.left = Math.max(target.left, target.dur * 0.7); target.changed = true; this.out.push({ type: 'update', n: target }); }
    return 'merged';
  }

  /** Vaqt o'tishi. Ko'rsatish/yashirish buyruqlari `drain()` orqali olinadi */
  tick(dt) {
    if (this.held) return;
    this.t += dt;
    if (this.cur) {
      this.cur.left -= dt;
      if (this.cur.left > 0) return;
      this.out.push({ type: 'hide', n: this.cur }); this.cur = null; this.gap = GAP;
    }
    this.q = this.q.filter((x) => this.t - x.born <= x.ttl);       // eskirganlar o'chadi
    if (this.gap > 0) { this.gap -= dt; if (this.gap > 0) return; }
    const next = this.q.shift(); if (!next) return;
    next.left = next.dur; this.cur = next; this.out.push({ type: 'show', n: next });
  }

  /** Renderer uchun buyruqlar ro'yxati (bo'shatiladi) */
  drain() { const o = this.out; this.out = []; return o; }
  get busy() { return !!this.cur || this.q.length > 0; }
}
