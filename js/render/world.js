import * as THREE from 'three';
import { CHUNK, CAR_LEN, VIEW_AHEAD, LANE_X } from '../config.js';
import { zoneAt } from '../logic/zones.js';
import { shiftOf } from '../logic/player.js';
import { makeRng } from '../logic/rng.js';
import { Builder } from './builder.js';
import { MODELS, gateModel } from './models.js';
import old from './biomes/old.js';
import city from './biomes/city.js';
import bridge from './biomes/bridge.js';
import park from './biomes/park.js';
import metro from './biomes/metro.js';

const BIOMES = { old, city, bridge, park, metro };
const GATES = { old: 'XUSH KELIBSIZ!', city: 'TOSHKENT', bridge: 'TOSHKENT', park: 'XUSH KELIBSIZ!' };
// Birinchi zonadagi tartib: menyuda chiroyli peshtoq ko'rinib tursin
const FIRST = [1, 0, 2, 4, 3, 1, 0, 2, 3, 4];

/** Atrof-muhit: 40 metrlik bo'laklar aylanib ishlatiladi, o'yin paytida yangi narsa yasalmaydi */
export class Scenery {
  constructor(scene, material) {
    this.scene = scene; this.material = material;
    this.geo = {}; this.gates = {}; this.slots = [];
    this.count = Math.ceil(VIEW_AHEAD / CHUNK) + 2;
  }

  /** Geometriyalarni oldindan yasaydi. step() har qadamdan keyin chaqiriladi (yuklanish chizig'i) */
  async prepare(step) {
    const jobs = [];
    for (const name in BIOMES) { this.geo[name] = []; BIOMES[name].variants.forEach((fn, i) => jobs.push(() => { const b = new Builder(); fn(b, makeRng(i * 17 + name.length * 131 + 9)); this.geo[name][i] = b.build(); })); }
    for (const name in GATES) if (!this.gates[GATES[name]]) { const text = GATES[name]; this.gates[text] = 1; jobs.push(() => { this.gates[text] = gateModel(text); }); }
    for (let i = 0; i < jobs.length; i++) { jobs[i](); await step((i + 1) / jobs.length); }
    for (let i = 0; i < this.count; i++) {
      const m = new THREE.Mesh(this.geo.old[0], this.material); m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false;
      this.scene.add(m); this.slots.push({ mesh: m, index: null });
    }
    this.gateMesh = [0, 1].map(() => { const m = new THREE.Mesh(this.gates['TOSHKENT'], this.material); m.receiveShadow = true; m.frustumCulled = false; m.visible = false; this.scene.add(m); return m; });
  }

  setShadows(on) { for (const s of this.slots) s.mesh.castShadow = on; for (const g of this.gateMesh) g.castShadow = on; }

  pick(index) {
    const s = index * CHUNK, z = zoneAt(Math.max(0, s)), b = BIOMES[z.biome], n = b.variants.length;
    const i = Math.round((s - z.start) / CHUNK), len = Math.round((z.end - z.start) / CHUNK);
    let v;
    if (b.order) v = b.order(i, len, z.index);
    else if (z.index === 0) v = FIRST[((i % FIRST.length) + FIRST.length) % FIRST.length];
    else v = (i * 2 + z.index * 3) % n;
    return this.geo[z.biome][v];
  }

  update(dist) {
    const first = Math.floor(dist / CHUNK) - 1, n = this.count;
    for (let k = 0; k < n; k++) {
      const index = first + k, slot = this.slots[((index % n) + n) % n];
      if (slot.index !== index) { slot.index = index; slot.mesh.geometry = this.pick(index); }
      const m = slot.mesh; m.position.z = -(index * CHUNK - dist); m.updateMatrix(); m.matrixWorldNeedsUpdate = true;
      m.visible = m.position.z - CHUNK < 14;
    }
    // Zona chegarasidagi darvozalar
    let g = 0, z = zoneAt(Math.max(0, dist - 12));
    for (let k = 0; k < 3 && g < 2; k++) {
      const next = zoneAt(z.end);
      if (next.biome !== 'metro' && z.biome !== 'metro' && next.start - dist < VIEW_AHEAD) { const m = this.gateMesh[g++]; m.visible = true; m.geometry = this.gates[GATES[next.biome]]; m.position.z = -(next.start - dist); }
      if (k === 0 && z.index > 0 && zoneAt(z.start - 1).biome !== 'metro' && z.biome !== 'metro' && dist - z.start < 12 && g < 2) { const m = this.gateMesh[g++]; m.visible = true; m.geometry = this.gates[GATES[z.biome]]; m.position.z = -(z.start - dist); }
      z = next;
    }
    for (; g < 2; g++) this.gateMesh[g].visible = false;
  }
}

// ---------- To'siqlar, tangalar, kuchaytirgichlar ----------

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(), C = new THREE.Color();
const LIVERY = [0x17a9a6, 0x1f63c4, 0xc22f45, 0x2f9e5b, 0xe8862a, 0x6b4bb8].map((h) => new THREE.Color(h));
const FREIGHT = [0xb5533c, 0x2f7f8f, 0xc99a2e, 0x4f7f4a, 0x8a4a6b].map((h) => new THREE.Color(h));
const WHITE = new THREE.Color(0xffffff);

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
      const max = coin ? 220 : k.includes(':car') ? 40 : k.startsWith('train') ? 20 : pick ? 6 : 26;
      this.pools[k] = new Pool(this.scene, MODELS[k](), gloss ? this.shiny : this.world, max, { cast: !pick, receive: !coin && !pick });
      if (coin) this.pools[k].mesh.castShadow = k === 'coin';
      if (i % 5 === 0) await step(i / keys.length); i++;
    }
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
        const f = o.skin === 'freight', col = f ? FREIGHT[Math.floor(o.tint * FREIGHT.length)] : LIVERY[Math.floor(o.tint * LIVERY.length)];
        for (let i = 0; i < o.cars; i++) { const zz = z - i * CAR_LEN; if (zz < -VIEW_AHEAD - 6 || zz - CAR_LEN > 14) continue; P[`train:${o.skin}:${i ? 'car' : 'head'}`].add(o.x, y, zz + dz, o.dead ? rx * 0.3 : 0, 0, rz * 0.3, sc, col); }
        continue;
      }
      const key = o.kind === 'ramp' || o.kind === 'gantry' ? o.kind : `${o.kind}:${o.skin}`;
      P[key].add(o.x, y, z + dz, rx, 0, rz, sc);
    }
    const spin = t * 3.4, p = run.player, cy = p.y + 0.95;
    for (const c of run.track.coins) {
      if (c.st === 2) continue;
      let x = c.x, y = c.y, z = -(c.s - s);
      if (z < -VIEW_AHEAD + 30) continue;
      if (c.st === 1) { const e = c.t * c.t; x += (p.x - x) * e; y += (cy - y) * e; z += (0 - z) * e; }
      (z > -34 ? P.coin : P['coin:far']).add(x, y + Math.sin(t * 2.6 + c.s * 0.35) * 0.05, z, 0, spin + c.s * 0.22, 0, c.st === 1 ? 1 - c.t * 0.35 : 1);
    }
    for (const k of run.track.picks) {
      const z = -(k.s - s); if (k.taken || z < -VIEW_AHEAD + 30) continue;
      P[`pick:${k.type}`].add(k.x, k.y + 0.12 + Math.sin(t * 3) * 0.12, z, 0.1, t * 2.2, 0, 1.15);
    }
    for (const k in P) P[k].end();
  }
}

export { LANE_X, C };
