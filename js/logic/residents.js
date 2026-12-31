/**
 * Aholi: 15 ta tayyor 3D odam (assets/residents/*.glb) va kim qayerda nima bilan band bo'lishini tanlash.
 * DOM'siz — Node'da testlanadi. Joylar viloyat bo'laklarida (Builder.npc) belgilanadi; bu yerda har joyga
 * odam va ish beriladi: bobolar skameykada o'tiradi, buvilar va yoshlar suhbatlashadi, dehqon dalada ishlaydi,
 * sotuvchi rastada savdo qiladi, quruvchi qurilishda, bolalar o'ynaydi, qolganlar yo'lakda yuradi.
 */

import { SETTING } from './voices.js';

export const RES_DIR = 'assets/residents';

/**
 * Odamlar. H — bo'yi (m), walk — Walk klipidagi qadam tezligi (m/s), sit — o'tira oladi (SitIdle bor),
 * voice — aholi ovozlaridagi roli (shahar va qishloqda farq qilishi mumkin), idles — turganda navbat bilan,
 * greet — yuguruvchi yaqinlashganda (Uzbekcha qo'l ko'ksiga salom, qo'l silkitish, honor berish).
 */
export const CHARS = {
  villageMan: { file: 'NPC_001_VillageMan.glb', name: "Do'ppili yigit", g: 'm', H: 1.74, walk: 1.079, sit: true, voice: { city: 'yigit', village: 'qishloq' }, idles: ['Idle', 'LookAround', 'Special_GiveDirections'], greet: ['Greet_HandOnHeart', 'Wave'] },
  elderMan: { file: 'NPC_002_ElderlyMan.glb', name: 'Oqsoqol', g: 'm', H: 1.68, walk: 0.423, sit: true, voice: 'bobo', idles: ['Idle', 'Special_StrokeBeard', 'LookAround'], greet: ['Greet_HandOnHeart', 'Wave'] },
  elderWoman: { file: 'NPC_003_ElderlyWoman.glb', name: 'Buvi', g: 'f', H: 1.58, walk: 0.471, sit: true, voice: 'buvi', idles: ['Idle', 'Special_AdjustScarf', 'LookAround'], greet: ['Greet_HandOnHeart', 'Wave'] },
  tradWoman: { file: 'NPC_004_TraditionalWoman.glb', name: "Atlas ko'ylakli ayol", g: 'f', H: 1.62, walk: 0.728, sit: true, voice: 'qiz', idles: ['Idle', 'LookAround'], greet: ['Wave'] },
  boy: { file: 'NPC_005_YoungBoy.glb', name: "O'g'il bola", g: 'm', H: 1.22, walk: 1.049, kid: true, voice: 'bola', idles: ['Idle', 'LookAround'], greet: ['Wave', 'Jump'], play: ['Special_KickBall', 'Jump'] },
  girl: { file: 'NPC_006_YoungGirl.glb', name: 'Qizcha', g: 'f', H: 1.18, walk: 0.911, kid: true, voice: 'bola', idles: ['Idle', 'LookAround'], greet: ['Wave', 'Jump'], play: ['Special_Twirl', 'Jump'] },
  worker: { file: 'NPC_007_ConstructionWorker.glb', name: 'Quruvchi', g: 'm', H: 1.78, walk: 1.095, voice: 'quruvchi', idles: ['Idle', 'LookAround'], greet: ['Wave'], work: 'Special_Hammer', carry: ['Special_CarryBox', 0.939] },
  police: { file: 'NPC_008_PoliceOfficer.glb', name: 'Militsioner', g: 'm', H: 1.78, walk: 1.002, voice: 'shahar', idles: ['Idle', 'Special_DirectTraffic', 'LookAround'], greet: ['Special_Salute', 'Wave'] },
  chef: { file: 'NPC_009_Chef.glb', name: 'Oshpaz', g: 'm', H: 1.74, walk: 0.997, voice: 'sotuvchi', idles: ['Idle', 'LookAround'], greet: ['Wave'], work: 'Special_StirPlov' },
  shopkeeper: { file: 'NPC_010_Shopkeeper.glb', name: "Do'kondor", g: 'm', H: 1.72, walk: 0.843, sit: true, voice: 'dokon', idles: ['Special_ArrangeGoods', 'Idle', 'Talk'], greet: ['Greet_HandOnHeart', 'Wave'], work: 'Special_ArrangeGoods' },
  doctor: { file: 'NPC_011_Doctor.glb', name: 'Shifokor', g: 'm', H: 1.76, walk: 1.069, voice: 'shahar', idles: ['Idle', 'Special_CheckClipboard'], greet: ['Wave'] },
  businessman: { file: 'NPC_012_Businessman.glb', name: 'Ishbilarmon', g: 'm', H: 1.77, walk: 1.296, sit: true, voice: 'shahar', idles: ['Special_PhoneCall', 'Idle', 'Special_CheckWatch'], greet: ['Wave'] },
  farmer: { file: 'NPC_013_Farmer.glb', name: 'Dehqon', g: 'm', H: 1.73, walk: 0.962, sit: true, voice: 'dehqon', idles: ['Idle', 'LookAround'], greet: ['Greet_HandOnHeart', 'Wave'], work: 'Special_HoeWork', carry: ['Special_CarrySack', 0.824] },
  yellowGirl: { file: 'NPC_014_YellowDressGirl.glb', name: "Sariq ko'ylakli qizcha", g: 'f', H: 1.20, walk: 0.833, kid: true, voice: 'bola', idles: ['Idle', 'LookAround'], greet: ['Wave', 'Jump'], play: ['Special_Clap', 'Jump'] },
  teacher: { file: 'NPC_015_Teacher.glb', name: "O'qituvchi", g: 'f', H: 1.62, walk: 0.682, sit: true, voice: 'qiz', idles: ['Special_AdjustBag', 'Idle', 'Special_Explain'], greet: ['Wave'] },
};

/** Ishlar: har biri qaysi odamlarga mos (vazn bilan), shahar va qishloqda alohida */
const PICK = {
  walk: {
    city: { villageMan: 2, tradWoman: 2, businessman: 2, teacher: 1.4, doctor: 0.7, elderMan: 0.9, elderWoman: 0.9, boy: 0.5, girl: 0.4, yellowGirl: 0.4, police: 0.3 },
    village: { villageMan: 2, tradWoman: 2, elderMan: 1.2, elderWoman: 1.2, boy: 0.8, girl: 0.6, yellowGirl: 0.6, teacher: 0.4 },
  },
  stand: {
    city: { villageMan: 1.4, tradWoman: 1.4, businessman: 1.4, teacher: 1, doctor: 0.6, elderMan: 1, elderWoman: 1, police: 0.7, boy: 0.35, girl: 0.35, yellowGirl: 0.3 },
    village: { villageMan: 2, tradWoman: 1.5, elderMan: 1.6, elderWoman: 1.6, farmer: 1, boy: 0.5, girl: 0.45, yellowGirl: 0.45 },
  },
  sit: {
    city: { elderMan: 6, elderWoman: 1.6, villageMan: 1, businessman: 1, teacher: 0.6, shopkeeper: 0.4 },
    village: { elderMan: 6, elderWoman: 1.8, villageMan: 1, farmer: 1.2, shopkeeper: 0.3 },
  },
};
/** Suhbat guruhlari: kimlar bir joyda turib gaplashadi; qishloqda ba'zan o'rniga bolalar o'ynaydi */
const CHAT = {
  city: [[1.4, 'kampirlar', ['elderWoman', 'elderWoman', 'tradWoman']], [2, 'yoshlar', ['villageMan', 'tradWoman', 'teacher', 'businessman']], [1, 'oqsoqollar', ['elderMan', 'villageMan', 'elderMan']], [0.6, 'bolalar', null]],
  village: [[1.6, 'kampirlar', ['elderWoman', 'tradWoman', 'elderWoman']], [1.2, 'yoshlar', ['villageMan', 'tradWoman', 'villageMan']], [1.2, 'oqsoqollar', ['elderMan', 'farmer', 'elderMan']], [1, 'bolalar', null]],
};
const KIDS = ['boy', 'girl', 'yellowGirl'];
/** Joy har doim ham band emas: skameykaning ikkinchi o'rni kamdan-kam, rastalarning ba'zisida sotuvchi yo'q */
const OCCUPY = { sit: 0.8, spare: 0.35, vend: 0.85 };

/** 0..1 oralig'idagi aniq (har safar bir xil) tasodif — joyning urug'idan */
export const hash = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function weighted(table, u, has) {
  const list = Object.entries(table).filter(([k]) => !has || has(k)); if (!list.length) return null;
  let x = u * list.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of list) { if ((x -= w) < 0) return k; }
  return list[list.length - 1][0];
}

/**
 * Joyga odam va ish tayinlash. p — Builder.npc yozuvi: { x, y, z, ry, mode, walk, greet, act, group, seed },
 * region — viloyat kaliti. has(who) — o'sha odamning modeli tayyormi (yo'q bo'lsa mosi tanlanadi).
 * Natija: { who, act, idx } yoki null (joy bo'sh qoladi). act: walk, stand, chat, sit, vend, farm, carry, build, play, chef.
 */
export function cast(p, region, has = null) {
  const setting = SETTING[region] || 'city', u = p.seed ?? 0.5, ok = (w) => !has || has(w);
  let act = p.act || ({ 1: 'walk', 4: 'sit' }[p.mode] ?? (p.group != null ? 'chat' : 'stand'));
  if (act === 'walk' && !p.walk) act = 'stand';
  const pick = (a) => weighted(PICK[a][setting], hash(u * 9.13 + 1.7), ok);
  // joy uchun aynan kim kerakligi aytilgan bo'lsa (masalan, atlas hovlisida atlas ko'ylakli ayol)
  if (p.who && CHARS[p.who] && ok(p.who) && ['walk', 'stand', 'chat', 'sit'].includes(act) && (act !== 'sit' || CHARS[p.who].sit)) return done(p.who, act, p.idx ?? 0);
  switch (act) {
    case 'sit': return hash(u * 3.7) < (p.spare ? OCCUPY.spare : OCCUPY.sit) ? done(pick('sit'), 'sit') : null;
    case 'vend':
      if (hash(u * 4.3 + 0.2) > OCCUPY.vend) return null;
      return done(p.goods === 'bread' && ok('chef') ? 'chef' : ok('shopkeeper') ? 'shopkeeper' : pick('stand'), 'vend');
    case 'farm': return done(ok('farmer') ? 'farmer' : pick('stand'), ok('farmer') ? 'farm' : 'stand');
    case 'build': return done(ok('worker') ? 'worker' : pick('stand'), ok('worker') ? 'build' : 'stand');
    case 'chef': return done(ok('chef') ? 'chef' : pick('stand'), ok('chef') ? 'chef' : 'stand');
    case 'police': return done(ok('police') ? 'police' : pick('stand'), 'stand');
    case 'carry': {
      const who = setting === 'village' ? 'farmer' : 'worker';
      return ok(who) ? done(who, 'carry') : done(pick('walk'), 'walk');
    }
    case 'play': { const who = weighted({ boy: 1, girl: 1, yellowGirl: 1 }, hash(u * 5.1), ok); return who ? done(who, 'play') : null; }
    case 'chat': {
      // guruh a'zolari bir xil "suhbat turi"ga tegishli bo'ladi (guruh raqamidan), har biri o'z o'rnida
      const g = hash((p.group ?? u * 1000) * 0.731 + 0.3), list = CHAT[setting];
      let x = g * list.reduce((a, [w]) => a + w, 0), kind = list[0];
      for (const c of list) { if ((x -= c[0]) < 0) { kind = c; break; } }
      const i = p.idx ?? Math.floor(hash(u * 7.7) * 4);
      if (!kind[2]) { const who = KIDS[(i + Math.floor(g * 3)) % 3]; return ok(who) ? done(who, 'play', i) : null; }
      const who = kind[2][i % kind[2].length];
      return done(ok(who) ? who : pick('stand'), 'chat', i);
    }
    case 'walk': return done(pick('walk'), 'walk');
    default: return done(pick('stand'), 'stand');
  }
  function done(who, a, idx = 0) { return who ? { who, act: a, idx } : null; }
}

/** Shu odamning shu viloyatdagi ovoz roli (aholi ovozlari uchun) */
export function voiceRole(who, region) {
  const v = CHARS[who]?.voice; if (!v) return null;
  return typeof v === 'string' ? v : v[SETTING[region] || 'city'];
}

/** Ish uchun klip: t — o'yin vaqti (s), near — yuguruvchi yaqinmi (salom beradi), moving — yurib boryaptimi */
export function clipFor(c, who, t, u, { near = false, moving = true, greet = false } = {}) {
  const C = CHARS[who], phase = u * 37;
  const cycle = (list, len) => list[Math.floor((t + phase) / len) % list.length];
  switch (c.act) {
    case 'sit': return 'SitIdle';
    case 'walk': return moving ? 'Walk' : 'Idle';
    case 'carry': return moving ? C.carry[0] : 'Idle';
    case 'farm': case 'build': case 'chef': return C.work;
    case 'play': return cycle(C.play, 6 + u * 4);
    case 'vend': return near && greet ? C.greet[0] : cycle(C.idles, 7 + u * 5);
    case 'chat': {
      // gaplashayotganlar navbat bilan: biri gapiradi, qolganlari tinglaydi
      const slot = Math.floor((t + u * 3) / 4.5), talker = slot % 3 === c.idx % 3;
      return talker ? 'Talk' : (slot + c.idx) % 4 === 0 ? 'LookAround' : 'Idle';
    }
    default: return near && greet ? C.greet[Math.floor(u * 7) % C.greet.length] : cycle(C.idles, 8 + u * 6);
  }
}

/** Yurish tezligi (m/s): yuk ko'targanda klipning o'z tezligi */
export const speedOf = (c, who) => (c.act === 'carry' ? CHARS[who].carry[1] : CHARS[who].walk);

/** Bo'yi H bo'lgan odam o'rindiqqa o'tirganda: o'rindiq ustidan ildiz qancha pastda va o'rindiq markazidan qancha oldinda */
export const seatOffset = (H) => ({ down: 0.2 * H, ahead: 0.18 * H });

/** Viloyatga kerak bo'ladigan odamlar (yuklash tartibi uchun): shahar va qishloqda turlicha */
export function castFor(region) {
  const s = SETTING[region] || 'city', set = new Set();
  for (const a of Object.values(PICK)) for (const k of Object.keys(a[s])) set.add(k);
  for (const [, , list] of CHAT[s]) for (const k of list || KIDS) set.add(k);
  for (const k of ['shopkeeper', 'farmer', 'worker', 'chef']) set.add(k);
  return [...set];
}
