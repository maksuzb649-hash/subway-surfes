// Rasm, video va ovozli xabarlar: siqish (rasm metama'lumotlari — GPS ham — qayta chizishda o'chadi), video muqovasi,
// ovoz yozish (to'lqin chizig'i bilan), omborga yuklash (jarayon foizi bilan) va vaqtinchalik imzolangan havolalar.
import { SUPABASE_URL, SUPABASE_KEY, LIMITS } from './config.js';

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4a: 'audio/mp4', ogg: 'audio/ogg', mp3: 'audio/mpeg', aac: 'audio/aac' };
export const rid = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return [...a].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); };
const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('badFile'))), type, q));

async function bitmap(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* eski brauzer */ }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.decoding = 'async'; img.src = url; await img.decode(); return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

/** Rasm: uzun tomoni ko'pi bilan `max` px, JPEG. GIF animatsiyasi buzilmasligi uchun o'zicha yuboriladi */
export async function prepImage(file, max = LIMITS.imageMax) {
  if (file.type === 'image/gif') {
    if (file.size > LIMITS.imageMB * 1048576) throw Object.assign(new Error('tooBig'), { mb: LIMITS.imageMB });
    const b = await bitmap(file);
    return { blob: file, ext: 'gif', mime: 'image/gif', w: b.width, h: b.height };
  }
  const b = await bitmap(file), s = Math.min(1, max / Math.max(b.width, b.height));
  const w = Math.max(1, Math.round(b.width * s)), h = Math.max(1, Math.round(b.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(b, 0, 0, w, h);
  b.close?.();
  const blob = await toBlob(c, 'image/jpeg', 0.82);
  return { blob, ext: 'jpg', mime: 'image/jpeg', w, h };
}

/** Avatar: markazdan kvadrat, 256 px */
export async function prepAvatar(file) {
  const b = await bitmap(file), n = LIMITS.avatarPx, side = Math.min(b.width, b.height);
  const c = document.createElement('canvas'); c.width = n; c.height = n;
  c.getContext('2d').drawImage(b, (b.width - side) / 2, (b.height - side) / 2, side, side, 0, 0, n, n);
  return toBlob(c, 'image/jpeg', 0.85);
}

/** Video: davomiyligi, o'lchami va muqova rasmi (birinchi soniyadan) */
export function prepVideo(file) {
  return new Promise((res, rej) => {
    if (file.size > LIMITS.videoMB * 1048576) { rej(Object.assign(new Error('tooBig'), { mb: LIMITS.videoMB })); return; }
    const ext = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[file.type] || (/\.(mp4|webm|mov)$/i.exec(file.name)?.[1] || '').toLowerCase();
    if (!ext) { rej(new Error('badFile')); return; }
    const v = document.createElement('video'), url = URL.createObjectURL(file); let done = false;
    const fail = (e) => { if (!done) { done = true; URL.revokeObjectURL(url); rej(e); } };
    v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url;
    v.onloadedmetadata = () => {
      if (!(v.duration > 0) || v.duration > LIMITS.videoSec + 0.5) { fail(Object.assign(new Error('tooLong'), { sec: LIMITS.videoSec })); return; }
      v.currentTime = Math.min(1, v.duration / 3);
    };
    v.onseeked = async () => {
      try {
        const s = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(v.videoWidth * s)); c.height = Math.max(1, Math.round(v.videoHeight * s));
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        const thumb = await toBlob(c, 'image/jpeg', 0.7);
        done = true; URL.revokeObjectURL(url);
        res({ blob: file, ext, mime: MIME[ext], w: v.videoWidth, h: v.videoHeight, dur: Math.round(v.duration * 10) / 10, thumb });
      } catch (e) { fail(e); }
    };
    v.onerror = () => fail(new Error('badFile'));
    setTimeout(() => fail(new Error('badFile')), 20000);
  });
}

/** Ovozli xabar yozish: start() → stop() natijasi { blob, ext, mime, dur, peaks } */
export class Recorder {
  static supported() { return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder); }
  async start(onTick, onLimit) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
    this.rec = new MediaRecorder(this.stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
    this.chunks = []; this.levels = []; this.rec.ondataavailable = (e) => { if (e.data?.size) this.chunks.push(e.data); };
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.ac = new AC();
      this.an = this.ac.createAnalyser(); this.an.fftSize = 512; this.ac.createMediaStreamSource(this.stream).connect(this.an);
    } catch { this.an = null; }
    this.t0 = performance.now(); this.rec.start(250);
    const buf = new Uint8Array(512);
    this.iv = setInterval(() => {
      let peak = 0;
      if (this.an) { this.an.getByteTimeDomainData(buf); for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i] - 128)); }
      this.levels.push(peak); const sec = (performance.now() - this.t0) / 1000;
      onTick?.(sec, peak / 128);
      if (sec >= LIMITS.voiceSec) onLimit?.();
    }, 100);
  }
  get seconds() { return this.t0 ? (performance.now() - this.t0) / 1000 : 0; }
  release() { clearInterval(this.iv); this.stream?.getTracks().forEach((t) => t.stop()); this.ac?.close?.().catch(() => {}); }
  stop() {
    return new Promise((res, rej) => {
      if (!this.rec) { rej(new Error('noRec')); return; }
      const dur = Math.round(this.seconds * 10) / 10;
      this.rec.onstop = () => {
        this.release();
        const mime = (this.rec.mimeType || 'audio/webm').split(';')[0], ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(this.chunks, { type: mime });
        // 40 ta ustun: 0..100
        const L = this.levels, n = 40, peaks = [];
        for (let i = 0; i < n; i++) { const a = Math.floor(i * L.length / n), b = Math.max(a + 1, Math.floor((i + 1) * L.length / n)); let m = 0; for (let j = a; j < b && j < L.length; j++) m = Math.max(m, L[j]); peaks.push(Math.min(100, Math.round(m / 128 * 140))); }
        res({ blob, ext, mime, dur, peaks });
      };
      try { this.rec.stop(); } catch (e) { this.release(); rej(e); }
    });
  }
  cancel() { try { this.rec.onstop = null; this.rec.stop(); } catch { /* allaqachon to'xtagan */ } this.release(); }
}

/** Omborga yuklash (XHR — jarayon foizini ko'rsatish uchun). bucket: 'chat-media' | 'avatars' */
export function uploadBlob(token, bucket, path, blob, mime, onProgress, upsert = false) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`);
    x.setRequestHeader('Authorization', `Bearer ${token}`); x.setRequestHeader('apikey', SUPABASE_KEY); x.setRequestHeader('x-upsert', upsert ? 'true' : 'false');
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? res(path) : rej(new Error(x.status === 413 ? 'tooBig' : x.status === 403 || x.status === 400 ? 'bad_media' : `upload_${x.status}`)));
    x.onerror = () => rej(new Error('network')); x.ontimeout = () => rej(new Error('network')); x.timeout = 180000;
    // supabase-js bilan bir xil: multipart, fayl turi blob ichida
    const fd = new FormData(), typed = blob.type === mime || !mime ? blob : new Blob([blob], { type: mime });
    fd.append('cacheControl', '31536000'); fd.append('', typed, path.split('/').pop());
    x.send(fd);
  });
}
export const mediaPath = (conv, uid, ext) => `conv/${conv}/${uid}/${rid()}.${ext}`;

/** Imzolangan havolalar: bir vaqtdagi so'rovlar bitta chaqiruvga yig'iladi, 50 daqiqa saqlanadi */
export class Signer {
  constructor(online) { this.o = online; this.cache = new Map(); this.wait = new Map(); this.t = 0; }
  get(path) {
    if (!path) return Promise.resolve(null);
    const c = this.cache.get(path); if (c && c.exp > Date.now()) return Promise.resolve(c.url);
    if (!this.wait.has(path)) { let r; const p = new Promise((ok) => { r = ok; }); this.wait.set(path, { p, r }); }
    clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 25);
    return this.wait.get(path).p;
  }
  async flush() {
    const batch = [...this.wait.entries()]; this.wait.clear(); if (!batch.length) return;
    let data = [];
    try { const r = await this.o.sb.storage.from('chat-media').createSignedUrls(batch.map(([p]) => p), 3600); data = r.data || []; } catch { /* tarmoq */ }
    const byPath = new Map(data.filter((d) => d?.signedUrl).map((d) => [d.path, d.signedUrl]));
    for (const [p, { r }] of batch) { const url = byPath.get(p) || null; if (url) this.cache.set(p, { url, exp: Date.now() + 3000e3 }); r(url); }
  }
}
export const mimeOf = (ext) => MIME[ext] || 'application/octet-stream';
