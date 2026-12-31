import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { U, bendShader } from './materials.js';
import { CHARS, RES_DIR, cast, clipFor, speedOf, seatOffset, voiceRole, castFor, hash } from '../logic/residents.js';

// Aholi: 15 ta skeletli 3D odam (glTF) yo'l chetlarida o'z ishi bilan band. Har bir odam turi bir marta yuklanadi,
// ko'rinib turgan joylarga nusxalari qo'yiladi (skelet alohida, geometriya va material umumiy). Bir vaqtda faqat
// yaqin va ko'rinadigan bir necha o'nta odam chiziladi; uzoqdagilar animatsiyasi kamroq yangilanadi.

const BUDGET = { low: 10, medium: 16, high: 22 };      // bir vaqtda chiziladigan odamlar soni
const FAR = { low: -60, medium: -90, high: -120 };       // shundan uzoqdagilar juda kichik — chizilmaydi
const NEAR = 3;                                          // kameraning orqasida qolganlar bo'shatiladi
const PAUSE = 1.6;                                       // yuruvchi yo'l chetiga yetganda to'xtab turadi (s)
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4();

/** Skeletli modelni nusxalash: suyaklar yangi, geometriya va material umumiy (three.js SkeletonUtils.clone kabi) */
function cloneSkinned(src) {
  const map = new Map(), out = src.clone(true);
  const walk = (a, b) => { map.set(a, b); for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i]); };
  walk(src, out);
  out.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const s = [...map.entries()].find(([, v]) => v === o)[0];
    o.skeleton = new THREE.Skeleton(s.skeleton.bones.map((bn) => map.get(bn)), s.skeleton.boneInverses);
    o.bind(o.skeleton, s.bindMatrix);
  });
  return out;
}

function blobMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uBend: U.bend }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'uniform vec2 uBend; varying vec2 vP; void main(){ vP = position.xz; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); float d = min(0.0, w.z); w.xy += uBend * d * d; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 vP; void main(){ float r = length(vP) * 2.0; gl_FragColor = vec4(0.05, 0.04, 0.03, smoothstep(1.0, 0.25, r) * 0.34); }',
  });
}

/** Dunyo egriligiga bo'ysunadigan material (yer bilan birga "egiladi") */
function patch(m) { m.onBeforeCompile = bendShader; m.customProgramCacheKey = () => `res-${m.type}`; return m; }

export class Residents {
  constructor(scene) {
    this.scene = scene; this.amount = 1; this.level = 'medium'; this.pbr = true; this.time = 0; this.frame = 0; this.talking = null;
    this.tpl = new Map(); this.loading = new Map(); this.pool = []; this.state = new Map(); this.near = []; this.active = 0;
    this.loader = new GLTFLoader();
    this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), blobMaterial(), 48);
    this.blob.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.blob.frustumCulled = false; this.blob.renderOrder = 9; this.blob.count = 0; scene.add(this.blob);
    this.ballGeo = new THREE.SphereGeometry(0.11, 10, 8); this.ballMat = patch(new THREE.MeshLambertMaterial({ color: 0xf4f4f0 })); this.balls = [];
  }

  /** Sifat: past darajada yengil (Lambert) material, bir vaqtda kamroq odam */
  setQuality(q) {
    this.amount = q.npc; this.level = q.label in BUDGET ? q.label : 'medium';
    // soyalar: o'rta va yuqori sifatda odamlar daraxt va binolar soyasida qoraradi; yuqorida yaqindagilar yerga soya tashlaydi
    this.shadows = q.shadow > 0; this.casters = q.label === 'high';
    for (const i of this.pool) this.shade(i, false);
    if (this.pbr === q.pbr) return; this.pbr = q.pbr;
    for (const t of this.tpl.values()) this.dress(t);
    for (const i of this.pool) this.wear(i);
  }

  /** Odam turini yuklash (bir marta); tayyor bo'lgach joylarda ko'rina boshlaydi */
  load(who) {
    if (this.tpl.has(who) || this.loading.has(who)) return this.loading.get(who) || Promise.resolve(this.tpl.get(who));
    const p = this.loader.loadAsync(`${RES_DIR}/${CHARS[who].file}`).then((g) => {
      const t = { who, scene: g.scene, clips: new Map(g.animations.map((c) => [c.name, c])), src: new Map(), mats: new Map() };
      g.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; t.src.set(o.name, o.material); } });
      this.dress(t); this.tpl.set(who, t); this.loading.delete(who); return t;
    }).catch((e) => { console.warn(`aholi: ${who} yuklanmadi`, e); this.loading.delete(who); return null; });
    this.loading.set(who, p); return p;
  }
  /** Hamma odamlarni navbat bilan yuklaydi: avval shu viloyatda kerak bo'ladiganlari */
  loadAll(region) {
    const first = castFor(region), rest = Object.keys(CHARS).filter((k) => !first.includes(k));
    let chain = Promise.resolve();
    for (const k of [...first, ...rest]) chain = chain.then(() => this.load(k));
    return chain;
  }

  /** Material: yuqori sifatda asl PBR, pastda Lambert; har ikkisi dunyo egriligiga bo'ysunadi */
  dress(t) {
    t.mats.clear();
    t.scene.traverse((o) => {
      if (!o.isMesh) return;
      const m0 = t.src.get(o.name);
      if (!t.mats.has(m0)) {
        const m = this.pbr ? m0.clone() : new THREE.MeshLambertMaterial({ map: m0.map, color: m0.color, side: m0.side });
        if (m.map) m.map.anisotropy = 4;
        t.mats.set(m0, patch(m));
      }
      o.material = t.mats.get(m0);
    });
  }
  wear(i) { i.root.traverse((o) => { if (o.isMesh) o.material = i.tpl.mats.get(i.tpl.src.get(o.name)); }); }
  /** Soya: cast — yerga soya tashlaydi (faqat yuqori sifatda va yaqinda), qabul qilish — sifatga qarab */
  shade(i, cast) {
    const recv = !!this.shadows;
    if (i.cast === cast && i.recv === recv) return;
    i.cast = cast; i.recv = recv; i.root.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } });
  }

  /** Viloyat tayyorlanayotganda: uning odamlarini yuklashni boshlaydi (kutib o'tirmaydi) */
  * steps(key) { for (const k of castFor(key)) this.load(k); yield; }

  acquire(t) {
    let i = this.pool.find((x) => x.tpl === t && !x.busy);
    if (!i) {
      const root = cloneSkinned(t.scene); root.visible = false; this.scene.add(root);
      i = { tpl: t, root, mixer: new THREE.AnimationMixer(root), acts: new Map(), clip: null, busy: false, acc: 0, ball: null, cast: null, recv: null };
      this.wear(i); this.shade(i, false); this.pool.push(i);
    }
    i.busy = true; i.clip = null; i.root.visible = true; this.active++;
    return i;
  }
  release(i) {
    if (!i.busy) return; i.busy = false; i.root.visible = false; this.active--;
    for (const a of i.acts.values()) a.stop(); i.clip = null;
    if (i.ball) { i.ball.visible = false; this.balls.push(i.ball); i.ball = null; }
  }

  /** Klipni almashtirish: yumshoq o'tish bilan; har nusxa o'z vaqtidan boshlaydi (hamma bir xil harakat qilmasin) */
  play(i, name, u, fade = 0.35) {
    const t = i.tpl, clip = t.clips.get(name) || t.clips.get('Idle'); if (!clip || i.clip === clip.name) return;
    let a = i.acts.get(clip.name); if (!a) { a = i.mixer.clipAction(clip); i.acts.set(clip.name, a); }
    const prev = i.clip ? i.acts.get(i.clip) : null;
    a.reset(); a.time = (u * 17.3) % clip.duration; a.setEffectiveWeight(1); a.play();
    if (prev && fade > 0) prev.crossFadeTo(a, fade, false); else prev?.stop();
    i.clip = clip.name;
  }

  begin() { this.frame++; this.nb = 0; this.near.length = 0; }

  /**
   * list — bo'lakdagi joylar (Builder.npc), key — viloyat, oz — bo'lakning z siljishi, chunk — bo'lak raqami (barqaror kalit)
   */
  place(list, key, oz, chunk) {
    if (!list?.length) return;
    let st = this.state.get(chunk);
    if (!st || st.list !== list) { if (st) st.inst.forEach((x) => x && this.release(x)); st = { list, inst: new Array(list.length).fill(null) }; this.state.set(chunk, st); }
    st.seen = this.frame;
    const t = this.time, budget = BUDGET[this.level], far = FAR[this.level];
    for (let n = 0; n < list.length; n++) {
      const p = list[n];
      if (p._c === undefined) p._c = cast(p, key);
      const c = p._c, u = p.seed ?? 0.5;
      if (!c || (this.amount < 1 && hash(u * 7.31) > this.amount)) continue;
      const C = CHARS[c.who];
      // joy va qarash yo'nalishi (eski kelishuv: ry=0 da odam -Z tomonga qaraydi; yangi modellar +Z ga — π qo'shiladi)
      let x = p.x, y = p.y, z = p.z + oz, ry = p.ry, moving = false;
      if (p.walk && (c.act === 'walk' || c.act === 'carry')) {
        const [ax, az, bx, bz] = p.walk, dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, go = len / speedOf(c, c.who), T = 2 * go + 2 * PAUSE;
        const w = (t + u * T) % T; let f, dir, turn = 1;
        if (w < go) { f = w / go; dir = 1; moving = true; } else if (w < go + PAUSE) { f = 1; dir = -1; turn = Math.min(1, (w - go) / 0.8); } else if (w < 2 * go + PAUSE) { f = 1 - (w - go - PAUSE) / go; dir = -1; moving = true; } else { f = 0; dir = 1; turn = Math.min(1, (w - 2 * go - PAUSE) / 0.8); }
        x = ax + dx * f; z = az + dz * f + oz;
        const fwd = Math.atan2(-dx * dir, -dz * dir); ry = turn < 1 ? fwd + Math.PI * (1 - turn) : fwd;
      } else if (c.act === 'sit') {
        const o = seatOffset(C.H); x += -Math.sin(ry) * o.ahead; z += -Math.cos(ry) * o.ahead; y -= o.down;
      }
      let i = st.inst[n];
      if (z < far || z > NEAR) { if (i) { this.release(i); st.inst[n] = null; } continue; }
      const tp = this.tpl.get(c.who); if (!tp) continue;
      if (!i || i.tpl !== tp) { if (i) this.release(i); if (this.active >= budget) continue; i = st.inst[n] = this.acquire(tp); }
      i.used = this.frame; i.z = z; i.act = c.act;
      const near = z > -16 && z < 1, id = `${chunk}:${n}`;
      // ovozi eshitilayotgan odam gapirayotgandek harakat qiladi (o'tirgan va ishlayotgan — o'z holatida qoladi)
      const talk = this.talking === id && !moving && !['sit', 'farm', 'build', 'chef', 'play'].includes(c.act);
      this.play(i, talk ? 'Talk' : clipFor(c, c.who, t, u, { near, moving, greet: p.greet || c.act === 'vend' }), u);
      i.root.position.set(x, y, z); i.root.rotation.y = ry + Math.PI;
      this.shade(i, this.casters && z > -24 && z < 6 && Math.abs(x) < 13);   // yaqindagilar (soya kamerasi qamrovida)
      if (c.act === 'play' && i.clip === 'Special_KickBall') this.ballFor(i, x, y, z, ry);
      else if (i.ball) { i.ball.visible = false; this.balls.push(i.ball); i.ball = null; }
      // soya (o'tirganlarda o'rindiq ostida emas — oyoq ostida)
      if (this.nb < 48 && c.act !== 'sit') { M.compose(V.set(x, y + 0.012, z), Q.identity(), S.set(C.H / 1.7, 1, C.H / 1.7)); M.toArray(this.blob.instanceMatrix.array, this.nb * 16); this.nb++; }
      // aholi ovozlari uchun: yonidan o'tilayotganlar
      if (z > -26 && z < 1 && this.near.length < 10) this.near.push({ x, z, f: C.g === 'f', id, role: voiceRole(c.who, key), act: c.act, greet: !!p.greet });
    }
  }

  /** O'g'il bola to'p tepadi: to'p oyog'idan oldinga uchib, qaytib keladi */
  ballFor(i, x, y, z, ry) {
    if (!i.ball) { i.ball = this.balls.pop() || new THREE.Mesh(this.ballGeo, this.ballMat); i.ball.frustumCulled = false; if (!i.ball.parent) this.scene.add(i.ball); }
    const a = i.acts.get('Special_KickBall'), d = a ? a.time / a.getClip().duration : 0;
    const k = d < 0.45 ? 0 : Math.sin(Math.PI * (d - 0.45) / 0.55), fx = -Math.sin(ry), fz = -Math.cos(ry);
    i.ball.visible = true; i.ball.position.set(x + fx * (0.32 + 1.6 * k), y + 0.11 + 0.45 * Math.sin(Math.PI * k), z + fz * (0.32 + 1.6 * k));
  }

  end(dt) {
    this.time += dt;
    // shu kadrda joyi ko'rinmagan odamlar bo'shatiladi
    for (const [k, st] of this.state) {
      if (st.seen !== this.frame) { st.inst.forEach((x) => x && this.release(x)); this.state.delete(k); continue; }
      for (let n = 0; n < st.inst.length; n++) { const i = st.inst[n]; if (i && i.used !== this.frame) { this.release(i); st.inst[n] = null; } }
    }
    // animatsiya: yaqindagilar har kadr, o'rtadagilar har 2-, uzoqdagilar har 3-kadrda
    for (const i of this.pool) {
      if (!i.busy) continue;
      i.acc += dt; const every = i.z > -40 ? 1 : i.z > -80 ? 2 : 3;
      if (this.frame % every === 0) { i.mixer.update(i.acc); i.acc = 0; }
    }
    const bl = this.blob; bl.count = this.nb; bl.visible = this.nb > 0;
    if (this.nb) { bl.instanceMatrix.clearUpdateRanges(); bl.instanceMatrix.addUpdateRange(0, this.nb * 16); bl.instanceMatrix.needsUpdate = true; }
  }

  /** Yuklanish ekranida shaderlarni oldindan tayyorlash uchun: har turdan bittasini ko'rsatadi */
  warm() {
    const out = [];
    for (const t of this.tpl.values()) { const i = this.acquire(t); i.root.position.set(0, -50, -30); this.shade(i, !!this.casters); out.push(i); }
    return () => out.forEach((i) => { this.shade(i, false); this.release(i); });
  }
}
