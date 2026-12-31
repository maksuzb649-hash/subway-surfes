// Iqtisod (olmos, VIP, narx, chegirma, tadbir) va server sozlamasini qo'llash sinovlari. DOM siz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PHYS, POWERS, HEROES } from '../js/config.js';
import { MISSIONS, DAILY, REWARD, missionReward, fixMissionSlots, ACHIEVEMENTS } from '../js/logic/progress.js';
import * as E from '../js/logic/economy.js';
import { Save } from '../js/core/storage.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const NOW = Date.parse('2027-01-10T12:00:00Z');
const hero = (id) => HEROES.find((h) => h.id === id);
test.afterEach(() => E.resetConfig());

test('iqtisod: sozlama bo‘lmasa asl narxlar o‘zgarmaydi', () => {
  E.resetConfig();
  assert.deepEqual(E.heroPrice(hero('nilufar'), NOW), { base: 500, cost: 500, discount: 0, currency: 'coins', enabled: true });
  assert.equal(E.upgradeCost('magnet', 0, NOW).cost, 250);
  assert.equal(E.upgradeCost('magnet', 5, NOW), null);
  assert.equal(E.itemPrice('heart', NOW).cost, 400);
  assert.equal(E.subPlans(NOW).find((p) => p.id === 'vip7').cost, 60);
  assert.equal(E.coinPacks(NOW).length, 3);
  assert.deepEqual(E.diamondPacks(), [], 'to‘lov ulanmagan: pullik olmos paketlari ko‘rsatilmaydi');
  assert.equal(PHYS.speedStart, E.DEFAULTS.speed.start);
  assert.ok(E.SHOP_TABS.every((k) => E.tabEnabled(k)));
});

test('narx: admin narxi, valyuta, chegirma va sotuvdan olish', () => {
  E.applyConfig({ sections: { prices: {
    heroes: { nilufar: { cost: 350, discount: 20, currency: 'diamonds' }, temirjon: { enabled: false }, bola: { cost: 999 } },
    items: { boost: { enabled: false }, heart: { cost: 410, max: 3 } },
    upgrades: { shield: { costs: [100, 200, 300, 400, 500], discount: 10 } },
    subs: { vip30: { cost: 150 } },
  } } }, { now: NOW });
  assert.deepEqual(E.heroPrice(hero('nilufar'), NOW), { base: 350, cost: 280, discount: 20, currency: 'diamonds', enabled: true });
  assert.equal(E.heroPrice(hero('temirjon'), NOW).enabled, false);
  assert.equal(E.heroPrice(hero('bola'), NOW).cost, 0, 'bepul qahramon narxlanmaydi');
  assert.equal(E.itemPrice('boost', NOW).enabled, false);
  assert.deepEqual([E.itemPrice('heart', NOW).cost, E.itemPrice('heart', NOW).max], [410, 3]);
  assert.equal(E.upgradeCost('shield', 2, NOW).cost, 270);
  assert.equal(E.subPlans(NOW).find((p) => p.id === 'vip30').cost, 150);
});

test('narx: chegaradan tashqari qiymatlar e’tiborsiz (asl qiymat qoladi)', () => {
  E.applyConfig({ sections: { prices: { heroes: { nilufar: { cost: -5, discount: 95 } }, items: { heart: { cost: 1.5, max: 500 } }, upgrades: { magnet: { costs: [1, 2] } } } } }, { now: NOW });
  const p = E.heroPrice(hero('nilufar'), NOW);
  assert.equal(p.base, 500); assert.equal(p.discount, 0);
  assert.deepEqual([E.itemPrice('heart', NOW).cost, E.itemPrice('heart', NOW).max], [400, 9]);
  assert.equal(E.upgradeCost('magnet', 1, NOW).cost, 600);
});

test('tadbir: chegirma mahsulot chegirmasi bilan birga (ko‘pi bilan 90%), ko‘paytmalar', () => {
  const ev = { id: 1, title: 'Navro‘z', from: new Date(NOW - 36e5).toISOString(), to: new Date(NOW + 36e5).toISOString(), coinMul: 2, diamondMul: 3, discount: 10 };
  E.applyConfig({ sections: { prices: { heroes: { nilufar: { discount: 20 } } } }, events: [ev, { ...ev, id: 2, title: 'Eski', to: new Date(NOW - 1000).toISOString() }] }, { now: NOW });
  assert.equal(E.activeEvents(NOW).length, 1);
  assert.equal(E.totalDiscount(20, NOW), 28);
  assert.equal(E.heroPrice(hero('nilufar'), NOW).cost, 360);
  assert.equal(E.totalDiscount(90, NOW), 90);
  const b = E.runBonus(100, 4, { tier: 'vip', until: NOW + 864e5 }, NOW);
  assert.equal(b.coins, 100 * 2 * E.PERKS.vip.coinMul - 100);
  assert.equal(b.diamonds, 4 * E.ECONOMY.gemDiamonds * 3);
  assert.deepEqual(b.parts.map((x) => x.key), ['event', 'vip']);
  assert.deepEqual(E.runBonus(100, 0, { tier: 'vip', until: NOW - 1 }, NOW + 2 * 36e5), { coins: 0, diamonds: 0, parts: [] }, 'tadbir va obuna tugagan');
});

test('iqtisod va missiyalar sozlamasi; kamida 3 missiya yoqilgan qoladi', () => {
  E.applyConfig({ sections: { economy: { coinMul: 1.5, gemDiamonds: 2, dailyDiamonds: 7, perks: { vip: { coinMul: 3, dailyCoins: 900, dailyDiamonds: 5 } } },
    missions: { rewardMul: 2, achMul: 0.5, dailyCoins: 1000, list: { run500: { coins: 77, xp: 5 }, coins100: { enabled: false } } } } }, { now: NOW });
  assert.equal(E.ECONOMY.coinMul, 1.5); assert.equal(E.ECONOMY.dailyDiamonds, 7);
  assert.deepEqual(E.PERKS.vip, { coinMul: 3, dailyCoins: 900, dailyDiamonds: 5 });
  assert.equal(DAILY.coins, 1000); assert.equal(REWARD.mission, 2);
  const run500 = MISSIONS.find((m) => m.id === 'run500');
  assert.deepEqual(missionReward(run500, 0), { coins: 154, xp: 5 }, 'ko‘paytma tangaga, tajriba o‘zgarmaydi');
  assert.equal(MISSIONS.find((m) => m.id === 'coins100').off, true);
  assert.equal(ACHIEVEMENTS[0].coins, Math.round(E.DEFAULTS.achievements[ACHIEVEMENTS[0].id] * 0.5));
  // eskirgan joy (o'chirilgan missiya) almashtiriladi
  const p = new Save(mem()).data.prog; p.missions.slots = [MISSIONS.findIndex((m) => m.id === 'coins100'), 0, 2];
  assert.equal(fixMissionSlots(p), true); assert.ok(p.missions.slots.every((i) => !MISSIONS[i].off));
  E.applyConfig({ sections: { missions: { list: Object.fromEntries(MISSIONS.slice(0, MISSIONS.length - 2).map((m) => [m.id, { enabled: false }])) } } });
  assert.ok(MISSIONS.every((m) => !m.off), '3 tadan kam qolsa hammasi yoqiladi');
});

test('tezlik va bonus davomiyligi yugurish paytida o‘zgarmaydi (game: false), keyin qo‘llanadi', () => {
  const s0 = PHYS.speedStart, b0 = POWERS.shield.base;
  E.applyConfig({ sections: { speed: { start: 15, max: 30, ramp: 3000 }, powers: { shield: { base: 20, per: 2 } } } }, { game: false });
  assert.equal(PHYS.speedStart, s0); assert.equal(POWERS.shield.base, b0);
  E.applyGame();
  assert.equal(PHYS.speedStart, 15); assert.equal(POWERS.shield.base, 20);
  E.applyConfig({ sections: { speed: { start: 99 } } });
  assert.equal(PHYS.speedStart, E.DEFAULTS.speed.start, 'chegaradan tashqari — asl qiymat');
  E.resetConfig();
  assert.equal(POWERS.shield.base, E.DEFAULTS.powers.shield.base);
});

test('do‘kon bo‘limlari va bildirishnoma; hammasi o‘chirilsa — hammasi ochiq', () => {
  E.applyConfig({ sections: { shop: { tabs: { vip: false, coins: false } }, notice: { enabled: true, text: '  Salom  ', color: 'red' } } }, { now: NOW });
  assert.equal(E.tabEnabled('vip'), false); assert.equal(E.tabEnabled('powers'), true);
  assert.deepEqual(E.live().notice, { text: 'Salom', color: 'red', until: 0 });
  E.applyConfig({ sections: { shop: { tabs: Object.fromEntries(E.SHOP_TABS.map((k) => [k, false])) }, notice: { enabled: true, text: 'x', until: new Date(NOW - 1).toISOString() } } }, { now: NOW });
  assert.ok(E.SHOP_TABS.every((k) => E.tabEnabled(k)));
  assert.equal(E.live().notice, null, 'muddati o‘tgan bildirishnoma ko‘rinmaydi');
});

test('reklama: faqat https havola va ma’lum joylar', () => {
  E.applyConfig({ ads: [
    { id: 1, title: 'A', url: 'https://example.com/x?a=1', placements: ['menu', 'shop', 'bad'] },
    { id: 2, title: 'B', url: 'http://example.com', placements: ['menu'] },
    { id: 3, title: 'C', url: 'javascript:alert(1)', placements: ['menu'] },
    { id: 4, title: '', url: 'https://example.com', placements: ['menu'] },
    { id: 5, title: 'D', url: 'https://example.com', placements: ['over'], to: new Date(NOW - 1).toISOString() },
  ] });
  assert.deepEqual(E.adsFor('menu', NOW).map((a) => a.id), [1]);
  assert.deepEqual(E.live().ads[0].placements, ['menu', 'shop']);
  assert.deepEqual(E.adsFor('over', NOW), []);
  for (const u of ['https://t.me/x', 'https://a.uz:8443/p#q']) assert.ok(E.safeUrl(u), u);
  for (const u of ['http://a.uz', 'https://', 'https://a', 'data:text/html,1', 'https://a.uz/ x']) assert.ok(!E.safeUrl(u), u);
});

test('xotira: olmos bilan qahramon, VIP, tanga paketi, sovg‘a, obuna sovg‘asi', () => {
  E.applyConfig({ sections: { prices: { heroes: { nilufar: { cost: 50, currency: 'diamonds' } } } } });
  const s = new Save(mem()), d = s.data, DAY = 864e5;
  d.coins = 5000; d.diamonds = 200;
  assert.equal(s.buyHero('nilufar'), true); assert.deepEqual([d.coins, d.diamonds], [5000, 150], 'premium qahramon olmosga');
  assert.equal(s.buySub('vip7', NOW), true); assert.deepEqual(d.sub, { tier: 'vip', until: NOW + 7 * DAY }); assert.equal(d.diamonds, 90);
  assert.equal(s.buySub('premium7', NOW), false, 'VIP faol paytida premium olinmaydi'); assert.equal(d.diamonds, 90);
  assert.equal(s.buySub('vip7', NOW), true); assert.equal(d.sub.until, NOW + 14 * DAY, 'bir xil tur — muddat uzayadi'); assert.equal(d.diamonds, 30);
  assert.equal(s.buySub('vip30', NOW), false, 'olmos yetmaydi'); assert.equal(d.diamonds, 30);
  assert.equal(s.buyCoinPack('cp1', NOW), true); assert.deepEqual([d.coins, d.diamonds], [6000, 20]);
  s.reward(5, 3); assert.deepEqual([d.coins, d.diamonds, d.stats.diamonds], [6005, 23, 3]);
  s.reward(-99999, 0); assert.equal(d.coins, 0, 'balans manfiy bo‘lmaydi');
  assert.deepEqual(s.subDaily('2027-01-10', NOW), { tier: 'vip', coins: E.PERKS.vip.dailyCoins, diamonds: E.PERKS.vip.dailyDiamonds });
  assert.equal(s.subDaily('2027-01-10', NOW), null, 'kuniga bir marta');
  assert.equal(s.subDaily('2027-02-10', NOW + 31 * DAY), null, 'obuna tugagan');
  d.granted.push(41); s.reset(); assert.deepEqual(s.data.granted, [41], 'qayta boshlash olingan sovg‘ani unutmaydi');
  assert.equal(s.data.diamonds, 0);
});

test('xotira: eski saqlangan ma’lumotda olmos va obuna maydonlari to‘g‘ri tiklanadi', () => {
  const st = mem(); st.setItem('toshkent-runner-v1', JSON.stringify({ coins: 12, diamonds: -4, sub: { tier: 'hacker', until: 'x' }, granted: [1, 'a', -2, 3] }));
  const s = new Save(st);
  assert.equal(s.data.coins, 12, 'eski xotira o‘qildi');
  assert.equal(s.data.diamonds, 0); assert.ok(!E.subTier(s.data.sub)); assert.deepEqual(s.data.granted, [1, 3]);
});
