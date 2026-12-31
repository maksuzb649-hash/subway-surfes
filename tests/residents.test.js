import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARS, RES_DIR, cast, clipFor, voiceRole, castFor, seatOffset, speedOf } from '../js/logic/residents.js';
import { ROLES, SETTING } from '../js/logic/voices.js';
import { REGIONS } from '../js/logic/regions.js';
import { freeSpots, triBox, Solid } from '../js/logic/spots.js';

// Aholi: 15 ta 3D odam, har joyga mos odam va ish, kerakli animatsiyalar fayllarda borligi,
// joylar narsalar ichida qolmasligi va yugurish yo'laklariga chiqmasligi.

/** GLB faylidagi animatsiya nomlari (JSON bo'lagidan) */
function clipsOf(file) {
  const buf = readFileSync(new URL(`../${RES_DIR}/${file}`, import.meta.url));
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', `${file}: GLB emas`);
  const len = buf.readUInt32LE(12), json = JSON.parse(buf.toString('utf8', 20, 20 + len));
  return new Set((json.animations || []).map((a) => a.name));
}

test('aholi: 15 ta odam, har birining fayli bor va kerakli animatsiyalari ichida', () => {
  assert.equal(Object.keys(CHARS).length, 15);
  for (const [k, c] of Object.entries(CHARS)) {
    const have = clipsOf(c.file), need = ['Idle', 'Walk', 'Talk', 'LookAround', ...c.idles, ...c.greet, ...(c.play || [])];
    if (c.work) need.push(c.work);
    if (c.carry) need.push(c.carry[0]);
    if (c.sit) need.push('SitIdle');
    for (const n of need) assert.ok(have.has(n), `${k}: "${n}" animatsiyasi yo'q`);
    assert.ok(c.H > 1 && c.H < 2 && c.walk > 0.3 && c.walk < 1.6, `${k}: bo'yi va qadami`);
    assert.ok(c.g === 'm' || c.g === 'f');
  }
});

test('aholi: har ishga mos odam tayinlanadi — o\'rindiqda o\'tira oladigan, dalada dehqon, rastada sotuvchi, qurilishda quruvchi', () => {
  for (const key of REGIONS) {
    const village = SETTING[key] === 'village';
    for (let n = 0; n < 300; n++) {
      const seed = (n * 0.6180339) % 1;
      const sit = cast({ act: 'sit', seed }, key); if (sit) { assert.ok(CHARS[sit.who].sit, `${key}: ${sit.who} o'tira olmaydi`); assert.equal(sit.act, 'sit'); }
      const farm = cast({ act: 'farm', seed }, key); assert.equal(farm.who, 'farmer');
      const vend = cast({ act: 'vend', seed, goods: n % 2 ? 'bread' : 'fruit' }, key);
      if (vend) assert.ok(vend.who === 'shopkeeper' || (vend.who === 'chef' && n % 2), `${key}: ${vend.who} sotuvchi emas`);
      assert.equal(cast({ act: 'build', seed }, key).who, 'worker');
      assert.equal(cast({ act: 'carry', seed, walk: [0, 0, 0, -5] }, key).who, village ? 'farmer' : 'worker');
      const play = cast({ act: 'play', seed }, key); assert.ok(CHARS[play.who].kid, `${key}: ${play.who} bola emas`);
      const walk = cast({ walk: [6, 0, 6, -8], mode: 1, seed }, key); assert.equal(walk.act, 'walk');
      assert.ok(voiceRole(walk.who, key) in ROLES, `${key}: ${walk.who} ovoz roli`);
    }
  }
});

test('aholi: suhbat guruhida hamma bir turdagi odamlar (buvilar, yoshlar, oqsoqollar yoki bolalar), har biri o\'z navbatida gapiradi', () => {
  for (const key of ['samarqand', 'sirdaryo']) {
    for (let g = 0; g < 60; g++) {
      const m = [0, 1, 2].map((idx) => cast({ act: 'chat', group: g * 7 + 1, idx, seed: (idx * 0.37 + g * 0.11) % 1 }, key));
      const kids = m.map((c) => CHARS[c.who].kid);
      assert.ok(kids.every((x) => x) || kids.every((x) => !x), `${key}: guruh ${g} aralash`);
      if (!kids[0]) {
        // kimdir gapiradi, qolganlari tinglaydi (Talk navbat bilan)
        const talking = new Set();
        for (let t = 0; t < 30; t += 0.5) m.forEach((c, i) => { if (clipFor(c, c.who, t, 0.3) === 'Talk') talking.add(i); });
        assert.equal(talking.size, 3, `${key}: guruhda hamma navbat bilan gapirmaydi`);
      }
    }
  }
});

test('aholi: kliplar — o\'tirgan o\'tiradi, yuruvchi yuradi, dehqon ketmon chopadi, yaqinlashganda salom beradi', () => {
  const t = 3.2, u = 0.4;
  assert.equal(clipFor({ act: 'sit' }, 'elderMan', t, u), 'SitIdle');
  assert.equal(clipFor({ act: 'walk' }, 'villageMan', t, u, { moving: true }), 'Walk');
  assert.equal(clipFor({ act: 'walk' }, 'villageMan', t, u, { moving: false }), 'Idle');
  assert.equal(clipFor({ act: 'farm' }, 'farmer', t, u), 'Special_HoeWork');
  assert.equal(clipFor({ act: 'build' }, 'worker', t, u), 'Special_Hammer');
  assert.equal(clipFor({ act: 'carry' }, 'worker', t, u, { moving: true }), 'Special_CarryBox');
  assert.equal(clipFor({ act: 'chef' }, 'chef', t, u), 'Special_StirPlov');
  assert.equal(clipFor({ act: 'stand' }, 'elderMan', t, u, { near: true, greet: true }), 'Greet_HandOnHeart');
  assert.equal(clipFor({ act: 'vend' }, 'shopkeeper', t, u, { near: true, greet: true }), 'Greet_HandOnHeart');
  assert.ok(CHARS.police.greet.includes(clipFor({ act: 'stand' }, 'police', t, u, { near: true, greet: true })));
  assert.equal(speedOf({ act: 'carry' }, 'farmer'), CHARS.farmer.carry[1]);
  const o = seatOffset(1.7); assert.ok(o.down > 0.3 && o.down < 0.4 && o.ahead > 0.25 && o.ahead < 0.35);
  for (const key of REGIONS) { const set = castFor(key); assert.ok(set.length >= 10 && set.every((k) => CHARS[k]), key); }
});

test('joylar: narsa ichida, havoda yoki yo\'lakda turgan odam olib tashlanadi; to\'silgan yo\'l qisqaradi; yon tomonga suriladi', () => {
  assert.equal(triBox([0, 1, 0], [0.2, 0.6, 0.2], [-1, 1, -1, 1, 1, -1, 0, 1, 1]), true);
  assert.equal(triBox([0, 1, 0], [0.2, 0.6, 0.2], [0.3, 0, -1, 0.3, 3, -1, 0.3, 0, 1]), false);
  const quad = (x0, x1, z0, z1, y) => ({ p: new Float32Array([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1]), i: [0, 1, 2, 0, 2, 3] });
  const pole = (x, z, s, h) => {
    const v = [[-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s], [-s, h, -s], [s, h, -s], [s, h, s], [-s, h, s]], p = [], i = [];
    for (const q of v) p.push(q[0] + x, q[1], q[2] + z);
    for (const [a, b, c, d] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]) i.push(a, b, c, a, c, d);
    return { p: new Float32Array(p), i };
  };
  const ground = quad(5, 20, -20, 2, 0.32), world = [ground, pole(8, -5, 0.15, 4), pole(11, -12, 0.15, 4)];
  const out = freeSpots([
    { x: 7, y: 0.32, z: -2, ry: 0 },                     // bo'sh joy — o'zgarmay qoladi
    { x: 8.05, y: 0.32, z: -5, ry: 0 },                  // ustun ichida — yonga (qarab turgan tomoniga ko'ndalang) suriladi
    { x: 7, y: 0, z: -9, ry: 0 },                        // sathi noto'g'ri — yo'lka ustiga ko'tariladi
    { x: 30, y: 0.32, z: -2, ry: 0 },                    // ostida yer yo'q — olib tashlanadi
    { x: 7.1, y: 0.32, z: -2.05, ry: Math.PI / 2 },      // birinchisining ustiga tushadi — nari suriladi
    { x: 6, y: 0.32, z: -12, walk: [6, -12, 15, -12], mode: 1 }, // ustunga uriladi — yo'li qisqaradi
    { x: 6, y: 0.32, z: -5.1, walk: [6, -5.1, 12, -5.1], mode: 1 }, // darrov uriladi — joyida turadi
    { x: 9, y: 0.6, z: -5, act: 'sit' },                 // o'rindiq — tekshirilmaydi
  ], world);
  assert.equal(out.length, 7);
  assert.deepEqual([out[0].x, out[0].y, out[0].z], [7, 0.32, -2]);
  assert.ok(Math.abs(out[1].x - 8) > 0.3 && out[1].z === -5, `ustundagi odam surilmadi: ${out[1].x}`);
  assert.ok(Math.abs(out[2].y - 0.32) < 1e-6);
  const still = out.filter((p) => !p.walk && p.act !== 'sit');
  for (const a of still) for (const b of still) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 0.6, 'ikki odam bir joyda');
  const w = out.find((p) => p.walk); assert.ok(w && w.walk[2] > 10 && w.walk[2] < 10.7, `yo'l: ${w?.walk}`);
  assert.ok(out.some((p) => !p.walk && p.z === -5.1 && p.act === null), 'qisqa qolgan yo\'l: joyida turishi kerak');
  assert.ok(out.some((p) => p.act === 'sit'));
  // yo'laklar yonida: surish odamni |x| < 5,1 ga chiqarmaydi
  const lane = freeSpots([{ x: 5.2, y: 0.32, z: -5, ry: Math.PI / 2 }], [quad(0, 20, -20, 2, 0.32), pole(5.2, -5, 0.3, 4)]);
  for (const p of lane) assert.ok(Math.abs(p.x) >= 5.1);
  // Solid: bo'sh joy va yer sathi
  const S = new Solid(world);
  assert.ok(Math.abs(S.floor(10, -10, -1, 1) - 0.32) < 1e-6);
  assert.equal(S.floor(30, -10, -1, 1), null);
  assert.equal(S.hits([8, 1, -5], [0.3, 0.5, 0.3]), true);
  assert.equal(S.hits([12, 1, -12], [0.5, 0.5, 0.5]), false);
});
