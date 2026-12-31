import * as THREE from 'three';
import { Builder, mixHex } from './builder.js';
import { U, bendShader } from './materials.js';

// Mahalliy odamlar. Har viloyatda o'z kiyimlari: chopon, atlas ko'ylak, ro'mol, do'ppi, salla, telpak...
// Ko'p odam bitta chizish buyrug'i bilan chiqadi (InstancedMesh); qo'l-oyoq harakati videokartada hisoblanadi:
// yurish, turish, suhbat, qo'l silkitish, o'tirish. Har bir odamning kiyim rangi alohida (ikki bo'yoq).

const B = { hips: 0, chest: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, thighL: 7, shinL: 8, thighR: 9, shinR: 10 };
const PIV = [[0, 0.95, 0], [0, 1.15, 0], [0, 1.5, 0], [-0.2, 1.43, 0], [-0.23, 1.15, 0], [0.2, 1.43, 0], [0.23, 1.15, 0], [-0.1, 0.93, 0], [-0.1, 0.5, 0], [0.1, 0.93, 0], [0.1, 0.5, 0]];
const only = (i) => [i, i, 1], mid = (i, j, w = 0.5) => [i, j, w];
const SKIN = [0xe9b98f, 0xd9a273, 0xc98d62, 0xe2ad84, 0xb97a52];
export const MODE = { idle: 0, walk: 1, wave: 2, talk: 3, sit: 4, cheer: 5 };

// ---------- Kiyimlar ----------

function legs(b, o) {
  for (const s of [-1, 1]) {
    const T = s < 0 ? B.thighL : B.thighR, S = s < 0 ? B.shinL : B.shinR, x = s * 0.1;
    const R = (y, r, bone, c) => ({ x, y, rx: r, rz: r * 1.05, bone, c });
    b.loft([R(0.95, 0.095, only(T), o.pants), R(0.75, 0.09, only(T), o.pants), R(0.56, 0.075, mid(T, S, 0.7), o.pants), R(0.46, 0.068, mid(T, S, 0.3), o.pants), R(0.2, 0.058, only(S), o.pants), R(0.1, 0.056, only(S), o.pants)], 8, { paint: o.pantsPaint });
    b.bone = only(S);
    b.ball(x, 0.06, -0.04, 0.065, 0.055, 0.12, { seg: 8, rows: 4, c: o.shoe ?? 0x2a2420, top: mixHex(o.shoe ?? 0x2a2420, 0xffffff, 0.15) });
  }
}

function torso(b, o) {
  const R = (y, rx, rz, bone, c) => ({ x: 0, y, rx, rz, bone, c });
  b.loft([R(0.86, 0.16, 0.12, only(B.hips), o.top), R(1.0, 0.165, 0.12, mid(B.hips, B.chest), o.top), R(1.18, 0.19 * (o.w ?? 1), 0.125, only(B.chest), o.top), R(1.36, 0.17 * (o.w ?? 1), 0.11, only(B.chest), o.top), R(1.45, 0.07, 0.06, only(B.chest), o.skin)], 10, { layer: o.topLayer, repU: 2, repV: 1, paint: o.topPaint, sq: 0.9 });
}

function arms(b, o) {
  for (const s of [-1, 1]) {
    const A = s < 0 ? B.armL : B.armR, F = s < 0 ? B.foreL : B.foreR, x = s * 0.205;
    const R = (y, r, bone, c, dx = 0) => ({ x: x + s * dx, y, rx: r, bone, c });
    b.loft([R(1.46, 0.035, only(A), o.sleeve, -0.02), R(1.42, 0.065, only(A), o.sleeve), R(1.25, 0.058, only(A), o.sleeve, 0.01), R(1.15, 0.052, mid(A, F), o.sleeve, 0.02), R(1.0, 0.05, only(F), o.sleeve, 0.025), R(0.9, o.cuff ?? 0.05, only(F), o.short ? o.skin : o.sleeve, 0.025)], 7, { paint: o.sleevePaint, layer: o.sleeveLayer, repU: 1, repV: 1 });
    b.bone = only(F);
    b.ball(x + s * 0.025, 0.84, 0, 0.04, 0.055, 0.045, { seg: 6, rows: 4, c: o.skin });
  }
}

function head(b, o) {
  b.bone = only(B.head);
  const y = 1.6, sk = o.skin;
  b.loft([{ x: 0, y: 1.43, rx: 0.055, c: sk }, { x: 0, y: 1.52, rx: 0.052, c: sk }], 6);
  b.ball(0, y, 0, 0.105, 0.125, 0.115, { seg: 10, rows: 7, c: mixHex(sk, 0x7a3b20, 0.08), top: sk });
  for (const s of [-1, 1]) { b.ball(s * 0.04, y + 0.01, -0.1, 0.016, 0.018, 0.01, { seg: 5, rows: 3, c: 0x1a120c }); b.ball(s * 0.105, y - 0.005, 0, 0.018, 0.03, 0.02, { seg: 5, rows: 3, c: sk }); }
  b.ball(0, y - 0.02, -0.112, 0.015, 0.02, 0.018, { seg: 5, rows: 3, c: mixHex(sk, 0xb5583a, 0.15) });
  if (o.beard) b.ball(0, y - 0.075, -0.06, 0.085, 0.07, 0.07, { seg: 8, rows: 4, c: o.beard });
  else if (o.mustache) b.box(0, y - 0.05, -0.108, 0.07, 0.016, 0.02, { c: o.hairC ?? 0x1c120c, skip: '' });
}

function hat(b, o) {
  b.bone = only(B.head);
  const y = 1.6, hc = o.hairC ?? 0x1c120c;
  switch (o.hat) {
    case 'doppi': {
      b.ball(0, y + 0.03, 0.01, 0.11, 0.1, 0.118, { seg: 8, rows: 4, c: hc });
      b.lathe(0, y + 0.06, 0.01, [[0.118, 0], [0.118, 0.05], [0.1, 0.09], [0.03, 0.105]], 8, { c: o.hatC ?? 0x15151c, paint: o.hatPaint });
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.ball(Math.sin(a) * 0.115, y + 0.1, 0.01 + Math.cos(a) * 0.115, 0.016, 0.022, 0.008, { seg: 4, rows: 3, c: o.hatPat ?? 0xf3efe2 }); }
      break;
    }
    case 'salla': b.lathe(0, y + 0.04, 0.01, [[0.12, 0], [0.15, 0.04], [0.15, 0.09], [0.12, 0.13], [0.04, 0.15]], 9, { c: o.hatC ?? 0xf4f2ec, paint: o.hatPaint }); break;
    case 'telpak': b.ball(0, y + 0.12, 0.01, 0.18, 0.16, 0.18, { seg: 9, rows: 5, c: o.hatC ?? 0x2a2420, top: mixHex(o.hatC ?? 0x2a2420, 0xffffff, 0.15), warp: (a, bb, c) => 1 + 0.08 * Math.sin(a * 13 + c * 11 + bb * 7) }); break;
    case 'cap': b.ball(0, y + 0.05, 0.01, 0.112, 0.08, 0.12, { seg: 8, rows: 4, c: o.hatC ?? 0x2a3a55, paint: o.hatPaint }); b.box(0, y + 0.04, -0.13, 0.15, 0.015, 0.1, { c: o.hatC ?? 0x2a3a55, paint: o.hatPaint }); break;
    case 'scarf': {
      b.ball(0, y + 0.015, 0.008, 0.122, 0.142, 0.13, { seg: 10, rows: 6, c: 0xffffff, paint: 2, layer: o.scarfLayer, repU: 2, repV: 1 });
      b.sheet([-0.1, y - 0.04, 0.09], [0.1, y - 0.04, 0.09], [0.0, y - 0.34, 0.16], [0.0, y - 0.34, 0.16], 1, 1, { c: 0xffffff, paint: 2, layer: o.scarfLayer, swayType: 0 });
      break;
    }
    case 'bun': b.ball(0, y + 0.025, 0.012, 0.112, 0.12, 0.122, { seg: 8, rows: 5, c: hc }); b.ball(0, y + 0.06, 0.12, 0.05, 0.05, 0.05, { seg: 6, rows: 4, c: hc }); break;
    case 'braids': b.ball(0, y + 0.025, 0.012, 0.112, 0.12, 0.122, { seg: 8, rows: 5, c: hc }); for (const s of [-1, 1]) b.tube([[s * 0.06, y - 0.02, 0.09], [s * 0.07, y - 0.25, 0.1], [s * 0.06, y - 0.48, 0.08]], 0.022, 4, { c: hc }); break;
    default: b.ball(0, y + 0.03, 0.012, 0.11, 0.1, 0.12, { seg: 8, rows: 4, c: hc });
  }
}

/** Chopon (to'n): old tomoni ochiq, uzun yengli, belbog' bilan */
function chapan(b, o) {
  const R = (y, rx, rz, bone) => ({ x: 0, y, rx, rz, bone, c: 0xffffff });
  const hem = o.long ? 0.22 : 0.48;
  b.loft([R(hem, 0.27, 0.24, only(B.hips)), R(0.75, 0.22, 0.17, only(B.hips)), R(0.98, 0.185, 0.135, mid(B.hips, B.chest)), R(1.2, 0.205 * (o.w ?? 1), 0.14, only(B.chest)), R(1.38, 0.18 * (o.w ?? 1), 0.125, only(B.chest)), R(1.46, 0.09, 0.075, only(B.chest))], 12, { layer: o.robeLayer, repU: 3, repV: 2, paint: 1, open: 0.32 });
  b.bone = mid(B.hips, B.chest, 0.6);
  b.lathe(0, 0.95, 0, [[0.19, 0], [0.19, 0.08]], 10, { c: 0xffffff, paint: 2, layer: o.beltLayer });
}

/** Ayollar ko'ylagi: yelkadan to'piqqacha, pastga kengayib boradi */
function dress(b, o) {
  const R = (y, rx, rz, bone) => ({ x: 0, y, rx, rz, bone, c: 0xffffff });
  b.loft([R(0.14, 0.3, 0.27, only(B.hips)), R(0.5, 0.25, 0.21, only(B.hips)), R(0.9, 0.18, 0.14, only(B.hips)), R(1.05, 0.165, 0.125, mid(B.hips, B.chest)), R(1.22, 0.185, 0.13, only(B.chest)), R(1.38, 0.165, 0.115, only(B.chest)), R(1.46, 0.075, 0.065, only(B.chest))], 12, { layer: o.dressLayer, repU: 3, repV: 2.4, paint: 1 });
}

function vest(b, o) {
  const R = (y, rx, rz, bone) => ({ x: 0, y, rx, rz, bone, c: 0xffffff });
  b.loft([R(0.92, 0.175, 0.13, mid(B.hips, B.chest)), R(1.2, 0.2 * (o.w ?? 1), 0.135, only(B.chest)), R(1.4, 0.18, 0.12, only(B.chest))], 10, { paint: 2, layer: o.vestLayer, repU: 2, repV: 1, open: 0.45 });
}

/**
 * Bitta kiyim to'plamini yasaydi. o: { man, top: 'chapan'|'shirt'|'dress'|'vest'|'jacket', hat, robeLayer, dressLayer, scarfLayer,
 *   pants, shoe, skin, beard, mustache, long }
 */
export function outfit(o) {
  const b = new Builder(true), skin = o.skin ?? SKIN[0];
  const base = { ...o, skin, pants: o.pants ?? 0x2d3340, top: o.shirt ?? 0xf2f0ea, sleeve: o.shirt ?? 0xf2f0ea };
  legs(b, base);
  if (o.top === 'dress') { dress(b, base); arms(b, { ...base, sleeve: 0xffffff, sleevePaint: 1, sleeveLayer: o.dressLayer }); }
  else if (o.top === 'chapan') { torso(b, base); chapan(b, base); arms(b, { ...base, sleeve: 0xffffff, sleevePaint: 1, sleeveLayer: o.robeLayer, cuff: 0.058 }); }
  else if (o.top === 'vest') { torso(b, { ...base, topPaint: 1, top: 0xffffff }); vest(b, base); arms(b, { ...base, sleeve: 0xffffff, sleevePaint: 1 }); }
  else if (o.top === 'jacket') { torso(b, { ...base, top: 0xffffff, topPaint: 1, w: 1.06 }); arms(b, { ...base, sleeve: 0xffffff, sleevePaint: 1 }); }
  else { torso(b, { ...base, top: 0xffffff, topPaint: 1, topLayer: o.shirtLayer }); arms(b, { ...base, sleeve: 0xffffff, sleevePaint: 1, short: o.short }); }
  head(b, base); hat(b, base);
  const g = b.build();
  g.setAttribute('aBone', g.getAttribute('skinIndex')); g.deleteAttribute('skinIndex');
  g.setAttribute('aBoneW', g.getAttribute('skinWeight')); g.deleteAttribute('skinWeight');
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.2);
  return g;
}

// ---------- Shader: skelet harakati ----------

const POSE = /* glsl */`
  const int PAR[11] = int[11](-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9);
  mat3 rotE(vec3 e) {
    float cx = cos(e.x), sx = sin(e.x), cy = cos(e.y), sy = sin(e.y), cz = cos(e.z), sz = sin(e.z);
    return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(cz, sz, 0.0, -sz, cz, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
  }
  void npcPose(out vec3 E[11], out vec3 hip) {
    float t = uTime, ph = aNpc.y, wb = aNpc.z, st = aNpc.w, mode = floor(aNpc.x + 0.001), mb = fract(aNpc.x + 0.001) / 0.9;
    for (int i = 0; i < 11; i++) E[i] = vec3(0.0);
    E[1].x = sin(t * 1.7 + ph) * 0.025; E[2].y = sin(t * 0.45 + ph * 3.0) * 0.5; E[2].x = sin(t * 0.7 + ph) * 0.05;
    E[3].z = -0.09; E[5].z = 0.09; E[4].x = 0.14; E[6].x = 0.14;
    hip = vec3(sin(t * 0.6 + ph) * 0.012, 0.0, 0.0);
    if (wb > 0.001) {
      float w = t * 6.4 + ph, s = sin(w), c = cos(w), k = wb * st;
      E[7].x += s * 0.42 * k; E[9].x -= s * 0.42 * k;
      E[8].x -= max(0.0, c) * 0.8 * k; E[10].x -= max(0.0, -c) * 0.8 * k;
      E[3].x -= s * 0.36 * k; E[5].x += s * 0.36 * k; E[4].x += 0.2 * wb; E[6].x += 0.2 * wb;
      E[1].y += s * 0.07 * k; E[0].y -= s * 0.05 * k; E[2].y *= 1.0 - wb;
      hip.y += (abs(c) - 0.64) * 0.04 * k;
    }
    if (mode == 2.0) { E[5].z = mix(E[5].z, 2.55, mb); E[5].x = mix(E[5].x, 0.15, mb); E[6].z = mix(E[6].z, 0.35 + sin(t * 9.0 + ph) * 0.45, mb); E[2].y *= 1.0 - mb; }
    else if (mode == 3.0) { E[6].x = 1.05 + sin(t * 2.2 + ph) * 0.35; E[5].x = 0.3 + sin(t * 1.3 + ph) * 0.15; E[4].x = 0.35 + sin(t * 1.7 + ph * 2.0) * 0.2; E[2].x += sin(t * 2.9 + ph) * 0.06; }
    else if (mode == 4.0) { E[7].x = 1.45; E[9].x = 1.45; E[8].x = -1.45; E[10].x = -1.45; hip.y -= 0.46; E[3].x = 0.45; E[5].x = 0.45; E[4].x = 0.6; E[6].x = 0.6; }
    else if (mode == 5.0) { float q = sin(t * 11.0 + ph); E[3].x = mix(E[3].x, 1.25, mb); E[5].x = mix(E[5].x, 1.25, mb); E[3].z = mix(E[3].z, -0.32 - q * 0.22, mb); E[5].z = mix(E[5].z, 0.32 + q * 0.22, mb); E[4].x = mix(E[4].x, 0.45, mb); E[6].x = mix(E[6].x, 0.45, mb); }
  }
  vec3 chainP(int b, vec3 v, mat3 R[11]) { for (int k = 0; k < 4; k++) { if (b < 0) break; v = R[b] * (v - uPiv[b]) + uPiv[b]; b = PAR[b]; } return v; }
  vec3 chainN(int b, vec3 v, mat3 R[11]) { for (int k = 0; k < 4; k++) { if (b < 0) break; v = R[b] * v; b = PAR[b]; } return v; }
`;

function npcShader(sh) {
  bendShader(sh);
  sh.uniforms.uAtlas = U.atlas; sh.uniforms.uTime = U.time;
  sh.uniforms.uPiv = { value: PIV.map((p) => new THREE.Vector3(...p)) };
  sh.vertexShader = `
    attribute vec2 aUv; attribute vec4 aLG; attribute vec4 aBone; attribute vec4 aBoneW; attribute vec4 aNpc; attribute vec3 aTint; attribute vec3 aTint2;
    uniform float uTime; uniform vec3 uPiv[11]; varying vec3 vTx;
    ${POSE}
  ` + sh.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 E[11]; vec3 hip; npcPose(E, hip);
      mat3 R[11]; for (int i = 0; i < 11; i++) R[i] = rotE(E[i]);
      int b0 = int(aBone.x + 0.5), b1 = int(aBone.y + 0.5); float w0 = aBoneW.x;
      objectNormal = normalize(w0 * chainN(b0, objectNormal, R) + (1.0 - w0) * chainN(b1, objectNormal, R));`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed = w0 * chainP(b0, transformed, R) + (1.0 - w0) * chainP(b1, transformed, R) + hip;
      vTx = vec3(aUv, aLG.x);`)
    .replace('#include <color_vertex>', `vColor = vec4(color.rgb * mix(vec3(1.0), aTint, aLG.z / 255.0) * mix(vec3(1.0), aTint2, aLG.w / 255.0), 1.0);`);
  sh.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uAtlas; varying vec3 vTx;\n` + sh.fragmentShader
    .replace('#include <color_fragment>', `vec4 tx = texture(uAtlas, vec3(vTx.xy, floor(vTx.z + 0.5))); diffuseColor.rgb *= vColor.rgb * tx.rgb;`);
}

export function npcMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = npcShader; m.customProgramCacheKey = () => 'npc';
  return m;
}

// ---------- Oyoq ostidagi yumshoq soya ----------

function blobMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uBend: U.bend }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `uniform vec2 uBend; varying vec2 vP; void main(){ vP = position.xz; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); float d = min(0.0, w.z); w.xy += uBend * d * d; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vP; void main(){ float r = length(vP) * 2.0; gl_FragColor = vec4(0.05, 0.04, 0.03, smoothstep(1.0, 0.25, r) * 0.32); }`,
  });
}

// ---------- Boshqaruvchi ----------

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();

class Crowd {
  constructor(scene, geo, mat, max) {
    const g = geo; this.max = max; this.n = 0;
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.aNpc = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aT1 = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.aT2 = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    for (const a of [this.aNpc, this.aT1, this.aT2]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aNpc', this.aNpc); g.setAttribute('aTint', this.aT1); g.setAttribute('aTint2', this.aT2);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.count = 0; scene.add(this.mesh);
  }
  add(m, npc, t1, t2) {
    if (this.n >= this.max) return false;
    const i = this.n++;
    m.toArray(this.mesh.instanceMatrix.array, i * 16); this.aNpc.array.set(npc, i * 4);
    this.aT1.array[i * 3] = t1.r; this.aT1.array[i * 3 + 1] = t1.g; this.aT1.array[i * 3 + 2] = t1.b;
    this.aT2.array[i * 3] = t2.r; this.aT2.array[i * 3 + 1] = t2.g; this.aT2.array[i * 3 + 2] = t2.b;
    return true;
  }
  end() {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
    if (this.n) for (const a of [m.instanceMatrix, this.aNpc, this.aT1, this.aT2]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
  dispose(scene) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

const tint = (hex) => new THREE.Color(hex);

/**
 * Viloyat odamlari: outfits — [{ o: outfit sozlamasi, tints: [[asosiy, ikkinchi], ...], stride }]
 * Har kadrda ko'rinib turgan bo'laklardagi odamlar joylashtiriladi.
 */
export class People {
  constructor(scene) {
    this.scene = scene; this.mat = npcMaterial(); this.sets = new Map(); this.amount = 1; this.time = 0;
    this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), blobMaterial(), 160);
    this.blob.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.blob.frustumCulled = false; this.blob.renderOrder = 9; this.blob.count = 0; scene.add(this.blob);
    this.state = new Map();
    this.near = [];      // yuguruvchiga yaqin, qo'l silkitadigan odamlar — aholi ovozlari shulardan salom beradi
  }

  /** Viloyat kiyimlarini tayyorlaydi (geometriya + chizish to'plami) */
  prepare(key, defs) { const it = this.steps(key, defs); let s; do s = it.next(); while (!s.done); return this.sets.get(key); }

  /** Bo'laklab tayyorlash: har kiyim alohida qadamda */
  * steps(key, defs) {
    if (this.sets.has(key)) return;
    const set = [];
    for (const d of defs) { set.push({ crowd: new Crowd(this.scene, outfit(d.o), this.mat, 40), tints: d.tints.map(([a, c]) => [tint(a), tint(c ?? a)]), stride: d.stride ?? (d.o.top === 'dress' ? 0.62 : 1), weight: d.weight ?? 1, female: d.o.top === 'dress' }); yield; }
    set.total = set.reduce((a, s) => a + s.weight, 0);
    this.sets.set(key, set);
  }
  drop(key) { const s = this.sets.get(key); if (!s) return; for (const o of s) o.crowd.dispose(this.scene); this.sets.delete(key); }

  begin() { for (const s of this.sets.values()) for (const o of s) o.crowd.n = 0; this.nb = 0; this.near.length = 0; }

  /**
   * list — bo'lakdagi odamlar (Builder.npc), key — viloyat, oz — bo'lakning z siljishi, slot — holat kaliti
   * near — yuguruvchiga yaqinlarni qo'l silkitadigan qiladi
   */
  place(list, key, oz, slot) {
    const set = this.sets.get(key); if (!set || !list) return;
    const t = this.time;
    let st = this.state.get(slot); if (!st || st.list !== list) { st = { list, blend: new Float32Array(list.length) }; this.state.set(slot, st); }
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (this.amount < 1 && (p.seed * 7.31) % 1 > this.amount) continue;
      let pick = p.seed * set.total, k = 0; while (k < set.length - 1 && pick > set[k].weight) { pick -= set[k].weight; k++; }
      const S = set[k], tt = S.tints[Math.floor(((p.seed * 13.7) % 1) * S.tints.length)];
      let x = p.x, z = p.z + oz, ry = p.ry, wb = 0, mode = p.mode;
      if (p.walk) {
        const [ax, az, bx, bz] = p.walk, dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, v = 1.2, pause = 1.6, go = len / v, T = 2 * go + 2 * pause;
        const u = (t + p.seed * T) % T; let f, dir;
        if (u < go) { f = u / go; dir = 1; wb = Math.min(1, u / 0.35, (go - u) / 0.35); }
        else if (u < go + pause) { f = 1; dir = -1; }
        else if (u < 2 * go + pause) { const w = u - go - pause; f = 1 - w / go; dir = -1; wb = Math.min(1, w / 0.35, (go - w) / 0.35); }
        else { f = 0; dir = 1; }
        x = ax + dx * f; z = az + dz * f + oz; ry = Math.atan2(-dx * dir, -dz * dir); mode = 0; wb = Math.max(0, wb);
      }
      if (z < -150 || z > 10) continue;
      let mb = 0;
      if (p.greet) {
        const want = z > -18 && z < 2 ? 1 : 0; st.blend[i] += (want - st.blend[i]) * 0.08; mb = st.blend[i]; if (mb > 0.02) mode = p.seed > 0.5 ? MODE.wave : MODE.cheer;
        if (z > -22 && z < 1 && this.near.length < 8) this.near.push({ x, z, f: S.female, id: `${slot}:${i}` });
      }
      else if (mode === MODE.talk || mode === MODE.sit) mb = 1;
      const s = 0.93 + ((p.seed * 5.3) % 1) * 0.14;
      M4.compose(V.set(x, p.y, z), Q.setFromAxisAngle(UP, ry), SC.set(s, s, s));
      if (S.crowd.add(M4, [mode + Math.min(0.999, mb) * 0.9, p.seed * 6.283, wb, S.stride], tt[0], tt[1]) && this.nb < 160) {
        M4.compose(V.set(x, p.y + 0.012, z), Q.identity(), SC.set(s, 1, s)); M4.toArray(this.blob.instanceMatrix.array, this.nb * 16); this.nb++;
      }
    }
  }

  end(dt) {
    this.time += dt;
    for (const s of this.sets.values()) for (const o of s) o.crowd.end();
    const bl = this.blob; bl.count = Math.min(160, this.nb); bl.visible = bl.count > 0;
    if (bl.count) { bl.instanceMatrix.clearUpdateRanges(); bl.instanceMatrix.addUpdateRange(0, bl.count * 16); bl.instanceMatrix.needsUpdate = true; }
  }
}

export { COL };
