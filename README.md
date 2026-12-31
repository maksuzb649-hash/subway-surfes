# TOSHKENT RUNNER 🇺🇿

O'zbekistonning 12 viloyati bo'ylab yuguriladigan 3D cheksiz yugurish o'yini: Samarqanddan boshlab har daqiqada keyingi viloyatga o'tiladi. Brauzerda ishlaydi, Android telefonlar uchun moslangan.

O'yinni GitHub Pages yoqilgandan keyin shu manzilda ochish mumkin: **https://maksuzb649-hash.github.io/subway-surfes/**

## Boshqaruv

| Harakat | Telefon | Kompyuter |
|---|---|---|
| Yo'lak almashtirish | Chapga / o'ngga surish | ← → yoki A / D |
| Sakrash | Tepaga surish | ↑, W yoki Probel |
| Sirpanish (havoda — tez tushish) | Pastga surish | ↓ yoki S |
| Pauza | PAUZA tugmasi yoki telefonning "orqaga" tugmasi | Esc yoki P |

## O'yinda nimalar bor

- **3 yo'lak, cheksiz yo'l.** Yo'l har safar yangidan yasaladi, lekin doim o'tib bo'ladigan yo'l qoladi.
- **Tezlik oshib boradi.** Qulay tezlikda (47 km/soat) boshlanadi va masofa oshgan sari silliq tezlashadi. Eng ko'pi 104 km/soat: undan oshmaydi. Tezlik oshgan sari to'siqlar zichlashadi. Panelda tezlik darajasi (1–10) va km/soat ko'rinib turadi, daraja ko'tarilganda xabar chiqadi.
- **Ochko:** har metr uchun 1, har tanga uchun 10, sindirilgan to'siq uchun 25, har 500/1000 metr uchun 100 ochko. Eng yaxshi masofa ham, eng ko'p ochko ham saqlanadi.
- **12 viloyat**, har biri o'z me'morchiligi, daraxtlari, ranglari, osmoni, odamlari va qushlari bilan (pastda batafsil). Viloyat har 60 soniyada almashadi.
- **Yo'l qismlari:** eski shahar, tunnel, yangi shahar, ko'prik va bog'. Ular har bir viloyatda o'sha viloyat uslubida ko'rinadi (masalan, Farg'onada tunnel o'rniga tokzor ayvon, Sirdaryoda temir ko'prik).
- **To'siqlar:** kelayotgan va turgan poyezdlar, tomga chiqadigan rampalar, to'siqlar, tandir va yashiklar, osma lavhalar, uch yo'lakli darvoza.
- **Kuchaytirgichlar** (har birining o'z ko'rinishi, rangi, nuri va ovozi bor):
  - **2X** — 20 soniya davomida hamma ochko va tangalar ikki barobar. Ochko yonida ×2 belgisi va soniya hisoblagichi chiqadi. Yana olinsa, vaqt qaytadan to'ladi.
  - **Qobiq** — atrofingizda yorug' himoya pufagi. Bitta to'qnashuvni yutadi va sinadi.
  - **Chaqmoq** — 100 yoki 1000 metr chaqmoqdek tez yugurasiz. Masofa yo'ldagi chaqmoqning o'zida belgilangan: oltin rangli katta chaqmoq 1000 metrlik. Bu paytda hech bir to'siq o'yinni tugatmaydi, yo'ldagi narsalar uchib ketadi. Qolgan masofa pastda ko'rinadi, tugagach tezlik silliq odatiy holiga qaytadi.
  - **Magnit** va **jetpak** — avvalgidek.
  - Do'konda 2X, Qobiq, magnit va jetpak davomiyligini oshirish mumkin.
- **7 ta qahramon:** asosiy qahramon **Bola** (asl 3D model, `assets/models/bola.glb`), shuningdek Jasur, Nilufar, Sardor, Polvon, Zuhra va Temirjon.
- **Uch til:** o'zbekcha, inglizcha, ruscha. Til sozlamalarda tanlanadi: menyu, do'kon, qahramonlar, panel, pauza, o'yin tugashi, kuchaytirgichlar va ko'rsatmalar o'sha tilga o'tadi. O'yin dunyosidagi yozuvlar (darvozalar, peshlavhalar) Toshkentdagidek o'zbekcha qoladi.
- **Sozlamalar:** ovoz effektlari va musiqani alohida yoqish/o'chirish va balandligi, til, tebranish, tasvir sifati, surish sezgirligi.
- **Saqlanadi:** eng yaxshi masofa, eng ko'p ochko, tangalar, qahramonlar, darajalar, buyumlar, til va ovoz sozlamalari.
- Birinchi o'yinda qisqa mashq bor.
- Muhit, to'siqlar, musiqa va ovozlar kodning o'zida yasaladi. Tashqi fayldan faqat Bola modeli yuklanadi.

## 12 viloyat

| Viloyat | Nimalar bor |
|---|---|
| Samarqand | Registon, Shohi Zinda maqbaralari, Siyob bozori va Bibixonim, Go'ri Amir, mahalla, hunarmandlar ko'chasi, atirgul bog'i |
| Buxoro | Poi Kalon, savdo toqlari, Chor Minor, Labi Hovuz, Ark, Somoniylar bog'i, laylaklar |
| Xorazm | Ichan qal'a devori va Kalta Minor, Islom Xo'ja, Tosh Hovli, Ota Darvoza, Dishan qal'a, qovun polizi |
| Farg'ona | Atlas ustaxonalari, Rishton kulolchiligi, tokzor ayvonli mahalla, qorli tog'lar |
| Andijon | Jahon bozori, darvozalar, Jome madrasasi, Asaka ko'chasi, Bobur bog'i |
| Namangan | Gulli ko'chalar, Mulla Qirg'iz madrasasi, Chust do'ppilari va pichoqlari |
| Toshkent | Asl o'yin muhitlari: eski shahar, metro, yangi shahar, Anhor, bog'; shom osmoni va chiroqlar |
| Jizzax | Adirlar, tosh qishloq, archazor, o'tovlar va otlar |
| Navoiy | Qumtepalar, Raboti Malik va Sardoba, tuyalar, karvon shaharcha |
| Qashqadaryo | Oqsaroy peshtoqlari, Ko'k gumbaz, so'zana bozori, bog'lar |
| Surxondaryo | Qizil tog'lar, zinapoya qishloq, bayram bezaklari, Termiz stupasi, Darband darasi |
| Sirdaryo | Paxta va bug'doy dalalari, kanal, teraklar, tutzor, qishloq |

**Viloyat qanday almashadi:**

- O'yin vaqti har 60 soniyaga yetganda keyingi viloyat boshlanadi: Samarqand → Buxoro → … → Sirdaryo → yana Samarqand. Pauza vaqti hisoblanmaydi.
- Chegara hech qachon tunnel ichiga tushmaydi: bunday paytda almashinuv tunneldan chiqqandan keyin bo'ladi.
- Taxminan 5 soniya oldin ekranda "KEYINGI MANZIL" yozuvi chiqadi. Chegarada yo'l ustida "XUSH KELIBSIZ!" darvozasi turadi, viloyat gerbi va nomi ko'rsatiladi. Osmon, yorug'lik, tuman va uzoqdagi tog'lar ~80 metr davomida asta o'zgaradi. O'yin bu paytda to'xtamaydi.
- Keyingi viloyat oldindan, har kadrda bir necha millisekunddan tayyorlanadi. Xotirada bir vaqtda ko'pi bilan 4 viloyat turadi, qolganlari o'chiriladi.
- O'yin qoidalari o'zgarmagan: to'siqlar, tangalar va kuchaytirgichlar avvalgidek joylashadi, faqat to'siqlarning tashqi ko'rinishi viloyatga mos tanlanadi.

**Odamlar va jonli muhit:** yo'lkalarda va bozorlarda milliy kiyimdagi erkak va ayollar yuradi, turib suhbatlashadi, ba'zilari Bolaga qo'l silkitadi yoki olqishlaydi. Ular hech qachon yo'laklarga chiqmaydi. Daraxt barglari, bayroqlar, atlas va gilamlar shamolda tebranadi; osmonda qushlar uchadi (Buxoroda laylaklar, Jizzaxda burgutlar); havoda viloyatga qarab gulbarglar, chang yoki paxta tolalari uchadi.

**Tasvir sifati** (sozlamalarda): *past* sifatda materiallar soddaroq, soya yo'q, odamlar kamroq. *O'rta* va *yuqori* sifatda yorug'lik va aks ettirish haqiqiyroq (PBR), soyalar aniqroq. Har qanday darajada tasvir tiniq chiziladi:

| Daraja | Kanvas aniqligi (telefon ekrani zichligiga nisbatan) | Teksturalar |
|---|---|---|
| Past | 1,75 gacha | 384 px, anizotrop filtr ×4 |
| O'rta | 2,25 gacha | 512 px, ×8 |
| Yuqori | ekranning to'liq aniqligi (3 gacha) | 512 px, ×16 |

*Avtomatik* rejimda o'yin kadr tezligini kuzatadi. Sekinlashsa, aniqlik ko'pi bilan 15 % ga (lekin hech qachon 1,5 dan pastga emas) tushiriladi. Bu yordam bermasa (masalan, ekran 30 Gs bilan cheklangan bo'lsa), aniqlik darhol to'liq tiklanadi. Telefon juda sekin bo'lsa, keyingi o'yindan yengilroq daraja olinadi: soya va PBR o'chadi, aniqlik esa saqlanadi. Xiralashtiruvchi effektlar (blur, chuqurlik effekti, bloom, harakat xiraligi) o'yinda yo'q.

Ishlab chiquvchi uchun: `http://localhost:8080/?debug&region=3` o'yinni to'g'ridan-to'g'ri 3-viloyatdan (Farg'ona) boshlaydi. Raqamlar 0 (Samarqand) dan 11 (Sirdaryo) gacha.

## Bola — asosiy qahramon

`assets/models/bola.glb` — Bola.glb ning telefon uchun yengillashtirilgan nusxasi. Geometriya (44 727 uchburchak), 52 suyakli skelet, materiallar va 4 animatsiya asl fayl bilan bayt-bayt bir xil. Faqat tananing teksturalari 2048 dan 1024 pikselga kichraytirilgan: fayl 7,5 MB dan 3,4 MB ga tushdi, videokarta xotirasi ~4 baravar kamaydi.

| Animatsiya | Qachon | Qanday ulangan |
|---|---|---|
| Turish | Menyu, qahramon tanlash | Takrorlanadi |
| Yugurish | Yugurish | Takrorlanadi. Qadam chastotasi haqiqiy siljishdan olinadi: mashqdagi sekinlashuvda sekinlashadi, chaqmoqda tezlashadi. Ustidan qadamga mos yengil sakrash, tezlikka qarab oldinga engashish, gavdaning yengil burilishi va qo'nishda cho'kish qo'shiladi |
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

Testlar fizika va to'qnashuvlarni (sakrash, sirpanish, poyezd tomi, yon tomondan urilish, kuchaytirgichlar), ochko va 2X hisobini, Qobiq bitta zarbani yutishini, Chaqmoq paytida o'yin tugamasligini va masofa aniq hisoblanishini va Bola animatsiyasi bilan to'qnashuv qutisining mosligini tekshiradi. Bundan tashqari, sinov boti yo'l generatori yasagan bir necha ming metr yo'lni o'tadi: shu bilan yo'lda har doim chiqish borligi tekshiriladi.

Viloyatlar uchun alohida testlar bor. Ular almashinuv har ~60 soniyada bo'lishini va tunnel ichiga tushmasligini, viloyatlar qo'shilgani bilan yo'l bir xil qolishini tekshiradi. Bundan tashqari, 12 viloyatning har bir bo'lagini quradi va hech bir bino, daraxt yoki odam yugurish yo'laklariga, sakrash va jetpak balandligiga kirmasligini tekshiradi.

## Tuzilma

```
index.html            barcha ekranlar (o'zbek tilida)
css/style.css         interfeys ko'rinishi
js/config.js          o'lchamlar, tezlik, narxlar, qahramonlar ro'yxati
js/logic/             o'yin mantig'i: yugurish, fizika, to'qnashuv, yo'l generatori
js/render/            3D: muhitlar, poyezdlar, qahramonlar, effektlar, kamera, osmon
js/render/bola.js     Bola modelini yuklash va animatsiyalari (AnimationMixer)
js/logic/regions.js   viloyatlar navbati: 60 soniyani yo'ldagi masofaga aylantiradi
js/render/regions/    12 viloyat: binolar, osmon, odamlar, qushlar, darvoza
js/render/kit/        qurilish to'plami: gumbaz, minora, peshtoq, uylar, daraxtlar, bozor rastalari
js/render/atmosphere.js  osmon, tuman, yorug'lik va uzoqdagi manzara
js/render/npc.js      mahalliy odamlar: kiyimlar, yurish va qo'l silkitish harakatlari
js/render/ambient.js  qushlar va havoda uchadigan gulbarg, chang, paxta
js/render/trackbed.js temir yo'l: relslar, shpallar, shag'al
js/core/              o'yin holatlari, boshqaruv, ovoz va musiqa, saqlash
js/ui/                menyular, do'kon, sozlamalar, rekordlar
js/ui/i18n.js         uch tildagi hamma matnlar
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
- Shriftlar: [Kufam](https://github.com/originaltype/kufam) (`assets/fonts/OFL.txt`) va ruscha harflar uchun [Rubik](https://github.com/googlefonts/rubik) (`assets/fonts/OFL-Rubik.txt`), ikkalasi ham SIL Open Font License.
- Boshqa qahramonlar, muhitlar, musiqa va ovozlar shu loyiha uchun yangidan yaratilgan.
