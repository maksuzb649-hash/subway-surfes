/**
 * Aholi ovozlari: 100 ta gap, 12 viloyat salomi va kim qachon gapirishini tanlash (DOM'siz, Node'da testlanadi).
 * Ovoz fayllari ElevenLabs bilan yaratiladi va assets/NPC_VOICES/ ichida turadi; qaysilari bor ekanini
 * assets/NPC_VOICES/manifest.json aytadi — fayli yo'q gap hech qachon tanlanmaydi.
 */

export const VOICE_DIR = 'assets/NPC_VOICES';

/** Rollar: kim, qaysi muhitda ko'proq uchraydi (city — shahar, village — qishloq), ko'rinadigan odamga bog'lanadimi */
export const ROLES = {
  bobo: { name: 'Bobo', gender: 'm', city: 1, village: 2, greet: true },
  buvi: { name: 'Buvi', gender: 'f', city: 1, village: 2, greet: true },
  yigit: { name: 'Yigit', gender: 'm', city: 2, village: 1, greet: true },
  qiz: { name: 'Qiz', gender: 'f', city: 2, village: 1, greet: true },
  bola: { name: 'Bola', gender: 'x', city: 1, village: 2 },
  dehqon: { name: 'Dehqon', gender: 'm', city: 0, village: 3 },
  dokon: { name: "Do'kondor", gender: 'm', city: 2, village: 0.5 },
  sotuvchi: { name: 'Sotuvchi', gender: 'm', city: 2, village: 1 },
  quruvchi: { name: 'Quruvchi', gender: 'm', city: 1, village: 0.3 },
  qishloq: { name: 'Qishloqdosh', gender: 'm', city: 0, village: 3, greet: true },
  shahar: { name: 'Shaharlik', gender: 'm', city: 3, village: 0, greet: true },
};

const L = (role, texts) => texts.map((text, i) => ({ id: `${role}-${String(i + 1).padStart(2, '0')}`, role, text }));

/** 100 ta gap: har rolga yoshi, xarakteri va kasbiga mos */
export const LINES = [
  ...L('bobo', [
    'Assalomu alaykum, bolam!', 'Barakalla, bolam, yuguraver!', 'Yo‘ling ochiq bo‘lsin!', 'Omad tilayman, bolam!', 'Ha, barakalla, chaqqon ekansan!',
    'Shoshma, bolam, nafasingni rostla!', 'Yoshligimizda biz ham shunday yugurardik.', 'Xudo yor bo‘lsin, o‘g‘lim!', 'Ota-onangga rahmat, bolam!', 'Sekinroq, bolam, yo‘l hali uzoq!',
  ]),
  ...L('buvi', [
    'Voy, bolam, qayerga shoshilyapsan?', 'Ehtiyot bo‘l, bolajon!', 'Omadingni bersin!', 'Yaxshi yetib ol, bolam!', 'Voy, aylanay, charchab qolma!',
    'Kel, bolam, bir piyola choy ichib ket!', 'Iloyim ko‘z tegmasin!', 'Qoqilib ketma, jonim!', 'Ovqat yedingmi, bolam?', 'Voy, shunchalik tez-a?',
  ]),
  ...L('yigit', [
    'Salom! Qalaysan?', 'Voy, juda tez yuguryapsan-ku!', 'Qani, olg‘a!', 'Barakalla!', 'Zo‘r-ku, oshna!',
    'Mana bu boshqa gap!', 'Qoyil qoldim, uka!', 'To‘xtama, davom et!', 'Rekord seniki bo‘ladi!', 'Ketdik, ketdik!',
  ]),
  ...L('qiz', [
    'Salom! Ishlar qalay?', 'Voy, qanday chaqqon!', 'Omad senga!', 'Ehtiyot bo‘ling!', 'Zo‘r yuguryapsiz!',
    'Voy, qoyil-e!', 'Charchamang!', 'Yana ozgina qoldi!', 'Yaxshi boring!', 'Ajoyib-ku!',
  ]),
  ...L('bola', [
    'Voy, qaranglar!', 'Men ham yuguraman!', 'Qoyil!', 'Salom!', 'Kim tezroq? Kim tezroq?',
    'Meni ham olib ket!', 'Oyi, qarang, yuguryapti!', 'Ura! Tezroq!', 'Men seni quvib yetaman!', 'Voy, uchib ketdi!',
  ]),
  ...L('dehqon', [
    'Assalomu alaykum, yo‘lovchi!', 'Bu yil hosil mo‘l bo‘ldi!', 'Paxtazorni oralab yugurma, ukam!', 'Ariqqa tushib ketma!',
    'Ertalabdan beri daladaman.', 'Qovunlar pishdi, kelib ol!', 'Mehnatning tagi rohat, bolam!', 'Yerni asrasang, yer seni boqadi!',
  ]),
  ...L('dokon', [
    'Keling, xaridor!', 'Marhamat, yangi mahsulotlar!', 'Assalomu alaykum!', 'Narxlarimiz arzon, kiring!',
    'Non yangi, hali issiq!', 'Kelib turing, kutamiz!', 'Sizga nima kerak, aka?', 'Chegirma bor, shoshiling!',
  ]),
  ...L('sotuvchi', [
    'Somsa! Issiq somsa!', 'Muzqaymoq, sovuq muzqaymoq!', 'Qovun, tarvuz, shirin qovun!', 'Olma oling, olma!',
    'Choy, issiq choy!', 'Yangi uzilgan uzum!', 'Arzon beraman, oling!', 'Tandir non, yumshoq non!',
  ]),
  ...L('quruvchi', [
    'Ehtiyot bo‘l, bu yerda qurilish!', 'Kaskangni kiy, uka!', 'G‘ishtni ehtiyot qil!', 'Chap tomondan o‘t!',
    'Kran ishlayapti, ehtiyot bo‘l!', 'Yo‘ldan chetlan, ish qizg‘in!', 'Yana bir qavat qoldi!', 'Barakalla, sportchi!',
  ]),
  ...L('qishloq', [
    'Qishlog‘imizga xush kelibsiz!', 'Qayerdan kelyapsan, bolam?', 'To‘yga kelasanmi?', 'Mahallamiz tinch, omon bo‘l!', 'Yo‘l bo‘lsin, ukam?',
    'Bugun havo zo‘r-a!', 'Echkilarni hurkitma!', 'Ariq bo‘yida dam olib ket!', 'Hormang, bolam!',
  ]),
  ...L('shahar', [
    'Metroga ulgursang bo‘ldi!', 'Avtobus qachon keladi?', 'Shahar katta, adashib qolma!', 'Ishga kechikyapman!', 'Svetoforga qara, ukam!',
    'Kechirasiz, bekat qayerda?', 'Bugun tirbandlik kuchli!', 'Telefoningni ehtiyot qil!', 'Zo‘r yugurasan, sportchimisan?',
  ]),
];

/** Viloyat salomlari: har viloyat o'z so'zi va o'z ovozi bilan (qisqa) */
export const WELCOME = {
  samarqand: 'Assalomu alaykum! Ko‘hna Samarqandga xush kelibsiz!',
  buxoro: 'Buxoroi sharifga xush kelibsiz, aziz mehmon!',
  xorazm: 'Xorazm vohasiga xush kelibsiz!',
  fargona: 'Assalomu alaykum! Farg‘ona vodiysiga xush kelibsiz!',
  andijon: 'Andijonga xush kelibsiz, marhamat!',
  namangan: 'Gullar shahri Namanganga xush kelibsiz!',
  toshkent: 'Assalomu alaykum! Poytaxtimiz Toshkentga xush kelibsiz!',
  jizzax: 'Jizzaxga xush kelibsiz, yo‘lingiz bexatar bo‘lsin!',
  navoiy: 'Marhamat, Navoiyga xush kelibsiz!',
  qashqadaryo: 'Qashqadaryo diyoriga xush kelibsiz!',
  surxondaryo: 'Quyoshli Surxondaryoga xush kelibsiz!',
  sirdaryo: 'Assalomu alaykum! Sirdaryoga xush kelibsiz!',
};

/** Viloyatlar muhiti: qishloq yoki shahar (qaysi rollar ko'proq gapirishi shunga bog'liq) */
export const SETTING = {
  samarqand: 'city', buxoro: 'city', xorazm: 'city', fargona: 'village', andijon: 'city', namangan: 'city',
  toshkent: 'city', jizzax: 'village', navoiy: 'village', qashqadaryo: 'village', surxondaryo: 'village', sirdaryo: 'village',
};

export const lineFile = (id) => `${VOICE_DIR}/aholi/${id}.mp3`;
export const welcomeFile = (key) => `${VOICE_DIR}/viloyat/${key}.mp3`;

/** Gaplar orasidagi vaqt (s): odamlar ba'zida gapiradi, doim emas */
export const GAP = { greet: [7, 15], ambient: [16, 30], afterWelcome: 4 };
const RECENT = 24;   // shuncha oxirgi gap qaytarilmaydi

/**
 * Kim gapirishini tanlaydi: rol muhitga va yaqindagi odamga mos, gap yaqinda aytilmagan, fayli bor.
 * rnd — [0, 1) tasodif manbai (testda aniq qiymatlar beriladi).
 */
export class VoicePicker {
  constructor(have, rnd = Math.random) { this.have = have; this.rnd = rnd; this.recent = []; }

  /** Shu rolning fayli bor gaplari */
  avail(role) { return LINES.filter((l) => l.role === role && this.have(lineFile(l.id))); }

  /**
   * Rol tanlash. kind: 'greet' (yaqinidan o'tilayotgan odam: gender 'm' yoki 'f') yoki 'ambient' (uzoqdan eshitiladi).
   * Muhitga (shahar/qishloq) qarab vazn beriladi; gapi qolmagan rol tanlanmaydi.
   */
  role(setting, kind, gender) {
    const list = [];
    for (const [r, d] of Object.entries(ROLES)) {
      if (kind === 'greet' && (!d.greet || (gender && d.gender !== gender))) continue;
      if (kind === 'ambient' && d.greet && r !== 'bola') continue;
      const w = d[setting] ?? 1; if (w <= 0 || !this.avail(r).length) continue;
      list.push([r, w]);
    }
    if (!list.length) return null;
    let x = this.rnd() * list.reduce((a, [, w]) => a + w, 0);
    for (const [r, w] of list) { if ((x -= w) < 0) return r; }
    return list[list.length - 1][0];
  }

  /** Rol ichidan gap: yaqinda aytilganlar chetlab o'tiladi; rolning hamma gapi yaqinda aytilgan bo'lsa — eng uzoq oldin aytilgani */
  line(role) {
    const a = this.avail(role); if (!a.length) return null;
    const fresh = a.filter((l) => !this.recent.includes(l.id));
    const l = fresh.length ? fresh[Math.floor(this.rnd() * fresh.length) % fresh.length]
      : a.reduce((best, x) => (this.recent.indexOf(x.id) < this.recent.indexOf(best.id) ? x : best));
    this.recent = this.recent.filter((id) => id !== l.id); this.recent.push(l.id); if (this.recent.length > RECENT) this.recent.shift();
    return l;
  }

  pick(setting, kind, gender) { const r = this.role(setting, kind, gender); return r ? this.line(r) : null; }
}

/** Keyingi gapgacha kutish (s) */
export const wait = (range, rnd = Math.random) => range[0] + (range[1] - range[0]) * rnd();
