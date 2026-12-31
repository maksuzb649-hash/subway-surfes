import { PHYS as P, LANE_X, SLIDE, clamp, lerp, slideHeight } from '../config.js';
import { SHRINK } from './powers.js';

// O'yinchi fizikasi. Three.js'ga bog'liq emas — shu sabab testlarda ham aynan shu kod ishlaydi.

/** Harakatlanuvchi poyezdning siljishi: o'yinchi yaqinlashgan sari unga qarab keladi. */
export const shiftOf = (o, s) => (o.k ? o.k * Math.min(o.act, o.s0 - s) : 0);

/** To'siqning s nuqtadagi ust balandligi (rampada qiya) */
function topAt(o, s) {
  return o.ramp ? o.y1 * clamp((s - o.s0) / (o.s1 - o.s0), 0, 1) : o.y1;
}

const S_BIT = 1, X_BIT = 2, Y_BIT = 4;

/** O'yinchi qutisi to'siq bilan qaysi o'qlar bo'yicha ustma-ust turibdi */
function overlap(o, s, x, y, h) {
  const off = shiftOf(o, s);
  let bits = 0;
  if (s + P.halfD > o.s0 + off && s - P.halfD < o.s1 + off) bits |= S_BIT;
  if (Math.abs(x - o.x) < o.hw + P.halfW) bits |= X_BIT;
  if (topAt(o, s + P.halfD) > y + P.step && o.y0 < y + h) bits |= Y_BIT;
  return bits;
}

export class Player {
  constructor() { this.reset(); }

  reset() {
    this.lane = 1; this.prevLane = 1;
    this.x = 0; this.fromX = 0; this.laneT = 1; this.laneDur = P.laneT0;
    this.y = 0; this.vy = 0; this.g = 32;
    this.grounded = true; this.airT = 0;
    this.slide = 0; this.slideDur = P.slideT0;
    this.jumpBuf = 0; this.slideBuf = false;
    this.flying = false; this.gliding = false;
    this.ignore = 0;               // vaqtincha e'tiborga olinmaydigan to'siq raqami
    this.jumps = 0;
    this.jumpK = 1; this.airK = 1; // Prujina (balandroq) va Oy (havoda uzoqroq) kuchaytirgichlari
    this.small = false;            // Kichrayish: bo'y ikki barobar past
    this.doubled = false;          // havoda ikkinchi sakrash ishlatildimi
  }

  clone() { return Object.assign(Object.create(Player.prototype), this); }

  /** Sirg'alish ulushi 0..1 (sirg'almayotgan bo'lsa -1) */
  get slideP() { return this.slide > 0 ? 1 - this.slide / this.slideDur : -1; }
  /** To'qnashuv qutisining balandligi: sirg'alishda animatsiya bilan birga pasayib-ko'tariladi */
  get height() { return (this.slide > 0 ? slideHeight(this.slideP) : P.standH) * (this.small ? SHRINK : 1); }
  get vx() { return this.laneT < 1 ? Math.sign(LANE_X[this.lane] - this.fromX) : 0; }

  /** a: 'left' | 'right' | 'jump' | 'slide'. Nima sodir bo'lganini qaytaradi. */
  input(a, diff) {
    if (a === 'left' || a === 'right') {
      const n = this.lane + (a === 'left' ? -1 : 1);
      if (n < 0 || n > 2) return 'edge';
      this.prevLane = this.lane;
      // ketma-ket ikki surish: ikkinchi o'tish tezroq (ikki yo'lakka tez o'tish)
      this.moveTo(n, lerp(P.laneT0, P.laneT1, diff) * (this.laneT < 1 ? 0.72 : 1));
      return 'lane';
    }
    if (this.flying || this.gliding) return null;
    if (a === 'jump') {
      if (this.grounded || this.airT < P.coyote && this.vy <= 0) { this.jump(diff); return 'jump'; }
      // Havoda (ko'tarilayotganda yoki baland turganda) — ikkinchi sakrash; yerga yaqinlashib qolganda — qo'nganda sakraydi
      const h = Math.max(0, this.y - (this.base || 0)), land = (this.vy + Math.sqrt(this.vy * this.vy + 2 * this.g * h)) / this.g;
      if (!this.doubled && !this.noDouble && land > 0.2) { this.doubleJump(diff); return 'double'; }
      this.jumpBuf = P.buffer; this.slideBuf = false;
      return null;
    }
    if (a === 'slide') {
      this.jumpBuf = 0;
      if (this.grounded) { this.startSlide(diff); return 'slide'; }
      this.vy = Math.min(this.vy, -P.diveV); this.slideBuf = true;
      return 'dive';
    }
    return null;
  }

  moveTo(lane, dur) { this.lane = lane; this.fromX = this.x; this.laneT = 0; this.laneDur = dur; }

  jump(diff) {
    const T = lerp(P.jumpT0, P.jumpT1, diff) * this.airK, H = P.jumpH * this.jumpK;
    this.g = 8 * H / (T * T);
    this.vy = 4 * H / T;
    this.grounded = false; this.airT = 0; this.slide = 0;
    this.jumpBuf = 0; this.slideBuf = false; this.doubled = false;
    this.jumps++;
  }

  /** Ikkinchi sakrash: biroz pastroq va qisqaroq, turgan balandligidan boshlanadi */
  doubleJump(diff) {
    const T = lerp(P.jumpT0, P.jumpT1, diff) * this.airK * 0.8, H = P.jumpH * this.jumpK * 0.75;
    this.g = 8 * H / (T * T); this.vy = 4 * H / T;
    this.doubled = true; this.slide = 0; this.jumpBuf = 0; this.slideBuf = false;
    this.jumps++;
  }

  startSlide(diff) {
    this.slideBuf = false;
    if (this.slide > 0) {
      // Sirg'alayotganda yana pastga sursa — boshidan boshlanmaydi (aks holda gavda bir zum tik turib qolardi):
      // eng past holat uzayadi, quti hech qachon yuqoriga sakramaydi
      const hold = SLIDE.warp[1][0];
      if (this.slideP > hold) this.slide = this.slideDur * (1 - hold);
      return;
    }
    this.slideDur = lerp(P.slideT0, P.slideT1, diff);
    this.slide = this.slideDur;
  }

  /** Oyoq ostidagi eng baland yuza */
  support(s, x, y, obs) {
    let best = 0;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (!o.walk || o.dead) continue;
      const off = shiftOf(o, s);
      if (s + P.halfD <= o.s0 + off || s - P.halfD >= o.s1 + off) continue;
      if (Math.abs(x - o.x) >= o.hw + P.halfW) continue;
      const top = topAt(o, s + P.halfD);
      if (top <= y + P.step && top > best) best = top;
    }
    return best;
  }

  /**
   * Bir qadam. s0 → s1: shu qadamda bosib o'tilgan masofa.
   * To'qnashuv bo'lsa {type:'front'|'side', o} qaytaradi, bo'lmasa null.
   */
  step(dt, s0, s1, obs, diff, out) {
    const px = this.x, py = this.y, ph = this.height;

    // Yon tomonga: tez boshlanib, yumshoq to'xtaydi
    if (this.laneT < 1) {
      this.laneT = Math.min(1, this.laneT + dt / this.laneDur);
      const t = this.laneT, e = t * (2 - t);
      this.x = lerp(this.fromX, LANE_X[this.lane], lerp(t, e, 0.6));
    }

    if (this.jumpBuf > 0) this.jumpBuf -= dt;
    if (this.slide > 0) this.slide = Math.max(0, this.slide - dt);

    // Yuqoriga / pastga
    if (this.flying) {
      this.y += (P.flyY - this.y) * (1 - Math.exp(-3.6 * dt));
      this.vy = 0; this.grounded = false; this.airT += dt; this.slide = 0;
    } else {
      const base = this.support(s1, this.x, Math.max(this.y, py), obs); this.base = base;
      if (this.grounded) {
        if (base < this.y - 0.06) { this.grounded = false; this.airT = 0; this.vy = 0; }
        else this.y = base;
      }
      if (!this.grounded) {
        this.airT += dt;
        this.vy -= this.g * dt;
        if (this.gliding) this.vy = Math.max(this.vy, -P.glideV);
        this.y += this.vy * dt;
        if (this.vy <= 0 && this.y <= base) {
          const impact = -this.vy;
          this.y = base; this.vy = 0; this.grounded = true; this.doubled = false;
          const wasGliding = this.gliding;
          this.gliding = false;
          // Pastga sho'ng'ib qattiq tushsa — yer silkinadi: oldidagi past to'siqlar uchib ketadi
          if (out) { out.landed = true; out.impact = impact; out.glideLanding = wasGliding; out.pound = this.slideBuf && impact > 15; }
          if (this.slideBuf) { this.startSlide(diff); if (out) out.slid = true; }
          else if (this.jumpBuf > 0) { this.jump(diff); if (out) out.jumped = true; }
        }
      }
    }

    if (this.flying) return null;

    // To'qnashuv: qaysi o'q yangi kesishgan bo'lsa, urilish o'sha tomondan
    const h = this.height;
    let hit = null;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.dead) continue;
      if (o.s1 < s1 - 60 || o.s0 - s1 > 4 && !o.k) continue;
      const now = overlap(o, s1, this.x, this.y, h);
      if (this.ignore === o.id && (now & (S_BIT | X_BIT)) !== (S_BIT | X_BIT)) this.ignore = 0;
      if (now !== 7 || this.ignore === o.id) continue;
      const was = overlap(o, s0, px, py, ph);

      if (!(was & S_BIT)) {
        // Oldindan urildi. Faqat burchagi tegsa — kechiramiz.
        const depth = o.hw + P.halfW - Math.abs(this.x - o.x);
        if (depth < 0.38 && this.laneT < 1) {
          const away = this.vx !== 0 && Math.sign(this.x - o.x) === this.vx;
          if (away) { this.ignore = o.id; continue; }
          hit = { type: 'side', o }; continue;
        }
        return { type: 'front', o };
      }
      if (!(was & X_BIT)) { hit = { type: 'side', o }; continue; }
      // Pastdan/yuqoridan tegdi (masalan, to'siq tagida turib ketdi) — jazolamaymiz
      this.ignore = o.id;
    }
    return hit;
  }

  /** Yoniga urilganda oldingi yo'lakka qaytadi */
  bounce(diff) {
    const back = this.prevLane;
    this.prevLane = this.lane;
    this.moveTo(back, lerp(P.laneT0, P.laneT1, diff) * 0.9);
  }
}
