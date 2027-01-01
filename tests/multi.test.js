// MULTIDUNYO mantig'i: aniq 2 daqiqa, dunyolar tartibi, portal oldida bo'sh yo'l, har dunyoning o'z to'siqlari.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Run } from '../js/logic/run.js';
import { makeRng } from '../js/logic/rng.js';
import { Bot } from './bot.js';
import { WORLDS, WORLD_SEC, WorldClock, PORTAL, WORLD_META, MULTI_ZONES } from '../js/multi/worlds.js';
import { WORLD_SKINS, WORLD_CATALOG, WORLD_TRAINS } from '../js/multi/catalog.js';
import { KINDS } from '../js/config.js';
import { catalog } from '../js/logic/obstacles.js';

const DT = 1 / 60;
const drive = (run, bot, until, on) => { while (!run.over && until(run)) { bot.tick(DT); run.step(DT); on?.(run); run.events.length = 0; } };

test('dunyolar soati: har bir portal o\'yin soati bo\'yicha aynan 120 soniyada', () => {
  const c = new WorldClock(0, true); c.plan(60000);
  assert.ok(c.bounds.length > 12, `${c.bounds.length}`);
  for (let k = 1; k < c.bounds.length; k++) assert.ok(Math.abs(c.eta(c.bounds[k]) - k * WORLD_SEC) < 0.01, `${k}: ${c.eta(c.bounds[k])}`);
  assert.deepEqual([0, 1, 9, 10, 11].map((k) => c.key(k)), ['galaktika', 'osmon', 'sehrli', 'galaktika', 'osmon'], '10-dunyodan keyin yana birinchisi');
  const one = new WorldClock(4, false); one.plan(60000);
  assert.deepEqual(one.bounds, [0], 'bitta dunyo tanlansa — portal yo\'q');
  assert.equal(one.key(one.at(50000)), 'kelajak');
});

test('AVTOSAYOHAT: Galaktika → Osmon shahri → Lava, har biri 2 daqiqa, portal zonasida to\'siq yo\'q', () => {
  const run = new Run({ seed: 21, multi: { world: 0, auto: true } }); run.player.noDouble = true;
  const bot = new Bot(run, makeRng(4)), cross = [], next = [], bad = [];
  assert.equal(run.regions.key(0), 'galaktika');
  drive(run, bot, (r) => r.time < 2 * WORLD_SEC + 8, (r) => {
    for (const e of r.events) { if (e.type === 'region') cross.push({ key: e.key, t: r.time }); if (e.type === 'regionNext') next.push(e.key); }
    for (const o of r.track.obs) if (r.regions.portalAt(o.s0) || r.regions.portalAt(o.s1)) bad.push(`${o.kind}:${o.skin}@${Math.round(o.s0)}`);
  });
  assert.ok(!run.over, JSON.stringify(run.crash));
  assert.deepEqual(cross.map((e) => e.key), ['osmon', 'lava']);
  assert.deepEqual(next, ['osmon', 'lava'], 'portal yaqinlashganda oldindan xabar');
  for (const [i, e] of cross.entries()) assert.ok(Math.abs(e.t - (i + 1) * WORLD_SEC) < 0.6, `${e.key}: ${e.t.toFixed(2)} s`);
  assert.deepEqual([...new Set(bad)], [], 'portal atrofida to\'siq yo\'q');
});

test('har dunyo faqat o\'z to\'siqlari, poyezdlari va bonus modelidan foydalanadi, yo\'l o\'tib bo\'ladigan', () => {
  for (const [i, w] of WORLDS.entries()) {
    const run = new Run({ seed: 100 + i * 17, multi: { world: i, auto: false } }); run.player.noDouble = true;
    const bot = new Bot(run, makeRng(i + 1)), seen = new Set(), wrong = new Set(), sigs = [];
    drive(run, bot, (r) => r.s < 3200, (r) => {
      for (const o of r.track.obs) {
        if (seen.has(o.id)) continue; seen.add(o.id);
        const own = o.kind === 'train' ? [WORLD_TRAINS[w].still, WORLD_TRAINS[w].fast].includes(o.skin)
          : WORLD_SKINS[w][o.kind]?.includes(o.skin) || WORLD_CATALOG[`${o.kind}:${o.skin}`]?.world === w;
        if (!own) wrong.add(`${o.kind}:${o.skin}`);
        if (o.beh) assert.equal(catalog(o.kind, o.skin).beh, o.beh);
      }
      for (const p of r.track.picks) if (p.type === WORLD_META[w].bonus) sigs.push(p.w);
    });
    assert.ok(!run.over, `${w}: ${Math.round(run.s)} m da ${JSON.stringify(run.crash)}`);
    assert.deepEqual([...wrong], [], `${w}: boshqa dunyoning to'sig'i`);
    assert.ok(seen.size > 40, `${w}: ${seen.size} ta to'siq`);
    const gen = new Run({ seed: 7 + i, multi: { world: i, auto: false } }); gen.track.ensure(9000);
    const all = gen.track.picks, own = all.filter((p) => p.type === WORLD_META[w].bonus);
    assert.ok(own.length >= 2 && own.every((p) => p.w === w), `${w}: maxsus bonus ${own.length} / ${all.length}`);
    assert.ok(sigs.every((x) => x === w));
  }
});

test('katalog to\'liq: har dunyoda har bir to\'siq turi, harakatlanadigan va dumalab keladigan to\'siqlar bor', () => {
  const need = ['low', 'high', 'mid', 'block', 'cart', 'pit', 'log', 'wideLow', 'wideHigh', 'gantry', 'ramp'];
  const all = new Set();
  for (const w of WORLDS) {
    for (const k of need) assert.ok(WORLD_SKINS[w][k]?.length, `${w}.${k}`);
    const own = Object.entries(WORLD_CATALOG).filter(([, c]) => c.world === w);
    assert.ok(own.filter(([, c]) => c.beh).length >= 2, `${w}: harakatlanadigan`);
    assert.ok(own.some(([, c]) => c.k), `${w}: dumalab keladigan`);
    for (const [id, c] of own) { assert.ok(KINDS[c.kind], id); assert.equal(id.split(':')[0], c.kind); }
    for (const list of Object.values(WORLD_SKINS[w])) for (const s of list) { assert.ok(!all.has(s), `takror: ${s}`); all.add(s); }
  }
  assert.ok(!MULTI_ZONES.at(1e6).biome.includes('metro'));
  assert.equal(PORTAL.before + PORTAL.after > 60, true);
});

test('asosiy o\'yin o\'zgarmadi: viloyatlar soati va to\'siqlar', () => {
  const run = new Run({ seed: 9 });
  assert.equal(run.mode, 'classic'); assert.equal(run.regions.key(0), 'samarqand');
  assert.equal(run.track.multi, null); assert.equal(run.track.portals, undefined);
});
