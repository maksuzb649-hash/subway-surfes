// Ranklar, UPGRADE CENTER qobiliyatlari, premium katalog va ularning yugurishga ta'siri
import test from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, PERK_CAPS, PERK_KEYS, COND_KEYS, checkRanks, addRank, rankPerks, rankState, rankPrice, applyRanksConfig, rankDaily, badgeRank, activeRankEvents, cleanRank } from '../js/logic/ranks.js';
import { ABILITIES, MAX_ABIL, BASE_COSTS, abilityCost, abilityEffects, abilityPct, applyAbilitiesConfig, cleanAbil, defaultCosts, TOTAL_CAPS } from '../js/logic/abilities.js';
import { PRODUCTS, PRODUCT_TYPES, productPrice, sellable, buyProduct, grantProduct, equipProduct, owns, outfitsOwned, applyPremiumConfig, productById, allProducts, cleanPrem } from '../js/logic/premium.js';
import { runMods, legacyMods, luckList } from '../js/logic/boosts.js';
import { POWERS, HEROES } from '../js/config.js';
import { Save } from '../js/core/storage.js';
import { Run } from '../js/logic/run.js';
import { POWER_DEFS, pickList } from '../js/logic/powers.js';
import { applyConfig, resetConfig, heroPrice, FREE_HEROES, runBonus } from '../js/logic/economy.js';
import { finishRun, freshProgress, runXp } from '../js/logic/progress.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const fresh = () => new Save(mem());

test('25 ta rank: tartib, turlar, narxlar va bonuslar chegarada', () => {
  assert.equal(RANKS.length, 25);
  assert.deepEqual(RANKS.map((r) => r.n), Array.from({ length: 25 }, (_, i) => i + 1));
  assert.equal(new Set(RANKS.map((r) => r.id)).size, 25);
  assert.equal(new Set(RANKS.map((r) => r.fx)).size, 25, 'har bir rank kartochkasining o\'z animatsiyasi');
  assert.equal(new Set(RANKS.map((r) => `${r.c}${r.c2}`)).size, 25, 'har bir rankning o\'z rangi');
  RANKS.forEach((r, i) => {
    assert.equal(r.tier, i < 9 ? 'free' : i === 9 ? 'omni' : 'premium', r.id);
    if (r.tier === 'premium') { assert.ok(r.price >= 1000, r.id); assert.equal(r.cond.length, 0); }
    else { assert.ok(r.cond.length >= 3, r.id); for (const [k, g] of r.cond) { assert.ok(k in COND_KEYS, k); assert.ok(g >= 1 && g <= COND_KEYS[k]); } }
    for (const [k, v] of Object.entries(r.perks)) { assert.ok(PERK_KEYS.includes(k), k); assert.ok(v > 0 && v <= PERK_CAPS[k], `${r.id}.${k}`); }
  });
  // yuqori rank pastkisidan kuchsiz emas (ochiladigan 1–10 va premium 11–25 alohida)
  for (const grp of [RANKS.slice(0, 10), RANKS.slice(10)]) for (let i = 1; i < grp.length; i++) for (const k of PERK_KEYS) assert.ok((grp[i].perks[k] || 0) >= (grp[i - 1].perks[k] || 0), `${grp[i].id}.${k}`);
  assert.ok(RANKS[9].perks.hit === 1 && RANKS[9].perks.shield > 0, 'OMNIPOTENT: qalqon bonuslari');
});

test('ranklar ketma-ket ochiladi, mukofot bir marta, OMNIPOTENT juda qiyin', () => {
  const s = fresh(), d = s.data;
  assert.deepEqual(checkRanks(d), []);
  const st = rankState(d, RANKS[0]); assert.equal(st.own, false); assert.ok(st.k < 1 && st.conds.length === 3);
  d.prog.level = 12; d.prog.life.meters = 20000; d.prog.life.runs = 9; d.prog.life.missions = 8; d.best = 1600; d.multi.visited = ['galaktika', 'osmon'];
  const c0 = d.coins, got = checkRanks(d);
  assert.deepEqual(got.map((g) => g.id), ['diamond', 'mythic', 'divine']);
  assert.equal(d.coins - c0, 500 + 1000 + 2000); assert.equal(d.diamonds, 5);
  assert.deepEqual(checkRanks(d), [], 'qayta chaqirilsa yangi rank ham, mukofot ham yo\'q');
  // keyingi rank shartlari bajarilmasa — undan keyingisi ham ochilmaydi
  d.prog.level = 99; d.best = 1e5; d.prog.life.meters = 1e7; d.prog.life.missions = 999; d.abil = Object.fromEntries(ABILITIES.map((a) => [a.id, 10]));
  d.multi.visited = ['galaktika', 'osmon', 'lava', 'muz', 'kelajak', 'suvosti', 'begona', 'saturn', 'portal', 'sehrli']; d.multi.tourWorlds = 6;
  d.prog.regions = Array.from({ length: 12 }, (_, i) => `r${i}`); d.prog.daily.best = 7; d.prog.ach = Array.from({ length: 17 }, (_, i) => `a${i}`);
  const g2 = checkRanks(d); assert.deepEqual(g2.map((g) => g.id), ['celestial', 'immortal', 'eternal', 'transcendent', 'supreme', 'infinity'], 'yutuqlar yetmaydi — OMNIPOTENT yopiq');
  const omni = rankState(d, RANKS[9]); assert.equal(omni.open, true); assert.ok(omni.conds.some((c) => c.key === 'ach' && !c.done));
  d.prog.ach = Array.from({ length: COND_KEYS.ach }, (_, i) => `a${i}`);
  assert.deepEqual(checkRanks(d).map((g) => g.id), ['omnipotent']);
  assert.equal(badgeRank(d).id, 'omnipotent');
});

test('premium rank: oldingi rank shart emas, bonuslar eng kattasi bo\'yicha, tadbir vaqtinchalik', () => {
  const s = fresh(), d = s.data, now = Date.parse('2027-01-10T12:00:00Z');
  assert.equal(rankPerks(d, now).coin, 0);
  const g = addRank(d, 'overlord'); assert.equal(g.coins, 30000); assert.equal(addRank(d, 'overlord').coins, 0, 'mukofot bir marta');
  const P = rankPerks(d, now); for (const k of PERK_KEYS) assert.ok(P[k] <= PERK_CAPS[k]);
  assert.equal(P.coin, 30); assert.equal(P.hit, 2);
  addRank(d, 'diamond'); assert.equal(rankPerks(d, now).coin, 30, 'qo\'shilmaydi, eng kattasi');
  // admin: bonusni chegaradan oshirib bo'lmaydi, tadbir
  applyRanksConfig({ ranks: { diamond: { perks: { coin: 999, xp: 4 } } }, events: [{ id: 'e1', rank: 'supreme', title: 'Hafta', from: '2027-01-09T00:00:00Z', to: '2027-01-11T00:00:00Z' }] });
  const e = fresh().data;
  assert.equal(activeRankEvents(now).length, 1);
  assert.equal(rankPerks(e, now).shield, 3, 'tadbir davomida SUPREME bonuslari hammaga');
  assert.equal(rankPerks(e, Date.parse('2027-01-12T00:00:00Z')).shield, 0, 'tadbir tugagach — yo\'q');
  addRank(e, 'diamond'); assert.equal(rankPerks(e, Date.parse('2027-02-01')).coin, 3, '999 — chegaradan tashqari, asl qiymat qoladi');
  assert.equal(rankPerks(e, Date.parse('2027-02-01')).xp, 4);
  applyRanksConfig({ ranks: { absolute: { price: 20000, discount: 25 }, godlike: { currency: 'diamonds', cost: 900 } } });
  assert.deepEqual(rankPrice(RANKS[10]), { base: 20000, cost: 15000, discount: 25, currency: 'som', enabled: true });
  assert.equal(rankPrice(RANKS[12]).currency, 'diamonds');
  applyRanksConfig({});
  // kunlik sovg'a: kuniga bir marta
  assert.deepEqual(rankDaily(d, '2027-01-10', now), { coins: 1000, diamonds: 5 });
  assert.equal(rankDaily(d, '2027-01-10', now), null);
  assert.deepEqual(cleanRank({ own: ['overlord', 'xx'], badge: 'xx', outfit: 'overlord' }).own, ['overlord']);
});

test('UPGRADE CENTER: 10 qobiliyat × 10 bosqich, eski darajalar ko\'chadi, narx va cheklov', () => {
  resetConfig();
  assert.equal(ABILITIES.length, 10); assert.equal(MAX_ABIL, 10);
  assert.equal(BASE_COSTS.reduce((a, b) => a + b, 0), 250 + 600 + 1200 + 2200 + 4000, 'eski 5 daraja yig\'indisi bilan teng');
  const ab = cleanAbil(null, { magnet: 5, shield: 2, double: 1, jetpack: 3 });
  assert.deepEqual([ab.magnet, ab.shield, ab.multi, ab.turbo, ab.luck], [10, 4, 2, 6, 0]);
  const A = abilityEffects(ab);
  for (const [k, L] of [['magnet', 5], ['shield', 2], ['double', 1], ['jetpack', 3]]) assert.equal(A.dur[k], POWERS[k].base + POWERS[k].per * L, `${k}: davomiylik o'zgarmadi`);
  assert.equal(abilityCost('luck', 10), null, '10-bosqichdan keyin yo\'q');
  assert.equal(abilityCost('coin', 0).cost, defaultCosts('coin')[0]);
  const full = abilityEffects(Object.fromEntries(ABILITIES.map((a) => [a.id, 99])));
  assert.equal(full.coin, 20); assert.equal(full.luck, 50); assert.equal(full.revive, 30); assert.equal(full.xp, 30);
  assert.ok(Math.abs(abilityPct(ABILITIES[0], 10) - POWERS.shield.per * 5 / POWERS.shield.base * 100) < 1e-9);
  // admin: narxlar, o'chirish, foiz chegarasi, eski 5 darajali narxlar
  applyAbilitiesConfig({ coin: { costs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], discount: 50 }, luck: { enabled: false }, xp: { step: 99 }, jump: { step: 11 } }, { shield: { costs: [100, 200, 300, 400, 500] } });
  assert.equal(abilityCost('coin', 3).cost, 2); assert.equal(abilityCost('luck', 0), null);
  assert.equal(abilityEffects({ luck: 10 }).luck, 0, 'o\'chirilgan qobiliyat ta\'sir qilmaydi');
  assert.equal(abilityEffects({ xp: 10 }).xp, 30, 'chegaradan oshgan qadam — asl qiymat');
  assert.equal(abilityEffects({ jump: 10 }).jump, 110);
  assert.deepEqual([0, 1, 2, 3].map((i) => abilityCost('shield', i).cost), [50, 50, 100, 100]);
  applyAbilitiesConfig({});
});

test('kuchaytirishlar jami chegarada; Run: bonus vaqti, boshlang\'ich qalqon, qo\'shimcha jon, omad, ochko', () => {
  resetConfig();
  const s = fresh(), d = s.data;
  d.abil = Object.fromEntries(ABILITIES.map((a) => [a.id, 10])); addRank(d, 'overlord');
  const M = runMods(d);
  assert.equal(M.coinPct, TOTAL_CAPS.coin); assert.equal(M.luck, TOTAL_CAPS.luck); assert.equal(M.revive, TOTAL_CAPS.revive); assert.equal(M.xpPct, TOTAL_CAPS.xp);
  const r = new Run({ seed: 7, mods: M });
  assert.ok(Math.abs(r.powerDur('magnet') - (POWERS.magnet.base + POWERS.magnet.per * 5) * 1.25) < 1e-9);
  assert.ok(Math.abs(r.powerDur('star') - POWER_DEFS.star.dur * 1.5 * 1.25) < 1e-9, 'BONUS 50% + rank 25%');
  assert.ok(Math.abs(r.powerDur('superJump') - POWER_DEFS.superJump.dur * 1.8 * 1.25) < 1e-9, 'JUMP 80%');
  assert.equal(r.power.shield, 8, 'boshida qalqon'); assert.equal(r.hits, 2);
  r.score = 1000; assert.equal(r.points, 1200, 'rank: +20% ochko');
  // qo'shimcha jon: ikki marta saqlaydi, uchinchisida tugaydi
  const o = { id: 1, kind: 'block', x: 0, hw: 1, s0: 10, s1: 12, y0: 0, y1: 2 };
  r.power.shield = 0; r.die('front', o); assert.equal(r.over, false); assert.equal(r.hits, 1);
  r.die('front', { ...o, id: 2 }); assert.equal(r.over, false); r.die('front', { ...o, id: 3 }); assert.equal(r.over, true);
  // eski chaqiruv (mods yo'q) — avvalgidek
  const old = new Run({ seed: 7, upgrades: { magnet: 2 } });
  assert.equal(old.powerDur('magnet'), POWERS.magnet.base + POWERS.magnet.per * 2); assert.equal(old.power.shield, 0); assert.equal(old.hits, 0);
  assert.deepEqual(legacyMods({}).dur.shield, POWERS.shield.base);
  // omad: faqat noyob bonuslar vazni oshadi
  const L = luckList(pickList(3), 50), base = Object.fromEntries(pickList(3));
  for (const [k, w] of L) assert.equal(w, base[k] < 10 ? base[k] * 1.5 : base[k], k);
  // yugurish mukofoti va tajriba foizi
  assert.equal(runBonus(100, 0, null, Date.now(), 50).coins, 50);
  const sum = { m: 1000, pts: 0, coins: 0, eventsOk: 0, keys: [] }, x0 = finishRun(freshProgress(), sum, Date.now(), 'bola', 0).xp;
  assert.equal(finishRun(freshProgress(), sum, Date.now(), 'bola', 50).xp - x0, Math.round(runXp(sum) * 1.5) - runXp(sum), 'faqat yugurish tajribasiga');
});

test('premium katalog: hamma tur, to\'lov ulanmaguncha yashirin, olmosga sotish, paketlar va kiyimlar', () => {
  resetConfig();
  assert.deepEqual([...new Set(PRODUCTS.map((p) => p.type))].sort(), [...PRODUCT_TYPES].sort());
  assert.equal(PRODUCTS.filter((p) => p.type === 'rank').length, 15);
  assert.equal(new Set(PRODUCTS.map((p) => p.id)).size, PRODUCTS.length);
  assert.ok(PRODUCTS.every((p) => productPrice(p).currency === 'som'), 'asl narx — so\'mda');
  assert.equal(PRODUCTS.filter((p) => sellable(p, false)).length, 0, 'to\'lov ulanmagan: hech narsa sotilmaydi');
  assert.equal(PRODUCTS.filter((p) => sellable(p, true)).length, PRODUCTS.length);
  const s = fresh(), d = s.data;
  assert.equal(buyProduct(d, 'skin:galaxy'), null, 'so\'mdagi mahsulot bu yerda sotilmaydi');
  applyPremiumConfig({ products: { 'skin:galaxy': { currency: 'diamonds', cost: 40, discount: 50 } }, bundles: [{ id: 'c1', name: 'Bayram', price: 5000, coins: 7000, heart: 2, items: ['magnet:gold', 'rank:absolute'] }], outfits: { supreme: { enabled: false } } });
  assert.equal(productPrice(productById('skin:galaxy')).cost, 20);
  d.diamonds = 19; assert.equal(buyProduct(d, 'skin:galaxy'), null); d.diamonds = 25;
  assert.ok(buyProduct(d, 'skin:galaxy')); assert.equal(d.diamonds, 5); assert.ok(owns(d, productById('skin:galaxy')));
  assert.equal(buyProduct(d, 'skin:galaxy'), null, 'ikkinchi marta sotilmaydi');
  assert.ok(equipProduct(d, 'skin:galaxy')); assert.equal(d.prem.on.skin, 'galaxy'); assert.ok(equipProduct(d, 'skin:galaxy')); assert.equal(d.prem.on.skin, '');
  const c1 = productById('bundle:c1'); assert.ok(c1 && allProducts().includes(c1)); assert.deepEqual(c1.bundle.items, ['magnet:gold'], 'paketga rank qo\'shilmaydi');
  const c0 = d.coins, g = grantProduct(d, 'bundle:c1'); assert.equal(d.coins - c0, 7000); assert.equal(d.items.heart, 3); assert.deepEqual(g.items, ['magnet:gold']);
  grantProduct(d, 'rank:theOne'); grantProduct(d, 'outfit:genesis'); grantProduct(d, 'hero:nurbek'); grantProduct(d, 'trail:trAurora');
  assert.ok(d.rank.own.includes('theOne') && d.heroes.includes('nurbek') && d.prog.cos.own.includes('trAurora'));
  assert.deepEqual(outfitsOwned(d), ['theOne', 'genesis']);
  addRank(d, 'supreme'); assert.ok(!outfitsOwned(d).includes('supreme'), 'o\'chirilgan kiyim kiyilmaydi');
  assert.deepEqual(cleanPrem({ own: ['skin:galaxy', 'bad', 'bundle:mega'], on: { skin: 'galaxy', fx: 'nova' } }).on, { skin: 'galaxy', style: '', shield: '', magnet: '', fx: '' });
  applyPremiumConfig({});
  // premium qahramon oddiy do'konda sotilmaydi, bepul ham emas
  for (const id of ['nurbek', 'oyqiz']) { assert.ok(HEROES.find((h) => h.id === id).premium); assert.ok(!FREE_HEROES.includes(id)); assert.equal(heroPrice(HEROES.find((h) => h.id === id)).enabled, false); }
});

test('saqlash: eski yozuv ko\'chadi, premium hech qachon yo\'qolmaydi, server sozlamasi qo\'llanadi', () => {
  resetConfig();
  const st = mem(); st.setItem('toshkent-runner-v1', JSON.stringify({ v: 2, coins: 100, upgrades: { magnet: 5, shield: 3 } }));
  const s = new Save(st);
  assert.equal(s.data.abil.magnet, 10); assert.equal(s.data.abil.shield, 6); assert.equal(s.data.upgrades.magnet, 5);
  assert.equal(s.data.rank.own.length, 0); assert.equal(s.data.prem.own.length, 0);
  s.data.coins = 1e6;
  assert.ok(s.buyAbility('luck')); assert.equal(s.data.abil.luck, 1);
  assert.ok(s.buyAbility('magnet') === false, '10-bosqich — to\'liq');
  s.grantProduct('rank:creator'); s.grantProduct('style:ninja'); s.grantProduct('hero:oyqiz'); s.grantProduct('trail:trPlasma');
  assert.ok(s.wearOutfit('creator')); assert.equal(s.data.rank.outfit, 'creator'); assert.equal(s.wearOutfit('diamond'), false);
  s.data.rank.own.unshift('diamond'); s.write();
  const again = new Save(st);
  assert.deepEqual(again.data.rank.own, ['diamond', 'creator']); assert.equal(again.data.rank.outfit, 'creator'); assert.equal(again.data.abil.luck, 1);
  again.reset();
  assert.deepEqual(again.data.rank.own, ['creator'], 'premium rank qoladi, o\'yinda ochilgani — yo\'q');
  assert.ok(again.data.prem.own.includes('style:ninja') && again.data.heroes.includes('oyqiz') && again.data.prog.cos.own.includes('trPlasma'));
  assert.equal(again.data.abil.luck, 0); assert.equal(again.data.coins, 0);
  assert.equal(again.checkRanks().length, 0, 'qayta mukofot yo\'q');
  // server sozlamasi: ranklar, qobiliyatlar va premium bir yo'la
  applyConfig({ sections: { ranks: { ranks: { diamond: { cond: { level: 2 } } } }, abilities: { coin: { step: 4 } }, premium: { products: { 'fx:nova': { currency: 'coins', cost: 900 } } } } });
  assert.equal(abilityEffects({ coin: 10 }).coin, 40); assert.equal(productPrice(productById('fx:nova')).currency, 'coins');
  assert.equal(rankState(fresh().data, RANKS[0]).conds[0].goal, 2);
  resetConfig();
  assert.equal(abilityEffects({ coin: 10 }).coin, 20);
});

test('bot qobiliyatlar va ranklar bilan yuguradi: xato yo\'q, omad noyob bonuslarni ko\'paytiradi', async () => {
  resetConfig();
  const { Bot } = await import('./bot.js'), { makeRng } = await import('../js/logic/rng.js');
  const count = (mods) => {
    const r = new Run({ seed: 99, mods }), bot = new Bot(r, makeRng(3)); let rare = 0, all = 0;
    for (let i = 0; i < 60 * 90 && !r.over; i++) { bot.tick(1 / 60); r.step(1 / 60); r.events.length = 0; }
    r.track.ensure(r.s + 6000);
    for (const k of r.track.picks) { all++; if ((POWER_DEFS[k.type]?.w ?? 99) < 10) rare++; }
    return { rare: rare / Math.max(1, all), r };
  };
  const base = count(legacyMods({})), lucky = count({ ...legacyMods({}), luck: 80, hits: 2, shield: 5 });
  assert.ok(lucky.r.s > 100, 'yugurdi'); assert.ok(lucky.rare > base.rare, `omad: ${lucky.rare.toFixed(3)} > ${base.rare.toFixed(3)}`);
});
