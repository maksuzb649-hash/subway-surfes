/**
 * Aholi joylarini bo'lak geometriyasi bilan tekshirish: odam daraxt, chiroq ustuni, devor, mashina yoki boshqa
 * narsa ichida turib qolmasin, yo'li biror narsani kesib o'tmasin va oyog'i ostida yer bo'lsin (havoda yoki
 * ariq ustida osilib turmasin). Bo'lak tayyorlanayotganda bir marta ishlaydi. DOM va three.js'siz — Node'da testlanadi.
 *
 * meshes — [{ p: joylar (x,y,z ketma-ket), i: uchburchak indekslari }], spots — Builder.npc yozuvlari.
 * Natija: yangi ro'yxat — to'sqinlik qilinganlar olib tashlangan, qolganlar aynan yer sathiga qo'yilgan (y), yo'li
 * to'silgan yuruvchilarning yo'li qisqartirilgan yoki ular joyida turadigan qilingan. O'tiriladigan joylar (act: 'sit')
 * tekshirilmaydi: o'rindiq ataylab ostida.
 */

const CELL = 1;            // panjara katagi (m)
const R = 0.2;             // odam tanasining yarim eni (m)
const BODY = [0.45, 1.45]; // tananing oyoqdan balandligi: tizzadan boshgacha (bordyur, maysa, past gulzor hisobga olinmaydi)
const LOW = { farm: 1.0 }; // dalada: g'o'za va ekin orasida turadi — faqat beldan yuqorisi tekshiriladi
const DOWN = 0.35, UP = 0.45; // mo'ljaldagi sathdan shuncha past yoki baland yerga "tushadi" (yo'lka, dala, maydon)
const NUDGE = [0, 0.35, -0.35, 0.7, -0.7]; // to'silgan joyni yon tomonga surish (m)
const SEP = 0.6;           // joyida turgan ikki odam orasidagi eng kichik masofa (m)
const LANE = 5.1;          // yugurish yo'laklari chegarasi: odam |x| < 5,1 m ga chiqmaydi
const STEP = 0.8;          // yuruvchi yo'lini shu oraliqda tekshiramiz
const MIN_WALK = 2.5;      // bundan qisqa yo'l qolsa, odam joyida turadi

/** Uchburchak va o'qqa parallel quti kesishadimi (Akenine-Möller ajratuvchi o'q usuli). c — markaz, h — yarim o'lcham */
export function triBox(c, h, t) {
  const v = [t[0] - c[0], t[1] - c[1], t[2] - c[2], t[3] - c[0], t[4] - c[1], t[5] - c[2], t[6] - c[0], t[7] - c[1], t[8] - c[2]];
  for (let k = 0; k < 3; k++) {
    const a = v[k], b = v[k + 3], d = v[k + 6];
    if (Math.min(a, b, d) > h[k] || Math.max(a, b, d) < -h[k]) return false;
  }
  const e = [v[3] - v[0], v[4] - v[1], v[5] - v[2], v[6] - v[3], v[7] - v[4], v[8] - v[5], v[0] - v[6], v[1] - v[7], v[2] - v[8]];
  for (let i = 0; i < 3; i++) {
    const ex = e[i * 3], ey = e[i * 3 + 1], ez = e[i * 3 + 2];
    // o'q = qirra × quti o'qi (x, y, z)
    for (let j = 0; j < 3; j++) {
      const ax = j === 0 ? 0 : j === 1 ? ez : -ey, ay = j === 0 ? -ez : j === 1 ? 0 : ex, az = j === 0 ? ey : j === 1 ? -ex : 0;
      const p0 = ax * v[0] + ay * v[1] + az * v[2], p1 = ax * v[3] + ay * v[4] + az * v[5], p2 = ax * v[6] + ay * v[7] + az * v[8];
      const r = h[0] * Math.abs(ax) + h[1] * Math.abs(ay) + h[2] * Math.abs(az);
      if (Math.min(p0, p1, p2) > r + 1e-9 || Math.max(p0, p1, p2) < -r - 1e-9) return false;
    }
  }
  const nx = e[1] * e[5] - e[2] * e[4], ny = e[2] * e[3] - e[0] * e[5], nz = e[0] * e[4] - e[1] * e[3];
  const r = h[0] * Math.abs(nx) + h[1] * Math.abs(ny) + h[2] * Math.abs(nz), s = nx * v[0] + ny * v[1] + nz * v[2];
  return Math.abs(s) <= r;
}

/** Panjara: faqat odamlar turgan kataklar uchun, shu kataklarga tegadigan uchburchaklar ro'yxati */
function grid(meshes, cells, y0, y1) {
  const tri = [], keys = [...cells.keys()];
  for (const m of meshes) {
    const p = m.p, idx = m.i;
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
      const minY = Math.min(p[a + 1], p[b + 1], p[c + 1]), maxY = Math.max(p[a + 1], p[b + 1], p[c + 1]);
      if (minY > y1 || maxY < y0) continue;
      const minX = Math.min(p[a], p[b], p[c]), maxX = Math.max(p[a], p[b], p[c]), minZ = Math.min(p[a + 2], p[b + 2], p[c + 2]), maxZ = Math.max(p[a + 2], p[b + 2], p[c + 2]);
      const cx0 = Math.floor(minX / CELL), cx1 = Math.floor(maxX / CELL), cz0 = Math.floor(minZ / CELL), cz1 = Math.floor(maxZ / CELL);
      let id = -1;
      const add = (list) => { if (id < 0) { id = tri.length; tri.push([p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]]); } list.push(id); };
      if ((cx1 - cx0 + 1) * (cz1 - cz0 + 1) <= 24) {
        for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) { const list = cells.get(cx * 4096 + cz); if (list) add(list); }
      } else {
        for (const key of keys) {
          const cx = Math.round(key / 4096), cz = key - cx * 4096;
          if (cx >= cx0 && cx <= cx1 && cz >= cz0 && cz <= cz1) add(cells.get(key));
        }
      }
    }
  }
  return tri;
}

export function freeSpots(spots, meshes) {
  if (!spots.length) return [];
  // har joy uchun tekshiriladigan nuqtalar (yuruvchida — yo'l bo'ylab)
  const plan = spots.map((p) => {
    if (p.act === 'sit') return null;
    if (!p.walk) return [[p.x, p.y, p.z]];
    const [ax, az, bx, bz] = p.walk, len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / STEP)), pts = [];
    for (let k = 0; k <= n; k++) pts.push([ax + (bx - ax) * k / n, p.y, az + (bz - az) * k / n]);
    return pts;
  });
  const cells = new Map(); let y0 = Infinity, y1 = -Infinity;
  const key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  for (const pts of plan) if (pts) for (const [x, y, z] of pts) {
    for (const dx of [-R, R]) for (const dz of [-R, R]) { const k = key(x + dx, z + dz); if (!cells.has(k)) cells.set(k, []); }
    y0 = Math.min(y0, y - DOWN - 0.05); y1 = Math.max(y1, y + UP + BODY[1]);
  }
  if (!cells.size) return spots.slice();
  const tri = grid(meshes, cells, y0, y1), seen = new Int32Array(tri.length).fill(-1);
  let stamp = 0;
  const near = (x, z, fn) => {
    stamp++;
    for (const dx of [-R, R]) for (const dz of [-R, R]) {
      for (const id of cells.get(key(x + dx, z + dz)) || []) { if (seen[id] === stamp) continue; seen[id] = stamp; if (fn(tri[id])) return true; }
    }
    return false;
  };
  const blocked = (x, y, z, lo) => {
    const c = [x, y + (lo + BODY[1]) / 2, z], h = [R, (BODY[1] - lo) / 2, R];
    return near(x, z, (t) => triBox(c, h, t));
  };
  // oyoq ostidagi yuqoriga qaragan yuzalar (yer, yo'lka, maydon, ko'prik) balandligi: mo'ljaldagi sathga yaqinlari birinchi
  const floors = (x, y, z) => {
    const out = [];
    near(x, z, (t) => {
      const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], wx = t[6] - t[0], wy = t[7] - t[1], wz = t[8] - t[2];
      const d = ux * wz - uz * wx;                       // yuqoridan qaraganda uchburchak yuzasi (ikkilangan)
      if (Math.abs(d) < 1e-9) return false;
      const px = x - t[0], pz = z - t[2], s = (px * wz - pz * wx) / d, q = (ux * pz - uz * px) / d;
      if (s < -1e-4 || q < -1e-4 || s + q > 1 + 1e-4) return false;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (Math.abs(ny) < 0.5 * Math.hypot(nx, ny, nz)) return false;   // tik devor yoki qiya tom emas
      const hy = t[1] + s * uy + q * wy;
      if (hy > y - DOWN && hy < y + UP) out.push(hy);
      return false;
    });
    return out.sort((a, b) => Math.abs(a - y) - Math.abs(b - y));
  };
  // turish mumkin bo'lgan sath (oyoq ostida yer bor, tanasi hech narsaga tegmaydi) yoki null
  const stand = (x, y, z, lo) => {
    for (const h of floors(x, y, z)) if (!blocked(x, h, z, lo)) return Math.abs(h - y) < 1e-3 ? y : h;   // float32 xatosi sathni o'zgartirmasin
    return null;
  };
  const out = [], still = [];
  // joyida turganlar bir-birining ichiga kirmasin (suhbat guruhidagilar ~1,2 m, o'rindiqdagilar ~0,9 m oraliqda)
  const crowded = (x, z) => still.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < SEP * SEP);
  spots.forEach((p, n) => {
    const pts = plan[n];
    if (!pts) { out.push(p); still.push([p.x, p.z]); return; }
    const lo = LOW[p.act] ?? BODY[0];
    if (!p.walk) {
      // to'sqinlik bo'lsa, yon tomonga (qarab turgan tomoniga ko'ndalang) biroz surib ko'riladi; yo'laklarga chiqmaydi
      const tx = Math.cos(p.ry || 0), tz = -Math.sin(p.ry || 0);
      for (const k of NUDGE) {
        const x = p.x + tx * k, z = p.z + tz * k;
        if (Math.abs(x) < LANE || crowded(x, z)) continue;
        const y = stand(x, p.y, z, lo);
        if (y !== null) { out.push(k === 0 && y === p.y ? p : { ...p, x, y, z }); still.push([x, z]); return; }
      }
      return;
    }
    const y = stand(pts[0][0], p.y, pts[0][2], lo);
    if (y === null) return;
    // yo'l: boshidan qancha qismi ochiq va bir tekis bo'lsa, shuncha yuradi
    let k = 1;
    while (k < pts.length) { const h = stand(pts[k][0], y, pts[k][2], lo); if (h === null || Math.abs(h - y) > 0.12) break; k++; }
    if (k === pts.length) { out.push({ ...p, y }); return; }
    const [ax, az] = p.walk, [ex, , ez] = pts[k - 1];
    if (Math.hypot(ex - ax, ez - az) >= MIN_WALK) out.push({ ...p, y, walk: [ax, az, ex, ez] });
    else out.push({ ...p, y, walk: null, mode: 0, act: null });
  });
  return out;
}

/**
 * Bo'lak geometriyasi (hali yig'ilmagan Builder massivlari ham bo'ladi): yangi buyum yoki odam qo'yishdan oldin joy
 * bo'shligini va ostida yer borligini tekshirish uchun. Uchburchaklar 2 m li kataklarga bo'lib qo'yiladi (yo'l chetidagi
 * |x| ≤ 32 m, yer sathiga yaqin qismi) — so'rov faqat yaqin kataklarni ko'radi.
 */
const G = 2, GX = 32, GZ0 = -46, GZ1 = 6, NX = (2 * GX) / G, NZ = (GZ1 - GZ0) / G;
export class Solid {
  constructor(meshes, y0 = -3, y1 = 5) {
    let n = 0; for (const m of meshes) n += Math.floor(m.i.length / 3);
    this.t = new Float32Array(n * 9); this.bb = new Float32Array(n * 6); this.n = n;
    this.cells = Array.from({ length: NX * NZ }, () => []); this.seen = new Int32Array(n); this.stamp = 0;
    let k = 0;
    for (const m of meshes) {
      const p = m.p, idx = m.i;
      for (let j = 0; j + 2 < idx.length; j += 3, k++) {
        const T = this.t, o = k * 9, B = this.bb, q = k * 6;
        for (let v = 0; v < 3; v++) { const a = idx[j + v] * 3; T[o + v * 3] = p[a]; T[o + v * 3 + 1] = p[a + 1]; T[o + v * 3 + 2] = p[a + 2]; }
        B[q] = Math.min(T[o], T[o + 3], T[o + 6]); B[q + 1] = Math.max(T[o], T[o + 3], T[o + 6]);
        B[q + 2] = Math.min(T[o + 1], T[o + 4], T[o + 7]); B[q + 3] = Math.max(T[o + 1], T[o + 4], T[o + 7]);
        B[q + 4] = Math.min(T[o + 2], T[o + 5], T[o + 8]); B[q + 5] = Math.max(T[o + 2], T[o + 5], T[o + 8]);
        if (B[q + 2] > y1 || B[q + 3] < y0 || B[q] > GX || B[q + 1] < -GX || B[q + 4] > GZ1 || B[q + 5] < GZ0) continue;
        const [cx0, cx1, cz0, cz1] = this.range(B[q], B[q + 1], B[q + 4], B[q + 5]);
        for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) this.cells[cx * NZ + cz].push(k);
      }
    }
    this.boxes = [];       // keyin qo'shilgan buyumlar va odamlar egallagan joylar
  }
  range(x0, x1, z0, z1) {
    const c = (v, a, n) => Math.max(0, Math.min(n - 1, Math.floor((v - a) / G)));
    return [c(x0, -GX, NX), c(x1, -GX, NX), c(z0, GZ0, NZ), c(z1, GZ0, NZ)];
  }
  /** Qutiga (x0..x1, z0..z1) yaqin uchburchaklar: fn(k) true qaytarsa to'xtaydi */
  each(x0, x1, z0, z1, fn) {
    const [cx0, cx1, cz0, cz1] = this.range(x0, x1, z0, z1), st = ++this.stamp, seen = this.seen;
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      for (const k of this.cells[cx * NZ + cz]) { if (seen[k] === st) continue; seen[k] = st; if (fn(k)) return true; }
    }
    return false;
  }
  /** Quti (markaz c, yarim o'lcham h) biror narsaga tegadimi */
  hits(c, h) {
    for (const q of this.boxes) if (Math.abs(q[0] - c[0]) < q[3] + h[0] && Math.abs(q[1] - c[1]) < q[4] + h[1] && Math.abs(q[2] - c[2]) < q[5] + h[2]) return true;
    const B = this.bb, T = this.t, tri = new Array(9);
    return this.each(c[0] - h[0], c[0] + h[0], c[2] - h[2], c[2] + h[2], (k) => {
      const o = k * 6;
      if (B[o] > c[0] + h[0] || B[o + 1] < c[0] - h[0] || B[o + 2] > c[1] + h[1] || B[o + 3] < c[1] - h[1] || B[o + 4] > c[2] + h[2] || B[o + 5] < c[2] - h[2]) return false;
      for (let v = 0; v < 9; v++) tri[v] = T[k * 9 + v];
      return triBox(c, h, tri);
    });
  }
  /** (x, z) nuqtadagi eng baland "yer" (gorizontal yuza) — lo..hi oralig'ida, yo'q bo'lsa null */
  floor(x, z, lo, hi) {
    const B = this.bb, T = this.t; let best = null;
    this.each(x, x, z, z, (k) => {
      const o = k * 6;
      if (B[o] > x || B[o + 1] < x || B[o + 4] > z || B[o + 5] < z || B[o + 3] < lo || B[o + 2] > hi) return false;
      const t = k * 9, ux = T[t + 3] - T[t], uy = T[t + 4] - T[t + 1], uz = T[t + 5] - T[t + 2], wx = T[t + 6] - T[t], wy = T[t + 7] - T[t + 1], wz = T[t + 8] - T[t + 2];
      const d = ux * wz - uz * wx; if (Math.abs(d) < 1e-9) return false;
      const px = x - T[t], pz = z - T[t + 2], s = (px * wz - pz * wx) / d, q = (ux * pz - uz * px) / d;
      if (s < -1e-4 || q < -1e-4 || s + q > 1 + 1e-4) return false;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (Math.abs(ny) < 0.85 * Math.hypot(nx, ny, nz)) return false;
      const hy = T[t + 1] + s * uy + q * wy;
      if (hy >= lo && hy <= hi && (best === null || hy > best)) best = hy;
      return false;
    });
    return best;
  }
  /** Joyni band qilish (keyingi tekshiruvlar uchun) */
  take(c, h) { this.boxes.push([c[0], c[1], c[2], h[0], h[1], h[2]]); }
}
