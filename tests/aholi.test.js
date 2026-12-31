import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CAST, LOAD_ORDER, cast, walkAt, voiceRole, hash } from '../js/logic/aholi.js';
import { ROLES } from '../js/logic/voices.js';

// Aholi: har bir joyga mos personaj va ish; modellar, kliplar va ovoz rollari bir-biriga mos.

const index = JSON.parse(readFileSync(new URL('../assets/models/aholi/index.json', import.meta.url)));
const spot = (o) => ({ x: 6.5, y: 0.32, z: -10, ry: 0, mode: 0, walk: null, greet: false, role: null, grp: -1, kind: null, seed: 0.37, ...o });

test('aholi: 15 personaj, har birining GLB fayli va ro\'yxati bor, ovoz roli mavjud', () => {
  assert.equal(Object.keys(CAST).length, 15);
  assert.deepEqual([...LOAD_ORDER].sort(), Object.keys(CAST).sort());
  for (const id of LOAD_ORDER) {
    assert.ok(existsSync(new URL(`../assets/models/aholi/${id}.glb`, import.meta.url)), `${id}.glb`);
    assert.ok(index[id]?.clips?.Idle && index[id].clips.Walk, `${id}: Idle va Walk`);
    for (const s of ['city', 'village']) assert.ok(ROLES[voiceRole(id, s)], `${id}: ${s} ovoz roli`);
  }
});

test('aholi: joyga qarab ish — skameykada o\'tiradi, rastada sotadi, davrada gaplashadi, dalada ishlaydi', () => {
  for (let i = 0; i < 300; i++) {
    const seed = (i * 0.6180339) % 1;
    for (const setting of ['city', 'village']) {
      const sit = cast(spot({ mode: 4, seed }), setting);
      assert.equal(sit.act, 'sit'); assert.ok(index[sit.id].clips.SitIdle, `${sit.id} o'tira oladi`);
      const sell = cast(spot({ role: 'seller', kind: 'bread', seed }), setting);
      if (sell) { assert.equal(sell.act, 'sell'); assert.ok(sell.clips.some(([n]) => index[sell.id].clips[n])); }
      const w = cast(spot({ mode: 1, walk: [6, -5, 6, -15], seed }), setting);
      assert.ok(w.walk && index[w.id].clips[w.gait === 'Walk' ? 'Walk' : w.gait]?.[2] > 0, `${w.id}: ${w.gait} tezligi`);
      const f = cast(spot({ y: -0.45, x: 12, seed }), setting);
      assert.ok(['farm', 'play'].includes(f.act));
      for (const c of [sit, sell, w, f].filter(Boolean)) {
        assert.ok(CAST[c.id], c.id);
        assert.ok(c.clips.some(([n]) => index[c.id].clips[n]), `${c.id}/${c.act}: kamida bitta klip bor`);
      }
    }
  }
});

test('aholi: bitta suhbat davrasidagilar bir toifa (buvilar, yoshlar yoki bobolar), tanlov barqaror', () => {
  for (let g = 1; g < 60; g++) {
    const acts = new Set();
    for (let k = 0; k < 4; k++) acts.add(cast(spot({ role: 'talk', grp: g, seed: hash(g, k) }), 'village').act);
    assert.equal(acts.size, 1, `davra ${g}: ${[...acts]}`);
  }
  const a = cast(spot({ seed: 0.123 }), 'city'), b = cast(spot({ seed: 0.123 }), 'city');
  assert.deepEqual(a, b);
});

test('aholi: yuruvchi faqat o\'z yo\'lagida borib-keladi va yo\'nalishiga qaraydi', () => {
  const w = [6.2, -4, 6.2, -16];
  for (let t = 0; t < 60; t += 0.37) {
    const p = walkAt(w, 1.1, t, 0.4);
    assert.equal(p.x, 6.2); assert.ok(p.z <= -4 + 1e-9 && p.z >= -16 - 1e-9);
  }
  const a = walkAt(w, 1.1, 1, 0), b = walkAt(w, 1.1, 1.5, 0);
  assert.ok(b.z < a.z && Math.abs(a.ry - Math.PI) < 1e-9, 'oldinga (−z) yuradi va o\'sha tomonga qaraydi');
});
