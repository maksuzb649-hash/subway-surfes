// Uch til: o'zbekcha, inglizcha, ruscha. Interfeysdagi hamma matn shu yerda.
// Sahifadagi elementlar data-t="kalit" (matn) va data-t-aria="kalit" (ekran o'quvchi uchun nom) bilan belgilanadi.
// O'yin dunyosidagi yozuvlar (darvoza, do'kon peshlavhalari) Toshkentdagidek o'zbekcha qoladi.

import { MORE } from './i18n2.js';
import { ECON } from './i18n3.js';
import { MULTI } from './i18n4.js';
import { RANKTXT } from './i18n5.js';
export const LANGS = { uz: "O'zbekcha", en: 'English', ru: 'Русский' };

const UZ = {
  'st.beginner': 'Boshlovchi', 'st.normal': 'Oddiy', 'st.advanced': "Ilg'or", 'st.expert': 'Ekspert', 'st.master': 'Usta', 'st.legendary': 'Afsonaviy',
  stageN: '{n}-BOSQICH', stageTip: 'Tezroq, qiyinroq, yangi to\'siqlar!',
  canvas: "Toshkent Runner o'yini", loading: 'Yuklanmoqda…', loadingP: 'Yuklanmoqda… {p}%',
  record: 'Rekord', play: "O'YNASH", heroes: 'QAHRAMONLAR', shop: "DO'KON", settings: 'SOZLAMALAR', records: 'REKORDLAR',
  back: 'Orqaga', prevHero: 'Oldingi qahramon', nextHero: 'Keyingi qahramon',
  selected: 'TANLANGAN', select: 'TANLASH', buy: 'SOTIB OLISH', needCoins: 'Yana {n} tanga kerak',
  powersSub: 'Kuchaytirgichlar', onTrack: "Yo'lda uchraydigan kuchaytirgichlar", itemsSub: 'Buyumlar', full: "TO'LIQ", upgrade: '{name}: darajasini oshirish', buyThing: '{name}: sotib olish',
  price: '{label}, narxi: {n} tanga', itemCount: '{name}: {n} ta', sec: '{v} s', shopBolt: "Masofasi yo'lda belgilanadi: 100 yoki 1000 m. Do'konda sotilmaydi",
  sound: 'Ovoz effektlari', soundVol: 'Ovoz balandligi', music: 'Musiqa', musicVol: 'Musiqa balandligi', lang: 'Til',
  vibrate: 'Tebranish', quality: 'Tasvir sifati', qAuto: 'Avto', qLow: 'Past', qMedium: "O'rta", qHigh: 'Yuqori',
  swipe: 'Surish sezgirligi', fullscreen: "To'liq ekran", fps: "Kadrlar sonini ko'rsatish",
  wipe: "YUTUQLARNI O'CHIRISH", wipeTitle: "Yutuqlar o'chirilsinmi?", wipeText: "Tangalar, qahramonlar, darajalar va rekordlar butunlay o'chadi. Ularni qaytarib bo'lmaydi.",
  wipeYes: "HA, O'CHIRISH", wiped: "Yutuqlar o'chirildi", cancel: 'BEKOR QILISH', about: 'Toshkent Runner {v}. Grafika: Three.js. Shriftlar: Kufam, Rubik.',
  noRecords: "Hali rekord yo'q", noRecordsText: 'Birinchi marta yuguring, natijangiz shu yerda turadi.',
  totalDist: 'Jami masofa', runs: "O'yinlar", totalCoins: 'Jami tanga', bestScore: "Eng ko'p ochko", pts: '{n} ochko',
  pause: 'PAUZA', distance: 'MASOFA', coins: 'TANGALAR', score: 'OCHKO', speed: 'TEZLIK', kmh: 'km/soat', level: '{n}-daraja',
  levelUp: 'TEZLIK {n}!', welcome: 'XUSH KELIBSIZ,', nextStop: 'KEYINGI MANZIL: {r}!', welcomeAria: 'Xush kelibsiz, {r}!',
  fastStart: 'TEZ START!', newRecord: 'YANGI REKORD!', newBestScore: "ENG KO'P OCHKO!", meters: '{n} m', boltLeft: 'CHAQMOQ',
  resume: 'DAVOM ETISH', restart: 'QAYTA BOSHLASH', mainMenu: 'ASOSIY MENYU',
  continueQ: 'DAVOM ETASIZMI?', reviveText: 'Sizda {n} ta yurak bor. Bittasi bilan turgan joyingizdan davom etasiz.', useHeart: 'YURAK ISHLATISH', finish: 'TUGATISH',
  gameOver: "O'YIN TUGADI", best: 'ENG YAXSHI', again: "QAYTA O'YNASH",
  errTitle: "O'yin ochilmadi", reload: 'QAYTA OCHISH', errWebgl: "Brauzeringiz 3D grafikani (WebGL 2) ocholmadi. Chrome brauzerini yangilab, o'yinni qayta oching.",
  errFiles: "O'yin fayllari yuklanmadi. Internet aloqasini tekshirib, qayta oching.", errStart: "O'yinni ishga tushirib bo'lmadi. Sahifani qayta oching.",
  hintSideT: "Chapga yoki o'ngga suring", hintJumpT: 'Sakrash uchun tepaga suring', hintSlideT: 'Sirpanish uchun pastga suring',
  hintSideK: "Chap yoki o'ng strelkani bosing", hintJumpK: 'Sakrash: tepaga strelka', hintSlideK: 'Sirpanish: pastga strelka',
  'p.magnet': 'Magnit', 'p.magnet.note': "Atrofdagi hamma tangani o'ziga tortadi", 'p.magnet.take': 'MAGNIT!',
  'p.shield': 'Qobiq', 'p.shield.note': "Atrofingizda himoya pufagi: bitta to'qnashuvni yutadi", 'p.shield.take': 'QOBIQ!',
  'p.double': '2X', 'p.double.note': 'Ochko va tangalar ikki barobar sanaladi', 'p.double.take': '2X OCHKO!',
  'p.jetpack': 'Jetpak', 'p.jetpack.note': "Poyezdlar ustidan uchirib o'tadi", 'p.jetpack.take': 'JETPAK!',
  'p.lightning': 'Chaqmoq', 'p.lightning.note': "Chaqmoqdek tez yugurasiz, to'siqlar sizni to'xtata olmaydi", 'p.lightning.take': 'CHAQMOQ! {d} m',
  'p.superJump': 'Prujina', 'p.superJump.note': "Ancha baland va uzoq sakraysiz: poyezd tomiga yerdan chiqasiz", 'p.superJump.take': 'PRUJINA!',
  'p.lowGrav': 'Oy', 'p.lowGrav.note': 'Havoda uzoq suzasiz, yumshoq qo\'nasiz', 'p.lowGrav.take': 'OY TORTISHI!',
  'p.slowmo': 'Sekinlik', 'p.slowmo.note': 'Vaqt sekinlashadi: qiyin joylardan oson o\'tasiz', 'p.slowmo.take': 'SEKINLIK!',
  'p.star': 'Yulduz', 'p.star.note': "Daxlsizlik: hamma to'siq uchib ketadi", 'p.star.take': 'YULDUZ!',
  'p.ghost': 'Arvoh', 'p.ghost.note': "To'siqlar orasidan o'tib ketasiz", 'p.ghost.take': 'ARVOH!',
  'p.shrink': 'Kichrayish', 'p.shrink.note': "Bo'yingiz pasayadi: baland to'siqlar tagidan o'tasiz", 'p.shrink.take': 'KICHRAYISH!',
  'p.triple': '3X', 'p.triple.note': 'Ochko uch barobar', 'p.triple.take': '3X OCHKO!',
  'p.quint': '5X', 'p.quint.note': 'Noyob: ochko besh barobar', 'p.quint.take': '5X OCHKO!',
  'p.coinRush': "Tanga yomg'iri", 'p.coinRush.note': 'Har tanga uch barobar sanaladi', 'p.coinRush.take': "TANGA YOMG'IRI!",
  'p.superMagnet': 'Super magnit', 'p.superMagnet.note': 'Uzoqdagi va balanddagi tangalarni ham tortadi', 'p.superMagnet.take': 'SUPER MAGNIT!',
  'p.vacuum': 'Changyutgich', 'p.vacuum.note': "Oldingizdagi hamma tangani o'zi yig'adi", 'p.vacuum.take': 'CHANGYUTGICH!',
  'p.coinTrail': 'Tanga izi', 'p.coinTrail.note': 'Yugurayotgan yo\'lagingizda tangalar paydo bo\'ladi', 'p.coinTrail.take': 'TANGA IZI!',
  'p.autopilot': 'Avtopilot', 'p.autopilot.note': "O'yin o'zi boshqaradi va to'siqlardan himoya qiladi", 'p.autopilot.take': 'AVTOPILOT!',
  'p.coinBomb': 'Tanga portlashi', 'p.coinBomb.note': 'Darhol 40 tanga', 'p.coinBomb.take': '+{n} TANGA!',
  'p.extraLife': 'Yurak', 'p.extraLife.note': "Noyob: zaxirangizga bitta yurak qo'shiladi", 'p.extraLife.take': '+1 YURAK!',
  'p.mystery': 'Sirli quti', 'p.mystery.note': 'Ichidan tasodifiy kuchaytirgich chiqadi', 'p.mystery.take': 'SIRLI QUTI: {g}!',
  'p.scorePack': 'Ochko xaltasi', 'p.scorePack.note': 'Darhol 1000 ochko', 'p.scorePack.take': '+{p} OCHKO!',
  'p.bonusDist': 'Masofa bonusi', 'p.bonusDist.note': "Masofangizga 250 m qo'shiladi", 'p.bonusDist.take': '+{m} m!',
  'p.clearPath': "Bo'ron", 'p.clearPath.note': "Oldingizdagi 90 m dagi hamma to'siqni supurib tashlaydi", 'p.clearPath.take': "BO'RON!",
  'i.heart': 'Yurak', 'i.heart.note': 'Yiqilsangiz, turgan joyingizdan davom etasiz', 'i.boost': 'Tez start', 'i.boost.note': "Keyingi o'yin jetpakda uchib boshlanadi",
  'h.bola': "Do'ppi kiygan, sport kiyimli toshkentlik bola", 'h.jasur': "Chorsu ko'chalarining eng chaqqon yuguruvchisi", 'h.nilufar': "Atlas ko'ylak kiygan, shamoldan tez qiz",
  'h.sardor': 'Mahalla jamoasining futbolchisi', 'h.polvon': 'Kurash ustasi: baquvvat, lekin yengil yuguradi', 'h.zuhra': 'Yulduzlarga uchishni orzu qilgan fazogir', 'h.temirjon': 'Koshinkor ustalar yasagan robot',
};

const EN = {
  'st.beginner': 'Beginner', 'st.normal': 'Normal', 'st.advanced': 'Advanced', 'st.expert': 'Expert', 'st.master': 'Master', 'st.legendary': 'Legendary',
  stageN: 'STAGE {n}', stageTip: 'Faster, harder, new obstacles!',
  canvas: 'Toshkent Runner game', loading: 'Loading…', loadingP: 'Loading… {p}%',
  record: 'Best', play: 'PLAY', heroes: 'CHARACTERS', shop: 'SHOP', settings: 'SETTINGS', records: 'RECORDS',
  back: 'Back', prevHero: 'Previous character', nextHero: 'Next character',
  selected: 'SELECTED', select: 'SELECT', buy: 'BUY', needCoins: 'You need {n} more coins',
  powersSub: 'Power-ups', onTrack: 'Power-ups found on the track', itemsSub: 'Items', full: 'MAX', upgrade: 'Upgrade {name}', buyThing: 'Buy {name}',
  price: '{label}, price: {n} coins', itemCount: '{name}: {n}', sec: '{v} s', shopBolt: 'Its distance is set on the track: 100 or 1000 m. Not sold in the shop',
  sound: 'Sound effects', soundVol: 'Sound volume', music: 'Music', musicVol: 'Music volume', lang: 'Language',
  vibrate: 'Vibration', quality: 'Graphics quality', qAuto: 'Auto', qLow: 'Low', qMedium: 'Medium', qHigh: 'High',
  swipe: 'Swipe sensitivity', fullscreen: 'Full screen', fps: 'Show FPS',
  wipe: 'RESET PROGRESS', wipeTitle: 'Reset all progress?', wipeText: 'Coins, characters, upgrades and records will be deleted for good. This cannot be undone.',
  wipeYes: 'YES, RESET', wiped: 'Progress reset', cancel: 'CANCEL', about: 'Toshkent Runner {v}. Graphics: Three.js. Fonts: Kufam, Rubik.',
  noRecords: 'No records yet', noRecordsText: 'Go for your first run and your result will appear here.',
  totalDist: 'Total distance', runs: 'Runs', totalCoins: 'Total coins', bestScore: 'Best score', pts: '{n} pts',
  pause: 'PAUSE', distance: 'DISTANCE', coins: 'COINS', score: 'SCORE', speed: 'SPEED', kmh: 'km/h', level: 'Level {n}',
  levelUp: 'SPEED {n}!', welcome: 'WELCOME TO', nextStop: 'NEXT STOP: {r}!', welcomeAria: 'Welcome to {r}!',
  fastStart: 'FAST START!', newRecord: 'NEW RECORD!', newBestScore: 'NEW BEST SCORE!', meters: '{n} m', boltLeft: 'LIGHTNING',
  resume: 'RESUME', restart: 'RESTART', mainMenu: 'MAIN MENU',
  continueQ: 'CONTINUE?', reviveText: 'Hearts left: {n}. Use one to keep running from where you fell.', useHeart: 'USE A HEART', finish: 'FINISH',
  gameOver: 'GAME OVER', best: 'BEST', again: 'PLAY AGAIN',
  errTitle: 'The game could not start', reload: 'RELOAD', errWebgl: 'Your browser could not start 3D graphics (WebGL 2). Update Chrome and open the game again.',
  errFiles: 'The game files did not load. Check your internet connection and open the game again.', errStart: 'The game could not start. Reload the page.',
  hintSideT: 'Swipe left or right', hintJumpT: 'Swipe up to jump', hintSlideT: 'Swipe down to slide',
  hintSideK: 'Press the left or right arrow', hintJumpK: 'Jump: up arrow', hintSlideK: 'Slide: down arrow',
  'p.magnet': 'Magnet', 'p.magnet.note': 'Pulls in every coin around you', 'p.magnet.take': 'MAGNET!',
  'p.shield': 'Shield', 'p.shield.note': 'A protective bubble that absorbs one crash', 'p.shield.take': 'SHIELD!',
  'p.double': '2X', 'p.double.note': 'Double score and double coins', 'p.double.take': '2X SCORE!',
  'p.jetpack': 'Jetpack', 'p.jetpack.note': 'Flies you over the trains', 'p.jetpack.take': 'JETPACK!',
  'p.lightning': 'Lightning', 'p.lightning.note': 'Run as fast as lightning: no obstacle can stop you', 'p.lightning.take': 'LIGHTNING! {d} m',
  'p.superJump': 'Spring', 'p.superJump.note': 'Much higher and longer jumps: reach train roofs from the ground', 'p.superJump.take': 'SPRING!',
  'p.lowGrav': 'Moon', 'p.lowGrav.note': 'Float longer in the air and land softly', 'p.lowGrav.take': 'MOON GRAVITY!',
  'p.slowmo': 'Slow motion', 'p.slowmo.note': 'Time slows down: tricky spots get easier', 'p.slowmo.take': 'SLOW MOTION!',
  'p.star': 'Star', 'p.star.note': 'Invincible: every obstacle flies away', 'p.star.take': 'STAR!',
  'p.ghost': 'Ghost', 'p.ghost.note': 'Run straight through obstacles', 'p.ghost.take': 'GHOST!',
  'p.shrink': 'Shrink', 'p.shrink.note': 'You become small: pass under high obstacles', 'p.shrink.take': 'SHRINK!',
  'p.triple': '3X', 'p.triple.note': 'Triple score', 'p.triple.take': '3X SCORE!',
  'p.quint': '5X', 'p.quint.note': 'Rare: five times the score', 'p.quint.take': '5X SCORE!',
  'p.coinRush': 'Coin rain', 'p.coinRush.note': 'Every coin counts three times', 'p.coinRush.take': 'COIN RAIN!',
  'p.superMagnet': 'Super magnet', 'p.superMagnet.note': 'Pulls in far and high coins too', 'p.superMagnet.take': 'SUPER MAGNET!',
  'p.vacuum': 'Vacuum', 'p.vacuum.note': 'Collects every coin ahead of you automatically', 'p.vacuum.take': 'VACUUM!',
  'p.coinTrail': 'Coin trail', 'p.coinTrail.note': 'Coins appear in the lane you are running in', 'p.coinTrail.take': 'COIN TRAIL!',
  'p.autopilot': 'Autopilot', 'p.autopilot.note': 'The game steers for you and keeps you safe', 'p.autopilot.take': 'AUTOPILOT!',
  'p.coinBomb': 'Coin blast', 'p.coinBomb.note': '40 coins at once', 'p.coinBomb.take': '+{n} COINS!',
  'p.extraLife': 'Heart', 'p.extraLife.note': 'Rare: adds one heart to your stock', 'p.extraLife.take': '+1 HEART!',
  'p.mystery': 'Mystery box', 'p.mystery.note': 'Contains a random power-up', 'p.mystery.take': 'MYSTERY BOX: {g}!',
  'p.scorePack': 'Score bag', 'p.scorePack.note': '1000 points at once', 'p.scorePack.take': '+{p} POINTS!',
  'p.bonusDist': 'Distance bonus', 'p.bonusDist.note': 'Adds 250 m to your distance', 'p.bonusDist.take': '+{m} m!',
  'p.clearPath': 'Storm', 'p.clearPath.note': 'Sweeps away every obstacle in the next 90 m', 'p.clearPath.take': 'STORM!',
  'i.heart': 'Heart', 'i.heart.note': 'If you crash, keep running from the same spot', 'i.boost': 'Fast start', 'i.boost.note': 'Your next run starts flying on a jetpack',
  'h.bola': 'A Tashkent kid in a doppi and a tracksuit', 'h.jasur': 'The quickest runner in the streets of Chorsu', 'h.nilufar': 'A girl in an atlas dress, faster than the wind',
  'h.sardor': 'Striker of the neighbourhood football team', 'h.polvon': 'A kurash champion: strong, yet light on his feet', 'h.zuhra': 'A cosmonaut who dreams of the stars', 'h.temirjon': 'A robot built by master tile makers',
};

const RU = {
  'st.beginner': 'Новичок', 'st.normal': 'Обычный', 'st.advanced': 'Продвинутый', 'st.expert': 'Эксперт', 'st.master': 'Мастер', 'st.legendary': 'Легендарный',
  stageN: 'ЭТАП {n}', stageTip: 'Быстрее, сложнее, новые препятствия!',
  canvas: 'Игра Toshkent Runner', loading: 'Загрузка…', loadingP: 'Загрузка… {p}%',
  record: 'Рекорд', play: 'ИГРАТЬ', heroes: 'ПЕРСОНАЖИ', shop: 'МАГАЗИН', settings: 'НАСТРОЙКИ', records: 'РЕКОРДЫ',
  back: 'Назад', prevHero: 'Предыдущий персонаж', nextHero: 'Следующий персонаж',
  selected: 'ВЫБРАН', select: 'ВЫБРАТЬ', buy: 'КУПИТЬ', needCoins: 'Не хватает монет: {n}',
  powersSub: 'Усилители', onTrack: 'Усилители на трассе', itemsSub: 'Предметы', full: 'МАКС.', upgrade: 'Улучшить: {name}', buyThing: 'Купить: {name}',
  price: '{label}, цена: {n}', itemCount: '{name}: {n}', sec: '{v} с', shopBolt: 'Дистанция задаётся на трассе: 100 или 1000 м. В магазине не продаётся',
  sound: 'Звуки', soundVol: 'Громкость звуков', music: 'Музыка', musicVol: 'Громкость музыки', lang: 'Язык',
  vibrate: 'Вибрация', quality: 'Качество графики', qAuto: 'Авто', qLow: 'Низкое', qMedium: 'Среднее', qHigh: 'Высокое',
  swipe: 'Чувствительность свайпа', fullscreen: 'Полный экран', fps: 'Показывать FPS',
  wipe: 'СБРОСИТЬ ПРОГРЕСС', wipeTitle: 'Сбросить весь прогресс?', wipeText: 'Монеты, персонажи, улучшения и рекорды будут удалены навсегда. Отменить это нельзя.',
  wipeYes: 'ДА, СБРОСИТЬ', wiped: 'Прогресс сброшен', cancel: 'ОТМЕНА', about: 'Toshkent Runner {v}. Графика: Three.js. Шрифты: Kufam, Rubik.',
  noRecords: 'Рекордов пока нет', noRecordsText: 'Пробегите первый забег, и результат появится здесь.',
  totalDist: 'Всего пройдено', runs: 'Забеги', totalCoins: 'Всего монет', bestScore: 'Лучший счёт', pts: 'Очки: {n}',
  pause: 'ПАУЗА', distance: 'ДИСТАНЦИЯ', coins: 'МОНЕТЫ', score: 'ОЧКИ', speed: 'СКОРОСТЬ', kmh: 'км/ч', level: 'Уровень {n}',
  levelUp: 'СКОРОСТЬ {n}!', welcome: 'ДОБРО ПОЖАЛОВАТЬ В', nextStop: 'ДАЛЕЕ: {r}!', welcomeAria: 'Добро пожаловать в {r}!',
  fastStart: 'БЫСТРЫЙ СТАРТ!', newRecord: 'НОВЫЙ РЕКОРД!', newBestScore: 'ЛУЧШИЙ СЧЁТ!', meters: '{n} м', boltLeft: 'МОЛНИЯ',
  resume: 'ПРОДОЛЖИТЬ', restart: 'ЗАНОВО', mainMenu: 'ГЛАВНОЕ МЕНЮ',
  continueQ: 'ПРОДОЛЖИТЬ?', reviveText: 'Сердец: {n}. Потратьте одно, чтобы бежать дальше с того же места.', useHeart: 'ИСПОЛЬЗОВАТЬ СЕРДЦЕ', finish: 'ЗАВЕРШИТЬ',
  gameOver: 'ИГРА ОКОНЧЕНА', best: 'ЛУЧШИЙ', again: 'ИГРАТЬ СНОВА',
  errTitle: 'Не удалось запустить игру', reload: 'ПЕРЕЗАГРУЗИТЬ', errWebgl: 'Браузер не смог включить 3D-графику (WebGL 2). Обновите Chrome и откройте игру снова.',
  errFiles: 'Файлы игры не загрузились. Проверьте подключение к интернету и откройте игру снова.', errStart: 'Не удалось запустить игру. Перезагрузите страницу.',
  hintSideT: 'Проведите влево или вправо', hintJumpT: 'Проведите вверх, чтобы прыгнуть', hintSlideT: 'Проведите вниз, чтобы проскользнуть',
  hintSideK: 'Нажмите стрелку влево или вправо', hintJumpK: 'Прыжок: стрелка вверх', hintSlideK: 'Подкат: стрелка вниз',
  'p.magnet': 'Магнит', 'p.magnet.note': 'Притягивает все монеты вокруг', 'p.magnet.take': 'МАГНИТ!',
  'p.shield': 'Щит', 'p.shield.note': 'Защитный пузырь, который выдерживает одно столкновение', 'p.shield.take': 'ЩИТ!',
  'p.double': '2X', 'p.double.note': 'Двойные очки и двойные монеты', 'p.double.take': '2X ОЧКИ!',
  'p.jetpack': 'Джетпак', 'p.jetpack.note': 'Переносит над поездами', 'p.jetpack.take': 'ДЖЕТПАК!',
  'p.lightning': 'Молния', 'p.lightning.note': 'Бег со скоростью молнии: никакие препятствия не остановят', 'p.lightning.take': 'МОЛНИЯ! {d} м',
  'p.superJump': 'Пружина', 'p.superJump.note': 'Прыжки выше и дальше: на крышу поезда прямо с земли', 'p.superJump.take': 'ПРУЖИНА!',
  'p.lowGrav': 'Луна', 'p.lowGrav.note': 'Долго паришь в воздухе и мягко приземляешься', 'p.lowGrav.take': 'ЛУННАЯ ГРАВИТАЦИЯ!',
  'p.slowmo': 'Замедление', 'p.slowmo.note': 'Время замедляется: сложные места проходить легче', 'p.slowmo.take': 'ЗАМЕДЛЕНИЕ!',
  'p.star': 'Звезда', 'p.star.note': 'Неуязвимость: все препятствия разлетаются', 'p.star.take': 'ЗВЕЗДА!',
  'p.ghost': 'Призрак', 'p.ghost.note': 'Проходишь сквозь препятствия', 'p.ghost.take': 'ПРИЗРАК!',
  'p.shrink': 'Уменьшение', 'p.shrink.note': 'Становишься маленьким: проходишь под высокими препятствиями', 'p.shrink.take': 'УМЕНЬШЕНИЕ!',
  'p.triple': '3X', 'p.triple.note': 'Тройные очки', 'p.triple.take': '3X ОЧКИ!',
  'p.quint': '5X', 'p.quint.note': 'Редкий: очки в пять раз больше', 'p.quint.take': '5X ОЧКИ!',
  'p.coinRush': 'Монетный дождь', 'p.coinRush.note': 'Каждая монета считается за три', 'p.coinRush.take': 'МОНЕТНЫЙ ДОЖДЬ!',
  'p.superMagnet': 'Супермагнит', 'p.superMagnet.note': 'Притягивает даже далёкие и высокие монеты', 'p.superMagnet.take': 'СУПЕРМАГНИТ!',
  'p.vacuum': 'Пылесос', 'p.vacuum.note': 'Сам собирает все монеты впереди', 'p.vacuum.take': 'ПЫЛЕСОС!',
  'p.coinTrail': 'Монетный след', 'p.coinTrail.note': 'Монеты появляются на твоей полосе', 'p.coinTrail.take': 'МОНЕТНЫЙ СЛЕД!',
  'p.autopilot': 'Автопилот', 'p.autopilot.note': 'Игра управляет сама и защищает от препятствий', 'p.autopilot.take': 'АВТОПИЛОТ!',
  'p.coinBomb': 'Монетный взрыв', 'p.coinBomb.note': 'Сразу 40 монет', 'p.coinBomb.take': '+{n} МОНЕТ!',
  'p.extraLife': 'Сердце', 'p.extraLife.note': 'Редкое: одно сердце в запас', 'p.extraLife.take': '+1 СЕРДЦЕ!',
  'p.mystery': 'Таинственный ящик', 'p.mystery.note': 'Внутри случайный усилитель', 'p.mystery.take': 'ЯЩИК: {g}!',
  'p.scorePack': 'Мешок очков', 'p.scorePack.note': 'Сразу 1000 очков', 'p.scorePack.take': '+{p} ОЧКОВ!',
  'p.bonusDist': 'Бонус дистанции', 'p.bonusDist.note': 'Добавляет 250 м к дистанции', 'p.bonusDist.take': '+{m} м!',
  'p.clearPath': 'Буря', 'p.clearPath.note': 'Сметает все препятствия на 90 м вперёд', 'p.clearPath.take': 'БУРЯ!',
  'i.heart': 'Сердце', 'i.heart.note': 'После падения бег продолжается с того же места', 'i.boost': 'Быстрый старт', 'i.boost.note': 'Следующий забег начнётся в полёте на джетпаке',
  'h.bola': 'Ташкентский мальчишка в тюбетейке и спортивном костюме', 'h.jasur': 'Самый быстрый бегун на улицах Чорсу', 'h.nilufar': 'Девушка в атласном платье, быстрее ветра',
  'h.sardor': 'Нападающий футбольной команды махалли', 'h.polvon': 'Мастер кураша: сильный, но лёгкий на ногу', 'h.zuhra': 'Космонавт, мечтающая о звёздах', 'h.temirjon': 'Робот, созданный мастерами изразцов',
};

Object.assign(UZ, MORE.uz, ECON.uz, MULTI.uz, RANKTXT.uz); Object.assign(EN, MORE.en, ECON.en, MULTI.en, RANKTXT.en); Object.assign(RU, MORE.ru, ECON.ru, MULTI.ru, RANKTXT.ru);
const DICT = { uz: UZ, en: EN, ru: RU };

// Viloyatlar: nomi, qisqa tavsif; rus tilida "добро пожаловать в ..." uchun tushum kelishigi (acc)
const REGIONS = {
  samarqand:   { uz: ['Samarqand', 'Registon va moviy gumbazlar'], en: ['Samarkand', 'Registan and the blue domes'], ru: ['Самарканд', 'Регистан и голубые купола'] },
  buxoro:      { uz: ['Buxoro', 'Minorai Kalon va qadimiy toqlar'], en: ['Bukhara', 'Kalyan Minaret and the old trading domes'], ru: ['Бухара', 'Минарет Калян и старинные купола', 'Бухару'] },
  xorazm:      { uz: ['Xorazm', "Ichan qal'a devorlari"], en: ['Khorezm', 'The walls of Itchan Kala'], ru: ['Хорезм', 'Стены Ичан-Калы'] },
  fargona:     { uz: ["Farg'ona", "Atlas va bog'lar vodiysi"], en: ['Fergana', 'Valley of silk and gardens'], ru: ['Фергана', 'Долина атласа и садов', 'Фергану'] },
  andijon:     { uz: ['Andijon', 'Gavjum bozorlar va mahallalar'], en: ['Andijan', 'Busy bazaars and neighbourhoods'], ru: ['Андижан', 'Шумные базары и махалли'] },
  namangan:    { uz: ['Namangan', 'Gullar shahri'], en: ['Namangan', 'The city of flowers'], ru: ['Наманган', 'Город цветов'] },
  toshkent:    { uz: ['Toshkent', 'Poytaxt: metro va yangi shahar'], en: ['Tashkent', 'The capital: metro and the new city'], ru: ['Ташкент', 'Столица: метро и новый город'] },
  jizzax:      { uz: ['Jizzax', "Zomin tog'lari va archazorlar"], en: ['Jizzakh', 'Zaamin mountains and juniper forests'], ru: ['Джизак', 'Горы Заамина и арчовые леса'] },
  navoiy:      { uz: ['Navoiy', 'Qizilqum va Raboti Malik'], en: ['Navoi', 'Kyzylkum desert and Rabati Malik'], ru: ['Навои', 'Кызылкум и Рабати-Малик'] },
  qashqadaryo: { uz: ['Qashqadaryo', 'Shahrisabz va Oqsaroy'], en: ['Kashkadarya', 'Shahrisabz and Ak-Saray'], ru: ['Кашкадарья', 'Шахрисабз и Ак-Сарай', 'Кашкадарью'] },
  surxondaryo: { uz: ['Surxondaryo', "Boysun tog' qishloqlari"], en: ['Surkhandarya', 'Mountain villages of Boysun'], ru: ['Сурхандарья', 'Горные кишлаки Байсуна', 'Сурхандарью'] },
  sirdaryo:    { uz: ['Sirdaryo', "Daryo bo'yi va paxta dalalari"], en: ['Syrdarya', 'Riverbanks and cotton fields'], ru: ['Сырдарья', 'Берега реки и хлопковые поля', 'Сырдарью'] },
};
const HERO_NAMES = { ru: { bola: 'Бола', jasur: 'Джасур', nilufar: 'Нилуфар', sardor: 'Сардор', polvon: 'Полвон', zuhra: 'Зухра', temirjon: 'Темиржон' } };
const MONTHS = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};

let cur = 'uz';
const listeners = new Set();
export const lang = () => cur;

/** Matn: t('needCoins', { n: 120 }) */
export function t(key, vars) {
  let s = DICT[cur][key] ?? UZ[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}

/** Viloyat matnlari: name, up (katta harflarda), tag, acc (banner uchun: "добро пожаловать в БУХАРУ") */
export function region(key) {
  const r = REGIONS[key]?.[cur] || REGIONS[key]?.uz; if (!r) return null;
  return { name: r[0], up: r[0].toUpperCase(), tag: r[1], acc: (r[2] || r[0]).toUpperCase(), accName: r[2] || r[0] };
}
export const heroName = (h) => HERO_NAMES[cur]?.[h.id] ?? h.name;
/** Faqat o'zbekcha (admin paneli o'yin tili qanday bo'lmasin o'zbekcha) */
export function tuz(key, vars) { let s = UZ[key] ?? key; if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? '')); return s; }
export const heroNameUz = (h) => HERO_NAMES.uz?.[h.id] ?? h.name;
export const heroNote = (h) => t(`h.${h.id}`);
export function date(ts) {
  const d = new Date(ts); if (!ts || Number.isNaN(d.getTime())) return '';
  const m = MONTHS[cur][d.getMonth()];
  return cur === 'uz' ? `${d.getDate()}-${m}, ${d.getFullYear()}` : `${d.getDate()} ${m} ${d.getFullYear()}`;
}

/** Sahifadagi belgilangan matnlarni joriy tilga almashtiradi */
export function applyDom(root = document) {
  for (const e of root.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of root.querySelectorAll('[data-t-aria]')) e.setAttribute('aria-label', t(e.dataset.tAria));
}

export function setLang(l) {
  cur = DICT[l] ? l : 'uz';
  document.documentElement.lang = cur;
  applyDom();
  for (const f of listeners) f(cur);
}
export const onLang = (f) => { listeners.add(f); return () => listeners.delete(f); };
