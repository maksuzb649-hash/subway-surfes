import * as THREE from 'three';
import { VIEW_AHEAD } from '../../config.js';

// Dunyodagi jonli obyektlar: uchar mashinalar, baliqlar galasi, suzuvchi asteroidlar, lava uchqunlari, jonzotlar,
// suzuvchi orollar, aylanuvchi portallar. Har bir tur bitta InstancedMesh (bitta chizish buyrug'i).
// Obyekt faqat o'z dunyosiga tegishli yo'l qismida paydo bo'ladi: portal oldidagisi eski dunyoniki, ortidagisi yangisiniki.
//
// Tur tavsifi: { geo, n, x: [min, max] (ikki tomonda), y: [min, max], move, speed, spin, scale: [min, max], amp }
//  move: drift — sekin suzadi va aylanadi; fly — yo'l ustidan ko'ndalang uchib o'tadi; swim — to'lqinsimon suzadi;
//        arc — yoy bo'ylab otilib chiqib tushadi; bob — joyida tebranadi; spin — joyida aylanadi; walk — yon tomonda yuradi;
//        along — yo'l bo'ylab o'yinchi tomon (yoki ortga) uchadi

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const FRONT = VIEW_AHEAD + 90, BACK = 30;

class Kind {
  constructor(scene, material, spec, rng) {
    this.spec = spec; this.rng = rng;
    this.mesh = new THREE.InstancedMesh(spec.geo, material, spec.n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    scene.add(this.mesh);
    this.items = Array.from({ length: spec.n }, () => ({ d: -1e9, live: false }));
  }

  spawn(it, lo, hi, far) {
    const r = this.rng, sp = this.spec, x = sp.x || [20, 60], side = sp.side ?? (r.next() < 0.5 ? -1 : 1);
    it.live = true;
    it.d = far ? Math.max(lo, hi - r.range(0, Math.min(80, hi - lo))) : r.range(lo, hi);
    it.x = side * r.range(x[0], x[1]); it.y = r.range(...(sp.y || [4, 20]));
    it.sc = r.range(...(sp.scale || [1, 1])); it.ph = r.range(0, 6.28); it.t = 0;
    it.ry = r.range(0, 6.28); it.rx = r.range(0, 6.28);
    it.v = (sp.speed || 1) * r.range(0.7, 1.3) * (sp.move === 'fly' ? -Math.sign(it.x || 1) : 1);
    if (sp.move === 'arc') { it.vy = r.range(8, 14) * (sp.speed || 1); it.y0 = it.y; }
  }

  update(dt, s, segs, time) {
    const sp = this.spec, m = this.mesh.instanceMatrix.array;
    let n = 0;
    const inSeg = (d) => segs.some(([a, b]) => d >= a && d < b);
    for (const it of this.items) {
      if (!segs.length) { it.live = false; continue; }
      if (!it.live || it.d < s - BACK || it.d > s + FRONT + 60 || !inSeg(it.d)) {
        // yangisi: o'z dunyosining ko'rinadigan qismida (boshida butun qism bo'ylab, keyin uzoq chetdan)
        const [a, b] = segs[segs.length > 1 && this.rng.next() < 0.5 ? 1 : 0];
        if (b - a < 6) { it.live = false; continue; }
        this.spawn(it, a, b, it.live || it.d > -1e8);
      }
      it.t += dt;
      let x = it.x, y = it.y, z = -(it.d - s), ry = it.ry, rx = 0, rz = 0;
      switch (sp.move) {
        case 'drift': it.ry += dt * (sp.spin ?? 0.3) * (it.ph > 3 ? 1 : -1); it.rx += dt * (sp.spin ?? 0.3) * 0.6; rx = it.rx; ry = it.ry; y += Math.sin(time * 0.5 + it.ph) * (sp.amp ?? 0.6); it.d += (sp.speed || 0) * dt; break;
        case 'fly': it.x += it.v * dt; x = it.x; ry = it.v > 0 ? Math.PI / 2 : -Math.PI / 2; y += Math.sin(time * 1.3 + it.ph) * 0.3;
          if (Math.abs(it.x) > (sp.x?.[1] || 60) + 10) it.live = false; break;
        case 'along': it.d += it.v * dt * (sp.toward ? -1 : 1); ry = sp.toward ? 0 : Math.PI; y += Math.sin(time * 1.1 + it.ph) * (sp.amp ?? 0.4); break;
        case 'swim': it.d += it.v * dt; x += Math.sin(time * 0.9 + it.ph) * (sp.amp ?? 2); ry = Math.PI + Math.cos(time * 0.9 + it.ph) * 0.5; y += Math.sin(time * 1.7 + it.ph) * 0.4; break;
        case 'arc': it.y0 ??= it.y; y = it.y0 + it.vy * it.t - 9.8 * 0.5 * it.t * it.t * (sp.grav ?? 1); rx = it.t * 3; rz = it.t * 2;
          if (y < -3) it.live = false; break;
        case 'bob': y += Math.sin(time * (sp.freq ?? 0.6) + it.ph) * (sp.amp ?? 1.2); it.ry += dt * (sp.spin ?? 0.05); ry = it.ry; break;
        case 'spin': it.ry += dt * (sp.spin ?? 1); ry = sp.axis === 'z' ? 0 : it.ry; rz = sp.axis === 'z' ? it.ry : 0; break;
        case 'walk': it.x += it.v * dt * 0.3 * (it.ph > 3 ? 1 : -1); x = it.x; ry = it.ph > 3 ? Math.PI / 2 : -Math.PI / 2; y += Math.abs(Math.sin(time * 2.2 + it.ph)) * 0.25; break;
        default: break;
      }
      if (z > BACK || z < -FRONT - 60) continue;
      M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(it.sc));
      M.toArray(m, n * 16); n++;
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) { this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, n * 16); this.mesh.instanceMatrix.needsUpdate = true; }
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

export class Life {
  constructor(scene, material, rng) { this.scene = scene; this.material = material; this.rng = rng; this.worlds = new Map(); this.time = 0; }

  add(key, specs) { this.drop(key); this.worlds.set(key, specs.map((sp) => new Kind(this.scene, this.material, sp, this.rng))); }
  drop(key) { for (const k of this.worlds.get(key) || []) k.dispose(); this.worlds.delete(key); }
  setMaterial(m) { this.material = m; for (const list of this.worlds.values()) for (const k of list) k.mesh.material = m; }
  hide() { for (const list of this.worlds.values()) for (const k of list) { k.mesh.visible = false; k.mesh.count = 0; for (const it of k.items) it.live = false; } }

  /** run.regions — dunyolar soati: har bir dunyo uchun uning ko'rinadigan yo'l qismlari hisoblanadi */
  update(dt, run) {
    this.time += dt;
    const R = run.regions, s = run.s, lo = s - BACK, hi = s + FRONT, segs = new Map();
    const k0 = R.at(Math.max(0, lo)), k1 = R.at(hi);
    for (let k = k0; k <= k1; k++) {
      const a = Math.max(lo, R.start(k)), b = Math.min(hi, R.start(k + 1) ?? Infinity);
      if (b > a) { const key = R.key(k); if (!segs.has(key)) segs.set(key, []); segs.get(key).push([a, b]); }
    }
    for (const [key, list] of this.worlds) { const sg = segs.get(key) || []; for (const k of list) k.update(dt, s, sg, this.time); }
  }

  dispose() { for (const key of [...this.worlds.keys()]) this.drop(key); }
}
