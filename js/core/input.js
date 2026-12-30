/**
 * Boshqaruv: barmoq bilan surish, sichqoncha va klaviatura.
 * Surish barmoq hali ekranda turganda aniqlanadi — buyruq kechikmaydi.
 */
export class Input {
  constructor(el, onAction, onKey) {
    this.el = el; this.onAction = onAction; this.onKey = onKey;
    this.sens = 1; this.enabled = false; this.id = null; this.last = null;
    const opt = { passive: false };
    el.addEventListener('touchstart', (e) => { if (this.enabled) e.preventDefault(); if (this.id !== null) return; const t = e.changedTouches[0]; this.begin(t.identifier, t.clientX, t.clientY); }, opt);
    el.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === this.id) this.move(t.clientX, t.clientY); }, opt);
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === this.id) { this.move(t.clientX, t.clientY); this.id = null; } };
    el.addEventListener('touchend', end, opt); el.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) if (t.identifier === this.id) this.id = null; }, opt);
    // Kompyuterda sichqoncha bilan surish
    el.addEventListener('mousedown', (e) => { if (e.button === 0) this.begin('m', e.clientX, e.clientY); });
    addEventListener('mousemove', (e) => { if (this.id === 'm') this.move(e.clientX, e.clientY); });
    addEventListener('mouseup', () => { if (this.id === 'm') this.id = null; });
    addEventListener('keydown', (e) => this.key(e));
    addEventListener('blur', () => { this.id = null; });
  }

  begin(id, x, y) { this.id = id; this.x = x; this.y = y; this.last = null; }

  move(x, y) {
    const dx = x - this.x, dy = y - this.y, ax = Math.abs(dx), ay = Math.abs(dy);
    const need = Math.min(34, Math.max(18, Math.min(innerWidth, innerHeight) * 0.055)) / this.sens;
    if (Math.max(ax, ay) < need) return;
    const a = ax > ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'slide' : 'jump');
    this.x = x; this.y = y;
    if (a === this.last) return;              // bitta uzun surish — bitta buyruq
    this.last = a;
    if (this.enabled) this.onAction(a);
  }

  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide' };
    const a = map[e.code];
    if (a && this.enabled) { e.preventDefault(); if (!e.repeat) this.onAction(a); return; }
    this.onKey(e);
  }
}
