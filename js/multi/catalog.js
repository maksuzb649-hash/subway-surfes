// MULTIDUNYO to'siqlari: har bir dunyoning o'z ko'rinishlari. To'qnashuv o'lchami (kind) asosiy o'yindagidek qoladi —
// o'yinchi har dunyoda bir xil qoidalar bilan sakraydi, sirpanadi va chetlab o'tadi, faqat to'siqning o'zi boshqa.
// Nomlar dunyo harfi bilan boshlanadi: g — Galaktika, o — Osmon shahri, l — Lava, m — Muz, k — Kelajak,
// s — Suv osti, b — Begona sayyora, r — Saturn halqalari, p — Portal, e — Sehrli qirollik.

/** Qo'zg'almas to'siqlar: dunyo → kind → ko'rinishlar */
export const WORLD_SKINS = {
  galaktika: { low: ['gAster', 'gBeacon'], high: ['gBeam'], mid: ['gRing'], block: ['gPod', 'gCrystal'], cart: ['gCart'], pit: ['gVoid'], log: ['gTruss'], wideLow: ['gAsterW'], wideHigh: ['gBeamW'], gantry: ['gGantry'], ramp: ['gRamp'] },
  osmon:     { low: ['oPlanter', 'oBarrier'], high: ['oBanner'], mid: ['oRail'], block: ['oKiosk', 'oTurbine'], cart: ['oLuggage'], pit: ['oGap'], log: ['oBeam'], wideLow: ['oPlanterW'], wideHigh: ['oBannerW'], gantry: ['oGantry'], ramp: ['oRamp'] },
  lava:      { low: ['lRock', 'lVent'], high: ['lArch'], mid: ['lChain'], block: ['lMagma', 'lTotem'], cart: ['lMinecart'], pit: ['lPool'], log: ['lLog'], wideLow: ['lRockW'], wideHigh: ['lArchW'], gantry: ['lGantry'], ramp: ['lRamp'] },
  muz:       { low: ['mSpikes', 'mDrift'], high: ['mIcicle'], mid: ['mBar'], block: ['mCube', 'mIgloo'], cart: ['mSled'], pit: ['mCrack'], log: ['mLog'], wideLow: ['mSpikesW'], wideHigh: ['mIcicleW'], gantry: ['mGantry'], ramp: ['mRamp'] },
  kelajak:   { low: ['kBarrier', 'kBot'], high: ['kHolo'], mid: ['kLaser'], block: ['kServer', 'kCrate'], cart: ['kCart'], pit: ['kGrid'], log: ['kTube'], wideLow: ['kBarrierW'], wideHigh: ['kHoloW'], gantry: ['kGantry'], ramp: ['kRamp'] },
  suvosti:   { low: ['sCoral', 'sChest'], high: ['sJelly'], mid: ['sKelp'], block: ['sRock', 'sAnchor'], cart: ['sMiniSub'], pit: ['sVent'], log: ['sMast'], wideLow: ['sCoralW'], wideHigh: ['sJellyW'], gantry: ['sGantry'], ramp: ['sRamp'] },
  begona:    { low: ['bShroom', 'bEggs'], high: ['bVine'], mid: ['bTendril'], block: ['bPod', 'bSpire'], cart: ['bBeetle'], pit: ['bGoo'], log: ['bRoot'], wideLow: ['bShroomW'], wideHigh: ['bVineW'], gantry: ['bGantry'], ramp: ['bRamp'] },
  saturn:    { low: ['rIce', 'rRock'], high: ['rTruss'], mid: ['rBar'], block: ['rBoulder', 'rModule'], cart: ['rProbe'], pit: ['rGap'], log: ['rStrut'], wideLow: ['rIceW'], wideHigh: ['rTrussW'], gantry: ['rGantry'], ramp: ['rRamp'] },
  portal:    { low: ['pShard', 'pCube'], high: ['pFrame'], mid: ['pHalo'], block: ['pMonolith', 'pGateBox'], cart: ['pCart'], pit: ['pRift'], log: ['pBar'], wideLow: ['pShardW'], wideHigh: ['pFrameW'], gantry: ['pGantry'], ramp: ['pRamp'] },
  sehrli:    { low: ['eHedge', 'eShrooms'], high: ['eArch'], mid: ['eRope'], block: ['eTower', 'eChest'], cart: ['eCart'], pit: ['eWell'], log: ['eLog'], wideLow: ['eHedgeW'], wideHigh: ['eArchW'], gantry: ['eGantry'], ramp: ['eRamp'] },
};

/**
 * Harakatlanadigan va o'yinchi tomon keladigan to'siqlar (asosiy o'yindagi CATALOG bilan bir xil tuzilish).
 * beh — harakat turi (drop, rise, lower, lateral, rotate, swing, hover), k — o'yinchi tomon kelish tezligi.
 */
export const WORLD_CATALOG = {
  // Galaktika: osmondan tushadigan meteor, uchib yuruvchi dron, dumalab keladigan asteroid
  'block:gMeteor':  { kind: 'block', beh: 'drop', stage: 1, w: 1.2, world: 'galaktika' },
  'high:gDrone':    { kind: 'high', beh: 'hover', stage: 1, w: 1, world: 'galaktika' },
  'low:gRoll':      { kind: 'low', k: 0.4, stage: 1, w: 1, world: 'galaktika' },
  // Osmon shahri: dron tushiradigan yuk, yon tomondan uchib keladigan mashina
  'block:oDropCargo': { kind: 'block', beh: 'drop', stage: 1, w: 1.1, world: 'osmon' },
  'block:oFlyCar':    { kind: 'block', beh: 'lateral', stage: 1, w: 1.2, world: 'osmon' },
  'low:oRoll':        { kind: 'low', k: 0.35, stage: 1, w: 1, world: 'osmon' },
  // Lava: yerdan otilib chiqadigan lava ustuni, osmondan tushadigan vulqon toshi
  'block:lGeyser':  { kind: 'block', beh: 'rise', stage: 1, w: 1.2, world: 'lava' },
  'block:lBomb':    { kind: 'block', beh: 'drop', stage: 1, w: 1.1, world: 'lava' },
  'low:lRoll':      { kind: 'low', k: 0.45, stage: 1, w: 1, world: 'lava' },
  // Muz: tepadan uziladigan muz bo'lagi, yerdan o'sib chiqadigan muz tikani
  'block:mFall':    { kind: 'block', beh: 'drop', stage: 1, w: 1.1, world: 'muz' },
  'low:mGrow':      { kind: 'low', beh: 'rise', stage: 1, w: 1.2, world: 'muz' },
  'low:mRoll':      { kind: 'low', k: 0.4, stage: 1, w: 1, world: 'muz' },
  // Kelajak shahri: yondan kirib keladigan uchar mashina, tushadigan lazer to'sig'i
  'block:kFlyCar':  { kind: 'block', beh: 'lateral', stage: 1, w: 1.2, world: 'kelajak' },
  'high:kLaserArm': { kind: 'high', beh: 'lower', stage: 1, w: 1.1, world: 'kelajak' },
  'low:kRoll':      { kind: 'low', k: 0.4, stage: 1, w: 1, world: 'kelajak' },
  // Suv osti: suzib yuruvchi meduza, yondan suzib keladigan suv osti kemasi
  'high:sJellyFloat': { kind: 'high', beh: 'hover', stage: 1, w: 1.2, world: 'suvosti' },
  'block:sSub':       { kind: 'block', beh: 'lateral', stage: 1, w: 1.1, world: 'suvosti' },
  'low:sRoll':        { kind: 'low', k: 0.35, stage: 1, w: 1, world: 'suvosti' },
  // Begona sayyora: yerdan chiqib qoladigan yirtqich o'simlik, tebranib turadigan po'choq
  'low:bSnap':      { kind: 'low', beh: 'rise', stage: 1, w: 1.2, world: 'begona' },
  'mid:bSwing':     { kind: 'mid', beh: 'swing', stage: 1, w: 1.1, world: 'begona' },
  'low:bRoll':      { kind: 'low', k: 0.4, stage: 1, w: 1, world: 'begona' },
  // Saturn halqalari: aylanib turadigan halqa bo'lagi, tushadigan muz tog'i
  'high:rSpin':     { kind: 'high', beh: 'rotate', stage: 1, w: 1.1, world: 'saturn' },
  'block:rFall':    { kind: 'block', beh: 'drop', stage: 1, w: 1.1, world: 'saturn' },
  'low:rRoll':      { kind: 'low', k: 0.45, stage: 1, w: 1, world: 'saturn' },
  // Portal: yerdan ko'tariladigan monolit, tebranadigan kristall
  'block:pRise':    { kind: 'block', beh: 'rise', stage: 1, w: 1.2, world: 'portal' },
  'block:pSwing':   { kind: 'block', beh: 'swing', stage: 2, w: 1, world: 'portal' },
  'low:pRoll':      { kind: 'low', k: 0.4, stage: 1, w: 1, world: 'portal' },
  // Sehrli qirollik: tebranuvchi sehrli fonar, yerdan ko'tariladigan runa tosh
  'mid:eLantern':   { kind: 'mid', beh: 'swing', stage: 1, w: 1.1, world: 'sehrli' },
  'low:eRune':      { kind: 'low', beh: 'rise', stage: 1, w: 1.2, world: 'sehrli' },
  'low:eRoll':      { kind: 'low', k: 0.35, stage: 1, w: 1, world: 'sehrli' },
};

/** Poyezdlar: turgan (metro, yuk) va tez keladigan (ekspress) — har dunyoda o'z transporti */
export const WORLD_TRAINS = {
  galaktika: { still: 'gCargo', fast: 'gShuttle' },
  osmon:     { still: 'oTram', fast: 'oHover' },
  lava:      { still: 'lOre', fast: 'lBlaze' },
  muz:       { still: 'mIceTrain', fast: 'mPlow' },
  kelajak:   { still: 'kMaglev', fast: 'kBullet' },
  suvosti:   { still: 'sCapsule', fast: 'sTorpedo' },
  begona:    { still: 'bWorm', fast: 'bCrawler' },
  saturn:    { still: 'rBarge', fast: 'rComet' },
  portal:    { still: 'pPrism', fast: 'pWarp' },
  sehrli:    { still: 'eCoach', fast: 'eDragon' },
};

/** Dunyodagi o'yinchi tomon keladigan (dumalovchi) va harakatlanuvchi yuk to'siqlari */
export const rollerOf = (world) => Object.keys(WORLD_CATALOG).find((id) => WORLD_CATALOG[id].world === world && WORLD_CATALOG[id].k)?.split(':')[1];

/** Dumalab keladigan to'siqlar radiusi (grafikada aylanish tezligi shundan) */
export const WORLD_ROLL = { gRoll: 0.55, oRoll: 0.5, lRoll: 0.55, mRoll: 0.6, kRoll: 0.5, sRoll: 0.48, bRoll: 0.55, rRoll: 0.55, pRoll: 0.5, eRoll: 0.5 };

const TRAIN_SKINS = new Set(Object.values(WORLD_TRAINS).flatMap((t) => [t.still, t.fast]));
/** Dunyo poyezdi (o'z ranglari bilan chiziladi, asosiy o'yindagi bo'yoq palitrasi ishlatilmaydi) */
export const isWorldTrain = (skin) => TRAIN_SKINS.has(skin);

/**
 * Harakatlanadigan to'siqlarning ko'rinish tafsilotlari (grafika uchun):
 * spin — tushayotganda aylanadi, key2 — yonidagi qo'shimcha qism (dron, asos, ustun), lift — qo'shimcha qism balandligi,
 * far/flip — yondan kirib keladiganlar qancha uzoqdan chiqadi va yo'nalishiga buriladimi, y — shlagbaum balandligi.
 */
export const WORLD_FX = {
  gMeteor: { spin: 1 }, lBomb: { spin: 1 }, mFall: { spin: 1 }, rFall: { spin: 1 },
  oDropCargo: { key2: 'deco:oDrone', lift: 2.75 },
  lGeyser: { key2: 'deco:lVentBase' },
  kLaserArm: { key2: 'deco:kLaserPost', y: 1.5 },
  oFlyCar: { far: 10, flip: 1 }, kFlyCar: { far: 10, flip: 1 }, sSub: { far: 10, flip: 1 },
};
