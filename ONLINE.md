# TOSHKENT RUNNER — Online bo'lim

Chat, bildirishnomalar, profil va **Ega paneli**. Server — Supabase (`wpznsfenrbgmjkhanazr`), mijoz — o'yinning o'zi
(brauzer va Android ilova). O'yinni kirmasdan ham odatdagidek o'ynash mumkin: online qism faqat CHAT va PROFIL
tugmalari bosilganda ochiladi, Supabase kutubxonasi ham faqat shunda yuklanadi.

## Bir martalik sozlash (faqat egasi qiladi)

1. **Google OAuth mijozi** — [Google Cloud Console](https://console.cloud.google.com/) → *APIs & Services* →
   *OAuth consent screen* (ilova nomi, email; *Publishing status* — **In production**, aks holda faqat sinovchilar kira oladi) →
   *Credentials* → *Create credentials* → **OAuth client ID** → *Web application*.
   *Authorized redirect URIs*: `https://wpznsfenrbgmjkhanazr.supabase.co/auth/v1/callback`
2. **Supabase** → *Authentication* → *Sign In / Providers* → **Google**: yoqing, Client ID va Client Secret'ni qo'ying.
3. **Supabase** → *Authentication* → *URL Configuration* → *Redirect URLs* ga qo'shing:
   - `uz.toshkentrunner.game://auth` — Android ilova;
   - o'yin ochiladigan sayt manzili (masalan, GitHub Pages: `https://<foydalanuvchi>.github.io/subway-surfes/`);
   - kompyuterda sinash uchun `http://localhost:8080/`.
4. Ma'lumotlar bazasi: `supabase/migrations/` dagi to'rt fayl tartib bilan qo'llanadi (jadvallar, RLS, funksiyalar,
   fayl ombori, realtime) — Supabase ulagichi orqali yoki *SQL Editor* ga navbat bilan qo'yib. Bepul loyiha uzoq
   ishlatilmasa "uxlab qoladi": avval `https://wpznsfenrbgmjkhanazr.supabase.co/auth/v1/health` ni bir marta oching.

Email/parol bilan ro'yxatdan o'tish serverda bloklangan (`auth.users` ga trigger): akkaunt faqat Google orqali ochiladi.

## Ega (admin) huquqi

- Faqat **maksuzb649@gmail.com**. Tekshiruv har so'rovda serverda (`public.is_admin()`): akkaunt emaili shu, email
  tasdiqlangan, akkauntning Google identifikatori bor va Google emailni tasdiqlagan (`email_verified`), boshqa kirish
  usuli (parol va h.k.) yo'q. Foydalanuvchi o'zgartira oladigan `user_metadata` ishlatilmaydi.
- Hamma `admin_*` funksiyalari boshida `private.need_admin()` — interfeysni aylanib o'tib so'rov yuborilsa ham server rad etadi.
- Ega paneli tugmasi faqat server `is_admin = true` qaytarganda ko'rinadi.

## Xavfsizlik va voyaga yetmaganlar

- Mijoz jadvallarga yozmaydi: hamma yozish `SECURITY DEFINER` funksiyalar orqali (kirish, blok, cheklovlar tekshiriladi).
  RLS hamma jadvalda yoqilgan; mijozga faqat realtime uchun o'qish ruxsati (o'z xabarlari, a'zo bo'lgan suhbatlar).
- Gmail manzili boshqa o'yinchilarga hech qachon qaytarilmaydi; qidiruv faqat taxallus yoki TR-kod bo'yicha.
- Profil rasmi: Google rasmi faqat Google bergan ma'lumotdan (`auth.identities`, faqat `googleusercontent.com`) yoki
  o'yinchining shu loyiha omboridagi o'z papkasidan — begona saytga havola qo'yib bo'lmaydi.
- Yosh guruhi tanlanmaguncha chat yopiq; **13 yoshgacha — chat yopiq**. 18 yoshgacha bo'lganlarga "Hamma yoza oladi" tanlovi yopiq.
- Notanish odamning shaxsiy xabari **so'rov** bo'lib keladi: qabul qilinmaguncha yuboruvchi 3 tagacha faqat matn yoki stiker
  yuboradi (rasm/video/ovoz yo'q). Guruhga qo'shish — taklif, odam o'zi qabul qiladi.
- Serverda yashiriladi: telefon raqami, email, havolalar, `@foydalanuvchi_nomi`, haqoratli so'zlar (o'zbek, rus, ingliz).
- Spamga qarshi: 10 soniyada 5 ta, daqiqada 40 ta xabar; 30 soniya ichida bir xil matn; yangi akkaunt 10 daqiqa rasm/video
  yubora olmaydi; soatiga 10 ta yangi suhbat, kuniga 5 ta guruh; daqiqasiga 20 ta fayl.
- Rasm yuborilganda telefonda qayta chiziladi — rasm ichidagi metama'lumotlar (GPS joylashuvi ham) o'chadi.
- Shikoyat: xabar, o'yinchi yoki guruh haqida; shikoyat paytida xabarlar nusxasi (dalil) saqlanadi. 24 soatda 3 xil odam
  shikoyat qilsa — 24 soatga avtomatik chat cheklovi (ega ko'rib chiqadi). Bloklash: bloklangan odam yoza olmaydi.
- **Shaxsiy yozishmaga ega kirishi**: faqat asos (shikoyat / xavfsizlik / qonuniy talab) va kamida 10 belgilik sabab yozilib,
  30 daqiqalik ruxsat bilan; har bir kirish va ko'rilgan xabarlar soni o'chirib bo'lmaydigan jurnalga yoziladi
  (Ega paneli → Moderatsiya → Kirish jurnali). Shikoyat dalilini ko'rish uchun yozishmani ochish shart emas.

## Bildirishnomalar

- O'yin ochiq bo'lsa — darhol (Supabase Realtime): menyu tugmalarida nishon va yuqorida qisqa xabar (o'yin paytida chiqmaydi).
- **Android ilova yopiq bo'lsa** — tizim bildirishnomasi: Android `JobScheduler` taxminan har 15 daqiqada (Android o'zi
  belgilaydi; quvvat tejash rejimida kechroq) serverdan yangiliklarni so'raydi; ilovadan chiqqandan ~1 daqiqa o'tib
  qo'shimcha tekshiruv bor. Kirish tokeni saqlanmaydi — faqat qurilma kaliti (serverda uning SHA-256 izi).
- Brauzerda — sahifa ochiq turganda tizim bildirishnomasi (ruxsat berilsa).
- **Cheklov**: darhol keladigan haqiqiy push (Firebase Cloud Messaging) uchun Firebase loyihasi va ilovaga Firebase SDK
  kerak. Firebase loyihasi yaratilsa, server tomoni (`private.push_devices.kind = 'fcm'`) tayyor — ulash mumkin.

## Sinovlar

- `supabase/tests/run_local.sh` — mahalliy PostgreSQL'da Supabase'ga o'xshash muhit (`local_stub.sql`) yaratib, to'rt
  migratsiyani qo'llaydi va `server_test.py` ni ishga tushiradi: 168 ta tekshiruv — har bir server funksiyasi turli
  foydalanuvchi (ega, oddiy o'yinchi, 13 yoshgacha, bloklangan, kirmagan) nomidan, RLS, fayl ombori va kanal ruxsatlari.
- `tests/online.test.js` — mijoz chaqiruvlari SQL funksiyalariga mosligi, ega tekshiruvi, RLS, tarjimalar (`npm test` ichida).

## Fayllar

```
supabase/migrations/…_online_core.sql    profillar, ega tekshiruvi, statistika, faoliyat, bloklar, bildirishnomalar, qurilmalar, xatolar
supabase/migrations/…_online_chat.sql    suhbatlar, xabarlar, shikoyatlar, moderatsiya jurnali, fayl ombori, realtime ruxsatlari
supabase/migrations/…_online_admin.sql   Ega paneli funksiyalari
supabase/migrations/…_online_grants.sql  funksiyalar ruxsati, haqoratli so'zlar ro'yxati
supabase/tests/          server sinovlari (mahalliy PostgreSQL)
js/online/config.js     server manzili va ommaviy (publishable) kalit
js/online/core.js       sessiya, Google orqali kirish, realtime, "online" holati, nishonlar
js/online/api.js        server funksiyalari (har biriga bitta chaqiruv)
js/online/media.js      rasm/video tayyorlash, ovoz yozish, yuklash, imzolangan havolalar
js/online/ui/           ekranlar: kirish, chatlar, suhbat, profil, bildirishnomalar, Ega paneli
vendor/supabase/        @supabase/supabase-js (bitta ES modul)
android/src/…/Bridge.java   JS ↔ ilova: tashqi brauzer, bildirishnoma qurilmasi, ruxsatlar, chat rejimi
android/src/…/PushJob.java  fon tekshiruvi va tizim bildirishnomalari
```
