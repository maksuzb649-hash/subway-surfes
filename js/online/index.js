// Online qismini o'yinga ulash. main.js buni o'yin yuklangandan keyin (kechiktirib) chaqiradi:
// o'yin boshlanishi sekinlashmaydi, Supabase kutubxonasi esa faqat kerak bo'lganda yuklanadi.
import { Online, logError } from './core.js';
import { OnlineUI } from './ui/screen.js';

/** ctx: { game, ui, save, audio } → { online, view } */
export function startOnline({ game, ui, save, audio }) {
  const online = new Online();
  const view = new OnlineUI(online, {
    close: () => game.back(),
    badges: (c) => ui.onlineBadges(c),
    audio,
    playing: () => ['play', 'count', 'pause', 'revive', 'dying'].includes(game.state),
    localStats: () => { const d = save.data; return d.stats.runs ? { runs: d.stats.runs, distance: d.stats.meters, coins: d.stats.coins, best: d.best, bestScore: d.bestScore } : null; },
    openOnline: (tab) => { if (game.state !== 'online') game.open('online', { tab }); },
    pauseGame: () => { if (['play', 'count'].includes(game.state)) game.pause(); },
  });
  game.onlineUI = view;
  game.onRun = (r) => online.submitRun(r);

  // bildirishnoma bosilganda (Android ilova yoki brauzer) — kerakli suhbat ochiladi
  const openTarget = (target) => { if (!target || ['play', 'count'].includes(game.state)) return; game.open('online', { tab: target === 'notifs' ? 'notifs' : 'chats', target }); };
  window.__openFromNotification = openTarget;
  // yopiq (sandbox) ramkada navigator.serviceWorker ni o'qishning o'zi xato beradi
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.open) openTarget(e.data.open); }); } catch { /* ruxsat yo'q */ }
  const pending = window.AndroidApp?.takePendingOpen?.(); if (pending) setTimeout(() => openTarget(pending), 400);

  // kutilmagan xatolar egasining "Tizim" bo'limiga yoziladi
  addEventListener('error', (e) => { if (e.message && !/^Script error/.test(e.message)) logError(e.message, e.error?.stack || `${e.filename}:${e.lineno}`, online.session?.access_token); });
  addEventListener('unhandledrejection', (e) => { const r = e.reason; if (r) logError(String(r.message || r), r.stack, online.session?.access_token); });

  online.boot().catch(() => {});
  return { online, view };
}
