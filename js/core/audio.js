// Ovoz va musiqa: hech qanday audio fayl yo'q, hammasi WebAudio bilan shu yerda yasaladi.
// Musiqa — doira usuli va dutor ohangidagi original kuy.

const { random, max, min } = Math;
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

export class Audio {
  constructor(settings) {
    this.s = settings;           // { sound: 0..1, music: 0..1, soundOn, musicOn, vibrate: bool }
    this.ctx = null; this.combo = 0; this.comboT = 0; this.mode = 'menu'; this.music = null;
  }

  /** Brauzer ovozga faqat ekranga birinchi tegishdan keyin ruxsat beradi */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.hidden) this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx;
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.out.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.out);
    this.mus = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.mus.connect(this.lp); this.lp.connect(this.out);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; this.noiseBuf = n;
    this.volumes();
    c.resume?.().catch(() => {});
    renderSong(c.sampleRate).then((b) => { if (!b || !this.ctx) return; this.song = b; this.startMusic(); }).catch(() => {});
  }

  /** Effektlar va musiqaning haqiqiy balandligi: o'chirilgan bo'lsa 0 */
  get sfxVol() { return this.s.soundOn === false ? 0 : this.s.sound; }
  get musVol() { return this.s.musicOn === false ? 0 : this.s.music; }

  volumes() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(this.sfxVol * 0.9, t, 0.02);
    this.mus.gain.setTargetAtTime(this.musVol * ({ menu: 0.42, play: 0.6, pause: 0.22, over: 0.3 }[this.mode] ?? 0.5), t, 0.12);
    this.lp.frequency.setTargetAtTime({ menu: 2600, play: 17000, pause: 650, over: 900 }[this.mode] ?? 17000, t, 0.15);
  }

  startMusic() {
    if (!this.song || this.music) return;
    const n = this.ctx.createBufferSource(); n.buffer = this.song; n.loop = true; n.connect(this.mus); n.start(); this.music = n;
  }

  setMode(m) { this.mode = m; this.volumes(); if (m !== 'play') this.jet(false); if (this.music && m !== 'over') this.rate(1); }
  rate(r) { if (this.music) this.music.playbackRate.setTargetAtTime(r, this.ctx.currentTime, 0.4); }
  /** Yugurish tezlashgan sari kuy ham jadallashadi */
  tempo(k) { if (this.music && Math.abs(k - (this._k || 0)) > 0.04) { this._k = k; this.rate(1 + 0.1 * k); } }
  suspend(on) { this.hidden = on; if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }

  // ---------- Asboblar ----------
  tone(f0, f1, dur, { type = 'sine', vol = 0.3, at = 0, attack = 0.004, curve } = {}) {
    if (!this.ctx || this.sfxVol <= 0) return; const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(max(1, f1), t + (curve || dur));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, { f0 = 1200, f1 = f0, q = 0.8, vol = 0.3, at = 0, type = 'bandpass', attack = 0.004 } = {}) {
    if (!this.ctx || this.sfxVol <= 0) return; const c = this.ctx, t = c.currentTime + at;
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noiseBuf; n.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(this.sfx); n.start(t, random() * 0.8); n.stop(t + dur + 0.02);
  }
  buzz(p) { if (this.s.vibrate) try { navigator.vibrate?.(p); } catch { /* qurilma tebranishni bilmaydi */ } }

  // ---------- O'yin ovozlari ----------
  coin() {
    if (!this.ctx) return; const t = this.ctx.currentTime; this.combo = t - this.comboT < 0.45 ? min(this.combo + 1, 14) : 0; this.comboT = t;
    const scale = [0, 2, 3, 5, 7, 9, 10], n = 81 + scale[this.combo % 7] + 12 * Math.floor(this.combo / 7), f = midi(n);
    this.tone(f, f, 0.09, { type: 'triangle', vol: 0.16 }); this.tone(f * 1.5, f * 1.5, 0.2, { type: 'sine', vol: 0.14, at: 0.045 });
  }
  play(name) {
    switch (name) {
      case 'jump': this.tone(260, 620, 0.2, { type: 'triangle', vol: 0.2 }); this.noise(0.2, { f0: 700, f1: 2600, vol: 0.12 }); break;
      case 'slide': this.noise(0.42, { f0: 2400, f1: 420, vol: 0.24, q: 0.6, attack: 0.02 }); break;
      case 'dive': this.tone(700, 200, 0.16, { type: 'triangle', vol: 0.14 }); break;
      case 'land': this.tone(150, 62, 0.14, { vol: 0.3 }); this.noise(0.09, { f0: 500, f1: 200, vol: 0.16, type: 'lowpass' }); break;
      case 'lane': this.noise(0.15, { f0: 900, f1: 2300, vol: 0.13, q: 1.1, attack: 0.02 }); break;
      case 'step': this.noise(0.045, { f0: 380 + random() * 160, f1: 200, vol: 0.05, type: 'lowpass' }); break;
      case 'bump': this.tone(210, 70, 0.22, { type: 'square', vol: 0.17 }); this.noise(0.2, { f0: 1900, f1: 500, vol: 0.32, q: 2.5 }); this.buzz(60); break;
      case 'crash': this.tone(150, 34, 0.75, { vol: 0.6 }); this.noise(0.6, { f0: 2600, f1: 140, vol: 0.55, type: 'lowpass' }); this.noise(0.18, { f0: 3200, f1: 1400, vol: 0.3, q: 3 }); [67, 63, 58, 51].forEach((n, i) => this.tone(midi(n), midi(n), 0.26, { type: 'triangle', vol: 0.2, at: 0.3 + i * 0.13 })); this.buzz([90, 40, 160]); break;
      case 'power': [69, 72, 76, 81, 84].forEach((n, i) => this.tone(midi(n), midi(n), 0.22, { type: 'triangle', vol: 0.18, at: i * 0.05 })); this.noise(0.4, { f0: 900, f1: 7000, vol: 0.09, attack: 0.1 }); this.buzz(30); break;
      case 'double': [72, 76, 79, 84, 88].forEach((n, i) => this.tone(midi(n), midi(n) * 1.01, 0.2, { type: 'square', vol: 0.07, at: i * 0.045 })); [84, 88].forEach((n, i) => this.tone(midi(n), midi(n), 0.35, { type: 'triangle', vol: 0.16, at: 0.24 + i * 0.08 })); this.buzz(30); break;
      case 'shieldOn': this.tone(300, 1200, 0.35, { type: 'sine', vol: 0.22, attack: 0.03 }); this.tone(450, 1800, 0.35, { type: 'triangle', vol: 0.08, at: 0.04, attack: 0.03 }); this.noise(0.5, { f0: 2000, f1: 9000, vol: 0.08, attack: 0.15, type: 'highpass' }); [76, 83, 88].forEach((n, i) => this.tone(midi(n), midi(n), 0.4, { type: 'sine', vol: 0.1, at: 0.18 + i * 0.07 })); this.buzz(30); break;
      case 'zap':                                                    // chaqmoq: chirsillash, ko'tariluvchi g'uvillash
        for (let i = 0; i < 6; i++) this.noise(0.05, { f0: 3000 + random() * 4000, f1: 1500, vol: 0.28, q: 4, at: i * 0.035 });
        this.tone(90, 900, 0.5, { type: 'sawtooth', vol: 0.14, attack: 0.02 }); this.tone(180, 1800, 0.45, { type: 'square', vol: 0.05, at: 0.05 });
        this.noise(0.7, { f0: 600, f1: 8000, vol: 0.12, attack: 0.25 }); this.buzz([40, 30, 60]); break;
      case 'zapEnd': this.tone(900, 120, 0.4, { type: 'sawtooth', vol: 0.1 }); this.noise(0.3, { f0: 5000, f1: 400, vol: 0.12 }); break;
      case 'region': [72, 79, 84].forEach((n, i) => this.tone(midi(n), midi(n), 0.34, { type: 'sine', vol: 0.13, at: i * 0.09 })); this.noise(0.5, { f0: 4000, f1: 9000, vol: 0.04, attack: 0.15, type: 'highpass' }); break;
      case 'thunder': this.noise(2.2, { f0: 220, f1: 60, vol: 0.5, type: 'lowpass', attack: 0.05 }); this.tone(48, 36, 1.8, { vol: 0.25, attack: 0.08 }); this.noise(0.25, { f0: 1800, f1: 400, vol: 0.18 }); break;
      case 'double2': this.tone(420, 980, 0.18, { type: 'triangle', vol: 0.16 }); this.noise(0.18, { f0: 1200, f1: 4200, vol: 0.08 }); break;
      case 'perfect': [79, 84, 91].forEach((n, i) => this.tone(midi(n), midi(n), 0.16, { type: 'triangle', vol: 0.12, at: i * 0.05 })); break;
      case 'near': this.noise(0.22, { f0: 3000, f1: 700, vol: 0.14, q: 1.4 }); this.tone(midi(76), midi(83), 0.14, { type: 'triangle', vol: 0.1, at: 0.05 }); break;
      case 'gem': [88, 91, 96].forEach((n, i) => this.tone(midi(n), midi(n), 0.22, { type: 'sine', vol: 0.15, at: i * 0.05 })); this.noise(0.2, { f0: 6000, f1: 9000, vol: 0.06, type: 'highpass' }); break;
      case 'doppi': [72, 76, 79, 84, 88, 91].forEach((n, i) => this.tone(midi(n), midi(n), 0.3, { type: 'triangle', vol: 0.17, at: i * 0.06 })); this.buzz([30, 30, 60]); break;
      case 'eventStart': [67, 72, 76].forEach((n, i) => this.tone(midi(n), midi(n), 0.2, { type: 'square', vol: 0.06, at: i * 0.08 })); this.tone(midi(79), midi(79), 0.4, { type: 'triangle', vol: 0.16, at: 0.24 }); break;
      case 'eventWin': [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => this.tone(midi(n), midi(n), 0.2, { type: 'triangle', vol: 0.17, at: i * 0.07 })); break;
      case 'achieve': [76, 83, 88, 95].forEach((n, i) => this.tone(midi(n), midi(n), 0.32, { type: 'sine', vol: 0.16, at: i * 0.08 })); this.noise(0.3, { f0: 5000, f1: 9000, vol: 0.05, at: 0.2, type: 'highpass' }); break;
      case 'level': [69, 76, 81].forEach((n, i) => this.tone(midi(n), midi(n), 0.18, { type: 'triangle', vol: 0.12, at: i * 0.06 })); this.noise(0.25, { f0: 1500, f1: 6000, vol: 0.06, attack: 0.08 }); break;
      default:
        if (name.startsWith('pw_')) { const d = PW_SOUND[name.slice(3)]; if (d) { d.n.forEach((n, i) => this.tone(midi(n), midi(n + (d.bend || 0)), d.len || 0.2, { type: d.w || 'triangle', vol: d.v || 0.15, at: i * (d.gap || 0.06) })); if (d.noise) this.noise(0.4, { f0: d.noise[0], f1: d.noise[1], vol: 0.1, attack: 0.08 }); this.buzz(30); } }
        break;
      case 'powerEnd': [76, 69].forEach((n, i) => this.tone(midi(n), midi(n), 0.16, { type: 'triangle', vol: 0.14, at: i * 0.09 })); break;
      case 'shieldBreak': [2093, 2637, 3322, 4186].forEach((f, i) => this.tone(f, f * 0.7, 0.4, { vol: 0.09, at: i * 0.025 })); this.noise(0.4, { f0: 6500, f1: 2500, vol: 0.32, type: 'highpass' }); this.buzz(80); break;
      case 'smash': this.noise(0.24, { f0: 1500, f1: 260, vol: 0.4, q: 0.7 }); this.tone(180, 60, 0.2, { type: 'square', vol: 0.12 }); break;
      case 'horn': for (const f of [311, 370, 466]) this.tone(f, f * 0.995, 0.85, { type: 'sawtooth', vol: 0.05, attack: 0.05 }); break;
      case 'hornFast': for (let k = 0; k < 2; k++) for (const f of [523, 659, 784]) this.tone(f, f * 0.99, 0.32, { type: 'sawtooth', vol: 0.05, attack: 0.02, at: k * 0.38 }); break;
      case 'rumble': this.noise(0.9, { f0: 160, f1: 90, vol: 0.22, type: 'lowpass', attack: 0.2 }); this.tone(55, 45, 0.8, { vol: 0.12, attack: 0.2 }); break;
      // harakatlanuvchi to'siqlar ogohlantirishi
      case 'obs_drop': this.tone(1400, 300, 0.7, { type: 'sine', vol: 0.09, attack: 0.05 }); this.tone(90, 40, 0.3, { vol: 0.35, at: 0.72 }); this.noise(0.3, { f0: 600, f1: 150, vol: 0.3, at: 0.72, type: 'lowpass' }); break;
      case 'obs_rise': this.noise(0.6, { f0: 300, f1: 2400, vol: 0.18, q: 1.4, attack: 0.05 }); this.tone(120, 260, 0.55, { type: 'square', vol: 0.05 }); break;
      case 'obs_lower': for (let k = 0; k < 4; k++) this.tone(1180, 1180, 0.16, { type: 'triangle', vol: 0.12, at: k * 0.28 }); break;
      case 'obs_lateral': this.tone(70, 110, 0.9, { type: 'sawtooth', vol: 0.06, attack: 0.1 }); this.noise(0.8, { f0: 400, f1: 700, vol: 0.1, type: 'lowpass', attack: 0.1 }); break;
      case 'obs_rotate': for (let k = 0; k < 5; k++) this.noise(0.08, { f0: 1800, f1: 900, vol: 0.12, q: 2, at: k * 0.12 }); break;
      case 'obs_collapse': for (let k = 0; k < 3; k++) this.tone(400 - k * 60, 200, 0.22, { type: 'square', vol: 0.06, at: k * 0.15 }); this.noise(0.5, { f0: 900, f1: 200, vol: 0.3, at: 0.5, type: 'lowpass' }); break;
      case 'obs_swing': this.noise(0.7, { f0: 300, f1: 1200, vol: 0.16, q: 0.7, attack: 0.3 }); break;
      case 'obs_hover': this.tone(220, 240, 0.9, { type: 'sawtooth', vol: 0.04, attack: 0.1 }); this.tone(330, 350, 0.9, { type: 'sawtooth', vol: 0.03, attack: 0.1 }); break;
      case 'shock': this.tone(240, 40, 0.5, { vol: 0.5 }); this.noise(0.5, { f0: 400, f1: 3200, vol: 0.2, attack: 0.03 }); this.buzz(50); break;
      case 'click': this.tone(520, 760, 0.07, { type: 'triangle', vol: 0.2 }); break;
      case 'back': this.tone(620, 400, 0.08, { type: 'triangle', vol: 0.18 }); break;
      case 'deny': [220, 196].forEach((f, i) => this.tone(f, f, 0.12, { type: 'square', vol: 0.08, at: i * 0.11 })); this.buzz(40); break;
      case 'buy': [76, 81, 85, 88].forEach((n, i) => this.tone(midi(n), midi(n), 0.3, { type: 'triangle', vol: 0.18, at: i * 0.07 })); this.noise(0.2, { f0: 5200, f1: 8000, vol: 0.08, at: 0.05, type: 'highpass' }); break;
      case 'count': this.tone(660, 660, 0.12, { type: 'triangle', vol: 0.24 }); break;
      case 'go': this.tone(990, 990, 0.3, { type: 'triangle', vol: 0.26 }); break;
      case 'mile': [81, 88].forEach((n, i) => this.tone(midi(n), midi(n), 0.24, { type: 'triangle', vol: 0.13, at: i * 0.09 })); break;
      case 'record': [69, 73, 76, 81, 76, 81, 85].forEach((n, i) => this.tone(midi(n), midi(n), 0.26, { type: 'triangle', vol: 0.2, at: i * 0.09 })); this.buzz([30, 40, 30, 40, 80]); break;
    }
  }
  /** Jetpak guvillashi */
  jet(on) {
    if (!this.ctx || !!this.jetN === on) return; const c = this.ctx, t = c.currentTime;
    if (on) { if (this.sfxVol <= 0) return; const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noiseBuf; n.loop = true; f.type = 'lowpass'; f.frequency.value = 620; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.25); n.connect(f); f.connect(g); g.connect(this.sfx); n.start(); this.jetN = { n, g }; }
    else { const { n, g } = this.jetN; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.12); n.stop(t + 0.7); this.jetN = null; }
  }
}

// Har bir yangi kuchaytirgichning o'z ovozi: notalar, to'lqin shakli, sirpanish
const PW_SOUND = {
  superJump: { n: [60, 67, 72, 79], w: 'square', v: 0.08, bend: 5, len: 0.14, gap: 0.05 },
  lowGrav: { n: [79, 76, 72, 79, 84], w: 'sine', v: 0.16, len: 0.35, gap: 0.09 },
  slowmo: { n: [84, 79, 74, 67], w: 'sine', v: 0.16, bend: -2, len: 0.4, gap: 0.12, noise: [2000, 300] },
  star: { n: [72, 76, 79, 84, 88, 91], w: 'square', v: 0.07, len: 0.12, gap: 0.045 },
  ghost: { n: [67, 70, 74, 79], w: 'sine', v: 0.12, bend: 1, len: 0.5, gap: 0.1 },
  shrink: { n: [88, 84, 79, 76, 72], w: 'triangle', v: 0.13, bend: -3, len: 0.12, gap: 0.05 },
  triple: { n: [72, 76, 79, 84, 79, 84], w: 'square', v: 0.07, len: 0.16, gap: 0.05 },
  quint: { n: [72, 76, 79, 84, 88, 91, 96], w: 'square', v: 0.08, len: 0.18, gap: 0.05, noise: [3000, 9000] },
  coinRush: { n: [84, 88, 91, 96], w: 'triangle', v: 0.16, len: 0.18, gap: 0.04 },
  superMagnet: { n: [55, 62, 67, 74], w: 'sawtooth', v: 0.06, bend: 2, len: 0.3, gap: 0.06 },
  vacuum: { n: [48, 55], w: 'sawtooth', v: 0.07, bend: 12, len: 0.6, gap: 0.05, noise: [300, 4000] },
  coinTrail: { n: [81, 83, 85, 86, 88], w: 'triangle', v: 0.13, len: 0.12, gap: 0.05 },
  autopilot: { n: [72, 72, 79, 76], w: 'square', v: 0.06, len: 0.1, gap: 0.09 },
  coinBomb: { n: [43, 84, 88, 91, 96, 100], w: 'triangle', v: 0.16, len: 0.2, gap: 0.03, noise: [1200, 200] },
  extraLife: { n: [69, 73, 76, 81, 85], w: 'triangle', v: 0.17, len: 0.3, gap: 0.08 },
  mystery: { n: [72, 74, 76, 78, 80, 82, 84], w: 'triangle', v: 0.12, len: 0.1, gap: 0.04 },
  scorePack: { n: [76, 80, 83, 88], w: 'square', v: 0.07, len: 0.2, gap: 0.06 },
  bonusDist: { n: [60, 64, 67, 72, 76], w: 'sawtooth', v: 0.06, bend: 2, len: 0.15, gap: 0.04 },
  clearPath: { n: [40, 52, 64], w: 'sawtooth', v: 0.08, bend: 12, len: 0.4, gap: 0.05, noise: [200, 6000] },
};

// ---------- Musiqa ----------

const BPM = 122, BARS = 16, BEAT = 60 / BPM, S16 = BEAT / 4;
const CHORDS = [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59], [57, 60, 64], [55, 59, 62], [53, 57, 60], [57, 60, 64], [57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59], [57, 60, 64], [55, 59, 62], [53, 57, 60], [57, 60, 64]];
const A = [
  [69, 69, 72, 71, 69, 64, 69, 71], [67, 67, 71, 69, 67, 62, 67, 69], [65, 69, 72, 69, 77, 76, 72, 69], [76, 74, 72, 71, 68, 71, 64, 0],
  [72, 72, 76, 74, 72, 69, 72, 74], [71, 71, 74, 72, 71, 67, 71, 72], [69, 72, 77, 76, 74, 71, 67, 71], [69, 0, 76, 0, 81, 0, 69, 0],
];
const NAY = [[[76, 4], [74, 2], [72, 2]], [[74, 4], [72, 2], [71, 2]], [[72, 4], [71, 2], [69, 2]], [[71, 3], [68, 3], [64, 2]], [[76, 4], [77, 2], [76, 2]], [[79, 4], [77, 2], [74, 2]], [[76, 2], [74, 2], [72, 2], [71, 2]], [[69, 8]]];
const DOIRA = 'D.ttD.T.DDttT.tt';

function pluck(rate, note, dur = 0.7, bright = 0.5) {       // Karplus–Strong: tor tovushi
  const f = midi(note), N = Math.round(rate / f), len = Math.floor(rate * dur), out = new Float32Array(len), d = new Float32Array(N);
  let lp = 0; for (let i = 0; i < N; i++) { const w = random() * 2 - 1; lp += (w - lp) * bright; d[i] = lp; }
  let k = 0, prev = 0; for (let i = 0; i < len; i++) { const v = d[k]; out[i] = v * min(1, (len - i) / 800); const y = (v + prev) * 0.4975; prev = v; d[k] = y; k = (k + 1) % N; }
  return out;
}

async function renderSong(rate) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return null;
  const R = min(rate, 32000), loop = BARS * 4 * BEAT, tail = 1.2, c = new OAC(1, Math.ceil((loop + tail) * R), R);
  const master = c.createDynamicsCompressor(); master.threshold.value = -16; master.ratio.value = 4; master.connect(c.destination);
  const nb = c.createBuffer(1, R, R), nd = nb.getChannelData(0); for (let i = 0; i < R; i++) nd[i] = random() * 2 - 1;
  const env = (g, t, v, dur, att = 0.003) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  const osc = (type, f0, f1, t, dur, v, att, dest = master) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6); env(g, t, v, dur, att); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02); return o; };
  const hit = (t, dur, v, type, f, q = 0.8) => { const n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); n.buffer = nb; n.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t, v, dur, 0.002); n.connect(fl); fl.connect(g); g.connect(master); n.start(t, random() * 0.9); n.stop(t + dur + 0.02); };
  const cache = {}, dutar = (note, t, v, dur = 0.7) => { const key = `${note}:${dur}`; if (!cache[key]) { const a = pluck(R, note, dur, 0.55), b = c.createBuffer(1, a.length, R); b.copyToChannel(a, 0); cache[key] = b; } const n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); n.buffer = cache[key]; f.type = 'peaking'; f.frequency.value = 1500; f.gain.value = 5; g.gain.value = v; n.connect(f); f.connect(g); g.connect(master); n.start(t); };
  const soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 850; soft.connect(master);

  for (let b = 0; b < BARS; b++) {
    const t0 = b * 4 * BEAT, ch = CHORDS[b], half = b >= 8;
    for (let i = 0; i < 16; i++) {                                              // Doira
      const t = t0 + i * S16 + (i % 2 ? 0.006 : 0), k = DOIRA[i];
      if (k === 'D') { osc('sine', 150, 74, t, 0.26, 0.5); hit(t, 0.03, 0.1, 'lowpass', 900); }
      if (k === 'T') { hit(t, 0.085, 0.34, 'bandpass', 2100, 1.1); osc('triangle', 420, 330, t, 0.07, 0.15); }
      if (k === 't') hit(t, 0.05, 0.13, 'bandpass', 2900, 1.3);
      if (i % 4 === 2) hit(t, 0.05, 0.055, 'highpass', 8200);                    // shaqildoq halqalar
    }
    if (b % 4 === 3) for (let i = 12; i < 16; i++) hit(t0 + i * S16, 0.07, 0.16 + (i - 12) * 0.05, 'bandpass', 1900 + (i - 12) * 260, 1.2);
    for (let q = 0; q < 4; q++) osc('sine', 118, 46, t0 + q * BEAT, 0.2, 0.42);     // zarb
    for (let i = 0; i < 8; i++) { const n = ch[0] - 12 + (i % 4 === 3 ? 12 : i === 6 ? 7 : 0); const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = midi(n - (n > 45 ? 12 : 0)); env(g, t0 + i * BEAT / 2 + (i % 2 ? 0 : 0.0), i % 2 ? 0.26 : 0.15, 0.2, 0.006); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; o.connect(f); f.connect(g); g.connect(master); o.start(t0 + i * BEAT / 2); o.stop(t0 + i * BEAT / 2 + 0.24); }
    for (const n of ch) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = midi(n); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.06, t0 + 0.3); g.gain.setValueAtTime(0.06, t0 + 4 * BEAT - 0.25); g.gain.linearRampToValueAtTime(0.0001, t0 + 4 * BEAT); o.connect(g); g.connect(soft); o.start(t0); o.stop(t0 + 4 * BEAT); }
    if (!half) A[b].forEach((n, i) => { if (!n) return; const t = t0 + i * BEAT / 2; dutar(n, t, 0.42); dutar(n - 12, t + 0.008, 0.16); if (i % 2 === 0) dutar(ch[0], t + 0.012, 0.13); if (i % 4 === 3) dutar(n, t + S16, 0.24, 0.35); });
    else {
      [0, 1, 2, 1, 0, 2, 1, 2].forEach((k, i) => { dutar(ch[k] + 12, t0 + i * BEAT / 2, 0.24); dutar(ch[k] + 12, t0 + i * BEAT / 2 + S16, 0.12, 0.35); });
      let t = t0; for (const [n, l] of NAY[b - 8]) {                             // nay
        const dur = l * BEAT / 2, o = c.createOscillator(), o2 = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), g = c.createGain(), g2 = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(midi(n) * 0.97, t); o.frequency.exponentialRampToValueAtTime(midi(n), t + 0.06); o2.frequency.value = midi(n) * 2; v.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(midi(n) * 0.011, t + min(0.35, dur)); v.connect(vg); vg.connect(o.frequency); g2.gain.value = 0.16;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.05); g.gain.setValueAtTime(0.18, t + dur - 0.08); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master); for (const x of [o, o2, v]) { x.start(t); x.stop(t + dur + 0.02); } hit(t, 0.12, 0.03, 'bandpass', midi(n) * 2, 3); t += dur;
      }
    }
  }
  const raw = await c.startRendering(), src = raw.getChannelData(0), n = Math.round(loop * R);
  const out = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: R }), d = out.getChannelData(0);
  d.set(src.subarray(0, n)); for (let i = n; i < src.length; i++) d[i - n] += src[i];        // oxiri boshiga silliq ulanadi
  let pk = 0; for (let i = 0; i < n; i++) pk = max(pk, Math.abs(d[i])); if (pk > 0) for (let i = 0; i < n; i++) d[i] *= 0.92 / pk;
  return out;
}

