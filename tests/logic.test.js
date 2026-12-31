import test from 'node:test';
import assert from 'node:assert/strict';
import { PHYS as P, KINDS, LANE_X, ROOF_Y, RAMP_LEN, CAR_LEN, LIGHTNING, SCORE, speedAt, powerTime, speedLevel } from '../js/config.js';
import { Run } from '../js/logic/run.js';
import { Track } from '../js/logic/track.js';
import { makeRng } from '../js/logic/rng.js';
import { shiftOf } from '../js/logic/player.js';
import { nextMetroStart, zoneAt } from '../js/logic/zones.js';
import { Bot } from './bot.js';
import { RegionClock } from '../js/logic/regions.js';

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
  for (let s = 0; s < 40000; s += 500) { const v = speedAt(s); assert.ok(v >= prev && v <= P.speedMax); prev = v; }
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
      const lane = still.filter((o) => o.lane === L || o.lane < 0).sort((a, b) => a.s0 - b.s0);
      for (let i = 1; i < lane.length; i++) assert.ok(lane[i].s0 >= lane[i - 1].s1 - 1e-6, `seed ${seed}: ${lane[i - 1].kind}@${lane[i - 1].s1} / ${lane[i].kind}@${lane[i].s0}`);
    }
    // Kelayotgan poyezd yo'lida (o'yinchi oldida) boshqa to'siq bo'lmasin
    for (const m of obs.filter((o) => o.k)) {
      const far = m.s0 + m.k * m.act + (m.s1 - m.s0);
      for (const o of obs) if (o !== m && (o.lane === m.lane || o.lane < 0)) assert.ok(o.s1 <= m.s0 + 1e-6 || o.s0 >= far, `seed ${seed}: poyezd yo'lida ${o.kind}`);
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
  assert.deepEqual([...powers].sort(), ['double', 'jetpack', 'lightning', 'magnet', 'shield']);
  assert.ok(moving > 30 && ramps > 30, `${moving} / ${ramps}`);
});

test('bot: yo\'lda har doim o\'tadigan joy bor', () => {
  for (let k = 1; k <= 8; k++) {
    const run = new Run({ seed: k * 7919 });
    const bot = new Bot(run, makeRng(k));
    while (!run.over && run.s < 4000) { bot.tick(DT); run.step(DT); run.events.length = 0; }
    assert.ok(!run.over, `seed ${k}: ${Math.round(run.s)} m da ${JSON.stringify(run.crash)}`);
  }
});

test('mashq (birinchi o\'yin) ham o\'tib bo\'ladigan', () => {
  const run = new Run({ seed: 5, tutorial: true });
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

test('viloyatlar: har ~60 soniyalik o\'yinda almashadi, chegara tunnel ichida emas, tartib to\'g\'ri', () => {
  const R = new RegionClock(); let s = 0, t = 0, prev = 0; const at = [];
  for (; t < 13.5 * 60; t += DT) {
    s += speedAt(s) * DT; R.sync(t, s); R.plan(s + 300);
    const k = R.at(s); if (k !== prev) { at.push(t); prev = k; }
  }
  assert.equal(at.length, 13, '13,5 daqiqada 13 marta almashadi');
  at.forEach((t0, i) => {
    assert.ok(t0 >= (i + 1) * 60 - 0.5 && t0 < (i + 1) * 60 + 16, `${i + 1}-o'tish ${t0.toFixed(1)} s da`);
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

test('viloyatlar: haqiqiy o\'yinda 60 soniyada almashadi va "keyingi manzil" oldindan aytiladi', () => {
  const run = new Run({ seed: 11 }), bot = new Bot(run, makeRng(5)), ev = [];
  for (let t = 0; t < 130 && !run.over; t += DT) { bot.tick(DT); run.step(DT); for (const e of run.events) if (e.type.startsWith('region')) ev.push({ ...e, t: run.time }); run.events.length = 0; }
  const next = ev.filter((e) => e.type === 'regionNext'), cross = ev.filter((e) => e.type === 'region');
  assert.ok(!run.over, 'bot yiqilmadi');
  assert.equal(cross.length, 2); assert.deepEqual(cross.map((e) => e.key), ['buxoro', 'xorazm']);
  cross.forEach((e, i) => { assert.ok(Math.abs(e.t - (i + 1) * 60) < 16, `${e.key}: ${e.t.toFixed(1)} s`); assert.ok(next[i] && next[i].key === e.key && e.t - next[i].t > 2, 'oldindan aytildi'); });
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
  const { picks } = longTrack(3, 30000);
  for (const p of picks) { if (p.type === 'lightning') dist.add(p.dist); minGap = Math.min(minGap, p.s - prev); prev = p.s; }
  assert.deepEqual([...dist].sort((a, b) => a - b), [100, 1000]);
  assert.ok(minGap > 150, `eng yaqin ikki kuchaytirgich ${minGap} m`);
});
