// Aholi modellarini telefon uchun yengillashtirish (assets/residents/*.glb shu skript bilan tayyorlangan).
// Ishlatish (asl NPC_ASSETS papkasi ichida har bir odam o'z papkasida):
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
//   node tools/residents.mjs <NPC_ASSETS papkasi> assets/residents [soddalashtirish ulushi, 0.5]
// Bu paketlar o'yinning o'ziga kerak emas — faqat modellarni qayta tayyorlash uchun.
// Keraksiz kliplar, bir xil rangli materiallar palitraga, chaqiruvlar birlashadi, geometriya soddalashadi,
// kalit kadrlar va atributlar siqiladi, teksturalar kichrayadi.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, palette, weld, simplify, resample, quantize, textureCompress, joinPrimitives } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';

const DROP = new Set(['TurnLeft', 'TurnRight', 'Sit', 'StandUp', 'Run']);
/** Teri bog'langan (skinned) to'rlar ichida bir xil materialli bo'laklarni birlashtiradi (join skinned to'rlarni o'tkazib yuboradi) */
const joinSkinned = () => (doc) => {
  for (const mesh of doc.getRoot().listMeshes()) {
    const groups = new Map();
    for (const p of mesh.listPrimitives()) { const k = p.getMaterial(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
    for (const prims of groups.values()) {
      if (prims.length < 2) continue;
      const joined = joinPrimitives(prims);
      for (const p of prims) { mesh.removePrimitive(p); p.dispose(); }
      mesh.addPrimitive(joined);
    }
  }
};
/** Dam olish holatiga teng, o'zgarmaydigan animatsiya izlarini olib tashlaydi (mixer ularni dam olish holatiga qaytaradi) */
const stripStatic = () => (doc) => {
  let removed = 0;
  for (const anim of doc.getRoot().listAnimations()) for (const ch of anim.listChannels()) {
    const node = ch.getTargetNode(), path = ch.getTargetPath(), smp = ch.getSampler(), out = smp.getOutput();
    if (!node || !['translation', 'rotation', 'scale'].includes(path)) continue;
    const rest = path === 'translation' ? node.getTranslation() : path === 'rotation' ? node.getRotation() : node.getScale();
    const n = out.getCount(), e = []; let same = true;
    for (let i = 0; i < n && same; i++) { out.getElement(i, e); for (let k = 0; k < rest.length; k++) if (Math.abs(e[k] - rest[k]) > 1e-4) { same = false; break; } }
    if (same) { anim.removeChannel(ch); ch.dispose(); if (!smp.listParents().some((p) => p !== anim && p.propertyType === 'AnimationChannel')) { anim.removeSampler(smp); smp.dispose(); } removed++; }
  }
  console.log(`  o'zgarmas izlar olib tashlandi: ${removed}`);
};
/** Burilish izlarini normallashtirilgan int16 ga o'tkazadi (glTF 2.0 ruxsat beradi, three.js o'qiydi) */
const quantizeRotations = () => (doc) => {
  const done = new Set();
  for (const anim of doc.getRoot().listAnimations()) for (const ch of anim.listChannels()) {
    if (ch.getTargetPath() !== 'rotation') continue;
    const out = ch.getSampler().getOutput(); if (done.has(out) || out.getComponentType() !== 5126) continue; done.add(out);
    const src = out.getArray(), q = new Int16Array(src.length);
    for (let i = 0; i < src.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, src[i])) * 32767);
    out.setArray(q).setNormalized(true);
  }
};
const [src, out, ratioArg] = process.argv.slice(2); const RATIO = +(ratioArg || 0.5);
mkdirSync(out, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
const files = [];
for (const d of readdirSync(src)) { try { for (const f of readdirSync(`${src}/${d}`)) if (f.endsWith('.glb')) files.push(`${src}/${d}/${f}`); } catch { /* papka emas */ } }
for (const f of files.sort()) {
  const doc = await io.read(f), root = doc.getRoot();
  for (const a of root.listAnimations()) if (DROP.has(a.getName())) a.dispose();
  const before = root.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0);
  await doc.transform(
    prune(), dedup(),
    palette({ min: 2 }),
    joinSkinned(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: RATIO, error: 0.004, lockBorder: true }),
    resample({ tolerance: 2e-4 }),
    stripStatic(),
    quantizeRotations(),
    textureCompress({ encoder: sharp, resize: [256, 256] }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8, quantizeColor: 8 }),
    prune(), dedup(),
  );
  const prims = root.listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0);
  let tris = 0, verts = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { tris += (p.getIndices()?.getCount() || 0) / 3; verts += p.getAttribute('POSITION').getCount(); }
  const dst = `${out}/${basename(f)}`; await io.write(dst, doc);
  console.log(`${basename(f)}: ${Math.round(statSync(f).size / 1024)}KB -> ${Math.round(statSync(dst).size / 1024)}KB | prims ${before} -> ${prims} | verts ${verts} tris ${tris} | clips ${root.listAnimations().map((a) => a.getName()).join(',')}`);
}
