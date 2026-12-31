import {
  PHYS as P, KINDS, SKINS, LANE_X, CAR_LEN, ROOF_Y, RAMP_LEN, POWERS, PICK_TYPES, LIGHTNING,
  GEN_AHEAD, KEEP_BEHIND, speedAt, diffAt, lerp, clamp, powerTime, REGION_SKINS,
} from '../config.js';
import { zoneAt, nextMetroStart } from './zones.js';

/**
 * Cheksiz yo'l generatori.
 *
 * Asosiy qoida: har doim o'tib bo'ladigan yo'l qoladi. Buning uchun avval "xavfsiz yo'l"
 * chiziladi, to'siqlar esa faqat uning atrofiga qo'yiladi. Ikki to'siq orasida o'yinchi
 * ulgurishi uchun tezlikka mos masofa saqlanadi.
 */
export class Track {
  constructor(rng, { tutorial = false, jetLevel = 0, regions = null } = {}) {
    this.regions = regions;
    this.rng = rng;
    this.jetLevel = jetLevel;
    this.obs = [];
    this.coins = [];
    this.picks = [];
    this.free = [0, 0, 0];        // har yo'lakda shu nuqtadan boshlab joy bo'sh
    this.nextId = 1;
    this.cursor = 46;
    this.pathLane = 1;
    this.nextPower = 120;
    this.last = '';
    this.hints = [];
    if (tutorial) this.buildTutorial();
  }

  // ---------- Yordamchilar ----------

  gap(s, k = 1) { return speedAt(s) * lerp(1.2, 0.84, diffAt(s)) * k; }

  skin(kind, s) {
    const set = SKINS[kind];
    if (!set) return kind;
    // Tasodifiy son har doim bittadan olinadi: viloyat qaysi bo'lishidan qat'i nazar yo'l bir xil chiqadi
    const biome = zoneAt(s).biome, reg = this.regions && biome !== 'metro' ? REGION_SKINS[this.regions.key(this.regions.at(s))] : null;
    return this.rng.pick(set.any || reg?.[kind] || set[biome]);
  }

  add(kind, lane, s, extra) {
    const K = KINDS[kind];
    const o = {
      id: this.nextId++, kind, skin: this.skin(kind, s), lane,
      x: lane < 0 ? 0 : LANE_X[lane], hw: K.hw,
      s0: s, s1: s + K.depth, y0: K.y0, y1: K.y1, walk: K.walk,
      ramp: kind === 'ramp', k: 0, act: 0, cars: 0, tint: this.rng.next(),
      dead: 0, horn: false, ...extra,
    };
    this.obs.push(o);
    for (let i = 0; i < 3; i++) if (lane < 0 || lane === i) this.free[i] = Math.max(this.free[i], o.s1);
    return o;
  }

  train(lane, s, cars, ramp = false) {
    if (ramp) { this.add('ramp', lane, s); s += RAMP_LEN; }
    const len = cars * CAR_LEN;
    return this.add('train', lane, s, { s1: s + len, cars, skin: this.rng.chance(0.3) ? 'freight' : 'metro' });
  }

  /** meet — poyezd bilan o'yinchi uchrashadigan nuqta; tezlik o'zgarsa ham o'zgarmaydi */
  movingTrain(lane, meet, cars, k) {
    const len = cars * CAR_LEN;
    const o = this.add('train', lane, meet, { s1: meet + len, cars, k, act: P.trainAct, skin: 'metro' });
    this.free[lane] = meet + k * P.trainAct + len + 4;
    return o;
  }

  coin(s, x, y) { this.coins.push({ s, x, y, st: 0, t: 0 }); }

  spacing(s) { return clamp(speedAt(s) * 0.115, 1.6, 3); }

  coinLine(lane, a, b, y = 0.95) {
    const sp = this.spacing(a);
    for (let s = a; s <= b; s += sp) this.coin(s, LANE_X[lane], y);
  }

  /** To'siq ustidan sakraganda yig'iladigan yoy */
  coinArc(lane, mid, baseY = 0) {
    const d = diffAt(mid), T = lerp(P.jumpT0, P.jumpT1, d), half = speedAt(mid) * T / 2;
    for (let i = -3; i <= 3; i++) {
      const u = i / 3.4;
      this.coin(mid + u * half, LANE_X[lane], baseY + 0.95 + P.jumpH * (1 - u * u) * 0.92);
    }
  }

  rampCoins(lane, s) {
    for (let i = 1; i <= 3; i++) {
      const t = i / 3.4;
      this.coin(s + t * RAMP_LEN, LANE_X[lane], 0.95 + t * ROOF_Y);
    }
  }

  // ---------- Bo'laklar ----------

  ensure(s) {
    while (this.cursor < s + GEN_AHEAD) this.section();
  }

  /** Orqada qolganlarini o'chiradi */
  prune(s) {
    const lim = s - KEEP_BEHIND;
    let n = 0;
    for (const o of this.obs) if (o.s1 > lim && o.dead < 1) this.obs[n++] = o;
    this.obs.length = n;
    n = 0;
    for (const c of this.coins) if (c.st < 2 && c.s > lim) this.coins[n++] = c;
    this.coins.length = n;
    n = 0;
    for (const p of this.picks) if (!p.taken && p.s > lim) this.picks[n++] = p;
    this.picks.length = n;
  }

  section() {
    const s = this.cursor, d = diffAt(s);
    this.power(s);
    const list = [
      ['rows', 3.2],
      ['corridor', 2.2 + 2.5 * d],
      ['rest', 0.9 - 0.6 * d],
      ['rhythm', d > 0.04 ? 0.7 + d : 0],
      ['depot', d > 0.09 ? 0.8 + d : 0],
    ].filter((e) => e[1] > 0 && !(e[0] === this.last && e[0] !== 'rows' && e[0] !== 'corridor'));
    const kind = this.rng.weighted(list);
    this.last = kind;
    this[kind]();
  }

  // 1) To'siqlar qatorlari
  rows() {
    const n = this.rng.int(2, 3 + Math.round(diffAt(this.cursor) * 2));
    for (let i = 0; i < n; i++) {
      const s = this.cursor;
      const toks = this.makeRow(diffAt(s));
      const depth = this.placeRow(toks, s);
      this.rowCoins(toks, s, depth);
      this.cursor = s + depth + this.gap(s);
    }
  }

  makeRow(d) {
    const r = this.rng;
    if (d > 0.05 && r.chance(0.1)) return ['G', 'G', 'G'];
    const k = r.weighted([[1, 3 - 2.7 * d], [2, 2.6], [3, 0.3 + 3 * d]]);
    const soft = () => r.weighted([['L', 3], ['H', 2.6], ['M', 1.3], ['C', 0.6 + d]]);
    const order = [0, 1, 2].sort(() => r.next() - 0.5);
    const toks = ['.', '.', '.'];
    const hard = k === 3 ? r.weighted([[0, 1], [1, 1.5], [2, 0.5 + 1.6 * d]]) : -1;
    for (let i = 0; i < k; i++) {
      const lane = order[i];
      if (k === 3) toks[lane] = i < hard ? 'B' : soft();
      else toks[lane] = r.chance(0.5) ? 'B' : soft();
    }
    return toks;
  }

  placeRow(toks, s) {
    if (toks[0] === 'G') {
      if (Math.max(...this.free) <= s - 2) { this.add('gantry', -1, s); return KINDS.gantry.depth; }
      toks.fill('H');                       // yo'laklardan biri poyezdga band: to'liq to'siq o'rniga bo'laklari
    }
    const map = { L: 'low', C: 'cart', H: 'high', M: 'mid', B: 'block' };
    let depth = 0;
    for (let i = 0; i < 3; i++) {
      const kind = map[toks[i]];
      if (!kind) continue;
      if (this.free[i] > s - 2) { toks[i] = '.'; continue; }   // bu yo'lak kelayotgan poyezd uchun band
      this.add(kind, i, s);
      depth = Math.max(depth, KINDS[kind].depth);
    }
    return depth;
  }

  rowCoins(toks, s, depth) {
    const r = this.rng;
    if (!r.chance(0.72)) return;
    const open = [0, 1, 2].filter((i) => toks[i] !== 'B' && this.free[i] <= s + depth + 1);
    if (!open.length) return;
    // Oldingi yo'lga yaqinrog'ini tanlaymiz — tangalar o'yinchiga yo'l ko'rsatadi
    open.sort((a, b) => Math.abs(a - this.pathLane) - Math.abs(b - this.pathLane));
    const lane = r.chance(0.65) ? open[0] : r.pick(open);
    this.pathLane = lane;
    const t = toks[lane], half = this.spacing(s) * 2.5;
    if (t === 'L' || t === 'M' || t === 'C') this.coinArc(lane, s + depth / 2);
    else if (t === 'H' || t === 'G') this.coinLine(lane, s - half, s + half, 0.55);
    else this.coinLine(lane, s - half, s + half);
  }

  // 2) Poyezdlar orasidagi yo'lak: avval xavfsiz yo'l, keyin atrofi to'ldiriladi
  corridor() {
    const r = this.rng, s0 = this.cursor, d = diffAt(s0), v = speedAt(s0);
    const tr = v * lerp(0.8, 0.58, d);
    let lane = r.chance(0.5) ? this.pathLane : r.int(0, 2);
    const segs = [];
    let s = s0;
    const n = r.int(2, 3 + Math.round(d));
    for (let i = 0; i < n; i++) {
      const len = v * r.range(1.5, 2.6);
      segs.push({ lane, a: s, b: s + len });
      s += len + tr;
      lane = lane === 1 ? (r.chance(0.5) ? 0 : 2) : 1;
    }
    const end = segs[n - 1].b;
    for (let L = 0; L < 3; L++) {
      let a = s0;
      for (const g of segs) {
        if (g.lane !== L) continue;
        this.fill(L, a, g.a - tr, d, v);
        a = g.b + tr;
      }
      this.fill(L, a, end, d, v);
    }
    // Xavfsiz yo'lning o'zida ham sakrash/sirpanish kerak bo'lsin
    segs.forEach((g, i) => {
      const lo = Math.max(g.a + v * 0.62, this.free[g.lane] + v * 0.8), hi = g.b - v * 0.5;
      let c0 = g.a, c1 = g.b;
      if (hi > lo && r.chance(0.35 + 0.5 * d)) {
        const at = r.range(lo, hi);
        const kind = r.weighted([['low', 3], ['high', 3], ['mid', 1.5]]);
        this.add(kind, g.lane, at);
        if (kind === 'high') { this.coinLine(g.lane, at - 5, at + 5, 0.55); } else this.coinArc(g.lane, at + 0.2);
        c1 = at - v * 0.45;
      }
      if (c1 - c0 > 6 && (i % 2 === 0 || r.chance(0.5))) this.coinLine(g.lane, c0 + 2, c1);
    });
    this.pathLane = segs[n - 1].lane;
    this.cursor = Math.max(end, this.free.reduce((m, f, i) => (this.movingUntil(i) ? m : Math.max(m, f)), 0)) + this.gap(end);
  }

  movingUntil(lane) {
    for (let i = this.obs.length - 1; i >= 0; i--) {
      const o = this.obs[i];
      if (o.lane === lane && o.k && this.free[lane] >= o.s1) return true;
    }
    return false;
  }

  /** Xavfsiz yo'ldan tashqaridagi [a, b] oraliqni to'ldiradi */
  fill(L, a, b, d, v) {
    const r = this.rng;
    a = Math.max(a, this.free[L] + 2);
    const len = b - a;
    if (len < 4) return;
    const k = lerp(0.4, 0.75, d) * r.range(0.85, 1.15);
    const moveCars = Math.min(3, Math.floor((len - 8) * (1 + k) / CAR_LEN));
    const cars = Math.floor(len / CAR_LEN);
    const kind = r.weighted([
      ['move', moveCars >= 1 && d > 0.05 ? 1.6 + 2 * d : 0],
      ['static', cars >= 1 ? 4 : 0],
      ['blocks', 1.2],
      ['none', 0.6 - 0.4 * d],
    ]);
    if (kind === 'move') {
      const n = r.int(1, moveCars);
      const need = n * CAR_LEN / (1 + k);
      this.movingTrain(L, r.range(a + 4, Math.max(a + 4, b - need - 3)), n, k);
    } else if (kind === 'static') {
      const ramp = len >= CAR_LEN + RAMP_LEN + 1 && r.chance(0.42);
      const room = len - (ramp ? RAMP_LEN : 0);
      const n = Math.min(Math.floor(room / CAR_LEN), r.int(1, 4));
      const at = a + r.range(0, Math.min(5, room - n * CAR_LEN));
      this.train(L, at, n, ramp);
      if (ramp) {
        this.rampCoins(L, at);
        this.coinLine(L, at + RAMP_LEN + 1.5, at + RAMP_LEN + n * CAR_LEN - 1, ROOF_Y + 0.95);
      }
    } else if (kind === 'blocks') {
      for (let s = a + r.range(0, 4); s < b - 2; s += v * r.range(0.9, 1.5)) {
        this.add(r.weighted([['block', 3], ['low', 1], ['high', 1], ['cart', 1]]), L, s);
      }
    } else if (r.chance(0.6)) {
      this.coinLine(L, a + 3, Math.min(b - 3, a + 16));
    }
  }

  // 3) Dam olish: faqat tangalardan shakllar
  rest() {
    const r = this.rng, s0 = this.cursor, v = speedAt(s0), sp = this.spacing(s0);
    const clear = [0, 1, 2].filter((i) => this.free[i] <= s0);
    let end = s0 + v * 1.6;
    if (clear.length === 3 && r.chance(0.6)) {
      // Ilon izi: yo'lakdan yo'lakka silliq o'tadi
      let lane = this.pathLane, s = s0;
      for (let j = 0; j < 3; j++) {
        this.coinLine(lane, s, s + sp * 3);
        s += sp * 4;
        const next = lane === 1 ? (r.chance(0.5) ? 0 : 2) : 1;
        for (let i = 1; i <= 2; i++, s += sp) this.coin(s, lerp(LANE_X[lane], LANE_X[next], i / 3), 0.95);
        lane = next;
      }
      this.pathLane = lane;
      end = s;
    } else {
      for (const i of clear) if (i !== 1 || clear.length < 3) this.coinLine(i, s0, end - 2);
      if (clear.length === 3) this.coinArc(1, (s0 + end) / 2);
    }
    this.cursor = end + this.gap(end, 0.7);
  }

  // Ritm: uch yo'lak ham to'siq — sakra, sirpan, sakra
  rhythm() {
    const r = this.rng, n = r.int(3, 4 + Math.round(diffAt(this.cursor) * 2));
    let prev = '';
    for (let i = 0; i < n; i++) {
      const s = this.cursor;
      let t = r.pick(['L', 'H', 'M', 'G']);
      if (t === prev) t = t === 'L' ? 'H' : 'L';
      prev = t;
      const toks = t === 'G' ? ['G', 'G', 'G'] : [t, t, t];
      if (t !== 'G' && r.chance(0.4)) toks[r.int(0, 2)] = t === 'L' ? 'M' : 'L';
      const depth = this.placeRow(toks, s);
      this.rowCoins(toks, s, depth);
      this.cursor = s + depth + this.gap(s, 0.96);
    }
  }

  // 4) Depo: uch yo'lak ham poyezd bilan band — rampadan tomga chiqish kerak
  depot() {
    const r = this.rng, s0 = this.cursor, d = diffAt(s0), v = speedAt(s0);
    if (Math.max(...this.free) > s0) { this.rows(); return; }
    const main = r.int(0, 2);
    const a = s0 + v * 0.3;
    let end = a;
    for (let L = 0; L < 3; L++) {
      const ramp = L === main || r.chance(0.35 - 0.2 * d);
      let s = ramp ? a : a + r.range(0, 5);
      let n = r.int(2, 3);
      if (ramp) this.rampCoins(L, s);
      this.train(L, s, n, ramp);
      if (ramp) s += RAMP_LEN;
      if (L === main) this.coinLine(L, s + 1.5, s + n * CAR_LEN - 1.5, ROOF_Y + 0.95);
      s += n * CAR_LEN;
      if (r.chance(0.45)) {                       // tomdan tomga sakrash
        const hop = v * 0.4;
        if (L === main) this.coinArc(L, s + hop / 2, ROOF_Y);
        n = r.int(1, 2);
        this.train(L, s + hop, n);
        s += hop + n * CAR_LEN;
      }
      end = Math.max(end, s);
    }
    this.pathLane = main;
    this.cursor = end + this.gap(end, 1.15);
  }

  // ---------- Kuchaytirgichlar ----------

  jetReach(s, time = powerTime('jetpack', this.jetLevel)) {
    return speedAt(s + 300) * P.flyBoost * (time + 1.5) + 60;
  }

  power(s) {
    if (s < this.nextPower) return;
    const r = this.rng;
    const at = s - this.gap(s) * 0.45;
    const list = PICK_TYPES.map((t) => [t, t === 'lightning' ? LIGHTNING.weight : POWERS[t].weight]);
    let type = r.weighted(list);
    // Jetpak metroga uchib kirib ketmasin
    if (type === 'jetpack' && nextMetroStart(at) - at < this.jetReach(at)) type = r.pick(['magnet', 'shield', 'double']);
    // Chaqmoq masofasi shu yerda bir marta tanlanadi: qaysi chaqmoq olinsa, aynan o'shancha masofa beradi
    const dist = type === 'lightning' ? LIGHTNING.dist[r.chance(LIGHTNING.bigChance) ? 1 : 0] : 0;
    const lanes = [0, 1, 2].filter((i) => this.free[i] < at - 1);
    if (!lanes.length) return;
    this.picks.push({ s: at, x: LANE_X[r.pick(lanes)], y: 1.15, type, dist, taken: false });
    this.nextPower = s + r.range(210, 330);
  }

  /** Jetpak paytida osmondagi tangalar */
  skyCoins(from, dist) {
    const r = this.rng, y = P.flyY + 0.95, sp = this.spacing(from) * 1.15;
    let lane = r.int(0, 2), s = from;
    while (s < from + dist) {
      const len = r.range(14, 26);
      for (let e = s + len; s < e && s < from + dist; s += sp) this.coin(s, LANE_X[lane], y);
      const next = clamp(lane + (r.chance(0.5) ? 1 : -1), 0, 2);
      if (next !== lane) for (let i = 1; i <= 3; i++, s += sp) this.coin(s, lerp(LANE_X[lane], LANE_X[next], i / 4), y);
      lane = next;
    }
  }

  // ---------- Birinchi o'yin uchun mashq ----------

  buildTutorial() {
    this.add('block', 1, 52);
    this.hints.push({ type: 'side', from: 24, s: 52 });
    this.coinLine(0, 48, 60); this.coinLine(2, 48, 60);
    for (let i = 0; i < 3; i++) this.add('low', i, 92);
    this.hints.push({ type: 'jump', from: 70, s: 92 });
    this.coinArc(1, 92.25);
    for (let i = 0; i < 3; i++) this.add('high', i, 130);
    this.hints.push({ type: 'slide', from: 108, s: 130 });
    this.coinLine(1, 125, 136, 0.55);
    this.train(0, 160, 2); this.train(2, 160, 2);
    this.train(1, 156, 2, true);
    this.rampCoins(1, 156);
    this.coinLine(1, 166, 190, ROOF_Y + 0.95);
    this.cursor = 192 + this.gap(192, 1.2);
    this.nextPower = 200;
  }
}
