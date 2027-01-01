import { CHUNK, LANE_X, PI, hcyl, cluster, along, wideOf, spanOf, SPAN, ramp, carSpan, wheels } from '../kit.js';

// SEHRLI QIROLLIK — osmonda suzuvchi qal'alar, sehrli o'rmonlar, havoda suzuvchi orollar, fantastik maxluqlar va
// sehrli yorug'liklar. Shom osmoni, ikki oy, yo'l bo'ylab nur sochuvchi runalar.

const C = { stone: 0x8a8296, stoneL: 0xb8b0c4, stoneD: 0x5a5266, roof: 0x5a3aa8, roofL: 0x7a5ad0, gold: 0xffcf4a, pink: 0xff7ad9, grass: 0x4aa84a, grassL: 0x7ad86a, wood: 0x7a4a2a, woodL: 0x9a6a3a, leaf: 0x3a8a4a, magic: 0x9ae8ff, lilac: 0xc8a0ff, red: 0xd83a4a };

function ground(b, r) {
  for (const s of [-1, 1]) {
    b.box(s * 6.6, -0.3, -CHUNK / 2, 4.2, 0.25, CHUNK, { c: 0x3a7a3a, top: C.grass, skip: '' });
    b.box(s * 48, -0.5, -CHUNK / 2, 78, 0.3, CHUNK, { c: 0x2a6a3a, top: 0x3a8a44, skip: '' });
    for (let i = 0; i < 10; i++) b.ball(s * r.range(8.5, 16), -0.2, -r.range(1, 39), 0.08, 0.08, 0.08, { seg: 5, rows: 3, c: r.pick([C.pink, C.magic, C.gold, C.lilac]), glow: 1 });
  }
}

// ---------- Yo'l: sehrli tosh yo'l, runalar, oltin chetlar ----------
function track(b, r, far) {
  b.box(0, -0.45, -CHUNK / 2, 9.2, 0.3, CHUNK, { c: C.stoneD, top: 0x6a6276, skip: '' });
  for (const X of LANE_X) {
    const step = far ? 2 : 1;
    for (let t = 0; t < CHUNK; t += step) for (let q = 0; q < (far ? 1 : 2); q++) b.box(X + (far ? 0 : (q ? 0.58 : -0.58)), -0.19, -t - step / 2, far ? 2.3 : 1.12, 0.06, step - 0.08, { c: C.stoneD, top: far ? C.stone : r.pick([C.stone, 0x9a92a6, 0x7e768a]), skip: 'b' });
    if (!far) for (let t = 5; t < CHUNK; t += 10) b.box(X, -0.125, -t, 0.5, 0.01, 0.5, { c: C.magic, glow: 1, skip: 'b' });
  }
  for (const s of [-1, 1]) { b.box(s * 4.4, -0.3, -CHUNK / 2, 0.5, 0.4, CHUNK, { c: C.stone, top: C.stoneL, skip: 'b' }); b.box(s * 4.4, 0.1, -CHUNK / 2, 0.52, 0.04, CHUNK, { c: C.gold, glow: 0.4, metal: 0.6, skip: '' }); if (!far) along(10, (z) => { b.cyl(s * 4.4, 0.1, z, 0.08, 0.06, 1.9, 6, { c: 0x3a3a4a }); b.ball(s * 4.4, 2.1, z, 0.22, 0.28, 0.22, { seg: 8, rows: 5, c: C.gold, glow: 1 }); }, 5); }
}

// ---------- Manzara ----------
function magicTree(b, r, x, z, h) {
  b.lathe(x, -0.3, z, [[0.55, 0], [0.35, h * 0.35], [0.28, h * 0.7]], 7, { c: C.wood });
  const col = r.pick([[0x5a3aa8, 0x9a6aff], [0x3a8a5a, 0x7ad88a], [0xd85a9a, 0xffa0d0]]);
  for (let i = 0; i < 4; i++) b.ball(x + r.range(-1, 1), h * r.range(0.7, 0.95), z + r.range(-1, 1), h * 0.28, h * 0.22, h * 0.28, { seg: 8, rows: 5, c: col[0], top: col[1] });
  for (let i = 0; i < 6; i++) b.ball(x + r.range(-1.6, 1.6), h * r.range(0.55, 0.95), z + r.range(-1.6, 1.6), 0.12, 0.16, 0.12, { seg: 5, rows: 3, c: r.pick([C.gold, C.magic, C.pink]), glow: 1 });
}
function bigShroom(b, r, x, z, h) { b.cyl(x, -0.3, z, h * 0.09, h * 0.07, h, 8, { c: 0xf0e6d0 }); b.lathe(x, h - 0.3, z, [[h * 0.07, 0], [h * 0.42, h * 0.08], [h * 0.36, h * 0.2], [0.001, h * 0.28]], 12, { c: C.red }); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; b.ball(x + Math.cos(a) * h * 0.25, h - 0.3 + h * 0.17, z + Math.sin(a) * h * 0.25, h * 0.04, h * 0.03, h * 0.04, { seg: 5, rows: 3, c: 0xffffff }); } }
function castleTower(b, x, z, h, R) {
  b.cyl(x, -0.3, z, R, R * 0.95, h, 10, { c: C.stone, top: C.stoneL });
  for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; b.box(x + Math.cos(a) * R, h - 0.3, z + Math.sin(a) * R, 0.5, 0.6, 0.5, { c: C.stone }); }
  b.lathe(x, h + 0.3, z, [[R * 1.1, 0], [0.001, R * 2.4]], 10, { c: C.roof, top: C.roofL });
  b.cyl(x, h + 0.3 + R * 2.4, z, 0.04, 0.04, 1.5, 4, { c: 0x3a3a4a }); b.box(x + 0.4, h + 1.2 + R * 2.4, z, 0.8, 0.45, 0.03, { c: C.gold, skip: '' });
  for (let y = 2; y < h - 1; y += 3) b.box(x, y, z + R * 0.98, 0.5, 0.9, 0.05, { c: 0xffe08a, glow: 1, skip: '' });
}
function wall(b, s, z0, len, h) { b.box(s * 11, -0.3, z0 - len / 2, 1.2, h, len, { c: C.stone, top: C.stoneL }); for (let t = 0.8; t < len; t += 1.6) b.box(s * 11, h - 0.3, z0 - t, 1.2, 0.6, 0.8, { c: C.stone }); }
function floatIsland(b, r, x, y, z, R) {
  b.lathe(x, y - R * 1.3, z, [[0.001, 0, C.stoneD], [R * 0.5, R * 0.6, C.stone], [R, R * 1.3, C.stoneL]], 9, { hard: true });
  b.disc(x, y, z, R, 12, { c: C.grass });
  b.box(x + R * 0.85, y - R * 1.6, z, 0.6, R * 1.6, 0.15, { c: C.magic, glow: 0.6, skip: '' });
  castleTower(b, x, z, y + 0.3 + R * 0.2, R * 0.28); magicTree(b, r, x - R * 0.5, z + R * 0.3, 3);
}

const A = [
  function* (b, r) { ground(b, r); yield; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) magicTree(b, r, s * r.range(9, 24), -r.range(2, 38), r.range(4, 8)); yield; bigShroom(b, r, -10, -14, 3); bigShroom(b, r, 12, -30, 4); yield; },
  function* (b, r) { ground(b, r); yield; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) magicTree(b, r, s * r.range(12, 40), -r.range(2, 38), r.range(6, 12)); yield; },
];
const B = [
  function* (b, r) { ground(b, r); yield; for (const s of [-1, 1]) { wall(b, s, 0, CHUNK, 5); castleTower(b, s * 11, -10, 10, 2.4); castleTower(b, s * 11, -30, 13, 2.8); } yield; },
  function* (b, r) { ground(b, r); yield; castleTower(b, -26, -20, 22, 5); castleTower(b, -34, -8, 14, 3); castleTower(b, -18, -34, 12, 2.6); yield; magicTree(b, r, 14, -14, 7); bigShroom(b, r, 10, -32, 3.5); yield; },
];
const Cc = [
  function* (b, r) { ground(b, r); yield; floatIsland(b, r, -26, 14, -20, 7); yield; floatIsland(b, r, 30, 20, -12, 5); yield; },
  function* (b, r) { ground(b, r); yield; for (const s of [-1, 1]) cluster(b, r, s * r.range(11, 16), -0.3, -r.range(6, 34), 6, r.range(3, 6), 0.55, { c: r.pick([C.lilac, C.magic, C.pink]), glow: 0.85 }); yield; floatIsland(b, r, 34, 16, -26, 6); yield; },
];
/** Tosh ko'prik / qal'a darvozasi: ikki tomonda minoralar, tepada ark */
const BRIDGE = [
  function* (b, r) {
    for (const s of [-1, 1]) { b.box(s * 6.2, -6, -CHUNK / 2, 1.6, 7.4, CHUNK, { c: C.stone, top: C.stoneL }); for (let t = 1; t < CHUNK; t += 2) b.box(s * 6.2, 1.1, -t, 1.6, 0.8, 1, { c: C.stone }); }
    yield;
    const pts = []; for (let i = 0; i <= 14; i++) { const a = PI * i / 14; pts.push([Math.cos(a) * 7.5, 0.5 + Math.sin(a) * 9.5, -20]); } b.tube(pts, 0.9, 6, { c: C.stone, top: C.stoneL });
    for (const s of [-1, 1]) castleTower(b, s * 9.2, -20, 12, 1.8);
    b.box(0, -14, -20, 4, 8, 3, { c: C.stoneD });
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:eHedge'] = (b, r) => { b.box(0, 0, -0.25, 2.0, 0.7, 0.48, { c: 0x2a6a3a, top: C.leaf }); for (let i = 0; i < 10; i++) b.ball(r.range(-0.9, 0.9), r.range(0.5, 0.9), -0.25 + r.range(-0.2, 0.2), 0.16, 0.14, 0.16, { seg: 6, rows: 4, c: C.leaf, top: 0x5aaa5a }); for (let i = 0; i < 6; i++) b.ball(r.range(-0.85, 0.85), r.range(0.7, 0.95), -0.02, 0.06, 0.06, 0.06, { seg: 5, rows: 3, c: r.pick([C.pink, C.gold, C.magic]), glow: 1 }); };
M['low:eShrooms'] = (b) => { for (const [x, h, R, c] of [[-0.6, 0.6, 0.4, C.red], [0.15, 0.9, 0.48, C.lilac], [0.7, 0.55, 0.34, C.red]]) { b.cyl(x, 0, -0.25, R * 0.25, R * 0.2, h * 0.75, 6, { c: 0xf0e6d0 }); b.lathe(x, h * 0.72, -0.25, [[R * 0.2, 0], [R, R * 0.15], [R * 0.7, R * 0.45], [0.001, R * 0.55]], 10, { c, glow: 0.35 }); for (let k = 0; k < 4; k++) { const a = k * 1.57; b.ball(x + Math.cos(a) * R * 0.55, h * 0.72 + R * 0.32, -0.25 + Math.sin(a) * R * 0.55, 0.05, 0.04, 0.05, { seg: 5, rows: 3, c: 0xffffff, glow: 0.6 }); } } };
const runeArch = (b, w) => {
  for (const s of [-1, 1]) { b.box(s * (w / 2 - 0.2), 0, -0.25, 0.45, 3.0, 0.5, { c: C.stone, top: C.stoneL }); for (let y = 0.5; y < 2.8; y += 0.7) b.box(s * (w / 2 - 0.2), y, -0.0, 0.25, 0.25, 0.02, { c: C.magic, glow: 1, skip: '' }); }
  const pts = []; for (let i = 0; i <= 12; i++) { const a = PI * i / 12; pts.push([Math.cos(a) * (w / 2 - 0.2), 2.6 + Math.sin(a) * 0.55, -0.25]); } b.tube(pts, 0.26, 5, { c: C.stone, top: C.stoneL });
  b.box(0, 1.3, -0.25, w - 0.7, 1.35, 0.04, { c: 0x5a3aa8, glow: 0.35, skip: '' });
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.5; x += 0.45) b.box(x, 1.55 + Math.abs(Math.sin(x * 4)) * 0.6, -0.22, 0.18, 0.18, 0.02, { c: C.gold, glow: 1, skip: '' });
};
M['high:eArch'] = spanOf(runeArch, SPAN.high); M['wideHigh:eArchW'] = spanOf(runeArch, SPAN.wideHigh); M['gantry:eGantry'] = spanOf(runeArch, SPAN.gantry);
M['wideLow:eHedgeW'] = wideOf(M['low:eHedge']);
M['mid:eRope'] = (b) => { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([-1.15 + 2.3 * t, 1.32 - Math.sin(t * PI) * 0.12, -0.15]); } b.tube(pts, 0.05, 4, { c: C.woodL }); for (let i = 1; i < 5; i++) { const x = -1.15 + 2.3 * i / 5; b.box(x, 1.02, -0.15, 0.16, 0.22, 0.16, { c: 0x3a3a4a }); b.ball(x, 1.13, -0.15, 0.07, 0.09, 0.07, { seg: 6, rows: 4, c: C.gold, glow: 1 }); } for (const s of [-1, 1]) b.cyl(s * 1.15, 0, -0.15, 0.08, 0.08, 1.4, 6, { c: C.wood }); };
M['block:eTower'] = (b) => { b.cyl(0, 0, -0.75, 0.9, 0.85, 1.9, 10, { c: C.stone, top: C.stoneL }); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; b.box(Math.cos(a) * 0.85, 1.9, -0.75 + Math.sin(a) * 0.65, 0.3, 0.3, 0.3, { c: C.stone }); } b.lathe(0, 2.05, -0.75, [[0.5, 0], [0.001, 0.55]], 8, { c: C.roof }); b.box(0, 0.9, -0.08, 0.35, 0.55, 0.04, { c: 0xffe08a, glow: 1, skip: '' }); };
M['block:eChest'] = (b) => { b.box(0, 0, -0.75, 1.8, 1.4, 1.3, { c: C.wood, top: C.woodL }); b.push(0, 1.4, -0.75, 0, 1, 0, PI / 2); b.cyl(0, -0.9, 0, 0.62, 0.62, 1.8, 12, { c: C.woodL, arc: [0, PI] }); b.pop(); for (const x of [-0.7, 0, 0.7]) b.box(x, 0, -0.75, 0.12, 2.05, 1.34, { c: C.gold, metal: 0.8, gloss: 0.7 }); b.box(0, 1.1, -0.08, 0.3, 0.35, 0.05, { c: C.gold, metal: 0.8 }); b.ball(0, 2.1, -0.75, 0.55, 0.15, 0.4, { seg: 8, rows: 4, c: C.gold, glow: 0.8 }); };
M['cart:eCart'] = (b) => { b.box(0, 0.45, -1.2, 1.7, 0.5, 2.2, { c: C.wood, top: C.woodL }); for (const s of [-1, 1]) b.box(s * 0.86, 0.95, -1.2, 0.06, 0.2, 2.2, { c: C.gold, metal: 0.8 }); wheels(b, 0.92, -0.45, 0.42, { c: C.wood, top: C.gold }); wheels(b, 0.92, -1.95, 0.42, { c: C.wood, top: C.gold }); b.box(0, 0.95, -1.5, 1.2, 0.3, 1.0, { c: C.pink }); };
M['pit:eWell'] = (b, r) => { b.box(0, -0.04, -0.8, 2.2, 0.05, 1.6, { c: 0x0a0618, skip: '' }); b.ball(0, -0.02, -0.8, 0.8, 0.03, 0.62, { seg: 12, rows: 3, c: C.lilac, glow: 0.8 }); for (let i = 0; i < 6; i++) b.ball(r.range(-0.8, 0.8), r.range(0.1, 0.6), -r.range(0.2, 1.4), 0.05, 0.05, 0.05, { seg: 5, rows: 3, c: C.magic, glow: 1 }); for (const z of [0.05, -1.65]) b.box(0, 0, z, 2.3, 0.25, 0.2, { c: C.stone, top: C.stoneL, skip: '' }); };
M['log:eLog'] = (b, r) => { hcyl(b, 0, 0.36, -0.45, 0.36, 2.3, 10, { c: C.wood, top: C.woodL }); for (let i = 0; i < 6; i++) b.ball(r.range(-1, 1), 0.66, -0.45 + r.range(-0.2, 0.2), 0.16, 0.08, 0.16, { seg: 6, rows: 3, c: C.grassL }); for (let i = 0; i < 3; i++) b.ball(r.range(-0.8, 0.8), 0.78, -0.45, 0.05, 0.05, 0.05, { seg: 5, rows: 3, c: C.gold, glow: 1 }); };
M['ramp:eRamp'] = (b) => ramp(b, { c: C.stoneD, top: C.stone, side: C.stone }, (bb, hw, L, h) => { for (const s of [-1, 1]) bb.tube([[s * hw, 0.08, 0], [s * hw, h + 0.05, -L]], 0.07, 4, { c: C.gold, metal: 0.8 }); for (let i = 1; i < 5; i++) { const t = i / 5; bb.ball(0, h * t + 0.05, -L * t, 0.14, 0.03, 0.14, { seg: 6, rows: 3, c: C.magic, glow: 1 }); } });
// Poyezd: qirollik aravasi (yog'och, oltin bezak, katta g'ildiraklar) va ajdarho boshli tez arava
function coach(b, head, dragon = false) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1;
  b.box(0, 0.75, zm, 2.1, 0.4, len - 0.6, { c: dragon ? 0x3a1a2a : C.wood, top: C.woodL });
  b.extrude([[-1.05, 1.15], [1.05, 1.15], [1.1, 2.8], [0.8, 3.34], [-0.8, 3.34], [-1.1, 2.8]], z1 + 0.4, z0 - 0.4, { c: dragon ? 0x5a1a3a : 0x5a3aa8, gloss: 0.5 });
  for (let z = z0 - 1.6; z > z1 + 1; z -= 2.6) for (const s of [-1, 1]) { b.box(s * 1.1, 1.8, z, 0.04, 0.8, 1.0, { c: 0xffe08a, glow: 0.8, skip: '' }); b.box(s * 1.11, 1.75, z, 0.03, 0.95, 1.15, { c: C.gold, metal: 0.8, skip: '' }); }
  for (const s of [-1, 1]) b.box(s * 1.12, 2.85, zm, 0.04, 0.1, len - 1, { c: C.gold, metal: 0.8, skip: '' });
  for (const z of [z0 - 1.8, z1 + 1.8]) wheels(b, 1.0, z, 0.72, { c: C.woodL, top: C.gold });
  if (head && !dragon) { b.box(0, 1.15, z0 + 0.2, 2.0, 1.6, 0.6, { c: 0x5a3aa8 }); b.lathe(0, 2.75, z0 + 0.2, [[0.6, 0], [0.001, 0.9]], 8, { c: C.gold, metal: 0.8 }); for (const s of [-1, 1]) b.ball(s * 0.75, 2.3, z0 + 0.55, 0.16, 0.2, 0.1, { seg: 6, rows: 4, c: 0xffe08a, glow: 1 }); }
  if (head && dragon) {
    b.push(0, 2.2, z0 + 0.6); b.ball(0, 0, 0, 0.9, 0.8, 1.1, { seg: 12, rows: 7, c: 0x3a8a4a, top: 0x6ac86a }); b.ball(0, -0.3, 0.9, 0.6, 0.4, 0.7, { seg: 10, rows: 5, c: 0x3a8a4a });
    for (const s of [-1, 1]) { b.ball(s * 0.45, 0.3, 0.7, 0.15, 0.15, 0.1, { seg: 6, rows: 4, c: 0xffd24a, glow: 1 }); b.push(s * 0.5, 0.6, -0.2, 0, 1, -0.5 * s, s * 0.4); b.lathe(0, 0, 0, [[0.12, 0], [0.001, 0.7]], 5, { c: 0xf0e6d0 }); b.pop(); }
    b.ball(0, -0.4, 1.55, 0.25, 0.2, 0.1, { seg: 6, rows: 4, c: 0xff8a2a, glow: 1 }); b.pop();
  }
}
M['train:eCoach:head'] = (b) => coach(b, true); M['train:eCoach:car'] = (b) => coach(b, false);
M['train:eDragon:head'] = (b) => coach(b, true, true); M['train:eDragon:car'] = (b) => coach(b, false, true);
// Harakatlanuvchilar: tebranuvchi fonarli taxta, yerdan ko'tariladigan runa tosh, dumalovchi sehrli bochka
M['mid:eLantern'] = (b) => { for (const s of [-1, 1]) b.tube([[s * 0.2, 0, 0], [s * 0.9, -1.95, 0]], 0.03, 3, { c: 0x3a3a4a }); b.box(0, -2.18, 0, 2.2, 0.18, 0.2, { c: C.wood, top: C.woodL }); for (const x of [-0.7, 0, 0.7]) { b.box(x, -2.5, 0, 0.2, 0.3, 0.2, { c: 0x3a3a4a }); b.ball(x, -2.35, 0, 0.08, 0.11, 0.08, { seg: 6, rows: 4, c: C.gold, glow: 1 }); } };
M['low:eRune'] = (b) => { b.box(0, 0, -0.25, 1.9, 0.95, 0.5, { c: C.stone, top: C.stoneL }); for (let i = 0; i < 4; i++) b.box(-0.6 + i * 0.4, 0.25, 0.01, 0.2, 0.45, 0.02, { c: C.magic, glow: 1, skip: '' }); b.box(0, 0.85, 0.01, 1.5, 0.05, 0.02, { c: C.gold, glow: 1, skip: '' }); };
M['low:eRoll'] = (b) => { b.push(0, 0, 0, 0, 1, 0, PI / 2); b.lathe(0, -0.5, 0, [[0.42, 0], [0.5, 0.25], [0.5, 0.75], [0.42, 1.0]], 12, { c: C.wood }); for (const y of [-0.3, 0.3]) b.lathe(0, y, 0, [[0.51, 0], [0.51, 0.08]], 12, { c: C.gold, metal: 0.8 }); b.pop(); for (const s of [-1, 1]) b.disc(s * 0.5, 0, 0, 0.42, 12, { c: C.lilac, glow: 0.8, down: s < 0 }); };
// Maxsus bonus: Sehrli yomg'ir — yulduzli tayoqcha
M['pick:w:sehrli'] = (b) => {
  b.push(0, 0, 0, 0, 1, 0, 0.5); b.cyl(0, -0.45, 0, 0.04, 0.03, 0.55, 6, { c: 0x3a2a5a }); b.pop();
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; b.push(0.18, 0.22, 0, 0, 1, 0, a); b.lathe(0, 0, 0, [[0.1, 0], [0.001, 0.28]], 4, { c: C.gold, glow: 1 }); b.pop(); }
  b.ball(0.18, 0.22, 0, 0.12, 0.12, 0.08, { seg: 8, rows: 5, c: C.pink, glow: 1 });
};

const life = [
  { n: 16, move: 'drift', x: [5, 24], y: [1, 6], scale: [0.15, 0.3], spin: 1.5, speed: 0.6, amp: 1.2, build: (b) => b.ball(0, 0, 0, 0.5, 0.5, 0.5, { seg: 6, rows: 4, c: 0xfff08a, glow: 1 }) },
  { n: 3, move: 'fly', x: [30, 90], y: [18, 40], scale: [2.5, 4], speed: 12, build: (b) => {
    b.ball(0, 0, 0, 0.5, 0.45, 1.5, { seg: 10, rows: 6, c: 0x3a8a4a, top: 0x6ac86a }); b.ball(0, 0.25, 1.5, 0.35, 0.3, 0.5, { seg: 8, rows: 5, c: 0x3a8a4a });
    for (const s of [-1, 1]) { b.push(s * 0.3, 0.3, 0, 0, 1, 0, s * 0.35); b.ball(s * 1.6, 0, -0.2, 1.6, 0.05, 0.9, { seg: 10, rows: 3, c: 0x2a6a3a, top: 0xffa04a }); b.pop(); }
    b.tube([[0, 0, -1.4], [0, 0.2, -2.6], [0, 0.6, -3.4]], [0.3, 0.15, 0.05], 5, { c: 0x3a8a4a });
  } },
  { n: 10, move: 'bob', x: [8, 30], y: [4, 14], scale: [0.6, 1.0], amp: 1, freq: 0.6, build: (b) => { b.box(0, -0.3, 0, 0.5, 0.6, 0.5, { c: 0xffc06a, glow: 0.9 }); b.lathe(0, 0.3, 0, [[0.32, 0], [0.001, 0.2]], 4, { c: 0xd83a4a }); } },
  { n: 8, move: 'fly', x: [6, 20], y: [1.5, 5], scale: [0.5, 0.8], speed: 3, build: (b) => { for (const s of [-1, 1]) { b.push(0, 0, 0, 0, 1, 0, s * 0.6); b.ball(s * 0.25, 0, 0, 0.25, 0.03, 0.2, { seg: 8, rows: 3, c: C.pink, top: C.magic, glow: 0.8 }); b.pop(); } b.box(0, 0, 0, 0.04, 0.04, 0.25, { c: 0x2a2a3a }); } },
];

export default {
  people: false,
  sky: {
    top: '#1a2a6a', mid: '#8050b0', hor: '#ffc08a', fog: '#a880b4', sun: '#ffd89a', sunI: 2.2, sky: '#c8a0ff', gnd: '#3a6a3a', hemi: 1.35,
    night: 0.45, lamp: 1.6, stars: 0.45, cloud: '#ffb8e0', cloudA: 0.7, hill: '#4a3a7a', city: '#3a2a5a', snow: '#ffe8ff',
    dir: [-0.6, 0.4, 0.5], disc: [-0.55, 0.12, -1], near: 60, far: 180, envI: 0.75, haze: 0.6,
  },
  skyline(k) {
    const H = k.H;
    k.range({ base: 24, amp: 30, freq: 3, rough: 0.7, seed: 41 });
    for (let x = 0; x < k.W; x += k.r.range(160, 320)) {          // qal'a siluetlari
      for (let i = 0; i < 4; i++) { const tx = x + i * 18, h = k.r.range(40, 95); k.box(tx - 5, 10, h, 0.35); for (const o of [0, k.W, -k.W]) { const c = k.city; c.beginPath(); c.moveTo(tx + o - 7, H - h); c.lineTo(tx + o, H - h - 24); c.lineTo(tx + o + 7, H - h); c.fill(); } }
      k.box(x - 4, 64, 34, 0.2);
    }
    for (let x = 0; x < k.W; x += 14) k.tree(x + k.r.range(0, 8), k.r.range(6, 10), k.r.range(16, 28));
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: BRIDGE },
  gate(b) { for (const s of [-1, 1]) castleTower(b, s * 7.8, 0, 9, 1.2); const pts = []; for (let i = 0; i <= 12; i++) { const a = PI * i / 12; pts.push([Math.cos(a) * 7.8, 9 + Math.sin(a) * 2.5, 0]); } b.tube(pts, 0.45, 5, { c: C.stone, top: C.stoneL }); b.box(0, 11.2, 0.5, 4, 1, 0.1, { c: C.gold, metal: 0.8 }); },
  birds: [], motes: 'sparkle',
  models: M, track, backdrop(B) {
    B.stars({ n: 500, below: false });
    B.planet({ dir: [0.5, 0.45, -0.75], dist: 330, r: 26, rock: 1, a: '#ffd0f0', b: '#c890d8', c: '#ffffff', glow: '#ffc0e8', light: [-0.6, 0.3, 0.6] });
    B.planet({ dir: [0.75, 0.3, -0.6], dist: 300, r: 11, rock: 1, a: '#f0f0ff', b: '#a8a8c8', c: '#ffffff', glow: '#e8e8ff' });
    B.glow({ dir: [-0.55, 0.12, -1], size: 300, a: '#ffc07a', b: '#2a1a4a', soft: 0.4 });
  },
  life,
};
