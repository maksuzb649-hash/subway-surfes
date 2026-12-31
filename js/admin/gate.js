// Sozlamalar ekranidagi maxfiy harakat: avval ekranning pastki chetiga (bo'sh joyga) 10 marta, keyin 20 soniya ichida yuqori
// chetiga (sarlavhaga) 10 marta tez-tez bosiladi (bosishlar orasi 1,5 soniyadan oshmasin). Ekranga hech narsa qo'shilmaydi:
// bosishlar faqat sanaladi. Bu faqat kirish oynasini ochadi — himoya serverdagi parol tekshiruvida.
export const TAPS = 10, GAP_MS = 1500, ARM_MS = 20000;

/**
 * Bosishlar ketma-ketligini sanaydi (DOM siz, sinovlarda ham ishlatiladi).
 * tap(zone, now): zone — 'bottom' | 'top' | null. Qaytaradi: 'armed' (birinchi bosqich tayyor), 'open' (kirish oynasi) yoki null.
 */
export class TapGate {
  constructor() { this.reset(); }
  reset() { this.stage = 0; this.n = 0; this.last = -Infinity; this.armedUntil = 0; }
  tap(zone, now) {
    if (this.stage === 1 && now > this.armedUntil) this.reset();
    if (now - this.last > GAP_MS) this.n = 0;
    this.last = now;
    const want = this.stage === 0 ? 'bottom' : 'top';
    if (zone !== want) { this.n = 0; return null; }
    if (++this.n < TAPS) return null;
    this.n = 0;
    if (this.stage === 0) { this.stage = 1; this.armedUntil = now + ARM_MS; return 'armed'; }
    this.reset(); return 'open';
  }
}

/** Ekrandagi joy: yuqori va pastki 12% (kamida 72 px) */
export function zoneOf(y, h) { const z = Math.max(72, h * 0.12); return y >= h - z ? 'bottom' : y <= z ? 'top' : null; }

/**
 * root — sozlamalar ekrani. allowed() — hozir sanash mumkinmi (sozlamalar menyudan ochilgan bo'lsa).
 * onArm — birinchi bosqich (ixtiyoriy qisqa tebranish), onOpen — kirish oynasini ochish.
 */
export function attachGate(root, { allowed, onArm, onOpen }) {
  const g = new TapGate();
  root.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || !allowed()) { g.reset(); return; }
    // tugma, kalit, maydon ustidagi bosish sanalmaydi: harakat faqat bo'sh chetda (sozlamalarni tasodifan o'zgartirmaydi)
    const busy = e.target instanceof Element && e.target.closest('button, input, select, textarea, a, label, [role=switch], [role=slider], [role=button]');
    const r = g.tap(busy ? null : zoneOf(e.clientY, innerHeight), performance.now());
    if (r === 'armed') onArm?.(); else if (r === 'open') onOpen();
  }, { passive: true });
  return g;
}
