# TOSHKENT RUNNER — Android ilova (1.9.0)

**Fayl:** `ToshkentRunner-1.9.0.apk` (6.4M)
**SHA-256:** `95086bf61a1f1bf330ad3fde4e03cabb6141d4437e0dd2fbb30fa40f3e6a7233`
**Imzo sertifikati (SHA-256):** `4028a1117957e6923d34ba195e836a906674674c948326d1c5e3a3838c3afdbe`

1.8.0 o'rnatilgan bo'lsa, ustidan yangilanadi (imzo bir xil): natijalar, tangalar va sozlamalar saqlanib qoladi.

## O'rnatish

1. APK faylini telefonga yuklab oling.
2. Faylni oching. Telefon "noma'lum manbalardan o'rnatish"ga ruxsat so'rasa, shu ilova (masalan, brauzer yoki fayl menejeri) uchun ruxsat bering.
3. "O'rnatish" ni bosing. Bosh ekranda **Toshkent Runner** belgisi paydo bo'ladi.

## Talablar

- Android 7.0 yoki yangiroq (64 va 32 bitli telefonlar).
- "Android System WebView" (yoki Chrome) yangilangan bo'lishi kerak — Play Market'da yangilang.
- O'yinning o'zi uchun internet kerak emas: o'yin, modellar va ovozlar ilovaning ichida.
- CHAT va PROFIL (online bo'lim) uchun internet va Google akkaunt kerak.

## Ilova haqida

- To'liq ekran, ekran o'chib qolmaydi, telefonni burganda o'yin qayta boshlanmaydi.
- Ilovadan chiqib ketsangiz (yoki qo'ng'iroq kelsa) o'yin pauzaga tushadi va ovoz to'xtaydi.
- "Orqaga" tugmasi: o'yin paytida — pauza, oynada — yopish, asosiy menyuda — ilovadan chiqish.
- Natijalar, tangalar va sozlamalar telefonda saqlanadi.

## 1.9.0 da yangi: online bo'lim

- Google orqali kirish (tashqi brauzerda ochiladi, keyin ilovaga qaytadi).
- Chat: shaxsiy va guruh suhbatlari, rasm, video, ovozli xabar, stiker, emoji, javob, tahrir, o'chirish, uzatish,
  "yetkazildi/o'qildi" belgilari, "yozmoqda...", onlayn holati, bloklash va shikoyat.
- Bildirishnomalar: ilova yopiq bo'lsa ham tizim bildirishnomasi (Android taxminan har 15 daqiqada tekshiradi).
- Faqat egasi uchun: Ega paneli (statistika, o'yinchilar, bildirishnoma yuborish, moderatsiya, tizim holati).

Yangi ruxsatlar va nima uchun:

| Ruxsat | Nima uchun |
|---|---|
| Mikrofon (`RECORD_AUDIO`) | ovozli xabar yozish — faqat mikrofon tugmasi bosilganda so'raladi |
| Bildirishnomalar (`POST_NOTIFICATIONS`, Android 13+) | chat xabarlari va e'lonlar — so'raladi, rad etish mumkin |
| `RECEIVE_BOOT_COMPLETED` | telefon qayta yoqilgach fon tekshiruvini davom ettirish |

Online bo'limni sozlash (Google kirish, server) — `ONLINE.md`.

Qayta qurish: `bash android/build.sh` (talablar shu skript boshida yozilgan).
