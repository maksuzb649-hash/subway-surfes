import { CHUNK, LANE_X, ROOF_Y, PI, hcyl, rock, cluster, wideOf, spanOf, SPAN, ramp, carSpan } from '../kit.js';

// BEGONA SAYYORA — noodatiy o'simliklar, ulkan jonzotlar, noma'lum landshaftlar. Osmonda ikki oy va gaz giganti,
// qo'ziqorinlar va kurtaklar o'zidan nur sochadi, havoda sporalar suzadi.

const C = { soil: 0x3a2050, soilL: 0x5a3a70, moss: 0x8ee23a, mossD: 0x4a9a2a, violet: 0xb44cff, pink: 0xff6ad0, teal: 0x3affd4, stem: 0xe8d8c0, bone: 0xf0e6d0, shell: 0x2a5a4a, shellL: 0x3a8a6a, orange: 0xff9a3a };

function ground(b, r) {
  for (const s of [-1, 1]) {
    b.box(s * 6.6, -0.32, -CHUNK / 2, 4.2, 0.25, CHUNK, { c: C.soil, top: C.soilL, skip: '' });
    b.box(s * 48, -0.5, -CHUNK / 2, 78, 0.3, CHUNK, { c: C.soil, top: 0x4a2c62, skip: '' });
    for (let i = 0; i < 6; i++) b.ball(s * r.range(8.5, 30), -0.3, -r.range(2, 38), r.range(0.6, 2), 0.12, r.range(0.6, 1.8), { seg: 8, rows: 3, c: C.mossD, top: C.moss, glow: 0.35 });
  }
}

// ---------- Yo'l: binafsha tuproq, nurli mox chiziqlari ----------
function track(b, r, far) {
  b.box(0, -0.45, -CHUNK / 2, 9.2, 0.3, CHUNK, { c: C.soil, top: 0x4a2a60, skip: '' });
  for (const X of LANE_X) {
    b.box(X, -0.17, -CHUNK / 2, 2.3, 0.04, CHUNK, { c: 0x2a1840, top: 0x5a3a76, skip: 'b' });
    for (const s of [-1, 1]) b.box(X + s * 1.22, -0.15, -CHUNK / 2, 0.12, 0.04, CHUNK, { c: C.mossD, top: C.moss, topGlow: 0.9, skip: 'b' });
    if (!far) for (let t = 3; t < CHUNK; t += 6) b.ball(X + r.range(-0.7, 0.7), -0.13, -t, 0.14, 0.04, 0.14, { seg: 6, rows: 3, c: C.teal, glow: 0.8 });
  }
  for (const s of [-1, 1]) { b.box(s * 4.4, -0.3, -CHUNK / 2, 0.6, 0.35, CHUNK, { c: C.shell, top: C.shellL, skip: 'b' }); if (!far) for (let t = 4; t < CHUNK; t += 8) { b.cyl(s * 4.4, 0.05, -t, 0.08, 0.05, 0.9, 5, { c: C.stem }); b.ball(s * 4.4, 1.0, -t, 0.18, 0.22, 0.18, { seg: 6, rows: 4, c: C.teal, glow: 1 }); } }
}

// ---------- Manzara ----------
function mushroom(b, r, x, z, h, R) {
  const col = r.pick([C.violet, C.pink, C.teal]);
  b.lathe(x, -0.3, z, [[R * 0.22, 0], [R * 0.16, h * 0.6], [R * 0.2, h]], 8, { c: C.stem });
  b.lathe(x, h - 0.3, z, [[R * 0.2, 0], [R, R * 0.15], [R * 0.9, R * 0.45], [R * 0.4, R * 0.75], [0.001, R * 0.82]], 12, { c: col, glow: 0.55 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + r.next(); b.ball(x + Math.cos(a) * R * 0.6, h - 0.3 + R * 0.55, z + Math.sin(a) * R * 0.6, R * 0.1, R * 0.06, R * 0.1, { seg: 5, rows: 3, c: 0xffffff, glow: 0.9 }); }
}
function tentaclePlant(b, r, x, z, h) {
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([x + Math.cos(a) * t * 1.2 + Math.sin(t * 5 + a) * 0.2, -0.3 + h * t, z + Math.sin(a) * t * 1.2]); } b.tube(pts, [0.25, 0.22, 0.18, 0.14, 0.1, 0.06, 0.03], 5, { c: C.shellL }); b.ball(pts[6][0], pts[6][1], pts[6][2], 0.16, 0.16, 0.16, { seg: 6, rows: 4, c: C.orange, glow: 1 }); }
}
function twistedTree(b, r, x, z, h) {
  const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([x + Math.sin(t * 4) * 1.2, -0.3 + h * t, z + Math.cos(t * 3) * 0.8]); }
  b.tube(pts, [0.7, 0.6, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2], 6, { c: 0x2a4a5a });
  for (let i = 0; i < 7; i++) { const p = pts[3 + (i % 6)], a = r.range(0, PI * 2); b.tube([p, [p[0] + Math.cos(a) * 2.5, p[1] + r.range(0.5, 2), p[2] + Math.sin(a) * 2.5]], [0.18, 0.05], 4, { c: 0x2a4a5a }); b.ball(p[0] + Math.cos(a) * 2.5, p[1] + 1.5, p[2] + Math.sin(a) * 2.5, 0.4, 0.5, 0.4, { seg: 6, rows: 4, c: r.pick([C.pink, C.teal, C.violet]), glow: 0.9 }); }
}
function ribs(b, x, z, R) { for (let i = 0; i < 6; i++) { const zz = z + i * 2.2, pts = []; for (let k = 0; k <= 10; k++) { const a = PI * k / 10; pts.push([x + Math.cos(a) * R, -0.3 + Math.sin(a) * R * 1.2, zz]); } b.tube(pts, 0.35 - i * 0.03, 5, { c: C.bone }); } hcyl(b, x, R * 1.2 - 0.3, z + 5.5, 0.4, 13, 8, { c: C.bone }); }
function eggs(b, r, x, z) { for (let i = 0; i < 5; i++) b.ball(x + r.range(-1.5, 1.5), 0.3, z + r.range(-1.5, 1.5), 0.6, 0.85, 0.6, { seg: 10, rows: 6, c: 0xd8f0a0, top: 0xf8ffd8, glow: 0.35 }); }

const A = [
  function* (b, r) { ground(b, r); yield; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mushroom(b, r, s * r.range(9, 30), -r.range(2, 38), r.range(2, 8), r.range(1.2, 3.6)); yield; tentaclePlant(b, r, -11, -20, 3); yield; },
  function* (b, r) { ground(b, r); yield; mushroom(b, r, -22, -18, 16, 9); yield; for (let i = 0; i < 3; i++) tentaclePlant(b, r, r.pick([-1, 1]) * r.range(10, 18), -r.range(4, 36), r.range(2, 4)); yield; },
];
const B = [
  function* (b, r) { ground(b, r); yield; twistedTree(b, r, -18, -14, 14); twistedTree(b, r, 20, -30, 11); yield; for (const s of [-1, 1]) cluster(b, r, s * r.range(12, 16), -0.3, -r.range(8, 30), 5, r.range(3, 6), 0.5, { c: C.violet, glow: 0.7 }); yield; },
  function* (b, r) { ground(b, r); yield; for (let i = 0; i < 4; i++) rock(b, (i % 2 ? 1 : -1) * r.range(14, 30), r.range(6, 14), -r.range(4, 36), r.range(2, 4), r.range(1.5, 3), r.range(2, 4), { c: 0x3a2a4a, top: 0x5a4a6a }, r.int(1, 99)); yield; twistedTree(b, r, 16, -18, 12); yield; },
];
const Cc = [
  function* (b, r) { ground(b, r); yield; ribs(b, -20, -30, 9); yield; eggs(b, r, 12, -12); eggs(b, r, 14, -30); yield; },
  function* (b, r) { ground(b, r); yield; for (let i = 0; i < 6; i++) mushroom(b, r, r.pick([-1, 1]) * r.range(9, 22), -r.range(2, 38), r.range(1.5, 4), r.range(0.8, 1.8)); yield; eggs(b, r, -12, -20); yield; },
];
/** Ulkan ildiz tunneli: tirik, nurli tomirlar */
const TUNNEL = [
  function* (b, r) {
    for (let t = 2; t < CHUNK; t += 4) {
      const pts = []; for (let i = 0; i <= 12; i++) { const a = PI * i / 12; pts.push([Math.cos(a) * (8.8 + Math.sin(t + i) * 0.5), -0.3 + Math.sin(a) * (9.2 + Math.cos(t * 0.7 + i) * 0.4), -t + Math.sin(i) * 0.6]); }
      b.tube(pts, 0.6 + r.range(0, 0.3), 5, { c: 0x3a2a1a, top: 0x5a4a2a });
      if (r.chance(0.5)) { const a = r.range(0.4, 2.7); b.ball(Math.cos(a) * 8.2, Math.sin(a) * 8.6 - 0.3, -t, 0.35, 0.35, 0.35, { seg: 6, rows: 4, c: r.pick([C.teal, C.pink]), glow: 1 }); }
    }
    yield;
    for (const s of [-1, 1]) b.box(s * 9.2, -0.3, -CHUNK / 2, 1.0, 9.5, CHUNK, { c: 0x2a1a10, skip: '' });
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:bShroom'] = (b, r) => { for (const [x, h, R] of [[-0.6, 0.7, 0.42], [0.1, 0.92, 0.5], [0.7, 0.6, 0.35]]) { b.cyl(x, 0, -0.25, R * 0.25, R * 0.2, h * 0.75, 6, { c: C.stem }); b.lathe(x, h * 0.72, -0.25, [[R * 0.2, 0], [R, R * 0.15], [R * 0.6, R * 0.5], [0.001, R * 0.6]], 10, { c: C.violet, glow: 0.6 }); } };
M['low:bEggs'] = (b) => { for (const [x, s] of [[-0.6, 0.42], [0, 0.5], [0.6, 0.4]]) b.ball(x, s * 0.9, -0.25, s * 0.75, s * 0.95, s * 0.6, { seg: 10, rows: 6, c: 0xd8f0a0, top: 0xf8ffd8, glow: 0.4 }); b.box(0, 0, -0.25, 2.0, 0.12, 0.5, { c: C.mossD, top: C.moss, topGlow: 0.6 }); };
const vines = (b, w, r) => {
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.2); b.tube([[x, 0, -0.25], [x + s * 0.1, 1.6, -0.2], [x, 3.2, -0.25]], [0.24, 0.2, 0.16], 5, { c: C.shellL }); }
  const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([-w / 2 + 0.2 + (w - 0.4) * t, 2.85 - Math.sin(t * PI) * 0.35, -0.25]); } b.tube(pts, 0.2, 5, { c: C.shellL });
  for (let x = -w / 2 + 0.45; x < w / 2 - 0.35; x += 0.3) { const hh = 0.9 + Math.abs(Math.sin(x * 5.3)) * 0.6; b.tube([[x, 2.75, -0.25], [x + 0.08, 2.75 - hh * 0.5, -0.22], [x, 2.75 - hh, -0.25]], [0.06, 0.05, 0.03], 3, { c: C.moss, glow: 0.35 }); b.ball(x, 2.75 - hh, -0.25, 0.07, 0.09, 0.07, { seg: 5, rows: 3, c: C.teal, glow: 1 }); }
};
M['high:bVine'] = spanOf(vines, SPAN.high); M['wideHigh:bVineW'] = spanOf(vines, SPAN.wideHigh); M['gantry:bGantry'] = spanOf(vines, SPAN.gantry);
M['wideLow:bShroomW'] = wideOf(M['low:bShroom']);
M['mid:bTendril'] = (b) => { const pts = []; for (let i = 0; i <= 10; i++) pts.push([-1.15 + 2.3 * i / 10, 1.2 + Math.sin(i * 1.1) * 0.05, -0.15]); b.tube(pts, 0.11, 5, { c: C.pink, glow: 0.4 }); for (let i = 0; i < 5; i++) b.ball(-0.9 + i * 0.45, 1.28, -0.15, 0.08, 0.1, 0.08, { seg: 5, rows: 3, c: 0xffffff, glow: 1 }); for (const s of [-1, 1]) b.cyl(s * 1.15, 0, -0.15, 0.12, 0.08, 1.35, 6, { c: C.shellL }); };
M['block:bPod'] = (b) => { b.ball(0, 1.3, -0.75, 0.95, 1.3, 0.72, { seg: 14, rows: 8, c: C.shell, top: C.shellL, ribs: 0, stripe: [8, 0x244a3c] }); b.lathe(0, 2.5, -0.75, [[0.3, 0], [0.12, 0.35], [0.001, 0.4]], 6, { c: C.shellL }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; b.box(Math.cos(a) * 0.88, 1.3, -0.75 + Math.sin(a) * 0.66, 0.08, 1.1, 0.04, { c: C.teal, glow: 1, skip: '' }); } };
M['block:bSpire'] = (b, r) => { rock(b, 0, 0.2, -0.75, 0.95, 0.3, 0.72, { c: 0x3a2a4a, flat: 1 }, 7); cluster(b, r, 0, 0.3, -0.75, 4, 2.3, 0.38, { c: C.teal, glow: 0.8 }); };
M['cart:bBeetle'] = (b) => {
  b.ball(0, 0.6, -1.2, 0.9, 0.55, 1.2, { seg: 14, rows: 7, c: 0x1a5a4a, top: 0x3aaa7a, gloss: 0.8 }); b.box(0, 0.62, -1.2, 0.03, 0.55, 2.3, { c: 0x0a2a20, skip: '' });
  b.ball(0, 0.5, 0.0, 0.42, 0.32, 0.35, { seg: 10, rows: 6, c: 0x143a30 }); for (const s of [-1, 1]) { b.ball(s * 0.2, 0.62, 0.28, 0.08, 0.08, 0.06, { seg: 6, rows: 4, c: C.orange, glow: 1 }); b.tube([[s * 0.15, 0.7, 0.2], [s * 0.4, 1.2, 0.6]], 0.025, 3, { c: 0x143a30 }); for (const z of [-0.5, -1.2, -1.9]) b.tube([[s * 0.8, 0.45, z], [s * 1.0, 0.25, z + 0.1], [s * 1.05, 0, z]], 0.05, 3, { c: 0x143a30 }); }
};
M['pit:bGoo'] = (b, r) => { b.box(0, -0.03, -0.8, 2.2, 0.05, 1.6, { c: 0x4aaa2a, top: C.moss, glow: 0.8, topGlow: 1, skip: '' }); for (let i = 0; i < 6; i++) b.ball(r.range(-0.8, 0.8), 0.02, -r.range(0.2, 1.4), 0.14, 0.1, 0.14, { seg: 6, rows: 3, c: 0xd8ff8a, glow: 1 }); for (const z of [0.05, -1.65]) b.box(0, 0, z, 2.3, 0.16, 0.16, { c: C.soil, top: C.soilL, skip: '' }); };
M['log:bRoot'] = (b) => { const pts = []; for (let i = 0; i <= 8; i++) pts.push([-1.2 + 2.4 * i / 8, 0.36 + Math.sin(i * 0.9) * 0.08, -0.45 + Math.cos(i * 1.3) * 0.08]); b.tube(pts, [0.38, 0.4, 0.36, 0.34, 0.36, 0.33, 0.35, 0.3, 0.28], 7, { c: 0x3a2a1a, top: 0x5a4a2a }); for (let i = 0; i < 4; i++) b.ball(-0.8 + i * 0.55, 0.72, -0.45, 0.1, 0.06, 0.1, { seg: 5, rows: 3, c: C.teal, glow: 1 }); };
M['ramp:bRamp'] = (b) => ramp(b, { c: 0x3a2a1a, top: 0x4a3a24, side: C.shell }, (bb, hw, L, h) => { for (const s of [-1, 1]) bb.tube([[s * hw, 0.08, 0], [s * hw, h * 0.5 + 0.2, -L * 0.5], [s * hw, h + 0.05, -L]], 0.1, 5, { c: C.moss, glow: 0.5 }); });
// Poyezd: ulkan qurt-jonzot (bo'g'imli tana, oyoqlar) va tez yuguruvchi jonzot
function worm(b, head) {
  const [z0, z1] = carSpan(head);
  for (let z = z0 - 1.1; z > z1 + 0.5; z -= 2.05) { b.ball(0, 1.75, z, 1.08, 1.6, 1.15, { seg: 14, rows: 8, c: 0x6a9a3a, top: 0xa8d86a }); b.ball(0, 3.1, z, 0.5, 0.3, 0.6, { seg: 8, rows: 4, c: C.orange, glow: 0.7 }); for (const s of [-1, 1]) b.tube([[s * 0.9, 0.9, z], [s * 1.15, 0.4, z + 0.2], [s * 1.1, 0, z + 0.3]], 0.08, 3, { c: 0x3a5a2a }); }
  b.box(0, ROOF_Y - 0.15, (z0 + z1) / 2, 1.2, 0.15, (z0 - z1) - 1.2, { c: 0x8ab85a, skip: 'b' });
  if (head) { b.ball(0, 1.9, z0 + 0.2, 1.1, 1.4, 0.9, { seg: 14, rows: 8, c: 0x5a8a3a, top: 0x8ac85a }); for (const s of [-1, 1]) { b.ball(s * 0.5, 2.5, z0 + 0.9, 0.28, 0.28, 0.2, { seg: 8, rows: 5, c: 0xffffff }); b.ball(s * 0.5, 2.5, z0 + 1.05, 0.14, 0.14, 0.08, { seg: 6, rows: 4, c: 0x111111 }); b.tube([[s * 0.3, 3.1, z0 + 0.4], [s * 0.6, 4.0, z0 + 0.9]], 0.05, 3, { c: 0x3a5a2a }); b.ball(s * 0.6, 4.0, z0 + 0.9, 0.12, 0.12, 0.12, { seg: 6, rows: 4, c: C.pink, glow: 1 }); } b.box(0, 1.4, z0 + 1.05, 0.9, 0.15, 0.06, { c: 0x2a1a1a, skip: '' }); }
}
function crawler(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1;
  b.extrude([[-1.05, 0.9], [1.05, 0.9], [1.1, 2.6], [0.6, 3.34], [-0.6, 3.34], [-1.1, 2.6]], z1, z0, { c: 0x2a1a3a, gloss: 0.8 });
  for (let z = z0 - 1; z > z1 + 0.6; z -= 1.6) { b.box(0, 3.2, z, 1.5, 0.2, 0.9, { c: C.violet, glow: 0.4 }); for (const s of [-1, 1]) b.tube([[s * 1.0, 1.0, z], [s * 1.35, 0.5, z + 0.3], [s * 1.2, 0, z + 0.5]], 0.07, 3, { c: 0x1a0a2a }); }
  for (const s of [-1, 1]) b.box(s * 1.1, 1.8, zm, 0.03, 0.2, len - 0.5, { c: C.pink, glow: 1, skip: '' });
  if (head) { b.push(0, 1.9, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.2, 0], [0.9, 1.0], [0.3, 1.8], [0.001, 2.0]], 10, { c: 0x2a1a3a, gloss: 0.8 }); b.pop(); for (const s of [-1, 1]) b.ball(s * 0.45, 2.4, z0 + 1.0, 0.18, 0.18, 0.12, { seg: 6, rows: 4, c: C.teal, glow: 1 }); }
}
M['train:bWorm:head'] = (b) => worm(b, true); M['train:bWorm:car'] = (b) => worm(b, false);
M['train:bCrawler:head'] = (b) => crawler(b, true); M['train:bCrawler:car'] = (b) => crawler(b, false);
// Harakatlanuvchilar: yerdan chiqib og'zini ochadigan o'simlik, tebranadigan po'choq, dumalovchi spora
M['low:bSnap'] = (b) => { b.lathe(0, 0, -0.25, [[0.3, 0], [0.2, 0.3]], 8, { c: C.shellL }); for (const s of [-1, 1]) { b.push(0, 0.35, -0.25, 0, 1, s * 0.5); b.ball(0, 0.25, s * 0.08, 0.85, 0.32, 0.25, { seg: 12, rows: 6, c: 0x8a2a4a, top: 0xff5a8a }); for (let i = 0; i < 6; i++) b.lathe(-0.6 + i * 0.24, 0.35, s * 0.2, [[0.04, 0], [0.001, 0.18]], 4, { c: 0xffffff }); b.pop(); } };
M['mid:bSwing'] = (b) => { for (const s of [-1, 1]) b.tube([[s * 0.2, 0, 0], [s * 0.8, -2.0, 0]], 0.05, 4, { c: C.shellL }); b.ball(0, -2.2, 0, 1.15, 0.2, 0.4, { seg: 14, rows: 6, c: C.shell, top: C.pink, glow: 0.3 }); for (let i = 0; i < 5; i++) b.ball(-0.8 + i * 0.4, -2.05, 0, 0.08, 0.06, 0.08, { seg: 5, rows: 3, c: C.teal, glow: 1 }); };
M['low:bRoll'] = (b, r) => { b.ball(0, 0, 0, 0.52, 0.52, 0.52, { seg: 14, rows: 9, c: 0x5a3a70, top: 0x8a5aa8 }); for (let i = 0; i < 12; i++) { const a = i * 2.4, e = Math.cos(i * 1.9); b.ball(Math.cos(a) * Math.sqrt(1 - e * e) * 0.5, e * 0.5, Math.sin(a) * Math.sqrt(1 - e * e) * 0.5, 0.09, 0.09, 0.09, { seg: 5, rows: 3, c: C.moss, glow: 1 }); } };
// Maxsus bonus: Kichraytiruvchi spora
M['pick:w:begona'] = (b) => { b.ball(0, 0, 0, 0.3, 0.38, 0.3, { seg: 12, rows: 8, c: C.moss, top: 0xe0ff9a, glow: 0.7 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.ball(Math.cos(a) * 0.42, Math.sin(i) * 0.15, Math.sin(a) * 0.42, 0.07, 0.07, 0.07, { seg: 5, rows: 3, c: C.pink, glow: 1 }); } };

const life = [
  { n: 6, move: 'fly', x: [16, 70], y: [10, 30], scale: [1.5, 3], speed: 9, build: (b) => { b.ball(0, 0, 0, 0.5, 0.25, 1.2, { seg: 10, rows: 5, c: 0x3a2a6a, top: C.violet }); for (const s of [-1, 1]) { b.push(s * 0.4, 0, 0, 0, 1, 0, s * 0.15); b.ball(s * 1.6, 0, 0, 1.6, 0.06, 0.9, { seg: 10, rows: 3, c: 0x5a3a9a, top: C.teal, glow: 0.4 }); b.pop(); } b.box(0, 0, -1.6, 0.08, 0.04, 1.6, { c: C.pink, glow: 1, skip: '' }); } },
  { n: 3, move: 'walk', x: [40, 70], y: [-0.3, -0.3], scale: [4, 6], speed: 3, build: (b) => {
    b.ball(0, 4.2, 0, 2.2, 1.5, 1.6, { seg: 12, rows: 7, c: 0x5a4a6a, top: 0x8a7a9a }); b.ball(2.4, 4.8, 0, 0.9, 0.8, 0.8, { seg: 10, rows: 6, c: 0x5a4a6a });
    for (const [x, z] of [[-1.2, -1], [-1.2, 1], [1.2, -1], [1.2, 1]]) b.tube([[x, 3.5, z], [x * 1.3, 1.8, z * 1.3], [x * 1.2, 0, z * 1.2]], 0.3, 5, { c: 0x4a3a5a });
    b.ball(2.9, 5, 0.4, 0.15, 0.15, 0.15, { seg: 6, rows: 4, c: C.orange, glow: 1 });
  } },
  { n: 12, move: 'drift', x: [5, 20], y: [1, 6], scale: [0.2, 0.45], spin: 1, speed: 0.5, amp: 0.8, build: (b) => { b.ball(0, 0, 0, 0.35, 0.35, 0.35, { seg: 6, rows: 4, c: C.teal, glow: 1 }); for (const s of [-1, 1]) b.ball(s * 0.35, 0.1, 0, 0.3, 0.04, 0.18, { seg: 6, rows: 3, c: 0xffffff, glow: 0.5 }); } },
];

export default {
  people: false,
  sky: {
    top: '#1a0838', mid: '#5a2478', hor: '#a8ff7a', fog: '#3a4a30', sun: '#dcff9a', sunI: 2.0, sky: '#c46bff', gnd: '#2a3a1a', hemi: 1.25,
    night: 0.5, lamp: 1.5, stars: 0.45, cloud: '#8a4aaa', cloudA: 0.5, hill: '#2a1a42', city: '#1a2a16', snow: '#c8ff9a',
    dir: [0.5, 0.5, 0.4], disc: [0.4, 0.2, -1], near: 45, far: 170, envI: 0.7, haze: 0.6,
  },
  skyline(k) {
    const H = k.H;
    k.range({ base: 30, amp: 50, freq: 5, rough: 0.9, seed: 31, sharp: 1.6 });
    for (let x = 0; x < k.W; x += k.r.range(40, 120)) { const h = k.r.range(30, 90), q = k.r.range(14, 34); for (const o of [0, k.W, -k.W]) { const c = k.city; c.fillRect(x + o - 2, H - h, 4, h); c.beginPath(); c.ellipse(x + o, H - h, q, q * 0.35, 0, Math.PI, 0); c.fill(); } }
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: TUNNEL },
  gate(b) { for (const s of [-1, 1]) { const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([s * (7.6 + Math.sin(t * 4) * 0.5), -0.5 + t * 12, Math.cos(t * 3) * 0.4]); } b.tube(pts, [0.8, 0.7, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.3], 6, { c: C.shellL }); b.ball(s * 7.6, 11.6, 0, 0.9, 1.1, 0.9, { seg: 10, rows: 6, c: C.pink, glow: 0.9 }); } },
  birds: [], motes: 'spores',
  models: M, track, backdrop(B) {
    B.stars({ n: 600, below: false });
    B.planet({ dir: [-0.6, 0.35, -0.72], dist: 330, r: 60, a: '#2affc8', b: '#7a3aff', c: '#d0fff0', glow: '#8affd8', bands: 9, light: [0.6, 0.4, 0.6] });
    B.planet({ dir: [0.55, 0.5, -0.65], dist: 300, r: 14, rock: 1, a: '#ff9a3a', b: '#8a3a1a', c: '#ffd8a0', glow: '#ffb070' });
    B.planet({ dir: [0.75, 0.25, -0.6], dist: 310, r: 8, rock: 1, a: '#d8ff8a', b: '#6a8a2a', c: '#f8ffd0', glow: '#e8ffa0' });
  },
  life,
};
