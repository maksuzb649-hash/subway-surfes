// O'yinchi taraqqiyoti: missiyalar, kunlik sinov, yutuqlar, tajriba darajasi, kosmetika, umumiy statistika va tarix.
// Hammasi saqlanadigan oddiy obyekt (save.data.prog) ustida ishlaydi, DOM va Three.js'ga bog'liq emas — testlanadi.

// ---------- Missiyalar ----------
// kind: 'r' — bitta yugurishda erishiladi (eng yaxshi natija), 't' — yugurishlar bo'yicha yig'iladi
// stat — summary() dagi kalit, goal — maqsad, coins/xp — mukofot
export const MISSIONS = [
  { id: 'run500', kind: 'r', stat: 'm', goal: 500, coins: 100, xp: 60 },
  { id: 'coins100', kind: 'r', stat: 'coins', goal: 100, coins: 100, xp: 60 },
  { id: 'jump30', kind: 't', stat: 'jumps', goal: 30, coins: 80, xp: 50 },
  { id: 'slide25', kind: 't', stat: 'slides', goal: 25, coins: 80, xp: 50 },
  { id: 'power3', kind: 'r', stat: 'powers', goal: 3, coins: 120, xp: 70 },
  { id: 'score5k', kind: 'r', stat: 'pts', goal: 5000, coins: 150, xp: 80 },
  { id: 'perfect5', kind: 't', stat: 'perfect', goal: 5, coins: 150, xp: 80 },
  { id: 'near5', kind: 't', stat: 'near', goal: 5, coins: 150, xp: 80 },
  { id: 'combo15', kind: 'r', stat: 'combo', goal: 15, coins: 150, xp: 90 },
  { id: 'roof150', kind: 't', stat: 'roof', goal: 150, coins: 150, xp: 90 },
  { id: 'double10', kind: 't', stat: 'doubles', goal: 10, coins: 150, xp: 90 },
  { id: 'event2', kind: 't', stat: 'events', goal: 2, coins: 200, xp: 100 },
  { id: 'clean1', kind: 't', stat: 'eventsOk', goal: 1, coins: 250, xp: 120 },
  { id: 'gem3', kind: 't', stat: 'gems', goal: 3, coins: 200, xp: 100 },
  { id: 'smash10', kind: 't', stat: 'smashed', goal: 10, coins: 200, xp: 100 },
  { id: 'region2', kind: 'r', stat: 'regions', goal: 2, coins: 200, xp: 110 },
  { id: 'stage2', kind: 'r', stat: 'stage', goal: 2, coins: 200, xp: 110, fixed: true },
  { id: 'clean400', kind: 'r', stat: 'clean', goal: 400, coins: 250, xp: 120 },
  { id: 'air20', kind: 't', stat: 'air', goal: 20, coins: 200, xp: 110 },
  { id: 'lane100', kind: 't', stat: 'lanes', goal: 100, coins: 200, xp: 110 },
  { id: 'run1500', kind: 'r', stat: 'm', goal: 1500, coins: 300, xp: 150 },
  { id: 'coins300', kind: 'r', stat: 'coins', goal: 300, coins: 300, xp: 150 },
  { id: 'score25k', kind: 'r', stat: 'pts', goal: 25000, coins: 350, xp: 170 },
  { id: 'stage3', kind: 'r', stat: 'stage', goal: 3, coins: 400, xp: 200, fixed: true },
  { id: 'doppi1', kind: 't', stat: 'doppi', goal: 1, coins: 500, xp: 220 },
];
export const SLOTS = 3;
/** Mukofot ko'paytmalari (admin panelidan): missiyalar, yutuqlar, yangi daraja. Asl qiymat — 1 */
export const REWARD = { mission: 1, ach: 1, level: 1 };
/** Missiyalar ro'yxati tugagach qaytadan boshlanadi, maqsadlar har aylanishda 1,5 barobar oshadi (bosqich — ko'pi bilan 6) */
export const missionGoal = (m, tier = 0) => (m.fixed ? Math.min(6, m.goal + tier) : Math.round(m.goal * 1.5 ** tier));
/** Missiya mukofoti (ekranda ko'rsatiladigani bilan aynan bir xil hisob) */
export const missionReward = (m, tier = 0) => ({ coins: Math.round(m.coins * (1 + tier * 0.5) * REWARD.mission), xp: Math.round(m.xp * (1 + tier * 0.5)) });
const reward = missionReward;
/** Hozir faol (admin o'chirmagan) missiyalar */
const enabledMissions = () => { const on = MISSIONS.filter((m) => !m.off); return on.length ? on : MISSIONS; };

// ---------- Kunlik sinov ----------
export const DAILY = { mul: 1.5, coins: 400, xp: 200 };
export const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Shu kunning sinovi: sana bo'yicha tanlanadi (hammada bir xil; admin o'chirgan missiyalar chiqmaydi) */
export const dailyFor = (key) => { const pool = enabledMissions(); return pool[hash(key) % pool.length]; };
export const dailyGoal = (m) => (m.fixed ? Math.min(6, m.goal + 1) : Math.round(m.goal * DAILY.mul));
const prevDay = (key) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1).getTime()); };

// ---------- Yutuqlar (bir martalik) ----------
// val(p) — hozirgi qiymat (p: taraqqiyot obyekti: life — umumiy, best — eng yaxshi natijalar), goal — maqsad
const A = (id, coins, goal, val) => ({ id, coins, goal, val, test: (p) => val(p) >= goal });
export const ACHIEVEMENTS = [
  A('firstRun', 50, 1, (p) => p.life.runs),
  A('km1', 150, 1000, (p) => p.best.m),
  A('km5', 500, 5000, (p) => p.best.m),
  A('km10', 1500, 10000, (p) => p.best.m),
  A('total10k', 200, 10000, (p) => p.life.meters),
  A('total100k', 1000, 100000, (p) => p.life.meters),
  A('coins1k', 150, 1000, (p) => p.life.coins),
  A('coins10k', 800, 10000, (p) => p.life.coins),
  A('score100k', 600, 100000, (p) => p.best.pts),
  A('regions12', 1000, 12, (p) => p.regions.length),
  A('expert', 300, 4, (p) => p.best.stage),
  A('events10', 400, 10, (p) => p.life.eventsOk),
  A('combo50', 400, 50, (p) => p.best.combo),
  A('perfect100', 400, 100, (p) => p.life.perfect),
  A('gems25', 300, 25, (p) => p.life.gems),
  A('doppi3', 500, 3, (p) => p.life.doppi),
  A('powers100', 300, 100, (p) => p.life.powers),
  A('missions10', 300, 10, (p) => p.life.missions),
  A('missions25', 800, 25, (p) => p.life.missions),
  A('streak7', 700, 7, (p) => p.daily.best),
];

// ---------- Tajriba darajasi ----------
export const MAX_LEVEL = 99;
/** L-darajadan keyingisiga o'tish uchun kerakli tajriba */
export const xpNeed = (L) => 200 + 100 * L;
export const levelReward = (L) => Math.round(50 * L * REWARD.level);   // yangi darajaga chiqqanda tanga
/** Yugurishdan olinadigan tajriba: har 10 m — 1, har toza o'tilgan hodisa — 20 */
export const runXp = (sum) => Math.floor(sum.m / 10) + sum.eventsOk * 20;

// ---------- Kosmetika ----------
// slot: trail (orqadagi iz), step (qadam izi), hat (bosh kiyim — Bola uchun); cost — tanga, level — shu darajada bepul ochiladi,
// ach — yutuq bilan ochiladi
export const COSMETICS = [
  { id: 'trSpark', slot: 'trail', level: 2 },
  { id: 'trPetal', slot: 'trail', cost: 600 },
  { id: 'trSilk', slot: 'trail', level: 8 },
  { id: 'trRainbow', slot: 'trail', cost: 1500 },
  { id: 'trFire', slot: 'trail', level: 15 },
  { id: 'stGold', slot: 'step', cost: 400 },
  { id: 'stFlower', slot: 'step', level: 5 },
  { id: 'stFrost', slot: 'step', cost: 800 },
  { id: 'stStar', slot: 'step', level: 12 },
  { id: 'stFlame', slot: 'step', cost: 1200 },
  { id: 'hatDoppi', slot: 'hat', cost: 500 },
  { id: 'hatGold', slot: 'hat', ach: 'doppi3' },
  // premium izlar: faqat PREMIUM SHOP orqali yoki admin beradi (tangaga sotilmaydi)
  { id: 'trCosmic', slot: 'trail', prem: true },
  { id: 'trPlasma', slot: 'trail', prem: true },
  { id: 'trAurora', slot: 'trail', prem: true },
];
export const SLOT_IDS = ['trail', 'step', 'hat'];
export const cosmetic = (id) => COSMETICS.find((c) => c.id === id);

// ---------- Saqlanadigan holat ----------
const LIFE = ['runs', 'meters', 'coins', 'points', 'jumps', 'slides', 'lanes', 'powers', 'smashed', 'perfect', 'near', 'doubles', 'events', 'eventsOk', 'gems', 'doppi', 'roof', 'air', 'time', 'missions', 'bumps', 'passed'];
const BEST = ['m', 'pts', 'coins', 'combo', 'stage', 'clean', 'regions'];
export function freshProgress() {
  return {
    xp: 0, level: 1,
    missions: { slots: [0, 1, 2], prog: [0, 0, 0], next: SLOTS, tier: 0 },
    daily: { day: '', prog: 0, done: false, streak: 0, best: 0, last: '' },
    ach: [], regions: [], history: [],
    life: Object.fromEntries(LIFE.map((k) => [k, 0])), best: Object.fromEntries(BEST.map((k) => [k, 0])),
    cos: { own: [], on: { trail: '', step: '', hat: '' } },
  };
}
const n = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? v : d);
/** Buzilgan yoki eski saqlanganni to'g'rilaydi */
export function cleanProgress(o) {
  const f = freshProgress(); if (!o || typeof o !== 'object') return f;
  f.xp = Math.floor(n(o.xp)); f.level = Math.min(MAX_LEVEL, Math.max(1, Math.floor(n(o.level, 1))));
  const m = o.missions || {};
  if (Array.isArray(m.slots) && m.slots.length === SLOTS && m.slots.every((i) => Number.isInteger(i) && i >= 0 && i < MISSIONS.length) && new Set(m.slots).size === SLOTS) f.missions.slots = [...m.slots];
  if (Array.isArray(m.prog)) f.missions.prog = f.missions.slots.map((_, i) => n(m.prog[i]));
  f.missions.next = Number.isInteger(m.next) && m.next >= 0 ? m.next : SLOTS; f.missions.tier = Math.floor(n(m.tier));
  const d = o.daily || {};
  f.daily = { day: typeof d.day === 'string' ? d.day : '', prog: n(d.prog), done: d.done === true, streak: Math.floor(n(d.streak)), best: Math.floor(n(d.best)), last: typeof d.last === 'string' ? d.last : '' };
  if (Array.isArray(o.ach)) f.ach = o.ach.filter((id) => ACHIEVEMENTS.some((a) => a.id === id));
  if (Array.isArray(o.regions)) f.regions = [...new Set(o.regions.filter((r) => typeof r === 'string'))].slice(0, 12);
  if (Array.isArray(o.history)) f.history = o.history.filter((r) => r && Number.isFinite(r.m) && Number.isFinite(r.t)).slice(0, 15);
  for (const k of LIFE) f.life[k] = n(o.life?.[k]);
  for (const k of BEST) f.best[k] = n(o.best?.[k]);
  if (Array.isArray(o.cos?.own)) f.cos.own = o.cos.own.filter((id) => cosmetic(id));
  for (const s of SLOT_IDS) { const id = o.cos?.on?.[s]; if (id && f.cos.own.includes(id) && cosmetic(id).slot === s) f.cos.on[s] = id; }
  return f;
}

/** Yugurish yakuni: missiyalar va yutuqlar shu qiymatlar bilan tekshiriladi */
export function summary(run) {
  const S = run.stats;
  return {
    m: run.distance, pts: run.points, coins: run.coins, jumps: S.jumps, slides: S.slides, lanes: S.lanes, powers: S.powers, smashed: S.smashed,
    bumps: S.bumps, doubles: S.doubles, perfect: S.perfect, near: S.near, roof: Math.floor(S.roofM), air: S.airCoins, gems: S.gems || 0, doppi: S.doppi || 0,
    events: S.events, eventsOk: S.eventsOk, combo: S.combo, passed: S.passed || 0, stage: run.stage + 1, regions: run.visited ? run.visited.size : 1,
    clean: Math.floor(Math.max(S.cleanBest || 0, run.s - (run.cleanFrom || 0))), time: Math.floor(run.time), keys: run.visited ? [...run.visited] : [],
  };
}

/** Missiyaning hozirgi qiymati: saqlangan + shu yugurishdagi */
export function missionValue(m, saved, sum) { return m.kind === 'r' ? Math.max(saved, sum[m.stat] || 0) : saved + (sum[m.stat] || 0); }

/** Yugurish davomida: qaysi missiyalar hozirgina bajarildi (faqat xabar uchun; mukofot yakunda beriladi) */
export function liveDone(p, sum, seen) {
  const out = [], M = p.missions;
  M.slots.forEach((idx, i) => {
    const m = MISSIONS[idx], key = `m${idx}`;
    if (!seen.has(key) && missionValue(m, M.prog[i], sum) >= missionGoal(m, M.tier)) { seen.add(key); out.push({ type: 'mission', id: m.id }); }
  });
  const day = p.daily, dm = dailyFor(day.day || '');
  if (day.day && !day.done && !seen.has('daily') && missionValue(dm, day.prog, sum) >= dailyGoal(dm)) { seen.add('daily'); out.push({ type: 'daily', id: dm.id }); }
  return out;
}

/** Yugurish natijasini umumiy statistika, eng yaxshi natijalar va bo'lingan viloyatlarga qo'shadi (yugurishlar soni bundan tashqari) */
function addStats(p, sum) {
  const L = p.life; L.meters += sum.m; L.coins += sum.coins; L.points += sum.pts; L.time += sum.time;
  for (const k of ['jumps', 'slides', 'lanes', 'powers', 'smashed', 'perfect', 'near', 'doubles', 'events', 'eventsOk', 'gems', 'doppi', 'roof', 'air', 'bumps', 'passed']) L[k] += sum[k] || 0;
  for (const k of ['m', 'pts', 'coins', 'combo', 'stage', 'clean', 'regions']) p.best[k] = Math.max(p.best[k], sum[k] || 0);
  for (const k of sum.keys || []) if (!p.regions.includes(k)) p.regions.push(k);
}

/** Faqat yugurish yakunida aniqlanadigan yutuqlar (yugurishlar va missiyalar soni, kunlik seriya) — jonli xabar bermaydi */
const END_ONLY = new Set(['firstRun', 'missions10', 'missions25', 'streak7']);
/**
 * Yugurish davomida: shu yugurish natijasi bilan qaysi yutuqlar hozirgina ochildi (faqat xabar uchun; yutuq va mukofot
 * yakunda finishRun'da beriladi). Hisob finishRun bilan bir xil (addStats), saqlangan holat o'zgarmaydi.
 */
export function liveAch(p, sum, seen) {
  const q = { ...p, life: { ...p.life }, best: { ...p.best }, regions: [...p.regions] }; addStats(q, sum);
  const out = [];
  for (const a of ACHIEVEMENTS) {
    const key = `a:${a.id}`;
    if (END_ONLY.has(a.id) || seen.has(key) || p.ach.includes(a.id) || !a.test(q)) continue;
    seen.add(key); out.push(a.id);
  }
  return out;
}

/** Kun almashganda kunlik sinovni yangilaydi */
export function syncDaily(p, now) {
  const key = dayKey(now), d = p.daily;
  if (d.day !== key) { d.day = key; d.prog = 0; d.done = false; if (d.last && d.last !== prevDay(key) && d.last !== key) d.streak = 0; }
  return dailyFor(key);
}

/**
 * Yugurish yakunini yozadi. Qaytaradi: { coins: jami mukofot, xp, missions: [...], daily, ach: [...], levels: [...] }
 * hero — qahramon, now — vaqt (ms)
 */
export function finishRun(p, sum, now, hero = 'bola', xpPct = 0) {
  const res = { coins: 0, xp: Math.round(runXp(sum) * (1 + Math.max(0, xpPct) / 100)), missions: [], daily: null, ach: [], levels: [] };   // xpPct: EXPERIENCE + rank
  // umumiy statistika va eng yaxshi natijalar
  const L = p.life; L.runs++; addStats(p, sum);
  if (sum.m > 0) { p.history.unshift({ m: sum.m, p: sum.pts, c: sum.coins, t: now, h: hero, st: sum.stage, tm: sum.time }); p.history.length = Math.min(15, p.history.length); }
  // missiyalar: bajarilgani mukofot beradi va o'rniga ro'yxatdagi keyingisi keladi
  const M = p.missions;
  for (let i = 0; i < SLOTS; i++) {
    const m = MISSIONS[M.slots[i]], v = missionValue(m, M.prog[i], sum), goal = missionGoal(m, M.tier);
    if (v >= goal) {
      const r = reward(m, M.tier); res.coins += r.coins; res.xp += r.xp; res.missions.push({ id: m.id, goal, ...r }); L.missions++;
      M.slots[i] = nextMission(M); M.prog[i] = 0;
    } else M.prog[i] = v;
  }
  // kunlik sinov
  const dm = syncDaily(p, now), d = p.daily;
  if (!d.done) {
    d.prog = missionValue(dm, d.prog, sum);
    if (d.prog >= dailyGoal(dm)) {
      d.done = true; d.streak = d.last === prevDay(d.day) ? d.streak + 1 : 1; d.best = Math.max(d.best, d.streak); d.last = d.day;
      res.coins += DAILY.coins; res.xp += DAILY.xp; res.daily = { id: dm.id, streak: d.streak, coins: DAILY.coins, xp: DAILY.xp };
    }
  }
  // tajriba va daraja
  p.xp += res.xp;
  while (p.level < MAX_LEVEL && p.xp >= xpNeed(p.level)) { p.xp -= xpNeed(p.level); p.level++; const c = levelReward(p.level); res.coins += c; res.levels.push({ level: p.level, coins: c, unlock: COSMETICS.filter((k) => k.level === p.level).map((k) => k.id) }); }
  unlockByLevel(p);
  // yutuqlar
  for (const a of ACHIEVEMENTS) if (!p.ach.includes(a.id) && a.test(p)) { p.ach.push(a.id); res.coins += a.coins; res.ach.push({ id: a.id, coins: a.coins }); }
  for (const c of COSMETICS) if (c.ach && p.ach.includes(c.ach) && !p.cos.own.includes(c.id)) p.cos.own.push(c.id);
  return res;
}

function nextMission(M) {
  // keyingi missiya: hozir faol bo'lmaganlaridan ro'yxat tartibida (admin o'chirganlari tashlab ketiladi); ro'yxat tugasa — yangi aylanish (qiyinroq)
  const allOff = MISSIONS.every((m) => m.off);
  for (let k = 0; k < MISSIONS.length * 2; k++) {
    if (M.next >= MISSIONS.length) { M.next = 0; M.tier++; }
    const i = M.next++;
    if (!M.slots.includes(i) && (allOff || !MISSIONS[i].off)) return i;
  }
  return M.slots.length ? MISSIONS.findIndex((m, i) => !M.slots.includes(i)) : 0;
}

/** Admin o'chirgan missiya joyida turgan bo'lsa — o'rniga keyingisi qo'yiladi (true — o'zgardi) */
export function fixMissionSlots(p) {
  const M = p.missions; let changed = false;
  M.slots.forEach((idx, i) => { if (MISSIONS[idx]?.off) { M.slots[i] = -1; changed = true; } });
  if (!changed) return false;
  M.slots.forEach((idx, i) => { if (idx === -1) { M.slots[i] = nextMission(M); M.prog[i] = 0; } });
  return true;
}

export function unlockByLevel(p) { for (const c of COSMETICS) if (c.level && p.level >= c.level && !p.cos.own.includes(c.id)) p.cos.own.push(c.id); }

/** Kosmetikani sotib olish: { ok, need }. cost — hozirgi narx (chegirma bilan); berilmasa — asl narx */
export function buyCosmetic(p, id, coins, cost) {
  const c = cosmetic(id); if (!c || p.cos.own.includes(id) || !c.cost) return { ok: false };
  const price = Number.isFinite(cost) ? cost : c.cost;
  if (coins < price) return { ok: false, need: price - coins };
  p.cos.own.push(id); p.cos.on[c.slot] = id; return { ok: true, cost: price };
}
/** Kiyish yoki yechish (bir xil bo'lsa yechadi) */
export function equip(p, id) {
  const c = cosmetic(id); if (!c || !p.cos.own.includes(id)) return false;
  p.cos.on[c.slot] = p.cos.on[c.slot] === id ? '' : id; return true;
}
