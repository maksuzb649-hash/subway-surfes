import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { BOLA, clamp, lerp, smooth, slideFrame } from '../config.js';

// Bola: o'yinchining asl 3D modeli (assets/models/bola.glb) va uning animatsiyalari.
// Model bir marta yuklanadi va butun o'yin davomida shu bitta nusxa ishlatiladi.

const { PI, sin, exp, max, min, abs } = Math;
const PIVOT = 0.85;                        // og'ish va yiqilish shu balandlik atrofida aylanadi
const F = (frame) => frame / BOLA.fps;     // kadr → soniya
// Yugurish uslublari (rank kiyimi yoki premium animatsiya): suyaklar belgilangan yo'nalishga buriladi (qahramon fazosida:
// +X o'ng, +Y yuqori, −Z oldinga). Oyoqlar ko'rsatilmasa — oddiy yugurish qadami qoladi. lift — yerdan ko'tarilish (m).
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const STYLES = {
  hover: { modes: ['run', 'jump'], lift: 0.22, pose: [['Spine1', 'Neck', V(0, 0.9, -0.43)], ['LeftArm', 'LeftForeArm', V(-0.34, -0.55, 0.76)], ['LeftForeArm', 'LeftHand', V(-0.26, -0.45, 0.85)],
    ['RightArm', 'RightForeArm', V(0.34, -0.55, 0.76)], ['RightForeArm', 'RightHand', V(0.26, -0.45, 0.85)], ['LeftUpLeg', 'LeftLeg', V(-0.05, -0.95, 0.3)], ['LeftLeg', 'LeftFoot', V(-0.03, -0.8, 0.6)],
    ['RightUpLeg', 'RightLeg', V(0.07, -0.9, 0.42)], ['RightLeg', 'RightFoot', V(0.04, -0.68, 0.73)]] },
  ninja: { modes: ['run'], lift: 0, pose: [['Spine1', 'Neck', V(0, 0.78, -0.62)], ['LeftArm', 'LeftForeArm', V(-0.2, -0.28, 0.94)], ['LeftForeArm', 'LeftHand', V(-0.16, -0.24, 0.96)],
    ['RightArm', 'RightForeArm', V(0.2, -0.28, 0.94)], ['RightForeArm', 'RightHand', V(0.16, -0.24, 0.96)]] },
  glide: { modes: ['run'], lift: 0, wave: true, pose: [['Spine1', 'Neck', V(0, 0.93, -0.36)], ['LeftArm', 'LeftForeArm', V(-0.96, -0.14, 0.24)], ['LeftForeArm', 'LeftHand', V(-0.97, -0.08, 0.2)],
    ['RightArm', 'RightForeArm', V(0.96, -0.14, 0.24)], ['RightForeArm', 'RightHand', V(0.97, -0.08, 0.2)]] },
};
/** Kosmik skinlar: 1 — galaktika (tumanlik va miltillovchi yulduzlar), 2 — oltin haykal, 3 — neon (qora tana, nurli chekka) */
const SKIN_GLSL = `
float skH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float skN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(skH(i), skH(i + vec3(1,0,0)), f.x), mix(skH(i + vec3(0,1,0)), skH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(skH(i + vec3(0,0,1)), skH(i + vec3(1,0,1)), f.x), mix(skH(i + vec3(0,1,1)), skH(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 skinColor(vec3 base){
  vec3 P = vSkinP * uSkinS; float L = dot(base, vec3(0.299, 0.587, 0.114));
  float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
  if (uSkin < 1.5) {
    float n = skN(P * 3.0 + vec3(0.0, uSkinT * 0.15, 0.0)) * 0.6 + skN(P * 7.0) * 0.4;
    vec3 c = mix(vec3(0.05, 0.02, 0.2), vec3(0.5, 0.14, 0.78), n); c = mix(c, vec3(0.12, 0.55, 0.95), smoothstep(0.55, 0.85, skN(P * 4.0 + 3.0)));
    vec3 cell = floor(P * 38.0); float st = step(0.982, skH(cell)) * (0.6 + 0.4 * sin(uSkinT * 3.0 + skH(cell) * 20.0));
    return c * (0.5 + L * 1.1) + st + fr * vec3(0.6, 0.45, 1.0) * 0.9;
  }
  if (uSkin < 2.5) return vec3(1.0, 0.76, 0.3) * (0.3 + L * 1.35) + fr * vec3(1.0, 0.92, 0.65) * 0.9;
  float band = smoothstep(0.9, 1.0, sin(P.y * 55.0 - uSkinT * 4.0) * 0.5 + 0.5);
  return vec3(0.02, 0.02, 0.05) + L * 0.18 + fr * mix(vec3(0.0, 1.0, 0.95), vec3(1.0, 0.2, 0.9), 0.5 + 0.5 * sin(P.y * 8.0 + uSkinT)) * 1.7 + band * vec3(0.2, 0.9, 1.0) * 0.5;
}`;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _gq = new THREE.Quaternion();

/** GLB ni yuklaydi (onProgress: 0..1) va o'yin uchun tayyorlaydi */
export async function loadBola(onProgress) {
  const res = await fetch(BOLA.url);
  if (!res.ok) throw new Error(`${BOLA.url}: HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length')) || BOLA.bytes;
  let data;
  if (res.body?.getReader) {
    const reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); got += value.length; onProgress?.(min(1, got / total));
    }
    const all = new Uint8Array(got);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    data = all.buffer;
  } else data = await res.arrayBuffer();
  onProgress?.(1);
  const gltf = await new GLTFLoader().parseAsync(data, '');
  return prepare(gltf);
}

/** Klip nomlari va suyaklarni topadi, o'zgarmaydigan treklarni olib tashlaydi */
export function prepare(gltf) {
  const model = gltf.scene, meshes = [], bones = {};
  model.traverse((o) => {
    if (o.isSkinnedMesh) meshes.push(o);
    if (o.isBone) bones[o.name.replace(/^mixamorig:?/i, '')] = o;
  });
  if (!meshes.length) throw new Error('bola.glb: skinlangan mesh topilmadi');
  const find = (re) => gltf.animations.find((c) => re.test(c.name));
  const clips = { idle: find(/tur|idle/i), run: find(/yugur|run/i), jump: find(/sakra|jump/i), slide: find(/sirg|slide/i) };
  for (const k in clips) {
    if (!clips[k]) throw new Error(`bola.glb: "${k}" animatsiyasi topilmadi (bor: ${gltf.animations.map((c) => c.name).join(', ')})`);
    clips[k] = slim(clips[k], model);
  }
  for (const k of ['Hips', 'Spine2', 'Head', 'LeftHand']) if (!bones[k]) throw new Error(`bola.glb: ${k} suyagi topilmadi`);
  // Tananing eng katta qismi birinchi: soyani faqat u tashlaydi
  meshes.sort((a, b) => b.geometry.index.count - a.geometry.index.count);
  return { model, meshes, bones, clips, names: gltf.animations.map((c) => c.name) };
}

/**
 * Har bir klipda 52 ta scale va 51 ta position treki bor, lekin ular o'zgarmaydi (suyakning tinch holatiga teng).
 * Ularni olib tashlash ko'rinishni o'zgartirmaydi, telefonni esa har kadrda ~3 baravar kam hisoblashga majbur qiladi.
 */
function slim(clip, root) {
  const tracks = clip.tracks.filter((t) => {
    const dot = t.name.lastIndexOf('.'), prop = t.name.slice(dot + 1), node = root.getObjectByName(t.name.slice(0, dot));
    const rest = prop === 'position' ? node?.position : prop === 'scale' ? node?.scale : null;
    if (!rest) return true;
    const v = t.values;
    for (let i = 0; i < v.length; i += 3) if (abs(v[i] - rest.x) > 1e-4 || abs(v[i + 1] - rest.y) > 1e-4 || abs(v[i + 2] - rest.z) > 1e-4) return true;
    return false;
  });
  const out = new THREE.AnimationClip(clip.name, clip.duration, tracks);
  out.userData = { removed: clip.tracks.length - tracks.length };
  return out;
}

/**
 * Bola animatsiya tizimi. Klip vaqtlari qo'lda boshqariladi (fizikaga bog'lab), aralashtirish ham:
 * bir vaqtda ko'pi bilan ikkita klip qisqa o'tish uchun aralashadi, keyin faqat bittasi qoladi.
 *
 *   Turish     — menyu va qahramon tanlash
 *   Yugurish   — yugurish (tezlikka qarab tezlashadi)
 *   Sakrash    — havoda: kadri fizikadagi balandlikdan olinadi, yerga tushish bilan birga tugaydi
 *   Sirgalish  — kadri va to'qnashuv qutisi bitta jadvaldan (config.js: SLIDE)
 */
export class BolaRig {
  constructor(asset) {
    this.asset = asset; this.bones = asset.bones;
    this.group = new THREE.Group(); this.group.name = 'Bola';
    this.pivot = new THREE.Group(); this.pivot.position.y = PIVOT;
    const shift = new THREE.Group(); shift.position.y = -PIVOT;
    this.body = new THREE.Group();
    this.body.rotation.y = PI;                 // model +Z ga qaragan, o'yinda yugurish yo'nalishi −Z
    this.body.scale.setScalar(BOLA.scale);
    this.body.add(asset.model); shift.add(this.body); this.pivot.add(shift); this.group.add(this.pivot);

    this.flashU = { value: 0 };
    // skin naqshi model koordinatalarida: o'lcham modelning bo'yiga qarab (1 birlik ≈ 1 m)
    const bb = new THREE.Box3().setFromBufferAttribute(asset.meshes[0].geometry.attributes.position);
    this.skinU = { id: { value: 0 }, t: { value: 0 }, s: { value: 1.6 / Math.max(1e-3, bb.max.y - bb.min.y) } };
    asset.meshes.forEach((m, i) => {
      m.frustumCulled = false;                 // poza o'zgarganda chegarasi noto'g'ri hisoblanib, yo'qolib qolmasin
      m.castShadow = i === 0; m.receiveShadow = false;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) this.patch(mat);
    });

    this.mixer = new THREE.AnimationMixer(asset.model);
    this.act = {}; this.w = {}; this.t = {}; this.dur = {};
    for (const k in asset.clips) {
      const a = this.mixer.clipAction(asset.clips[k]);
      a.play(); a.paused = true; a.setEffectiveWeight(0);
      this.act[k] = a; this.w[k] = 0; this.t[k] = 0; this.dur[k] = asset.clips[k].duration;
    }
    this.root = { y: 0, z: 0, pitch: 0, roll: 0, yaw: 0 }; this.rootT = { ...this.root };
    this.reset();
  }

  /** Materialning o'zi (rang, normal, roughness teksturalari) o'zgarmaydi: faqat daxlsizlik paytida oqarib-yonib turadi */
  patch(mat) {
    const flash = this.flashU, skin = this.skinU, prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      prev?.call(mat, sh, r);
      sh.uniforms.uFlash = flash; sh.uniforms.uSkin = skin.id; sh.uniforms.uSkinT = skin.t; sh.uniforms.uSkinS = skin.s;
      sh.vertexShader = 'varying vec3 vSkinP;\n' + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n\tvSkinP = transformed;');
      sh.fragmentShader = 'uniform float uFlash, uSkin, uSkinT, uSkinS; varying vec3 vSkinP;\n' + sh.fragmentShader.replace('void main() {', `${SKIN_GLSL}\nvoid main() {`).replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\n\tif ( uSkin > 0.5 ) gl_FragColor.rgb = skinColor( gl_FragColor.rgb );\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0 ), uFlash );');
    };
    mat.customProgramCacheKey = () => 'bola-flash-skin';
  }
  /** Premium kosmik skin (0 — asl ko'rinish). Teksturaning yorug'ligi saqlanadi — yuz va kiyim chiziqlari ko'rinib turadi */
  setSkin(id) { this.skinU.id.value = id | 0; }

  reset() {
    for (const k in this.w) this.w[k] = 0;
    this.w.idle = 1; this.cur = 'idle'; this.from = null; this.w0 = 1; this.fadeT = 1; this.fadeDur = 0;
    this.mode = 'idle'; this.state = 'idle'; this.modeT = 0; this.time = 0;
    for (const k in this.root) this.root[k] = this.rootT[k] = 0;
    this.lean = 0; this.bump = 0; this.bumpDir = 1; this.mirror = 1;
    this.u = 0; this.peak = 0; this.land = null; this.hop = null; this.deadT = 0; this.jumpReq = false;
    this.dip = 0; this.dipT = 1; this.oscW = 0; this.osc = { y: 0, pitch: 0, roll: 0, yaw: 0 };
    this.flipT = 1; this.rollT = 1;
    this.apply();
  }

  /** O'tish: yangi klip `fade` soniyada to'liq kuchga kiradi. Uchinchi klip hech qachon aralashmaydi. */
  go(key, fade) {
    if (this.cur === key) return;
    for (const k in this.w) if (k !== key && k !== this.cur) this.w[k] = 0;
    this.from = this.cur; this.w0 = this.w[key]; this.cur = key; this.fadeT = 0; this.fadeDur = fade;
  }

  // ---------- Holatlar ----------

  /** Havoga ko'tarilish (sakrash yoki tomdan tushib ketish) */
  air(st, jumped) {
    const fromSlide = this.cur === 'slide';
    this.state = 'air'; this.land = null; this.peak = st.y;
    this.u = jumped ? 0 : 0.5;                 // tushib ketganda — sakrashning eng baland nuqtasidagi poza
    this.go('jump', fromSlide ? 0.09 : 0.07);
    this.t.jump = F(lerp(BOLA.jump.from, BOLA.jump.land, this.u));
  }

  /** Yerga tushish: Sakrash oxirigacha (Yugurishning 8-kadri holati) o'ynaydi, shu payt Yugurishga o'tadi */
  touchDown(st) {
    // qo'nishda tizzalar biroz bukiladi: qanchalik balanddan tushsa, shuncha chuqurroq; juda balanddan — oldinga umbaloq oshadi
    const fall = this.peak - (st.ground || 0);
    this.dip = clamp(fall * 0.035, 0.025, 0.09); this.dipT = 0;
    if (fall > 3.2 && this.flipT >= 1) this.rollT = 0;
    const f = min(this.t.jump * BOLA.fps, BOLA.jump.land), left = BOLA.jump.end - f;
    const time = clamp(left / BOLA.fps / 1.3, 0.08, 0.2), rate = this.runRate(st.speed);
    this.land = { f, speed: left / time };
    this.t.run = ((F(BOLA.runAfter) - rate * time) % this.dur.run + this.dur.run) % this.dur.run;   // tugaganda aynan 8-kadrda bo'ladi
    this.state = 'run'; this.go('run', time);
  }

  /** Yugurish sikllari soniyada: haqiqiy tezlikka bog'langan (to'xtab qolsa oyoqlar ham sekinlashadi) */
  cycles(speed) {
    const c = BOLA.cadence, v = max(0, speed || 0), at = (x) => min(c.max, c.base + c.per * x);
    return v < c.slow ? at(c.slow) * (0.35 + 0.65 * v / c.slow) : at(v);
  }
  /** Klip tezligi (1x = asl tezlik) */
  runRate(speed) { return this.cycles(speed) * this.dur.run; }

  onJump() { this.jumpReq = true; }
  /** Ikkinchi sakrash: havoda orqaga salto */
  onDouble() { this.flipT = 0; this.peak = 0; }
  onBump(dir) { this.bump = 1; this.bumpDir = dir; }

  /**
   * st: { mode, speed, y, vy, vy0, ground, grounded, airT, slide (0..1, -1), lane }
   * mode o'yindan keladi: idle | greet | wave | cheer | run | jump | slide | fly | glide | dead
   */
  update(dt, st) {
    this.time += dt; this.modeT += dt;
    let mode = st.mode;
    this.skinU.t.value = this.time;
    const S = STYLES[this.style]; this.styleW = (this.styleW || 0) + ((S && S.modes.includes(mode) ? 1 : 0) - (this.styleW || 0)) * (1 - exp(-8 * dt));
    // Sakrash animatsiyasi tugmani bosgan zahoti boshlanadi (o'yin "jump" holatini ~50 ms kechroq beradi)
    if (mode === 'run' && st.grounded === false && (this.jumpReq || st.vy > 1 || st.airT > 0.05)) mode = 'jump';
    if (mode !== this.mode) { this.enter(mode, this.mode, st); this.mode = mode; this.modeT = 0; }
    const R = this.rootT; R.y = R.z = R.pitch = R.roll = R.yaw = 0;
    let rootRate = 13;

    switch (mode) {
      case 'run':
        if (this.land) { this.t.jump = F(this.land.f += this.land.speed * dt); if (this.land.f >= BOLA.jump.end) this.land = null; }
        break;
      case 'jump': case 'glide': {
        if (this.jumpReq) { this.jumpReq = false; this.air(st, true); }
        this.peak = max(this.peak, st.y);
        const vy0 = max(1, st.vy0 || 12);
        const u = st.vy > 0 ? 0.5 * (1 - st.vy / vy0) : 0.5 + 0.5 * clamp((this.peak - st.y) / max(0.25, this.peak - st.ground), 0, 1);
        this.u = max(this.u, min(1, u));       // faqat oldinga: poza orqaga sakramaydi
        this.t.jump = F(lerp(BOLA.jump.from, BOLA.jump.land, this.u));
        if (mode === 'glide') R.pitch = -0.1;
        break;
      }
      case 'slide':
        this.t.slide = F(slideFrame(st.slide));            // to'qnashuv qutisi ham aynan shu kadrga qarab o'zgaradi
        break;
      case 'fly':
        this.t.jump = F(12 + sin(this.time * 3) * 0.8);
        R.pitch = -0.32 + 0.04 * sin(this.time * 3); R.y = 0.06 * sin(this.time * 4.2); rootRate = 6;
        break;
      case 'dead': {
        this.deadT += dt;
        this.t.slide = F(min(14, this.deadT * BOLA.fps * 1.5));
        const k = smooth(min(1, this.deadT / 0.4));
        R.z = 0.45 * k; R.pitch = 0.12 * k; R.y = 0.16 * sin(min(1, this.deadT / 0.35) * PI);
        rootRate = 9;
        break;
      }
      default:
        if (this.hop) {
          this.hop.t += dt;
          const f = this.hop.t * BOLA.fps;
          this.t.jump = F(min(f, BOLA.jump.end));
          if (f > 6 && f < 21) R.y = 0.3 * sin((f - 6) / 15 * PI);
          if (f >= BOLA.jump.end) { this.hop = null; this.go('idle', 0.25); }
        }
    }
    if (this.jumpReq && mode !== 'jump') this.jumpReq = false;

    // Doimiy davom etadigan klip vaqtlari
    this.t.idle = (this.t.idle + dt) % this.dur.idle;
    this.t.run = (this.t.run + dt * this.runRate(st.speed)) % this.dur.run;

    // Yugurishdagi tirik harakat (animatsiya ustidan): qadamga mos yengil sakrash, tezlikka qarab oldinga engashish,
    // har qadamda gavdaning ozgina burilishi va qo'nishdagi cho'kish. Qadam fazasi klipning o'zidan olinadi.
    const running = mode === 'run' && !this.land;
    this.oscW += ((running ? 1 : 0) - this.oscW) * (1 - exp(-10 * dt));
    if (this.oscW > 0.001) {
      const cyc = this.t.run / this.dur.run - 2 / 16, step = (((cyc * 2) % 1) + 1) % 1, v = clamp((st.speed || 0) / 29, 0, 1), bolt = st.bolt ? 1 : 0;
      const w = this.oscW, O = this.osc;
      O.y = w * (0.018 + 0.016 * v) * (sin(step * PI) - 0.5);                  // tepasi — havoda, pasti — oyoq yerga tekkanda
      O.pitch = w * (-(0.035 + 0.05 * v + 0.1 * bolt) + 0.012 * sin(step * PI * 2));
      O.roll = w * 0.022 * sin(cyc * PI * 2);
      O.yaw = w * 0.03 * sin(cyc * PI * 2 + 0.6);
    } else { const O = this.osc; O.y = O.pitch = O.roll = O.yaw = 0; }
    if (this.dipT < 1) { this.dipT = min(1, this.dipT + dt / 0.2); this.osc.y -= this.dip * sin(this.dipT * PI); }
    if (this.flipT < 1) { this.flipT = min(1, this.flipT + dt / 0.5); this.osc.pitch -= PI * 2 * smooth(this.flipT); }
    if (this.rollT < 1) { this.rollT = min(1, this.rollT + dt / 0.42); this.osc.pitch += PI * 2 * smooth(this.rollT); this.osc.y -= 0.35 * sin(this.rollT * PI); }

    // Yo'lak almashtirishda engashish va yonga urilganda chayqalish (butun gavda, animatsiya ustidan)
    this.lean += ((st.lane || 0) - this.lean) * (1 - exp(-16 * dt));
    if (mode !== 'dead' && mode !== 'idle' && mode !== 'greet') { R.roll -= this.lean * 0.26; R.yaw -= this.lean * 0.3; }
    if (this.bump > 0) { this.bump = max(0, this.bump - dt * 2.4); R.roll += sin(this.bump * PI) * this.bumpDir * 0.42; }
    const ra = 1 - exp(-rootRate * dt);
    for (const k in this.root) this.root[k] += (R[k] - this.root[k]) * ra;

    // Aralashtirish
    if (this.fadeT < this.fadeDur) this.fadeT += dt;
    const k = this.fadeDur > 0 ? smooth(min(1, this.fadeT / this.fadeDur)) : 1;
    this.w[this.cur] = lerp(this.w0, 1, k);
    if (this.from) this.w[this.from] = 1 - this.w[this.cur];
    this.apply();
  }

  enter(mode, prev, st) {
    this.hop = null;
    switch (mode) {
      case 'idle': case 'greet': this.state = 'idle'; this.go('idle', prev === 'dead' ? 0.1 : 0.3); break;
      case 'wave': case 'cheer': this.state = 'hop'; this.hop = { t: 0 }; this.t.jump = 0; this.go('jump', 0.12); break;
      case 'run':
        this.land = null;
        if (this.state === 'air') this.touchDown(st);
        else if (prev === 'slide') { this.t.run = F(BOLA.runAfter); this.state = 'run'; this.go('run', 0.1); }   // Sirgalish ham 8-kadr holatida tugaydi
        else { this.state = 'run'; this.go('run', prev === 'dead' ? 0.2 : 0.25); }
        break;
      case 'jump': this.air(st, this.jumpReq || st.vy > 0.3 * (st.vy0 || 12)); this.jumpReq = false; break;
      case 'glide': if (this.state !== 'air') this.air(st, false); this.state = 'air'; break;
      case 'slide': this.state = 'slide'; this.land = null; this.go('slide', this.cur === 'jump' ? 0.08 : 0.05); break;
      case 'fly': this.state = 'fly'; this.go('jump', 0.2); break;
      case 'dead': this.state = 'dead'; this.deadT = 0; this.land = null; this.t.slide = 0; this.go('slide', 0.08); break;
    }
  }

  apply() {
    for (const k in this.act) { const a = this.act[k]; a.time = clamp(this.t[k], 0, this.dur[k]); a.setEffectiveWeight(this.w[k]); }
    this.mixer.update(0);
    const r = this.root, o = this.osc, S = STYLES[this.style], w = S ? this.styleW || 0 : 0;
    this.pivot.rotation.set(r.pitch + o.pitch, r.yaw + o.yaw, r.roll + o.roll, 'YXZ');
    this.pivot.position.set(0, PIVOT + r.y + o.y + (S ? (S.lift + sin(this.time * 3) * 0.025 * (S.lift ? 1 : 0)) * w : 0), r.z);
    if (w > 0.01) this.pose(S, w);
  }

  /** Yugurish uslubi: har bir suyak (ota-onadan boshlab) berilgan yo'nalishga w ulush bilan buriladi */
  pose(S, w) {
    this.group.updateWorldMatrix(true, true); this.group.getWorldQuaternion(_gq);
    for (const [name, child, dir] of S.pose) {
      const bone = this.bones[name], tip = this.bones[child]; if (!bone || !tip) continue;
      bone.getWorldPosition(_a); tip.getWorldPosition(_b); _b.sub(_a).normalize();
      _d.copy(dir); if (S.wave) _d.y += sin(this.time * 3.2) * 0.22 * (name.startsWith('Left') ? 1 : -1);
      _d.applyQuaternion(_gq).normalize();
      _q.setFromUnitVectors(_b, _d); _q2.identity().slerp(_q, w);
      bone.getWorldQuaternion(_q); _q.premultiply(_q2);
      bone.parent.getWorldQuaternion(_pq); bone.quaternion.copy(_pq.invert().multiply(_q));
      bone.updateMatrixWorld(true);
    }
  }

  /** Yugurish qadami (oyoq yerga tegishi) — qadam tovushlari shunga qarab chiqadi */
  get phase() {
    const p = this.t.run / this.dur.run - 2 / 16;              // 2- va 10-kadrda oyoq yerga tegadi
    return (((p % 1) + 1) % 1) * PI * 2;
  }

  flash(v) { this.flashU.value = v; }
  head(out) { return this.bones.Head.getWorldPosition(out); }

  /** Turish pozasiga vaqtincha o'tib fn ni bajaradi (bog'lanadigan buyumlar o'rnini topish uchun) */
  inRest(fn) {
    const saved = { w: { ...this.w }, t: { ...this.t }, rot: this.pivot.rotation.clone(), pos: this.pivot.position.clone() };
    for (const k in this.w) this.w[k] = 0;
    this.w.idle = 1; this.t.idle = 0;
    for (const k in this.act) { this.act[k].time = this.t[k]; this.act[k].setEffectiveWeight(this.w[k]); }
    this.mixer.update(0);
    this.pivot.rotation.set(0, 0, 0); this.pivot.position.set(0, PIVOT, 0);
    this.group.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    fn(inv);
    Object.assign(this.w, saved.w); Object.assign(this.t, saved.t);
    this.pivot.rotation.copy(saved.rot); this.pivot.position.copy(saved.pos);
    this.apply();
  }

  /** Bosh kiyimni boshga kiydiradi (mesh — null bo'lsa yechadi): boshning tepasi va kengligi modeldan o'lchanadi */
  wear(mesh) {
    if (this.hat) { this.hat.removeFromParent(); this.hat = null; }
    if (!mesh) return;
    this.inRest((inv) => {
      if (!this.headFit) {
        const v = new THREE.Vector3(), hb = this.bones.Head.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
        let top = -9, x0 = 9, x1 = -9, z0 = 9, z1 = -9;
        for (const m of this.asset.meshes) {
          const pos = m.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
            if (v.y > top) top = v.y;
            if (v.y > hb.y + 0.02) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
          }
        }
        this.headFit = { top, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.min(x1 - x0, z1 - z0) };
      }
      const f = this.headFit, r = f.w * 0.5 * 0.86 / 0.707;          // tekis yoni boshning eniga to'g'ri keladi
      mesh.removeFromParent(); this.group.add(mesh);
      mesh.position.set(f.x, f.top - f.w * 0.26, f.z); mesh.rotation.set(-0.12, 0, 0); mesh.scale.set(r, f.w * 0.34, r);
      this.bones.Head.attach(mesh); this.hat = mesh;
    });
  }

  /** Jetpakni orqaga, magnitni chap qo'lga bog'laydi: Turish pozasida o'rni topiladi, keyin suyak bilan birga harakatlanadi */
  attach(jet, magnet) {
    const saved = { w: { ...this.w }, t: { ...this.t }, rot: this.pivot.rotation.clone(), pos: this.pivot.position.clone() };
    for (const k in this.w) this.w[k] = 0;
    this.w.idle = 1; this.t.idle = 0;
    for (const k in this.act) { this.act[k].time = this.t[k]; this.act[k].setEffectiveWeight(this.w[k]); }
    this.mixer.update(0);
    this.pivot.rotation.set(0, 0, 0); this.pivot.position.set(0, PIVOT, 0);
    this.group.updateWorldMatrix(true, true);
    const v = new THREE.Vector3(), inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    const local = (bone) => bone.getWorldPosition(v).applyMatrix4(inv);   // Bola guruhiga nisbatan

    const back = local(this.bones.Spine2);
    jet.removeFromParent(); this.group.add(jet);
    jet.position.set(back.x, back.y - 0.05, back.z + 0.185); jet.rotation.set(0, 0, 0); jet.scale.setScalar(0.85);
    this.bones.Spine2.attach(jet);

    const hand = local(this.bones.LeftHand);
    magnet.removeFromParent(); this.group.add(magnet);
    magnet.position.set(hand.x, hand.y - 0.13, hand.z); magnet.rotation.set(PI, 0, 0); magnet.scale.setScalar(0.34);
    this.bones.LeftHand.attach(magnet);

    Object.assign(this.w, saved.w); Object.assign(this.t, saved.t);
    this.pivot.rotation.copy(saved.rot); this.pivot.position.copy(saved.pos);
    this.apply();
  }
}
