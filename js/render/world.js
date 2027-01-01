import * as THREE from 'three';
import { CHUNK, CAR_LEN, VIEW_AHEAD, LANE_X, clamp, smooth } from '../config.js';
import { REGIONS } from '../logic/regions.js';
import { shiftOf } from '../logic/player.js';
import { motion } from '../logic/obstacles.js';
import { makeRng } from '../logic/rng.js';
import { freeSpots } from '../logic/spots.js';
import { lifeSteps } from './kit/life.js';
import { Builder } from './builder.js';
import { MODELS } from './models.js';
import { trackBed } from './trackbed.js';
import { prep, TUNNELS, skylineSteps, envMap } from './atmosphere.js';
import { LOADERS } from './regions/index.js';
import { WORLD_ROLL, WORLD_FX, isWorldTrain } from '../multi/catalog.js';

const SLOTS = Math.ceil(VIEW_AHEAD / CHUNK) + 2;
/** Manzara manbai: asosiy o'yinda 12 viloyat; MULTIDUNYO o'z manbaini beradi (dunyolar, portal aralashuvi, qo'shimcha qismlar) */
export const CLASSIC_SRC = { name: 'classic', keys: REGIONS, loaders: LOADERS, blend: [70, 10] };
const LIFE = new Set(['old', 'city', 'park']);   // shu manzaralarda yo'l chetiga kundalik hayot qo'shiladi (kit/life.js)
const sstep = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));

/**
 * Atrof-muhit: 12 viloyat. Har bir viloyatning bo'laklari (ko'cha, bog', ko'prik, tunnel) oldindan,
 * kadrlar orasida bo'lib-bo'lib yasaladi. Xotirada faqat boshlang'ich, joriy va keyingi viloyat turadi.
 */
export class Scenery {
  constructor(scene, material, people, ambient, stage) {
    Object.assign(this, { scene, material, people, ambient, stage });
    this.kits = new Map(); this.slots = []; this.queue = []; this.busy = null; this.frame = 0; this.detail = 90; this.shadows = false; this.cur = -1;
    this.beds = {};
    this.src = CLASSIC_SRC;
  }

  /** Rejim almashganda: eski manbaning hamma qismlari xotiradan chiqariladi, bo'laklar qaytadan tanlanadi */
  setSource(src) {
    if (src === this.src) return;
    this.abandon();
    for (const [i, kit] of [...this.kits]) { if (kit.ready) this.drop(i); else this.kits.delete(i); }
    this.queue = []; this.src = src; this.curKey = null;
    for (const s of this.slots) { s.index = null; s.v = null; s.main.visible = s.detail.visible = s.bed.visible = false; }
    for (const g of this.gates) g.visible = false;
  }

  /** Boshlang'ich viloyatni to'liq tayyorlaydi (yuklanish ekranida) */
  async prepare(step, first = 0) {
    for (const t of ['wood', 'concrete', 'desert', 'tunnel']) this.beds[t] = [trackBed(t, false), trackBed(t, true)];
    const mk = (g) => { const m = new THREE.Mesh(g, this.material); m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; this.scene.add(m); return m; };
    for (let i = 0; i < SLOTS; i++) this.slots.push({ main: mk(this.beds.wood[0]), detail: mk(this.beds.wood[0]), bed: mk(this.beds.wood[0]), index: null, v: null, key: null });
    this.gates = [0, 1].map(() => mk(this.beds.wood[0]));
    await this.load(first, step);
  }

  setShadows(on) { this.shadows = on; for (const s of this.slots) { s.main.castShadow = on; } for (const g of this.gates) g.castShadow = on; }
  setMaterial(m) { this.material = m; for (const s of this.slots) for (const k of ['main', 'detail', 'bed']) s[k].material = m; for (const g of this.gates) g.material = m; }

  // ---------- Viloyatlarni tayyorlash ----------

  kit(i) { return this.kits.get(i); }

  /** Viloyatni bo'laklab yasash ishi (generator): har qadamda bir parcha */
  * job(i) {
    const src = this.src, key = src.keys[i], kit = { i, key, src, ready: false, v: {}, def: null };
    this.kits.set(i, kit);
    let mod = null; src.loaders[key]().then((m) => { mod = m; }, (e) => { console.error(e); mod = { default: null }; });
    while (!mod) yield 'wait';
    if (!mod.default) { mod = null; src.loaders[src.keys[0]]().then((m) => { mod = m; }); while (!mod) yield 'wait'; }
    const def = mod.default; kit.def = def;
    kit.pre = prep(def.sky); kit.tunnel = def.K.tunnel?.mood ? TUNNELS[def.K.tunnel.mood] : null;
    kit.sky = yield* skylineSteps(def.skyline, i * 7 + 3);
    kit.env = envMap(this.stage.renderer, kit.pre); yield;
    if (def.people !== false) yield* this.people.steps(key);
    for (const name of Object.keys(def.scenes)) {
      const list = def.scenes[name]; kit.v[name] = [];
      for (let k = 0; k < list.length; k++) {
        const b = new Builder(), d = new Builder(); b.d = d;
        const it = list[k](b, makeRng(i * 131 + k * 17 + name.length * 7 + 5));
        if (it && typeof it.next === 'function') for (let s = it.next(); !s.done; s = it.next()) yield;
        if (LIFE.has(name)) { yield* lifeSteps(b, { key, index: i, scene: name, k }); yield; }
        const v = { main: b.build(), npcs: [...b.npcs, ...d.npcs] }; yield;
        v.detail = d.vc ? d.build() : null; yield;
        // aholi daraxt, ustun yoki devor ichida turib qolmasin, oyog'i ostida yer bo'lsin
        v.npcs = freeSpots(v.npcs, [v.main, v.detail].filter(Boolean).map((g) => ({ p: g.attributes.position.array, i: g.index.array })));
        kit.v[name][k] = v; yield;
      }
    }
    const g = new Builder(); def.gate(g); kit.gate = g.build();
    if (src.extra) yield* src.extra(kit, def, this);      // MULTIDUNYO: to'siq modellari, uzoq fon, jonli obyektlar
    kit.ready = true;
  }

  /** Yuklanish ekranida yoki sinovda: viloyatni oxirigacha tayyorlaydi */
  async load(i, step) {
    if (this.kits.get(i)?.ready) return;
    if (this.busy?.i !== i) { this.abandon(); this.busy = { i, it: this.job(i) }; }
    let n = 0;
    for (;;) {
      // kadrlar orasida boshqa ish boshlangan bo'lsa (masalan, rejim almashayotganda) — shu ish qaytadan olinadi
      if (this.busy?.i !== i) { if (this.kits.get(i)?.ready) break; this.abandon(); this.busy = { i, it: this.job(i) }; }
      const s = this.busy.it.next();
      if (s.done) break;
      if (s.value === 'wait') await new Promise((r) => setTimeout(r, 5));
      if (step && ++n % 3 === 0) await step(Math.min(0.98, n / 90));
    }
    this.busy = null;
  }

  /** Tugallanmagan ishni to'xtatadi (keyin navbatdan boshidan boshlanadi) */
  abandon() {
    if (!this.busy) return;
    const kit = this.kits.get(this.busy.i);
    if (kit && !kit.ready) this.kits.delete(this.busy.i);
    this.busy = null;
  }

  drop(i) {
    const kit = this.kits.get(i); if (!kit || !kit.ready) return;
    for (const list of Object.values(kit.v)) for (const v of list) { v.main.dispose(); v.detail?.dispose(); }
    kit.gate?.dispose(); kit.sky?.dispose(); (kit.env?.userData.rt || kit.env)?.dispose();
    kit.src.drop?.(kit, this);
    this.kits.delete(i);
  }

  /** Kerakli viloyatlarni navbatga qo'yadi, keraksizlarini o'chiradi; har kadrda bir oz vaqt ajratib yasaydi */
  /** Yugurish shu manbaga tegishlimi (rejim almashayotgan paytda eski yugurish uchun hech narsa yasalmaydi) */
  owns(run) { return (run.mode === 'multi') === (this.src.name === 'multi'); }

  schedule(run, ms) {
    if (!this.owns(run)) return;
    const R = run.regions, k = R.at(run.s), order = [R.index(k), R.index(k + 1), R.index(0)];
    if (k > 0) order.push(R.index(k - 1));
    const need = new Set(order);
    if (this.busy && !need.has(this.busy.i)) this.abandon();
    for (const [i, kit] of [...this.kits]) if (!need.has(i)) { if (kit.ready) this.drop(i); else if (this.busy?.i !== i) this.kits.delete(i); }
    this.queue = order.filter((i, n) => order.indexOf(i) === n && !this.kits.get(i)?.ready && this.busy?.i !== i);
    if (!this.busy && this.queue.length) { const i = this.queue.shift(); this.busy = { i, it: this.job(i) }; }
    if (!this.busy) return;
    if (ms > 22 && ++this.frame % 3) return;
    // Kadr sekin bo'lsa kamroq vaqt ajratiladi; har kadrda kamida bitta kichik qadam
    const budget = ms > 30 ? 1.2 : ms > 20 ? 2 : 3.5, t0 = performance.now();
    do { const s = this.busy.it.next(); if (s.done) { this.busy = null; break; } if (s.value === 'wait') break; } while (performance.now() - t0 < budget);
  }

  /** Tayyor bo'lmagan viloyat so'ralsa (juda sekin qurilmada) — darhol yasab beradi */
  force(i) {
    if (this.kits.get(i)?.ready) return this.kits.get(i);
    if (this.busy?.i !== i) { this.abandon(); this.busy = { i, it: this.job(i) }; }
    for (let s = this.busy.it.next(); !s.done; s = this.busy.it.next()) if (s.value === 'wait') return null;
    this.busy = null; return this.kits.get(i);
  }

  // ---------- Bo'laklarni tanlash ----------

  pick(run, index) {
    const s = index * CHUNK, R = run.regions, kAbs = R.at(Math.max(0, s)), i = R.index(kAbs);
    let kit = this.kits.get(i); if (!kit?.ready) kit = this.force(i);
    const tmp = !kit?.ready; if (tmp) kit = [...this.kits.values()].find((k) => k.ready);
    if (!kit?.ready) return null;
    const z = run.zones.at(Math.max(0, s)), def = kit.def, n = Math.round((z.end - z.start) / CHUNK), j = Math.round((s - z.start) / CHUNK);
    let v;
    if (z.biome === 'metro') {
      const M = kit.v.metro; v = def.metroOrder ? M[def.metroOrder(j, n, z.index)] : M[j === 0 ? 0 : j === n - 1 ? 3 : (j % 3 === 2 ? 2 : 1)];
    } else {
      // Viloyatga kirgan zahoti uning eng tanish manzarasi chiqadi (Registon, Poi Kalon, Ichan qal'a...)
      const start = R.start(kAbs) + (kAbs === 0 ? 0 : 0), into = Math.round((s - start) / CHUNK);
      const first = def.first && s >= start && into < def.first.length && (z.biome === 'old' || z.biome === 'city' || kAbs === 0);
      const list = first ? kit.v.old : kit.v[z.biome]?.length ? kit.v[z.biome] : kit.v.old;
      v = first ? list[def.first[into] % list.length] : list[((j * 2 + z.index * 3 + kAbs) % list.length + list.length) % list.length];
    }
    return { v, kit, tmp, bed: kit.bed || this.beds[z.biome === 'metro' ? 'tunnel' : def.bed] || this.beds.wood };
  }

  /** Har kadr: bo'laklarni joylaydi, darvozalar, odamlar, osmon aralashmasi */
  update(run, dt, ms = 16) {
    if (!this.owns(run)) {           // rejim almashmoqda: yuklanish ekrani ortida hech narsa chizilmaydi
      for (const s of this.slots) s.main.visible = s.detail.visible = s.bed.visible = false;
      for (const g of this.gates) g.visible = false;
      return { A: null, B: null, w: 0, T: null, tw: 0 };
    }
    const dist = run.s, first = Math.floor(dist / CHUNK) - 1, n = SLOTS;
    this.schedule(run, ms);
    this.people.begin();
    for (let k = 0; k < n; k++) {
      const index = first + k, slot = this.slots[((index % n) + n) % n];
      if (slot.index !== index || slot.run !== run || !slot.v || slot.tmp) {
        const p = this.pick(run, index);
        if (p) { slot.index = index; slot.run = run; slot.v = p.v; slot.key = p.kit.key; slot.tmp = p.tmp; slot.bedG = p.bed; slot.main.geometry = p.v.main; if (p.v.detail) slot.detail.geometry = p.v.detail; }
      }
      const z = -(index * CHUNK - dist), vis = !!slot.v && z - CHUNK < 14;
      for (const m of [slot.main, slot.detail, slot.bed]) { m.position.z = z; m.updateMatrix(); m.matrixWorldNeedsUpdate = true; }
      slot.main.visible = vis; slot.bed.visible = vis; slot.detail.visible = vis && !!slot.v?.detail && z > -this.detail;
      if (vis) { slot.bed.geometry = slot.bedG[z > -55 ? 0 : 1]; if (z > -125) this.people.place(slot.v.npcs, slot.key, z, index); }
    }
    this.people.end(dt);
    // Viloyat darvozalari: chegarada (va boshida — 60 m da)
    const R = run.regions, kNow = R.at(dist); let g = 0;
    for (let kk = Math.max(0, kNow - 1); kk <= kNow + 1 && g < 2; kk++) {
      const at = kk === 0 ? 60 : R.start(kk); if (at === undefined) continue;
      const z = -(at - dist), kit = this.kits.get(R.index(kk));
      if (z < 14 && z > -VIEW_AHEAD - 10 && kit?.ready && run.zones.at(at).biome !== 'metro') { const m = this.gates[g++]; m.geometry = kit.gate; m.position.z = z; m.updateMatrix(); m.visible = true; }
    }
    for (; g < 2; g++) this.gates[g].visible = false;
    return this.blend(run);
  }

  /** Osmon va yorug'lik: chegaradan 70 m oldin boshlanib, 10 m keyin tugaydi; tunnel ichida tunnel yorug'ligi */
  blend(run) {
    const R = run.regions, dist = run.s, k = R.at(dist), b0 = R.start(k), b1 = R.start(k + 1), [pre, post] = this.src.blend;
    let A = this.kits.get(R.index(k)), B = null, w = 0;
    if (k > 0 && dist < b0 + post) { B = A; A = this.kits.get(R.index(k - 1)); w = sstep(b0 - pre, b0 + post, dist); }
    else if (b1 !== undefined) { B = this.kits.get(R.index(k + 1)); w = sstep(b1 - pre, b1 + post, dist); }
    if (!A?.ready) { A = B?.ready ? B : [...this.kits.values()].find((x) => x.ready); B = null; w = 0; }
    if (!A?.ready) return { A: null, B: null, w: 0, T: null, tw: 0 };
    if (!B?.ready) { B = null; w = 0; }
    const z = run.zones.at(dist), M = w > 0.5 && B ? B : A;
    let tw = 0;
    if (z.biome === 'metro' && M.tunnel) {
      const into = dist - z.start, left = z.end - dist;
      tw = Math.min(z.start > 0 ? sstep(10, 24, into) : 1, sstep(14, 30, left));
    }
    if (M.key !== this.curKey) { this.curKey = M.key; this.ambient.set(M.def.birds, M.def.motes); }
    return { A, B, w, T: M.tunnel, tw };
  }
}

// ---------- To'siqlar, tangalar, kuchaytirgichlar ----------

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(), C = new THREE.Color();
const LIVERY = [0x17a9a6, 0x1f63c4, 0xc22f45, 0x2f9e5b, 0xe8862a, 0x6b4bb8].map((h) => new THREE.Color(h));
const FREIGHT = [0xb5533c, 0x2f7f8f, 0xc99a2e, 0x4f7f4a, 0x8a4a6b].map((h) => new THREE.Color(h));
const WHITE = new THREE.Color(0xffffff);
const EXPRESS = new THREE.Color(0xd8232a);
const LANE = 2.6, ROLL_R = { barrel: 0.45, tyreRoll: 0.64, roller: 0.6 };
const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * Ko'rinishi o'zgaradigan to'siqning shu kadrdagi holati (to'qnashuv qutisi doim oxirgi holatda turadi).
 * q: natija {x, y, rx, ry, rz, key2 (qo'shimcha qism), x2, y2}
 */
function animate(o, m, t, q) {
  q.x = o.x; q.y = 0; q.rx = q.ry = q.rz = 0; q.key2 = null;
  const side = o.side || 1, e = easeOut(m), u = 1 - m, fx = WORLD_FX[o.skin];
  q.y2 = 0;
  switch (o.beh) {
    case 'drop': q.y = 8.5 * (1 - m * m);
      if (o.skin === 'rockfall' || fx?.spin) { q.rx = u * 5; q.rz = u * 3 * side; }
      else if (fx?.key2) { q.key2 = fx.key2; q.x2 = o.x; q.y2 = q.y + (fx.lift || 0); q.ry2 = 0; }
      else { q.key2 = 'deco:crane'; q.x2 = o.x + side * 1.5; q.ry2 = side > 0 ? Math.PI : 0; }
      break;
    case 'rise': q.y = -(o.kind === 'low' ? 1.0 : 2.7) * (1 - e); if (o.skin === 'geyser') { q.key2 = 'deco:geyserBase'; q.x2 = o.x; } else if (fx?.key2) { q.key2 = fx.key2; q.x2 = o.x; } break;
    case 'lower': {                                   // shlagbaum: tik turgan holatdan yotqiziladi
      const px = o.x - side * 1.12; q.x = px; q.y = fx?.y ?? (o.skin === 'crossArm' ? 1.62 : 1.38); q.ry = side > 0 ? 0 : Math.PI; q.rz = u * Math.PI / 2 * 0.96;
      q.key2 = fx?.key2 || 'deco:crossPost'; q.x2 = px; q.ry2 = 0;
      break;
    }
    case 'lateral': {
      const far = fx?.far ? side * fx.far : o.skin === 'door' ? side * 7.5 : o.skin === 'damas' ? side * 9 : clamp(o.x + side * LANE * 1.5, -6.5, 6.5);
      q.x = far + (o.x - far) * e; if (o.skin === 'damas' || fx?.flip) q.ry = side > 0 ? Math.PI : 0;
      break;
    }
    case 'rotate': q.y = o.kind === 'low' ? 0.5 : 1.6; q.rz = u * u * Math.PI * 6 * side; break;
    case 'collapse': q.x = o.x + side * 2.2 * (1 - e); q.rz = -side * 0.75 * (1 - e); break;
    case 'swing': { const top = o.kind === 'mid' ? 3.35 : 9.1; q.y = top; q.rz = side * 0.95 * u * Math.cos(u * Math.PI * 2.5); break; }
    case 'hover': q.y = u * 2.4 * Math.sin(u * 9 + o.tint * 6) + 0.06 * Math.sin(t * 9 + o.tint * 10); q.x = o.x + side * u * 1.8; break;
  }
  return q;
}
const Q2 = {};

/** Bir xil modellar to'plami: hammasi bitta chizish buyrug'i bilan chiqadi */
class Pool {
  constructor(scene, geometry, material, max, { cast = true, receive = true } = {}) {
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.receiveShadow = receive; this.mesh.count = 0; this.mesh.visible = false;
    this.max = max; this.n = 0; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(x, y, z, rx = 0, ry = 0, rz = 0, s = 1, color = WHITE) {
    if (this.n >= this.max) return;
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), SC.setScalar(s));
    M.toArray(this.mesh.instanceMatrix.array, this.n * 16); color.toArray(this.mesh.instanceColor.array, this.n * 3); this.n++;
  }
  end() {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
    if (this.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, this.n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, this.n * 3); m.instanceColor.needsUpdate = true; }
  }
}

export class TrackView {
  constructor(scene, world, shiny) { this.scene = scene; this.world = world; this.shiny = shiny; this.pools = {}; this.time = 0; }

  async prepare(step) {
    const keys = Object.keys(MODELS); let i = 0;
    for (const k of keys) {
      const pick = k.startsWith('pick'), coin = k.startsWith('coin'), gloss = k.startsWith('train') || coin || pick;
      const max = k === 'coin' || k === 'coin:far' ? 220 : coin ? 8 : k.includes(':car') ? 40 : k.startsWith('train') ? 20 : pick ? 6 : 26;
      this.pools[k] = new Pool(this.scene, MODELS[k](), gloss ? this.shiny : this.world, max, { cast: !pick, receive: !coin && !pick });
      if (coin) this.pools[k].mesh.castShadow = k === 'coin';
      if (i % 5 === 0) await step(i / keys.length); i++;
    }
  }

  /** Dunyo modellari uchun havza (MULTIDUNYO: dunyo yuklanganda qo'shiladi, keraksiz bo'lganda o'chiriladi) */
  addPool(key, geometry) {
    if (this.pools[key]) this.dropPool(key);
    const pick = key.startsWith('pick'), gloss = key.startsWith('train') || pick;
    const max = key.startsWith('train') ? 20 : pick ? 6 : key.startsWith('deco') ? 10 : 26;
    this.pools[key] = new Pool(this.scene, geometry, gloss ? this.shiny : this.world, max, { cast: !pick, receive: !pick });
    this.pools[key].own = true;
  }
  dropPool(key) {
    const p = this.pools[key]; if (!p?.own) return;
    this.scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.dispose(); delete this.pools[key];
  }

  setShiny(mat) { for (const k in this.pools) if (this.pools[k].mesh.material === this.shiny) this.pools[k].mesh.material = mat; this.shiny = mat; }

  update(dt, run) {
    this.time += dt;
    const P = this.pools, s = run.s, t = this.time;
    for (const k in P) P[k].begin();
    for (const o of run.track.obs) {
      const z = -(o.s0 + shiftOf(o, s) - s);
      if (z < -VIEW_AHEAD - 6) continue;
      let y = 0, sc = 1, rx = 0, rz = 0, dz = 0;
      if (o.dead) { const d = o.dead; sc = 1 - d * d; y = 7 * d - 3 * d * d; rx = -d * 2.4; rz = d * 2.2 * (o.tint > 0.5 ? 1 : -1); dz = -d * 5; }
      if (o.kind === 'train') {
        const f = o.skin === 'freight', col = isWorldTrain(o.skin) ? WHITE : o.skin === 'express' ? EXPRESS : f ? FREIGHT[Math.floor(o.tint * FREIGHT.length)] : LIVERY[Math.floor(o.tint * LIVERY.length)];
        for (let i = 0; i < o.cars; i++) { const zz = z - i * CAR_LEN; if (zz < -VIEW_AHEAD - 6 || zz - CAR_LEN > 14) continue; P[`train:${o.skin}:${i ? 'car' : 'head'}`]?.add(o.x, y, zz + dz, o.dead ? rx * 0.3 : 0, 0, rz * 0.3, sc, col); }
        continue;
      }
      const key = (o.kind === 'ramp' || o.kind === 'gantry') && o.skin === o.kind ? o.kind : `${o.kind}:${o.skin}`;
      if (o.beh) {                                  // tushadigan, ko'tariladigan, suriladigan... — o'yinchigacha ~1 s qolganda joyiga tushadi
        const q = animate(o, o.dead ? 1 : motion(o.s0 - s, o.v), t, Q2);
        if (q.key2 && P[q.key2]) P[q.key2].add(q.x2, q.y2 || 0, z, 0, q.ry2 || 0, 0, 1);
        P[key]?.add(q.x, q.y + y, z + dz, q.rx + rx, q.ry, q.rz + rz, sc);
        continue;
      }
      const rr = ROLL_R[o.skin] || WORLD_ROLL[o.skin], roll = o.k && rr ? -shiftOf(o, s) / rr : 0;   // bochka, shina, katok — dumalab keladi
      P[key]?.add(o.x, y, z + dz, rx + roll, 0, rz, sc);
    }
    const spin = t * 3.4, p = run.player, cy = p.y + 0.95;
    for (const c of run.track.coins) {
      if (c.st === 2) continue;
      let x = c.x, y = c.y, z = -(c.s - s);
      if (z < -VIEW_AHEAD + 30) continue;
      if (c.st === 1) { const e = c.t * c.t; x += (p.x - x) * e; y += (cy - y) * e; z += (0 - z) * e; }
      (c.kind ? P[`coin:${c.kind}`] : z > -34 ? P.coin : P['coin:far']).add(x, y + Math.sin(t * 2.6 + c.s * 0.35) * 0.05, z, 0, spin + c.s * 0.22, 0, c.st === 1 ? 1 - c.t * 0.35 : c.kind ? 1.25 : 1);
    }
    for (const k of run.track.picks) {
      const z = -(k.s - s); if (k.taken || z < -VIEW_AHEAD + 30) continue;
      const key = k.w && P[`pick:w:${k.w}`] ? `pick:w:${k.w}` : k.type === 'lightning' ? (k.dist >= 1000 ? 'pick:lightningBig' : 'pick:lightning') : `pick:${k.type}`;
      P[key]?.add(k.x, k.y + 0.12 + Math.sin(t * 3) * 0.12, z, 0.1, t * 2.2, 0, 1.15);
    }
    for (const k in P) P[k].end();
  }
}

export { LANE_X, C };
