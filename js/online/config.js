// Online tizim sozlamalari. Kalit — Supabase'ning ommaviy (publishable) kaliti: brauzerga berilishi mumkin,
// ma'lumotlarni RLS va server funksiyalari himoya qiladi. Maxfiy (service) kalit hech qachon bu yerda bo'lmaydi.
export const SUPABASE_URL = 'https://wpznsfenrbgmjkhanazr.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_M_EV0t44xGnl_Jl03g7S0w_BMdAqvX3';
export const AUTH_KEY = 'tr-auth';                          // sessiya saqlanadigan localStorage kaliti
export const APP_REDIRECT = 'uz.toshkentrunner.game://auth'; // Android ilovaga qaytish havolasi (Supabase Redirect URLs ro'yxatida bo'lishi kerak)
export const LIB = '../../vendor/supabase/supabase.mjs';

/** Android ilova ichidami (ilovaning WebView'i foydalanuvchi agentiga o'z belgisini qo'shadi) */
export const inApp = () => /ToshkentRunnerApp/.test(navigator.userAgent) && typeof window.AndroidApp === 'object';
/** Boshqa sahifa ichiga joylangan (masalan, Claude sahifasi): u yerda Google kirish oynasi ochilmaydi */
export const framed = () => { try { return window.top !== window.self; } catch { return true; } };
export const platform = () => (inApp() ? 'android-app' : /Android/i.test(navigator.userAgent) ? 'android-web' : /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios-web' : 'web');

// Fayl cheklovlari (server tomonidagi chegaralar bilan bir xil yoki kichikroq)
export const LIMITS = { imageMax: 1600, imageMB: 8, videoMB: 20, videoSec: 90, voiceSec: 120, avatarPx: 256, text: 2000, caption: 500 };
