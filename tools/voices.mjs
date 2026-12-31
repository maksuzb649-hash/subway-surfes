// Aholi ovozlarini tayyorlash: ElevenLabs uchun matnlar va yuklab olingan umumiy fayllarni alohida gaplarga bo'lish.
//
//   node tools/voices.mjs prompts            — har guruh uchun ElevenLabs matni, ovozi va belgilar soni
//   node tools/voices.mjs split <papka>      — <papka>/<guruh>.mp3 fayllarini gaplarga bo'lib, assets/NPC_VOICES/ ga yozadi
//                                              (ffmpeg kerak); oxirida manifest.json yangilanadi
//
// Bir guruh — bitta ovoz; gaplar orasida [pause] turadi, bo'lishda shu sukunatlar qidiriladi.

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LINES, WELCOME, VOICE_DIR } from '../js/logic/voices.js';

/** Ovozlar (ElevenLabs kutubxonasidagi o'zbekcha ovozlar) va har guruh oldidagi teg */
export const GROUPS = [
  { id: 'bobo-a', voice: '9TwIsobDB8LwfbmaVTlt', voiceName: 'Farruh Ibragimov', tag: '[elderly voice] [warmly]', each: '[elderly voice]', lines: ['bobo-01', 'bobo-02', 'bobo-03', 'bobo-04', 'bobo-05'] },
  { id: 'bobo-b', voice: 'nXdUXfIGcAbTyJ2kC04t', voiceName: 'Abror', tag: '[elderly voice] [warmly]', each: '[elderly voice]', lines: ['bobo-06', 'bobo-07', 'bobo-08', 'bobo-09', 'bobo-10'] },
  { id: 'buvi-a', voice: 'dQR1p9Ft6NUixxE7xn1l', voiceName: 'Dilzoda', tag: '[elderly voice] [warmly]', each: '[elderly voice]', lines: ['buvi-01', 'buvi-02', 'buvi-03', 'buvi-04', 'buvi-05'] },
  { id: 'buvi-b', voice: 'Znb7CeSYbTJwksl1vVJz', voiceName: 'Guli', tag: '[elderly voice] [warmly]', each: '[elderly voice]', lines: ['buvi-06', 'buvi-07', 'buvi-08', 'buvi-09', 'buvi-10'] },
  { id: 'yigit-a', voice: 'Kz6UDyR5y4EIw63Wvtas', voiceName: 'Shahzod', tag: '[excited]', lines: ['yigit-01', 'yigit-02', 'yigit-03', 'yigit-04', 'yigit-05'] },
  { id: 'yigit-b', voice: 'CBeZJ4EnTnrJmhtlMCNC', voiceName: 'Sodiqjon', tag: '[happy]', lines: ['yigit-06', 'yigit-07', 'yigit-08', 'yigit-09', 'yigit-10'] },
  { id: 'qiz-a', voice: 'Znb7CeSYbTJwksl1vVJz', voiceName: 'Guli', tag: '[happy]', lines: ['qiz-01', 'qiz-02', 'qiz-03', 'qiz-04', 'qiz-05'] },
  { id: 'qiz-b', voice: 'dQR1p9Ft6NUixxE7xn1l', voiceName: 'Dilzoda', tag: '[excited]', lines: ['qiz-06', 'qiz-07', 'qiz-08', 'qiz-09', 'qiz-10'] },
  { id: 'bola-a', voice: 'Znb7CeSYbTJwksl1vVJz', voiceName: 'Guli', tag: '[childlike voice] [excited]', each: '[childlike voice]', lines: ['bola-01', 'bola-02', 'bola-03', 'bola-04', 'bola-05'] },
  { id: 'bola-b', voice: 'dQR1p9Ft6NUixxE7xn1l', voiceName: 'Dilzoda', tag: '[childlike voice] [excited]', each: '[childlike voice]', lines: ['bola-06', 'bola-07', 'bola-08', 'bola-09', 'bola-10'] },
  { id: 'dehqon', voice: 'RaNVfTYq3HYeFPLng6XN', voiceName: "mirzaev o'zbek", tag: '[warmly]', lines: LINES.filter((l) => l.role === 'dehqon').map((l) => l.id) },
  { id: 'dokon', voice: 'BvU4zSojYIQElGEUzxTw', voiceName: 'Pahlavon Mirzayev', tag: '[warmly]', lines: LINES.filter((l) => l.role === 'dokon').map((l) => l.id) },
  { id: 'sotuvchi', voice: 'xYNr7ASOv9x4zO9QtMy8', voiceName: 'Akmal - Reels and Shorts', tag: '[shouting]', lines: LINES.filter((l) => l.role === 'sotuvchi').map((l) => l.id) },
  { id: 'quruvchi', voice: 'bDJQcOh7Vzvk2j8eRgfy', voiceName: 'Farrukh', tag: '', lines: LINES.filter((l) => l.role === 'quruvchi').map((l) => l.id) },
  { id: 'qishloq', voice: 'IluxroSWBqNzncj4b13Q', voiceName: 'Xurshid John', tag: '[warmly]', lines: LINES.filter((l) => l.role === 'qishloq').map((l) => l.id) },
  { id: 'shahar', voice: 'SH7UDtqTNoER2PkENSQ6', voiceName: 'Nusratullo', tag: '', lines: LINES.filter((l) => l.role === 'shahar').map((l) => l.id) },
];

/** Viloyat salomlari: har biri boshqa ovoz */
export const WELCOME_VOICES = {
  samarqand: ['YY4lM0ZOtdbkftmYYnIQ', 'Abdullox'], buxoro: ['b63rH61Ny1LpEnqZDAql', 'Abadjon'], xorazm: ['cfWx14ZbaEUT4BjIA5tH', 'Mirjalol'],
  fargona: ['dQR1p9Ft6NUixxE7xn1l', 'Dilzoda'], andijon: ['Ylbe36Z5KbFjBDEAnXRR', 'Nodir'], namangan: ['Znb7CeSYbTJwksl1vVJz', 'Guli'],
  toshkent: ['mTxt5JXLmTu461tUrTvK', 'BAXODIR'], jizzax: ['AEQaBDmO9Yc9cZZjYgvW', 'Umarbek'], navoiy: ['tQBN3grEhnGrrqn0n2Rw', 'Samariddin Siroj'],
  qashqadaryo: ['YLpRHzXiynpFVbph1aWm', 'Azizbek'], surxondaryo: ['fytsqG6MLzC2aCSw7MLa', 'Asilbek'], sirdaryo: ['lfURk3CpW1Pit4p2rQoL', 'Akmal (calm)'],
};

const text = (id) => LINES.find((l) => l.id === id).text;
export function prompt(g) {
  const parts = g.lines.map((id, i) => (i && g.each ? `${g.each} ` : '') + text(id));
  return `${g.tag ? `${g.tag} ` : ''}${parts.join(' [pause] ')}`;
}
export const welcomePrompt = (key) => `[warmly] ${WELCOME[key]}`;

function prompts() {
  let total = 0;
  for (const g of GROUPS) { const p = prompt(g); total += p.length; console.log(`${g.id}\t${g.voiceName}\t${p.length}\t${p}`); }
  for (const k of Object.keys(WELCOME)) { const p = welcomePrompt(k); total += p.length; console.log(`viloyat-${k}\t${WELCOME_VOICES[k][1]}\t${p.length}\t${p}`); }
  console.log(`jami belgilar: ${total}`);
}

/** Sukunatlarni topadi: [{start, end}] (soniya) */
function silences(file, noise = -38, min = 0.32) {
  // silencedetect natijasini ffmpeg stderr'ga yozadi
  return spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=${noise}dB:d=${min}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
}
function parseSil(log) {
  const s = []; let st = null;
  for (const line of log.split('\n')) {
    const a = line.match(/silence_start: ([\d.]+)/); if (a) st = +a[1];
    const b = line.match(/silence_end: ([\d.]+)/); if (b && st !== null) { s.push({ start: st, end: +b[1] }); st = null; }
  }
  return s;
}
const duration = (file) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();

/** Bitta parchani kesib, ovoz balandligini tenglashtirib, telefon uchun yengil mono MP3 qiladi */
function cut(src, from, to, dst) {
  execFileSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(Math.max(0, from)), '-to', String(to), '-i', src,
    '-af', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.01',
    '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', dst]);
}

function split(dir) {
  mkdirSync(join(VOICE_DIR, 'aholi'), { recursive: true }); mkdirSync(join(VOICE_DIR, 'viloyat'), { recursive: true });
  for (const g of GROUPS) {
    const src = join(dir, `${g.id}.mp3`); if (!existsSync(src)) { console.log(`yo'q: ${src}`); continue; }
    const n = g.lines.length, D = duration(src);
    // eng uzun n-1 ta sukunat — gaplar chegarasi
    let sil = parseSil(silences(src)).filter((s) => s.start > 0.2 && s.end < D - 0.1);
    if (sil.length < n - 1) sil = parseSil(silences(src, -34, 0.22)).filter((s) => s.start > 0.2 && s.end < D - 0.1);
    if (sil.length < n - 1) { console.log(`DIQQAT ${g.id}: ${n} gap, lekin ${sil.length} sukunat topildi — qo'lda tekshiring`); continue; }
    const cuts = sil.sort((a, b) => (b.end - b.start) - (a.end - a.start)).slice(0, n - 1).sort((a, b) => a.start - b.start);
    let from = 0;
    g.lines.forEach((id, i) => {
      const to = i < n - 1 ? (cuts[i].start + cuts[i].end) / 2 : D;
      cut(src, from, to, join(VOICE_DIR, 'aholi', `${id}.mp3`)); from = to;
    });
    console.log(`${g.id}: ${n} gap`);
  }
  for (const k of Object.keys(WELCOME)) {
    const src = join(dir, `viloyat-${k}.mp3`); if (!existsSync(src)) { console.log(`yo'q: ${src}`); continue; }
    cut(src, 0, duration(src), join(VOICE_DIR, 'viloyat', `${k}.mp3`)); console.log(`viloyat-${k}`);
  }
  manifest();
}

/** Bor fayllar ro'yxati — o'yin faqat shularni o'ynaydi */
export function manifest() {
  const files = [];
  for (const sub of ['aholi', 'viloyat']) {
    const d = join(VOICE_DIR, sub); if (!existsSync(d)) continue;
    for (const f of readdirSync(d).sort()) if (f.endsWith('.mp3')) files.push(`${VOICE_DIR}/${sub}/${f}`);
  }
  writeFileSync(join(VOICE_DIR, 'manifest.json'), `${JSON.stringify({ files }, null, 1)}\n`);
  console.log(`manifest: ${files.length} fayl`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'prompts') prompts();
else if (cmd === 'split' && arg) split(arg);
else if (cmd === 'manifest') manifest();
else if (cmd) console.log('ishlatish: node tools/voices.mjs prompts | split <papka> | manifest');
