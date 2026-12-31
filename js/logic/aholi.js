/**
 * Aholi: kim qayerda nima ish qiladi (DOM'siz, Node'da testlanadi).
 * Xaritadagi har bir odam joyi (Builder.npc) — o'tirish, rasta ortida turish, suhbat davrasi, dala, yo'lak —
 * shu yerda 15 ta 3D personajdan biriga va uning mashg'ulotiga aylanadi. Tanlov joyning o'ziga bog'liq
 * (tasodifiy emas): bo'lak qayta ko'ringanda ham o'sha odam o'sha ishni qiladi.
 */

/** Personajlar: fayl nomi (assets/models/aholi/<id>.glb) → ovoz roli (logic/voices.js ROLES) va jinsi */
export const CAST = {
  bobo: { voice: 'bobo', g: 'm' },
  buvi: { voice: 'buvi', g: 'f' },
  qishloq_yigit: { voice: { village: 'qishloq', city: 'yigit' }, g: 'm' },
  atlas_qiz: { voice: 'qiz', g: 'f' },
  oqituvchi: { voice: 'qiz', g: 'f' },
  sariq_qiz: { voice: 'bola', g: 'x' },
  bolakay: { voice: 'bola', g: 'x' },
  qizcha: { voice: 'bola', g: 'x' },
  quruvchi: { voice: 'quruvchi', g: 'm' },
  politsiya: { voice: { village: 'yigit', city: 'shahar' }, g: 'm' },
  oshpaz: { voice: 'sotuvchi', g: 'm' },
  dokondor: { voice: 'dokon', g: 'm' },
  shifokor: { voice: { village: 'yigit', city: 'shahar' }, g: 'm' },
  tadbirkor: { voice: { village: 'yigit', city: 'shahar' }, g: 'm' },
  dehqon: { voice: 'dehqon', g: 'm' },
};

/** Yuklash navbati: eng ko'p uchraydiganlari birinchi */
export const LOAD_ORDER = ['bobo', 'buvi', 'qishloq_yigit', 'atlas_qiz', 'dokondor', 'bolakay', 'qizcha', 'dehqon',
  'tadbirkor', 'oqituvchi', 'quruvchi', 'sariq_qiz', 'oshpaz', 'politsiya', 'shifokor'];

export const voiceRole = (id, setting) => { const v = CAST[id]?.voice; return typeof v === 'string' ? v : v?.[setting] ?? null; };

/** Joyga bog'liq barqaror "tasodif" [0, 1) */
export function hash(a, b = 0) {
  let h = Math.imul((a * 1e6) | 0, 2654435761) ^ Math.imul((b + 0x9e37) | 0, 1597334677);
  h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function pick(list, u) {
  let x = u * list.reduce((a, [, w]) => a + w, 0);
  for (const it of list) { if ((x -= it[1]) < 0) return it; }
  return list[list.length - 1];
}

// Mashg'ulotlar: [klip, og'irlik] — klip shu personajda bo'lmasa tashlab ketiladi
const ADULT = [['Idle', 4], ['LookAround', 2], ['Talk', 2]];
const SPECIAL = {
  bobo: [['Special_StrokeBeard', 2]], buvi: [['Special_AdjustScarf', 2]], atlas_qiz: [['Special_UzbekDance', 0.6]],
  tadbirkor: [['Special_PhoneCall', 2], ['Special_CheckWatch', 1.5]], shifokor: [['Special_CheckClipboard', 2.5]],
  oqituvchi: [['Special_Explain', 1.5], ['Special_AdjustBag', 1]], dokondor: [['Special_ArrangeGoods', 1]],
  qishloq_yigit: [['Special_GiveDirections', 1]], politsiya: [['Special_DirectTraffic', 3], ['Special_Salute', 0.6]],
};

/**
 * Joy → { id: personaj, act: mashg'ulot nomi, clips: [[klip, og'irlik]...], sit, walk } yoki null (joy bo'sh)
 * spot: Builder.npc yozuvi { x, y, z, mode, walk, greet, role, grp, seed }, setting: 'city' | 'village'
 */
export function cast(spot, setting = 'city') {
  const u = hash(spot.seed, 1), v = hash(spot.seed, 2), city = setting === 'city', far = Math.abs(spot.x) > 11.5;
  const res = (id, act, clips, extra) => ({ id, act, clips, ...extra });
  const adult = (id) => [...ADULT, ...(SPECIAL[id] || [])];

  // Skameyka, tapchan: bobolar va buvilar o'tirib dam oladi
  if (spot.mode === 4 || spot.role === 'sit') {
    const [id] = pick(city ? [['bobo', 5], ['buvi', 4], ['tadbirkor', 1], ['oqituvchi', 1]] : [['bobo', 5], ['buvi', 4], ['dehqon', 1.5], ['dokondor', 1]], u);
    return res(id, 'sit', [['SitIdle', 1]], { sit: true });
  }
  // Rasta ortida: sotuvchi savdo qiladi (non, meva — oshpaz ham bo'ladi)
  if (spot.role === 'seller') {
    if (hash(spot.seed, 9) < 0.3) return null;          // ba'zi rastada sotuvchi hozir yo'q
    const food = ['bread', 'fruit', 'melons', 'spice', 'food'].includes(spot.kind);
    const [id] = pick(food ? [['dokondor', 3], ['oshpaz', 2.5], ['atlas_qiz', 2], ['buvi', 1.5], ['bobo', 1]] : [['dokondor', 3], ['atlas_qiz', 2.5], ['buvi', 1.5], ['bobo', 1.5], ['oqituvchi', 1]], u);
    const clips = id === 'oshpaz' ? [['Special_StirPlov', 3], ['Talk', 1], ['Idle', 1]]
      : [['Talk', 2.5], ['Wave', 1], ['Idle', 1.5], ...(id === 'dokondor' ? [['Special_ArrangeGoods', 3], ['Greet_HandOnHeart', 1]] : [])];
    return res(id, 'sell', clips);
  }
  // Suhbat davrasi: bir davrada bir xil odamlar — buvilar, yoshlar yoki bobolar gaplashadi
  if (spot.role === 'talk' && spot.grp != null && spot.grp >= 0) {
    const g = hash(spot.grp, 7);
    const pool = g < 0.4 ? [['buvi', 3], ['atlas_qiz', 2]] : g < 0.75 ? (city ? [['qishloq_yigit', 2], ['tadbirkor', 2], ['oqituvchi', 2], ['sariq_qiz', 1]] : [['qishloq_yigit', 3], ['atlas_qiz', 2], ['oqituvchi', 1]]) : [['bobo', 3], ['dehqon', 2]];
    const [id] = pick(pool, u);
    return res(id, g < 0.4 ? 'chat-buvilar' : g < 0.75 ? 'chat-yoshlar' : 'chat-bobolar', [['Talk', 4], ['Idle', 1.5], ['Greet_HandOnHeart', 0.5], ['LookAround', 0.5]]);
  }
  // Yo'lak bo'ylab yuradiganlar
  if (spot.walk) {
    const [id, , carry] = pick(city
      ? [['tadbirkor', 3], ['shifokor', 1.5], ['oqituvchi', 2], ['qishloq_yigit', 2], ['atlas_qiz', 2], ['sariq_qiz', 1], ['politsiya', 0.8], ['quruvchi', 1.2, 'Special_CarryBox'], ['bobo', 0.8], ['buvi', 0.8]]
      : [['qishloq_yigit', 3], ['atlas_qiz', 3], ['bobo', 1.5], ['buvi', 1.5], ['oqituvchi', 1], ['dehqon', 1.3, 'Special_CarrySack'], ['bolakay', 0.8], ['qizcha', 0.8]], u);
    const gait = carry && v < 0.6 ? carry : 'Walk';
    return res(id, gait === 'Walk' ? 'walk' : 'carry', [['Idle', 2], ['LookAround', 1]], { walk: true, gait });
  }
  // Dala va hovli chetlari (yo'ldan uzoqda yoki pastdagi yer): dehqonlar ishlaydi, bolalar o'ynaydi
  if (spot.y < 0) {
    if (u < (city ? 0.45 : 0.75)) return res('dehqon', 'farm', [['Special_HoeWork', 6], ['Idle', 1], ['LookAround', 0.6]]);
    return play(v);
  }
  if (far) {
    if (!city && u < 0.4) return res('dehqon', 'farm', [['Special_HoeWork', 6], ['Idle', 1], ['LookAround', 0.6]]);
    if (u < (city ? 0.55 : 0.7)) return play(v);
  }
  // Yo'lak chetida turganlar: bolalar o'ynaydi, quruvchilar ishlaydi, militsioner tartib saqlaydi, qolganlar kundalik ishida
  if (u < 0.2) return play(v);
  if (city && u < 0.32) return res('quruvchi', 'build', [['Special_Hammer', 5], ['Idle', 1], ['Talk', 0.6]]);
  if (city && u < 0.38) return res('politsiya', 'police', adult('politsiya'));
  if (!city && u < 0.27) return res('dehqon', 'rest', [['Idle', 2], ['Talk', 2], ['LookAround', 1], ['Greet_HandOnHeart', 0.6]]);
  const [id] = pick(city
    ? [['tadbirkor', 3], ['oqituvchi', 2], ['qishloq_yigit', 2], ['atlas_qiz', 2], ['shifokor', 1.2], ['bobo', 1.2], ['buvi', 1.2], ['dokondor', 0.8]]
    : [['qishloq_yigit', 3], ['atlas_qiz', 3], ['bobo', 2], ['buvi', 2], ['oqituvchi', 1], ['dokondor', 0.8]], v);
  return res(id, 'stand', adult(id));
}

function play(v) {
  const [id] = pick([['bolakay', 3], ['qizcha', 2.5], ['sariq_qiz', 2]], v);
  const fun = { bolakay: [['Special_KickBall', 5], ['Jump', 1.5], ['Wave', 0.8]], qizcha: [['Special_Twirl', 4], ['Jump', 2], ['Wave', 0.8]], sariq_qiz: [['Special_Clap', 4], ['Jump', 2], ['Wave', 0.8]] }[id];
  return { id, act: 'play', clips: fun };
}

/** Yuruvchining yo'ldagi joyi: borib-kelib yuradi, uchlarida to'xtab atrofga qaraydi. t — soniya */
export function walkAt(w, speed, t, seed, pause = 2.2) {
  const [ax, az, bx, bz] = w, dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
  const go = len / Math.max(0.2, speed), T = 2 * go + 2 * pause, q = (t + seed * T) % T;
  if (q < go) { const f = q / go; return { x: ax + dx * f, z: az + dz * f, ry: Math.atan2(dx, dz), moving: true }; }
  if (q < go + pause) return { x: bx, z: bz, ry: Math.atan2(-dx, -dz), moving: false };
  if (q < 2 * go + pause) { const f = 1 - (q - go - pause) / go; return { x: ax + dx * f, z: az + dz * f, ry: Math.atan2(-dx, -dz), moving: true }; }
  return { x: ax, z: az, ry: Math.atan2(dx, dz), moving: false };
}
