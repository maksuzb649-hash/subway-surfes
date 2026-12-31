import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { U, bendShader } from './materials.js';
import { CAST, LOAD_ORDER, cast, walkAt, voiceRole, hash } from '../logic/aholi.js';
import { SETTING } from '../logic/voices.js';

// Aholi: qishloq va shahar odamlari — 15 ta 3D personaj (assets/models/aholi/*.glb), har biri o'z skeleti va
// animatsiyalari bilan. Ular faqat yo'l chetida, yo'laklarda, hovli va dalalarda turadi (joylarni viloyat
// bo'laklari belgilaydi — Builder.npc), yugurish yo'laklariga hech qachon chiqmaydi va asosiy qahramonga tegmaydi.
// Modellar o'yin boshlangach orqa fonda navbat bilan yuklanadi; yuklanmaguncha shunchaki odam ko'rinmaydi.

const DIR = 'assets/models/aholi';
const SEAT = 0.41;                 // skameyka/tapchan o'rindig'i joy balandligidan shuncha yuqori
const PER_MODEL = 7;               // bitta personajdan bir vaqtda eng ko'pi bilan shuncha nusxa
const FADE = 0.35;                 // kliplar orasidagi yumshoq o'tish (s)
const UP = new THREE.Vector3(0, 1, 0), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();

/** Skeletli modelni nusxalash (SkeletonUtils.clone bilan bir xil) */
function cloneSkinned(src) {
  const a2b = new Map(), b2a = new Map(), out = src.clone();
  (function walk(a, b) { a2b.set(a, b); b2a.set(b, a); for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i]); })(src, out);
  out.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const s = b2a.get(o);
    o.skeleton = s.skeleton.clone(); o.bindMatrix.copy(s.bindMatrix);
    o.skeleton.bones = s.skeleton.bones.map((bn) => a2b.get(bn));
    o.bind(o.skeleton, o.bindMatrix);
  });
  return out;
}

/** Oyoq ostidagi yumshoq soya (yo'l egilishi bilan birga) */
function blobMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uBend: U.bend }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `uniform vec2 uBend; varying vec2 vP; void main(){ vP = position.xz; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * w; float d = min(0.0, mv.z); mv.xy += uBend * d * d; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; void main(){ float r = length(vP) * 2.0; gl_FragColor = vec4(0.05, 0.04, 0.03, smoothstep(1.0, 0.25, r) * 0.32); }`,
  });
}

/** Bitta personaj nusxasi: o'z mikseri va kliplari */
class Actor {
  constructor(kind) {
    this.kind = kind; this.root = cloneSkinned(kind.scene); this.root.matrixAutoUpdate = false;
    this.mixer = new THREE.AnimationMixer(this.root); this.acts = new Map(); this.cur = null; this.clip = '';
    this.spot = null; this.until = 0; this.acc = 0; this.talkUntil = 0;
    this.hips = this.root.getObjectByName('Hips');   // soya tos ostida (to'p tepayotgan bola joyidan siljiydi)
  }
  action(name) {
    let a = this.acts.get(name);
    if (!a) { const c = this.kind.clips.get(name); if (!c) return null; a = this.mixer.clipAction(c); this.acts.set(name, a); }
    return a;
  }
  play(name, fade = FADE, t0 = 0) {
    if (this.clip === name) return true;
    const a = this.action(name); if (!a) return false;
    const info = this.kind.info.clips[name];
    a.reset(); a.setLoop(info?.[1] ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true;
    a.time = t0 % (info?.[0] || 1);
    if (this.cur && fade > 0) a.crossFadeFrom(this.cur, fade, false); else if (this.cur) this.cur.stop();
    a.play(); this.cur = a; this.clip = name;
    return true;
  }
}

export class People {
  constructor(scene) {
    this.scene = scene; this.amount = 1; this.time = 0;
    this.kinds = new Map();          // id → { scene, clips, info, mat, pool: [Actor], used }
    this.info = null; this.loading = false;
    this.cand = []; this.bound = new Map(); this.frame = 0;
    this.near = [];                  // yuguruvchiga yaqin odamlar: aholi ovozlari shulardan gapiradi
    this.group = new THREE.Group(); this.group.name = 'aholi'; scene.add(this.group);
    this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), blobMaterial(), 48);
    this.blob.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.blob.frustumCulled = false; this.blob.renderOrder = 9; this.blob.count = 0; scene.add(this.blob);
  }

  /** Eng ko'pi bilan nechta odam bir vaqtda harakatlanadi (grafika sifatiga qarab) */
  get budget() { return Math.max(4, Math.round(18 * Math.min(1, this.amount))); }

  /** Viloyat tayyorlanayotganda chaqiriladi: modellar yuklanishini boshlab qo'yadi (hech narsani kutmaydi) */
  * steps() { this.start(); }
  prepare() { this.start(); }
  drop() { /* personajlar hamma viloyatlarga umumiy — viloyat o'chganda qoladi */ }

  /** Yuklash: avval ro'yxat, so'ng modellar birma-bir (o'yin boshlanishini sekinlashtirmaydi) */
  start() {
    if (this.loading || typeof fetch !== 'function') return;
    this.loading = true;
    const go = async () => {
      try {
        const r = await fetch(`${DIR}/index.json`); if (!r.ok) return;
        this.info = await r.json();
        const loader = new GLTFLoader();
        for (const id of LOAD_ORDER) {
          if (!this.info[id]) continue;
          try {
            const res = await fetch(`${DIR}/${id}.glb`); if (!res.ok) continue;
            const gltf = await loader.parseAsync(await res.arrayBuffer(), '');
            this.add(id, gltf);
          } catch (e) { console.warn('aholi:', id, e); }
          await new Promise((q) => setTimeout(q, 30));
        }
      } catch (e) { console.warn('aholi:', e); }
    };
    setTimeout(go, 1200);
  }

  add(id, gltf) {
    let mat = null;
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!mat) {
        mat = new THREE.MeshLambertMaterial({ map: o.material.map ?? null });
        mat.onBeforeCompile = bendShader; mat.customProgramCacheKey = () => 'aholi';
      }
      o.material = mat; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
    });
    const clips = new Map(gltf.animations.map((c) => [c.name, c]));
    const kind = { id, scene: gltf.scene, clips, info: this.info[id], mat, pool: [], count: 0 };
    this.kinds.set(id, kind);
    if (this.r && this.kinds.size === 1) this.compile(kind);
  }

  /** Isitish: shader oldindan tayyorlanadi (birinchi odam chiqqanda o'yin qotmasin) */
  warm(renderer, camera) { this.r = renderer; this.cam = camera; const k = this.kinds.values().next().value; if (k) this.compile(k); }
  compile(kind) {
    const a = this.actor(kind); if (!a) return;
    a.root.matrix.makeTranslation(0, -60, -30); a.root.updateMatrixWorld(true); this.group.add(a.root);
    const done = () => { this.group.remove(a.root); kind.pool.push(a); };
    try { this.r.compileAsync(this.group, this.cam).then(done, done); } catch { done(); }
  }

  actor(kind) {
    const free = kind.pool.pop(); if (free) return free;
    if (kind.count >= PER_MODEL) return null;
    kind.count++; return new Actor(kind);
  }

  begin() { this.cand.length = 0; this.near.length = 0; }

  /** Bo'lakdagi odam joylarini nomzodlar ro'yxatiga qo'shadi (list — Builder.npc yozuvlari, oz — bo'lak siljishi) */
  place(list, key, oz, slot) {
    if (!list || !this.kinds.size) return;
    const setting = SETTING[key] || 'city';
    for (let i = 0; i < list.length; i++) {
      const p = list[i], z = p.z + oz;
      if (z < -125 || z > 8) continue;
      this.cand.push({ p, oz, z, setting, id: `${slot}:${i}`, list });
    }
  }

  /** Har kadr: eng yaqin odamlarga personaj biriktiriladi, harakatlanadi, gapiradiganlar ro'yxati yangilanadi */
  end(dt) {
    this.time += dt; this.frame++;
    const t = this.time, cand = this.cand, N = this.budget;
    // Joy → personaj: bir marta hisoblanadi
    for (const c of cand) {
      if (!c.p.cast || c.p.cast.setting !== c.setting) c.p.cast = { setting: c.setting, ...(cast(c.p, c.setting) || { none: true }) };
      if (c.p.cast.none) { c.score = 1e9; continue; }
      const bonus = this.bound.has(c.id) && this.bound.get(c.id).spot.list === c.list ? 12 : 0;
      c.score = (c.z > -4 ? 20 + c.z * 3 : Math.abs(c.z + 4) * 0.7) - bonus;
    }
    cand.sort((a, b) => a.score - b.score);
    const keep = new Set();
    let shown = 0;
    for (const c of cand) {
      if (shown >= N || c.p.cast.none) break;
      const kind = this.kinds.get(c.p.cast.id) || this.kinds.get(fallback(c.p.cast, this.kinds));
      if (!kind) continue;
      let a = this.bound.get(c.id);
      if (a && (a.spot.list !== c.list || a.kind !== kind)) { this.release(c.id, a); a = null; }
      if (!a) { a = this.actor(kind); if (!a) continue; a.spot = c; a.until = 0; a.clip = ''; a.cur?.stop(); a.cur = null; a.shown = false; this.bound.set(c.id, a); this.group.add(a.root); }
      a.spot = c; keep.add(c.id); shown++; a.shown = a.drawn; a.drawn = true;
      this.drive(a, c, t, dt);
    }
    for (const [id, a] of this.bound) if (!keep.has(id)) this.release(id, a);
    // Soyalar
    let nb = 0;
    for (const a of this.bound.values()) {
      if (nb >= 48 || a.sit) continue;
      // soya: tosning ildizga nisbatan joyi (oldingi kadrdan) + hozirgi joy
      const m = a.root.matrix.elements, w = a.root.matrixWorld.elements, s = a.scale, h = a.hips?.matrixWorld.elements;
      const ok = h && a.shown, hx = m[12] + (ok ? h[12] - w[12] : 0), hz = m[14] + (ok ? h[14] - w[14] : 0);
      M4.compose(V.set(hx, a.ground + 0.012, hz), Q.identity(), S.set(s, 1, s)); M4.toArray(this.blob.instanceMatrix.array, nb * 16); nb++;
    }
    const bl = this.blob; bl.count = nb; bl.visible = nb > 0;
    if (nb) { bl.instanceMatrix.clearUpdateRanges(); bl.instanceMatrix.addUpdateRange(0, nb * 16); bl.instanceMatrix.needsUpdate = true; }
  }

  release(id, a) {
    this.bound.delete(id); this.group.remove(a.root); a.mixer.stopAllAction(); a.cur = null; a.clip = ''; a.spot = null; a.drawn = false; a.kind.pool.push(a);
  }

  /** Bitta odamning joyi, qarashi va klipi */
  drive(a, c, t, dt) {
    const p = c.p, cs = p.cast, kind = a.kind, info = kind.info, H = info.h, sc = 0.94 + hash(p.seed, 5) * 0.12;
    let x = p.x, z = c.z, y = p.y, ry = p.ry + Math.PI;     // joy yozuvlarida odam −Z ga qaraydi, modellar esa +Z ga
    a.sit = false; a.scale = sc; a.ground = p.y;
    if (cs.walk && p.walk) {
      const gait = info.clips[cs.gait] ? cs.gait : 'Walk', sp = (info.clips[gait]?.[2] || 1) * sc;
      const w = walkAt(p.walk, sp, t, p.seed);
      x = w.x; z = w.z + c.oz; ry = w.ry;
      if (w.moving) { a.play(gait); a.until = 0; } else this.idle(a, cs, t);
    } else if (cs.sit && info.clips.SitIdle) {
      // Skameykada: o'rindiq markazi tos ostida (0,18·H orqada), o'rindiq balandligi 0,20·H
      const k = 0.18 * H * sc; x += Math.sin(ry) * k; z += Math.cos(ry) * k; y += SEAT - 0.2 * H * sc; a.sit = true;
      if (t < a.talkUntil) a.play('SitIdle'); else a.play('SitIdle', FADE, hash(p.seed, 3) * 5);
    } else {
      // Yugurib kelayotgan qahramonga qo'l silkitadi
      if (p.greet && z > -16 && z < 1 && info.clips.Wave && t > a.talkUntil) { if (a.play('Wave')) a.until = t + 1.5; }
      else this.idle(a, cs, t);
    }
    if (t < a.talkUntil && !a.sit && info.clips.Talk && !(cs.walk && a.clip === (cs.gait || 'Walk'))) a.play('Talk');
    a.root.matrix.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, ry), S.set(sc, sc, sc));
    a.root.matrixWorldNeedsUpdate = true;
    // Uzoqdagilar kamroq yangilanadi
    a.acc += dt; const every = z < -70 ? 3 : z < -35 ? 2 : 1;
    if (this.frame % every === 0) { a.mixer.update(a.acc); a.acc = 0; }
    if (z > -22 && z < 1 && this.near.length < 10) {
      const vr = voiceRole(cs.id ?? kind.id, c.setting);
      this.near.push({ x, z, f: CAST[kind.id]?.g === 'f', id: c.id, role: vr, kid: CAST[kind.id]?.g === 'x' });
    }
  }

  /** Turgan odam: mashg'ulotlari orasida almashib turadi */
  idle(a, cs, t) {
    if (t < a.until && a.clip) return;
    const info = a.kind.info.clips, list = cs.clips.filter(([n]) => info[n]);
    if (!list.length) { a.play('Idle'); a.until = t + 5; return; }
    const u = hash(a.spot.p.seed + Math.floor(t / 3.7), 11);
    let x = u * list.reduce((s, [, w]) => s + w, 0), name = list[0][0];
    for (const [n, w] of list) { if ((x -= w) < 0) { name = n; break; } }
    if (name === a.clip && list.length > 1 && u > 0.5) name = list[(list.findIndex(([n]) => n === name) + 1) % list.length][0];
    a.play(name, a.clip ? FADE : 0, a.clip ? 0 : u * 4);
    const d = info[name]; a.until = t + (d[1] ? d[0] * (1 + Math.floor(u * 2)) : d[0]);
  }

  /** Aholi ovozi aytilayotganda o'sha odam gapirayotgandek harakat qiladi */
  speak(id, dur) {
    const a = this.bound.get(id); if (a) a.talkUntil = this.time + Math.min(6, dur);
  }
}

/** Personaj hali yuklanmagan bo'lsa — o'sha mashg'ulotga mos yuklanganidan biri */
function fallback(cs, kinds) {
  const alt = cs.sit ? ['bobo', 'buvi'] : cs.act === 'play' ? ['bolakay', 'qizcha', 'sariq_qiz'] : cs.act === 'sell' ? ['dokondor'] : ['qishloq_yigit', 'atlas_qiz', 'bobo', 'buvi'];
  return alt.find((k) => kinds.has(k));
}
