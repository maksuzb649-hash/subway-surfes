import {
  PHYS as P, BOOST_TIME, GEN_AHEAD, LIGHTNING, SCORE, LANE_X, speedAt, diffAt, powerTime, speedLevel,
} from '../config.js';
import { makeRng } from './rng.js';
import { Track } from './track.js';
import { Player, shiftOf } from './player.js';
import { CLASSIC_ZONES } from './zones.js';
import { RegionClock } from './regions.js';
import { WorldClock, MULTI_ZONES, MULTI } from '../multi/worlds.js';
import { START } from './obstacles.js';
import { POWER_DEFS, TIMED, pickList, SLOWMO } from './powers.js';
import { Bot } from './bot.js';
import { legacyMods, luckList } from './boosts.js';
import { EVENTS, SPECIAL_COINS } from './events.js';
import { shiftOf as shift } from './player.js';

// Ustidan sakrab o'tiladigan to'siqlar: mukammal sakrash va yer silkinishi uchun
const JUMPABLE = (o) => (o.walk && o.y1 <= 1.0 && o.kind !== 'train') || o.kind === 'pit' || o.kind === 'mid';
import { stageAt } from './difficulty.js';

/**
 * Bitta yugurish: o'yinchi, yo'l, tangalar, kuchaytirgichlar.
 * Tashqariga faqat holat va `events` ro'yxatini beradi — grafika va ovoz shundan foydalanadi.
 */
export class Run {
  constructor({ seed = (Math.random() * 2 ** 32) >>> 0, upgrades = {}, mods = null, tutorial = false, boost = false, best = 0, region = 0, multi = null } = {}) {
    this.seed = seed;
    // Kuchaytirishlar (qobiliyatlar + ranklar, boosts.js): bonus vaqtlari, omad, qo'shimcha jon, boshlang'ich qalqon, ochko foizi
    this.mods = mods || legacyMods(upgrades);
    this.hits = Math.max(0, this.mods.hits | 0); this.scoreK = 1 + Math.max(0, this.mods.scorePct || 0) / 100;
    // Rejim: asosiy o'yin (viloyatlar) yoki MULTIDUNYO (multi: { world: tartib raqami, auto: AVTOSAYOHAT })
    this.mode = multi ? 'multi' : 'classic'; this.multi = multi;
    this.zones = multi ? MULTI_ZONES : CLASSIC_ZONES;
    // Viloyatlar: har 180 soniyada almashadi; MULTIDUNYO da dunyolar har 120 soniyada (faqat ko'rinish va to'siq turi)
    this.regions = multi ? new WorldClock(multi.world || 0, !!multi.auto, multi.sec) : new RegionClock(region);
    this.horizon = multi ? this.regions.horizon : GEN_AHEAD + 60;
    this.regions.plan(this.horizon);
    this.region = 0; this.nextShown = 0; this.visited = new Set([this.regions.key(0)]); this.cleanFrom = 0;
    this.track = new Track(makeRng(seed), { tutorial: tutorial && !multi, jetTime: this.powerDur('jetpack'), luck: this.mods.luck || 0, regions: this.regions, zones: this.zones, multi: multi ? MULTI : null });
    if (multi) { this.track.portals = this.regions; this.track.nextEvent = Infinity; }   // dunyolarda viloyat hodisalari yo'q
    this.player = new Player();
    this.s = 0;
    this.time = 0;
    this.speed = P.speedStart;
    this.mul = 0.35;                 // joyidan qo'zg'alish
    this.coins = 0;
    this.score = 0;                  // ochko: metr, tanga, sindirilgan to'siq va masofa bonuslari (2X paytida ikki barobar)
    this.level = 1;                  // tezlik darajasi 1..10
    this.stage = 0;                  // qiyinlik bosqichi 0..5 (Boshlovchi → Afsonaviy)
    this.bolt = 0; this.boltMax = 1; // Chaqmoq: qolgan masofa, m
    this.best = best;
    this.over = false;
    this.crash = null;
    this.invuln = 0;
    this.stumble = 0;
    this.power = {}; this.powerMax = {};
    for (const k of TIMED) { this.power[k] = 0; this.powerMax[k] = 1; }
    this.bonus = 0;                  // Masofa bonusi bilan qo'shilgan metrlar
    this.luck = makeRng((seed ^ 0x9e3779b9) >>> 0);   // sirli quti va avtopilot uchun (yo'l generatoriga ta'sir qilmaydi)
    this.trailAt = 0;
    this.stats = { jumps: 0, slides: 0, powers: 0, smashed: 0, bumps: 0, doubles: 0, perfect: 0, near: 0, roofM: 0, airCoins: 0, special: 0, gems: 0, doppi: 0, events: 0, eventsOk: 0, combo: 0, lanes: 0, cleanBest: 0, passed: 0 };
    this.combo = 0;                  // ketma-ket toza o'tilgan to'siqlar
    this.ev = null;                  // hozirgi maxsus hodisa
    this.onRoof = false;
    this.zone = this.zones.at(0);
    this.nextMile = 500;
    this.recordShown = best <= 0;
    this.events = [];
    this.out = {};
    this.track.ensure(0);
    if (boost) this.startJet(BOOST_TIME);
    if (this.mods.shield > 0) this.power.shield = this.powerMax.shield = this.mods.shield;   // rank bonusi: boshida qalqon
  }

  emit(type, data) { this.events.push(data ? { type, ...data } : { type }); }

  get distance() { return Math.floor(this.s + this.bonus); }
  get diff() { return diffAt(this.s); }
  /** Ochko (rank bonusi bilan: scoreK) */
  get points() { return Math.floor(this.score * this.scoreK); }
  /** Ochko ko'paytmasi: 2X, 3X, 5X — eng kattasi ishlaydi */
  get mult() { const P = this.power; return (P.quint > 0 ? 5 : P.triple > 0 ? 3 : P.double > 0 ? 2 : 1) * (this.evDef?.score || 1); }
  /** Bitta tanga qiymati: 2X — 2, Tanga yomg'iri — 3; bayram hodisasida yana ×2 */
  get coinValue() { return (this.power.coinRush > 0 ? 3 : this.power.double > 0 ? 2 : 1) * (this.evDef?.coins || 1); }
  get evDef() { return this.ev ? EVENTS[this.ev.id] : null; }
  /** To'siq urilsa ham o'yin tugamaydi (to'siq uchib ketadi) */
  get immune() { const P = this.power; return this.bolt > 0 || P.star > 0 || P.autopilot > 0; }

  input(a) {
    if (this.over) return;
    const prev = this.player.lane, r = this.player.input(a, this.diff);
    if (r === 'lane') { this.emit('lane', { dir: a === 'left' ? -1 : 1 }); this.stats.lanes++; this.nearMiss(prev); }
    else if (r === 'jump') { this.emit('jump'); this.stats.jumps++; this.perfectJump(); }
    else if (r === 'double') { this.emit('double'); this.stats.jumps++; this.stats.doubles++; }
    else if (r === 'slide') { this.emit('slide'); this.stats.slides++; }
    else if (r === 'dive') this.emit('dive');
    else if (r === 'edge') this.emit('edge', { dir: a === 'left' ? -1 : 1 });
    this.lastInput = a;
  }

  step(dt) {
    if (dt <= 0) return;
    const p = this.player, real = dt;
    if (this.over) { this.fall(dt); return; }
    if (this.power.slowmo > 0) dt *= SLOWMO;          // Sekinlik: dunyo va o'yinchi sekinlashadi, kuchaytirgich vaqti esa haqiqiy vaqt bilan
    if (this.evDef?.time) dt *= this.evDef.time;
    this.time += dt;
    if (this.power.autopilot > 0 && this.pilot) this.pilot.tick(real);
    p.jumpK = this.power.superJump > 0 ? 1.7 : 1;
    p.airK = (this.power.superJump > 0 ? 1.2 : 1) * (this.power.lowGrav > 0 ? 1.45 : 1);
    p.small = this.power.shrink > 0;

    let target = p.flying ? P.flyBoost : this.stumble > 3.2 ? 0.78 : 1;
    if (this.bolt > 0) target = Math.max(target, LIGHTNING.mul);
    if (this.evDef?.speed) target *= this.evDef.speed;
    this.mul += (target - this.mul) * (1 - Math.exp(-dt * (this.mul < 0.9 ? 2.6 : 4)));
    this.speed = Math.min(Math.max(LIGHTNING.maxSpeed, speedAt(this.s) * P.flyBoost), speedAt(this.s) * this.mul);

    const from = this.s;
    const n = Math.max(1, Math.ceil(dt / P.maxStep)), h = dt / n;
    for (let i = 0; i < n && !this.over; i++) {
      const s0 = this.s, s1 = s0 + this.speed * h, out = this.out;
      out.landed = out.slid = out.jumped = false;
      const hit = p.step(h, s0, s1, this.track.obs, this.diff, out);
      this.s = s1;
      if (out.landed) {
        this.emit('land', { impact: out.impact });
        if (out.glideLanding) this.shockwave();
        else if (out.pound) this.pound();
      }
      if (out.slid) { this.emit('slide'); this.stats.slides++; }
      if (out.jumped) { this.emit('jump'); this.stats.jumps++; }
      if (hit) this.collide(hit);
      if (this.bolt > 0) { this.bolt -= s1 - s0; if (this.bolt <= 0) this.boltEnd(); }
    }
    this.score += (this.s - from) * SCORE.meter * this.mult;
    // Poyezd tomida yugurish: har metr uchun qo'shimcha ochko
    const roof = p.grounded && p.y > 3.1;
    if (roof) { this.score += (this.s - from) * this.mult; this.stats.roofM += this.s - from; if (!this.onRoof) this.emit('roof'); }
    this.onRoof = roof;
    this.passed(from);

    this.timers(real);
    if (this.power.coinTrail > 0) this.trail();
    this.collect(from, dt);
    this.regions.sync(this.time, this.s); this.regions.plan(this.s + this.horizon);
    this.track.ensure(this.s);
    this.track.prune(this.s);
    this.progress();
    for (const o of this.track.obs) {
      if (o.dead) o.dead = Math.min(1, o.dead + dt / 0.45);
      const d = o.s0 - this.s;
      if (o.k && !o.horn && d < (o.skin === 'express' ? 110 : 62) && d > 0) { o.horn = true; this.emit('horn', { lane: o.lane, kind: o.kind, skin: o.skin }); }
      // ko'rinishi o'zgaradigan to'siq harakatlana boshladi: ovozli ogohlantirish
      if (o.beh && !o.warned && d < o.v * START && d > 0) { o.warned = true; this.emit('obsMove', { beh: o.beh, skin: o.skin, x: o.x }); }
    }
  }

  // Yiqilgandan keyin gavda yerga tushib bo'lsin
  fall(dt) {
    const p = this.player;
    p.slide = 0;
    if (p.y <= 0 || p.grounded) return;
    p.vy -= p.g * dt;
    p.y = Math.max(0, p.y + p.vy * dt);
    if (p.y === 0) p.grounded = true;
  }

  // ---------- To'qnashuv ----------

  collide({ type, o }) {
    const p = this.player;
    // Chaqmoq paytida hech qanday to'siq o'yinni tugatmaydi: yo'lidagi hamma narsani uchirib yuboradi
    if (this.power.ghost > 0) { p.ignore = o.id; return; }                 // Arvoh: to'siqdan o'tib ketadi
    if (this.invuln > 0 || p.gliding || this.immune) { this.smash(o); return; }
    if (type === 'side') {
      if (this.stumble > 0 && this.power.shield <= 0) { this.die('side', o); return; }
      p.bounce(this.diff);
      this.stumble = 4; this.hit();
      this.emit('bump', { dir: Math.sign(o.x - p.x) || 1 });
      return;
    }
    if (this.power.shield > 0) {
      this.power.shield = 0; this.hit();
      this.invuln = 1.1;
      this.smash(o);
      this.blast(this.s, this.s + this.speed * 0.7);
      this.emit('shieldBreak');
      return;
    }
    this.die('front', o);
  }

  die(type, o) {
    // Rank bonusi: qo'shimcha jon — halokat o'rniga to'siq uchirib yuboriladi (bir yugurishda mods.hits marta)
    if (this.hits > 0) {
      this.hits--; this.hit(); this.stumble = 0; this.invuln = Math.max(this.invuln, 1.6);
      this.smash(o); this.blast(this.s, this.s + this.speed * 0.8);
      this.emit('rankSave', { left: this.hits });
      return;
    }
    this.over = true; this.hit();
    this.crash = { type, kind: o.kind, skin: o.skin, moving: !!o.k };
    if (this.player.y > 0.05) this.player.grounded = false;
    this.player.vy = Math.min(this.player.vy, 2);
    this.emit('crash', { how: type });
  }

  smash(o) {
    if (o.dead) return;
    o.dead = 0.01;
    this.stats.smashed++;
    const pts = SCORE.smash * this.mult; this.score += pts;
    this.emit('smash', { x: o.x, s: Math.max(o.s0 + shiftOf(o, this.s), this.s + 0.5), y: Math.min(o.y1, 2), points: pts });
  }

  /** [a, b] oraliqdagi hamma to'siqni uchirib yuboradi (oyoq ostidagisidan tashqari) */
  blast(a, b) {
    const p = this.player;
    for (const o of this.track.obs) {
      const off = shiftOf(o, this.s);
      if (o.dead || o.s1 + off < a || o.s0 + off > b) continue;
      const under = o.s0 + off < this.s + 0.5 && Math.abs(o.x - p.x) < o.hw + 0.5 && o.y1 <= p.y + 0.5;
      if (!under) this.smash(o);
    }
  }

  shockwave() {
    this.invuln = Math.max(this.invuln, 0.9);
    this.blast(this.s + 0.5, this.s + this.speed * 1.1);
    this.emit('shockwave');
  }

  /** Yurak ishlatilganda: turgan joyidan davom etadi */
  revive() {
    if (!this.over) return;
    const p = this.player;
    this.over = false; this.crash = null;
    p.y = 0; p.vy = 0; p.grounded = true; p.slide = 0; p.airT = 0; p.ignore = 0;
    p.flying = p.gliding = false;
    p.moveTo(p.lane, 0.15);
    this.stumble = 0;
    this.mul = 0.45;
    this.invuln = 2.2;
    this.blast(this.s - 6, this.s + speedAt(this.s) * 1.7);
    this.emit('revive');
  }

  // ---------- Kuchaytirgichlar ----------

  startJet(time) {
    const p = this.player;
    this.power.jetpack = this.powerMax.jetpack = time;
    p.flying = true; p.gliding = false; p.slide = 0;
    this.track.skyCoins(this.s + 16, speedAt(this.s) * P.flyBoost * time - 14);
  }

  /** Kuchaytirgichni oladi. Qaytadan olinsa, vaqti (chaqmoqda masofasi) yana to'ladi */
  take(type, pick) {
    this.stats.powers++;
    const D = POWER_DEFS[type];
    if (type === 'mystery') {                          // Sirli quti: boshqa tasodifiy kuchaytirgich
      const list = luckList(pickList(this.stage).filter(([k]) => k !== 'mystery' && k !== 'extraLife'), this.mods.luck || 0);
      const got = this.luck.weighted(list);
      this.emit('power', { power: 'mystery', got });
      this.take(got, { dist: 100 }); this.stats.powers--;
      return;
    }
    if (D?.kind === 'now') { this.instant(type, D); return; }
    if (type === 'lightning') {
      const d = pick?.dist || LIGHTNING.dist[0];
      this.bolt = Math.max(this.bolt, d); this.boltMax = Math.max(this.bolt, d); this.stumble = 0;
      this.emit('power', { power: type, dist: d });
      return;
    }
    const t = this.powerDur(type);
    if (type === 'jetpack') this.startJet(t);
    else this.power[type] = this.powerMax[type] = t;
    if (type === 'autopilot') this.pilot = new Bot(this, this.luck, { tries: 45, horizon: 2.0 });
    this.emit('power', { power: type });
  }

  /** Bonus vaqti (s): do'kon qobiliyati bosqichi, boshqa bonuslar va Sakrash/Oy uchun foiz, rank bonusi (hammasiga) */
  powerDur(type) {
    const M = this.mods, D = POWER_DEFS[type], k = 1 + (M.durPct || 0) / 100;
    if (D && !D.up) return D.dur * (1 + ((type === 'superJump' || type === 'lowGrav') ? M.jumpPct || 0 : M.bonusPct || 0) / 100) * k;
    return (M.dur[type] ?? powerTime(type, 0)) * k;
  }

  /** Darhol ta'sir qiladigan buyumlar */
  instant(type, D) {
    const m = this.mult;
    if (type === 'coinBomb') { const n = D.coins * this.coinValue; this.coins += n; this.score += D.coins * 10 * m; this.emit('power', { power: type, n }); return; }
    if (type === 'scorePack') { const pts = D.points * m; this.score += pts; this.emit('power', { power: type, points: pts }); return; }
    if (type === 'bonusDist') { this.bonus += D.meters; this.score += D.meters * m; this.emit('power', { power: type, meters: D.meters }); return; }
    if (type === 'clearPath') { this.invuln = Math.max(this.invuln, 0.6); this.blast(this.s + 0.5, this.s + D.reach); this.emit('power', { power: type }); this.emit('shockwave'); return; }
    if (type === 'extraLife') { this.emit('power', { power: type }); this.emit('life'); }
  }

  /** Tanga izi: o'yinchi turgan yo'lakda oldinda tangalar paydo bo'ladi (to'siq ustida bo'lsa — ustidan) */
  trail() {
    const at = this.s + 34; if (at < this.trailAt) return;
    this.trailAt = at + 2.2;
    const x = LANE_X[this.player.lane]; let y = 0.95;
    for (const o of this.track.obs) if (!o.dead && Math.abs(o.x - x) < o.hw && at > o.s0 - 1 && at < o.s1 + 1) y = Math.max(y, (o.walk ? o.y1 : o.y0 > 1 ? 0 : o.y1) + 0.95);
    this.track.coin(at, x, y);
  }

  /** Chaqmoq tugadi: tezlik silliq qaytadi, qisqa vaqt to'siqlar urmaydi, oldidagi eng yaqin to'siqlar uchirib yuboriladi */
  boltEnd() {
    this.bolt = 0;
    this.invuln = Math.max(this.invuln, LIGHTNING.grace);
    this.blast(this.s + 0.5, this.s + speedAt(this.s) * 0.9);
    this.emit('powerEnd', { power: 'lightning' });
  }

  timers(dt) {
    if (this.invuln > 0) this.invuln -= dt;
    if (this.stumble > 0) this.stumble -= dt;
    for (const k in this.power) {
      if (this.power[k] <= 0) continue;
      this.power[k] -= dt;
      if (this.power[k] <= 0) {
        this.power[k] = 0;
        if (k === 'jetpack') { this.player.flying = false; this.player.gliding = true; this.player.vy = 0; this.player.g = 32; }
        this.emit('powerEnd', { power: k });
      }
    }
  }

  // ---------- Tangalar ----------

  collect(from, dt) {
    const p = this.player, cy = p.y + (p.slide > 0 ? 0.55 : 0.95), s = this.s;
    const P = this.power, magnet = P.magnet > 0 || P.superMagnet > 0 || this.ev?.id === 'magnetStorm';
    const reach = P.vacuum > 0 ? 60 : P.superMagnet > 0 ? 40 : 15, high = P.vacuum > 0 || P.superMagnet > 0 ? 99 : 7;
    for (const c of this.track.coins) {
      if (c.st === 2 || c.s > s + Math.max(18, reach + 2)) continue;
      if (c.st === 1) {
        c.t += dt / 0.26;
        if (c.t >= 1) this.gain(c);
        continue;
      }
      if ((magnet || P.vacuum > 0) && c.s > s - 1.5 && c.s < s + reach && Math.abs(c.y - cy) < high) { c.st = 1; c.t = 0; continue; }
      if (c.s > from - 0.7 && c.s < s + 0.7 && Math.abs(c.x - p.x) < 0.95 && Math.abs(c.y - cy) < 1.15) this.gain(c);
    }
    for (const k of this.track.picks) {
      if (k.taken || k.s < from - 0.9 || k.s > s + 0.9) continue;
      if (Math.abs(k.x - p.x) < 1.1 && Math.abs(k.y - cy) < 1.5) { k.taken = true; this.take(k.type, k); }
    }
  }

  gain(c) {
    c.st = 2;
    if (c.kind) {                                      // oltin do'ppi, javohir
      const S = SPECIAL_COINS[c.kind], pts = S.points * this.mult;
      this.coins += S.coins; this.score += pts; this.stats.special++; this.stats[c.kind === 'doppi' ? 'doppi' : 'gems']++;
      this.emit('special', { kind: c.kind, coins: S.coins, points: pts }); return;
    }
    const v = this.coinValue, air = !this.player.grounded, pts = (SCORE.coin + (air ? 5 : 0)) * this.mult;   // havoda yig'ilgan tanga +5
    if (air) this.stats.airCoins++;
    this.coins += v; this.score += pts;
    this.emit('coin', { x: c.x, y: c.y, s: c.s, value: v, points: pts, pulled: c.t > 0 });
  }

  // ---------- Harakat mahorati ----------

  /** Mukammal sakrash: to'siq oldidan oxirgi lahzada sakrasa — bonus */
  perfectJump() {
    const p = this.player, v = Math.max(this.speed, 1);
    for (const o of this.track.obs) {
      if (o.dead || !JUMPABLE(o) || Math.abs(o.x - p.x) > o.hw) continue;
      const d = o.s0 + shift(o, this.s) - this.s;
      if (d > 0.3 && d < v * 0.3) { const pts = 50 * this.mult; this.score += pts; this.combo++; this.stats.perfect++; this.emit('perfect', { points: pts }); return; }
    }
  }
  /** Xavfli chetlanish: yo'lakdan chiqmaganda urilib ketardi */
  nearMiss(lane) {
    const p = this.player, v = Math.max(this.speed, 1), x = LANE_X[lane];
    for (const o of this.track.obs) {
      if (o.dead || Math.abs(o.x - x) > o.hw) continue;
      const d = o.s0 + shift(o, this.s) - this.s;
      if (d > 0.3 && d < v * 0.35 && o.y0 < p.y + p.height && o.y1 > p.y + P.step) { const pts = 30 * this.mult; this.score += pts; this.combo++; this.stats.near++; this.emit('near', { points: pts }); return; }
    }
  }
  /** To'siqqa urilish (yonidan yoki qobiq sinishi): kombo va "toza masofa" uziladi */
  hit() { const S = this.stats; S.bumps++; this.combo = 0; S.cleanBest = Math.max(S.cleanBest, this.s - this.cleanFrom); this.cleanFrom = this.s; }

  /** Shu qadamda orqada qolgan to'siqlar: kombo oshadi */
  passed(from) {
    const p = this.player;
    for (const o of this.track.obs) {
      if (o.dead || o.counted) continue;
      const end = o.s1 + shift(o, this.s);
      if (end <= this.s && end > from - 3 && Math.abs(o.x - p.x) < o.hw + 3) {
        o.counted = true; this.combo++; this.stats.passed++; this.stats.combo = Math.max(this.stats.combo, this.combo);
        this.score += Math.min(this.combo, 50) * 2 * this.mult * (this.evDef?.combo || 1);
      }
    }
  }
  /** Yer silkinishi: sho'ng'ib tushganda oldidagi past to'siqlar uchib ketadi */
  pound() {
    for (const o of this.track.obs) {
      const a = o.s0 + shift(o, this.s);
      if (!o.dead && JUMPABLE(o) && o.kind !== 'pit' && a > this.s - 0.5 && a < this.s + 7 && Math.abs(o.x - this.player.x) < o.hw + 1.4) this.smash(o);
    }
    this.emit('pound');
  }

  // ---------- Maxsus hodisalar ----------

  events2() {
    if (this.ev && this.s >= this.ev.b) {
      const D = this.evDef, ok = !!D.clean && this.stats.bumps === this.evBumps, reward = ok ? D.clean * this.mult : 0;
      this.score += reward; if (ok) this.stats.eventsOk++;
      this.emit('eventEnd', { id: this.ev.id, ok, reward, clean: !!D.clean }); this.ev = null;
    }
    if (!this.ev) for (const e of this.track.events) {
      if (e.done || this.s < e.a) continue;
      e.done = true; if (this.s >= e.b) continue;
      this.ev = e; this.evBumps = this.stats.bumps; this.stats.events++;
      this.emit('event', { id: e.id, a: e.a, b: e.b }); break;
    }
  }

  progress() {
    this.events2();
    const z = this.zones.at(this.s);
    if (z !== this.zone) { this.zone = z; this.emit('zone', { biome: z.biome, mood: z.mood }); }
    const R = this.regions, k = R.at(this.s), nb = R.start(k + 1);
    if (k !== this.region) { this.region = k; this.visited.add(R.key(k)); this.emit('region', { k, key: R.key(k) }); }
    if (nb !== undefined && this.nextShown <= k && nb - this.s < Math.max(60, this.speed * 5.5)) { this.nextShown = k + 1; this.emit('regionNext', { k: k + 1, key: R.key(k + 1), at: nb }); }
    const lv = speedLevel(this.s); if (lv > this.level) { this.level = lv; this.emit('level', { level: lv }); }
    const st = stageAt(this.s); if (st > this.stage) { this.stage = st; this.emit('stage', { stage: st }); }
    if (this.s >= this.nextMile) { const pts = SCORE.mile * this.mult; this.score += pts; this.emit('bonus', { points: pts }); }
    if (!this.recordShown && this.s > this.best) { this.recordShown = true; this.emit('record'); }
    else if (this.s >= this.nextMile) { this.emit('milestone', { m: this.nextMile }); }
    if (this.s >= this.nextMile) this.nextMile += this.nextMile >= 2000 ? 1000 : 500;
  }
}

