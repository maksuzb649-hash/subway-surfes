# TOSHKENT RUNNER — server va MAXFIY ADMIN PANEL (2.1.0, ranklar va premium — 2.2.0)

2.0 dagi chat, profil, do'stlar, ovozli qo'ng'iroq va Google bilan kiriladigan eski ega paneli butunlay olib tashlangan.
Server (Supabase) endi faqat o'yin uchun: o'yinchi ID, statistika, o'yin sozlamalari, sovg'alar, xabarlar va reklama.

## Qanday ishlaydi

- **O'yinchi ID.** Kirish oynasi yo'q. Birinchi ochilishda (internet bo'lsa) qurilma serverdan ID, maxfiy kalit va qisqa kod oladi
  (masalan `K7QF-39XM`). Kalitning o'zi faqat qurilmada (Android ilovada — Keystore bilan shifrlangan), serverda faqat SHA-256 izi.
  O'yinchi kodni **Sozlamalar** oxirida ko'radi va sovg'a yoki yordam so'raganda egaga aytadi.
- **Aloqa.** O'yin ochiq turganda har ~3 daqiqada: onlayn holat, balans (statistika uchun), yangi sovg'a va xabarlar, sozlama versiyasi.
  Tugagan yugurishlar navbatga yoziladi va internet bo'lganda yuboriladi (ikki marta hisoblanmaydi).
- **Internet bo'lmasa** o'yin odatdagidek ishlaydi: oxirgi olingan sozlama (narx, tadbir, reklama) qo'llanadi.
- **Ruxsatlar.** Mijoz faqat `tr_*` funksiyalarini chaqiradi (ochiq anon kalit bilan). Hamma funksiya `SECURITY DEFINER`, bo'sh
  `search_path`; jadvallarda RLS yoqilgan va siyosat yo'q — jadvallarga to'g'ridan-to'g'ri kirib bo'lmaydi.
  Har bir admin funksiyasi sessiya kalitini serverda tekshiradi: interfeysni chetlab so'rov yuborilsa ham rad etiladi.

## Bir martalik sozlash (ega, Supabase panelida)

1. Migratsiya: `supabase/migrations/20270101000001_game_admin.sql` (eski 2.0 online qismini olib tashlaydi va yangisini yaratadi).
2. Admin paroli — **faqat serverda**, bcrypt izi bo'lib. SQL muharririda:
   ```sql
   select private.admin_set_password('yangi-kuchli-parol-2027');   -- kamida 10 belgi, harf va raqam
   ```
   Parol o'yin kodida ham, repozitoriyda ham yo'q. Panelga kirgach **Xavfsizlik → Parolni almashtirish** dan ham o'zgartirish mumkin
   (boshqa hamma sessiyalar yopiladi).
3. `pg_cron` bo'lsa avtomatik: har kuni 03:00 (Toshkent) zaxira, har soatda eski yozuvlarni tozalash.

## MAXFIY ADMIN PANEL

- **Kirish.** Oddiy o'yinchiga hech qanday tugma ko'rinmaydi. Panel faqat menyudan ochilgan Sozlamalar ekranidagi maxfiy harakat bilan
  ochiladi (harakatning o'zi bu yerda yozilmagan — egasiga alohida aytilgan; kodda `js/admin/gate.js`). Harakat faqat oynani ochadi —
  himoya serverdagi parol tekshiruvida.
- **Parol.** "MAXFIY ADMIN PANEL — Ega ekanligingizni tasdiqlang." oynasi, yashirin parol maydoni, KIRISH / BEKOR QILISH.
  Parol serverga yuboriladi va bcrypt bilan solishtiriladi. Noto'g'ri bo'lsa — panel ochilmaydi, qolgan urinishlar aytiladi.
  **Qulf:** bitta IP dan 15 daqiqada 5 ta yoki umuman 20 ta noto'g'ri urinish — 15 daqiqa kirib bo'lmaydi.
  Darhol ochish (faqat SQL muharriridan): `select private.admin_unlock();`
- **Sessiya.** Kalit faqat xotirada (saqlanmaydi): panel yopilsa yoki ilova qayta ochilsa — qaytadan parol. Serverda: 30 daqiqa
  harakatsizlik yoki 8 soatdan keyin yopiladi, bir vaqtda ko'pi bilan 5 ta sessiya. **Chiqish** tugmasi sessiyani serverda yopadi.
- **Jurnal.** Har bir kirish (to'g'ri, noto'g'ri, qulf, chiqish, muddati tugashi) va har bir o'zgarish (narx, sovg'a, xabar, reklama,
  tadbir, parol, zaxira) tarixga yoziladi. Jurnal yozuvlarini tahrirlab yoki o'chirib bo'lmaydi (faqat 1 yildan eskilari tozalanadi).

### Bo'limlar

| Bo'lim | Nima qiladi |
|---|---|
| Statistika | yuklab olib ochganlar, hozir onlayn, ro'yxatdan o'tganlar, bugungi foydalanuvchilar, jami o'yinlar, tangalar, olmoslar, reklamadan kelganlar; obunalar, reklama ko'rsatkichlari, manbalar, versiyalar, 14 kunlik grafik |
| Narxlar | qahramonlar (tanga yoki olmos — premium qahramon), bonus kuchaytirgichlari (5 daraja), maxsus buyumlar (yurak, tez start), aksessuarlar, VIP/Premium, tanga paketlari, olmos paketlari: narx, chegirma (eski narx chizilib ko'rinadi), sotuvda/sotuvda emas |
| Tarqatish | tanga va olmos: bitta o'yinchiga, tanlanganlarga, hammaga, obunachilarga, VIP'larga; izoh, tasdiqlash oynasi, tarix (nechtasi oldi) |
| Reklama | qo'shish, rasm yuklash (WebP, 1080 px, 300 KB gacha avtomatik), nom, tavsif, tugma matni, https havola, joylar (asosiy menyu, do'kon, o'yin tugagach, maxsus oyna), boshlanish/tugash, ustuvorlik, yoqish/o'chirish, tahrirlash, o'chirish, ko'rishlar va bosishlar |
| O'yin | iqtisod (tangalar ko'paytmasi, javohir → olmos, kunlik olmos, yangi o'yinchi sovg'asi, VIP/Premium imtiyozlari), missiyalar (mukofot, yoqish/o'chirish — kamida 3 ta), tezlik, bonuslar davomiyligi, do'kon bo'limlari, menyudagi bildirishnoma, maxsus tadbirlar (tangalar/olmos ko'paytmasi, do'kon chegirmasi, 90 kungacha) |
| Xabarlar | o'yinchilarga xabar (menyuda oyna bo'lib chiqadi, yugurish paytida emas), nechtasi o'qigani |
| O'yinchilar | ID bo'yicha qidirish, tartiblash, tafsilot (o'yinlar, sovg'alar, xabarlar), belgilab sovg'a/xabar yuborish |
| Xavfsizlik | faol sessiyalar (yopish), kirishlar va o'zgarishlar tarixi, parolni almashtirish, zaxira nusxalar, o'yindagi xatolar (7 kun) |

## Statistika — nima hisoblanadi

- **Yuklab olib ochganlar** — o'yinni internet bilan kamida bir marta ochgan qurilmalar (har biri bitta ID). Google Play'dagi
  o'rnatishlar soni Play Console'da ko'rinadi — o'yin ichidan uni bilib bo'lmaydi.
- **Hozir onlayn** — so'nggi 5 daqiqada aloqa qilganlar. **Bugungi** — Toshkent vaqti bilan bugun aloqa qilganlar.
- **Ro'yxatdan o'tganlar** — kamida bitta yugurishni yakunlaganlar.
- **Jami tangalar / olmoslar** — yugurishlarda yig'ilgani (sovg'alar alohida ko'rsatiladi).
- **Reklamadan kelganlar** — birinchi ochilishda havolada `?ref=...` yoki `utm_source=...` bo'lganlar (masalan
  `https://maksuzb649-hash.github.io/subway-surfes/?ref=telegram`). Android ilovada Google Play o'rnatish manbasi hozircha olinmaydi.
- Yugurish natijasi serverda ishonchliligi tekshiriladi (masofa, vaqt, tangalar mutanosibligi); ishonchsiz natija hisobga kirmaydi.

## Sozlamalar qachon qo'llanadi

- Saqlangach sozlama versiyasi oshadi; o'yinchilar keyingi aloqada (3 daqiqagacha) yoki o'yinni qayta ochganda oladi.
- Tezlik va bonus davomiyligi yugurish paytida o'zgarmaydi — keyingi yugurishdan.
- Har bir qiymat ham serverda, ham o'yinda chegaraga tekshiriladi (masalan chegirma 0–90%, tezlik 10–16 / 24–32 m/s);
  noto'g'ri qiymat saqlanmaydi.

## Sovg'alar va xabarlar

- Sovg'a o'yinchiga keyingi aloqada beriladi va 30 kun kutadi. Bir sovg'a bir marta qo'shiladi (javob yo'lda yo'qolsa ham,
  o'yin qayta so'raydi, server "allaqachon olingan" deb javob beradi va o'yin uni ikkinchi marta qo'shmaydi).
- Xabar 30 kun saqlanadi; o'yinchi "Tushunarli" ni bosganda o'qilgan hisoblanadi.

## To'lovlar

To'lov tizimi (Click, Payme, Google Play Billing) **ulanmagan**. Olmos paketlari narxi panelda tayyorlab qo'yiladi, lekin server
`payments: false` qaytaradi va o'yin ularni ko'rsatmaydi. Olmos hozircha javohirlar, kunlik sinov, sovg'a va tadbirlardan olinadi.

## Zaxira

Har kuni avtomatik (oxirgi 7 tasi) va paneldan qo'lda (oxirgi 10 tasi): o'yinchilar (maxfiy kalit izisiz), sozlamalar, tadbirlar,
reklama (rasmsiz), sovg'a va xabarlar tarixi. Brauzer versiyasida JSON fayl bo'lib yuklab olinadi, Android ilovada buferga nusxalanadi.

## Sinovlar

```bash
PGPASS=test bash supabase/tests/run_local.sh     # server: 133 ta tekshiruv
npm test                                          # mantiq, iqtisod, aloqa, statik tekshiruvlar
bash tests/ui/run_ui.sh 412 892                   # brauzer: haqiqiy server funksiyalari mahalliy bazada (rpc_shim.py)
```

Sinov paroli faqat sinov skriptlarida (`Sinov_Parol_2027`); haqiqiy parol hech qayerda yozilmagan.

## Fayllar

```
supabase/migrations/20270101000001_game_admin.sql   server: jadvallar, RLS, tr_* funksiyalari, jurnal, zaxira, pg_cron
js/live/net.js        Supabase REST so'rovlari (faqat tr_*, apikey sarlavhasi)
js/live/live.js       o'yinchi ID, aloqa, sozlama, sovg'a, xabar, yugurishlar navbati, reklama hisobi
js/live/liveUI.js     menyu tasmasi, maxsus reklama oynasi, do'kon va o'yin tugadi reklamasi, xabar oynasi
js/logic/economy.js   olmos, VIP/premium, narx va chegirma, tadbir, server sozlamasini qo'llash
js/admin/gate.js      maxfiy harakat
js/admin/panel.js     kirish oynasi, panel qobig'i, sessiya, Xavfsizlik bo'limi
js/admin/views.js     Statistika, Narxlar, Tarqatish, Reklama, O'yin, Xabarlar, O'yinchilar
js/admin/kit.js       umumiy elementlar, format, xato matnlari, tasdiq oynasi
css/admin.css         panel ko'rinishi
```


## Ranklar, qobiliyatlar va premium (2.2.0)

Qo'shimcha migratsiya: `supabase/migrations/20270102000001_ranks_premium.sql` (eski jadval va ma'lumotlar saqlanadi).

- **Ranklar** bo'limi: 25 rankning har biri uchun ochilish shartlari (1–10), bonuslar (chegaradan oshirib bo'lmaydi: tangalar 30%, ochko 20%, tajriba 20%, bonuslar vaqti 25%, omad 30%, yuraksiz tiklanish 10%, boshlang'ich qalqon 8 s, qo'shimcha jon 2, kunlik 1000 tanga / 5 olmos, har dunyo uchun 150 tanga), bir martalik mukofot; premium ranklar (11–25) narxi so'mda (yoki olmosda), chegirma, sotuvda. **Vaqtinchalik rank tadbiri** — belgilangan vaqtda hamma o'yinchi tanlangan rankning bonuslarini oladi. **Foydalanuvchiga rank berish** — bitta o'yinchi (ID bo'yicha), tanlanganlar yoki guruh.
- **Qobiliyatlar** bo'limi: 10 qobiliyatning 10 bosqich narxi, chegirma, sotuvda, foiz qadami (chegarada).
- **Premium** bo'limi: har mahsulot narxi (so'm), valyuta (so'm / olmos / tanga), chegirma, sotuvda, nomi; rank kiyimlarini yoqish/o'chirish; yangi bonus paketlari (tanga, olmos, yurak, tezlashtirgich va mavjud mahsulotlardan); **ko'rish rejimi** (o'yinchi ko'radigan premium do'kon, har mahsulot sahifasi 3D ko'rinishi bilan) va "O'ZIMGA BERISH".
- **O'yinchilar** bo'limida o'yinchining eng yuqori ranki, ranklari, nishoni, kiyimi, qobiliyatlari, premium buyumlari (qurilma xabar bergan holat) va akkauntdagi doimiy mahsulotlar (`player_items`) ko'rinadi.
- To'lov tizimi ulanmagan: `tr_config` da `payments = false`; so'mdagi mahsulotlar o'yinchiga ko'rsatilmaydi va sotilmaydi. Berilgan doimiy mahsulotlar `player_items` ga yoziladi va o'yin har aloqada ularni o'zidagisi bilan birlashtiradi.
