import * as THREE from 'three';
import { PHYS, clamp, lerp } from '../config.js';

const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));

/** Kamera: menyuda qahramon oldida, o'yinda orqasidan ergashadi */
export class CameraRig {
  constructor(camera) {
    this.cam = camera; this.pos = new THREE.Vector3(0, 1.5, 4); this.look = new THREE.Vector3(0, 1, 0); this.fov = 40;
    this.tp = new THREE.Vector3(); this.tl = new THREE.Vector3(); this.shake = 0; this.t = 0; this.gy = 0; this.calm = false;
  }
  kick(v) { this.shake = Math.max(this.shake, this.calm ? v * 0.25 : v); }

  /** st: { mode, x, y, ground, fast 0..1, fly, slide, baseFov, aspect, deadT } */
  update(dt, st, snap) {
    this.t += dt;
    const P = this.tp, L = this.tl; let fov = st.baseFov, rate = 7, lookRate = 9;
    if (st.mode === 'look') {
      // Rank/mahsulot sahifasi: bo'sh joy ekranning tepasida. Kamera yer ostiga tushmasligi uchun balandda turib, pastroqqa
      // qaraydi — qahramon shu bo'sh joyning o'rtasida ko'rinadi
      const f = st.frame, k = Math.tan(20 * Math.PI / 180), d = clamp(1.98 / (2 * k * f.h), 3.1, 9.5), x = -f.cx * k * st.aspect * d;
      const yc = 1.35, ah = Math.atan((0.9 - yc) / d), av = ah - Math.atan(f.cy * k);
      P.set(x, yc, d); L.set(x, yc + d * Math.tan(av), 0); fov = 40; rate = 3.6; lookRate = 4.4;
    } else if (st.mode === 'menu' || st.mode === 'heroes') {
      // Qahramon ekrandagi bo'sh joyga (yozuv va tugmalar orasiga) aniq sig'adi
      const f = st.frame, k = Math.tan(20 * Math.PI / 180), d = clamp(1.98 / (2 * k * f.h), 3.1, 9.5);
      const a = st.mode === 'menu' ? Math.sin(this.t * 0.32) * 0.14 : 0, y = 0.88 - f.cy * k * d;
      P.set(Math.sin(a) * d - f.cx * k * st.aspect * d, y + 0.34, Math.cos(a) * d); L.set(-f.cx * k * st.aspect * d, y, 0); fov = 40; rate = 3.6; lookRate = 4.4;
    } else {
      this.gy = damp(this.gy, st.fly ? st.y : st.ground, st.fly ? 3 : st.ground > this.gy ? 7 : 5, dt);
      const g = this.gy, up = clamp((st.y - st.ground) / PHYS.jumpH, 0, 1);
      const b = st.bolt || 0;                     // chaqmoq: kamera pastroq va orqaroq, ko'rish burchagi kengroq — tezlik seziladi
      P.set(st.x * 0.74, 3.75 + g * 0.9 + (st.fly ? 0 : up * 0.45) - st.slide * 0.35 - b * 0.45, 6.0 + st.fast * 0.5 + (st.fly ? 1.1 : 0) + b * 0.9);
      L.set(st.x * 0.84, 1.25 + g * (st.fly ? 0.86 : 0.82) + (st.fly ? 0 : up * 0.35) - b * 0.15, -8);
      fov = st.baseFov + st.fast * 8 + (st.fly ? 5 : 0) + b * 9; rate = 11; lookRate = 13;
      if (st.mode === 'dead') { P.set(st.x * 0.7, 3.0 + g * 0.9, 5.4); L.set(st.x, 0.75 + g, -0.6); fov = st.baseFov - 8; rate = 2.4; lookRate = 3.4; }
    }
    if (st.ease !== undefined) { rate *= st.ease; lookRate *= st.ease; }
    if (snap) { this.pos.copy(P); this.look.copy(L); this.fov = fov; this.gy = st.ground || 0; }
    else {
      const lat = st.mode === 'play' ? 13 : rate;                                       // yon tomonga tezroq ergashadi
      this.pos.x = damp(this.pos.x, P.x, lat, dt); this.pos.y = damp(this.pos.y, P.y, rate, dt); this.pos.z = damp(this.pos.z, P.z, rate * 0.7, dt);
      this.look.x = damp(this.look.x, L.x, lat, dt); this.look.y = damp(this.look.y, L.y, lookRate, dt); this.look.z = damp(this.look.z, L.z, lookRate, dt); this.fov = damp(this.fov, fov, 3.4, dt);
    }
    const c = this.cam; c.position.copy(this.pos);
    if (this.shake > 0.002) {
      const s = this.shake; c.position.x += Math.sin(this.t * 71) * s * 0.4; c.position.y += Math.sin(this.t * 87 + 1) * s * 0.34; this.shake *= Math.exp(-6.5 * dt);
    } else this.shake = 0;
    c.lookAt(this.look); c.rotateZ(lerp(0, (this.look.x - this.pos.x) * -0.05, st.mode === 'play' ? 1 : 0));
    if (Math.abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
}
