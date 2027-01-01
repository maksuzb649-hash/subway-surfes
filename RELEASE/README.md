# TOSHKENT RUNNER — Android ilova (2.0.0)

> **2.1.0 (MAXFIY ADMIN PANEL, olmos va VIP) va 2.2.0 (MULTIDUNYO, ranklar, UPGRADE CENTER, PREMIUM SHOP) uchun APK hali qurilmagan** — keyingi bosqichda alohida so'rov bilan quriladi.
> Bu yerdagi 2.0.0 APK'da o'yinning o'zi to'liq ishlaydi, lekin undagi chat, profil va eski ega paneli endi ishlamaydi:
> server qismi 2.1.0 ga almashtirilgan. 2.1.0 ni hozircha brauzer versiyasida sinab ko'rish mumkin.

**Fayl:** `ToshkentRunner-2.0.0.apk` (6.5M)
**SHA-256:** `b77d42ab4fa98aa0b9416798b9e34da3cb09ab1f8dd326546a64b6704259a4fb`
**Imzo sertifikati (SHA-256):** `4028a1117957e6923d34ba195e836a906674674c948326d1c5e3a3838c3afdbe`

1.8.0 yoki 1.9.0 o'rnatilgan bo'lsa, ustidan yangilanadi (imzo bir xil): natijalar, tangalar, sozlamalar va online
akkaunt saqlanib qoladi (saqlangan sessiya birinchi ochilishda shifrlangan xotiraga ko'chiriladi).

## O'rnatish

1. APK faylini telefonga yuklab oling.
2. Faylni oching. Telefon "noma'lum manbalardan o'rnatish"ga ruxsat so'rasa, shu ilova (masalan, brauzer yoki fayl menejeri) uchun ruxsat bering.
3. "O'rnatish" ni bosing. Bosh ekranda **Toshkent Runner** belgisi paydo bo'ladi.

## Talablar

- Android 7.0 yoki yangiroq (64 va 32 bitli telefonlar).
- "Android System WebView" (yoki Chrome) yangilangan bo'lishi kerak — Play Market'da yangilang.
- O'yinning o'zi uchun internet kerak emas: o'yin, modellar va ovozlar ilovaning ichida.
- CHAT va PROFIL (online bo'lim) uchun internet kerak. Google akkaunt shart emas — mehmon sifatida kirish mumkin.

## Ilova haqida

- To'liq ekran, ekran o'chib qolmaydi, telefonni burganda o'yin qayta boshlanmaydi.
- Ilovadan chiqib ketsangiz (yoki qo'ng'iroq kelsa) o'yin pauzaga tushadi va ovoz to'xtaydi.
- "Orqaga" tugmasi: o'yin paytida — pauza, oynada — yopish, asosiy menyuda — ilovadan chiqish.
- Natijalar, tangalar va sozlamalar telefonda saqlanadi.

## 2.0.0 da yangi

- **Google'siz kirish**: CHAT birinchi ochilganda mehmon akkaunt avtomatik ochiladi; keyin Profil → "Google bilan
  bog'lash" — taxallus, do'stlar va suhbatlar saqlanadi, boshqa qurilmada ham shu profil bilan kirasiz.
- Kirish sessiyasi telefonda **Android Keystore bilan shifrlangan** holda saqlanadi.
- **Do'stlar**: taxallus bo'yicha qidirish, do'stlik so'rovi, qabul/rad, "Faqat do'stlar yoza oladi" sozlamasi.
  O'yinchi ID'si boshqalarga ko'rsatilmaydi. Taxalluslar takrorlanmaydi (o'xshash harflar ham hisobga olinadi).
- **Ovozli qo'ng'iroq**: shaxsiy suhbatda telefon tugmasi; ovoz qurilmadan qurilmaga shifrlangan holda; o'yin paytida
  kelsa — kichik banner; quloq/karnay, ovozni o'chirish; o'tkazib yuborilgan qo'ng'iroq bildirishnomasi.
- **MINFIK OWNER PANEL** — faqat ega uchun, ikki bosqichli tasdiq (autentifikator ilovasi kodi) bilan; sessiyalar
  nazorati, xavfsizlik jurnali, zaxira va tiklash.

Ruxsatlar va nima uchun:

| Ruxsat | Nima uchun |
|---|---|
| Mikrofon (`RECORD_AUDIO`) | ovozli xabar va ovozli qo'ng'iroq — faqat mikrofon yoki qo'ng'iroq tugmasi bosilganda so'raladi |
| Audio sozlamalari (`MODIFY_AUDIO_SETTINGS`) | qo'ng'iroq paytida quloq/karnay rejimi |
| Bildirishnomalar (`POST_NOTIFICATIONS`, Android 13+) | chat xabarlari, do'stlik so'rovlari, e'lonlar — so'raladi, rad etish mumkin |
| `RECEIVE_BOOT_COMPLETED` | telefon qayta yoqilgach fon tekshiruvini davom ettirish |

Online bo'limni sozlash (Google kirish, mehmon kirish, server) — `ONLINE.md`.

Qayta qurish: `bash android/build.sh` (talablar shu skript boshida yozilgan).
