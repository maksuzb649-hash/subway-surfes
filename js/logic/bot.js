// Sinov boti va Avtopilot kuchaytirgichi: oldindagi 2-3 soniyani o'yinning haqiqiy fizikasi bilan hisoblab, harakat tanlaydi.
import { speedAt, diffAt } from '../config.js';
import { shiftOf } from './player.js';

// Sinov boti: oldindagi 2-3 soniyani o'yinning haqiqiy fizikasi bilan hisoblab, omon qoladigan
// harakatlarni tanlaydi. Bot o'ta olsa, demak yo'lda har doim chiqish bor.
const ACTS = ['left', 'right', 'jump', 'slide'];

export class Bot {
  constructor(run, rng, { minGap = 0.24, horizon = 2.4, tries = 260, greedy = 0.5, slack = 0.06 } = {}) {
    Object.assign(this, { run, rng, minGap, horizon, tries, greedy, slack });
    this.plan = []; this.t = 0; this.cool = 0; this.fails = 0; this.acts = 0; this.near = [];
  }

  /** shift: buyruqlar shuncha soniya kech/erta berilsa nima bo'ladi */
  simulate(plan, shift = 0) {
    const run = this.run, p = run.player.clone(), dt = 1 / 90;
    let s = run.s, t = 0, i = 0, got = 0;
    const mul = Math.max(run.mul, 0.9);
    for (; t < this.horizon; t += dt) {
      while (i < plan.length && plan[i].t + shift <= t) p.input(plan[i++].a, diffAt(s));
      const s1 = s + speedAt(s) * mul * dt;
      if (p.step(dt, s, s1, this.near, diffAt(s), null)) return { t, got };
      s = s1;
      if (this.greedy > 0) for (const c of this.coins) if (!c.hit && Math.abs(c.s - s) < 0.5 && Math.abs(c.x - p.x) < 0.9 && Math.abs(c.y - p.y - 0.95) < 1.1) { c.hit = 1; got++; }
    }
    if (this.greedy > 0) for (const c of this.coins) c.hit = 0;
    return { t: this.horizon, got };
  }

  randomPlan() {
    const r = this.rng, plan = [];
    let t = Math.max(this.cool, 0) + r.range(0, 0.7);
    const n = r.int(1, 4);
    for (let i = 0; i < n && t < this.horizon; i++) {
      plan.push({ t, a: r.pick(ACTS) });
      t += r.range(this.minGap, 0.9);
    }
    return plan;
  }

  /** Oldindagi qatorlarga moslab reja tuzadi: yo'lak tanlaydi, vaqtida sakraydi yoki sirpanadi */
  guidedPlan() {
    const r = this.rng, run = this.run, v = speedAt(run.s) * Math.max(run.mul, 0.9);
    const rows = [];
    for (const o of this.near) {
      const at = (o.s0 + (o.k ? 0 : 0) - run.s) / v;
      if (at > 0.02 && at < this.horizon && !rows.some((x) => Math.abs(x - at) < 0.12)) rows.push(at);
    }
    rows.sort((a, b) => a - b);
    const plan = [];
    let lane = run.player.lane, t = Math.max(this.cool, 0);
    for (const at of rows) {
      const goal = r.chance(0.35) ? lane : r.int(0, 2);
      let when = t + r.range(0, Math.max(0, at - t - 0.25) * 0.7);
      while (lane !== goal) {
        const dir = goal > lane ? 1 : -1;
        plan.push({ t: when, a: dir > 0 ? 'right' : 'left' });
        lane += dir; when += this.minGap; t = when;
      }
      const act = r.next();
      if (act < 0.7) {
        const jump = act < 0.35;
        const w = Math.max(t, at - r.range(0.06, jump ? 0.36 : 0.5));
        plan.push({ t: w, a: jump ? 'jump' : 'slide' });
        t = w + this.minGap;
      }
      if (rows.length > 3 && r.chance(0.3)) break;
    }
    return plan;
  }

  think() {
    const run = this.run, reach = this.horizon * speedAt(run.s) * 1.1 + 10;
    this.near = run.track.obs.filter((o) => !o.dead && o.s0 + shiftOf(o, run.s) - reach < run.s && o.s1 > run.s - 3);
    this.coins = this.greedy > 0 ? run.track.coins.filter((c) => c.s < run.s + reach).map((c) => ({ s: c.s, x: c.x, y: c.y, hit: 0 })) : [];
    let best = this.plan, res = this.simulate(best);
    const ok = (r) => r.t >= this.horizon;
    // Reja biroz kechiksa ham, ertaroq bo'lsa ham o'tishi kerak — odam ham aniq soniyada bosmaydi
    const firm = (pl) => ok(this.simulate(pl, this.slack)) && ok(this.simulate(pl, -this.slack));
    const value = (r, pl) => r.t * 100 + (ok(r) ? r.got * this.greedy - pl.length * 0.4 : 0);
    let bv = value(res, best) - (ok(res) && !firm(best) ? 60 : 0);
    const tries = bv > this.horizon * 100 - 20 ? Math.round(this.tries * 0.12) : this.tries;
    const r01 = this.rng.next;
    for (let i = 0; i < tries; i++) {
      const pl = i === 0 ? [] : r01() < 0.75 ? this.guidedPlan() : this.randomPlan();
      const r = this.simulate(pl), v = value(r, pl);
      if (v > bv && (!ok(r) || firm(pl))) { bv = v; best = pl; res = r; }
    }
    this.plan = best;
    if (!ok(res)) this.fails++;
  }

  tick(dt) {
    if (this.run.over) return;
    this.cool -= dt; this.t -= dt;
    if (this.t <= 0) { this.think(); this.t = 0.1; }
    for (const a of this.plan) a.t -= dt;
    while (this.plan.length && this.plan[0].t <= 0) {
      const a = this.plan.shift();
      this.run.input(a.a);
      this.cool = this.minGap; this.acts++;
    }
  }
}
