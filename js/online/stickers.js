// O'yinning o'z stikerlari (emoji + qisqa yozuv rangli nishonda) va emoji tanlagich ro'yxati.
// Stiker yozuvi har bir o'yinchiga o'z tilida ko'rinadi; serverga faqat id (s01…s24) yuboriladi.
export const STICKERS = [
  ['s01', '👋', 'SALOM!', 'HI!', 'ПРИВЕТ!', '#ffd84a', '#f08c00'], ['s02', '🙏', 'RAHMAT', 'THANKS', 'СПАСИБО', '#8cf06a', '#2db33c'],
  ['s03', '👍', "ZO'R!", 'COOL!', 'КРУТО!', '#6fc0ff', '#1550c0'], ['s04', '😂', 'HA-HA', 'HA-HA', 'ХА-ХА', '#ffe27a', '#ff9d2e'],
  ['s05', '😮', 'VOY!', 'WOW!', 'ОГО!', '#ff9ad5', '#d8327a'], ['s06', '🏆', "G'ALABA", 'VICTORY', 'ПОБЕДА', '#fff3a8', '#e0a000'],
  ['s07', '👑', 'REKORD!', 'RECORD!', 'РЕКОРД!', '#ffd84a', '#c46a00'], ['s08', '🏃', 'YUGURDIK!', "LET'S RUN!", 'БЕЖИМ!', '#8ff6ee', '#0fa3a8'],
  ['s09', '💰', 'TANGA!', 'COINS!', 'МОНЕТЫ!', '#ffe27a', '#d48b00'], ['s10', '🍚', 'OSH TAYYOR', 'PLOV TIME', 'ПЛОВ ГОТОВ', '#ffcf8a', '#d4702a'],
  ['s11', '🍞', 'NON-CHOY', 'TEA TIME', 'ЧАЙ', '#f5d6a0', '#a8682a'], ['s12', '🍉', 'TARVUZ', 'MELON', 'АРБУЗ', '#9cf08a', '#d8323a'],
  ['s13', '🍀', 'OMAD!', 'GOOD LUCK!', 'УДАЧИ!', '#a6f58a', '#2b9a3a'], ['s14', '🎮', "O'YNAYMIZMI?", 'PLAY?', 'ИГРАЕМ?', '#c5b8ff', '#6a4ad6'],
  ['s15', '⏳', 'KUTAMAN', 'WAITING', 'ЖДУ', '#cfe6ff', '#4a7ac0'], ['s16', '😎', 'TINCH', 'CHILL', 'СПОКОЙНО', '#8fd8ff', '#2a74c8'],
  ['s17', '🚀', "OLG'A!", 'GO GO!', 'ВПЕРЁД!', '#ff8a8a', '#c41a26'], ['s18', '⚡', 'TEZ!', 'FAST!', 'БЫСТРО!', '#fff3a8', '#f0a800'],
  ['s19', '❌', "YO'Q", 'NO', 'НЕТ', '#ff9aa2', '#c41a26'], ['s20', '✅', 'HA', 'YES', 'ДА', '#8cf06a', '#16722a'],
  ['s21', '⭐', "SEN ZO'RSAN", 'YOU ROCK', 'ТЫ ЛУЧШИЙ', '#ffe27a', '#f08c00'], ['s22', '😴', 'UXLAYMAN', 'SLEEPY', 'СПАТЬ ПОРА', '#b8c6dc', '#4a5a7a'],
  ['s23', '👏', 'QOYIL!', 'BRAVO!', 'БРАВО!', '#ffd0a0', '#e07a2a'], ['s24', '🤝', "DO'STLAR", 'FRIENDS', 'ДРУЗЬЯ', '#9fe3ff', '#1f7ad6'],
].map(([id, e, uz, en, ru, c1, c2]) => ({ id, e, t: { uz: uz.replace(/([OoGg])'/g, '$1\u2018'), en, ru }, c1, c2 }));

export const stickerById = (id) => STICKERS.find((s) => s.id === id);

export const EMOJI = ('😀 😁 😂 🤣 😊 😍 😘 😎 🤩 🥳 😇 🙂 😉 😜 🤪 🤔 🤗 😮 😢 😭 😡 🥺 😴 🤐 😬 🙄 😅 😆 '
  + '👍 👎 👏 🙌 🙏 🤝 ✌️ 👋 💪 👌 🤞 ☝️ 👀 💯 🔥 ⚡ ⭐ 🌟 ✨ 🎉 🎊 🎁 🏆 🥇 👑 💰 🪙 🎮 🏃 🚀 '
  + '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 ✅ ❌ ❓ ❗ 💤 ⏰ 🌙 ☀️ 🌈 ☔ ❄️ 🍉 🍎 🍞 🍚 🍵 🍦 🍰 ⚽ 🏀 🎵 📚 🚇 🚌 🏠').split(' ').filter(Boolean);
