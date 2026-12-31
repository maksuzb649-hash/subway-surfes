import * as THREE from 'three';

// Shakllarni koddan yasaydigan "quruvchi". Hamma qismlar bitta geometriyaga yig'iladi,
// shu sabab bitta ko'cha bo'lagi bitta chizish buyrug'i bilan ekranga chiqadi.

const { Matrix4, Vector3, Color, Quaternion, Euler } = THREE;
const colorCache = new Map();
export function rgb(hex) {
  let c = colorCache.get(hex);
  if (!c) { const k = new Color(hex); c = [k.r, k.g, k.b]; colorCache.set(hex, c); }
  return c;
}
export function mixHex(a, b, t) {
  return new Color(a).lerp(new Color(b), t).getHex();
}

const _v = new Vector3(), _n = new Vector3(), _q = new Quaternion(), _e = new Euler(), _s = new Vector3(), _t = new Matrix4();

/** Nayzasimon ark (Toshkent me'morchiligidagi) — a: 0 markaz .. 1 chet */
export const archCurve = (a) => 0.8 * Math.sqrt(Math.max(0, 1 - a * a)) + 0.2 * (1 - a);

export class Builder {
  constructor(skinned = false) {
    this.p = []; this.n = []; this.c = []; this.u = []; this.l = []; this.f = []; this.i = [];
    this.npcs = [];                  // shu bo'lakdagi aholi joylari (render/residents.js chizadi)
    this.skinned = skinned;
    if (skinned) { this.si = []; this.sw = []; }
    this.m = new Matrix4(); this.stack = [];
    this.bone = [0, 0, 1];           // [suyak A, suyak B, A ning ulushi]
    this.vc = 0;
  }

  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
    this.stack.push(this.m.clone());
    _t.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? _s.set(...s) : _s.set(s, s, s));
    this.m.multiply(_t);
    return this;
  }
  pop() { this.m.copy(this.stack.pop()); return this; }
  at(x, y, z, ry, fn, s = 1, rx = 0, rz = 0) { this.push(x, y, z, ry, s, rx, rz); fn(this); this.pop(); return this; }

  /** o: { layer, glow, paint, flow } — qatlam raqami, nurlanish, bo'yaladigan qism, suv oqimi */
  vert(x, y, z, nx, ny, nz, c, u, v, o) {
    _v.set(x, y, z).applyMatrix4(this.m);
    _n.set(nx, ny, nz).transformDirection(this.m);
    this.p.push(_v.x, _v.y, _v.z);
    this.n.push(_n.x, _n.y, _n.z);
    this.c.push(c[0], c[1], c[2]);
    this.u.push(u, v);
    this.l.push(o?.layer || 0, Math.round((o?.glow || 0) * 255), o?.paint && o.paint !== 2 ? 255 : 0, o?.flow || o?.paint === 2 ? 255 : 0);
    // Shamol (0 — yo'q, 1 — daraxt, 2 — mato/bayroq, 3 — o't/qamish), yaltiroqlik, metall
    const sw = typeof o?.sway === 'function' ? o.sway(x, y, z) : (o?.sway || 0);
    this.f.push(Math.round(Math.max(0, Math.min(1, sw)) * 255), sw ? (o.swayType ?? 1) : 0, Math.round((o?.gloss || 0) * 255), Math.round((o?.metal || 0) * 255));
    if (this.skinned) {
      const [a, b, w] = this.bone;
      this.si.push(a, b, 0, 0); this.sw.push(w, 1 - w, 0, 0);
    }
    return this.vc++;
  }

  flipCheck() { return this.m.determinant() < 0; }
  tri(a, b, c) { if (this._flip) this.i.push(a, c, b); else this.i.push(a, b, c); }
  face(a, b, c, d) { this._flip = this.flipCheck(); this.tri(a, b, c); this.tri(a, c, d); }

  /** To'rt nuqtali yuza (soat miliga teskari). uv: [u0,v0,u1,v1] */
  quad(A, B, C, D, o = {}) {
    const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], ad = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let nx = ab[1] * ad[2] - ab[2] * ad[1], ny = ab[2] * ad[0] - ab[0] * ad[2], nz = ab[0] * ad[1] - ab[1] * ad[0];
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const c = rgb(o.c ?? 0xffffff), c2 = rgb(o.top ?? o.c ?? 0xffffff);
    let [u0, v0, u1, v1] = o.uv || [0, 0, 1, 1];
    if (o.tile) { u0 = v0 = 0; u1 = Math.hypot(...ab) / o.tile; v1 = Math.hypot(...ad) / (o.tileV || o.tile); }
    const a = this.vert(...A, nx, ny, nz, c, u0, v0, o), b = this.vert(...B, nx, ny, nz, c, u1, v0, o);
    const d = this.vert(...C, nx, ny, nz, c2, u1, v1, o), e = this.vert(...D, nx, ny, nz, c2, u0, v1, o);
    this.face(a, b, d, e);
    if (o.two) this.quad(B, A, D, C, { ...o, two: false, uv: o.tile ? undefined : [u1, v0, u0, v1] });
    return this;
  }

  /**
   * Quti: markazi (x, z), tagi y. o: c, top (ustki rang), side ('xz' ...), layer, tile (metr),
   * fit [gorizontal, vertikal takror], ao (tagini qoraytirish), skip ('b' tag, 't' ust, 'l','r','f','k')
   */
  box(x, y, z, w, h, d, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    const skip = o.skip ?? 'b';
    const segs = o.seg ? Math.max(1, Math.round(d / o.seg)) : 1;
    const base = rgb(o.c ?? 0xffffff), topC = rgb(o.top ?? o.c ?? 0xffffff);
    const fx = { paint: o.paint, sway: o.sway, swayType: o.swayType, gloss: o.gloss, metal: o.metal, flow: o.flow };
    const side = { layer: o.layer, glow: o.glow, ...fx };
    const cap = { layer: o.topLayer ?? (o.layerAll ? o.layer : 0), glow: o.topGlow ?? (o.layerAll || !o.layer ? o.glow : 0), ...fx, gloss: o.topGloss ?? o.gloss };
    // Tagini qoraytirish: soya burchaklarda yig'ilgandek ko'rinadi
    const bands = [];
    if (o.ao) {
      const cut = Math.min(o.aoH ?? 2.6, h * 0.45), k = 1 - o.ao;
      bands.push([y, y + cut, base.map((v) => v * k), base]);
      if (h - cut > 0.01) bands.push([y + cut, y + h, base, o.up ? rgb(o.up) : base]);
    } else bands.push([y, y + h, base, o.up ? rgb(o.up) : base]);
    const wall = (ax, az, bx, bz, nx, nz, len) => {
      for (const [ya, yb, ca, cb] of bands) {
        let u1, va, vb;
        if (o.fit) { u1 = o.fit[0]; va = (ya - y) / h * o.fit[1]; vb = (yb - y) / h * o.fit[1]; }
        else { const t = o.tile || 1; u1 = len / t; va = (ya - (o.v0 ?? y)) / (o.tileV || t); vb = (yb - (o.v0 ?? y)) / (o.tileV || t); }
        const n = nx ? segs : 1;
        for (let k = 0; k < n; k++) {
          const p = k / n, q = (k + 1) / n;
          const a = this.vert(ax + (bx - ax) * p, ya, az + (bz - az) * p, nx, 0, nz, ca, u1 * p, va, side);
          const b = this.vert(ax + (bx - ax) * q, ya, az + (bz - az) * q, nx, 0, nz, ca, u1 * q, va, side);
          const c = this.vert(ax + (bx - ax) * q, yb, az + (bz - az) * q, nx, 0, nz, cb, u1 * q, vb, side);
          const e = this.vert(ax + (bx - ax) * p, yb, az + (bz - az) * p, nx, 0, nz, cb, u1 * p, vb, side);
          this.face(a, b, c, e);
        }
      }
    };
    if (!skip.includes('f')) wall(x0, z1, x1, z1, 0, 1, w);
    if (!skip.includes('k')) wall(x1, z0, x0, z0, 0, -1, w);
    if (!skip.includes('r')) wall(x1, z1, x1, z0, 1, 0, d);
    if (!skip.includes('l')) wall(x0, z0, x0, z1, -1, 0, d);
    const flat = (yy, ny, col) => {
      const t = o.topTile || o.tile || 1;
      for (let k = 0; k < segs; k++) {
        const za = z1 + (z0 - z1) * (k / segs), zb = z1 + (z0 - z1) * ((k + 1) / segs);
        const va = (z1 - za) / t, vb = (z1 - zb) / t;
        const a = this.vert(x0, yy, za, 0, ny, 0, col, 0, va, cap), b = this.vert(x1, yy, za, 0, ny, 0, col, w / t, va, cap);
        const c = this.vert(x1, yy, zb, 0, ny, 0, col, w / t, vb, cap), e = this.vert(x0, yy, zb, 0, ny, 0, col, 0, vb, cap);
        if (ny > 0) this.face(a, b, c, e); else this.face(a, e, c, b);
      }
    };
    if (!skip.includes('t')) flat(y + h, 1, topC);
    if (!skip.includes('b')) flat(y, -1, base);
    return this;
  }

  /** Aylanma jism. pts: [[radius, balandlik, rang?], ...] pastdan tepaga */
  lathe(x, y, z, pts, seg = 12, o = {}) {
    const c0 = o.c ?? 0xffffff, ribs = o.ribs || 0, amp = o.ribAmp ?? 0.06;
    const rows = [];
    const a0 = o.arc?.[0] ?? 0, a1 = o.arc?.[1] ?? Math.PI * 2;
    let len = 0;
    for (let k = 0; k < pts.length; k++) {
      const [r, h, col] = pts[k];
      const pr = pts[Math.max(0, k - 1)], nx = pts[Math.min(pts.length - 1, k + 1)];
      let dr = nx[0] - pr[0], dh = nx[1] - pr[1];
      if (o.hard && k > 0) { dr = r - pts[k - 1][0]; dh = h - pts[k - 1][1]; }
      const L = Math.hypot(dr, dh) || 1, nr = dh / L, ny = -dr / L;
      if (k) len += Math.hypot(r - pts[k - 1][0], h - pts[k - 1][1]);
      const cc = rgb(col ?? c0), row = [];
      for (let i = 0; i <= seg; i++) {
        const t = a0 + (a1 - a0) * (i / seg);
        const rr = ribs ? r * (1 - amp + amp * Math.abs(Math.cos(t * ribs / 2)) * 2) : r;
        const shade = ribs ? 0.8 + 0.2 * Math.abs(Math.cos(t * ribs / 2)) : 1;
        row.push(this.vert(x + Math.sin(t) * rr, y + h, z + Math.cos(t) * rr, Math.sin(t) * nr, ny, Math.cos(t) * nr,
          shade === 1 ? cc : cc.map((v) => v * shade), i / seg * (o.repU || 1), o.repV ? len / o.repV : k / (pts.length - 1), o));
      }
      rows.push(row);
    }
    for (let k = 1; k < rows.length; k++) for (let i = 0; i < seg; i++) this.face(rows[k - 1][i], rows[k - 1][i + 1], rows[k][i + 1], rows[k][i]);
    return this;
  }

  cyl(x, y, z, r0, r1, h, seg = 8, o = {}) {
    this.lathe(x, y, z, [[r0, 0], [r1, h]], seg, o);
    if (o.cap !== false && r1 > 0.001) this.disc(x, y + h, z, r1, seg, { ...o, c: o.top ?? o.c, layer: 0 });
    return this;
  }

  disc(x, y, z, r, seg = 12, o = {}) {
    const c = rgb(o.c ?? 0xffffff), ny = o.down ? -1 : 1;
    const m = this.vert(x, y, z, 0, ny, 0, c, 0.5, 0.5, o), ring = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2; ring.push(this.vert(x + Math.sin(t) * r, y, z + Math.cos(t) * r, 0, ny, 0, c, 0.5 + Math.sin(t) / 2, 0.5 - Math.cos(t) / 2, o)); }
    this._flip = this.flipCheck();
    for (let i = 0; i < seg; i++) if (ny > 0) this.tri(m, ring[i], ring[i + 1]); else this.tri(m, ring[i + 1], ring[i]);
    return this;
  }

  /** Ellipsoid. o.c pastki, o.top ustki rang */
  ball(x, y, z, rx, ry = rx, rz = rx, o = {}) {
    const seg = o.seg || 10, rows = o.rows || Math.max(4, Math.round(seg * 0.6));
    const cb = rgb(o.c ?? 0xffffff), ct = rgb(o.top ?? o.c ?? 0xffffff), grid = [];
    for (let k = 0; k <= rows; k++) {
      const a = -Math.PI / 2 + Math.PI * k / rows, ca = Math.cos(a), sa = Math.sin(a), row = [];
      const t = (sa + 1) / 2, col = [0, 1, 2].map((j) => cb[j] + (ct[j] - cb[j]) * t);
      for (let i = 0; i <= seg; i++) {
        const b = i / seg * Math.PI * 2, nx = Math.sin(b) * ca, nz = Math.cos(b) * ca;
        const w = o.warp ? o.warp(nx, sa, nz) : 1;
        const L = Math.hypot(nx / rx, sa / ry, nz / rz) || 1;
        const cc = o.stripe && (Math.floor(i / seg * o.stripe[0]) % 2) ? rgb(o.stripe[1]) : col;
        row.push(this.vert(x + nx * rx * w, y + sa * ry * w, z + nz * rz * w, nx / rx / L, sa / ry / L, nz / rz / L, cc, i / seg * (o.repU || 1), t * (o.repV || 1), o));
      }
      grid.push(row);
    }
    for (let k = 1; k <= rows; k++) for (let i = 0; i < seg; i++) {
      this._flip = this.flipCheck();
      if (k > 1) this.tri(grid[k - 1][i], grid[k - 1][i + 1], grid[k][i + 1]);
      if (k < rows) this.tri(grid[k - 1][i], grid[k][i + 1], grid[k][i]);
    }
    return this;
  }

  /** Kesimlar ketma-ketligidan silliq jism (tana, oyoq-qo'l). ring: {x,y,z,rx,rz,c,bone,tilt} */
  loft(rings, seg = 10, o = {}) {
    const rows = [];
    rings.forEach((g, k) => {
      const a = rings[Math.max(0, k - 1)], b = rings[Math.min(rings.length - 1, k + 1)];
      const dy = Math.max(1e-4, Math.abs(b.y - a.y)), up = Math.sign(b.y - a.y) || 1;
      const sx = (b.rx - a.rx) / dy, sz = ((b.rz ?? b.rx) - (a.rz ?? a.rx)) / dy;
      if (g.bone) this.bone = g.bone;
      const cc = rgb(g.c ?? o.c ?? 0xffffff), row = [], rz = g.rz ?? g.rx, e = g.sq ?? o.sq ?? 1;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
        const px = Math.sign(s) * Math.abs(s) ** e, pz = Math.sign(c) * Math.abs(c) ** e;     // e<1: burchakliroq kesim
        const nx = s / g.rx, nz = c / rz, L = Math.hypot(nx, nz) || 1;
        const slope = Math.hypot(s * sx, c * sz) * Math.sign(s * s * sx + c * c * sz);
        const ny = -slope, M = Math.hypot(1, ny);
        const col = o.shade ? cc.map((v) => v * o.shade(s, c, k)) : cc;
        row.push(this.vert(g.x + px * g.rx, g.y, (g.z || 0) + pz * rz, nx / L / M, ny * up / M, nz / L / M, col, i / seg * (o.repU || 1), (o.vMap ? o.vMap(k) : k / (rings.length - 1)) * (o.repV || 1), o));
      }
      rows.push({ row, up });
    });
    for (let k = 1; k < rows.length; k++) for (let i = 0; i < seg; i++) {
      if (o.open && Math.abs((i + 0.5) / seg * Math.PI * 2 - Math.PI) < o.open) continue;   // old tomoni ochiq (chopon)
      const A = rows[k - 1].row, B = rows[k].row;
      if (rings[k].y >= rings[k - 1].y) this.face(A[i], A[i + 1], B[i + 1], B[i]); else this.face(A[i + 1], A[i], B[i], B[i + 1]);
    }
    return this;
  }

  /** Kesim (x,y) bo'yicha z o'qi bo'ylab cho'zilgan jism: poyezd korpusi, tom, rels */
  extrude(profile, z0, z1, o = {}) {
    const segs = o.seg ? Math.max(1, Math.round((z1 - z0) / o.seg)) : 1;
    const n = profile.length, closed = o.closed !== false;
    let len = 0; const L = [0];
    for (let i = 1; i <= n; i++) { const a = profile[i - 1], b = profile[i % n]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); L.push(len); }
    const m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const a = profile[i], b = profile[(i + 1) % n];
      const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1;
      const nx = dy / q, ny = -dx / q;
      const na = o.smooth ? edgeNormal(profile, i, closed) : [nx, ny], nb = o.smooth ? edgeNormal(profile, (i + 1) % n, closed) : [nx, ny];
      const op = o.style ? { ...o, ...o.style(i, a, b) } : o;
      const ca = rgb(a[2] ?? op.c ?? 0xffffff), cb = rgb(b[2] ?? op.c ?? 0xffffff);
      const vA = op.vFit ? op.vFit(a) : L[i] / (op.tile || 1), vB = op.vFit ? op.vFit(b) : L[i + 1] / (op.tile || 1);
      for (let k = 0; k < segs; k++) {
        const za = z1 + (z0 - z1) * (k / segs), zb = z1 + (z0 - z1) * ((k + 1) / segs);
        const ua = op.uRep ? k / segs * op.uRep : (z1 - za) / (op.tile || 1), ub = op.uRep ? (k + 1) / segs * op.uRep : (z1 - zb) / (op.tile || 1);
        const p = this.vert(a[0], a[1], za, na[0], na[1], 0, ca, ua, vA, op), r = this.vert(a[0], a[1], zb, na[0], na[1], 0, ca, ub, vA, op);
        const s = this.vert(b[0], b[1], zb, nb[0], nb[1], 0, cb, ub, vB, op), t = this.vert(b[0], b[1], za, nb[0], nb[1], 0, cb, ua, vB, op);
        this.face(p, r, s, t);
      }
    }
    if (o.caps !== false && closed) {
      for (const [z, nz] of [[z1, 1], [z0, -1]]) {
        const c = rgb(o.capC ?? o.c ?? 0xffffff), ids = profile.map((a) => this.vert(a[0], a[1], z, 0, 0, nz, c, 0, 0, { ...o, layer: 0 }));
        this._flip = this.flipCheck();
        for (let i = 1; i < n - 1; i++) if (nz > 0) this.tri(ids[0], ids[i], ids[i + 1]); else this.tri(ids[0], ids[i + 1], ids[i]);
      }
    }
    return this;
  }

  /**
   * Arkli devor: w×h to'rtburchak, ichida ow×oh nayzasimon ochiqlik. d — qalinligi.
   * o.back — ochiqlik orqasida devor (tokcha), o.front — old yuzaning naqshi.
   */
  arch(x, y, z, w, h, ow, oh, d, o = {}) {
    const N = o.n || 6, rise = Math.min(oh * 0.55, ow * 0.62), spring = oh - rise;
    const curve = [];
    for (let i = -N; i <= N; i++) { const a = Math.abs(i) / N, e = Math.sin(a * Math.PI / 2); curve.push([Math.sign(i) * e * ow / 2, spring + rise * archCurve(e)]); }
    const F = { c: o.c, layer: o.layer, glow: o.glow, gloss: o.gloss }, t = o.tile || 1;
    const uv = (px, py) => [(px + w / 2) / t, py / (o.tileV || t)];
    const side = (zz, nz) => {
      const cc = rgb(o.c ?? 0xffffff), dk = cc.map((v) => v * (o.ao ? 1 - o.ao : 1));
      const poly = (pts) => {
        const id = pts.map(([px, py]) => this.vert(x + px, y + py, zz, 0, 0, nz, py <= 0.01 ? dk : cc, ...uv(px, py), F));
        if (nz > 0) this.face(...id); else this.face(id[0], id[3], id[2], id[1]);
      };
      poly([[-w / 2, 0], [-ow / 2, 0], [-ow / 2, spring], [-w / 2, spring]]);
      poly([[ow / 2, 0], [w / 2, 0], [w / 2, spring], [ow / 2, spring]]);
      poly([[-w / 2, spring], [-ow / 2, spring], [-ow / 2, h], [-w / 2, h]]);
      poly([[ow / 2, spring], [w / 2, spring], [w / 2, h], [ow / 2, h]]);
      for (let i = 1; i < curve.length; i++) poly([curve[i - 1], curve[i], [curve[i][0], h], [curve[i - 1][0], h]]);
    };
    side(z + d / 2, 1);
    if (!o.noBack) side(z - d / 2, -1);
    const inner = o.inner ?? o.c, back = z - (o.depth ?? d) + d / 2;
    const path = [[-ow / 2, 0], ...curve, [ow / 2, 0]];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      this.quad([x + a[0], y + a[1], back], [x + b[0], y + b[1], back], [x + b[0], y + b[1], z + d / 2], [x + a[0], y + a[1], z + d / 2], { c: mixHex(inner ?? 0xffffff, 0x000000, o.innerLayer ? 0.1 : 0.25), layer: o.innerLayer, tile: o.innerLayer ? (o.innerTile || 1.6) : undefined, gloss: o.gloss });
    }
    if (o.back !== undefined) {
      const c = rgb(o.back), B = { layer: o.backLayer, glow: o.backGlow }, bt = o.backTile || t;
      const mid = this.vert(x, y + spring * 0.6, back, 0, 0, 1, c, 0, spring * 0.6 / bt, B);
      const ids = path.map(([px, py]) => this.vert(x + px, y + py, back, 0, 0, 1, c, px / bt, py / bt, B));
      this._flip = this.flipCheck();
      for (let i = 1; i < ids.length; i++) this.tri(mid, ids[i], ids[i - 1]);
      this.tri(mid, ids[0], ids[ids.length - 1]);
    }
    if (!o.noTop) this.quad([x - w / 2, y + h, z + d / 2], [x + w / 2, y + h, z + d / 2], [x + w / 2, y + h, z - d / 2], [x - w / 2, y + h, z - d / 2], { c: o.topC ?? o.c });
    if (!o.noSides) {
      this.quad([x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y + h, z - d / 2], [x + w / 2, y + h, z + d / 2], { c: o.c });
      this.quad([x - w / 2, y, z - d / 2], [x - w / 2, y, z + d / 2], [x - w / 2, y + h, z + d / 2], [x - w / 2, y + h, z - d / 2], { c: o.c });
    }
    return this;
  }

  /** Nuqtalar bo'ylab quvur / arqon */
  tube(points, r, seg = 5, o = {}) {
    const c = rgb(o.c ?? 0xffffff); let prev = null;
    const T = new Vector3(), A = new Vector3(), B = new Vector3(), U = new Vector3();
    points.forEach((pt, k) => {
      const a = points[Math.max(0, k - 1)], b = points[Math.min(points.length - 1, k + 1)];
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      U.set(0, 1, 0); if (Math.abs(T.y) > 0.9) U.set(1, 0, 0);
      A.crossVectors(U, T).normalize(); B.crossVectors(T, A);
      const rr = Array.isArray(r) ? r[k] : r, row = [];
      if (o.bones) this.bone = o.bones[k];
      for (let i = 0; i <= seg; i++) {
        const t = i / seg * Math.PI * 2, x = Math.cos(t), y = Math.sin(t);
        const nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y;
        row.push(this.vert(pt[0] + nx * rr, pt[1] + ny * rr, pt[2] + nz * rr, nx, ny, nz, o.colors ? rgb(o.colors[k]) : c, i / seg, k, o));
      }
      if (prev) for (let i = 0; i < seg; i++) this.face(prev[i], prev[i + 1], row[i + 1], row[i]);
      prev = row;
    });
    return this;
  }

  /**
   * Bo'laklarga bo'lingan yupqa yuza (bayroq, mato, gilam). A→B pastki qirra, D→C ustki qirra.
   * w(u, v) — shamol og'irligi (0 — mahkam, 1 — erkin uchi). uv: [u0, v0, u1, v1]
   */
  sheet(A, B, C, D, nu, nv, o = {}, w = null) {
    const [u0, v0, u1, v1] = o.uv || [0, 0, 1, 1], ids = [];
    const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], ad = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let nx = ab[1] * ad[2] - ab[2] * ad[1], ny = ab[2] * ad[0] - ab[0] * ad[2], nz = ab[0] * ad[1] - ab[1] * ad[0];
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    for (const side of o.two === false ? [1] : [1, -1]) {
      const grid = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, lo = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u], hi = [D[0] + (C[0] - D[0]) * u, D[1] + (C[1] - D[1]) * u, D[2] + (C[2] - D[2]) * u];
        const p = [lo[0] + (hi[0] - lo[0]) * v, lo[1] + (hi[1] - lo[1]) * v, lo[2] + (hi[2] - lo[2]) * v];
        const c = rgb(v > 0.5 ? (o.top ?? o.c ?? 0xffffff) : (o.c ?? 0xffffff));
        grid.push(this.vert(p[0], p[1], p[2], nx * side, ny * side, nz * side, c, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, { ...o, sway: w ? w(u, v) : 0, swayType: o.swayType ?? 2 }));
      }
      this._flip = this.flipCheck();
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
        if (side > 0) { this.tri(grid[a], grid[b], grid[c]); this.tri(grid[a], grid[c], grid[d]); } else { this.tri(grid[a], grid[c], grid[b]); this.tri(grid[a], grid[d], grid[c]); }
      }
      ids.push(grid);
    }
    return this;
  }

  /**
   * Aholi uchun joy: x, z — bo'lak ichidagi joy; o: { y, ry, mode, walk: [z0, z1] yoki walkTo: [x1, z1], greet,
   * act — ish (sit, vend, farm, build, carry, play, chef, police), group/idx — suhbat guruhi va undagi o'rni,
   * goods — rasta mahsuloti, spare — qo'shimcha o'rindiq, who — aynan shu odam (masalan, 'tradWoman') }.
   * Kim turishi va nima qilishini logic/residents.js tanlaydi.
   * O'tiriladigan joyda (act: 'sit') y — o'rindiq usti, x/z — o'rindiq markazi, ry — o'tirgan odam qaraydigan tomon.
   */
  npc(x, z, o = {}) {
    const p = new Vector3(x, o.y ?? 0, z).applyMatrix4(this.m), e = this.m.elements, yaw = Math.atan2(e[8], e[10]);
    let walk = null;
    if (o.walk) { const q = new Vector3(x, o.y ?? 0, o.walk[1]).applyMatrix4(this.m); walk = [p.x, p.z, q.x, q.z]; }
    else if (o.walkTo) { const q = new Vector3(o.walkTo[0], o.y ?? 0, o.walkTo[1]).applyMatrix4(this.m); walk = [p.x, p.z, q.x, q.z]; }
    this.npcs.push({
      x: p.x, y: p.y, z: p.z, ry: yaw + (o.ry ?? 0), mode: o.mode ?? (walk ? 1 : 0), walk, greet: !!o.greet,
      act: o.act ?? null, group: o.group ?? null, idx: o.idx ?? null, goods: o.goods ?? null, spare: !!o.spare, who: o.who ?? null,
      seed: (((this.npcs.length * 0.618 + p.x * 0.131 - p.z * 0.073) % 1) + 1) % 1,
    });
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry(), N = this.vc;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const n = new Int8Array(N * 4), c = new Uint16Array(N * 4);
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 3; k++) {
        n[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, this.n[i * 3 + k])) * 127);
        c[i * 4 + k] = Math.round(Math.max(0, Math.min(1, this.c[i * 3 + k])) * 65535);
      }
      c[i * 4 + 3] = 65535;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('aLG', new THREE.BufferAttribute(new Uint8Array(this.l), 4));
    g.setAttribute('aFx', new THREE.BufferAttribute(new Uint8Array(this.f), 4));
    if (this.skinned) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.si), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(this.sw), 4));
    }
    g.setIndex(new THREE.BufferAttribute(N > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    this.p = this.n = this.c = this.u = this.l = this.f = this.i = null;
    return g;
  }
}

function edgeNormal(pr, i, closed) {
  const n = pr.length;
  const a = closed ? pr[(i - 1 + n) % n] : pr[Math.max(0, i - 1)], b = closed ? pr[(i + 1) % n] : pr[Math.min(n - 1, i + 1)];
  const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1;
  return [dy / q, -dx / q];
}
