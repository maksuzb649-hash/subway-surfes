import { NoticeQueue } from './notifyQueue.js';

// O'yin paytidagi bildirishnomalarni ekranga chiqaradi. Hammasi bitta "yo'lak"da: ekran tepasida, telefon holat
// qatori (xavfsiz hudud) va yuqoridagi panel (pauza, ochko/masofa/tanga, viloyat, tezlik) ostida, yo'l va to'siqlardan
// yuqorida. Yon tomondagi panel qismlari (kuchaytirgichlar, hodisa, kombo) shu yo'lakdan pastda turadi — ustma-ust tushmaydi.
// Yotiq ekranda yo'lak tepada: pauza tugmasi bilan ochko qatori orasida.

export class Notifier {
  /** root — xabarlar konteyneri, hud — o'yin paneli, build(n) — xabar elementini yasaydi */
  constructor(root, hud, build) { this.root = root; this.hud = hud; this.build = build; this.q = new NoticeQueue(); this.el = null; this.h = 0; }

  push(n) { if (!this.el && !this.q.busy) this.layout(); const r = this.q.push(n); this.flush(); return r; }
  tick(dt, run) { this.q.hold(!run); if (run) this.q.tick(dt); this.flush(); }
  clear() { this.q.clear(); this.root.replaceChildren(); this.el = null; }
  get current() { return this.q.cur; }

  flush() {
    for (const a of this.q.drain()) {
      if (a.type === 'show') {
        this.leave(); this.layout(); const e = this.build(a.n); e.classList.add('nt'); this.root.append(e); this.el = e; this.fit(e);
        // xabar kutilganidan baland chiqsa (uzun matn ikki qatorga o'tgan bo'lsa), yo'lak uning haqiqiy balandligiga qayta hisoblanadi
        const need = e.offsetHeight; if (need > this.h) { this.layout(need); e.classList.remove('wrap'); e.querySelector('b')?.style.removeProperty('font-size'); this.fit(e); }
      }
      else if (a.type === 'hide') this.leave();
      else if (a.type === 'update' && this.el) {
        const e = this.build(a.n); this.el.replaceChildren(...e.childNodes); this.el.className = `${e.className} nt`;
        this.el.classList.remove('bump'); void this.el.offsetWidth; this.el.classList.add('bump'); this.fit(this.el);
      }
    }
  }

  /** Chiqib ketish: yuqoriga siljib so'nadi, keyin o'chiriladi */
  leave() { const e = this.el; if (!e) return; this.el = null; e.classList.add('out'); setTimeout(() => e.remove(), 340); }

  /** Matn yo'lakka sig'masa, asosiy yozuv shrifti bosqichma-bosqich kichrayadi; juda uzun bo'lsa ikki qatorga o'tadi (kesilib qolmaydi) */
  fit(e) {
    const b = e.querySelector('b'); if (!b) return;
    const over = () => e.scrollWidth > e.clientWidth + 1;
    let size = parseFloat(getComputedStyle(b).fontSize); const min = size * 0.72;
    while (over() && size > min) { size *= 0.92; b.style.fontSize = `${size}px`; }
    if (over()) e.classList.add('wrap');
  }

  /** Yo'lak o'lchami panelning haqiqiy joylashuvidan hisoblanadi: har qanday ekran va xavfsiz hududga moslashadi */
  layout(need = 0) {
    const W = innerWidth, H = innerHeight, hud = this.hud;
    const box = (q) => { const e = hud.querySelector(q); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? r : null; };
    const pause = box('#btnPause'), chip = box('#regionChip'), speed = box('#hudSpeed'), stats = box('.hud-stats');
    const pad = parseFloat(getComputedStyle(hud).paddingTop) || 10;
    let left, right, top, h;
    if (W <= H * 1.05) {
      // tik ekran: yuqori panelning eng past nuqtasidan keyin, butun en bo'ylab
      top = Math.max(pad, ...[pause, chip, speed, stats].filter(Boolean).map((r) => r.bottom)) + 8;
      h = Math.max(need, H < 720 ? 76 : 90);
      const w = Math.min(W - 24, 480); left = (W - w) / 2; right = left + w;
    } else {
      // yotiq ekran: 1) eng tepada — chapdagi (pauza, viloyat belgisi) va o'ngdagi (ochko qatori) panel qismlari orasida;
      // 2) ochko katta bo'lib, u yerda joy torlik qilsa — ochko qatori ostida, chap ustun va o'ngdagi hodisa belgisi orasida.
      // Joy yetsa yo'lak ekran markaziga nisbatan teng
      h = Math.max(need, H <= 460 ? 62 : 88);
      const ev = box('#evChip'), combo = box('#combo');
      const band = (t0, lefts, rights) => {
        const near = (r) => r && r.top < t0 + h && r.bottom > t0;
        let l = Math.max(10, ...lefts.filter(near).map((r) => r.right)) + 12, r = Math.min(W - 10, ...rights.filter(near).map((x) => x.left)) - 12;
        const half = Math.min(W / 2 - l, r - W / 2); if (half >= 180) { l = W / 2 - half; r = W / 2 + half; }
        return { t0, l, r };
      };
      let c = band(pad, [pause, chip, speed], [stats, ev, combo]);
      if (c.r - c.l < 320) c = band(Math.max(pad, ...[pause, stats].filter(Boolean).map((r) => r.bottom)) + 8, [pause, chip, speed], [stats, ev, combo]);
      if (c.r - c.l < 280) c = { t0: Math.max(...[pause, chip, speed, stats].filter(Boolean).map((r) => r.bottom)) + 8, l: 12, r: W - 12 };
      top = c.t0; left = c.l; right = c.r;
    }
    const s = hud.style;
    s.setProperty('--nl', `${Math.round(left)}px`); s.setProperty('--nt', `${Math.round(top)}px`); s.setProperty('--nw', `${Math.round(right - left)}px`);
    s.setProperty('--nh', `${h}px`); s.setProperty('--lane-end', `${Math.round(top + h + 8)}px`); this.h = h;
    return { left, top, width: right - left, height: h };
  }
}
