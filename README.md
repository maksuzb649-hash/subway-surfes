# TOSHKENT RUNNER 🇺🇿

Toshkent ko'chalari, metrosi va ko'priklari bo'ylab yuguriladigan 3D cheksiz yugurish o'yini. Brauzerda ishlaydi, Android telefonlar uchun moslangan.

O'yinni GitHub Pages yoqilgandan keyin shu manzilda ochish mumkin: **https://maksuzb649-hash.github.io/subway-surfes/**

## Boshqaruv

| Harakat | Telefon | Kompyuter |
|---|---|---|
| Yo'lak almashtirish | Chapga / o'ngga surish | ← → yoki A / D |
| Sakrash | Tepaga surish | ↑, W yoki Probel |
| Sirpanish (havoda — tez tushish) | Pastga surish | ↓ yoki S |
| Pauza | PAUZA tugmasi yoki telefonning "orqaga" tugmasi | Esc yoki P |

## O'yinda nimalar bor

- **3 yo'lak, cheksiz yo'l.** Yo'l har safar yangidan yasaladi, lekin doim o'tib bo'ladigan yo'l qoladi. Tezlik asta-sekin oshib boradi.
- **5 xil muhit:** Eski shahar (peshtoqlar, gumbazlar, bozor), metro (koshinli bekatlar va tunnellar), yangi shahar, Anhor ko'prigi va bog'. Kun vaqti ham almashadi: tong, kunduz, shom, tun.
- **To'siqlar:** kelayotgan va turgan poyezdlar, tomga chiqadigan rampalar, to'siqlar, tandir va yashiklar, osma lavhalar, uch yo'lakli darvoza.
- **Kuchaytirgichlar:** magnit, jetpak, qalqon, 2X tanga. Do'konda ularning davomiyligini oshirish mumkin.
- **7 ta qahramon:** asosiy qahramon **Bola** (asl 3D model, `assets/models/bola.glb`), shuningdek Jasur, Nilufar, Sardor, Polvon, Zuhra va Temirjon.
- **Do'kon, rekordlar, sozlamalar:** ovoz, musiqa, tebranish, tasvir sifati, surish sezgirligi. Yutuqlar telefon xotirasida saqlanadi.
- Birinchi o'yinda qisqa mashq bor.
- Muhit, to'siqlar, musiqa va ovozlar kodning o'zida yasaladi. Tashqi fayldan faqat Bola modeli yuklanadi.

## Bola — asosiy qahramon

`assets/models/bola.glb` — Bola.glb ning telefon uchun yengillashtirilgan nusxasi. Geometriya (44 727 uchburchak), 52 suyakli skelet, materiallar va 4 animatsiya asl fayl bilan bayt-bayt bir xil. Faqat tananing teksturalari 2048 dan 1024 pikselga kichraytirilgan: fayl 7,5 MB dan 3,4 MB ga tushdi, videokarta xotirasi ~4 baravar kamaydi.

| Animatsiya | Qachon | Qanday ulangan |
|---|---|---|
| Turish | Menyu, qahramon tanlash | Takrorlanadi |
| Yugurish | Yugurish | Takrorlanadi; tezligi o'yin tezligiga bog'liq (2,9 m/s da 1x) |
| Sakrash | Sakrash, tomdan tushib ketish, jetpakdan keyin tushish | Kadri fizikadagi balandlikdan olinadi: yerga tegish kadri (21) aynan qo'nish paytiga to'g'ri keladi |
| Sirgalish | Sirg'alish | Kadri va to'qnashuv qutisining balandligi bitta jadvaldan (`js/config.js` → `SLIDE`) |

- Bir vaqtda ko'pi bilan ikkita animatsiya qisqa o'tish uchun aralashadi, keyin bittasi qoladi.
- Sakrab turganda sirg'alish boshlanmaydi: havoda pastga sursangiz, Bola tezroq yerga tushadi va faqat yerda sirg'aladi.
- Sakrash va Sirgalish Yugurishning 8-kadri holatida tugaydi, shuning uchun yugurishga choksiz qaytiladi.
- Modelda o'zgarmaydigan 103 ta trek (scale va position) yuklanganda olib tashlanadi: ko'rinish o'zgarmaydi, telefon har kadrda ~3 baravar kam hisoblaydi.
- O'yinda bo'yi 1,70 m (asli 1,56 m × 1,09): to'qnashuv qutisi bilan bir xil.

**Modelni almashtirish:**

```bash
python3 tools/optimize_glb.py YangiModel.glb assets/models/bola.glb --max 1024
```

Keyin `npm start` bilan `http://localhost:8080/tools/measure_bola.html` ni oching va chiqqan `Sirgalish` balandliklarini `js/config.js` → `SLIDE.height` ga ko'chiring. Animatsiya nomlarida *Turish*, *Yugurish*, *Sakrash*, *Sirgalish* so'zlari bo'lishi kerak (yoki inglizcha *idle*, *run*, *jump*, *slide*).

## GitHub Pages'da ochish (telefonda o'ynash uchun)

1. Repozitoriyada **Settings → Pages** bo'limini oching.
2. **Source** — *Deploy from a branch*, **Branch** — `main`, papka — `/ (root)` ni tanlab, **Save** ni bosing.
3. 1–2 daqiqadan keyin o'yin yuqoridagi manzilda ochiladi. Telefonda Chrome menyusidan **"Bosh ekranga qo'shish"** ni tanlasangiz, o'yin ilova kabi to'liq ekranda ochiladi.

## Kompyuterda ishga tushirish

[Node.js](https://nodejs.org) 18 yoki yangisi kerak.

```bash
npm start
```

Keyin brauzerda `http://localhost:8080` ni oching. Telefon bilan kompyuter bitta Wi-Fi tarmog'ida bo'lsa, terminalda ko'rsatilgan manzil orqali telefonda ham sinab ko'rsa bo'ladi.

`index.html` faylini to'g'ridan-to'g'ri ikki marta bosib ochib bo'lmaydi: brauzer modullarni faqat server orqali yuklaydi.

## Testlar

```bash
npm test
```

Testlar fizika va to'qnashuvlarni (sakrash, sirpanish, poyezd tomi, yon tomondan urilish, kuchaytirgichlar) va Bola animatsiyasi bilan to'qnashuv qutisining mosligini tekshiradi. Bundan tashqari, sinov boti yo'l generatori yasagan bir necha ming metr yo'lni o'tadi: shu bilan yo'lda har doim chiqish borligi tekshiriladi.

## Tuzilma

```
index.html            barcha ekranlar (o'zbek tilida)
css/style.css         interfeys ko'rinishi
js/config.js          o'lchamlar, tezlik, narxlar, qahramonlar ro'yxati
js/logic/             o'yin mantig'i: yugurish, fizika, to'qnashuv, yo'l generatori
js/render/            3D: muhitlar, poyezdlar, qahramonlar, effektlar, kamera, osmon
js/render/bola.js     Bola modelini yuklash va animatsiyalari (AnimationMixer)
js/core/              o'yin holatlari, boshqaruv, ovoz va musiqa, saqlash
js/ui/                menyular, do'kon, sozlamalar, rekordlar
tests/                avtomatik testlar va sinov boti
vendor/three/         Three.js kutubxonasi va GLTFLoader
assets/models/        Bola 3D modeli (bola.glb)
assets/               shrift va ilova belgilari
tools/                server, GLB ni yengillashtirish, o'lchov sahifasi
```

O'yin mantig'i (`js/logic/`) grafikadan alohida yozilgan, shuning uchun uni Node.js'da sinab ko'rish mumkin.

## Mualliflik

- Grafika: [Three.js](https://threejs.org) r187 va uning GLTFLoader'i, MIT litsenziyasi (`vendor/three/LICENSE`).
- Bola 3D modeli va animatsiyalari: loyiha egasi tomonidan berilgan.
- Shrift: [Kufam](https://github.com/originaltype/kufam), SIL Open Font License (`assets/fonts/OFL.txt`).
- Boshqa qahramonlar, muhitlar, musiqa va ovozlar shu loyiha uchun yangidan yaratilgan.
