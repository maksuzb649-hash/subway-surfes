// MULTIDUNYO grafikasi: har bir to'siqning modeli bor (ko'rinmas to'siq bo'lmasin), modellar to'qnashuv qutisiga mos,
// manzara bo'laklari xatosiz va me'yoridan og'ir emas yasaladi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Builder } from '../js/render/builder.js';
import { makeRng } from '../js/logic/rng.js';
import { WORLDS } from '../js/multi/worlds.js';
import { WORLD_SKINS, WORLD_CATALOG, WORLD_TRAINS, WORLD_FX, WORLD_ROLL } from '../js/multi/catalog.js';
import { WORLD_LOADERS } from '../js/multi/render/fx.js';
import { ROOF_Y, CAR_LEN, KINDS } from '../js/config.js';

globalThis.devicePixelRatio ??= 1;
const defs = {};
for (const w of WORLDS) defs[w] = (await WORLD_LOADERS[w]()).default;

function box(fn) {
  const b = new Builder(); fn(b, makeRng(5)); const g = b.build(), p = g.attributes.position.array;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k]; assert.ok(Number.isFinite(v)); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
  const n = p.length / 3; g.dispose();
  return { lo, hi, n };
}

test('har bir dunyo to\'sig\'i, poyezdi, bonusi va qo\'shimcha qismining modeli bor', () => {
  for (const w of WORLDS) {
    const M = defs[w].models, need = [];
    for (const [kind, list] of Object.entries(WORLD_SKINS[w])) for (const s of list) need.push(`${kind}:${s}`);
    for (const [id, c] of Object.entries(WORLD_CATALOG)) if (c.world === w) { need.push(id); const fx = WORLD_FX[id.split(':')[1]]; if (fx?.key2) need.push(fx.key2); }
    for (const t of [WORLD_TRAINS[w].still, WORLD_TRAINS[w].fast]) need.push(`train:${t}:head`, `train:${t}:car`);
    need.push(`pick:w:${w}`);
    const missing = need.filter((k) => !M[k]);
    assert.deepEqual(missing, [], `${w}: modeli yo'q`);
  }
});

test('modellar to\'qnashuv qutisiga mos: balandligi, eni, poyezd tomi', () => {
  for (const w of WORLDS) {
    for (const [key, fn] of Object.entries(defs[w].models)) {
      const { lo, hi, n } = box(fn), [kind, skin] = key.split(':');
      assert.ok(n > 20, `${key}: bo'sh model`);
      const K = KINDS[kind], c = WORLD_CATALOG[key];
      if (kind === 'train') {
        assert.ok(hi[1] > ROOF_Y - 0.3 && hi[1] < ROOF_Y + 1.6, `${key}: tomi ${hi[1].toFixed(2)}`);
        assert.ok(lo[2] > -CAR_LEN - 0.6 && Math.abs(lo[0]) < 1.6 && hi[0] < 1.6, `${key}: o'lchami`);
        continue;
      }
      if (!K || kind === 'deco' || kind === 'pick') continue;
      if (c?.k && WORLD_ROLL[skin]) { assert.ok(Math.abs(hi[1] - WORLD_ROLL[skin]) < 0.25, `${key}: radius ${hi[1].toFixed(2)} ≠ ${WORLD_ROLL[skin]}`); continue; }
      if (c?.beh === 'lower') { assert.ok(lo[0] > -0.4 && hi[0] > 2.0 && hi[0] < 2.6, `${key}: shlagbaum qo'li ${lo[0].toFixed(2)}..${hi[0].toFixed(2)}`); continue; }
      if (c?.beh === 'swing' || c?.beh === 'rotate') continue;      // aylanish nuqtasi koordinata boshida
      const half = Math.max(-lo[0], hi[0]);
      assert.ok(half < K.hw + 0.45, `${key}: eni ${half.toFixed(2)} > ${K.hw}`);
      if (kind === 'low' || kind === 'wideLow') assert.ok(hi[1] > 0.5 && hi[1] < 1.3, `${key}: balandligi ${hi[1].toFixed(2)}`);
      if (kind === 'block') assert.ok(hi[1] > 1.8 && hi[1] < 3.4, `${key}: balandligi ${hi[1].toFixed(2)}`);
      if (kind === 'high' || kind === 'wideHigh' || kind === 'gantry') assert.ok(hi[1] > 2.4 && hi[1] < 3.8, `${key}: balandligi ${hi[1].toFixed(2)}`);
    }
  }
});

test('manzara bo\'laklari, yo\'l, jonli obyektlar va uzoq fon xatosiz yasaladi', async () => {
  const { Backdrop } = await import('../js/multi/render/backdrop.js');
  for (const w of WORLDS) {
    const d = defs[w];
    for (const zone of ['old', 'city', 'park', 'bridge']) {
      const list = d.scenes[zone]; assert.ok(list?.length, `${w}.${zone}`);
      for (const [i, fn] of list.entries()) {
        const b = new Builder(), it = fn(b, makeRng(i * 17 + 3));
        if (it?.next) for (let s = it.next(); !s.done; s = it.next());
        const g = b.build(), n = g.attributes.position.count; g.dispose();
        assert.ok(n > 100 && n < 140000, `${w}.${zone}[${i}]: ${n} ta uch`);
      }
    }
    for (const far of [false, true]) { const b = new Builder(); d.track(b, makeRng(1), far); const g = b.build(); assert.ok(g.attributes.position.count > 100); g.dispose(); }
    for (const sp of d.life) { const b = new Builder(); sp.build(b, makeRng(2)); const g = b.build(); assert.ok(g.attributes.position.count > 10, `${w}: jonli obyekt`); g.dispose(); }
    const bd = new Backdrop(d.backdrop, 1); assert.ok(bd.group.children.length > 0, `${w}: fon`); bd.dispose();
    assert.ok(d.sky && d.gate && d.motes, `${w}: osmon, darvoza, zarralar`);
  }
});
