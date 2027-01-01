import { CHUNK, LANE_X, ROOF_Y, PI, hcyl, rock, crystal, ring, scatter, wideOf, spanOf, SPAN, ramp, carSpan } from '../kit.js';

// LAVA DUNYOSI — faol vulqonlar, yorqin lava daryolari, qora bazalt toshlar, olovli tunnellar.
// Osmon kul va olov rangida, havoda uchqunlar; lava o'zi nur sochadi (glow).

const C = { basalt: 0x1c1614, basaltL: 0x3a2e2a, ash: 0x4a403c, lava: 0xff5a14, lavaY: 0xffc23a, ember: 0xff8a1f, obsid: 0x120c14, obsidL: 0x2e2238, iron: 0x3a3430, rust: 0x7a3a1c };

function lavaStrip(b, x, y, z, w, d) { b.box(x, y, z, w, 0.06, d, { c: C.lava, top: C.lavaY, topGlow: 1, glow: 1, skip: 'b' }); }
function ground(b, r) {
  for (const s of [-1, 1]) {
    b.box(s * 6.6, -0.35, -CHUNK / 2, 4.2, 0.2, CHUNK, { c: C.basalt, top: C.basaltL, skip: '' });
    b.box(s * 48, -0.6, -CHUNK / 2, 78, 0.3, CHUNK, { c: C.basalt, top: 0x2a201c, skip: '' });
    lavaStrip(b, s * 11.5, -0.42, -CHUNK / 2, 3.2, CHUNK);                                // lava daryosi
    for (let i = 0; i < 6; i++) rock(b, s * r.range(9, 14), -0.2, -r.range(1, 39), r.range(0.5, 1.4), r.range(0.3, 0.8), r.range(0.5, 1.2), { c: C.basalt, top: C.basaltL }, r.int(1, 99));
  }
}

// ---------- Yo'l: bazalt plitalar, orasida lava yoriqlari ----------
function track(b, r, far) {
  b.box(0, -0.45, -CHUNK / 2, 9.3, 0.3, CHUNK, { c: C.basalt, top: 0x2b2220, skip: '' });
  const step = far ? 5 : 2.5;
  for (const X of LANE_X) {
    for (let t = 0; t < CHUNK; t += step) b.box(X + (far ? 0 : r.range(-0.05, 0.05)), -0.18, -t - step / 2, 2.32, 0.1, step - 0.18, { c: 0x2a2220, top: far ? 0x3a302c : r.pick([0x3a302c, 0x342a26, 0x403430]), skip: 'b' });
    for (const s of [-1, 1]) b.box(X + s * 1.24, -0.2, -CHUNK / 2, 0.08, 0.05, CHUNK, { c: C.ember, top: C.lavaY, topGlow: 1, glow: 1, skip: 'b' });
  }
  for (const s of [-1, 1]) { b.box(s * 4.35, -0.3, -CHUNK / 2, 0.5, 0.35, CHUNK, { c: C.obsid, top: C.obsidL, skip: 'b', gloss: 0.7 }); lavaStrip(b, s * 4.7, -0.33, -CHUNK / 2, 0.25, CHUNK); }
  if (!far) for (let t = 5; t < CHUNK; t += 10) for (const s of [-1, 1]) { b.cyl(s * 4.35, 0.05, -t, 0.22, 0.18, 0.5, 6, { c: C.iron }); b.ball(s * 4.35, 0.62, -t, 0.18, 0.24, 0.18, { seg: 6, rows: 4, c: C.ember, glow: 1 }); }
}

// ---------- Manzara ----------
function basaltColumns(b, r, x, z, n, h) {
  for (let i = 0; i < n; i++) { const a = r.range(0, PI * 2), d = r.range(0, 2.2), hh = h * r.range(0.5, 1); b.cyl(x + Math.cos(a) * d, -0.3, z + Math.sin(a) * d, 0.55, 0.55, hh, 6, { c: C.basalt, top: C.basaltL }); }
}
/** Vulqon: konus, cho'qqisida krater nuri, yon bag'rida lava oqimlari */
function volcano(b, r, x, z, R, H) {
  b.lathe(x, -0.5, z, [[R, 0, C.basalt], [R * 0.7, H * 0.35, 0x2a201c], [R * 0.32, H * 0.85, C.ash], [R * 0.24, H, C.ash], [R * 0.18, H * 0.92, C.lava]], 16, { hard: true });
  b.disc(x, H * 0.92 - 0.5, z, R * 0.2, 12, { c: C.lavaY, glow: 1 });
  for (let i = 0; i < 4; i++) {
    const a = r.range(0, PI * 2), pts = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8, rr = R * (0.22 + 0.78 * t), y = H * 0.9 * (1 - t) - 0.3; pts.push([x + Math.cos(a + t * 0.6) * rr, y, z + Math.sin(a + t * 0.6) * rr]); }
    b.tube(pts, R * 0.03 + 0.2, 4, { c: C.lava, glow: 1 });
  }
}
function brazier(b, x, z) { b.cyl(x, -0.3, z, 0.3, 0.45, 1.2, 8, { c: C.iron }); b.ball(x, 1.1, z, 0.4, 0.55, 0.4, { seg: 7, rows: 4, c: C.ember, top: C.lavaY, glow: 1 }); }
function obeliskPair(b, x, z, h) { for (const dz of [0, -6]) { b.cyl(x, -0.3, z + dz, 0.7, 0.35, h, 4, { c: C.obsid, gloss: 0.8 }); b.box(x, h * 0.6, z + dz, 0.3, h * 0.2, 0.75, { c: C.lava, glow: 1, skip: '' }); } }

const A = [
  function* (b, r) { ground(b, r); yield; basaltColumns(b, r, -17, -12, 9, 6); basaltColumns(b, r, 19, -30, 8, 8); yield; for (const z of [-6, -26]) { brazier(b, -8.4, z); brazier(b, 8.4, z - 10); } yield; },
  function* (b, r) { ground(b, r); yield; obeliskPair(b, -9, -10, 7); obeliskPair(b, 9, -28, 9); yield; scatter(r, 3, 18, 40, (x, z) => crystal(b, x, -0.3, z, r.range(3, 6), r.range(0.5, 0.9), { c: C.obsidL, gloss: 0.9 }, r.range(-0.3, 0.3), r.range(-0.3, 0.3))); yield; },
];
const B = [
  function* (b, r) { ground(b, r); yield; volcano(b, r, -46, -20, 26, 34); yield; volcano(b, r, 52, -8, 20, 24); yield; basaltColumns(b, r, 16, -20, 6, 5); yield; },
  function* (b, r) { ground(b, r); yield; volcano(b, r, 40, -24, 30, 40); yield; basaltColumns(b, r, -15, -8, 8, 7); for (const z of [-16, -36]) brazier(b, -8.4, z); yield; },
];
const Cc = [
  function* (b, r) {          // eski temirchilik xarobalari: zanjirlar, ustunlar
    ground(b, r); yield;
    for (const z of [-8, -24]) for (const s of [-1, 1]) { b.box(s * 14, -0.3, z, 2.2, 9, 2.2, { c: C.obsid, top: C.obsidL, gloss: 0.6 }); b.box(s * 14, 8.7, z, 3, 0.8, 3, { c: C.iron }); lavaStrip(b, s * 14, 9.5, z, 2, 2); }
    for (const z of [-8, -24]) { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([-14 + 28 * t, 8.4 - Math.sin(t * PI) * 3, z]); } b.tube(pts, 0.12, 4, { c: C.rust }); }
    yield;
    for (let i = 0; i < 4; i++) brazier(b, (i % 2 ? 1 : -1) * 8.4, -5 - i * 10); yield;
  },
  function* (b, r) { ground(b, r); yield; for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; rock(b, s * r.range(16, 30), 0, -r.range(4, 36), r.range(2, 4), r.range(1.5, 3), r.range(2, 4), { c: C.basalt, top: C.basaltL }, r.int(1, 90)); } yield; volcano(b, r, -60, -20, 22, 30); yield; },
];
/** Olovli tunnel: qora tosh arkalar, yoriqlaridan lava oqadi */
const TUNNEL = [
  function* (b, r) {
    for (let t = 2; t < CHUNK; t += 5) {
      const pts = []; for (let i = 0; i <= 12; i++) { const a = PI * i / 12; pts.push([Math.cos(a) * 9.2, -0.3 + Math.sin(a) * 10, -t]); }
      b.tube(pts, 1.1 + r.range(0, 0.4), 5, { c: C.basalt, top: C.basaltL });
      if (r.chance(0.6)) { const a = r.range(0.3, 2.8); b.tube([[Math.cos(a) * 9, Math.sin(a) * 10 - 0.3, -t + 0.9], [Math.cos(a) * 8.4, Math.sin(a) * 9.2 - 1.6, -t + 0.9]], 0.1, 4, { c: C.lava, glow: 1 }); }
    }
    yield;
    for (const s of [-1, 1]) { lavaStrip(b, s * 7.2, -0.4, -CHUNK / 2, 1.6, CHUNK); b.box(s * 9.4, -0.3, -CHUNK / 2, 1.2, 11, CHUNK, { c: C.basalt, skip: '' }); }
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
const glowCracks = (b, r, n, x0, x1, y0, y1, z) => { for (let i = 0; i < n; i++) b.box(r.range(x0, x1), r.range(y0, y1), z, r.range(0.05, 0.09), r.range(0.15, 0.4), 0.02, { c: C.lavaY, glow: 1, skip: '' }); };
M['low:lRock'] = (b, r) => { rock(b, -0.4, 0.38, -0.25, 0.7, 0.5, 0.42, { c: C.basalt, top: C.basaltL, flat: 1 }, 4); rock(b, 0.45, 0.32, -0.28, 0.6, 0.42, 0.4, { c: C.basalt, top: C.basaltL, flat: 1 }, 8); glowCracks(b, r, 7, -0.9, 0.9, 0.15, 0.7, 0.14); };
M['low:lVent'] = (b) => {
  b.lathe(0, 0, -0.25, [[1.0, 0], [0.95, 0.4], [0.7, 0.8], [0.55, 0.92]], 12, { c: C.basalt, top: C.basaltL, hard: true });
  b.disc(0, 0.9, -0.25, 0.55, 12, { c: C.lavaY, glow: 1 }); b.ball(0, 0.95, -0.25, 0.42, 0.25, 0.42, { seg: 8, rows: 4, c: C.lava, glow: 1 });
};
const arch = (b, w, r) => {
  for (const s of [-1, 1]) { b.box(s * (w / 2 - 0.2), 0, -0.25, 0.45, 3.2, 0.5, { c: C.obsid, top: C.obsidL, gloss: 0.7 }); b.ball(s * (w / 2 - 0.2), 3.35, -0.25, 0.3, 0.35, 0.3, { seg: 7, rows: 4, c: C.ember, top: C.lavaY, glow: 1 }); }
  b.box(0, 2.6, -0.25, w, 0.55, 0.5, { c: C.obsid, top: C.obsidL, gloss: 0.7 });
  for (let x = -w / 2 + 0.55; x < w / 2 - 0.4; x += 0.32) b.box(x, 1.3 + Math.abs(Math.sin(x * 7)) * 0.3, -0.25, 0.14, 1.3, 0.06, { c: C.lava, top: C.lavaY, glow: 1, skip: '' });
};
M['high:lArch'] = spanOf(arch, SPAN.high); M['wideHigh:lArchW'] = spanOf(arch, SPAN.wideHigh); M['gantry:lGantry'] = spanOf(arch, SPAN.gantry);
M['wideLow:lRockW'] = wideOf(M['low:lRock']);
M['mid:lChain'] = (b) => {
  for (let i = 0; i < 9; i++) { const x = -1.0 + i * 0.25; ring(b, x, 1.2, -0.15, 0.13, 0.04, { c: i % 2 ? C.rust : C.lava, glow: i % 2 ? 0 : 1 }, i % 2 ? 'x' : 'z', 10); }
  for (const s of [-1, 1]) { b.cyl(s * 1.15, 0, -0.15, 0.1, 0.1, 1.45, 6, { c: C.iron }); b.ball(s * 1.15, 1.5, -0.15, 0.14, 0.14, 0.14, { seg: 6, rows: 4, c: C.ember, glow: 1 }); }
};
M['block:lMagma'] = (b, r) => { rock(b, 0, 1.2, -0.75, 1.0, 1.25, 0.78, { c: 0x2a1410, top: 0x3a1c14 }, 21); glowCracks(b, r, 14, -0.8, 0.8, 0.2, 2.2, 0.0); b.ball(0, 2.2, -0.75, 0.45, 0.3, 0.4, { seg: 7, rows: 4, c: C.lava, glow: 1 }); };
M['block:lTotem'] = (b) => {
  b.box(0, 0, -0.75, 1.6, 2.6, 1.3, { c: C.obsid, top: C.obsidL, gloss: 0.8 });
  for (const y of [0.6, 1.4, 2.1]) { b.box(0, y, -0.09, 1.2, 0.14, 0.04, { c: C.lava, glow: 1, skip: '' }); }
  for (const s of [-1, 1]) b.box(s * 0.4, 1.75, -0.08, 0.22, 0.22, 0.04, { c: C.lavaY, glow: 1, skip: '' });
};
M['cart:lMinecart'] = (b, r) => {
  b.lathe(0, 0.3, -1.2, [[0.6, 0], [0.9, 0.6]], 4, { c: C.iron, hard: true }); b.box(0, 0.3, -1.2, 1.7, 0.6, 2.2, { c: C.iron, top: C.rust, skip: 't' });
  for (let i = 0; i < 6; i++) rock(b, r.range(-0.5, 0.5), 0.9, -0.5 - r.range(0, 1.4), 0.25, 0.2, 0.25, { c: C.lava, glow: 1 }, i + 3);
  for (const z of [-0.5, -1.9]) for (const s of [-1, 1]) { b.push(s * 0.88, 0.22, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.22, 0.22, 0.12, 10, { c: 0x2a2624 }); b.pop(); }
};
M['pit:lPool'] = (b, r) => {
  b.box(0, -0.03, -0.8, 2.2, 0.05, 1.6, { c: C.lava, top: C.lavaY, glow: 1, topGlow: 1, skip: '' });
  for (let i = 0; i < 5; i++) b.ball(r.range(-0.8, 0.8), 0.02, -r.range(0.2, 1.4), 0.15, 0.08, 0.15, { seg: 6, rows: 3, c: 0xfff0a0, glow: 1 });
  for (const z of [0.05, -1.65]) b.box(0, 0, z, 2.3, 0.18, 0.16, { c: C.basalt, top: C.basaltL, skip: '' });
};
M['log:lLog'] = (b, r) => { hcyl(b, 0, 0.36, -0.45, 0.36, 2.3, 10, { c: 0x1a1412, top: 0x2a1c16 }); for (let i = 0; i < 8; i++) b.box(r.range(-1, 1), 0.36 + r.range(-0.3, 0.3), -0.08, 0.04, 0.18, 0.02, { c: C.lavaY, glow: 1, skip: '' }); for (const s of [-1, 1]) b.disc(s * 1.16, 0.36, -0.45, 0.3, 10, { c: C.ember, glow: 0.8 }); };
M['ramp:lRamp'] = (b) => ramp(b, { c: C.basalt, top: 0x3a302c, side: C.obsid }, (bb, hw, L, h) => { for (const s of [-1, 1]) bb.tube([[s * hw, 0.08, 0], [s * hw, h + 0.05, -L]], 0.08, 4, { c: C.lava, glow: 1 }); });
// Poyezd: zirhli ruda poyezdi (ustida yonayotgan ruda) va olovli tez poyezd
function ore(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1;
  b.box(0, 0.45, zm, 2.1, 0.5, len - 0.4, { c: C.iron });
  b.extrude([[-1.0, 0.95], [1.0, 0.95], [1.08, 3.05], [-1.08, 3.05]], z1 + 0.3, z0 - 0.3, { c: C.rust, gloss: 0.3, metal: 0.5 });
  for (let z = z0 - 1.5; z > z1 + 1; z -= 2.6) for (const s of [-1, 1]) b.box(s * 1.09, 1.2, z, 0.06, 1.6, 0.18, { c: C.iron, skip: '' });
  b.box(0, 3.05, zm, 1.95, 0.24, len - 0.8, { c: C.lava, top: C.lavaY, topGlow: 1, glow: 1, skip: 'b' });
  for (let z = z0 - 2; z > z1 + 1.5; z -= 3.3) rock(b, 0, ROOF_Y - 0.05, z, 0.5, 0.18, 0.5, { c: C.basalt, top: C.basaltL }, Math.round(-z));
  for (const z of [z0 - 2, z1 + 2]) for (const s of [-1, 1]) { b.push(s * 0.95, 0.42, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.42, 0.42, 0.14, 12, { c: 0x2a2624, top: C.ember }); b.pop(); }
  if (head) { b.box(0, 0.95, z0 + 0.15, 2.0, 2.1, 0.6, { c: C.iron, gloss: 0.4 }); b.box(0, 2.3, z0 + 0.46, 1.4, 0.5, 0.04, { c: C.lavaY, glow: 1, skip: '' }); for (const s of [-1, 1]) b.ball(s * 0.7, 1.4, z0 + 0.5, 0.18, 0.18, 0.08, { seg: 6, rows: 4, c: 0xfff0b0, glow: 1 }); }
}
function blaze(b, head) {
  const [z0, z1] = carSpan(head), prof = [[-1.08, 0.5], [1.08, 0.5], [1.1, 2.4], [0.8, 3.34], [-0.8, 3.34], [-1.1, 2.4]];
  b.extrude(prof, z1, z0, { c: 0x2a1c1c, gloss: 0.6, metal: 0.6 });
  for (const s of [-1, 1]) { b.box(s * 1.1, 1.0, (z0 + z1) / 2, 0.04, 0.24, (z0 - z1) - 0.5, { c: C.lava, glow: 1, skip: '' }); for (let z = z0 - 1.5; z > z1 + 1; z -= 1.8) b.box(s * 1.06, 2.2, z, 0.04, 0.5, 0.9, { c: C.lavaY, glow: 0.7, skip: '' }); }
  if (head) { b.push(0, 1.9, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.3, 0], [1.0, 1.0], [0.4, 2.0], [0.001, 2.3]], 10, { c: 0x2a1c1c, gloss: 0.6, metal: 0.6 }); b.pop(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.box(Math.cos(a) * 0.9, 1.9 + Math.sin(a) * 0.9, z0 + 1.3, 0.12, 0.12, 0.8, { c: C.ember, glow: 1, skip: '' }); } }
}
M['train:lOre:head'] = (b) => ore(b, true); M['train:lOre:car'] = (b) => ore(b, false);
M['train:lBlaze:head'] = (b) => blaze(b, true); M['train:lBlaze:car'] = (b) => blaze(b, false);
// Harakatlanuvchilar: lava ustuni (yerdan otiladi), vulqon bombasi (osmondan tushadi), magma shar
M['block:lGeyser'] = (b) => { b.cyl(0, 0, -0.75, 0.85, 0.65, 2.6, 12, { c: C.lava, top: C.lavaY, glow: 1 }); b.ball(0, 2.6, -0.75, 0.75, 0.55, 0.75, { seg: 10, rows: 5, c: C.lavaY, glow: 1 }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.ball(Math.cos(a) * 0.7, 2.9, -0.75 + Math.sin(a) * 0.7, 0.18, 0.18, 0.18, { seg: 5, rows: 3, c: C.ember, glow: 1 }); } };
M['deco:lVentBase'] = (b) => { b.lathe(0, 0, -0.75, [[1.3, 0], [1.1, 0.25], [0.9, 0.35]], 12, { c: C.basalt, top: C.basaltL }); b.disc(0, 0.33, -0.75, 0.9, 12, { c: C.lava, glow: 1 }); };
M['block:lBomb'] = (b, r) => { rock(b, 0, 1.15, -0.75, 0.95, 1.1, 0.75, { c: 0x241210, top: 0x3a1a14 }, 31); glowCracks(b, r, 16, -0.8, 0.8, 0.2, 2.1, 0.02); for (let i = 0; i < 4; i++) b.ball(r.range(-0.5, 0.5), 2.3 + i * 0.35, -0.75, 0.35 - i * 0.07, 0.35 - i * 0.07, 0.35 - i * 0.07, { seg: 6, rows: 4, c: i ? C.ember : C.lavaY, glow: 1 }); };
M['low:lRoll'] = (b, r) => { rock(b, 0, 0, 0, 0.55, 0.55, 0.55, { c: 0x3a1a10, top: 0x5a2a16 }, 13); for (let i = 0; i < 10; i++) { const a = r.range(0, PI * 2), e = r.range(-1, 1); b.box(Math.cos(a) * 0.5 * Math.sqrt(1 - e * e), e * 0.5, Math.sin(a) * 0.5 * Math.sqrt(1 - e * e), 0.08, 0.08, 0.08, { c: C.lavaY, glow: 1, skip: '' }); } };
// Maxsus bonus: Magma zirhi — yonayotgan yulduz
M['pick:w:lava'] = (b) => {
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; b.push(0, 0, 0, 0, 1, 0, a); b.lathe(0, 0, 0, [[0.15, 0], [0.001, 0.5]], 4, { c: C.lavaY, glow: 1 }); b.pop(); }
  b.ball(0, 0, 0, 0.24, 0.24, 0.16, { seg: 10, rows: 6, c: C.lava, glow: 1 });
};

const life = [
  { n: 10, move: 'arc', x: [10, 55], y: [0, 4], scale: [0.5, 1.2], speed: 1.1, build: (b) => { b.ball(0, 0, 0, 0.6, 0.6, 0.6, { seg: 7, rows: 5, c: C.lava, top: C.lavaY, glow: 1 }); for (let i = 0; i < 3; i++) b.ball(0, -0.5 - i * 0.5, 0, 0.4 - i * 0.1, 0.4 - i * 0.1, 0.4 - i * 0.1, { seg: 5, rows: 3, c: C.ember, glow: 1 }); } },
  { n: 6, move: 'bob', x: [20, 70], y: [10, 26], scale: [2, 4], amp: 2, freq: 0.3, spin: 0.1, build: (b) => { for (let i = 0; i < 4; i++) b.ball(i * 0.9 - 1.3, (i % 2) * 0.4, 0, 1.1, 0.8, 1, { seg: 7, rows: 4, c: 0x3a302c, top: 0x5a4a44 }); } },
  { n: 5, move: 'fly', x: [20, 80], y: [14, 30], scale: [1, 1.5], speed: 14, build: (b) => {
    b.ball(0, 0, 0, 0.35, 0.3, 0.9, { seg: 8, rows: 5, c: C.ember, glow: 1 });
    for (const s of [-1, 1]) { b.push(s * 0.3, 0.1, 0, 0, 1, 0, s * 0.3); b.box(s * 0.9, 0, 0, 1.8, 0.05, 0.7, { c: C.lava, glow: 1, skip: '' }); b.pop(); }
    b.box(0, 0, -1.2, 0.3, 0.05, 1.2, { c: C.lavaY, glow: 1, skip: '' });
  } },
];

export default {
  people: false,
  sky: {
    top: '#1c0605', mid: '#4a0d07', hor: '#ff5a1f', fog: '#4a160a', sun: '#ff9a5a', sunI: 1.9, sky: '#ff6a3a', gnd: '#3a0a05', hemi: 1.0,
    night: 0.9, lamp: 1.8, stars: 0, cloud: '#5a1a10', cloudA: 0.55, hill: '#1c0a08', city: '#120606', snow: '#ff7a2a',
    dir: [0.4, 0.5, 0.5], disc: [0.5, 0.12, -1], near: 50, far: 170, envI: 0.5, haze: 0.85,
  },
  skyline(k) {
    const W = k.W, H = k.H;
    k.range({ base: 18, amp: 20, freq: 3, rough: 0.8, seed: 9 });
    for (let x = 60; x < W; x += k.r.range(220, 420)) {          // vulqon siluetlari, yonbag'rida lava oqimlari
      const w = k.r.range(90, 160), h = k.r.range(70, 140);
      for (const o of [0, W, -W]) { const c = k.city; c.beginPath(); c.moveTo(x + o - w, H); c.lineTo(x + o - w * 0.12, H - h); c.lineTo(x + o + w * 0.12, H - h); c.lineTo(x + o + w, H); c.fill(); }
      for (let i = 0; i < 4; i++) { const dx = k.r.range(-0.1, 0.1) * w; k.lights.fillRect(x + dx, H - h + 2, 2.5, h * k.r.range(0.3, 0.8)); }
    }
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: TUNNEL },
  gate(b) { for (const s of [-1, 1]) { b.cyl(s * 7.6, -0.5, 0, 1.0, 0.5, 12, 6, { c: C.obsid, gloss: 0.8 }); b.box(s * 7.6, 3, 0, 0.35, 6, 1.02, { c: C.lava, glow: 1, skip: '' }); b.ball(s * 7.6, 12, 0, 0.8, 1.0, 0.8, { seg: 8, rows: 5, c: C.ember, top: C.lavaY, glow: 1 }); } },
  birds: [], motes: 'embers',
  models: M, track, backdrop(B) {
    B.glow({ dir: [0.5, 0.12, -1], size: 300, a: '#ff7a2a', b: '#3a0a05', soft: 0.5 });
    B.glow({ dir: [-0.7, 0.08, -0.7], size: 240, a: '#ff4a10', b: '#2a0604', soft: 0.6, seed: 3 });
    B.glow({ dir: [0.1, 0.4, -1], size: 420, a: '#2a0a06', b: '#000000', soft: 0.9, add: false, seed: 5 });
  },
  life,
};
