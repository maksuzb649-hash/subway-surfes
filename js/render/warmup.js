import * as THREE from 'three';
import { HEROES } from '../config.js';
import { heroGeometry } from './characters.js';

/**
 * O'yin boshlanishidan oldin hamma geometriya va shaderlarni videokartaga yuboradi.
 * Shunda yangi joy birinchi marta ko'ringanda o'yin "qotib" qolmaydi.
 */
export async function warmUp(game, step) {
  const { stage, scenery, track, hero, effects, people, ambient } = game, r = stage.renderer, tmp = new THREE.Group();
  // Boshlang'ich viloyat bo'laklari, odamlar, qushlar va zarralar sahnada turgan holda shaderlar tayyorlanadi
  scenery.update(game.run, 0); ambient.update(0.016, 0, 0);
  for (const s of scenery.slots) { s.main.visible = s.bed.visible = true; s.detail.visible = !!s.v?.detail; }
  for (const set of people.sets.values()) for (const o of set) if (!o.crowd.mesh.count) { o.crowd.mesh.count = 1; o.crowd.mesh.visible = true; }
  stage.scene.add(tmp);
  for (const k in track.pools) { const p = track.pools[k]; p.begin(); p.add(0, -500, -100); p.end(); }
  effects.shield.visible = effects.wave.visible = effects.lines.visible = true; effects.spawn({ x: 0, y: -50, z: -20, life: 9 }); effects.update(0.001, { move: 0, hero: { x: 0, y: 0, ground: 0 }, fast: 1, shield: true, blob: 0.3 });
  hero.jet.visible = hero.magnet.visible = true; hero.showAll(true);
  const size = r.getSize(new THREE.Vector2()), ratio = r.getPixelRatio();
  r.setPixelRatio(1); r.setSize(64, 64, false);
  try { await r.compileAsync(stage.scene, stage.camera); } catch { /* eski brauzer: birinchi chizishda tayyorlanadi */ }
  step(0.5); await new Promise((q) => setTimeout(q));
  stage.render();
  for (const h of HEROES) if (!h.model) { hero.toon.mesh.geometry = heroGeometry(h.id); stage.render(); }
  hero.toon.id = ''; hero.id = ''; stage.scene.remove(tmp);
  hero.jet.visible = hero.magnet.visible = false; hero.showAll(false); effects.list.length = 0; effects.shieldU.uA.value = 0; effects.shield.visible = effects.wave.visible = effects.lines.visible = false;
  while (effects.pool.length < 420) effects.pool.push({});
  r.setPixelRatio(ratio); r.setSize(size.x, size.y, false); step(1);
}
