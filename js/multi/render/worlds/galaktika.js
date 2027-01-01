import { CHUNK, LANE_X, CAR_LEN, ROOF_Y, PI, hcyl, zcyl, rock, crystal, cluster, ring, scatter, along, wideOf, spanOf, SPAN, ramp, carSpan, roundProfile } from '../kit.js';

// GALAKTIKA — yulduzlar va sayyoralar orasidagi kosmik relslar. Yer yo'q: yo'l bo'shliqda suzib turadi.
// Ulkan halqali sayyora, yulduz changi, kosmik tunnellar (halqalar), yorqin asteroidlar, kosmik stansiya.

const C = { hull: 0xd6ddec, dark: 0x262b44, steel: 0x7d87a6, cyan: 0x5be0ff, pink: 0xff5bd6, violet: 0x8f7bff, orange: 0xff9a3c, rockA: 0x4a4466, rockB: 0x6d6294, gold: 0xffd27a };

// ---------- Yo'l: suzuvchi temir palub, nurli relslar ----------
function track(b, r, far) {
  b.box(0, -0.42, -CHUNK / 2, 8.7, 0.3, CHUNK, { c: 0x161a2e, top: 0x1f2440, skip: '', gloss: 0.3, metal: 0.6 });
  for (const s of [-1, 1]) {
    b.box(s * 4.38, -0.2, -CHUNK / 2, 0.16, 0.12, CHUNK, { c: C.cyan, glow: 1, skip: 'b' });          // chetdagi nur chizig'i
    b.box(s * 4.2, -0.3, -CHUNK / 2, 0.5, 0.2, CHUNK, { c: C.steel, skip: 'b', metal: 0.7, gloss: 0.5 });
  }
  const step = far ? 5 : 2.5;
  for (const X of LANE_X) {
    for (let t = step / 2; t < CHUNK; t += step) b.box(X, -0.14, -t, 2.1, 0.08, 0.24, { c: 0x1e2238, top: 0x2c3152, skip: 'b', metal: 0.6, gloss: 0.3 });
    b.box(X, -0.13, -CHUNK / 2, 0.26, 0.02, CHUNK, { c: C.violet, glow: 0.22, skip: 'b' });          // yo'lak o'rtasidagi ingichka nur
    for (const s of [-1, 1]) {
      b.box(X + s * 0.76, -0.06, -CHUNK / 2, 0.07, 0.1, CHUNK, { c: 0x9fe9ff, glow: 0.55, skip: 'b' });
      if (!far) b.box(X + s * 0.76, -0.12, -CHUNK / 2, 0.22, 0.06, CHUNK, { c: C.steel, metal: 0.8, gloss: 0.6, skip: 'b' });
    }
  }
  if (far) return;
  // palub ostidagi ferma va chiroqlar
  for (let t = 0; t < CHUNK; t += 10) {
    for (const s of [-1, 1]) b.tube([[s * 3.8, -0.55, -t], [0, -2.6, -t - 5], [s * 3.8, -0.55, -t - 10]], 0.09, 4, { c: C.steel, metal: 0.6 });
    b.ball(0, -2.7, -t - 5, 0.22, 0.22, 0.22, { seg: 6, rows: 4, c: C.pink, glow: 1 });
  }
  zcyl(b, 0, -2.6, -CHUNK / 2, 0.2, CHUNK, 6, { c: C.steel, metal: 0.6 });
}

// ---------- Manzara bo'laklari ----------
function asteroid(b, r, x, y, z, s) {
  rock(b, x, y, z, s, s * r.range(0.6, 0.9), s * r.range(0.7, 1), { c: C.rockA, top: C.rockB }, r.int(1, 99));
  if (r.chance(0.55)) cluster(b, r, x + r.range(-0.3, 0.3) * s, y + s * 0.55, z, r.int(2, 4), s * r.range(0.7, 1.2), s * 0.16, { c: r.pick([C.violet, C.cyan, C.pink]), glow: 0.85 });
}
function beacon(b, x, z, col) {
  b.cyl(x, -0.5, z, 0.12, 0.09, 2.6, 6, { c: C.steel, metal: 0.6 });
  b.ball(x, 2.2, z, 0.2, 0.2, 0.2, { seg: 6, rows: 4, c: col, glow: 1 });
  ring(b, x, 2.2, z, 0.42, 0.04, { c: col, glow: 0.8, tseg: 4 }, 'y', 14);
}
function buoys(b) { along(10, (z) => { beacon(b, -6.2, z, C.cyan); beacon(b, 6.2, z - 5, C.pink); }, 3); }

/** Kosmik stansiya bo'lagi: modul, quyosh panellari, antenna */
function station(b, r, x, y, z, k = 1) {
  zcyl(b, x, y, z, 2.4 * k, 12 * k, 14, { c: C.hull, gloss: 0.5, metal: 0.4 });
  for (const dz of [-5, 0, 5]) ring(b, x, y, z + dz * k, 2.5 * k, 0.14 * k, { c: C.dark, metal: 0.6 }, 'x', 18);
  for (const s of [-1, 1]) {
    b.box(x + s * 5.5 * k, y - 0.05, z, 7 * k, 0.1, 3.4 * k, { c: 0x2446a8, top: 0x3a6cff, topGlow: 0.15, skip: '', gloss: 0.8 });
    hcyl(b, x + s * 2.6 * k, y, z, 0.12, 2.2 * k, 6, { c: C.steel });
  }
  b.cyl(x, y + 2.3 * k, z, 0.08, 0.05, 4 * k, 5, { c: C.steel });
  b.ball(x, y + 6.4 * k, z, 0.25, 0.25, 0.25, { seg: 6, rows: 4, c: C.orange, glow: 1 });
  for (let i = 0; i < 6; i++) b.box(x + (i % 2 ? 1 : -1) * 2.3 * k, y + 0.6, z - 5 * k + i * 2 * k, 0.1, 0.5, 0.9, { c: C.cyan, glow: 1, skip: '' });
}

/** Katta aylanma halqa (uzoqdagi stansiya) */
function bigRing(b, x, y, z, R) {
  ring(b, x, y, z, R, 0.9, { c: C.hull, metal: 0.4, gloss: 0.5, tseg: 8 }, 'x', 40);
  ring(b, x, y, z, R - 1.1, 0.18, { c: C.cyan, glow: 1, tseg: 4 }, 'x', 40);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.tube([[x, y, z], [x, y + Math.sin(a) * R, z + Math.cos(a) * R]], 0.22, 5, { c: C.steel }); }
  b.ball(x, y, z, 2, 2, 2, { seg: 12, rows: 8, c: C.hull, top: 0xffffff, gloss: 0.6 });
}

const A = [
  function* (b, r) { buoys(b); yield; scatter(r, 5, 12, 70, (x, z) => asteroid(b, r, x, r.range(-6, 16), z, r.range(1.2, 4.5))); yield; },
  function* (b, r) { buoys(b); yield; asteroid(b, r, -26, 6, -18, 9); asteroid(b, r, 34, -4, -28, 7); yield; scatter(r, 3, 14, 50, (x, z) => asteroid(b, r, x, r.range(-4, 10), z, r.range(1, 2.6))); yield; },
];
const B = [
  function* (b, r) { buoys(b); yield; station(b, r, -24, 8, -20, 1); yield; station(b, r, 38, 16, -14, 1.3); yield; scatter(r, 2, 14, 40, (x, z) => asteroid(b, r, x, r.range(-3, 6), z, r.range(0.8, 1.8))); },
  function* (b, r) { buoys(b); yield; bigRing(b, -46, 14, -20, 17); yield; station(b, r, 30, 4, -24, 0.9); yield; },
];
const Cc = [
  function* (b, r) { buoys(b); yield; for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; cluster(b, r, s * r.range(9, 20), r.range(-3, 2), -r.range(4, 36), r.int(4, 6), r.range(3, 7), r.range(0.5, 0.9), { c: r.pick([C.violet, C.cyan, C.pink]), glow: 0.9 }); } yield; scatter(r, 3, 20, 60, (x, z) => asteroid(b, r, x, r.range(0, 12), z, r.range(1.5, 3))); },
  function* (b, r) { buoys(b); yield; rock(b, -30, -12, -20, 18, 9, 16, { c: C.rockA, top: C.rockB }, 7); cluster(b, r, -26, -4, -20, 6, 9, 1.3, { c: C.violet, glow: 0.9 }); yield; rock(b, 34, -10, -14, 12, 7, 12, { c: C.rockA, top: C.rockB }, 9); cluster(b, r, 30, -4, -12, 5, 7, 1, { c: C.cyan, glow: 0.9 }); yield; },
];
/** Kosmik tunnel: oltiburchak halqalar, ichida nur chiziqlari */
const TUNNEL = [
  function* (b, r) {
    for (let t = 2; t < CHUNK; t += 6) {
      const pts = []; for (let i = 0; i <= 6; i++) { const a = PI / 2 + i / 6 * PI * 2; pts.push([Math.cos(a) * 9, 3.2 + Math.sin(a) * 9, -t]); }
      b.tube(pts, 0.35, 5, { c: C.hull, metal: 0.5, gloss: 0.5 });
      const q = []; for (let i = 0; i <= 6; i++) { const a = PI / 2 + i / 6 * PI * 2; q.push([Math.cos(a) * 8.5, 3.2 + Math.sin(a) * 8.5, -t]); }
      b.tube(q, 0.09, 4, { c: t % 12 < 6 ? C.cyan : C.pink, glow: 1 });
    }
    yield;
    for (const a of [PI * 0.3, PI * 0.7, PI * 1.3, PI * 1.7]) b.box(Math.cos(a) * 8.4, 3.2 + Math.sin(a) * 8.4, -CHUNK / 2, 0.14, 0.14, CHUNK, { c: C.violet, glow: 1, skip: '' });
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:gAster'] = (b, r) => { rock(b, 0, 0.42, -0.25, 1.0, 0.5, 0.42, { c: C.rockA, top: C.rockB, flat: 1 }, 3); cluster(b, r, 0.35, 0.55, -0.25, 3, 0.5, 0.09, { c: C.cyan, glow: 1 }); crystal(b, -0.55, 0.5, -0.2, 0.4, 0.08, { c: C.pink, glow: 1 }, 0.3, 0.4); };
M['low:gBeacon'] = (b) => {
  for (const s of [-1, 1]) { b.box(s * 0.92, 0, -0.25, 0.24, 0.95, 0.3, { c: C.hull, gloss: 0.5 }); b.box(s * 0.92, 0.95, -0.25, 0.26, 0.06, 0.32, { c: C.orange, glow: 1, skip: '' }); }
  b.box(0, 0.38, -0.25, 1.62, 0.34, 0.12, { c: C.orange, glow: 0.8, skip: '' });
  for (let i = -3; i <= 3; i++) b.box(i * 0.22, 0.39, -0.17, 0.1, 0.32, 0.02, { c: C.dark, skip: '' });
  b.box(0, 0.78, -0.25, 1.62, 0.08, 0.1, { c: C.cyan, glow: 1, skip: '' });
};
const beam = (b, w) => {
  for (const s of [-1, 1]) { b.box(s * (w / 2 - 0.12), 0, -0.25, 0.24, 3.05, 0.34, { c: C.hull, gloss: 0.5 }); b.ball(s * (w / 2 - 0.12), 3.1, -0.25, 0.2, 0.2, 0.2, { seg: 6, rows: 4, c: C.cyan, glow: 1 }); }
  b.box(0, 1.3, -0.25, w - 0.3, 0.55, 0.16, { c: C.cyan, glow: 1, skip: '' });
  b.box(0, 1.9, -0.25, w - 0.3, 0.9, 0.3, { c: C.dark, gloss: 0.4, metal: 0.5 });
  b.box(0, 2.15, -0.09, w - 0.6, 0.4, 0.02, { c: C.pink, glow: 0.9, skip: '' });
  b.box(0, 2.8, -0.25, w - 0.2, 0.2, 0.34, { c: C.hull });
};
M['high:gBeam'] = spanOf(beam, SPAN.high); M['wideHigh:gBeamW'] = spanOf(beam, SPAN.wideHigh); M['gantry:gGantry'] = spanOf(beam, SPAN.gantry);
M['wideLow:gAsterW'] = wideOf(M['low:gAster']);
M['mid:gRing'] = (b) => {
  b.box(0, 1.08, -0.15, 2.2, 0.24, 0.2, { c: C.violet, glow: 1, skip: '' });
  for (const s of [-1, 1]) { ring(b, s * 1.12, 1.2, -0.15, 0.32, 0.07, { c: C.hull, metal: 0.5 }, 'x', 14); b.cyl(s * 1.12, 0, -0.15, 0.06, 0.06, 0.9, 5, { c: C.steel }); }
};
M['block:gPod'] = (b) => {
  b.lathe(0, 0, -0.75, [[0.7, 0], [0.95, 0.3], [0.98, 1.6], [0.8, 2.3], [0.35, 2.6], [0.001, 2.62]], 14, { c: C.hull, gloss: 0.6, metal: 0.3 });
  for (const y of [0.5, 1.5]) ring(b, 0, y, -0.75, 0.99, 0.06, { c: C.orange, glow: 0.6 }, 'y', 20);
  for (const a of [0, PI / 2, PI, PI * 1.5]) b.box(Math.sin(a) * 0.96, 1.1, -0.75 + Math.cos(a) * 0.96, 0.32, 0.22, 0.32, { c: C.cyan, glow: 1, skip: '' });
};
M['block:gCrystal'] = (b, r) => { rock(b, 0, 0.2, -0.75, 0.95, 0.3, 0.75, { c: C.rockA, flat: 1 }, 5); cluster(b, r, 0, 0.3, -0.75, 5, 2.3, 0.34, { c: C.violet, glow: 0.95 }); };
M['cart:gCart'] = (b) => {
  b.box(0, 0.35, -1.2, 1.8, 0.5, 2.3, { c: C.hull, top: 0xeef2ff, gloss: 0.4 });
  b.box(0, 0.85, -0.7, 1.2, 0.35, 0.9, { c: C.dark, top: C.cyan, topGlow: 0.5 });
  for (const z of [-0.35, -1.2, -2.05]) for (const s of [-1, 1]) { b.push(s * 0.92, 0.28, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.28, 0.28, 0.16, 10, { c: C.dark, top: C.steel }); b.pop(); }
  b.cyl(0.6, 0.85, -1.9, 0.03, 0.02, 0.8, 4, { c: C.steel }); b.ball(0.6, 1.66, -1.9, 0.08, 0.08, 0.08, { seg: 5, rows: 3, c: C.pink, glow: 1 });
  b.box(0, 0.45, 0.0, 1.6, 0.12, 0.04, { c: C.cyan, glow: 1, skip: '' });
};
M['pit:gVoid'] = (b, r) => {
  b.box(0, -0.02, -0.8, 2.2, 0.05, 1.6, { c: 0x02010a, skip: '' });
  for (let i = 0; i < 14; i++) b.ball(r.range(-0.9, 0.9), 0.0, -r.range(0.1, 1.5), 0.02, 0.02, 0.02, { seg: 4, rows: 2, c: 0xffffff, glow: 1 });
  for (const z of [0.02, -1.62]) b.box(0, 0.0, z, 2.2, 0.07, 0.1, { c: C.pink, glow: 1, skip: '' });
  for (const s of [-1, 1]) rock(b, s * 0.75, 0.15, -0.2 - r.range(0, 1.2), 0.22, 0.14, 0.2, { c: C.rockA }, r.int(1, 50));
};
M['log:gTruss'] = (b) => {
  for (const [y, zz] of [[0.15, -0.2], [0.15, -0.7], [0.65, -0.45]]) hcyl(b, 0, y, zz, 0.08, 2.1, 6, { c: C.steel, metal: 0.7, gloss: 0.5 });
  for (let x = -0.9; x <= 0.9; x += 0.45) { b.tube([[x, 0.15, -0.2], [x + 0.22, 0.65, -0.45], [x + 0.45, 0.15, -0.7]], 0.04, 4, { c: C.hull }); }
  b.ball(0.9, 0.7, -0.45, 0.1, 0.1, 0.1, { seg: 5, rows: 3, c: C.orange, glow: 1 });
};
M['ramp:gRamp'] = (b) => ramp(b, { c: C.dark, top: 0x3e466e, side: C.hull, gloss: 0.4 }, (bb, hw, L, h) => {
  for (let i = 1; i < 8; i++) { const t = i / 8; bb.push(0, h * t + 0.03, -L * t, 0, 1, Math.atan2(h, L)); bb.box(0, 0, 0, 2.0, 0.03, 0.1, { c: C.cyan, glow: 1, skip: '' }); bb.pop(); }
  for (const s of [-1, 1]) bb.tube([[s * hw, 0.1, 0], [s * hw, h + 0.08, -L]], 0.06, 4, { c: C.pink, glow: 1 });
});

// Poyezd: yuk kapsulalari (oq korpus, binafsha chiziq) va tez kosmik shatl (qora, moviy dvigatel nuri)
function cargo(b, head) {
  const [z0, z1] = carSpan(head), prof = roundProfile(1.06, 2.7, 0.62);
  b.extrude(prof, z1, z0, { c: C.hull, gloss: 0.6, metal: 0.2 });
  b.box(0, 0.5, (z0 + z1) / 2, 1.6, 0.3, (z0 - z1) - 1, { c: C.dark, skip: '' });
  for (const s of [-1, 1]) {
    b.box(s * 1.07, 1.9, (z0 + z1) / 2, 0.02, 0.22, (z0 - z1) - 1.2, { c: C.violet, glow: 0.9, skip: '' });
    for (let z = z0 - 1.4; z > z1 + 1; z -= 2.2) b.box(s * 1.06, 2.35, z, 0.03, 0.42, 1.2, { c: C.cyan, glow: 0.8, skip: '' });
  }
  b.box(0, ROOF_Y - 0.02, (z0 + z1) / 2, 1.2, 0.06, (z0 - z1) - 2, { c: C.steel, metal: 0.6, skip: 'b' });
  if (head) {
    b.push(0, 1.97, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.35, 0], [1.3, 0.35], [1.1, 0.7], [0.7, 0.95], [0.001, 1.05]], 16, { c: C.hull, gloss: 0.6 }); b.pop();
    b.ball(0, 2.45, z0 + 0.55, 0.78, 0.42, 0.5, { seg: 12, rows: 6, c: 0x7fe8ff, glow: 0.45, gloss: 1 });
    for (const s of [-1, 1]) b.ball(s * 0.62, 1.05, z0 + 0.72, 0.15, 0.15, 0.08, { seg: 6, rows: 4, c: 0xffffff, glow: 1 });
    b.box(0, 1.5, z0 + 0.86, 1.2, 0.08, 0.04, { c: C.violet, glow: 1, skip: '' });
  }
}
function shuttle(b, head) {
  const [z0, z1] = carSpan(head), prof = [[-1.08, 0.5], [1.08, 0.5], [1.1, 1.4], [0.95, 2.8], [0.5, 3.32], [-0.5, 3.32], [-0.95, 2.8], [-1.1, 1.4]];
  b.extrude(prof, z1, z0, { c: 0x1b1e33, gloss: 0.7, metal: 0.6 });
  for (const s of [-1, 1]) { b.box(s * 1.09, 1.35, (z0 + z1) / 2, 0.03, 0.12, (z0 - z1) - 0.6, { c: C.cyan, glow: 1, skip: '' }); b.box(s * 1.02, 2.5, (z0 + z1) / 2, 0.03, 0.3, (z0 - z1) - 2, { c: C.pink, glow: 0.7, skip: '' }); }
  if (head) { b.push(0, 1.9, z0, 0, 1); b.lathe(0, 0, 0, [[1.1, 0], [0.9, 1.2], [0.4, 2.2], [0.001, 2.5]], 10, { c: 0x1b1e33, gloss: 0.7, metal: 0.6 }); b.pop(); b.ball(0, 2.6, z0 + 0.8, 0.7, 0.4, 1.1, { seg: 10, rows: 6, c: C.cyan, glow: 0.7, gloss: 1 }); }
  else for (const s of [-1, 1]) { zcyl(b, s * 0.7, 0.8, z1 + 0.6, 0.3, 0.6, 10, { c: C.steel }); b.disc(s * 0.7, 0.8, z1 + 0.29, 0.26, 10, { c: C.cyan, glow: 1 }); }
}
M['train:gCargo:head'] = (b) => cargo(b, true); M['train:gCargo:car'] = (b) => cargo(b, false);
M['train:gShuttle:head'] = (b) => shuttle(b, true); M['train:gShuttle:car'] = (b) => shuttle(b, false);

// Harakatlanuvchilar: yonib tushadigan meteor, uchar dron, dumalab keladigan asteroid
M['block:gMeteor'] = (b, r) => {
  rock(b, 0, 1.2, -0.75, 1.0, 1.15, 0.8, { c: 0x3a2020, top: 0x5a3030 }, 11);
  for (let i = 0; i < 9; i++) { const a = r.range(0, PI * 2), y = r.range(0.4, 2); b.box(Math.cos(a) * 0.85, y, -0.75 + Math.sin(a) * 0.7, 0.08, r.range(0.3, 0.7), 0.08, { c: C.orange, glow: 1, skip: '' }); }
  b.ball(0, 2.3, -0.75, 0.7, 0.9, 0.6, { seg: 8, rows: 5, c: 0xffb347, glow: 1 });
};
M['high:gDrone'] = (b) => {
  b.lathe(0, 1.7, -0.25, [[0.001, 0], [1.05, 0.15], [1.05, 0.35], [0.5, 0.75], [0.001, 0.8]], 18, { c: C.hull, gloss: 0.6, metal: 0.4 });
  ring(b, 0, 1.95, -0.25, 1.06, 0.07, { c: C.cyan, glow: 1 }, 'y', 24);
  b.ball(0, 1.6, -0.25, 0.32, 0.22, 0.32, { seg: 10, rows: 5, c: C.pink, glow: 1 });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; b.cyl(Math.cos(a) * 0.9, 1.25, -0.25 + Math.sin(a) * 0.9, 0.04, 0.04, 0.5, 4, { c: C.steel }); }
  b.cyl(0, 2.5, -0.25, 0.03, 0.02, 0.5, 4, { c: C.steel });
};
M['low:gRoll'] = (b, r) => { rock(b, 0, 0, 0, 0.55, 0.55, 0.55, { c: C.rockA, top: C.rockB }, 17); for (let i = 0; i < 5; i++) { const a = i * 1.26; crystal(b, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0, 0.32, 0.07, { c: C.cyan, glow: 1 }, 0, 0, a); } };
// Dunyoning maxsus bonusi: Nol gravitatsiya — halqali kichik sayyora
M['pick:w:galaktika'] = (b) => {
  b.ball(0, 0, 0, 0.36, 0.36, 0.36, { seg: 14, rows: 9, c: 0x6b4cff, top: 0xc9a8ff, glow: 0.5, gloss: 0.8 });
  ring(b, 0, 0, 0, 0.58, 0.05, { c: 0xffe0f5, glow: 1 }, 'y', 28);
  b.ball(0.5, 0.25, 0, 0.08, 0.08, 0.08, { seg: 6, rows: 4, c: C.cyan, glow: 1 });
};

// ---------- Jonli obyektlar ----------
const life = [
  { n: 14, move: 'drift', x: [14, 80], y: [-10, 28], scale: [0.8, 3.2], spin: 0.35, speed: -1.5, build: (b, r) => rock(b, 0, 0, 0, 1, 0.8, 0.9, { c: C.rockA, top: C.rockB }, r.int(1, 40)) },
  { n: 5, move: 'along', toward: true, x: [18, 70], y: [12, 40], scale: [1, 1.6], speed: 26, amp: 1.5, build: (b) => {
    b.push(0, 0, 0, 0, 1); b.lathe(0, 0, 0, [[0.001, -3], [0.9, -2], [1, 1.5], [0.5, 3], [0.001, 3.2]], 10, { c: C.hull, gloss: 0.6 }); b.pop();
    for (const s of [-1, 1]) b.box(s * 1.6, -0.2, 0.5, 2.2, 0.12, 1.4, { c: C.dark });
    b.ball(0, 0, 3.1, 0.5, 0.5, 0.4, { seg: 8, rows: 4, c: C.cyan, glow: 1 });
  } },
  { n: 4, move: 'spin', x: [25, 60], y: [8, 26], scale: [1, 2], spin: 0.6, build: (b) => { b.box(0, -0.6, 0, 1.2, 1.2, 1.2, { c: C.hull, skip: '' }); for (const s of [-1, 1]) b.box(s * 2.2, -0.05, 0, 3, 0.08, 1.4, { c: 0x2446a8, top: 0x3a6cff, skip: '' }); b.ball(0, 0.9, 0, 0.15, 0.15, 0.15, { seg: 5, rows: 3, c: C.orange, glow: 1 }); } },
  { n: 6, move: 'fly', x: [40, 120], y: [30, 70], scale: [1, 2], speed: 60, build: (b) => { b.box(0, 0, 0, 0.18, 0.18, 7, { c: 0xffffff, glow: 1, skip: '' }); b.ball(0, 0, 3.6, 0.3, 0.3, 0.3, { seg: 6, rows: 4, c: 0xdfe8ff, glow: 1 }); } },
];

export default {
  people: false,
  sky: {
    top: '#05030f', mid: '#0d0826', hor: '#1c1046', fog: '#0f0925', sun: '#e6ddff', sunI: 2.6, sky: '#6a5cff', gnd: '#1a1030', hemi: 1.1,
    night: 0.75, lamp: 1.6, stars: 0.9, cloud: '#2a1f55', cloudA: 0, hill: '#140e33', city: '#1d1545', snow: '#ffffff',
    dir: [-0.5, 0.65, 0.4], disc: [-0.55, 0.28, -1], near: 55, far: 178, envI: 0.75, haze: 0.15,
  },
  skyline() {},
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: TUNNEL },
  gate(b) {
    for (const s of [-1, 1]) {
      b.cyl(s * 7.6, -3, 0, 0.55, 0.4, 14, 8, { c: C.hull, gloss: 0.5, metal: 0.4 });
      for (let y = 0; y < 10; y += 2.2) ring(b, s * 7.6, y, 0, 0.75, 0.08, { c: y % 4.4 < 2.2 ? C.cyan : C.pink, glow: 1 }, 'y', 14);
      b.ball(s * 7.6, 11.3, 0, 0.6, 0.6, 0.6, { seg: 10, rows: 6, c: C.violet, glow: 1 });
    }
  },
  birds: [], motes: 'stardust',
  models: M, track, backdrop(B) {
    B.stars({ n: 1800 });
    B.glow({ dir: [0.25, 0.5, -1], size: 460, a: '#4a1c9c', b: '#0e0630', soft: 0.9 });
    B.glow({ dir: [-0.8, 0.15, -0.6], size: 320, a: '#9c1c7a', b: '#12061c', soft: 0.85, seed: 4 });
    B.planet({ dir: [-0.5, 0.26, -0.82], dist: 330, r: 82, a: '#5a3cff', b: '#ff7ad9', c: '#ffd0f0', glow: '#b48cff', bands: 7, light: [0.7, 0.4, 0.5], ring: { inner: 1.35, outer: 2.25, a: '#c9b8ff', b: '#ffe0f5' } });
    B.planet({ dir: [0.62, 0.36, -0.7], dist: 300, r: 24, rock: 1, a: '#5bb8ff', b: '#1d3b8f', c: '#e8f6ff', glow: '#7fd8ff', light: [-0.6, 0.3, 0.6] });
    B.planet({ dir: [0.9, 0.05, 0.4], dist: 320, r: 14, rock: 1, a: '#c8a27a', b: '#6e4e3a', c: '#f0dcc4', glow: '#ffd2a0' });
  },
  life,
};
