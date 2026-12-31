import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS } from '../js/logic/regions.js';

// Viloyat grafikasi o'yinga xalal bermasligi: bo'laklar xatosiz quriladi, odamlar yugurish yo'laklariga
// chiqmaydi, bezaklar va darvozalar poyezd tomi va jetpak balandligiga tushmaydi.
// three.js o'rnatilmagan bo'lsa (faqat brauzerda ishlatilsa), sinov o'tkazib yuboriladi.

async function load() {
  try { return { B: await import('../js/render/builder.js'), R: await import('../js/logic/rng.js') }; } catch { return null; }
}

function build(B, R, fn, seed) {
  const b = new B.Builder(), d = new B.Builder(); b.d = d;
  const it = fn(b, R.makeRng(seed));
  if (it && it.next) for (let s = it.next(); !s.done; s = it.next());
  const npcs = [...b.npcs, ...d.npcs];
  const geos = [b.vc ? b.build() : null, d.vc ? d.build() : null].filter(Boolean);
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
  const A = await import('../js/logic/aholi.js'), A_SET = (await import('../js/logic/voices.js')).SETTING, allRoles = [];
  for (const key of REGIONS) {
    const def = (await import(`../js/render/regions/${key}.js`)).default;
    assert.ok(def.sky && def.skyline && def.gate, `${key}: sozlamalar to'liq`);
    assert.equal(def.people, undefined, `${key}: eski odamlar kiyimi olib tashlangan`);
    const roles = new Set();
    for (const name of Object.keys(def.scenes)) {
      def.scenes[name].forEach((fn, k) => {
        const { geos, npcs } = build(m.B, m.R, fn, k * 17 + 5), where = `${key}/${name}${k}`;
        const verts = geos.reduce((a, g) => a + g.attributes.position.count, 0);
        assert.ok(verts > 500 && verts < 45000, `${where}: ${verts} uch`);
        // Ochiq joyda: |x| < 4,1 m (poyezd chetidan 0,4 m nari) jetpakdagi boshgacha (7,5 m) va zaxira; tunnelda poyezd tomida sakragan boshgacha (7,25 m)
        const bad = name === 'metro' ? intrudes(geos, 3.0, 0.45, 7.5) : intrudes(geos, 4.1, 0.45, 8.4);
        assert.equal(bad, null, `${where}: yo'lak ustida narsa bor ${JSON.stringify(bad)}`);
        for (const p of npcs) {
          const c = A.cast(p, A_SET[key]); if (c) roles.add(c.act.split('-')[0]);
          if (c) assert.ok(A.CAST[c.id], `${where}: noma'lum personaj ${c.id}`);
          assert.ok(Math.abs(p.x) >= 5.1, `${where}: odam yo'lakda (x=${p.x.toFixed(2)})`);
          if (p.walk) assert.ok(Math.abs(p.walk[0]) >= 5.1 && Math.abs(p.walk[2]) >= 5.1, `${where}: yuruvchi yo'lakka chiqadi`);
        }
      });
    }
    for (const need of ['walk']) assert.ok(roles.has(need), `${key}: aholida ${need} yo'q (${[...roles]})`);
    allRoles.push(...roles);
    const g = new m.B.Builder(); def.gate(g); const gate = g.build();
    assert.equal(intrudes([gate], 4.7, 0.4, 10.4), null, `${key}: darvoza yo'lak ustida pastda`);
  }
  // Hamma ishlar o'yinda uchraydi: o'tirish, savdo, suhbat, dala, qurilish, bolalar o'yini, yurish
  for (const need of ['sit', 'sell', 'chat', 'farm', 'build', 'play', 'walk', 'carry', 'police']) assert.ok(allRoles.includes(need), `aholida ${need} yo'q`);
});
