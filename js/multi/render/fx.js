import { Builder } from '../../render/builder.js';
import { makeRng } from '../../logic/rng.js';
import { WORLDS, WORLD_META, BLEND } from '../worlds.js';
import { Backdrop } from './backdrop.js';
import { Life } from './life.js';
import { PortalFX } from './portal.js';

// MULTIDUNYO grafikasi: dunyolar manbai (Scenery uchun) va har kadrdagi qo'shimchalar — uzoq fon, jonli obyektlar, portal.
// Dunyo kerak bo'lishidan ancha oldin (oldingi dunyo paytida) kadrlar orasida bo'lib-bo'lib yasaladi; keraksiz bo'lganda
// hamma geometriya, material va havzalar xotiradan chiqariladi.

export const WORLD_LOADERS = {
  galaktika: () => import('./worlds/galaktika.js'),
  osmon: () => import('./worlds/osmon.js'),
  lava: () => import('./worlds/lava.js'),
  muz: () => import('./worlds/muz.js'),
  kelajak: () => import('./worlds/kelajak.js'),
  suvosti: () => import('./worlds/suvosti.js'),
  begona: () => import('./worlds/begona.js'),
  saturn: () => import('./worlds/saturn.js'),
  portal: () => import('./worlds/portal.js'),
  sehrli: () => import('./worlds/sehrli.js'),
};

const build = (fn, r, ...a) => { const b = new Builder(); fn(b, r, ...a); return b.build(); };

/** Scenery manbai: dunyo bo'laklari + to'siq modellari, yo'l to'shamasi, uzoq fon va jonli obyektlar */
export const MULTI_SRC = {
  name: 'multi', keys: WORLDS, loaders: WORLD_LOADERS, blend: [BLEND.before, BLEND.after],
  * extra(kit, def, scenery) {
    const r = makeRng(kit.i * 97 + 13);
    kit.models = {};
    for (const [key, fn] of Object.entries(def.models || {})) { kit.models[key] = build(fn, r); yield; }
    if (def.track) { kit.bed = [build(def.track, r, false), build(def.track, r, true)]; yield; }
    kit.backdrop = def.backdrop ? new Backdrop(def.backdrop, kit.i + 1) : null; yield;
    kit.lifeSpecs = []; for (const sp of def.life || []) { kit.lifeSpecs.push({ ...sp, geo: build(sp.build, r) }); yield; }
    scenery.fx?.attach(kit);
  },
  drop(kit, scenery) {
    scenery.fx?.detach(kit);
    if (!scenery.fx) { for (const g of Object.values(kit.models || {})) g.dispose(); kit.backdrop?.dispose(); for (const sp of kit.lifeSpecs || []) sp.geo.dispose(); }
    for (const g of kit.bed || []) g.dispose();
  },
};

export class MultiFX {
  constructor(stage, track, material) {
    this.stage = stage; this.track = track;
    this.life = new Life(stage.scene, material, makeRng(7));
    this.portal = new PortalFX(stage.scene);
    this.kits = new Set();
  }

  attach(kit) {
    for (const [k, g] of Object.entries(kit.models || {})) this.track.addPool(k, g);
    if (kit.backdrop) { kit.backdrop.setFade(0); this.stage.scene.add(kit.backdrop.group); }
    if (kit.lifeSpecs?.length) this.life.add(kit.key, kit.lifeSpecs);
    this.kits.add(kit);
  }

  detach(kit) {
    for (const k of Object.keys(kit.models || {})) this.track.dropPool(k);
    kit.backdrop?.dispose(); this.life.drop(kit.key); this.kits.delete(kit);
  }

  setMaterial(m) { this.life.setMaterial(m); }

  /** Shaderlarni oldindan tayyorlash uchun: hamma qism bir lahzaga ko'rinadigan qilinadi (yuklanish ekrani ortida) */
  warm(on) {
    for (const kit of this.kits) kit.backdrop?.setFade(on ? 0.01 : 0);
    this.portal.group.visible = on;
  }

  hide() { for (const kit of this.kits) kit.backdrop?.setFade(0); this.life.hide(); this.portal.update(0, null, 0); }

  /** bl — Scenery.blend natijasi (A, B dunyolar va aralashish ulushi w) */
  update(dt, run, bl, cam) {
    if (run.mode !== 'multi') { this.hide(); return; }
    for (const kit of this.kits) {
      const f = kit === bl.A ? 1 - (bl.B ? bl.w : 0) : kit === bl.B ? bl.w : 0;
      kit.backdrop?.setFade(f); if (f > 0.002) kit.backdrop.update(dt, cam);
    }
    this.life.update(dt, run);
    const R = run.regions, k = R.at(run.s), next = R.start(k + 1), prev = k > 0 ? R.start(k) : null;
    let at = null, A = '#ffffff', B = '#ffffff';
    if (prev != null && run.s - prev < 50) { at = prev; A = WORLD_META[R.key(k - 1)].accent; B = WORLD_META[R.key(k)].accent; }
    else if (next != null) { at = next; A = WORLD_META[R.key(k)].accent; B = WORLD_META[R.key(k + 1)].accent; }
    this.portal.update(dt, at, run.s, A, B);
  }
}
