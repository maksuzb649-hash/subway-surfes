import * as THREE from 'three';
import { VIEW_AHEAD } from '../../config.js';
import { U } from '../../render/materials.js';

// Dunyolar orasidagi portal: yo'l ustidagi katta energiya halqasi, ichida aylanuvchi girdob, atrofida uchqunlar va
// yo'l bo'ylab yorug' halqalar koridori. Ranglar — eski va yangi dunyo ranglari aralashmasi. Hammasi yo'lning
// egilishiga (uBend) moslab chiziladi, shuning uchun uzoqdan ham yo'l ustida turadi. Ekran oqarmaydi va qoraymaydi.

const BEND = `uniform vec2 uBend;
  vec4 bent(vec3 p){ vec4 w = modelMatrix * vec4(p, 1.0); float d = min(0.0, w.z); w.xy += uBend * d * d; return w; }`;

const RING_VS = `${BEND} attribute float aK; varying vec2 vUv; varying float vK; void main(){ vUv = uv; vK = aK; gl_Position = projectionMatrix * viewMatrix * bent(position); }`;
const RING_FS = `uniform vec3 uA, uB; uniform float uFade, uTime; varying vec2 vUv;
  void main(){ float e = 0.5 + 0.5 * sin(vUv.x * 50.0 - uTime * 7.0); vec3 c = mix(uA, uB, 0.5 + 0.5 * sin(vUv.x * 6.2831 + uTime * 0.8));
    c = c * (1.2 + 0.9 * e) + 0.35 * e; float rim = pow(abs(vUv.y - 0.5) * 2.0, 2.0); gl_FragColor = vec4(c * (1.0 - 0.35 * rim), uFade); }`;

const DISC_VS = `${BEND} varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * bent(position); }`;
const DISC_FS = `uniform vec3 uA, uB; uniform float uFade, uTime, uOpen; varying vec2 vUv;
  void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0, a = atan(p.y, p.x);
    float sw = sin(a * 5.0 + r * 14.0 - uTime * 5.0) * 0.5 + 0.5, sw2 = sin(a * 3.0 - r * 9.0 + uTime * 3.2) * 0.5 + 0.5;
    vec3 c = mix(uA, uB, smoothstep(0.1, 1.0, r) * 0.7 + sw2 * 0.3) * (0.55 + sw * 0.9);
    c += vec3(1.0) * smoothstep(0.35, 0.0, r) * 0.55;
    float al = smoothstep(1.0, 0.86, r) * (0.28 + 0.5 * sw) * uOpen;
    gl_FragColor = vec4(c * al, al * uFade); }`;

const SPARK_VS = `${BEND} attribute vec3 aP; uniform float uTime, uR, uPx; varying float vA;
  void main(){ float a = aP.x + uTime * (0.6 + aP.y * 1.4), rr = uR + sin(uTime * 3.0 + aP.z * 9.0) * 0.6 + (aP.y - 0.5) * 1.2;
    vec3 q = vec3(cos(a) * rr, sin(a) * rr, (aP.z - 0.5) * 3.0); vA = 0.5 + 0.5 * sin(uTime * 6.0 + aP.z * 40.0);
    gl_PointSize = (3.0 + aP.y * 5.0) * uPx; gl_Position = projectionMatrix * viewMatrix * bent(q); }`;
const SPARK_FS = `uniform vec3 uA, uB; uniform float uFade; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uFade; gl_FragColor = vec4(mix(uA, uB, vA) * a, a); }`;

/** Koridor halqalarining portalga nisbatan joyi, m (manfiy — portaldan oldin) */
const RINGS = [-30, -20, -10, 12, 24, 36];
const R0 = 6.3, CY = 2.9;

export class PortalFX {
  constructor(scene) {
    const uni = (o = {}) => ({ uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uFade: { value: 0 }, uTime: U.time, uBend: U.bend, ...o });
    this.u = uni(); this.du = uni({ uOpen: { value: 1 } }); this.su = uni({ uR: { value: R0 }, uPx: { value: Math.min(2, devicePixelRatio || 1) } });
    const add = THREE.AdditiveBlending;
    const ring = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false, fog: false });
    const disc = new THREE.ShaderMaterial({ uniforms: this.du, vertexShader: DISC_VS, fragmentShader: DISC_FS, transparent: true, depthWrite: false, fog: false, blending: add, side: THREE.DoubleSide });
    const spark = new THREE.ShaderMaterial({ uniforms: this.su, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, transparent: true, depthWrite: false, fog: false, blending: add });
    this.mats = [ring, disc, spark];

    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const tg = new THREE.TorusGeometry(R0, 0.42, 20, 120); tg.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(tg.attributes.position.count), 1));
    this.ring = new THREE.Mesh(tg, ring); this.ring.position.y = CY; this.ring.frustumCulled = false; this.ring.renderOrder = 80;
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(R0 - 0.25, 72), disc); this.disc.position.y = CY; this.disc.frustumCulled = false; this.disc.renderOrder = 81;
    const n = 160, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([Math.random() * 6.283, Math.random(), Math.random()], i * 3);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('aP', new THREE.BufferAttribute(a, 3)); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.sparks = new THREE.Points(sg, spark); this.sparks.position.y = CY; this.sparks.frustumCulled = false; this.sparks.renderOrder = 82;
    this.group.add(this.ring, this.disc, this.sparks);
    // koridor: yupqa halqalar (bitta geometriya, har biri o'z joyida)
    const cg = new THREE.TorusGeometry(R0 + 0.6, 0.12, 8, 96); cg.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(cg.attributes.position.count), 1));
    this.rings = RINGS.map(() => { const m = new THREE.Mesh(cg, ring.clone()); m.material.uniforms = uni(); m.position.y = CY; m.frustumCulled = false; m.renderOrder = 79; this.group.add(m); this.mats.push(m.material); return m; });
    this.near = 0;                  // o'yinchi portal ichida: 0..1 (ekran nuri va kamera uchun)
  }

  /** at — portal masofasi (yo'q bo'lsa null), s — o'yinchi, A/B — ranglar */
  update(dt, at, s, A, B) {
    if (at == null) { this.group.visible = false; this.near = 0; return; }
    const d = at - s;                                    // portalgacha qolgan masofa
    const vis = d < VIEW_AHEAD + 30 && d > -50;
    this.group.visible = vis; if (!vis) { this.near = 0; return; }
    const fade = Math.min(1, (VIEW_AHEAD + 30 - d) / 70) * (d < -6 ? Math.max(0, 1 + (d + 6) / 30) : 1);
    for (const u of [this.u, this.du, this.su]) { u.uA.value.set(A); u.uB.value.set(B); u.uFade.value = fade; }
    this.du.uOpen.value = 0.6 + 0.4 * Math.min(1, Math.max(0, (120 - d) / 80));
    const z = -d;
    this.ring.position.z = this.disc.position.z = this.sparks.position.z = z;
    this.ring.rotation.z += dt * 0.35; this.disc.rotation.z -= dt * 0.9;
    for (const [i, m] of this.rings.entries()) {
      const off = RINGS[i], dz = d + off, f = fade * Math.max(0, 1 - Math.abs(off) / 48) * (dz > -4 ? 1 : Math.max(0, 1 + (dz + 4) / 10));
      m.position.z = -dz; m.rotation.z = (i % 2 ? 1 : -1) * (U.time.value * 0.4 + i);
      const u = m.material.uniforms; u.uA.value.set(i < 3 ? A : B); u.uB.value.set(i < 3 ? B : A); u.uFade.value = f * 0.85;
    }
    this.near = Math.max(0, 1 - Math.abs(d) / 26);
  }

  dispose() { this.group.removeFromParent(); this.group.traverse((o) => o.geometry?.dispose()); for (const m of this.mats) m.dispose(); }
}
