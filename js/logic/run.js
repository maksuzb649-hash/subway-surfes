import {
  PHYS as P, BOOST_TIME, GEN_AHEAD, LIGHTNING, SCORE, speedAt, diffAt, powerTime, speedLevel,
} from '../config.js';
import { makeRng } from './rng.js';
import { Track } from './track.js';
import { Player, shiftOf } from './player.js';
import { zoneAt } from './zones.js';
import { RegionClock } from './regions.js';

/**
 * Bitta yugurish: o'yinchi, yo'l, tangalar, kuchaytirgichlar.
 * Tashqariga faqat holat va `events` ro'yxatini beradi — grafika va ovoz shundan foydalanadi.
 */
export class Run {
  constructor({ seed = (Math.random() * 2 ** 32) >>> 0, upgrades = {}, tutorial = false, boost = false, best = 0, region = 0 } = {}) {
    this.seed = seed;
    this.upgrades = upgrades;
    // Viloyatlar: har 60 soniyada almashadi (faqat ko'rinish — yo'l va to'siqlar bunga bog'liq emas)
    this.regions = new RegionClock(region); this.regions.plan(GEN_AHEAD + 60);
    this.region = 0; this.nextShown = 0;
    this.track = new Track(makeRng(seed), { tutorial, jetLevel: upgrades.jetpack || 0, regions: this.regions });
    this.player = new Player();
    this.s = 0;
    this.time = 0;
    this.speed = P.speedStart;
    this.mul = 0.35;                 // joyidan qo'zg'alish
    this.coins = 0;
    this.score = 0;                  // ochko: metr, tanga, sindirilgan to'siq va masofa bonuslari (2X paytida ikki barobar)
    this.level = 1;                  // tezlik darajasi 1..10
    this.bolt = 0; this.boltMax = 1; // Chaqmoq: qolgan masofa, m
    this.best = best;
    this.over = false;
    this.crash = null;
    this.invuln = 0;
    this.stumble = 0;
    this.power = { magnet: 0, shield: 0, double: 0, jetpack: 0 };
    this.powerMax = { magnet: 1, shield: 1, double: 1, jetpack: 1 };
    this.stats = { jumps: 0, slides: 0, powers: 0, smashed: 0 };
    this.zone = zoneAt(0);
    this.nextMile = 500;
    this.recordShown = best <= 0;
    this.events = [];
    this.out = {};
    this.track.ensure(0);
    if (boost) this.startJet(BOOST_TIME);
  }

  emit(type, data) { this.events.push(data ? { type, ...data } : { type }); }

  get distance() { return Math.floor(this.s); }
  get diff() { return diffAt(this.s); }
  get points() { return Math.floor(this.score); }
  /** Ochko ko'paytmasi: 2X paytida 2 */
  get mult() { return this.power.double > 0 ? 2 : 1; }

  input(a) {
    if (this.over) return;
    const r = this.player.input(a, this.diff);
    if (r === 'lane') this.emit('lane', { dir: a === 'left' ? -1 : 1 });
    else if (r === 'jump') { this.emit('jump'); this.stats.jumps++; }
    else if (r === 'slide') { this.emit('slide'); this.stats.slides++; }
    else if (r === 'dive') this.emit('dive');
    else if (r === 'edge') this.emit('edge', { dir: a === 'left' ? -1 : 1 });
    this.lastInput = a;
  }

  step(dt) {
    if (dt <= 0) return;
    const p = this.player;
    if (this.over) { this.fall(dt); return; }
    this.time += dt;

    let target = p.flying ? P.flyBoost : this.stumble > 3.2 ? 0.78 : 1;
    if (this.bolt > 0) target = Math.max(target, LIGHTNING.mul);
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
      }
      if (out.slid) { this.emit('slide'); this.stats.slides++; }
      if (out.jumped) { this.emit('jump'); this.stats.jumps++; }
      if (hit) this.collide(hit);
      if (this.bolt > 0) { this.bolt -= s1 - s0; if (this.bolt <= 0) this.boltEnd(); }
    }
    this.score += (this.s - from) * SCORE.meter * this.mult;

    this.timers(dt);
    this.collect(from, dt);
    this.regions.sync(this.time, this.s); this.regions.plan(this.s + GEN_AHEAD + 60);
    this.track.ensure(this.s);
    this.track.prune(this.s);
    this.progress();
    for (const o of this.track.obs) {
      if (o.dead) o.dead = Math.min(1, o.dead + dt / 0.45);
      if (o.k && !o.horn && o.s0 - this.s < 62 && o.s0 > this.s) { o.horn = true; this.emit('horn', { lane: o.lane }); }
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
    if (this.invuln > 0 || p.gliding || this.bolt > 0) { this.smash(o); return; }
    if (type === 'side') {
      if (this.stumble > 0 && this.power.shield <= 0) { this.die('side', o); return; }
      p.bounce(this.diff);
      this.stumble = 4;
      this.emit('bump', { dir: Math.sign(o.x - p.x) || 1 });
      return;
    }
    if (this.power.shield > 0) {
      this.power.shield = 0;
      this.invuln = 1.1;
      this.smash(o);
      this.blast(this.s, this.s + this.speed * 0.7);
      this.emit('shieldBreak');
      return;
    }
    this.die('front', o);
  }

  die(type, o) {
    this.over = true;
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
    if (type === 'lightning') {
      const d = pick?.dist || LIGHTNING.dist[0];
      this.bolt = Math.max(this.bolt, d); this.boltMax = Math.max(this.bolt, d); this.stumble = 0;
      this.emit('power', { power: type, dist: d });
      return;
    }
    const t = powerTime(type, this.upgrades[type] || 0);
    if (type === 'jetpack') this.startJet(t);
    else this.power[type] = this.powerMax[type] = t;
    this.emit('power', { power: type });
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
    const magnet = this.power.magnet > 0;
    for (const c of this.track.coins) {
      if (c.st === 2 || c.s > s + 18) continue;
      if (c.st === 1) {
        c.t += dt / 0.26;
        if (c.t >= 1) this.gain(c);
        continue;
      }
      if (magnet && c.s > s - 1.5 && c.s < s + 15 && Math.abs(c.y - cy) < 7) { c.st = 1; c.t = 0; continue; }
      if (c.s > from - 0.7 && c.s < s + 0.7 && Math.abs(c.x - p.x) < 0.95 && Math.abs(c.y - cy) < 1.15) this.gain(c);
    }
    for (const k of this.track.picks) {
      if (k.taken || k.s < from - 0.9 || k.s > s + 0.9) continue;
      if (Math.abs(k.x - p.x) < 1.1 && Math.abs(k.y - cy) < 1.5) { k.taken = true; this.take(k.type, k); }
    }
  }

  gain(c) {
    c.st = 2;
    const v = this.mult, pts = SCORE.coin * v;
    this.coins += v; this.score += pts;
    this.emit('coin', { x: c.x, y: c.y, s: c.s, value: v, points: pts, pulled: c.t > 0 });
  }

  progress() {
    const z = zoneAt(this.s);
    if (z !== this.zone) { this.zone = z; this.emit('zone', { biome: z.biome, mood: z.mood }); }
    const R = this.regions, k = R.at(this.s), nb = R.start(k + 1);
    if (k !== this.region) { this.region = k; this.emit('region', { k, key: R.key(k) }); }
    if (nb !== undefined && this.nextShown <= k && nb - this.s < Math.max(60, this.speed * 5.5)) { this.nextShown = k + 1; this.emit('regionNext', { k: k + 1, key: R.key(k + 1), at: nb }); }
    const lv = speedLevel(this.s); if (lv > this.level) { this.level = lv; this.emit('level', { level: lv }); }
    if (this.s >= this.nextMile) { const pts = SCORE.mile * this.mult; this.score += pts; this.emit('bonus', { points: pts }); }
    if (!this.recordShown && this.s > this.best) { this.recordShown = true; this.emit('record'); }
    else if (this.s >= this.nextMile) { this.emit('milestone', { m: this.nextMile }); }
    if (this.s >= this.nextMile) this.nextMile += this.nextMile >= 2000 ? 1000 : 500;
  }
}

