import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS } from '../js/logic/regions.js';

// Viloyat grafikasi o'yinga xalal bermasligi: bo'laklar xatosiz quriladi, odamlar yugurish yo'laklariga
// chiqmaydi, bezaklar va darvozalar poyezd tomi va jetpak balandligiga tushmaydi.
// three.js o'rnatilmagan bo'lsa (faqat brauzerda ishlatilsa), sinov o'tkazib yuboriladi.

async function load() {
  try {
    return { B: await import('../js/render/builder.js'), R: await import('../js/logic/rng.js'), L: await import('../js/render/kit/life.js'), S: await import('../js/logic/spots.js'), C: await import('../js/logic/residents.js') };
  } catch { return null; }
}

/** O'yindagidek: bo'lak, keyin kundalik hayot (kit/life.js), keyin aholi joylari geometriya bilan tekshiriladi */
function build(m, fn, seed, info) {
  const b = new m.B.Builder(), d = new m.B.Builder(); b.d = d;
  const it = fn(b, m.R.makeRng(seed));
  if (it && it.next) for (let s = it.next(); !s.done; s = it.next());
  if (['old', 'city', 'park'].includes(info.scene)) m.L.life(b, info);
  const geos = [b.vc ? b.build() : null, d.vc ? d.build() : null].filter(Boolean);
  const npcs = m.S.freeSpots([...b.npcs, ...d.npcs], geos.map((g) => ({ p: g.attributes.position.array, i: g.index.array })));
  return { geos, npcs };
}

/** Yo'lak ustidagi taqiqlangan hajm: |x| < hw va y0 < y < y1 */
function intrudes(geos, hw, y0, y1) {
  for (const g of geos) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < hw && p[i + 1] > y0 && p[i + 1] < y1) return [p[i], p[i + 1], p[i + 2]];
  }
  return null;
}

test('viloyatlar: hamma bo\'laklar quriladi, o\'yin maydoniga hech narsa kirmaydi', async (t) => {
  const m = await load(); if (!m) { t.skip('three.js topilmadi'); return; }
  const all = {};
  for (const [index, key] of REGIONS.entries()) {
    const def = (await import(`../js/render/regions/${key}.js`)).default, acts = {};
    assert.ok(def.sky && def.skyline && def.gate && !def.people, `${key}: sozlamalar to'liq (eski kiyim ro'yxati yo'q)`);
    for (const name of Object.keys(def.scenes)) {
      def.scenes[name].forEach((fn, k) => {
        const { geos, npcs } = build(m, fn, k * 17 + 5, { key, index, scene: name, k }), where = `${key}/${name}${k}`;
        for (const p of npcs) { const c = m.C.cast(p, key); if (c) { acts[c.act] = (acts[c.act] || 0) + 1; all[c.act] = (all[c.act] || 0) + 1; } }
        const verts = geos.reduce((a, g) => a + g.attributes.position.count, 0);
        assert.ok(verts > 500 && verts < 45000, `${where}: ${verts} uch`);
        // Ochiq joyda: |x| < 4,1 m (poyezd chetidan 0,4 m nari) jetpakdagi boshgacha (7,5 m) va zaxira; tunnelda poyezd tomida sakragan boshgacha (7,25 m)
        const bad = name === 'metro' ? intrudes(geos, 3.0, 0.45, 7.5) : intrudes(geos, 4.1, 0.45, 8.4);
        assert.equal(bad, null, `${where}: yo'lak ustida narsa bor ${JSON.stringify(bad)}`);
        for (const p of npcs) {
          assert.ok(Math.abs(p.x) >= 5.1, `${where}: odam yo'lakda (x=${p.x.toFixed(2)})`);
          if (p.walk) assert.ok(Math.abs(p.walk[0]) >= 5.1 && Math.abs(p.walk[2]) >= 5.1, `${where}: yuruvchi yo'lakka chiqadi`);
        }
      });
    }
    const g = new m.B.Builder(); def.gate(g); const gate = g.build();
    assert.equal(intrudes([gate], 4.7, 0.4, 10.4), null, `${key}: darvoza yo'lak ustida pastda`);
    // har viloyatda: yuruvchilar, suhbatlashayotgan yoki o'ynayotganlar
    const total = Object.values(acts).reduce((a, n) => a + n, 0);
    assert.ok(total >= 20 && acts.walk >= 4 && (acts.chat || 0) + (acts.play || 0) >= 4, `${key}: aholi kam ${JSON.stringify(acts)}`);
  }
  // butun o'yin bo'ylab: o'tirgan bobolar, suhbat, rastadagi sotuvchilar, dalada dehqonlar, quruvchilar, o'ynayotgan bolalar
  for (const [a, n] of Object.entries({ sit: 40, chat: 60, vend: 60, farm: 10, build: 6, carry: 6, play: 40 })) assert.ok((all[a] || 0) >= n, `${a}: ${all[a] || 0} < ${n}`);
});
