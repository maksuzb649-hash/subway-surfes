# TOSHKENT RUNNER — Online bo'lim (2.0.0)

Chat, do'stlar, ovozli qo'ng'iroq, bildirishnomalar, profil va **MINFIK OWNER PANEL**. Server — Supabase
(`wpznsfenrbgmjkhanazr`), mijoz — o'yinning o'zi (brauzer va Android ilova). O'yinni kirmasdan ham odatdagidek o'ynash
mumkin: online qism faqat CHAT va PROFIL tugmalari bosilganda ochiladi, Supabase kutubxonasi ham faqat shunda yuklanadi.

## Bir martalik sozlash (faqat egasi qiladi, Supabase panelida)

1. **Google OAuth mijozi** — [Google Cloud Console](https://console.cloud.google.com/) → *APIs & Services* →
   *OAuth consent screen* (ilova nomi, email; *Publishing status* — **In production**, aks holda faqat sinovchilar kira oladi) →
   *Credentials* → *Create credentials* → **OAuth client ID** → *Web application*.
   *Authorized redirect URIs*: `https://wpznsfenrbgmjkhanazr.supabase.co/auth/v1/callback`
2. *Authentication* → *Sign In / Providers*:
   - **Google** — yoqing, Client ID va Client Secret'ni qo'ying;
   - **Allow anonymous sign-ins** — yoqing (Google'siz mehmon akkaunt shunga bog'liq);
   - **Allow manual linking** — yoqing (mehmon akkauntni keyin Google'ga bog'lash shunga bog'liq).
3. *Authentication* → *URL Configuration* → *Redirect URLs* ga qo'shing:
   - `uz.toshkentrunner.game://auth` — Android ilova;
   - o'yin ochiladigan sayt manzili (masalan, GitHub Pages: `https://<foydalanuvchi>.github.io/subway-surfes/`);
   - kompyuterda sinash uchun `http://localhost:8080/`.
4. *Authentication* → *Multi-Factor* → **TOTP** yoqilgan bo'lsin (Supabase'da odatda yoqilgan) — ega paneli shunga tayanadi.
5. Ma'lumotlar bazasi: `supabase/migrations/` dagi fayllar nomi tartibida qo'llanadi (2.0.0 da 8 ta). Bepul loyiha uzoq
   ishlatilmasa "uxlab qoladi": Supabase panelida *Restore project* bosiladi.

Email/parol va telefon bilan ro'yxatdan o'tish serverda bloklangan (`auth.users` va `auth.identities` ga triggerlar):
akkaunt faqat Google orqali yoki mehmon (anonim) sifatida ochiladi.

## Ega — MINFIK

- Ega bitta: **serverda yozilgan bitta Google akkaunt** (`private.owner_email()`). Ega bo'lish uchun hammasi bir vaqtda
  bajarilishi shart: akkaunt emaili shu, email tasdiqlangan, akkauntning Google identifikatori bor va Google emailni
  tasdiqlagan, boshqa kirish usuli yo'q, akkaunt mehmon emas. Foydalanuvchi o'zgartira oladigan `user_metadata`,
  taxallus, o'yinchi ID'si yoki qurilma xotirasi tekshiruvda ishlatilmaydi.
- Ega taxallusi doim **MINFIK** (server o'zi qo'yadi, o'zgartirib bo'lmaydi). Boshqa hech kim "MINFIK" yoki unga
  o'xshash nom (M1NF1K, MINF1K, kirillcha harflar, nuqta/probel bilan) ola olmaydi — urinish xavfsizlik jurnaliga yoziladi.
- **Ega paneliga kirish** (har bir `admin_*` so'rovida serverda `private.admin_id()` tekshiradi):
  1. Google bilan kirilgan ega akkaunti;
  2. **MFA**: birinchi ochishda panel QR kod ko'rsatadi — Google Authenticator yoki shunga o'xshash ilovaga qo'shiladi;
     keyin har safar 6 xonali kod so'raladi (sessiya `aal2`);
  3. kod oxirgi **12 soat** ichida kiritilgan bo'lishi;
  4. sessiya bekor qilinmagan bo'lishi (`auth.sessions`).
  Shartlardan biri bajarilmasa server `{"_denied": sabab}` qaytaradi va urinishni jurnalga yozadi. Panel 15 daqiqa
  harakatsiz tursa qulflanadi (kod qayta so'raladi).
- Panel tugmasi faqat server `is_admin = true` qaytarganda ko'rinadi; oddiy o'yinchi panelni ochsa ham, so'rovni qo'lda
  yuborsa ham server rad etadi.
- **Telefon yo'qolsa** (autentifikator ilovasi bilan): Supabase panelida *Authentication → Users → MFA* omilini o'chiring,
  keyin paneldan yangisini ulang.

### Panel bo'limlari

- **Statistika**: jami / online / bugun kirgan / yangi o'yinchilar, mehmon akkauntlar, do'stliklar, qo'ng'iroqlar,
  xavfsizlik hodisalari, rad etilgan ega urinishlari, 14 kunlik faollik, versiyalar.
- **O'yinchilar**: Gmail, ID, kod yoki taxallus bo'yicha qidirish (faqat egaga), filtrlar (online, yangi, bloklangan,
  shikoyat, mehmon, Google), profil, bloklash/ochish (sabab, muddat, to'liq yoki faqat chat), bildirishnoma, zaxiradan tiklash.
- **Bildirishnoma**: bitta o'yinchiga yoki hammaga (ko'rib chiqish, tarix).
- **Moderatsiya**: shikoyatlar, guruhlar, sababli kirish jurnali.
- **Xavfsizlik**: ega akkauntining faol sessiyalari (qurilma, IP, MFA darajasi) — bittasini yoki "boshqa barchasini"
  bekor qilish; MFA omillari; xavfsizlik hodisalari (rad etilgan urinishlar, egaga taqlid, qidiruv hujumi); ega amallari
  jurnali (o'chirib/o'zgartirib bo'lmaydi); kirishlar tarixi.
- **Tizim**: server holati, realtime (chat va qo'ng'iroq kanallari) holati va jonli kanal sinovi, TURN server sozlamasi,
  zaxiralar, fayl ombori, xatolar.

## Mehmon akkaunt va taxallus

- CHAT birinchi marta ochilganda Google'siz **mehmon akkaunt** avtomatik ochiladi (Supabase anonim kirish).
  O'yinchi faqat taxallus va yosh guruhini tanlaydi. Sessiya brauzerda `localStorage` da, Android ilovada **Android
  Keystore bilan shifrlangan** xotirada saqlanadi — o'yin yopilib qayta ochilganda o'sha akkaunt davom etadi.
- **Google bilan bog'lash** (Profil → "Google bilan bog'lash"): taxallus, do'stlar, suhbatlar va statistika saqlanadi,
  boshqa qurilmada ham shu profil bilan kiriladi. Google akkaunt allaqachon boshqa profilga ulangan bo'lsa, ilova buni
  aytadi va o'sha profilga kirishni taklif qiladi.
- Mehmon cheklovlari: guruh ochib bo'lmaydi, video yuborib bo'lmaydi, xabar/so'rov/qo'ng'iroq chegaralari qattiqroq.
  **45 kun kirilmagan mehmon akkauntlar avtomatik o'chiriladi** (Google'ga bog'langanlar o'chirilmaydi).
- **Taxallus takrorlanmaydi**: solishtirish kichik-katta harf, probel/nuqta/chiziq, kirillcha o'xshash harflar va
  raqam-harf almashinuvini (0→o, 1→i…) hisobga oladi (`nick_key`, noyob indeks). Band yoki taqiqlangan nom (admin, support,
  owner, MINFIK…) yozilayotganda darhol ko'rsatiladi; saqlashda server baribir tekshiradi. Kuniga 5 martagacha o'zgartirish.
- Taxallus yoki rasm o'zgarsa, suhbatdoshlar ekranida (ochiq suhbatda ham) sahifani yangilamasdan almashadi.
- **Player ID boshqalarga ko'rsatilmaydi**: qidiruv faqat taxallus bo'yicha; ichki ID faqat server bog'lanishlari uchun.

## Do'stlar va qidiruv

- Qidiruv: taxallusning boshidan (3+ belgida ichidan ham), 10 tagacha natija: rasm, taxallus, online holati, do'stlik holati.
  Avtomatlashtirilgan qidiruvga qarshi: daqiqasiga 30, kuniga 600 (mehmon: 15 va 200); oshsa — vaqtincha to'xtatiladi
  va hodisa xavfsizlik jurnaliga tushadi.
- Do'stlik so'rovi → qabul / rad / bekor qilish / do'stlikdan chiqarish. So'rovlar: soatiga 20, kuniga 100 (mehmon: 10 va 30),
  bir vaqtda 200 tagacha kutilayotgan. Bloklash do'stlikni bekor qiladi.
- Maxfiylik: "Kim menga yoza oladi" — Hamma (faqat 18+) / Faqat do'stlar / So'rov orqali / Hech kim. Do'stlar bir-biriga
  so'rovsiz yozadi.

## Chat

- Realtime (Supabase Realtime): shaxsiy va guruh suhbatlari, matn, emoji, 24 stiker, rasm, video, ovozli xabar, javob,
  tahrir, o'chirish, uzatish, yetkazildi/o'qildi belgilari, "yozmoqda…", online holat, tarix (sahifalab yuklanadi).
- Yosh guruhi tanlanmaguncha chat yopiq; **13 yoshgacha — chat yopiq**. Notanish odamning xabari **so'rov** bo'lib keladi
  (qabul qilinmaguncha 3 tagacha faqat matn yoki stiker).
- Serverda yashiriladi: telefon raqami, email, havolalar, `@foydalanuvchi_nomi`, haqoratli so'zlar (o'zbek, rus, ingliz).
- Spamga qarshi: 10 soniyada 5 ta, daqiqada 40 ta xabar (mehmon: 3 va 20); 30 soniya ichida bir xil matn; yangi akkaunt
  10 daqiqa rasm/video yubora olmaydi; soatiga 10 ta yangi suhbat (mehmon: 5); daqiqasiga 20 ta fayl.
- Shikoyat va bloklash; 24 soatda 3 xil odam shikoyat qilsa — 24 soatga avtomatik chat cheklovi. Shaxsiy yozishmaga ega
  faqat asos va sabab bilan, 30 daqiqalik ruxsat orqali kiradi; har bir kirish o'chirib bo'lmaydigan jurnalga yoziladi.

## Ovozli qo'ng'iroq

- Shaxsiy suhbatda telefon tugmasi. Ovoz **WebRTC** orqali to'g'ridan-to'g'ri qurilmadan qurilmaga, shifrlangan (DTLS-SRTP);
  server ovozni ko'rmaydi. Ulanish signallari faqat ikki ishtirokchiga ruxsat etilgan yopiq realtime kanalda (`call:<id>`).
- Holatlar serverda (`calls` jadvali): jiringlash (45 soniya), javob, rad etish, band, o'tkazib yuborilgan (bildirishnoma
  bilan), suhbat davomiyligi suhbat tarixiga yoziladi. Bloklangan yoki suhbati faol bo'lmagan odamga qo'ng'iroq qilib bo'lmaydi.
- Cheklov: 10 daqiqada 10 ta, kuniga 60 ta (mehmon: 5 va 20). O'yin paytida qo'ng'iroq kelsa — kichik banner; javob
  berilsa o'yin pauzaga tushadi. Android'da qo'ng'iroq rejimi (quloq/karnay) yoqiladi.
- **Cheklov (tarmoq)**: odatda Google STUN yetarli. Ba'zi mobil operatorlarda (qat'iy NAT) ovoz o'tmasligi mumkin — buning
  uchun TURN server kerak: Ega paneli → Tizim → TURN (manzil, foydalanuvchi, parol). Parol mijozga faqat qo'ng'iroq
  boshlanganda beriladi va jurnalga yozilmaydi.

## Bildirishnomalar

- O'yin ochiq bo'lsa — darhol (Realtime): menyu tugmalarida nishon va qisqa xabar (o'yin paytida chiqmaydi).
- **Android ilova yopiq bo'lsa** — tizim bildirishnomasi: Android `JobScheduler` taxminan har 15 daqiqada (Android o'zi
  belgilaydi) serverdan yangiliklarni so'raydi. Kirish tokeni saqlanmaydi — faqat qurilma kaliti (serverda SHA-256 izi).
- **Cheklov**: darhol keladigan haqiqiy push (Firebase Cloud Messaging) uchun Firebase loyihasi va ilovaga Firebase SDK kerak.
  Ilova yopiq bo'lsa kiruvchi qo'ng'iroq jiringlamaydi — o'tkazib yuborilgan qo'ng'iroq bildirishnomasi keladi.

## Xavfsizlik

- Frontendda maxfiy kalit yo'q: faqat ommaviy (publishable) kalit. Hamma yozish `SECURITY DEFINER` funksiyalar orqali
  (bo'sh `search_path`, kirish/blok/cheklov tekshiruvi); RLS hamma jadvalda; mijozga jadvalga yozish huquqi berilmagan;
  boshqaning akkauntini o'zgartirib bo'lmaydi. Server funksiyalarida foydalanuvchi matnidan dinamik SQL yo'q.
- Tezlik cheklovlari serverda (`private.rate`), Supabase Auth'ning o'z cheklovlari (anonim kirish — IP bo'yicha) ustiga.
  Mehmon akkauntlar ko'p ochilib suiiste'mol qilinsa, Supabase'da CAPTCHA (Turnstile) yoqish tavsiya etiladi.
- XSS: foydalanuvchi matni faqat matn sifatida chiqariladi (`innerHTML` ishlatilmaydi); **CSP** (`index.html`): skriptlar
  faqat o'yinning o'zidan (ichki ikki skript xesh bilan), ulanish faqat o'z Supabase serveriga.
- CSRF: kirish cookie orqali emas, so'rov sarlavhasidagi token orqali — begona sayt nomidan so'rov yuborib bo'lmaydi.
- Sessiyalar: Supabase JWT + yangilash tokeni; ega boshqa qurilmalardagi sessiyalarni bekor qila oladi; "Barcha
  qurilmalardan chiqish" tugmasi har bir o'yinchida bor.

## Zaxira va tiklash

- Har kuni soat 03:00 (Toshkent) avtomatik zaxira (`pg_cron`), oxirgi 7 tasi saqlanadi; qo'lda zaxira (10 tagacha).
  Zaxirada: profillar, statistika, do'stlar, bloklar, suhbatlar ro'yxati, shikoyatlar, bildirishnomalar.
  **Chat xabarlari va fayllar zaxiraga kirmaydi.** Zaxira faqat server ichidagi yopiq sxemada.
- Ega zaxirani JSON fayl qilib yuklab olishi (bazadan tashqaridagi nusxa) va bitta o'yinchini tiklashi mumkin
  (statistika, taxallus band bo'lmasa, do'stliklar).
- Har 10 daqiqada texnik xizmat: tugamagan qo'ng'iroqlarni yopish, eski tezlik yozuvlarini, 180 kundan eski xavfsizlik
  hodisalarini va 60 kundan eski xato yozuvlarini tozalash.
  Butun bazaning to'liq zaxirasi uchun Supabase'ning o'z zaxiralari (pullik tarifda kunlik) tavsiya etiladi.

## Sinovlar

- `supabase/tests/run_local.sh` — mahalliy PostgreSQL'da Supabase'ga o'xshash muhit (`local_stub.sql`) yaratib, barcha
  migratsiyalarni qo'llaydi va `server_test.py` ni ishga tushiradi (**267 ta tekshiruv**): har bir server funksiyasi turli
  foydalanuvchi (ega MFA bilan va MFA'siz, bekor qilingan sessiya, oddiy o'yinchi, mehmon, 13 yoshgacha, bloklangan,
  kirmagan) nomidan; egaga taqlid, o'xshash taxalluslar, qidiruv hujumi, do'stlar, qo'ng'iroq holatlari, zaxira/tiklash.
- `tests/online.test.js` (`npm test` ichida) — mijoz chaqiruvlari SQL funksiyalariga mosligi, ega darvozasi, RLS, CSP,
  tarjimalar va har bir server xato kodiga matn borligi.
- `tests/ui/` — brauzer sinovlari (Python Playwright + Chrome, `npm start` ishlab turganda). Server o'rniga soxta Supabase
  moduli (`fake-supabase.mjs`) beriladi, shuning uchun bu sinov **interfeys oqimlarini** tekshiradi, haqiqiy serverni emas:
  - `online_ui.py [eni bo'yi] [app]` — avtomatik mehmon, band taxalluslar, qayta ochilganda akkaunt saqlanishi,
    do'stlar, qidiruvda ID yo'qligi, qo'ng'iroq oynalari, Google bilan bog'lash, barcha qurilmalardan chiqish, ega
    paneli MFA darvozasi, xavfsizlik va tizim bo'limlari, CSP bilan o'yin va chat;
  - `two_devices.py` — bitta brauzerda ikki "qurilma": realtime xabar, o'qildi belgisi, taxallus o'zgarishi va
    **haqiqiy WebRTC qo'ng'iroq** (Chrome'ning soxta mikrofoni bilan: ulanish, ovoz paketlari, taymer, tugatish).

## Fayllar

```
supabase/migrations/…_online_core.sql         profillar, ega (MINFIK) tekshiruvi, MFA darvozasi, xavfsizlik jurnali, tezlik cheklovi, taxallus
supabase/migrations/…_online_chat.sql         suhbatlar, xabarlar, qidiruv, shikoyatlar, moderatsiya jurnali, fayl ombori, realtime ruxsatlari
supabase/migrations/…_online_admin.sql        Ega paneli funksiyalari (statistika, o'yinchilar, xavfsizlik, sessiyalar, realtime)
supabase/migrations/…_online_social.sql       do'stlar
supabase/migrations/…_online_calls.sql        ovozli qo'ng'iroq holatlari, TURN sozlamasi
supabase/migrations/…_online_maintenance.sql  zaxira, tiklash, texnik xizmat, mehmonlarni tozalash (pg_cron)
supabase/migrations/…_online_fixes.sql        2.0.0 tuzatishlari
supabase/migrations/…_online_grants.sql       funksiyalar ruxsati, haqoratli so'zlar ro'yxati
supabase/tests/          server sinovlari (mahalliy PostgreSQL)
js/online/config.js     server manzili va ommaviy (publishable) kalit
js/online/core.js       sessiya (Android'da shifrlangan), Google va mehmon kirish, bog'lash, MFA, realtime, nishonlar
js/online/api.js        server funksiyalari (har biriga bitta chaqiruv)
js/online/ui/call.js    ovozli qo'ng'iroq (WebRTC)
js/online/ui/           ekranlar: kirish, chatlar, do'stlar, suhbat, profil, bildirishnomalar, Ega paneli
vendor/supabase/        @supabase/supabase-js (bitta ES modul)
android/src/…/Bridge.java   JS ↔ ilova: tashqi brauzer, shifrlangan sessiya xotirasi, qo'ng'iroq audio rejimi, ruxsatlar
android/src/…/PushJob.java  fon tekshiruvi va tizim bildirishnomalari
tests/ui/               brauzer sinovlari (soxta server bilan)
```
