import * as THREE from 'three';
import { heroGeometry, makeSkeleton, B } from './characters.js';
import { Builder } from './builder.js';
import { jetpackShape, MODELS } from './models.js';
import { HATS } from './pickups.js';
import { BolaRig } from './bola.js';
import { Wardrobe, OUTFITS } from './outfits.js';
import { magnetGeometry } from './premiumGear.js';
import { clamp, lerp, smooth } from '../config.js';

const PIVOT = 0.85, TAU = Math.PI * 2, N = 20;
const { sin, cos, max, abs, exp, PI } = Math;

/** Koddan yasalgan qahramonlar (Jasur, Nilufar va boshqalar): harakatlari formulalar bilan hisoblanadi. */
export class ToonRig {
  constructor(material) {
    this.group = new THREE.Group();
    this.pivot = new THREE.Group(); this.pivot.position.y = PIVOT;
    const shift = new THREE.Group(); shift.position.y = -PIVOT + 0.02;
    this.bones = makeSkeleton();
    this.rest = this.bones.map((b) => b.position.clone());
    // Multfilm uslubi: bosh, kaft va oyoq kiyimi biroz kattaroq
    this.bones[B.head].scale.setScalar(1.17); this.bones[B.head].position.y -= 0.035; for (const i of [B.handL, B.handR]) this.bones[i].scale.setScalar(1.28); for (const i of [B.footL, B.footR]) this.bones[i].scale.setScalar(1.22);
    this.mesh = new THREE.SkinnedMesh(heroGeometry('jasur'), material);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = false;
    this.mesh.add(this.bones[0]);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    shift.add(this.mesh); this.pivot.add(shift); this.group.add(this.pivot);
    this.material = material;

    this.cur = new Float32Array(N * 3); this.tar = new Float32Array(N * 3);
    this.root = { y: 0, z: 0, pitch: 0, roll: 0, yaw: 0 }; this.rootT = { ...this.root };
    this.phase = 0; this.time = 0; this.mode = 'idle'; this.modeT = 0; this.flip = 0; this.flipDur = 0; this.mirror = 1;
    this.lean = 0; this.bump = 0; this.id = 'jasur';
  }

  setHero(id) { if (id !== this.id) { this.id = id; this.mesh.geometry = heroGeometry(id); } }

  attach(jet, magnet) {
    jet.removeFromParent(); this.bones[B.pack].add(jet); jet.position.set(0, 0.02, 0.12); jet.rotation.set(0, 0, 0); jet.scale.setScalar(1);
    magnet.removeFromParent(); this.bones[B.handL].add(magnet); magnet.position.set(0, -0.1, -0.02); magnet.rotation.set(PI, 0, 0); magnet.scale.setScalar(0.34);
  }
  reset() { this.mode = 'idle'; this.flip = 0; this.bump = 0; }
  flash(v) { this.material.userData.flash.value = v; }
  head(out) { return this.bones[B.head].getWorldPosition(out); }

  set(b, x = 0, y = 0, z = 0) { const i = b * 3; this.tar[i] = x; this.tar[i + 1] = y; this.tar[i + 2] = z; }

  setMode(m) { if (m !== this.mode) { this.mode = m; this.modeT = 0; } }

  onJump(airTime, doFlip) { this.mirror = -this.mirror; if (doFlip) { this.flip = 0.0001; this.flipDur = airTime * 0.92; } }
  onBump(dir) { this.bump = 1; this.bumpDir = dir; }

  /**
   * st: { mode, k (tezlik 0..1), rate (qadam tezligi), vy, lane (yon tomonga og'ish -1..1) }
   */
  update(dt, st) {
    this.time += dt; this.modeT += dt;
    this.setMode(st.mode);
    this.tar.fill(0);
    const R = this.rootT; R.y = R.z = R.pitch = R.roll = R.yaw = 0;
    let rate = 14;
    switch (this.mode) {
      case 'run': rate = this.run(dt, st); break;
      case 'jump': rate = this.jump(st); break;
      case 'slide': rate = this.slide(st); break;
      case 'fly': rate = this.fly(st); break;
      case 'glide': rate = this.glide(st); break;
      case 'dead': rate = this.dead(st); break;
      case 'greet': rate = this.greet(); break;
      case 'wave': rate = this.wave(); break;
      case 'cheer': rate = this.cheer(); break;
      default: rate = this.idle();
    }

    this.lean += ((st.lane || 0) - this.lean) * (1 - exp(-16 * dt));
    if (this.mode !== 'dead' && this.mode !== 'idle') { R.roll -= this.lean * 0.3; R.yaw -= this.lean * 0.34; }
    if (this.bump > 0) {
      this.bump = max(0, this.bump - dt * 2.4);
      const q = sin(this.bump * PI) * this.bumpDir;
      R.roll += q * 0.42; this.tar[B.armL * 3 + 2] -= abs(q) * 1.3; this.tar[B.armR * 3 + 2] += abs(q) * 1.3; this.tar[B.chest * 3 + 1] += q * 0.5;
    }

    const a = 1 - exp(-rate * dt);
    for (let i = 0; i < this.cur.length; i++) this.cur[i] += (this.tar[i] - this.cur[i]) * a;
    const r = this.root, ra = 1 - exp(-(st.rootRate || 13) * dt);
    for (const k in r) r[k] += (R[k] - r[k]) * ra;

    for (let i = 0; i < N; i++) this.bones[i].rotation.set(this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]);
    this.bones[0].position.y = this.rest[0].y + (this.bob || 0);
    let flip = 0;
    if (this.flip > 0) { this.flip += dt / this.flipDur; if (this.flip >= 1) this.flip = 0; else flip = -TAU * smooth(clamp(this.flip, 0, 1)); }
    this.pivot.rotation.set(r.pitch + flip, r.yaw, r.roll, 'YXZ');
    this.pivot.position.y = PIVOT + r.y; this.pivot.position.z = r.z;
  }

  // ---------- Yugurish ----------
  run(dt, st) {
    const k = st.k || 0;
    this.phase = (this.phase + dt * TAU * (st.rate ?? 1.55 + 0.6 * k)) % TAU;
    const p = this.phase, amp = 0.88 + 0.14 * k;
    const leg = (T, S, F, q) => {
      this.set(T, 0.24 + amp * sin(q));
      this.set(S, -(0.2 + 1.65 * max(0, cos(q + 0.5)) ** 1.35));
      this.set(F, 0.1 - 0.7 * max(0, -sin(q - 0.35)) ** 2);
    };
    leg(B.thighL, B.shinL, B.footL, p); leg(B.thighR, B.shinR, B.footR, p + PI);
    const arm = (A, F, q, s) => { this.set(A, 0.02 + 0.98 * sin(q), 0, s * 0.16); this.set(F, 1.62 + 0.38 * sin(q), 0, 0); };
    arm(B.armL, B.foreL, p + PI, -1); arm(B.armR, B.foreR, p, 1);
    const s = sin(p);
    this.set(B.hips, 0, -0.17 * s, 0.05 * s);
    this.set(B.spine, -0.25 - 0.1 * k, 0.12 * s, -0.03 * s);
    this.set(B.chest, -0.08, 0.26 * s, 0);
    this.set(B.neck, 0.12); this.set(B.head, 0.2 + 0.03 * cos(2 * p), -0.16 * s, 0);
    this.set(B.tail1, -0.55 - 0.2 * k + 0.22 * sin(2 * p), 0, 0.16 * s); this.set(B.tail2, -0.25 + 0.3 * sin(2 * p - 0.9), 0, 0.2 * s);
    this.bob = -0.048 * cos(2 * p);
    return 30;
  }

  jump(st) {
    const m = this.mirror > 0, up = clamp((st.vy || 0) / 9, -1, 1), u = (up + 1) / 2;
    const A = m ? [B.thighL, B.shinL, B.footL] : [B.thighR, B.shinR, B.footR], C = m ? [B.thighR, B.shinR, B.footR] : [B.thighL, B.shinL, B.footL];
    this.bob = 0;
    if (this.flip > 0) {
      for (const [T, S] of [[B.thighL, B.shinL], [B.thighR, B.shinR]]) { this.set(T, 1.75); this.set(S, -1.9); }
      this.set(B.armL, 1.1, 0, -0.2); this.set(B.armR, 1.1, 0, 0.2); this.set(B.foreL, 1.3); this.set(B.foreR, 1.3); this.set(B.spine, -0.45); this.set(B.chest, -0.35); this.set(B.head, -0.3);
      return 20;
    }
    this.set(A[0], lerp(0.55, 1.3, u)); this.set(A[1], lerp(-0.45, -1.5, u)); this.set(A[2], lerp(0.1, -0.3, u));
    this.set(C[0], lerp(-0.05, -0.55, u)); this.set(C[1], lerp(-0.4, -0.75, u)); this.set(C[2], -0.5 * u);
    const hi = [lerp(1.1, 2.5, u), 0, 0.3], lo = [lerp(0.2, -0.95, u), 0, 0.42];
    const [l, r] = m ? [lo, hi] : [hi, lo];
    this.set(B.armL, l[0], 0, -l[2] - (1 - u) * 0.55); this.set(B.armR, r[0], 0, r[2] + (1 - u) * 0.55);
    this.set(B.foreL, 0.9); this.set(B.foreR, 0.9);
    this.set(B.spine, -0.12 - 0.1 * u); this.set(B.chest, -0.04, m ? 0.25 : -0.25); this.set(B.head, 0.12, m ? -0.2 : 0.2);
    this.set(B.tail1, lerp(-1.5, 0.1, u)); this.set(B.tail2, lerp(-0.6, 0.2, u));
    return 17;
  }

  slide(st) {
    const R = this.rootT, m = this.mirror > 0, w = sin(this.time * 38) * 0.03;
    R.pitch = 1.02 + w; R.y = -0.56; R.z = 0.1; R.yaw = m ? 0.22 : -0.22;
    const A = m ? [B.thighL, B.shinL, B.footL] : [B.thighR, B.shinR, B.footR], C = m ? [B.thighR, B.shinR, B.footR] : [B.thighL, B.shinL, B.footL];
    this.set(A[0], 0.6 + w); this.set(A[1], -0.12); this.set(A[2], 0.35);
    this.set(C[0], 1.42); this.set(C[1], -1.7); this.set(C[2], -0.2);
    this.set(B.spine, -0.3); this.set(B.chest, -0.28); this.set(B.neck, -0.2); this.set(B.head, -0.28);
    const back = [-0.75, 0, 0.5], front = [1.7, 0, 0.35];
    const [l, r] = m ? [front, back] : [back, front];
    this.set(B.armL, l[0], 0, -l[2]); this.set(B.armR, r[0], 0, r[2]); this.set(B.foreL, 0.35); this.set(B.foreR, 0.35);
    this.set(B.tail1, 0.4); this.set(B.tail2, 0.3); this.bob = 0;
    return 22;
  }

  fly(st) {
    const R = this.rootT, t = this.time;
    R.pitch = -0.92 + 0.05 * sin(t * 3); R.y = 0.06 * sin(t * 4.2);
    this.set(B.thighL, -0.12 + 0.2 * sin(t * 9)); this.set(B.thighR, -0.12 - 0.2 * sin(t * 9)); this.set(B.shinL, -0.3 - 0.14 * sin(t * 9)); this.set(B.shinR, -0.3 + 0.14 * sin(t * 9)); this.set(B.footL, -0.6); this.set(B.footR, -0.6);
    this.set(B.armL, 0.35, 0, -1.05 + 0.08 * sin(t * 5)); this.set(B.armR, 0.35, 0, 1.05 - 0.08 * sin(t * 5)); this.set(B.foreL, 0.25); this.set(B.foreR, 0.25);
    this.set(B.spine, 0.12); this.set(B.chest, 0.14); this.set(B.neck, 0.3); this.set(B.head, 0.42);
    this.set(B.tail1, 0.55 + 0.2 * sin(t * 12)); this.set(B.tail2, 0.3 + 0.3 * sin(t * 12 - 1)); this.bob = 0;
    return 12;
  }

  glide(st) {
    const t = this.time * 9;
    this.set(B.thighL, 0.35 + 0.55 * sin(t)); this.set(B.thighR, 0.35 - 0.55 * sin(t)); this.set(B.shinL, -0.7 - 0.3 * cos(t)); this.set(B.shinR, -0.7 + 0.3 * cos(t));
    this.set(B.armL, 0.2, 0, -2.1 + 0.3 * sin(t * 1.4)); this.set(B.armR, 0.2, 0, 2.1 - 0.3 * sin(t * 1.4)); this.set(B.foreL, 0.3); this.set(B.foreR, 0.3);
    this.set(B.head, -0.15); this.set(B.tail1, -2.0); this.set(B.tail2, -0.5); this.rootT.pitch = -0.12; this.bob = 0;
    return 12;
  }

  dead(st) {
    const R = this.rootT, t = this.modeT, q = smooth(clamp(t / 0.42, 0, 1));
    R.pitch = 1.5 * q; R.y = -0.72 * q + 0.35 * sin(clamp(t / 0.42, 0, 1) * PI) + 0.1 * sin(clamp((t - 0.42) / 0.25, 0, 1) * PI); R.z = 1.0 * q;
    this.set(B.armL, 0.3, 0, -1.35); this.set(B.armR, 0.3, 0, 1.35); this.set(B.foreL, 0.5); this.set(B.foreR, 0.5);
    this.set(B.thighL, 0.35, 0, -0.22); this.set(B.thighR, 0.62, 0, 0.22); this.set(B.shinL, -0.35); this.set(B.shinR, -0.95);
    this.set(B.head, -0.1, 0.12 * sin(t * 5), 0); this.bob = 0;
    return 14;
  }

  // ---------- Menyudagi harakatlar ----------
  idle() {
    const t = this.time, w = sin(t * 0.9), br = sin(t * 2.1);
    this.set(B.hips, 0, 0.05 * w, 0.045 * w); this.set(B.spine, 0.01 + 0.012 * br, 0, -0.04 * w); this.set(B.chest, -0.012 * br, -0.05 * w, 0); this.set(B.head, 0.03 * sin(t * 0.7), 0.16 * sin(t * 0.55), 0.03 * w);
    this.set(B.armL, 0.06 + 0.03 * br, 0, -0.13 - 0.012 * br); this.set(B.armR, 0.06 + 0.03 * br, 0, 0.13 + 0.012 * br); this.set(B.foreL, 0.26); this.set(B.foreR, 0.26);
    this.set(B.thighL, 0.02, 0, -0.045 - 0.045 * w); this.set(B.thighR, -0.02, 0, 0.045 - 0.045 * w); this.set(B.shinL, -0.03); this.set(B.shinR, -0.03);
    this.set(B.tail1, 0.04 * w, 0, 0.05 * w); this.set(B.tail2, 0, 0, 0.07 * sin(t * 0.9 - 0.6)); this.bob = -0.004 + 0.004 * br;
    return 9;
  }

  /** Qo'lni ko'ksiga qo'yib salomlashish */
  greet() {
    this.idle(); const q = sin(clamp(this.modeT / 2.2, 0, 1) * PI) ** 0.5;
    this.set(B.armR, 1.0 * q, 0, 0.05); this.set(B.foreR, 0.26 * (1 - q), 0, -1.78 * q); this.set(B.spine, -0.2 * q); this.set(B.neck, -0.1 * q); this.set(B.head, -0.14 * q);
    return 10;
  }

  wave() {
    this.idle(); this.set(B.armR, 0.15, 0, 2.5); this.set(B.foreR, 0.2, 0, 0.35 + 0.42 * sin(this.time * 11)); this.set(B.head, 0, 0, -0.1);
    return 11;
  }

  cheer() {
    const t = this.modeT, h = abs(sin(t * 6.2));
    this.set(B.armL, 0.2, 0, -2.6 + 0.2 * h); this.set(B.armR, 0.2, 0, 2.6 - 0.2 * h); this.set(B.foreL, 0.5); this.set(B.foreR, 0.5);
    this.set(B.thighL, 0.5 * (1 - h)); this.set(B.thighR, 0.5 * (1 - h)); this.set(B.shinL, -0.9 * (1 - h)); this.set(B.shinR, -0.9 * (1 - h)); this.set(B.head, 0.2);
    this.set(B.tail1, -0.7 * h); this.rootT.y = 0.34 * h - 0.05 * (1 - h); this.bob = 0;
    return 18;
  }
}

/**
 * O'yindagi qahramon: Bola (asl 3D model, GLB) yoki koddan yasalganlardan biri.
 * Ikkalasi bir xil buyruqlarni oladi; jetpak va magnit faol qahramonga ko'chirib bog'lanadi.
 */
export class Hero {
  constructor(material, gear) {
    this.group = new THREE.Group();
    this.toon = new ToonRig(material); this.group.add(this.toon.group);
    const jb = new Builder(); jetpackShape(jb, 0.9);
    this.jet = new THREE.Mesh(jb.build(), gear); this.jet.castShadow = true; this.jet.visible = false;
    this.magnet = new THREE.Mesh(MODELS['pick:magnet'](), gear); this.magnet.visible = false;
    this.bola = null; this.rig = this.toon; this.id = ''; this.headV = new THREE.Vector3(); this.gear = gear; this.hats = {}; this.hatId = '';
    this.toon.attach(this.jet, this.magnet);
  }

  /** Yuklangan Bola modelini qo'shadi (bir marta) */
  addBola(asset) {
    this.bola = new BolaRig(asset); this.bola.group.visible = false; this.group.add(this.bola.group);
    this.wardrobe = new Wardrobe(this.bola, this.gear); this.wardrobe.wear(this.outfitId || ''); this.bola.style = this.runStyle(); this.bola.setSkin(this.skinId || 0);
    this.id = '';
  }

  setHero(id) {
    if (id === this.id) return;
    this.id = id;
    const rig = id === 'bola' && this.bola ? this.bola : this.toon;
    if (rig === this.toon) this.toon.setHero(id === 'bola' ? 'jasur' : id);     // model yuklanmagan bo'lsa — Jasur
    if (rig !== this.rig || !rig.group.visible) {
      this.rig.group.visible = false; rig.group.visible = true; this.rig = rig;
      rig.reset(); rig.attach(this.jet, this.magnet);
    }
  }

  /** Bosh kiyim: faqat Bola modelida (koddan yasalgan qahramonlarda boshi boshqa shaklda) */
  wear(id) {
    this.hatId = id || ''; if (!this.bola) return;
    let m = null;
    // rank kiyimining bosh qismi (toj, dubulg'a, shox) bo'lsa — bosh kiyim yechiladi
    if (id && HATS[id] && !this.wardrobe?.hasHead()) { m = this.hats[id]; if (!m) { const b = new Builder(); HATS[id](b); m = this.hats[id] = new THREE.Mesh(b.build(), this.gear); m.castShadow = true; } }
    this.bola.wear(m);
  }
  /** Rank kiyimi (id — rank id, '' — yechish) va premium yugurish uslubi (style — '' bo'lsa kiyimning o'z uslubi) */
  wearOutfit(id, style = this.styleId || '') {
    this.outfitId = OUTFITS[id] ? id : ''; this.styleId = style || '';
    if (!this.bola) return;
    this.wardrobe.wear(this.outfitId); this.bola.style = this.runStyle(); this.wear(this.hatId);
  }
  runStyle() { return this.styleId || OUTFITS[this.outfitId]?.style || ''; }
  /** Premium kosmik skin (Bola) va magnit dizayni (qo'ldagi magnit) */
  setSkin(n) { this.skinId = n | 0; this.bola?.setSkin(this.skinId); }
  setMagnet(key) { if ((key || '') === (this.magnetKey || '')) return; this.magnetKey = key || ''; this.magnet.geometry = magnetGeometry(this.magnetKey); }
  /** Kiyim effekti (aura) nomi */
  get aura() { return this.rig === this.bola ? OUTFITS[this.outfitId]?.aura || '' : ''; }
  update(dt, st) {
    this.rig.update(dt, st);
    if (this.rig === this.bola) this.wardrobe?.update(dt, st.k || 0, { back: this.jet.visible, handL: this.magnet.visible });
  }
  onJump(air, flip) { this.rig.onJump(air, flip); }
  onBump(dir) { this.rig.onBump(dir); }
  onDouble() { this.rig.onDouble?.(); }
  flash(v) { this.toon.flash(v); this.bola?.flash(v); }
  /** Boshning dunyodagi o'rni (yiqilganda boshi atrofida yulduzchalar aylanadi) */
  head() { return this.rig.head(this.headV); }
  get phase() { return this.rig.phase; }
  get mode() { return this.rig.mode; }
  get mirror() { return this.rig.mirror; }
  set mirror(v) { this.rig.mirror = v; }
  /** Hamma qahramonni bir vaqtda ko'rsatadi: shaderlarni oldindan tayyorlash uchun */
  showAll(on) { this.toon.group.visible = on || this.rig === this.toon; if (this.bola) this.bola.group.visible = on || this.rig === this.bola; }
}
