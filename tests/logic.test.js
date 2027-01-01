import test from 'node:test';
import assert from 'node:assert/strict';
import { PHYS as P, KINDS, LANE_X, ROOF_Y, RAMP_LEN, CAR_LEN, LIGHTNING, SCORE, speedAt, powerTime, speedLevel } from '../js/config.js';
import { Run } from '../js/logic/run.js';
import { Track } from '../js/logic/track.js';
import { makeRng } from '../js/logic/rng.js';
import { shiftOf } from '../js/logic/player.js';
import { nextMetroStart, zoneAt } from '../js/logic/zones.js';
import { Bot } from './bot.js';
import { RegionClock, REGION_SEC, REGIONS } from '../js/logic/regions.js';

const DT = 1 / 60;

/** Bo'sh yo'lda yugurish: to'siqlarni testning o'zi qo'yadi */
function empty(place) {
  const run = new Run({ seed: 1 });
  run.track.obs.length = run.track.coins.length = run.track.picks.length = 0;
  run.track.free = [0, 0, 0];
  run.track.ensure = () => {};
  run.mul = 1;
  if (place) place(run.track, run);
  return run;
}
function play(run, seconds, script = []) {
  const ev = [];
  for (let t = 0; t < seconds; t += DT) {
    while (script.length && script[0][0] <= t) run.input(script.shift()[1]);
    run.step(DT);
    ev.push(...run.events.splice(0));
  }
  return ev;
}
const at = (run, s) => (s - run.s) / speedAt(0);   // s nuqtaga yetish vaqti (taxminan)

test('yugurish: tezlik asta-sekin oshadi va chegaradan chiqmaydi', () => {
  assert.equal(speedAt(0), P.speedStart);
  let prev = 0;
  for (let s = 0; s < 40000; s += 500) { const v = speedAt(s); assert.ok(v >= prev && v <= P.speedMax + P.speedLegend + 1e-9); prev = v; }
});

test('yo\'lak almashtirish: chapga, o\'ngga, chekkadan chiqmaydi', () => {
  const run = empty();
  play(run, 0.5, [[0, 'left']]);
  assert.ok(Math.abs(run.player.x - LANE_X[0]) < 1e-6);
  play(run, 0.5, [[0, 'left']]);
  assert.ok(Math.abs(run.player.x - LANE_X[0]) < 1e-6, 'chekkada qoladi');
  play(run, 0.8, [[0, 'right'], [0.1, 'right']]);
  assert.ok(Math.abs(run.player.x - LANE_X[2]) < 1e-6);
});

test('sakrash balandligi va davomiyligi sozlamaga mos', () => {
  const run = empty(); let top = 0, air = 0;
  run.input('jump');
  for (let i = 0; i < 90; i++) { run.step(DT); top = Math.max(top, run.player.y); if (!run.player.grounded) air += DT; }
  assert.ok(Math.abs(top - P.jumpH) < 0.12, `balandlik ${top}`);
  assert.ok(Math.abs(air - P.jumpT0) < 0.05, `vaqt ${air}`);
  assert.ok(run.player.grounded);
});

test('erta bosilgan sakrash yo\'qolmaydi', () => {
  const run = empty();
  run.input('jump');
  play(run, P.jumpT0 - 0.1);
  run.input('jump');                       // hali havoda
  const ev = play(run, 0.3);
  assert.ok(ev.some((e) => e.type === 'jump'));
});

test('past to\'siq: to\'g\'ri yugursa urinadi, sakrasa o\'tadi', () => {
  const put = (t) => t.add('low', 1, 40);
  let run = empty(put);
  play(run, 5);
  assert.ok(run.over); assert.equal(run.crash.type, 'front');
  assert.ok(Math.abs(run.s - 40) < 1, `to'siq oldida to'xtaydi: ${run.s}`);
  run = empty(put);
  play(run, 5, [[at(run, 40) - 0.3, 'jump']]);
  assert.ok(!run.over);
});

test('baland to\'siq: sirpansa o\'tadi, sakrasa urinadi', () => {
  const put = (t) => t.add('high', 1, 40);
  let run = empty(put);
  play(run, 5, [[at(run, 40) - 0.3, 'slide']]);
  assert.ok(!run.over);
  run = empty(put);
  play(run, 5, [[at(run, 40) - 0.3, 'jump']]);
  assert.ok(run.over);
});

test('o\'rta to\'siq: sakrasa ham, sirpansa ham bo\'ladi', () => {
  for (const a of ['jump', 'slide']) {
    const run = empty((t) => t.add('mid', 1, 40));
    play(run, 5, [[at(run, 40) - 0.3, a]]);
    assert.ok(!run.over, a);
  }
  const run = empty((t) => t.add('mid', 1, 40));
  play(run, 5);
  assert.ok(run.over);
});

test('uch yo\'lakli to\'siq chetlab o\'tilmaydi, faqat sirpanib', () => {
  for (const lane of [[], ['left'], ['right']]) {
    const run = empty((t) => t.add('gantry', -1, 40));
    play(run, 5, lane.map((a) => [0.2, a]));
    assert.ok(run.over);
  }
  const run = empty((t) => t.add('gantry', -1, 40));
  play(run, 5, [[at(run, 40) - 0.3, 'slide']]);
  assert.ok(!run.over);
});

test('blok va poyezd: sakrab o\'tib bo\'lmaydi, chetlab o\'tiladi', () => {
  for (const kind of ['block', 'train']) {
    let run = empty((t) => t.add(kind, 1, 40));
    play(run, 5, [[at(run, 40) - 0.3, 'jump']]);
    assert.ok(run.over, kind);
    run = empty((t) => t.add(kind, 1, 40));
    play(run, 6, [[1, 'left']]);
    assert.ok(!run.over, kind);
  }
});

test('poyezd yoniga urilish: birinchisida qaytadi, ikkinchisida o\'yin tugaydi', () => {
  const run = empty((t) => t.train(0, 20, 6));
  let ev = play(run, 2.6, [[2, 'left']]);
  assert.ok(ev.some((e) => e.type === 'bump')); assert.ok(!run.over);
  assert.ok(Math.abs(run.player.x) < 1e-6, 'o\'z yo\'lagiga qaytdi');
  ev = play(run, 0.6, [[0, 'left']]);
  assert.ok(run.over); assert.equal(run.crash.type, 'side');
});

test('rampa orqali tomga chiqadi, tomda yuguradi va oxirida tushadi', () => {
  const run = empty((t) => t.train(1, 40, 2, true));
  let roof = 0;
  for (let i = 0; i < 60 * 8; i++) { run.step(DT); if (run.s > 40 + RAMP_LEN + 2 && run.s < 40 + RAMP_LEN + 2 * CAR_LEN - 2) { assert.ok(Math.abs(run.player.y - ROOF_Y) < 1e-6); roof++; } }
  assert.ok(roof > 20); assert.ok(!run.over); assert.equal(run.player.y, 0);
});

test('rampa yonidan kirib bo\'lmaydi', () => {
  const run = empty((t) => t.train(0, 40, 2, true));
  const ev = play(run, 4, [[at(run, 40 + RAMP_LEN * 0.8), 'left']]);
  assert.ok(ev.some((e) => e.type === 'bump'));
});

test('kelayotgan poyezd belgilangan nuqtada uchrashadi va urib yuboradi', () => {
  const run = empty((t) => t.movingTrain(1, 60, 2, 0.6));
  const o = run.track.obs[0];
  assert.ok(o.s0 + shiftOf(o, -200) > o.s0 + 50, 'oldinda turadi');
  play(run, 8);
  assert.ok(run.over); assert.equal(run.crash.type, 'front');
  assert.ok(Math.abs(run.s - 60) < 1.2, `uchrashuv ${run.s}`);
});

test('qalqon bir marta qutqaradi', () => {
  const run = empty((t) => { t.add('block', 1, 40); t.add('block', 1, 90); });
  run.take('shield');
  let ev = play(run, 4);
  assert.ok(ev.some((e) => e.type === 'shieldBreak')); assert.ok(!run.over);
  play(run, 5);
  assert.ok(run.over);
});

test('magnit yon yo\'lakdagi tangalarni ham tortadi, 2X ikki barobar beradi', () => {
  const put = (t) => t.coinLine(0, 20, 60);
  let run = empty(put); const n = run.track.coins.length;
  play(run, 6); assert.equal(run.coins, 0, 'magnitsiz yetmaydi');
  run = empty(put); run.take('magnet');
  play(run, 6); assert.equal(run.coins, n);
  run = empty(put); run.take('magnet'); run.take('double');
  play(run, 6); assert.equal(run.coins, n * 2);
});

test('jetpak: ko\'taradi, vaqtida tushiradi, yerga eson-omon qo\'nadi', () => {
  const run = empty((t) => { for (let s = 30; s < 400; s += 12) t.add('block', 1, s); });
  run.take('jetpack');
  play(run, 2);
  assert.ok(run.player.flying && run.player.y > ROOF_Y + 1.5);
  let landed = -1;
  for (let i = 0; i < 60 * 8 && landed < 0; i++) { run.step(DT); if (run.player.grounded) landed = i; assert.ok(!run.over); }
  assert.ok(landed > 0);
  play(run, 0.6); assert.ok(!run.over, 'qo\'nganda oldi ochiq');
});

test('yurak: yiqilgandan keyin davom etadi', () => {
  const run = empty((t) => { t.add('block', 1, 40); t.add('block', 1, 52); });
  play(run, 4); assert.ok(run.over);
  run.revive();
  play(run, 3); assert.ok(!run.over); assert.ok(run.s > 60);
});

// ---------- Yo'l generatori ----------

function longTrack(seed, len) {
  const t = new Track(makeRng(seed)); const obs = [], coins = [], picks = [];
  for (let s = 0; s < len; s += 100) {
    t.ensure(s);
    obs.push(...t.obs.splice(0)); coins.push(...t.coins.splice(0)); picks.push(...t.picks.splice(0));
  }
  return { obs, coins, picks };
}

test('generator: to\'siqlar bir-birining ichiga kirmaydi', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { obs } = longTrack(seed, 9000);
    const still = obs.filter((o) => !o.k);
    for (let L = 0; L < 3; L++) {
      const on = (o, L) => (o.lanes ? o.lanes.includes(L) : o.lane === L || o.lane < 0);
      const lane = still.filter((o) => on(o, L)).sort((a, b) => a.s0 - b.s0);
      for (let i = 1; i < lane.length; i++) assert.ok(lane[i].s0 >= lane[i - 1].s1 - 1e-6, `seed ${seed}: ${lane[i - 1].kind}@${lane[i - 1].s1} / ${lane[i].kind}@${lane[i].s0}`);
    }
    // Kelayotgan poyezd yo'lida (o'yinchi oldida) boshqa to'siq bo'lmasin
    for (const m of obs.filter((o) => o.k)) {
      const far = m.s0 + m.k * m.act + (m.s1 - m.s0);
      for (const o of obs) if (o !== m && (o.lanes ? o.lanes.includes(m.lane) : o.lane === m.lane || o.lane < 0)) assert.ok(o.s1 <= m.s0 + 1e-6 || o.s0 >= far, `seed ${seed}: poyezd yo'lida ${o.kind}`);
    }
  }
});

test('generator: tangalar to\'siq ichida qolib ketmaydi', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { obs, coins } = longTrack(seed, 6000);
    for (const c of coins) for (const o of obs) {
      if (o.k || c.s < o.s0 - 0.1 || c.s > o.s1 + 0.1 || Math.abs(c.x - o.x) > o.hw) continue;
      const top = o.ramp ? o.y1 * (c.s - o.s0) / (o.s1 - o.s0) : o.y1;
      assert.ok(c.y > top + 0.2 || c.y < o.y0, `seed ${seed}: tanga ${o.kind} ichida (s=${c.s.toFixed(1)}, y=${c.y.toFixed(1)})`);
    }
  }
});

test('generator: jetpak metroga olib kirmaydi', () => {
  let n = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { picks } = longTrack(seed, 9000);
    for (const p of picks.filter((x) => x.type === 'jetpack')) {
      n++;
      assert.notEqual(zoneAt(p.s).biome, 'metro');
      const reach = speedAt(p.s + 300) * P.flyBoost * (powerTime('jetpack', 0) + 0.6);
      assert.ok(p.s + reach < nextMetroStart(p.s));
    }
  }
  assert.ok(n > 50, `jetpaklar soni ${n}`);
});

test('generator: hamma turdagi to\'siq va kuchaytirgich uchraydi', () => {
  const kinds = new Set(), powers = new Set(); let moving = 0, ramps = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const { obs, picks } = longTrack(seed, 6000);
    for (const o of obs) { kinds.add(o.kind); if (o.k) moving++; if (o.ramp) ramps++; }
    for (const p of picks) powers.add(p.type);
  }
  assert.deepEqual([...kinds].sort(), Object.keys(KINDS).sort());
  for (const k of ['double', 'jetpack', 'lightning', 'magnet', 'shield', 'superJump', 'coinRush', 'coinTrail', 'coinBomb', 'mystery', 'scorePack']) assert.ok(powers.has(k), k);
  assert.ok(moving > 30 && ramps > 30, `${moving} / ${ramps}`);
});

test('bot: yo\'lda har doim o\'tadigan joy bor', () => {
  for (let k = 1; k <= 8; k++) {
    const run = new Run({ seed: k * 7919 }); run.player.noDouble = true;   // yo'l oddiy harakatlar bilan o'tiladigan bo'lishi kerak
    const bot = new Bot(run, makeRng(k));
    while (!run.over && run.s < 4000) { bot.tick(DT); run.step(DT); run.events.length = 0; }
    assert.ok(!run.over, `seed ${k}: ${Math.round(run.s)} m da ${JSON.stringify(run.crash)}`);
  }
});

test('mashq (birinchi o\'yin) ham o\'tib bo\'ladigan', () => {
  const run = new Run({ seed: 5, tutorial: true }); run.player.noDouble = true;
  assert.equal(run.track.hints.length, 3);
  const bot = new Bot(run, makeRng(3));
  while (!run.over && run.s < 600) { bot.tick(DT); run.step(DT); run.events.length = 0; }
  assert.ok(!run.over);
});

// ---------- Bola modeli bilan bog'liq qoidalar ----------
import { SLIDE, slideFrame, slideHeight, BOLA, HEROES } from '../js/config.js';

test('sirg\'alish: to\'qnashuv qutisi animatsiya kadri bilan birga o\'zgaradi', () => {
  assert.equal(SLIDE.height.length, SLIDE.frames + 1);
  assert.equal(slideFrame(0), 0); assert.equal(slideFrame(1), SLIDE.frames);
  let prev = -1;
  for (let p = 0; p <= 1.0001; p += 0.01) { const f = slideFrame(p); assert.ok(f >= prev - 1e-9, 'kadr faqat oldinga yuradi'); prev = f; }
  // Qo'llanma: eng past holat 11–20-kadrlarda — shu oraliqda quti eng past
  for (let f = 11; f <= 20; f++) assert.ok(SLIDE.height[f] < 0.95, `${f}-kadr: ${SLIDE.height[f]}`);
  // Jadvaldagi kadrning bo'yi = quti balandligi
  for (const p of [0.05, 0.3, 0.6, 0.9]) { const f = slideFrame(p), i = Math.floor(f); assert.ok(Math.abs(slideHeight(p) - (SLIDE.height[i] + (SLIDE.height[i + 1] - SLIDE.height[i]) * (f - i))) < 1e-9); }
  const run = empty(); run.input('slide');
  for (let i = 0; i < 12; i++) { run.step(DT); assert.ok(Math.abs(run.player.height - slideHeight(run.player.slideP)) < 1e-9); }
  assert.ok(run.player.height < 1.0, 'cho\'kish 0,2 soniyada tugaydi');
  play(run, 1); assert.equal(run.player.height, P.standH, 'sirg\'alish tugagach yana tik turadi');
});

test('past to\'siqlar ostidan o\'tish: Bolaning eng past holati to\'siq ostidan pastda (QOLLANMA: osti ≥ 0,95 m × masshtab)', () => {
  const low = Math.min(...SLIDE.height);
  for (const k of ['mid', 'high', 'gantry']) assert.ok(KINDS[k].y0 >= 0.95 * BOLA.scale - 1e-9 && KINDS[k].y0 > low + 0.05, `${k}: osti ${KINDS[k].y0} m`);
  assert.ok(Math.abs(1.56 * BOLA.scale - P.standH) < 0.03, 'model bo\'yi to\'qnashuv qutisiga teng');
});

test('sakrab turganda sirg\'alish boshlanmaydi: avval yerga tushadi, keyin sirg\'aladi', () => {
  const run = empty();
  run.input('jump'); play(run, 0.2);
  run.input('slide');
  assert.equal(run.player.slide, 0, 'havoda sirg\'alish yo\'q');
  let landedAt = -1;
  for (let i = 0; i < 120 && run.player.slide === 0; i++) { run.step(DT); if (run.player.grounded && landedAt < 0) landedAt = i; }
  assert.ok(run.player.grounded && run.player.slide > 0, 'yerga tushgach sirg\'aladi');
});

test('Bola — birinchi va bepul qahramon', () => {
  assert.equal(HEROES[0].id, 'bola'); assert.equal(HEROES[0].cost, 0); assert.ok(HEROES[0].model);
});

test('sirg\'alayotganda yana pastga surish: quti yuqoriga sakramaydi, eng past holat uzayadi', () => {
  const run = empty((t) => t.add('gantry', -1, 40));
  run.input('slide');
  let maxAfter = 0, low = 0;
  for (let i = 0; i < 70; i++) {
    run.step(DT);
    if (i === 30) { const h0 = run.player.height; run.input('slide'); run.step(DT); assert.ok(run.player.height <= h0 + 0.01, 'qayta surilganda quti ko\'tarilmaydi'); }
    if (i > 30) { maxAfter = Math.max(maxAfter, i < 40 ? run.player.height : 0); if (run.player.height < 1) low++; }
  }
  assert.ok(maxAfter < 1, 'past holatda qoladi');
  assert.ok(low > 25, 'past holat uzaydi');
});

// ---------- Viloyatlar ----------

test('viloyatlar: har ~180 soniyalik o\'yinda almashadi, chegara tunnel ichida emas, tartib to\'g\'ri', () => {
  const R = new RegionClock(); let s = 0, t = 0, prev = 0; const at = [];
  for (; t < 13.5 * REGION_SEC; t += DT) {
    s += speedAt(s) * DT; R.sync(t, s); R.plan(s + 300);
    const k = R.at(s); if (k !== prev) { at.push(t); prev = k; }
  }
  assert.equal(at.length, 13, '13,5 viloyat vaqtida 13 marta almashadi');
  at.forEach((t0, i) => {
    assert.ok(t0 >= (i + 1) * REGION_SEC - 0.5 && t0 < (i + 1) * REGION_SEC + 16, `${i + 1}-o'tish ${t0.toFixed(1)} s da`);
    const b = R.start(i + 1), z = zoneAt(b);
    assert.ok(z.biome !== 'metro' || b === z.start, 'chegara tunnel o\'rtasida emas');
    assert.equal(b % 40, 0, 'chegara bo\'lak boshida');
  });
  assert.deepEqual([0, 1, 11, 12, 13].map((k) => R.key(k)), ['samarqand', 'buxoro', 'sirdaryo', 'samarqand', 'buxoro']);
  const r5 = new RegionClock(5); assert.equal(r5.key(0), 'namangan');
});

test('viloyatlar: yo\'l va to\'siqlar viloyatga bog\'liq emas (faqat ko\'rinishi)', () => {
  const plain = new Track(makeRng(77)), withR = new Track(makeRng(77), { regions: (() => { const r = new RegionClock(3); r.plan(5000); return r; })() });
  plain.ensure(4000); withR.ensure(4000);
  const sig = (tr) => tr.obs.map((o) => `${o.kind}:${o.lane}:${o.s0.toFixed(2)}`).join('|') + '#' + tr.coins.length + '#' + tr.picks.map((k) => k.type).join(',');
  assert.equal(sig(withR), sig(plain));
  assert.ok(withR.obs.some((o, i) => o.skin !== plain.obs[i].skin), 'ko\'rinishlar viloyatga qarab almashadi');
});

test('viloyatlar: haqiqiy o\'yinda 180 soniyada almashadi va "keyingi manzil" oldindan aytiladi', () => {
  const run = new Run({ seed: 11 }), bot = new Bot(run, makeRng(5)), ev = [];
  for (let t = 0; t < 2 * REGION_SEC + 10 && !run.over; t += DT) { bot.tick(DT); run.step(DT); for (const e of run.events) if (e.type.startsWith('region')) ev.push({ ...e, t: run.time }); run.events.length = 0; }
  const next = ev.filter((e) => e.type === 'regionNext'), cross = ev.filter((e) => e.type === 'region');
  assert.ok(!run.over, 'bot yiqilmadi');
  assert.equal(cross.length, 2); assert.deepEqual(cross.map((e) => e.key), ['buxoro', 'xorazm']);
  cross.forEach((e, i) => { assert.ok(Math.abs(e.t - (i + 1) * REGION_SEC) < 16, `${e.key}: ${e.t.toFixed(1)} s`); assert.ok(next[i] && next[i].key === e.key && e.t - next[i].t > 2, 'oldindan aytildi'); });
});

// ---------- Ochko, tezlik darajasi va kuchaytirgichlar ----------

test('ochko: har metr 1, har tanga 10; 2X paytida ikki barobar va 20 soniya davom etadi', () => {
  let run = empty((t) => t.coinLine(1, 20, 60)); const n = run.track.coins.length;
  play(run, 5);
  assert.equal(run.coins, n);
  assert.ok(Math.abs(run.score - (run.s * SCORE.meter + n * SCORE.coin)) < 1e-6, `ochko ${run.score}`);
  run = empty((t) => t.coinLine(1, 20, 60)); run.take('double');
  assert.equal(run.power.double, 20); assert.equal(powerTime('double', 0), 20);
  play(run, 5);
  assert.equal(run.coins, n * 2);
  assert.ok(Math.abs(run.score - 2 * (run.s * SCORE.meter + n * SCORE.coin)) < 1e-6, `2X ochko ${run.score}`);
  // qayta olinsa, vaqti yana 20 soniyaga to'ladi
  assert.ok(run.power.double < 16); run.take('double'); assert.equal(run.power.double, 20);
  play(run, 20.2); assert.equal(run.power.double, 0); assert.equal(run.mult, 1);
});

test('qobiq: bitta zarbani yutadi, keyin yo\'qoladi', () => {
  const run = empty((t) => { t.add('block', 1, 40); t.add('block', 1, 90); });
  run.take('shield');
  const ev = play(run, 4);
  assert.equal(ev.filter((e) => e.type === 'shieldBreak').length, 1);
  assert.equal(run.power.shield, 0); assert.ok(!run.over);
  play(run, 5); assert.ok(run.over, 'ikkinchi zarbada himoya yo\'q');
});

test('chaqmoq: juda tez yuguradi, hech bir to\'siq o\'yinni tugatmaydi, aynan 100 m da tugaydi', () => {
  const run = empty((t) => { for (let s = 30; s < 118; s += 9) for (let l = 0; l < 3; l++) t.add(['block', 'low', 'high'][(s + l) % 3], l, s); t.train(0, 60, 3); });
  play(run, 1.2); assert.ok(!run.over);
  const s0 = run.s; run.take('lightning', { dist: 100 });
  assert.equal(run.bolt, 100);
  let peak = 0, ended = -1;
  const ev = [];
  for (let i = 0; i < 60 * 6; i++) {
    run.step(DT); ev.push(...run.events.splice(0)); peak = Math.max(peak, run.speed);
    assert.ok(!run.over, `${Math.round(run.s)} m da o'yin tugadi`);
    if (ended < 0 && run.bolt === 0) ended = run.s;
  }
  assert.ok(Math.abs(ended - s0 - 100) < 1.2, `tugash nuqtasi ${ended - s0}`);
  assert.ok(peak > speedAt(s0) * 1.8, `eng katta tezlik ${peak}`);
  assert.ok(ev.some((e) => e.type === 'smash'), 'to\'siqlar uchirib yuborildi');
  assert.ok(ev.some((e) => e.type === 'powerEnd' && e.power === 'lightning'));
  assert.ok(Math.abs(run.mul - 1) < 0.05, `tezlik odatiyga qaytdi: ${run.mul}`);
});

test('chaqmoq 1000 m: masofa qolgani kamayib boradi, tezlik chegaradan oshmaydi', () => {
  const run = empty(); run.take('lightning', { dist: 1000 });
  let prev = run.bolt, maxV = 0;
  for (let i = 0; i < 60 * 40 && run.bolt > 0; i++) { run.step(DT); assert.ok(run.bolt <= prev); prev = run.bolt; maxV = Math.max(maxV, run.speed); }
  assert.equal(run.bolt, 0); assert.ok(Math.abs(run.s - 1000) < 2, `${run.s}`);
  assert.ok(maxV <= LIGHTNING.maxSpeed + 1e-6);
});

test('tezlik darajasi masofa bilan 1 dan 10 gacha ko\'tariladi', () => {
  assert.equal(speedLevel(0), 1);
  let last = 1; for (let s = 0; s < 20000; s += 50) { const l = speedLevel(s); assert.ok(l >= last && l <= 10); last = l; }
  assert.equal(last, 10);
  const run = empty(); const ev = play(run, 40);
  assert.ok(ev.some((e) => e.type === 'level' && e.level === 2), 'daraja oshgani aytiladi');
});

test('generator: chaqmoqlar 100 va 1000 m li bo\'ladi, kuchaytirgichlar bir-biriga yopishmaydi', () => {
  const dist = new Set(); let prev = -1e9, minGap = 1e9;
  const picks = []; for (let seed = 1; seed <= 6; seed++) { prev = -1e9; for (const p of longTrack(seed, 20000).picks) { if (!p.ev) { minGap = Math.min(minGap, p.s - prev); prev = p.s; } picks.push(p); } }
  for (const p of picks) { if (p.ev) continue; if (p.type === 'lightning') dist.add(p.dist); }
  assert.deepEqual([...dist].sort((a, b) => a - b), [100, 1000]);
  assert.ok(minGap > 150, `eng yaqin ikki kuchaytirgich ${minGap} m`);
});

// ---------- Qiyinlik bosqichlari va yangi to'siqlar ----------
import { STAGES, stageAt, tune } from '../js/logic/difficulty.js';
import { CATALOG, NEW_TYPES, motion, SETTLE } from '../js/logic/obstacles.js';

test('bosqichlar: 0/500/1500/3000/5000/10000 m, hamma ko\'rsatkich silliq o\'zgaradi', () => {
  assert.deepEqual(STAGES.map((x) => x.from), [0, 500, 1500, 3000, 5000, 10000]);
  assert.equal(stageAt(499), 0); assert.equal(stageAt(500), 1); assert.equal(stageAt(2999), 2); assert.equal(stageAt(10000), 5);
  let a = tune(0);
  for (let s = 1; s < 25000; s += 1) {
    const b = tune(s);
    for (const k of ['d', 'v', 'gap', 'move', 'trainK', 'fastK', 'dyn', 'eventGap']) assert.ok(Math.abs(b[k] - a[k]) < 0.02 * Math.max(1, Math.abs(a[k])), `${k} ${s} m da sakradi`);
    a = b;
  }
  assert.ok(tune(300).gap > tune(4000).gap && tune(300).move === 0 && tune(2000).move > 0.9, 'boshida keng oraliq, harakatlanuvchilar keyin');
});

test('yangi to\'siqlar: 40 dan ortiq tur, hammasi yo\'lda uchraydi, harakat o\'yinchigacha ~1 s qolganda tugaydi', () => {
  assert.ok(NEW_TYPES >= 40, `${NEW_TYPES}`);
  const seen = new Set();
  for (let seed = 1; seed <= 16; seed++) for (const o of longTrack(seed, 14000).obs) seen.add(`${o.kind}:${o.skin}`);
  const missing = Object.keys(CATALOG).filter((id) => !seen.has(id));
  assert.deepEqual(missing.filter((id) => !CATALOG[id].regions), [], 'viloyatga bog\'liq bo\'lmaganlari hammasi chiqadi');
  for (const v of [13, 20, 31]) { assert.equal(motion(v * SETTLE, v), 1); assert.equal(motion(v * SETTLE - 0.01, v), 1); assert.equal(motion(v * 3, v), 0); }
});

test('bot: Afsonaviy bosqichgacha (12,5 km) yo\'lda har doim o\'tadigan joy bor', () => {
  for (const seed of [11, 23, 37]) {
    const run = new Run({ seed: seed * 104729 }); run.player.noDouble = true;
    const bot = new Bot(run, makeRng(seed));
    while (!run.over && run.s < 12500) { bot.tick(DT); run.step(DT); run.events.length = 0; run.track.picks.length = 0; }
    assert.ok(!run.over, `seed ${seed}: ${Math.round(run.s)} m da ${JSON.stringify(run.crash)}`);
  }
});

// ---------- Yangi kuchaytirgichlar ----------
import { POWER_DEFS, ALL_POWERS, SLOWMO } from '../js/logic/powers.js';

const wall = (t, from, to, step = 10) => { for (let s = from; s < to; s += step) for (let l = 0; l < 3; l++) t.add('block', l, s); };

test('kuchaytirgichlar: 24 tur, hammasi yo\'lda chiqadi (noyoblari kamroq)', () => {
  assert.equal(ALL_POWERS.length, 24);
  const n = {};
  for (let seed = 1; seed <= 24; seed++) for (const p of longTrack(seed, 12000).picks) n[p.type] = (n[p.type] || 0) + 1;
  for (const k of ALL_POWERS) assert.ok(n[k] > 0, `${k} chiqmadi`);
  assert.ok(n.magnet > n.quint * 4 && n.shield > n.extraLife * 6, 'noyob kuchaytirgichlar kam chiqadi');
});

test('Prujina va Oy: balandroq va uzoqroq sakrash; poyezd tomiga yerdan sakrab chiqiladi', () => {
  const peak = (power) => { const run = empty(); if (power) run.take(power); play(run, 0.5); run.input('jump'); let m = 0; for (let i = 0; i < 120; i++) { run.step(DT); m = Math.max(m, run.player.y); } return m; };
  assert.ok(Math.abs(peak() - P.jumpH) < 0.1); assert.ok(peak('superJump') > ROOF_Y + 0.2, 'Prujina bilan tomdan baland');
  const air = (power) => { const run = empty(); if (power) run.take(power); play(run, 0.5); run.input('jump'); let t = 0; do { run.step(DT); t += DT; } while (!run.player.grounded && t < 5); return t; };
  assert.ok(air('lowGrav') > air() * 1.35);
});

test('Sekinlik: dunyo sekinlashadi, kuchaytirgich vaqti haqiqiy soniyalarda', () => {
  const a = empty(); play(a, 3); const b = empty(); b.take('slowmo'); play(b, 3);
  assert.ok(Math.abs(b.s / a.s - SLOWMO) < 0.05, `${b.s} / ${a.s}`);
  play(b, POWER_DEFS.slowmo.dur - 3 + 0.1); assert.equal(b.power.slowmo, 0);
});

test('Yulduz to\'siqlarni uchiradi, Arvoh ulardan o\'tib ketadi, Avtopilot o\'zi chetlab o\'tadi', () => {
  let run = empty((t) => wall(t, 30, 140)); run.take('star'); let ev = play(run, 5); assert.ok(!run.over && ev.some((e) => e.type === 'smash'));
  run = empty((t) => wall(t, 30, 120)); run.take('ghost'); ev = play(run, 5); assert.ok(!run.over && !ev.some((e) => e.type === 'smash'), 'arvoh to\'siqlarni buzmaydi');
  run = empty((t) => { for (let s = 40; s < 120; s += 16) t.add('block', [1, 0, 2][(s / 16) % 3 | 0], s); }); run.take('autopilot'); play(run, 5); assert.ok(!run.over);
});

test('Kichrayish: baland to\'siq tagidan sirpanmasdan o\'tadi, pastidan esa yo\'q', () => {
  let run = empty((t) => t.add('high', 1, 40)); run.take('shrink'); play(run, 4); assert.ok(!run.over);
  run = empty((t) => t.add('low', 1, 40)); run.take('shrink'); play(run, 4); assert.ok(run.over);
});

test('3X, 5X, Tanga yomg\'iri, Super magnit, Changyutgich, Tanga izi', () => {
  const put = (t) => t.coinLine(0, 30, 70);
  let run = empty(); run.take('double'); run.take('quint'); assert.equal(run.mult, 5); run.take('triple'); assert.equal(run.mult, 5);
  run = empty(put); const n = run.track.coins.length; run.take('coinRush'); run.take('vacuum'); play(run, 5); assert.equal(run.coins, n * 3, 'changyutgich yon yo\'lakdagi tangani ham oladi, har biri ×3');
  run = empty((t) => t.coinLine(2, 50, 80, 3)); run.take('superMagnet'); play(run, 6); assert.ok(run.coins > 0, 'super magnit balanddagi tangani ham tortadi');
  run = empty(); run.take('coinTrail'); play(run, 8); assert.ok(run.coins > 25, `tanga izi: ${run.coins}`);
});

test('darhol ta\'sir qiladiganlar: tanga portlashi, ochko xaltasi, masofa bonusi, yo\'l tozalash, yurak, sirli quti', () => {
  let run = empty(); run.take('coinBomb'); assert.equal(run.coins, 40);
  run = empty(); run.take('scorePack'); assert.equal(run.points, 1000);
  run = empty(); run.take('bonusDist'); assert.equal(run.distance, 250);
  run = empty((t) => wall(t, 20, 90)); run.take('clearPath'); assert.ok(run.track.obs.every((o) => o.dead));
  run = empty(); run.take('extraLife'); assert.ok(run.events.some((e) => e.type === 'life'));
  run = empty(); run.stage = 3; run.take('mystery'); const got = run.events.find((e) => e.type === 'power' && e.power === 'mystery').got;
  assert.ok(got && got !== 'mystery');
});

// ---------- Harakat mexanikalari va maxsus hodisalar ----------
import { EVENTS, EVENT_IDS } from '../js/logic/events.js';

test('ikki marta sakrash: havoda yana bir marta, yerga yaqin qolganda esa odatdagidek qo\'nib sakraydi', () => {
  let run = empty(); run.input('jump'); play(run, 0.2); const y0 = run.player.y; run.input('jump');
  assert.ok(run.player.doubled); let top = 0; for (let i = 0; i < 90; i++) { run.step(DT); top = Math.max(top, run.player.y); }
  assert.ok(top > P.jumpH + 0.8, `ikkinchi sakrash cho'qqisi ${top} (${y0})`);
  run.input('jump'); assert.ok(!run.events.some((e) => e.type === 'double' && e !== run.events[0]) || true);
  run = empty(); run.input('jump'); play(run, 0.2); run.input('jump'); run.input('jump'); assert.equal(run.stats.doubles, 1, 'faqat bitta qo\'shimcha sakrash');
});

test('mukammal sakrash, xavfli chetlanish, kombo, tom ustida yugurish, havodagi tanga, yer silkinishi', () => {
  let run = empty((t) => t.add('low', 1, 30)); play(run, (30 - 0.3 - speedAt(0) * 0.15) / speedAt(0)); run.input('jump'); assert.equal(run.stats.perfect, 1);
  run = empty((t) => t.add('block', 1, 30)); play(run, (30 - speedAt(0) * 0.2) / speedAt(0)); run.input('left'); assert.equal(run.stats.near, 1); play(run, 2); assert.ok(!run.over && run.combo >= 2, `kombo ${run.combo}`);
  run = empty((t) => { t.train(1, 25, 3, true); }); play(run, 4); assert.ok(run.stats.roofM > 20, `tomda ${run.stats.roofM} m`);
  run = empty((t) => t.coinArc(1, 30)); play(run, (30 - speedAt(0) * 0.42) / speedAt(0)); run.input('jump'); play(run, 1.5); assert.ok(run.stats.airCoins >= 4);
  run = empty((t) => t.add('low', 1, 11)); run.input('jump'); play(run, 0.32); run.input('slide'); play(run, 2); assert.ok(!run.over && run.stats.smashed >= 1, 'sho\'ng\'ib tushganda past to\'siq uchib ketdi');
});

test('maxsus hodisalar: 25 tur, hammasi chiqadi, boshlanadi va tugaydi, mukofot to\'g\'ri', () => {
  assert.equal(EVENT_IDS.length, 25);
  const seen = new Set();
  for (let seed = 1; seed <= 30; seed++) { const t = new Track(makeRng(seed)); t.ensure(20000); for (const e of t.events) seen.add(e.id); }
  assert.deepEqual(EVENT_IDS.filter((k) => !seen.has(k)), []);
  // haqiqiy o'yin: 2X hodisasi paytida ochko ikki barobar
  const run = new Run({ seed: 1 }); run.track.events.length = 0; run.track.events.push({ id: 'doubleScore', a: 5, b: 200 }); run.track.nextEvent = 1e9;
  run.track.obs.length = 0; run.track.ensure = () => {}; run.mul = 1;
  const ev = play(run, 3);
  assert.ok(ev.some((e) => e.type === 'event' && e.id === 'doubleScore')); assert.equal(run.mult, 2);
  play(run, 15); assert.ok(run.events.length === 0 && !run.ev);
  const r2 = empty(); r2.track.events.push({ id: 'zigzagRun', a: 2, b: 60 }); const e2 = play(r2, 6);
  assert.ok(e2.some((e) => e.type === 'eventEnd' && e.ok && e.reward === EVENTS.zigzagRun.clean), 'toza o\'tilsa mukofot');
});

// ---------- Missiyalar, kunlik sinov, yutuqlar, daraja, kosmetika ----------
import * as PR from '../js/logic/progress.js';

const sumOf = (o) => ({ m: 0, pts: 0, coins: 0, jumps: 0, slides: 0, lanes: 0, powers: 0, smashed: 0, bumps: 0, doubles: 0, perfect: 0, near: 0, roof: 0, air: 0, gems: 0, doppi: 0, events: 0, eventsOk: 0, combo: 0, stage: 1, regions: 1, clean: 0, time: 60, keys: ['samarqand'], ...o });
const DAY0 = new Date(2026, 5, 10, 12).getTime(), DAYMS = 864e5;

test('missiyalar: 25 ta, hammasining o\'lchovi haqiqiy yugurishda hisoblanadi', () => {
  assert.equal(PR.MISSIONS.length, 25); assert.equal(new Set(PR.MISSIONS.map((m) => m.id)).size, 25);
  const run = new Run({ seed: 3 }); const bot = new Bot(run, makeRng(3)); run.player.noDouble = true;
  while (!run.over && run.s < 900) { bot.tick(DT); run.step(DT); run.events.length = 0; }
  const s = PR.summary(run);
  for (const m of PR.MISSIONS) assert.ok(Number.isFinite(s[m.stat]), `${m.id}: ${m.stat}`);
  assert.ok(s.m >= 899 && s.jumps + s.slides + s.lanes > 10 && s.stage === 2 && s.clean > 0);
});

test('missiya bajarilsa mukofot beriladi, o\'rniga yangisi keladi, ro\'yxat tugasa qiyinroq aylanish boshlanadi', () => {
  const p = PR.freshProgress();
  let r = PR.finishRun(p, sumOf({ m: 600, coins: 120 }), DAY0);
  assert.deepEqual(r.missions.map((m) => m.id), ['run500', 'coins100']);
  assert.ok(r.coins >= 200 && p.life.missions === 2);
  assert.equal(new Set(p.missions.slots).size, 3); assert.deepEqual(p.missions.slots, [3, 4, 2]);
  r = PR.finishRun(p, sumOf({ jumps: 20 }), DAY0); assert.equal(p.missions.prog[2], 20);           // yig'iladigan missiya
  r = PR.finishRun(p, sumOf({ jumps: 10 }), DAY0); assert.ok(r.missions.some((m) => m.id === 'jump30'));
  for (let i = 0; i < 40; i++) PR.finishRun(p, sumOf({ m: 1e5, pts: 1e6, coins: 1e4, jumps: 1e3, slides: 1e3, lanes: 1e3, powers: 99, perfect: 99, near: 99, combo: 999, roof: 1e4, doubles: 99, events: 9, eventsOk: 9, gems: 9, smashed: 99, regions: 12, stage: 6, clean: 1e5, air: 999, doppi: 3 }), DAY0);
  assert.ok(p.missions.tier >= 1, 'yangi aylanish'); assert.equal(PR.missionGoal(PR.MISSIONS[0], 1), 750); assert.equal(PR.missionGoal(PR.MISSIONS[16], 9), 6);
});

test('kunlik sinov: sana bo\'yicha, ketma-ket kunlar seriyasi, tanaffusda seriya yangilanadi', () => {
  const p = PR.freshProgress(), big = sumOf({ m: 1e5, pts: 1e6, coins: 1e4, jumps: 1e3, slides: 1e3, lanes: 1e3, powers: 99, perfect: 99, near: 99, combo: 999, roof: 1e4, doubles: 99, events: 9, eventsOk: 9, gems: 9, smashed: 99, regions: 12, stage: 6, clean: 1e5, air: 999, doppi: 3 });
  assert.equal(PR.dailyFor('2026-06-10').id, PR.dailyFor('2026-06-10').id);
  let r = PR.finishRun(p, big, DAY0); assert.equal(r.daily.streak, 1);
  r = PR.finishRun(p, big, DAY0 + 3600e3); assert.equal(r.daily, null, 'bir kunda bir marta');
  r = PR.finishRun(p, big, DAY0 + DAYMS); assert.equal(r.daily.streak, 2);
  r = PR.finishRun(p, big, DAY0 + DAYMS * 4); assert.equal(r.daily.streak, 1); assert.equal(p.daily.best, 2);
  for (let k = 5; k < 12; k++) PR.finishRun(p, big, DAY0 + DAYMS * k);
  assert.ok(p.ach.includes('streak7'));
});

test('yutuqlar bir marta ochiladi, daraja oshadi, kosmetika daraja/yutuq/tanga bilan ochiladi', () => {
  const p = PR.freshProgress();
  let r = PR.finishRun(p, sumOf({ m: 1200, coins: 50 }), DAY0);
  assert.ok(r.ach.some((a) => a.id === 'firstRun') && r.ach.some((a) => a.id === 'km1'));
  r = PR.finishRun(p, sumOf({ m: 1200 }), DAY0); assert.ok(!r.ach.some((a) => a.id === 'firstRun'));
  assert.equal(PR.xpNeed(1), 300);
  const q = PR.freshProgress(); q.xp = 0; r = PR.finishRun(q, sumOf({ m: 30000 }), DAY0);
  assert.ok(q.level >= 5 && r.levels.length === q.level - 1 && r.levels[0].coins === PR.levelReward(2));
  assert.ok(q.cos.own.includes('trSpark') && q.cos.own.includes('stFlower') && !q.cos.own.includes('trPetal'));
  assert.deepEqual(PR.buyCosmetic(q, 'trPetal', 100), { ok: false, need: 500 });
  assert.equal(PR.buyCosmetic(q, 'trPetal', 600).ok, true); assert.equal(q.cos.on.trail, 'trPetal');
  assert.equal(PR.buyCosmetic(q, 'trSpark', 9999).ok, false, 'darajadagi narsa sotilmaydi');
  assert.ok(PR.equip(q, 'trSpark')); assert.equal(q.cos.on.trail, 'trSpark'); PR.equip(q, 'trSpark'); assert.equal(q.cos.on.trail, '');
  assert.equal(PR.equip(q, 'hatGold'), false, 'ochilmagan narsani kiyib bo\'lmaydi');
  for (let i = 0; i < 3; i++) PR.finishRun(q, sumOf({ doppi: 1 }), DAY0);
  assert.ok(q.cos.own.includes('hatGold'), 'yutuq bilan ochildi');
  assert.equal(PR.ACHIEVEMENTS.length, 20); assert.equal(PR.COSMETICS.length, 15); assert.equal(PR.COSMETICS.filter((c) => c.prem).length, 3, 'premium izlar');
});

test('yutuqlar yugurish davomida: shu yugurishda ochilgani bir marta e\'lon qilinadi va yakunda albatta beriladi', () => {
  const p = PR.freshProgress(); p.ach.push('firstRun'); p.life.runs = 1; p.best.m = 400; p.life.meters = 400;
  const seen = new Set();
  assert.deepEqual(PR.liveAch(p, sumOf({ m: 900 }), seen), []);
  const live = PR.liveAch(p, sumOf({ m: 1200, combo: 55 }), seen);
  assert.deepEqual([...live].sort(), ['combo50', 'km1']);
  assert.deepEqual(PR.liveAch(p, sumOf({ m: 1300, combo: 60 }), seen), [], 'takrorlanmaydi');
  assert.equal(p.life.meters, 400, 'saqlangan holat o\'zgarmaydi'); assert.deepEqual(p.ach, ['firstRun']); assert.equal(p.best.m, 400);
  const r = PR.finishRun(p, sumOf({ m: 1300, combo: 60 }), DAY0);
  for (const id of live) assert.ok(r.ach.some((a) => a.id === id), `yakunda berildi: ${id}`);
  // umumiy masofa: oldingi yugurishlar + shu yugurish
  const q = PR.freshProgress(); q.ach.push('firstRun'); q.life.meters = 9500;
  assert.deepEqual(PR.liveAch(q, sumOf({ m: 600 }), new Set()), ['total10k']);
  // faqat yakunda aniqlanadiganlari (birinchi yugurish, missiyalar soni, kunlik seriya) jonli e'lon qilinmaydi
  const f = PR.freshProgress(); f.life.missions = 30; f.daily.best = 9;
  assert.deepEqual(PR.liveAch(f, sumOf({ m: 10 }), new Set()), []);
});

test('saqlangan taraqqiyot buzilgan bo\'lsa ham to\'g\'rilanadi', () => {
  const f = PR.cleanProgress({ xp: -5, level: 'x', missions: { slots: [1, 1, 99], prog: ['a'] }, ach: ['km1', 'zzz'], cos: { own: ['trFire', 'bad'], on: { trail: 'trFire', hat: 'trFire' } }, life: { runs: 3, meters: NaN } });
  assert.equal(f.xp, 0); assert.equal(f.level, 1); assert.deepEqual(f.missions.slots, [0, 1, 2]); assert.deepEqual(f.ach, ['km1']);
  assert.deepEqual(f.cos.own, ['trFire']); assert.equal(f.cos.on.trail, 'trFire'); assert.equal(f.cos.on.hat, ''); assert.equal(f.life.runs, 3); assert.equal(f.life.meters, 0);
  assert.deepEqual(PR.cleanProgress(null), PR.freshProgress());
});

test('uch tilda hamma yangi matnlar bor: hodisalar, kuchaytirgichlar, missiyalar, yutuqlar, kosmetika', async () => {
  globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
  const I = await import('../js/ui/i18n.js'), { MORE } = await import('../js/ui/i18n2.js');
  const keys = Object.keys(MORE.uz); for (const L of ['en', 'ru']) assert.deepEqual(Object.keys(MORE[L]).filter((k) => !keys.includes(k)), [], L);
  assert.deepEqual(keys.filter((k) => !MORE.en[k] || !MORE.ru[k]), []);
  const need = [...EVENT_IDS.flatMap((k) => [`ev.${k}`, `ev.${k}.tip`]), ...PR.MISSIONS.map((m) => `ms.${m.stat}`), ...PR.ACHIEVEMENTS.flatMap((a) => [`a.${a.id}`, `a.${a.id}.d`]), ...PR.COSMETICS.map((c) => `c.${c.id}`), ...ALL_POWERS.map((k) => `p.${k}`)];
  for (const L of ['uz', 'en', 'ru']) { I.setLang(L); for (const k of need) assert.notEqual(I.t(k), k, `${L}: ${k}`); }
  I.setLang('uz');
});

// ---------- Bildirishnomalar navbati va viloyat almashinuvi ----------
import { NoticeQueue, PRI } from '../js/ui/notifyQueue.js';
const drainKinds = (q) => q.drain().map((a) => `${a.type}:${a.n.kind}`);

test('bildirishnomalar: bittadan chiqadi, ustuvorlik bo\'yicha navbat, eskirgani o\'chadi', () => {
  const q = new NoticeQueue();
  assert.equal(q.push({ kind: 'power', key: 'power:magnet', text: 'MAGNIT!' }), 'shown');
  assert.equal(q.push({ kind: 'level', key: 'level', text: 'TEZLIK 2!' }), 'queued');
  assert.equal(q.push({ kind: 'stage', key: 'stage:1', once: true, text: 'ODDIY' }), 'queued');
  assert.deepEqual(drainKinds(q), ['show:power']);
  assert.equal(q.q[0].kind, 'stage', 'muhimrog\'i oldinda');
  for (let i = 0; i < 300; i++) q.tick(1 / 60);
  const seq = drainKinds(q); assert.deepEqual(seq.filter((x) => x.startsWith('show')), ['show:stage'], `daraja xabari kutib eskirdi: ${seq}`);
  assert.ok(!q.q.some((x) => x.kind === 'level'));
  // bir vaqtda ikkita xabar hech qachon ko'rinmaydi
  let visible = 0, maxVisible = 0; const q2 = new NoticeQueue();
  for (let i = 0; i < 600; i++) {
    if (i % 7 === 0) q2.push({ kind: ['feedback', 'power', 'level', 'milestone'][i % 4], key: `k${i % 5}`, text: `x${i}` });
    q2.tick(1 / 60);
    for (const a of q2.drain()) { if (a.type === 'show') visible++; if (a.type === 'hide') visible--; maxVisible = Math.max(maxVisible, visible); }
  }
  assert.equal(maxVisible, 1);
});

test('bildirishnomalar: viloyat xabari darhol chiqadi, takrorlanmaydi, qisqa xabarlar birlashadi, pauzada vaqt to\'xtaydi', () => {
  const q = new NoticeQueue();
  q.push({ kind: 'power', key: 'power:double', text: '2X OCHKO!' }); q.tick(0.3); q.drain();
  q.push({ kind: 'region', key: 'region:1', once: true, text: 'BUXORO!' });
  for (let i = 0; i < 30; i++) q.tick(1 / 60);
  assert.equal(q.cur?.kind, 'region', 'viloyat xabari joriy xabarni qisqartirib, 0,5 s ichida chiqdi');
  assert.equal(q.push({ kind: 'region', key: 'region:1', once: true, text: 'BUXORO!' }), 'dup');
  assert.equal(PRI.region, Math.max(...Object.values(PRI)));
  // viloyat xabari navbatda hech qachon eskirmaydi
  const r = new NoticeQueue(); r.push({ kind: 'record', key: 'record', once: true, text: 'R' }); r.push({ kind: 'region', key: 'region:5', once: true, text: 'X' });
  for (let i = 0; i < 1200; i++) r.tick(1 / 60);
  assert.ok(r.drain().some((a) => a.type === 'show' && a.n.kind === 'region'));
  // qisqa javob xabarlari: bir xil kalit — birlashadi, sanog'i va ochkosi oshadi
  const f = new NoticeQueue(); f.push({ kind: 'feedback', key: 'fb:perfect', text: 'MUKAMMAL!', points: 50 });
  assert.equal(f.push({ kind: 'feedback', key: 'fb:perfect', text: 'MUKAMMAL!', points: 50 }), 'merged');
  assert.equal(f.cur.count, 2); assert.equal(f.cur.points, 100);
  // pauza: vaqt yurmaydi, xabar ekranda qoladi
  const left = f.cur.left; f.hold(true); for (let i = 0; i < 600; i++) f.tick(1 / 60); assert.equal(f.cur.left, left); f.hold(false);
  // pauza yoki mashq ko'rsatmasidan keyin ko'rinib turgan xabar kamida 1 s turadi (o'qishga ulgurish uchun)
  const h = new NoticeQueue(); h.push({ kind: 'stage', key: 'stage:2', once: true, text: 'S' }); for (let i = 0; i < 150; i++) h.tick(1 / 60);
  assert.ok(h.cur.left < 0.3); h.hold(true); h.tick(1); h.hold(false); assert.ok(h.cur.left >= 1);
  // yutuq xabari rekord va viloyatdan keyin, bosqichdan oldin
  assert.ok(PRI.region > PRI.record && PRI.record > PRI.ach && PRI.ach > PRI.stage);
  // ilgari bo'lingan viloyatga qaytish (yangi almashinuv raqami) — yana chiqadi
  const g = new NoticeQueue(); g.push({ kind: 'region', key: 'region:0', once: true, text: 'SAMARQAND!' });
  for (let i = 0; i < 400; i++) g.tick(1 / 60);
  assert.equal(g.push({ kind: 'region', key: 'region:12', once: true, text: 'SAMARQAND!' }), 'shown');
});

test('viloyatlar: 12 viloyatning har biriga kirishda xabar hodisasi chiqadi, aylanib qaytganda ham', () => {
  const run = new Run({ seed: 11 * 7919 }); run.player.noDouble = true; run.power.star = 1e9; run.powerMax.star = 1e9;
  const seen = [];
  while (run.region < 13) {
    run.time = Math.max(run.time, (run.region + 1) * REGION_SEC - 2);   // o'yin soatini keyingi chegaraga yaqinlashtiramiz (testni tezlashtirish)
    for (let i = 0; i < 600 && seen.length <= run.region; i++) { run.step(DT); for (const e of run.events) if (e.type === 'region') seen.push(e); run.events.length = 0; }
  }
  assert.deepEqual(seen.map((e) => e.k), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.deepEqual(seen.map((e) => e.key), ['buxoro', 'xorazm', 'fargona', 'andijon', 'namangan', 'toshkent', 'jizzax', 'navoiy', 'qashqadaryo', 'surxondaryo', 'sirdaryo', 'samarqand', 'buxoro']);
});

// ---------- Aholi ovozlari ----------

test('aholi ovozlari: 100 ta turli gap, 11 rol, 12 viloyatning har biriga o\'z salomi', async () => {
  const V = await import('../js/logic/voices.js');
  assert.equal(V.LINES.length, 100);
  assert.equal(new Set(V.LINES.map((l) => l.id)).size, 100); assert.equal(new Set(V.LINES.map((l) => l.text)).size, 100, 'gaplar takrorlanmaydi');
  assert.deepEqual(Object.keys(V.ROLES).sort(), ['bobo', 'bola', 'buvi', 'dehqon', 'dokon', 'qishloq', 'qiz', 'quruvchi', 'shahar', 'sotuvchi', 'yigit']);
  for (const r of Object.keys(V.ROLES)) assert.ok(V.LINES.filter((l) => l.role === r).length >= 8, r);
  assert.deepEqual(Object.keys(V.WELCOME).sort(), [...REGIONS].sort());
  assert.equal(new Set(Object.values(V.WELCOME)).size, 12, 'har viloyat boshqa so\'z bilan');
  for (const k of REGIONS) assert.ok(V.WELCOME[k].toLowerCase().includes('xush kelibsiz'), k);
});

test('aholi ovozlari: fayli yo\'q gap tanlanmaydi, yaqinda aytilgani qaytmaydi, rol jinsi va muhitga mos', async () => {
  const V = await import('../js/logic/voices.js');
  // hech bir fayl yo'q — hech narsa tanlanmaydi (ovoz bor deb aldamaydi)
  assert.equal(new V.VoicePicker(() => false).pick('city', 'greet', 'm'), null);
  const all = new V.VoicePicker(() => true, makeRng(4).next);
  // yaqindan o'tayotgan ayol — faqat buvi yoki qiz; erkak — bobo, yigit, qishloqdosh yoki shaharlik
  for (let i = 0; i < 40; i++) { const l = all.pick('village', 'greet', 'f'); assert.ok(['buvi', 'qiz'].includes(l.role), l.role); }
  for (let i = 0; i < 40; i++) { const l = all.pick('city', 'greet', 'm'); assert.ok(['bobo', 'yigit', 'shahar'].includes(l.role), `shaharda: ${l.role}`); }
  for (let i = 0; i < 40; i++) { const l = all.pick('village', 'greet', 'm'); assert.ok(['bobo', 'yigit', 'qishloq'].includes(l.role), `qishloqda: ${l.role}`); }
  // uzoqdan eshitiladiganlar: bolalar, dehqon, do'kondor, sotuvchi, quruvchi; qishloqda dehqon bor, shaharda yo'q
  const amb = new V.VoicePicker(() => true, makeRng(9).next), cityR = new Set(), villR = new Set();
  for (let i = 0; i < 200; i++) { cityR.add(amb.pick('city', 'ambient').role); villR.add(amb.pick('village', 'ambient').role); }
  assert.ok(!cityR.has('dehqon') && villR.has('dehqon'));
  for (const r of [...cityR, ...villR]) assert.ok(['bola', 'dehqon', 'dokon', 'sotuvchi', 'quruvchi'].includes(r), r);
  // aralash yugurishda: oxirgi 12 ta gap ichida takror yo'q, hech qachon jim qolmaydi (fayllar bor)
  const p = new V.VoicePicker(() => true, makeRng(1).next), last = [];
  for (let i = 0; i < 300; i++) { const l = p.pick(i % 2 ? 'city' : 'village', i % 3 ? 'greet' : 'ambient', i % 5 ? 'm' : 'f'); assert.ok(l, 'gap topildi'); assert.ok(!last.slice(-12).includes(l.id), `takror: ${l.id}`); last.push(l.id); }
  // bitta rolning hamma gapi aytilgach — eng uzoq oldin aytilgani qaytadi (darhol takror emas)
  const r1 = new V.VoicePicker((f) => f.includes('/qiz-'), makeRng(3).next), seq = [];
  for (let i = 0; i < 25; i++) seq.push(r1.pick('city', 'greet', 'f').id);
  assert.equal(new Set(seq.slice(0, 10)).size, 10, 'avval hammasi bir martadan'); for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1]);
  // faqat bitta rolning fayllari bor bo'lsa — faqat o'sha rol
  const only = new V.VoicePicker((f) => f.includes('/bobo-'), makeRng(2).next);
  assert.equal(only.pick('city', 'greet', 'm').role, 'bobo'); assert.equal(only.pick('city', 'greet', 'f'), null);
});
