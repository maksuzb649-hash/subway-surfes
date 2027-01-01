import {
  PHYS as P, KINDS, SKINS, LANE_X, CAR_LEN, ROOF_Y, RAMP_LEN, LIGHTNING,
  GEN_AHEAD, KEEP_BEHIND, LANE_W, speedAt, diffAt, lerp, clamp, powerTime, REGION_SKINS,
} from '../config.js';
import { luckList } from './boosts.js';
import { CLASSIC_ZONES } from './zones.js';
import { tune, PATTERNS, stageAt } from './difficulty.js';
import { pickList } from './powers.js';
import { EVENTS, eventList } from './events.js';
import { CATALOG, candidates, catalog } from './obstacles.js';

const HAS_CAT = new Set(Object.values(CATALOG).filter((c) => !c.k).map((c) => c.kind));

/**
 * Cheksiz yo'l generatori.
 *
 * Asosiy qoida: har doim o'tib bo'ladigan yo'l qoladi. Buning uchun avval "xavfsiz yo'l"
 * chiziladi, to'siqlar esa faqat uning atrofiga qo'yiladi. Ikki to'siq orasida o'yinchi
 * ulgurishi uchun tezlikka mos masofa saqlanadi.
 */
export class Track {
  constructor(rng, { tutorial = false, jetLevel = 0, jetTime = 0, luck = 0, regions = null, zones = CLASSIC_ZONES, multi = null } = {}) {
    this.regions = regions;
    // MULTIDUNYO: o'z zonalar jadvali, dunyo ko'rinishlari va portal oldidagi bo'sh joy (asosiy o'yinda multi = null)
    this.zones = zones; this.multi = multi;
    this.rng = rng;
    this.jetLevel = jetLevel; this.jetTime = jetTime; this.luck = luck;      // jetpak vaqti (metro oldidan hisob uchun), omad (noyob bonuslar)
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
    this.hist = [];               // oxirgi naqshlar: ketma-ket takrorlanmasin
    this.events = [];             // maxsus hodisalar: { id, a, b }
    this.nextEvent = 650; this.gapK = 1; this.gapUntil = 0;
    if (tutorial) this.buildTutorial();
  }

  // ---------- Yordamchilar ----------

  /** Ikki to'siq orasidagi masofa: tezlik × reaksiya vaqti (bosqich oshgan sari qisqaradi) */
  gap(s, k = 1) { return speedAt(s) * tune(s).gap * k * (s < this.gapUntil ? this.gapK : 1); }

  region(s) { return this.regions ? this.regions.key(this.regions.at(s)) : 'toshkent'; }

  /**
   * To'siqning ko'rinishi: eski ko'rinishlar + bosqichga mos yangilari (katalogdan).
   * Tasodifiy son har doim bittadan olinadi: viloyat qaysi bo'lishidan qat'i nazar yo'l bir xil chiqadi.
   */
  skin(kind, s, onlyDyn = false) {
    if (this.multi) return this.multi.skin(this, kind, s, onlyDyn, tune(s));
    const set = SKINS[kind];
    if (!set && !HAS_CAT.has(kind)) return kind;
    const biome = this.zones.at(s).biome, metro = biome === 'metro', region = this.region(s);
    const reg = this.regions && !metro ? REGION_SKINS[region] : null;
    const t = tune(s);
    let list = candidates(kind, t.stage, region, metro, onlyDyn ? 1 : t.dyn);
    if (onlyDyn) list = list.filter(([k]) => catalog(kind, k).beh);
    if (!onlyDyn || !list.length) { const base = set ? set.any || reg?.[kind] || set[biome] : null; if (base) list = list.concat(base.map((k) => [k, 1])); }
    if (!list.length) list = candidates(kind, 9, region, false, 1).concat(candidates(kind, 9, region, true, 1));
    return list.length ? this.rng.weighted(list) : (this.rng.next(), kind);
  }

  add(kind, lane, s, extra) {
    const K = KINDS[kind];
    const o = {
      id: this.nextId++, kind, skin: this.skin(kind, s, extra?.dyn), lane,
      x: lane < 0 ? 0 : LANE_X[lane], hw: K.hw,
      s0: s, s1: s + K.depth, y0: K.y0, y1: K.y1, walk: K.walk,
      ramp: kind === 'ramp', k: 0, act: 0, cars: 0, tint: this.rng.next(),
      dead: 0, horn: false, v: speedAt(s), ...extra,
    };
    delete o.dyn;
    if (this.multi) o.skin = this.multi.remap(this.region(s), kind, o.skin);
    // Harakat turi (tushish, ko'tarilish, surilish...) va boshlanish tomoni: tint dan, qo'shimcha tasodifiy son olinmaydi
    const c = catalog(kind, o.skin); if (c?.beh) { o.beh = c.beh; o.side = o.tint < 0.5 ? -1 : 1; }
    this.obs.push(o);
    const lanes = o.lanes || (lane < 0 ? [0, 1, 2] : [lane]);
    for (const i of lanes) this.free[i] = Math.max(this.free[i], o.s1);
    return o;
  }

  train(lane, s, cars, ramp = false) {
    if (ramp) { this.add('ramp', lane, s); s += RAMP_LEN; }
    const len = cars * CAR_LEN;
    return this.add('train', lane, s, { s1: s + len, cars, skin: this.rng.chance(0.3) ? 'freight' : 'metro' });
  }

  /** meet — poyezd bilan o'yinchi uchrashadigan nuqta; tezlik o'zgarsa ham o'zgarmaydi */
  movingTrain(lane, meet, cars, k, skin = 'metro') {
    const len = cars * CAR_LEN;
    const o = this.add('train', lane, meet, { s1: meet + len, cars, k, act: P.trainAct * (skin === 'express' ? 1.25 : 1), skin });
    this.free[lane] = meet + k * o.act + len + 4;
    return o;
  }

  /** O'yinchi tomon keladigan to'siq (bochka, shina, platforma, forklift, katok): uchrashuv nuqtasi meet */
  mover(id, lane, meet) {
    const c = CATALOG[id], skin = id.slice(id.indexOf(':') + 1), K = KINDS[c.kind];
    const o = this.add(c.kind, lane, meet, { k: c.k, act: P.trainAct * 0.8, skin });
    this.free[lane] = meet + c.k * o.act + K.depth + 4;
    return o;
  }

  /** Ikki yo'lakli to'siq: pair 0 — 0 va 1-yo'lak, pair 1 — 1 va 2-yo'lak */
  wide(kind, skin, pair, s) {
    return this.add(kind, -1, s, { x: pair ? LANE_W / 2 : -LANE_W / 2, lanes: pair ? [1, 2] : [0, 1], skin });
  }

  coin(s, x, y, kind) { const c = { s, x, y, st: 0, t: 0 }; if (kind) c.kind = kind; this.coins.push(c); return c; }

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

  /** Navbatdagi bo'lak: naqsh bosqichga qarab tanlanadi, oxirgi uchtasi kamroq chiqadi (bir xil ketma-ketlik bo'lmasin) */
  section() {
    const s = this.cursor, t = tune(s);
    // MULTIDUNYO: portal atrofi to'siqsiz — o'rtadagi yo'lakda tangalar qatori
    const gate = this.portals?.portalAt(s);
    if (gate) { this.portalRun(gate); return; }
    this.power(s);
    if (s >= this.nextEvent && this.event(s)) return;
    const list = [];
    for (const k in PATTERNS) {
      let w = PATTERNS[k](t);
      const i = this.hist.indexOf(k);
      if (i === 0) w *= k === 'rows' || k === 'corridor' ? 0.5 : 0;
      else if (i > 0) w *= 0.4;
      if (w > 0) list.push([k, w]);
    }
    const kind = this.rng.weighted(list);
    this.hist.unshift(kind); this.hist.length = Math.min(3, this.hist.length);
    this.last = kind;
    this[kind]();
    if (this.portals) this.clearPortals(s);
  }

  /** Portal zonasi: to'siqsiz, faqat tangalar (o'tish animatsiyasi paytida o'yinchi xotirjam yuguradi) */
  portalRun(z) {
    this.coinLine(1, Math.max(this.cursor, z.a + 8), z.b - 10);
    for (let i = 0; i < 3; i++) this.free[i] = Math.max(this.free[i], z.b);
    this.cursor = Math.max(this.cursor + 1, z.b);
  }

  /** Naqsh portal zonasiga kirib qolgan bo'lsa — o'sha qismidagi to'siq va bonuslar olib tashlanadi (yo'l faqat osonlashadi) */
  clearPortals(from) {
    const zs = this.portals.portalsIn(from - 80, this.cursor + 80);
    if (!zs.length) return;
    const hit = (a, b) => zs.some((z) => b > z.a && a < z.b);
    let n = 0;
    for (const o of this.obs) if (!hit(o.s0, o.s1 + (o.k ? o.k * (o.act || 0) : 0))) this.obs[n++] = o;   // keluvchilar oldinroqdan boshlaydi
    this.obs.length = n;
    n = 0;
    for (const p of this.picks) if (!hit(p.s - 2, p.s + 2)) this.picks[n++] = p;
    this.picks.length = n;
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

  makeRow(d, s = this.cursor) {
    const r = this.rng, t = tune(s);
    if (d > 0.05 && r.chance(0.1)) return ['G', 'G', 'G'];
    const k = r.weighted([[1, 3 - 2.7 * d], [2, 2.6], [3, t.maxRow > 2 ? 0.3 + 3 * d : 0]]);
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

  placeRow(toks, s, dynOnly = false) {
    if (toks[0] === 'G') {
      if (Math.max(...this.free) <= s - 2) { this.add('gantry', -1, s); return KINDS.gantry.depth; }
      toks.fill('H');                       // yo'laklardan biri poyezdga band: to'liq to'siq o'rniga bo'laklari
    }
    const map = { L: 'low', C: 'cart', H: 'high', M: 'mid', B: 'block' };
    const t = tune(s);
    let depth = 0;
    for (let i = 0; i < 3; i++) {
      let kind = map[toks[i]];
      if (!kind) continue;
      if (this.free[i] > s - 2) { toks[i] = '.'; continue; }   // bu yo'lak kelayotgan poyezd uchun band
      // sakrab o'tiladiganlar orasida Oddiy bosqichdan yiqilgan yog'och va ochiq chuqur ham chiqadi
      if (kind === 'low' && t.stage >= 1) kind = this.rng.weighted([['low', 4], ['log', 1], ['pit', 0.8]]);
      this.add(kind, i, s, dynOnly ? { dyn: true } : undefined);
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
    const t = tune(a);
    const fast = r.chance(t.fastK), k = fast ? 0.95 : t.trainK * r.range(0.85, 1.15);
    const moveCars = Math.min(3, Math.floor((len - 8) * (1 + k) / CAR_LEN));
    const cars = Math.floor(len / CAR_LEN);
    const kind = r.weighted([
      ['move', moveCars >= 1 ? (1.6 + 2 * d) * t.move : 0],
      ['static', cars >= 1 ? 4 : 0],
      ['blocks', 1.2],
      ['roll', t.stage >= 2 && len > 30 ? 1.4 * t.dyn : 0],
      ['none', Math.max(0.1, 0.6 - 0.4 * d)],
    ]);
    if (kind === 'move') {
      const n = r.int(1, moveCars);
      const need = n * CAR_LEN / (1 + k);
      this.movingTrain(L, r.range(a + 4, Math.max(a + 4, b - need - 3)), n, k, fast ? 'express' : 'metro');
    } else if (kind === 'roll') {
      const id = r.weighted([['low:barrel', 1], ['low:tyreRoll', t.stage >= 3 ? 1 : 0], ['cart:flatcar', 1], ['cart:forklift', 0.8], ['block:roller', t.stage >= 3 ? 0.9 : 0]]);
      const c = CATALOG[id], need = (KINDS[c.kind].depth + c.k * P.trainAct * 0.8) / (1 + c.k) + 4;
      if (b - a > need + 6) {
        const meet = r.range(a + 4, b - need);
        this.mover(id, L, meet);
        if (c.kind !== 'block') this.coinArc(L, meet + KINDS[c.kind].depth / 2);
      }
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

  // ---------- Yangi naqshlar (bosqichlarga qarab ochiladi) ----------

  /** Qatorda aniq ko'rinishlar: spec[i] = [kind, skin] yoki null. Kelayotgan poyezd band qilgan yo'lak o'tkazib yuboriladi */
  placeSpec(spec, s) {
    let depth = 0;
    spec.forEach((e, i) => {
      if (!e || this.free[i] > s - 2) return;
      this.add(e[0], i, s, { skin: e[1] }); depth = Math.max(depth, KINDS[e[0]].depth);
    });
    return depth;
  }
  freeLanes(s) { return [0, 1, 2].filter((i) => this.free[i] <= s - 2); }

  // Ilon: ikki yo'lak to'silgan, bo'sh yo'lak har qatorda boshqa joyda — tez-tez yo'lak almashtirish kerak
  zigzag() {
    const r = this.rng, t = tune(this.cursor), n = r.int(3, 4 + Math.round(t.d * 3));
    if (this.freeLanes(this.cursor).length < 3) { this.rows(); return; }
    let lane = this.pathLane;
    for (let i = 0; i < n; i++) {
      const s = this.cursor, sp = this.spacing(s);
      const next = lane === 1 ? (r.chance(0.5) ? 0 : 2) : t.stage >= 3 && r.chance(0.3) ? 2 - lane : 1;
      const toks = ['B', 'B', 'B']; toks[next] = t.d > 0.3 && r.chance(0.35) ? r.pick(['L', 'H']) : '.';
      const depth = this.placeRow(toks, s);
      if (toks[next] === 'L') this.coinArc(next, s + depth / 2); else this.coinLine(next, s - sp * 3, s + depth, toks[next] === 'H' ? 0.55 : 0.95);
      lane = next; this.pathLane = next;
      this.cursor = s + depth + this.gap(s, 0.95 + (next === 1 || lane === 1 ? 0 : 0.15));
    }
  }

  // Harakatlanuvchi to'siqlar qatorlari: tushadigan, ko'tariladigan, suriladigan, aylanadigan
  dynamic() {
    const r = this.rng, n = r.int(2, 3 + Math.round(diffAt(this.cursor) * 2));
    for (let i = 0; i < n; i++) {
      const s = this.cursor;
      const toks = this.makeRow(diffAt(s), s);
      if (toks[0] === 'G') toks.fill('H');
      const depth = this.placeRow(toks, s, true);
      this.rowCoins(toks, s, depth);
      this.cursor = s + depth + this.gap(s, 1.05);
    }
  }

  // Temir yo'l kesishmasi: shlagbaumlar tushadi (tagidan sirpaniladi), bitta yo'lakdan mashina o'tib to'xtaydi
  crossing() {
    const r = this.rng, s = this.cursor, t = tune(s);
    const cars = t.stage >= 3 && r.chance(0.5) ? 2 : 1, order = [0, 1, 2].sort(() => r.next() - 0.5);
    const spec = [['high', 'crossArm'], ['high', 'crossArm'], ['high', 'crossArm']];
    for (let i = 0; i < cars; i++) spec[order[i]] = ['block', 'damas'];
    const depth = this.placeSpec(spec, s);
    const open = [0, 1, 2].filter((i) => spec[i][0] === 'high');
    const lane = open.sort((a, b) => Math.abs(a - this.pathLane) - Math.abs(b - this.pathLane))[0];
    this.coinLine(lane, s - this.spacing(s) * 3, s + 3, 0.55); this.pathLane = lane;
    this.cursor = s + Math.max(depth, KINDS.block.depth) + this.gap(s, 1.1);
  }

  // Sinov yo'lagi: uch yo'lak ham to'silgan (ikkitasi bitta keng to'siq) — sakra, sirpan, sakra...
  gauntlet() {
    const r = this.rng, t = tune(this.cursor), n = r.int(3, 4 + Math.round(t.d * 2));
    let prev = '';
    for (let i = 0; i < n; i++) {
      const s = this.cursor, open = this.freeLanes(s);
      if (open.length < 3) { this.cursor = s + this.gap(s); continue; }
      let jump = r.chance(0.5); if ((jump ? 'L' : 'H') === prev) jump = !jump; prev = jump ? 'L' : 'H';
      const pair = r.int(0, 1), single = pair ? 0 : 2;
      this.wide(jump ? 'wideLow' : 'wideHigh', jump ? r.pick(['barrier', 'sandbags']) : r.pick(['banner', 'pipeline']), pair, s);
      this.add(jump ? r.pick(['low', 'log']) : 'high', single, s);
      const lane = this.pathLane;
      if (jump) this.coinArc(lane, s + 0.4); else this.coinLine(lane, s - 4, s + 4, 0.55);
      this.cursor = s + 0.9 + this.gap(s, 0.95);
    }
  }

  // Qurilish maydoni: chuqurlar, ekskavator, iskala, quvurlar, katok
  construct() {
    const r = this.rng, s0 = this.cursor, t = tune(s0), n = r.int(2, 3 + Math.round(t.d));
    if (this.freeLanes(s0).length < 3) { this.rows(); return; }
    const blocks = ['excavator', 'pipes', 'scaffold', 'craneCrate', 'rubble'].filter((k) => k !== 'scaffold' || t.stage >= 3);
    for (let i = 0; i < n; i++) {
      const s = this.cursor, spec = [null, null, null], open = r.int(0, 2);
      for (let L = 0; L < 3; L++) {
        if (L === open) spec[L] = r.chance(0.55) ? (r.chance(0.6) ? ['pit', 'pit'] : ['low', 'sandbag']) : null;
        else spec[L] = r.chance(0.75) ? ['block', r.pick(blocks)] : ['wideLow', null];
      }
      // ikki qo'shni yo'lak "keng" bo'lib chiqsa — bitta keng to'siq, aks holda oddiy past to'siq
      spec.forEach((e, L) => { if (e && e[0] === 'wideLow') spec[L] = ['low', 'sandbag']; });
      const depth = this.placeSpec(spec, s);
      if (spec[open]) this.coinArc(open, s + KINDS[spec[open][0]].depth / 2); else this.coinLine(open, s - 6, s + 4);
      this.pathLane = open;
      this.cursor = s + Math.max(depth, 1) + this.gap(s, 1.05);
    }
    if (t.stage >= 3 && r.chance(0.6)) { const L = r.int(0, 2), meet = this.cursor + speedAt(this.cursor) * 1.2; if (this.free[L] < meet - 30) { this.mover('block:roller', L, meet); this.cursor = Math.max(this.cursor, meet - 20); } }
  }

  // Aralash: bir yo'lakdan poyezd keladi, qolgan ikkitasini keng to'siq to'sadi — keyin ilon qatori
  combo() {
    const r = this.rng, s = this.cursor, t = tune(s);
    if (this.freeLanes(s).length < 3) { this.rows(); return; }
    const trainLane = r.pick([0, 2]), pair = trainLane === 0 ? 1 : 0, meet = s + speedAt(s) * 1.4;
    const k = t.trainK, cars = r.int(1, 2);
    this.movingTrain(trainLane, meet, cars, k, r.chance(t.fastK) ? 'express' : 'metro');
    const jump = r.chance(0.5);
    this.wide(jump ? 'wideLow' : 'wideHigh', jump ? 'barrier' : 'banner', pair, meet + 4);
    const lane = trainLane === 0 ? 2 : 0;
    if (jump) this.coinArc(lane, meet + 4.4); else this.coinLine(lane, meet, meet + 8, 0.55);
    this.pathLane = lane;
    this.cursor = meet + 4 + 0.5 + this.gap(meet, 1.1);
    if (r.chance(0.6)) this.zigzag();
  }

  // ---------- Maxsus hodisalar ----------

  /** Hodisani joylashtiradi. true — bo'lakni o'zi to'ldirdi, false — oddiy naqsh davom etadi (faqat qoidasi o'zgaradi) */
  event(s) {
    const r = this.rng, t = tune(s), metro = this.zones.at(s).biome === 'metro';
    this.nextEvent = s + t.eventGap * r.range(0.8, 1.25);
    if (this.freeLanes(s).length < 3) return false;
    const id = r.weighted(eventList(t.stage, metro)), E = EVENTS[id], rec = { id, a: s, b: s + E.len };
    this.events.push(rec);
    const v = speedAt(s), lane = () => this.pathLane;
    const pick = (type, at, L = lane()) => this.picks.push({ s: at, x: LANE_X[L], y: 1.15, type, dist: type === 'lightning' ? 100 : 0, taken: false, ev: true });
    const run = (fn, until) => { while (this.cursor < until) fn(); rec.b = Math.max(rec.b, this.cursor); };
    switch (id) {
      case 'coinRush': { const end = s + E.len; for (let L = 0; L < 3; L++) this.coinLine(L, s + 4, end); this.cursor = end + this.gap(end, 0.8); rec.b = end; return true; }
      case 'powerParade': for (let i = 0; i < 3; i++) pick(r.pick(['magnet', 'double', 'superJump', 'coinRush', 'shield', 'star']), s + 25 + i * 45); this.coinLine(lane(), s + 5, s + 150); this.cursor = s + 170; rec.b = this.cursor; return true;
      case 'mysteryDrop': pick('mystery', s + 30); pick('mystery', s + 110, (lane() + 1) % 3); this.rest(); rec.b = Math.max(this.cursor, s + 120); this.cursor = Math.max(this.cursor, s + 130); return true;
      case 'goldenDoppi': { this.rows(); const at = this.cursor - this.gap(this.cursor) * 0.4; this.coin(at, LANE_X[this.pathLane], 1.25, 'doppi'); rec.b = this.cursor; return true; }
      case 'gemHunt': { const from = this.coins.length; run(() => this.rows(), s + E.len); const cs = this.coins.slice(from).filter((c) => !c.kind); for (let i = 0; i < 5 && cs.length; i++) cs[Math.floor((i + 0.5) / 5 * cs.length)].kind = 'gem'; return true; }
      case 'trainChase': {
        let at = s + v * 1.2, last = -1;
        for (let i = 0; i < 4; i++) {
          const meet = at, ok = [0, 1, 2].filter((L) => this.free[L] <= meet - 2 && L !== last);
          if (ok.length) {
            const L = r.pick(ok); this.movingTrain(L, meet, r.int(1, 2), t.trainK + 0.1, r.chance(t.fastK) ? 'express' : 'metro');
            const safe = [0, 1, 2].filter((x) => x !== L).sort((a, b) => this.free[a] - this.free[b])[0]; this.coinLine(safe, meet - 20, meet + 10); last = L; this.pathLane = safe;
          }
          at += v * 1.35;
        }
        this.cursor = Math.max(at, ...[0, 1, 2].map((L) => (this.movingUntil(L) ? 0 : this.free[L]))) + this.gap(at); rec.b = this.cursor; return true;
      }
      case 'obstacleRush': this.gapK = 0.82; this.gapUntil = s + E.len; run(() => this.rows(), s + E.len); return true;
      case 'zigzagRun': run(() => this.zigzag(), s + E.len); return true;
      case 'crossingRush': run(() => this.crossing(), s + E.len); return true;
      case 'rooftop': run(() => this.depot(), s + E.len); return true;
      case 'gauntletRun': run(() => this.gauntlet(), s + E.len); return true;
      case 'construction': run(() => this.construct(), s + E.len); return true;
      case 'heartChance': this.gauntlet(); pick('extraLife', this.cursor - this.gap(this.cursor) * 0.5); rec.b = this.cursor; return true;
      case 'highSpeed': this.gapK = 1.3; this.gapUntil = s + E.len; return false;
      default: return false;                       // qoidasi o'zgaradigan hodisalar: yo'l odatdagidek
    }
  }

  // ---------- Kuchaytirgichlar ----------

  jetReach(s, time = this.jetTime || powerTime('jetpack', this.jetLevel)) {
    return speedAt(s + 300) * P.flyBoost * (time + 1.5) + 60;
  }

  power(s) {
    if (s < this.nextPower) return;
    const r = this.rng;
    const at = s - this.gap(s) * 0.45;
    const world = this.multi ? this.region(at) : null;
    const base = luckList(pickList(stageAt(s)), this.luck), list = world ? this.multi.powers(base, world) : base;
    let type = r.weighted(list);
    // Jetpak metroga uchib kirib ketmasin
    if (type === 'jetpack' && this.zones.nextMetro(at) - at < this.jetReach(at)) type = r.pick(['magnet', 'shield', 'double']);
    // Chaqmoq masofasi shu yerda bir marta tanlanadi: qaysi chaqmoq olinsa, aynan o'shancha masofa beradi
    const dist = type === 'lightning' ? LIGHTNING.dist[r.chance(LIGHTNING.bigChance) ? 1 : 0] : 0;
    const lanes = [0, 1, 2].filter((i) => this.free[i] < at - 1);
    if (!lanes.length) return;
    const pick = { s: at, x: LANE_X[r.pick(lanes)], y: 1.15, type, dist, taken: false };
    if (world && type === this.multi.bonus(world)) pick.w = world;      // dunyoning o'z bonusi: o'z modeli va nomi bilan
    this.picks.push(pick);
    const sp = tune(s).power; this.nextPower = s + r.range(sp[0], sp[1]);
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
