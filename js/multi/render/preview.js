import * as THREE from 'three';
import { Builder } from '../../render/builder.js';
import { U } from '../../render/materials.js';
import { prep } from '../../render/atmosphere.js';
import { makeRng } from '../../logic/rng.js';
import { CHUNK, LANE_X, CAR_LEN } from '../../config.js';
import { WORLD_SKINS, WORLD_TRAINS } from '../catalog.js';
import { Backdrop } from './backdrop.js';
import { WORLD_LOADERS } from './fx.js';

// Dunyo kartochkasi uchun 3D ko'rinish: o'yinning o'z renderida kichik sahna — dunyoning osmoni, yo'li, bir bo'lak
// manzarasi, bir nechta to'sig'i, poyezdi va uzoq foni — yugurayotgan qahramon ko'zi bilan suratga olinadi.
// Bir marta yasaladi (sessiya davomida xotirada), keyin hamma geometriya va material bo'shatiladi.

const cache = new Map();
const W = 480, H = 300;

function skyTexture(p) {
  const k = document.createElement('canvas'); k.width = 4; k.height = 256; const c = k.getContext('2d');
  const css = (col) => `#${col.getHexString()}`, g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, css(p.top)); g.addColorStop(0.45, css(p.mid)); g.addColorStop(0.62, css(p.hor)); g.addColorStop(0.68, css(p.fog)); g.addColorStop(1, css(p.fog));
  c.fillStyle = g; c.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Kartochka rasmi (blob URL). renderer — o'yin renderi, mat/shiny — dunyo materiallari */
export async function worldPreview(key, renderer, mat, shiny) {
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const def = (await WORLD_LOADERS[key]()).default, r = makeRng(11);
    const scene = new THREE.Scene(), p = prep(def.sky), trash = [];
    const sky = skyTexture(p); scene.background = sky; trash.push(sky);
    scene.fog = new THREE.Fog(p.fog.clone().convertSRGBToLinear(), p.near * 1.2, p.far * 1.15);
    const sun = new THREE.DirectionalLight(p.sun, p.sunI), hemi = new THREE.HemisphereLight(p.sky, p.gnd, p.hemi);
    sun.position.set(...def.sky.dir).multiplyScalar(50); scene.add(sun, hemi);
    const add = (g, m = mat, z = 0, x = 0) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, 0, z); scene.add(mesh); trash.push(g); return mesh; };
    const build = (fn, ...a) => { const b = new Builder(); const it = fn(b, r, ...a); if (it?.next) for (let s = it.next(); !s.done; s = it.next()); return b.build(); };
    for (let i = 0; i < 3; i++) add(build(def.track, i > 0), mat, i * -CHUNK + 8);
    const scenes = def.scenes.old.concat(def.scenes.city);
    add(build(scenes[(def.first?.[0] ?? 0) % scenes.length]), mat, 8); add(build(scenes[1 % scenes.length]), mat, 8 - CHUNK);
    add(build(def.gate), mat, -46);
    // to'siqlar: chapda poyezd, o'rtada past to'siq, o'ngda yuqori to'siq, uzoqroqda blok
    const M = def.models, S = WORLD_SKINS[key], T = WORLD_TRAINS[key];
    add(build(M[`train:${T.still}:head`]), shiny, -14, LANE_X[0]); add(build(M[`train:${T.still}:car`]), shiny, -14 - CAR_LEN, LANE_X[0]);
    add(build(M[`low:${S.low[0]}`]), mat, -11, LANE_X[1]);
    add(build(M[`high:${S.high[0]}`]), mat, -22, LANE_X[2]);
    add(build(M[`block:${S.block[0]}`]), mat, -34, LANE_X[1]);
    add(build(M[`pick:w:${key}`]), shiny, -6, LANE_X[2]).position.y = 1.3;
    const back = def.backdrop ? new Backdrop(def.backdrop, 3) : null;
    const cam = new THREE.PerspectiveCamera(56, W / H, 0.3, 420); cam.position.set(0.6, 4.6, 7.5); cam.lookAt(0, 1.6, -30);
    if (back) { back.setFade(1); back.update(0, cam); scene.add(back.group); }
    const bend = U.bend.value.clone(); U.bend.value.set(0, -0.0006);
    // ikki barobar katta chizib, keyin kichraytiriladi (qirralar silliq chiqadi)
    const w2 = W * 2, h2 = H * 2, rt = new THREE.WebGLRenderTarget(w2, h2, { type: THREE.UnsignedByteType }), prev = renderer.getRenderTarget();
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(prev);
    const px = new Uint8Array(w2 * h2 * 4); renderer.readRenderTargetPixels(rt, 0, 0, w2, h2, px);
    U.bend.value.copy(bend);
    const big = document.createElement('canvas'); big.width = w2; big.height = h2; const bc = big.getContext('2d'), img = bc.createImageData(w2, h2);
    for (let y = 0; y < h2; y++) img.data.set(px.subarray((h2 - 1 - y) * w2 * 4, (h2 - y) * w2 * 4), y * w2 * 4);   // WebGL pastdan yuqoriga o'qiydi
    bc.putImageData(img, 0, 0);
    const k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, W, H);
    rt.dispose(); back?.dispose(); for (const g of trash) g.dispose();
    const blob = await new Promise((res) => k.toBlob(res, 'image/webp', 0.82));
    return blob ? URL.createObjectURL(blob) : k.toDataURL('image/jpeg', 0.82);
  })();
  cache.set(key, job);
  job.catch(() => cache.delete(key));
  return job;
}
