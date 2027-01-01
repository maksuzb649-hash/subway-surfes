import { PHYS, BOOST_TIME, clamp, lerp } from '../config.js';
import { Run } from '../logic/run.js';
import { U } from '../render/materials.js';
import { powerText, fmt, POWER_ICON } from '../ui/text.js';
import { t, setLang, lang } from '../ui/i18n.js';
import { weatherFor, shownAs } from '../logic/events.js';
import { summary, finishRun, liveDone, liveAch, syncDaily, MISSIONS, missionGoal, dailyGoal } from '../logic/progress.js';
import { missionText, ACH_ICON } from '../ui/progressUI.js';
import { Voices } from './voices.js';
import { runBonus, ECONOMY, applyGame } from '../logic/economy.js';
import { runMods } from '../logic/boosts.js';
import { SKIN_ID, SHIELD_STYLE } from '../render/premiumGear.js';
import { welcomeFile } from '../logic/voices.js';
import { CLASSIC_SRC } from '../render/world.js';
import { MULTI_SRC } from '../multi/render/fx.js';
import { recordMulti } from '../multi/stats.js';
import { worldName } from '../multi/ui.js';


const TOUCH = () => matchMedia('(pointer: coarse)').matches;
// kuchaytirgich xabarlarining rangi (o'yindagi nuri bilan bir xil)
const POWER_COL = { double: '#ff6b80', shield: '#5fd6ff', lightning: '#ffe27a', magnet: '#ff8a80', jetpack: '#6ff0d8', superJump: '#6ee04f', lowGrav: '#fff2b0', slowmo: '#8fd8ff', star: '#ffe27a', ghost: '#e6f0ff', shrink: '#ff7ad6', triple: '#c58bff', quint: '#ff5a5f', coinRush: '#ffd84a', superMagnet: '#ffd84a', vacuum: '#3fe0d6', coinTrail: '#ffd84a', autopilot: '#9fe3ff', coinBomb: '#ffb35c', extraLife: '#ff6b73', mystery: '#b48cff', scorePack: '#ffd84a', bonusDist: '#6ee04f', clearPath: '#4fc3f7' };
const MAX_REVIVES = 3;

/** O'yin holatlari va hamma qismlarni birlashtiruvchi markaz */
export class Game {
  constructor(parts) {
    Object.assign(this, parts);                   // stage, scenery, track, hero, effects, rig, save, audio, ui, input, material
    this.state = 'loading'; this.from = 'menu'; this.run = null; this.t = 0; this.timer = 0; this.yaw = Math.PI; this.heroY = 0; this.stepPhase = 0;
    this.perf = { list: [], good: 0, prev: 0, lock: false }; this.fpsT = 0; this.fpsN = 0; this.greetT = 2.5; this.act = null;
    this.level = 'medium';
    // aholi ovozlari: bitta kalit hammasini boshqaradi; fayllar topilsa sozlamalarda kalit ko'rinadi
    this.voices = new Voices(this.audio, () => this.save.data.settings); this.voices.onready = () => this.ui.voicesReady?.();
    this.ui.voicesAvail = () => this.voices.ready;
  }

  /** Ekran o'lchami yoki oyna almashganda qahramon turadigan joyni qayta hisoblaydi */
  layout() { this.frames = { menu: this.ui.frame('menu'), heroes: this.ui.frame('heroes'), look: this.ui.frame('look') }; this.ui.notifier?.layout(); }

  // ---------- Holatlar ----------

  freshRun() { const d = this.save.data; this.run = new Run({ mods: runMods(d), tutorial: !d.tutorial, best: d.best, region: this.startRegion || 0, multi: this.multi || null }); this.snap = true; this.revives = 0; this.heroY = 0; this.hintI = 0; this.dead = 0; this.weather?.reset(); syncDaily(d.prog, Date.now()); this.seenM = new Set(); this.liveT = 0; }

  menu(snap) {
    if (this.multi) { this.leaveMulti().then(() => this.menu(snap)); return; }
    this.voices.pause(); this.applyPending(); this.freshRun(); this.state = 'menu'; this.input.enabled = false; this.yaw = Math.PI; this.act = null; this.greetT = 1.6;
    this.hero.setHero(this.save.data.hero);
    this.ui.show('menu'); this.audio.setMode('menu'); this.wake(false);
    this.layout(); if (snap) this.camera(0, true); else this.rig.gy = 0;
  }

  // ---------- MULTIDUNYO ----------

  /**
   * MULTIDUNYO ga kirish: tanlangan dunyo (yoki AVTOSAYOHAT — 1-dunyodan) yuklanish ekrani ortida to'liq yasaladi,
   * shaderlari oldindan tayyorlanadi, keyin o'yin boshlanadi. step(p) — yuklanish foizi (0..1).
   */
  async enterMulti(cfg, step) {
    this.multi = { world: cfg.world | 0, auto: !!cfg.auto, ...(cfg.sec ? { sec: cfg.sec } : {}) };
    this.scenery.setSource(MULTI_SRC);
    await this.scenery.load(this.multi.world, step);
    this.freshRun();
    this.multiFx?.warm(true); this.stage.renderer.compile(this.stage.scene, this.stage.camera); this.multiFx?.warm(false);
    this.yaw = 0; this.snap = true; this.begin(); this.camera(0, true);
  }
  /** Asosiy o'yinga qaytish: dunyolar xotiradan chiqariladi, boshlang'ich viloyat tayyorlanadi */
  async leaveMulti(step) {
    this.multi = null; this.multiFx?.hide();
    this.scenery.setSource(CLASSIC_SRC);
    const show = this.ui.busy?.(true);
    await this.scenery.load(this.startRegion || 0, step || (async () => { await new Promise((r) => setTimeout(r)); }));
    if (show) this.ui.busy(false);
  }

  /** O'YNASH: menyudagi sahna to'g'ridan-to'g'ri o'yinga ulanadi */
  play() {
    if (this.state !== 'menu') this.freshRun();
    if (this.state !== 'menu') { this.yaw = 0; }
    this.begin();
  }
  restart() { this.applyPending(); this.freshRun(); this.yaw = 0; this.begin(); this.camera(0, true); }

  begin() {
    const s = this.save;
    this.audio.unlock(); this.goFull(); this.wake(true);
    this.hero.setHero(s.data.hero); this.state = 'play'; this.input.enabled = true; this.input.last = null; this.ease = 0.35;
    this.ui.hudReset(); this.ui.show('hud'); this.ui.hud(this.run); this.audio.setMode('play'); this.audio.play('go');
    this.ui.notifier.layout();
    if (this.multi) this.ui.world?.(this.run.regions.key(this.run.region), 'welcome', this.run.region); else this.ui.region(this.run.regions.key(this.run.region), 'welcome', this.run.region);
    this.voices.reset(); if (!this.multi) this.voices.welcome(this.run.regions.key(this.run.region), this.run.region, 0.9);
    if (s.data.tutorial && s.useItem('boost')) { this.run.startJet(BOOST_TIME); this.ui.notify('fast', { text: t('fastStart'), icon: 'jetpack', color: '#6ff0d8' }); this.audio.play('power'); }
    this.mark();
  }

  pause() {
    if (this.state !== 'play' && this.state !== 'count') return;
    this.state = 'pause'; this.voices.pause(); this.input.enabled = false; this.ui.count(''); this.ui.pauseSum(this.run); this.ui.show('pause'); this.audio.setMode('pause'); this.wake(false);
  }
  resume() { this.state = 'count'; this.countT = 0; this.countN = 4; this.ui.show('hud'); this.input.enabled = true; this.wake(true); }

  open(name) {
    if (this.state !== name && name !== 'admin') this.from = this.state;
    if (this.state === 'look' && name !== 'look') this.endLook();
    this.state = name; this.ui.show(name); if (name === 'heroes' || name === 'look') this.layout();
    this.mark();
  }
  back() {
    // rank / premium mahsulot sahifasi: kelgan ekraniga qaytadi (ranklar, do'kon yoki premium ko'rish rejimi)
    if (this.state === 'look') { this.endLook(); const to = this.lookFrom || 'ranks'; this.state = to; this.ui.show(to); this.mark(); return; }
    if (this.state === 'premium' && this.rankUI?.previewMode) { this.rankUI.previewMode = false; this.state = 'admin'; this.ui.show('admin'); return; }
    // admin paneli: avval o'zining ichki oynalari yopiladi, keyin sozlamalarga qaytadi
    if (this.state === 'admin') { if (this.adminUI?.back()) return; this.adminUI?.hide(); this.state = 'settings'; this.ui.show('settings'); return; }
    if (this.state === 'settings' && this.from === 'pause') { this.state = 'pause'; this.ui.show('pause'); return; }
    if (this.state === 'heroes') this.hero.setHero(this.save.data.hero);
    this.state = 'menu'; this.act = null; this.ui.show('menu');
  }

  preview(id) { this.hero.setHero(id); this.act = { mode: 'wave', t: 1.2 }; }
  heroPicked(id, isNew) { this.hero.setHero(id); this.act = { mode: 'cheer', t: isNew ? 1.8 : 1.0 }; if (isNew) this.effects.confetti(0, 0.4, 0, 70); }

  finish() {
    this.voices.pause(); const r = this.run, d = this.save.data, done = d.tutorial || r.s > 200, now = Date.now();
    const res = this.save.finish(r.distance, r.coins, now, r.points); d.tutorial = done;
    // missiyalar, kunlik sinov, yutuqlar va tajriba: mukofot tangalari shu yerda qo'shiladi
    const M = r.mods, xp0 = d.prog.xp, gains = finishRun(d.prog, summary(r), now, d.hero, M.xpPct); d.coins += gains.coins;
    // iqtisod: tadbir, obuna va kuchaytirish (qobiliyat + rank) ko'paytmasi (tangalar), javohirlardan va kunlik sinovdan olmos
    const bonus = runBonus(Math.floor(r.coins), r.stats.gems || 0, d.sub, now, M.coinPct);
    gains.bonus = bonus; gains.diamonds = bonus.diamonds + (gains.daily ? ECONOMY.dailyDiamonds : 0);
    const mr = recordMulti(d.multi, r);                  // MULTIDUNYO: dunyo rekordi, ko'rilgan dunyolar
    gains.world = r.mode === 'multi' && M.world > 0 ? M.world * mr.worlds : 0;      // rank bonusi: har bir dunyo uchun tanga
    this.save.reward(bonus.coins + gains.world, gains.diamonds);
    gains.ranks = this.save.checkRanks();                // yangi ochilgan ranklar (mukofoti shu yerda qo'shiladi)
    this.save.write(); if (gains.ranks.length) setTimeout(() => this.onRanks?.(gains.ranks), 900);
    this.state = 'over'; this.ui.over(r.distance, r.coins, r.points, d.best, res, gains, xp0);
    const ow = document.getElementById('overWorld');
    if (ow) { ow.hidden = r.mode !== 'multi'; if (r.mode === 'multi') ow.querySelector('span').textContent = r.multi.auto ? t('overWorlds', { n: mr.worlds }) : t('overWorld', { w: worldName(r.regions.key(0)) }); }
    if (r.mode === 'multi' && mr.newBest) { const rb = document.getElementById('overRecord'); rb.hidden = false; rb.textContent = t('newRecord'); } this.audio.setMode('over'); this.wake(false);
    if (gains.ach.length || gains.levels.length) setTimeout(() => this.audio.play('achieve'), 700);
    this.onRun?.({ distance: Math.floor(r.distance), score: Math.floor(r.points), coins: Math.floor(r.coins), diamonds: bonus.diamonds, seconds: Math.round(r.time || 0), region: r.region | 0 });
    if ((res.best && r.distance > 0) || (res.bestScore && r.points > 0)) { this.audio.play('record'); this.effects.confetti(r.player.x, 0.8, -1.4, 90); }
  }

  revive(yes) {
    if (this.state !== 'revive') return;
    // REVIVE qobiliyati + rank: shu ehtimol bilan yurak sarflanmaydi
    const free = yes && this.save.data.items.heart > 0 && Math.random() * 100 < (this.run.mods.revive || 0);
    if (!yes || (!free && !this.save.useItem('heart'))) { this.finish(); return; }
    if (free) this.ui.toast(t('heartKept'), true);
    this.revives++; this.run.revive(); this.dead = 0; this.audio.play('power'); this.resume();
  }

  setting(k) {
    const s = this.save.data.settings;
    if (['sound', 'music', 'soundOn', 'musicOn'].includes(k)) { this.audio.s = s; this.audio.volumes(); }
    if (k === 'lang') setLang(s.lang);
    if (k === 'voices') this.voices.setEnabled(s.voices !== false);
    if (k === 'swipe') this.input.sens = s.swipe;
    if (k === 'fps' && !s.fps) this.ui.fps('');
    if (k === 'quality') this.applyQuality();
  }
  wiped() { this.freshRun(); this.hero.setHero(this.save.data.hero); this.wear(); }
  /** Kiyilgan narsalar: rank kiyimi va yugurish uslubi, bosh kiyim (faqat Bola modelida), premium skin, magnit va qalqon dizayni */
  wear() {
    const d = this.save.data, P = d.prem.on, H = this.hero;
    H.wearOutfit?.(d.rank.outfit, P.style); H.wear?.(d.prog.cos.on.hat);
    H.setSkin?.(SKIN_ID[P.skin] || 0); H.setMagnet?.(P.magnet); this.effects?.shieldStyle?.(SHIELD_STYLE[P.shield] || 0);
    this.portraits?.forget('bola');
  }
  /** Rank yoki premium mahsulot sahifasi: qahramonga vaqtincha kiydirib ko'rsatadi (saqlanganiga tegmaydi) */
  look(spec = {}) {
    const d = this.save.data, P = d.prem.on, H = this.hero; this.lookSpec = spec; this.fxT = 0;
    H.setHero(spec.hero || (spec.bola && this.ui.hasBola !== false ? 'bola' : d.hero));
    H.wearOutfit?.(spec.outfit ?? d.rank.outfit, spec.style ?? P.style); H.wear?.(d.prog.cos.on.hat);
    H.setSkin?.(SKIN_ID[spec.skin ?? P.skin] || 0); H.setMagnet?.(spec.magnet ?? P.magnet); this.effects?.shieldStyle?.(SHIELD_STYLE[spec.shield ?? P.shield] || 0);
    this.act = spec.run ? { mode: 'run', t: 1e9 } : null;
  }
  endLook() { if (!this.lookSpec) return; this.lookSpec = null; this.act = null; this.hero.setHero(this.save.data.hero); this.wear(); }

  // ---------- Sifat ----------

  autoLevel() {
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    if (TOUCH()) return mem <= 3 || cores <= 4 ? 'low' : 'medium';      // telefon: sekinlashsa o'zi pasaytiradi
    return cores >= 6 ? 'high' : 'medium';
  }
  applyQuality(level) {
    const want = this.save.data.settings.quality, lv = level || (want === 'auto' ? this.level : want); this.pending = null;
    this.stage.setQuality(lv); const q = this.stage.quality; document.body.dataset.q = lv;
    this.scenery.setMaterial(q.pbr ? this.worldStd : this.world); this.scenery.setShadows(q.envShadow); this.scenery.detail = q.detail; this.multiFx?.setMaterial(q.pbr ? this.worldStd : this.world);
    this.effects.amount = q.particles; this.people.setQuality(q); this.ambient.amount = q.particles; if (this.weather) this.weather.q = q.particles;
    this.track.setShiny(this.stage.quality.shiny ? this.shiny : this.world); this.perf = { list: [], good: 0, prev: 0, lock: false };
  }
  applyPending() { if (this.pending) { this.level = this.pending; this.applyQuality(); } applyGame(); }

  /**
   * Kadrlar sekinlashsa: avval aniqlik ozgina pasaytiriladi; bu yordam bermasa (protsessor yoki ekran 30 Gs bilan cheklangan),
   * aniqlik darhol to'liq tiklanadi. Juda sekin bo'lsa, keyingi o'yindan yengilroq daraja (soya, PBR, odamlar) olinadi — aniqlik emas.
   * O'lchov o'rtacha emas, mediana: viloyat yuklanishi yoki shader tayyorlanishidagi bir martalik sakrashlar hisobga kirmaydi.
   */
  monitor(ms) {
    if (this.save.data.settings.fps) { this.fpsN++; this.fpsT += ms; if (this.fpsT > 500) { const i = this.stage.renderer.info.render; this.ui.fps(`${Math.round(this.fpsN * 1000 / this.fpsT)} FPS`); this.fpsInfo = `${i.calls} / ${i.triangles}`; this.fpsN = this.fpsT = 0; } }
    if (this.save.data.settings.quality !== 'auto' || this.state !== 'play' || ms > 250) return;
    const p = this.perf;
    if (p.lock || this.run.time < 2.5 || this.scenery.busy) { p.list.length = 0; return; }
    p.list.push(ms); if (p.list.length < 90) return;
    const med = p.list.sort((a, b) => a - b)[45]; p.list.length = 0;
    const st = this.stage, lower = () => { if (this.level !== 'low') this.pending = this.level === 'high' ? 'medium' : 'low'; };
    if (med > 21) {                                                   // ~48 FPS dan past
      if (p.prev && med > p.prev * 0.93) { p.lock = true; st.setScale(1); if (med > 38) lower(); return; }
      if (st.scale > 0.9) { p.prev = med; st.setScale(st.scale - 0.075); } else { p.lock = true; if (this.level !== 'low') { st.setScale(1); lower(); } }
    } else { p.prev = 0; if (med < 18 && st.scale < 1 && ++p.good >= 3) { p.good = 0; st.setScale(st.scale + 0.05); } }
  }

  // ---------- Qurilma ----------

  goFull() { if (TOUCH() && document.fullscreenEnabled && !document.fullscreenElement && !this.noFull) this.fullscreen(true); }
  async fullscreen(on) {
    try { if (on) { this.noFull = false; await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } else { this.noFull = true; await document.exitFullscreen(); } } catch { /* brauzer ruxsat bermadi: oddiy oynada davom etadi */ }
  }
  async wake(on) { try { if (on) this.lock ??= await navigator.wakeLock?.request('screen'); else { await this.lock?.release(); this.lock = null; } } catch { this.lock = null; } }
  /** Telefonning "orqaga" tugmasi o'yindan chiqarib yubormasin */
  mark() { try { if (!history.state?.tr) history.pushState({ tr: 1 }, ''); } catch { /* muhim emas */ } }
  deviceBack() {
    const s = this.state;
    if (this.ui.confirming) this.ui.closeConfirm();
    else if (this.ui.liveModal?.() || this.adminLogin?.close()) { /* menyudagi xabar/reklama oynasi yoki admin kirish oynasi yopildi */ }
    else if (s === 'play' || s === 'count') this.pause();
    else if (s === 'pause') this.resume();
    else if (s === 'revive') this.finish();
    else if (s === 'over') this.menu(true);
    else if (s !== 'menu' && s !== 'dying' && s !== 'loading') this.back();
    if (this.state !== 'menu') this.mark();
  }
  hidden(h) { if (h) this.pause(); this.audio.suspend(h); }

  key(e) {
    const c = e.code, f = e.target;
    // matn maydonida (admin paneli, parol) yozilayotgan harflar o'yin tugmalari bo'lib ishlamaydi
    if (f && (f.tagName === 'INPUT' || f.tagName === 'TEXTAREA' || f.isContentEditable) && c !== 'Escape') return;
    if (this.ui.confirming) { if (c === 'Escape') this.ui.closeConfirm(); return; }
    if (c === 'Escape' && (this.ui.liveModal?.() || this.adminLogin?.close())) return;
    if (c === 'Escape' || c === 'KeyP') { if (this.state === 'play' || this.state === 'count') this.pause(); else if (this.state === 'pause') this.resume(); else if (!['menu', 'over', 'revive', 'dying', 'loading'].includes(this.state)) this.back(); }
    if (this.state === 'heroes' && !e.repeat) { if (c === 'ArrowLeft') this.ui.heroMove(-1); if (c === 'ArrowRight') this.ui.heroMove(1); }
    if ((c === 'Enter' || c === 'Space') && !e.repeat && document.activeElement === document.body) { if (this.state === 'menu') this.play(); else if (this.state === 'over') this.restart(); }
  }

  action(a) {
    if (this.state !== 'play') return;
    const h = this.hint(); if (h) { const ok = h.type === 'side' ? a === 'left' || a === 'right' : h.type === a; if (ok) h.done = true; }
    this.run.input(a);
  }

  /** Mashq: hozir ko'rsatilishi kerak bo'lgan maslahat */
  hint() {
    const r = this.run;
    for (const h of r.track.hints) {
      if (h.done || r.s < h.from || r.s >= h.s) continue;
      if (h.type === 'side' && r.player.lane !== 1) { h.done = true; continue; }        // allaqachon yo'lakdan chiqqan
      if (h.type === 'jump' && !r.player.grounded) { h.done = true; continue; }
      if (h.type === 'slide' && r.player.slide > 0) { h.done = true; continue; }
      return h;
    }
    return null;
  }

  // ---------- Har kadr ----------

  frame(ms) {
    this.frameMs = ms;
    const dt = clamp(ms / 1000, 0, 0.05); this.t += dt;
    if (this.state === 'pause' || (this.state === 'settings' && this.from === 'pause')) { this.idle = (this.idle || 0) + 1; if (this.idle % 6 === 0) this.stage.render(); return; }
    const run = this.run; let move = 0;
    if (this.state === 'play' || this.state === 'dying') {
      let k = 1; const h = this.state === 'play' ? this.hint() : null;
      this.ui.hint(h ? h.type : null, TOUCH());
      if (h) { const left = h.s - run.s; if (left < 11) k = clamp((left - 3.2) / 7.8, 0.07, 1); }       // mashqda vaqt sekinlashadi
      const s0 = run.s; run.step(dt * k); move = run.s - s0; this.events(run); this.ui.hud(run, dt);
      // missiya yugurish davomida bajarilsa — darhol xabar (mukofot yakunda beriladi)
      if ((this.liveT -= dt) <= 0 && !run.over) {
        this.liveT = 0.5; const pr = this.save.data.prog, sum = summary(run);
        for (const x of liveDone(pr, sum, this.seenM)) {
          const m = MISSIONS.find((q) => q.id === x.id), daily = x.type === 'daily', goal = daily ? dailyGoal(m) : missionGoal(m, pr.missions.tier);
          this.ui.notify(daily ? 'daily' : 'mission', { key: `${x.type}:${x.id}`, once: true, label: t(daily ? 'dailyDoneT' : 'missionDone'), text: missionText(m, goal), icon: daily ? 'cup' : 'task', gold: true }); this.audio.play('achieve');
        }
        // yutuq shu yugurishda ochilsa — darhol xabar (yutuq va tangalar yakunda beriladi)
        for (const id of liveAch(pr, sum, this.seenM)) { this.ui.notify('ach', { key: `ach:${id}`, once: true, label: t('achLiveL'), text: t(`a.${id}`), sub: t(`a.${id}.d`), icon: ACH_ICON[id] || 'cup', gold: true }); this.audio.play('achieve'); }
      }
      if (run.over && this.state === 'play') { this.state = 'dying'; this.timer = 0; this.input.enabled = false; this.ui.hint(null); this.voices.pause(); }
    }
    this.ui.notifyTick(dt, this.state === 'play' && !this.ui.hintNow);
    if (this.state === 'play' && !this.ui.hintNow && !this.multi) this.voices.update(dt, run.regions.key(run.region), this.people?.near);
    if (this.people) this.people.talking = this.voices.who;        // gapirayotgan odam og'zini ochib gapiradi (Talk)
    if (this.state === 'dying') { this.timer += dt; if (this.timer > 1.25) { const n = this.save.data.items.heart; if (n > 0 && this.revives < MAX_REVIVES && run.s > 60) { this.state = 'revive'; this.timer = 0; this.ui.revive(n); this.audio.setMode('pause'); } else this.finish(); } }
    else if (this.state === 'revive') { this.timer += dt; const k = 1 - this.timer / 6; this.ui.reviveTime(Math.max(0, k)); if (k <= 0) this.finish(); }
    else if (this.state === 'count') { this.countT -= dt; if (this.countT <= 0) { this.countN--; if (this.countN === 0) { this.state = 'play'; this.ui.count(''); this.audio.setMode('play'); this.audio.play('go'); } else { this.ui.count(String(this.countN)); this.audio.play('count'); this.countT = 0.62; } } }
    this.draw(dt, move);
    this.monitor(ms);
  }

  events(run) {
    const E = this.effects, A = this.audio, p = run.player; let skip = null;
    for (const e of run.events) {
      switch (e.type) {
        case 'coin': E.coin(e.pulled ? p.x : e.x, e.pulled ? p.y + 1 : e.y, e.pulled ? 0 : -(e.s - run.s)); A.coin(); this.ui.addPoints(e.points); break;
        case 'jump': if (this.save.data.prem.on.fx) E.fx(this.save.data.prem.on.fx, p.x, p.y, false); A.play('jump'); this.hero.onJump(lerp(PHYS.jumpT0, PHYS.jumpT1, run.diff), p.y > 2 || p.jumps % 5 === 0); E.dust(p.x, p.y, 0.1, 5); break;
        case 'land': if (this.save.data.prem.on.fx && e.impact > 4) E.fx(this.save.data.prem.on.fx, p.x, p.y, true); if (e.impact > 6) { A.play('land'); E.dust(p.x, p.y, 0, 7, 1.2); this.rig.kick(Math.min(0.12, e.impact / 190)); } break;
        case 'slide': A.play('slide'); this.hero.mirror = -this.hero.mirror; break;
        case 'dive': A.play('dive'); break;
        case 'lane': A.play('lane'); break;
        case 'bump': A.play('bump'); this.hero.onBump(e.dir); this.rig.kick(0.32); E.burst(p.x + e.dir * 0.4, p.y + 1, 0, [[1, 0.9, 0.5], [1, 1, 1]], 9, 4); break;
        case 'crash': A.play('crash'); A.setMode('over'); this.rig.kick(0.7); E.crash(p.x, p.y + 1, -0.5); break;
        case 'power': {
          A.play(e.power === 'lightning' ? 'zap' : e.power === 'shield' ? 'shieldOn' : e.power === 'double' ? 'double' : ['magnet', 'jetpack'].includes(e.power) ? 'power' : `pw_${e.power}`);
          const extra = { d: fmt(e.dist || 0), n: fmt(e.n || 0), p: fmt(e.points || 0), m: fmt(e.meters || 0), g: e.got ? powerText(e.got).name : '' };
          // sirli qutidan chiqqan kuchaytirgich alohida xabar bermaydi: quti xabarida nomi bor
          if (skip === e.power) skip = null;
          else {
            const dur = run.powerMax[e.power], sec = dur > 0 && e.power !== 'mystery' ? t('sec', { v: String(Math.round(dur * 10) / 10).replace('.', lang() === 'en' ? '.' : ',') }) : '';
            this.ui.notify('power', { key: `power:${e.power}`, text: t(e.power === 'mystery' && e.got ? 'p.mystery.take' : `p.${e.power}.take`, extra), sub: sec, icon: POWER_ICON[e.power], color: POWER_COL[e.power] });
            if (e.power === 'mystery') skip = e.got;
          }
          if (e.power === 'coinBomb') E.confetti(p.x, p.y + 1, -2, 50);
          E.pickup(e.power, p.x, p.y + 1.1, 0); if (e.power === 'lightning') this.rig.kick(0.18);
          break;
        }
        case 'powerEnd': A.play(e.power === 'lightning' ? 'zapEnd' : 'powerEnd'); if (e.power === 'lightning') E.boltEnd(p.x, this.heroY); break;
        case 'shieldBreak': A.play('shieldBreak'); this.rig.kick(0.4); E.shieldBreak(p.x, p.y + 1); break;
        case 'rankSave': A.play('shieldBreak'); this.rig.kick(0.5); E.shieldBreak(p.x, p.y + 1); E.shock(p.x, 0, 0); this.ui.notify('power', { key: `rankSave:${e.left}`, text: t('rankSaved'), sub: e.left > 0 ? t('rankSavedLeft', { n: e.left }) : '', icon: 'crown', gold: true }); break;
        case 'smash': A.play('smash'); E.smash(e.x, e.y * 0.6 + 0.4, -(e.s - run.s)); if (e.points) this.ui.addPoints(e.points); break;
        case 'level': A.play('level'); this.ui.notify('level', { key: 'level', text: t('levelUp', { n: e.level }), icon: 'bolt', color: '#7fe8ff' }); break;
        case 'bonus': this.ui.addPoints(e.points); break;
        case 'shockwave': A.play('shock'); E.shock(p.x, p.y, 0); this.rig.kick(0.28); break;
        case 'horn': A.play(e.kind !== 'train' ? 'rumble' : e.skin === 'express' ? 'hornFast' : 'horn'); break;
        case 'obsMove': A.play(`obs_${e.beh}`); break;
        case 'life': { const it = this.save.data.items; it.heart = Math.min(9, it.heart + 1); this.save.write(); break; }
        case 'stage': A.play('record'); this.ui.stage(e.stage); break;
        // viloyat almashdi: har safar (shu jumladan ilgari bo'lingan viloyatga qaytganda ham) kelish xabari
        case 'region': A.play('region'); if (run.mode === 'multi') { this.ui.world?.(e.key, 'welcome', e.k); break; } this.ui.region(e.key, 'welcome', e.k); this.voices.welcome(e.key, e.k); break;
        case 'regionNext': if (run.mode === 'multi') { this.ui.world?.(e.key, 'next', e.k); break; } this.ui.region(e.key, 'next', e.k); this.voices.preload(welcomeFile(e.key)); break;
        case 'milestone': this.ui.notify('milestone', { key: 'milestone', text: `${t('meters', { n: fmt(e.m) })}!`, icon: 'flag', color: '#ffd84a' }); A.play('mile'); break;
        case 'record': this.ui.notify('record', { key: 'record', once: true, text: t('newRecord'), icon: 'crown', gold: true }); A.play('record'); E.confetti(p.x, p.y + 0.6, -3, 60); break;
        case 'revive': E.shock(p.x, 0, 0); break;
        // harakat mexanikalari: qisqa javob xabarlari (bir xillari birlashadi: ×2, ochkolar qo'shiladi)
        case 'double': A.play('double2'); this.hero.onDouble(); E.dust(p.x, p.y, 0, 6, 0.8); this.ui.notify('feedback', { key: 'fb:double', text: t('fb.double'), icon: 'superJump', color: '#8dffa8' }); break;
        case 'perfect': A.play('perfect'); this.ui.notify('feedback', { key: 'fb:perfect', text: t('fb.perfect'), points: e.points, icon: 'star', color: '#8dffa8' }); break;
        case 'near': A.play('near'); this.ui.notify('feedback', { key: 'fb:near', text: t('fb.near'), points: e.points, icon: 'bolt', color: '#ffb35c' }); break;
        case 'roof': this.ui.notify('feedback', { key: 'fb:roof', text: t('fb.roof'), icon: 'jetpack', color: '#8ff0e0' }); break;
        case 'pound': E.shock(p.x, p.y, 0); this.rig.kick(0.22); this.ui.notify('feedback', { key: 'fb:pound', text: t('fb.pound'), icon: 'clearPath', color: '#ffb35c' }); break;
        case 'special': A.play(e.kind === 'doppi' ? 'doppi' : 'gem'); E.confetti(p.x, p.y + 1, -1, e.kind === 'doppi' ? 70 : 24); this.ui.notify('feedback', { key: `fb:${e.kind}`, text: t(`fb.${e.kind}`), points: e.coins, icon: e.kind === 'doppi' ? 'hat' : 'star', color: e.kind === 'doppi' ? '#ffd84a' : '#7fe8ff', pri: 40, dur: 1.6 }); break;
        case 'event': A.play('eventStart'); this.ui.event(shownAs(e.id, run.regions.key(run.region)), e.a); break;
        case 'eventEnd': this.ui.eventEnd(e); if (e.ok) { A.play('eventWin'); E.confetti(p.x, p.y + 0.8, -2, 50); } break;
      }
    }
    run.events.length = 0;
  }

  draw(dt, move) {
    const run = this.run, p = run.player, st = this.stage, hero = this.hero, play = ['play', 'dying', 'count', 'revive', 'over'].includes(this.state);
    // Qahramon harakati
    let mode = 'idle', lane = 0;
    if (play) {
      mode = run.over ? 'dead' : p.flying ? 'fly' : p.gliding ? 'glide' : !p.grounded && p.airT > 0.05 ? 'jump' : p.slide > 0 ? 'slide' : 'run';
      if (this.state === 'count') mode = p.flying ? 'fly' : 'run'; if (p.laneT < 1) lane = p.vx * (1 - p.laneT * 0.6);
      this.yaw += (0 - this.yaw) * (1 - Math.exp(-7 * dt));
    } else {
      if (this.act) { mode = this.act.mode; this.act.t -= dt; if (this.act.t <= 0) this.act = null; }
      else if (this.state === 'menu') { this.greetT -= dt; if (this.greetT < 0) { mode = 'greet'; if (this.greetT < -2.2) this.greetT = 6; } }
      // rank/mahsulot sahifasida qahramon sekin aylanadi: kiyimning orqa qismi (qanot, plash) ham ko'rinadi
      const goal = this.state === 'look' ? (Number.isFinite(this.lookSpec?.yaw) ? this.lookSpec.yaw : Math.PI + 0.35 + this.t * 0.5) : Math.PI + (this.state === 'heroes' ? Math.sin(this.t * 0.6) * 0.75 : 0.28 + Math.sin(this.t * 0.4) * 0.12);
      this.yaw += (goal - this.yaw) * (1 - Math.exp(-5 * dt));
    }
    const k = clamp(run.diff, 0, 1), hold = this.state === 'count';
    this.heroY = p.grounded && Math.abs(p.y - this.heroY) < 0.7 ? this.heroY + (p.y - this.heroY) * (1 - Math.exp(-26 * dt)) : p.y;
    const ground = p.grounded ? p.y : Math.min(p.y, p.flying || p.gliding ? 0 : p.support(run.s, p.x, p.y, run.track.obs));
    hero.update(hold ? dt * 0.35 : dt, {
      mode, k, lane, rate: (1.5 + 0.75 * k) * clamp(run.mul, 0.55, 1),
      // Bola animatsiyalari fizikaga bog'langan: tezlik, balandlik, sirg'alish ulushi
      // qadam chastotasi haqiqiy siljishdan: mashqdagi sekinlashuvda oyoqlar ham sekinlashadi, chaqmoqda tezlashadi
      speed: play ? (this.state === 'play' && dt > 0 ? move / dt : run.speed) : this.act?.mode === 'run' ? 10 : 0, bolt: run.bolt > 0,
      y: p.y, vy: p.vy, vy0: Math.sqrt(2 * p.g * PHYS.jumpH), ground, grounded: p.grounded, airT: p.airT, slide: p.slideP,
    });
    hero.group.position.set(p.x, this.heroY, 0); hero.group.rotation.y = this.yaw;
    const LS = this.state === 'look' ? this.lookSpec : null;
    hero.jet.visible = p.flying; hero.magnet.visible = run.power.magnet > 0 || !!LS?.showMagnet;
    const PW = run.power, live = !run.over;
    hero.flash(live && (run.invuln > 0 || PW.star > 0) ? 0.3 * (0.5 + 0.5 * Math.sin(this.t * 26)) : live && PW.ghost > 0 ? 0.35 + 0.15 * Math.sin(this.t * 8) : 0);
    this.small = (this.small ?? 1) + ((PW.shrink > 0 ? 0.55 : 1) - (this.small ?? 1)) * (1 - Math.exp(-8 * dt)); hero.group.scale.setScalar(this.small);
    const slow = PW.slowmo > 0 && this.state === 'play'; if (slow !== this.slowOn) { this.slowOn = slow; document.body.classList.toggle('slowmo', slow); this.audio.rate(slow ? 0.8 : 1); }
    const cos = this.save.data.prog.cos.on;
    if (mode === 'run' && this.state === 'play') { const f = Math.floor(hero.phase / Math.PI); if (f !== this.stepPhase) { this.stepPhase = f; this.audio.play('step'); if (k > 0.1 || f) this.effects.dust(p.x, this.heroY, 0.25, 1, 0.5); if (cos.step) this.effects.step(cos.step, p.x, this.heroY); } }
    if (cos.trail && this.state === 'play' && !run.over) this.effects.trail(cos.trail, p.x, this.heroY, dt, this.t);
    // rank kiyimi aurasi (o'yinda, menyuda va sahifada), sahifada iz va premium effekt namunasi
    const aura = hero.aura; if (aura && ((this.state === 'play' && !run.over) || ['menu', 'heroes', 'look'].includes(this.state))) this.effects.aura(aura, p.x, this.heroY, dt);
    if (LS?.trail) this.effects.trail(LS.trail, p.x, this.heroY, dt, this.t);
    if (LS?.fx) { this.fxT = (this.fxT || 0) + dt; if (this.fxT > 1.7) { this.fxT = 0; this.fxLand = !this.fxLand; this.effects.fx(LS.fx, p.x, this.heroY, this.fxLand); } }
    if (mode === 'slide' && this.state === 'play') this.effects.every('slide', 34, dt, () => this.effects.dust(p.x, this.heroY, -0.35, 1, 0.9));
    if (p.flying && this.state === 'play') this.effects.jetFlame(dt, p.x, this.heroY + 0.72, 0.62);
    this.audio.jet(p.flying && this.state === 'play'); if (this.state === 'play') this.audio.tempo(k);
    if (run.over && this.state !== 'loading') { this.dead += dt; if (this.dead > 0.45) { const h = hero.head(); this.effects.dizzy(h.x, h.y + 0.32, h.z, this.t); } }

    // Yer sharidek egilish va yengil burilishlar
    const fly = p.flying ? 1 : 0; U.bend.value.x += ((play ? Math.sin(run.s * 0.0042) * 0.00045 : 0) - U.bend.value.x) * (1 - Math.exp(-1.4 * dt)); U.bend.value.y += (-0.0007 - fly * 0.00025 - U.bend.value.y) * (1 - Math.exp(-1.4 * dt));

    // Viloyat: bo'laklar, odamlar, osmon va yorug'lik (chegarada silliq almashadi)
    const bl = this.scenery.update(run, dt, this.frameMs || 16), M = bl.w > 0.5 && bl.B ? bl.B : bl.A;
    // ob-havo: hodisa paytida (yomg'ir, qor, tuman, tun, qum bo'roni, momaqaldiroq) va kun davomida quyosh botishi
    const W = this.weather, wx = play && !run.over && this.state !== 'over';
    W.on = this.save.data.settings.weather !== false;
    W.set(W.on && wx && run.ev && run.mode !== 'multi' ? weatherFor(run.ev.id, run.regions.key(run.region)) : null);
    this.multiFx?.update(dt, run, bl, st.camera);
    if (run.mode === 'multi' && play) this.ui.multiHud?.(run, this.multiFx?.portal.near || 0);
    W.update(dt, { move, x: p.x, tunnel: bl.tw || 0, time: play ? run.time : 0, onThunder: () => this.audio.play('thunder') });
    if (bl.A) { st.setAtmo(bl.A.pre, bl.B?.pre, bl.w, bl.T, bl.tw, this.snap, W, run.speed); st.setSkyline(bl.A.sky, bl.B?.sky, bl.w); st.setEnv(M.env); this.snap = false; }
    this.ambient.update(dt, run.s, move, 1 - bl.tw); this.ambient.mesh.visible &&= bl.tw < 0.5; for (const f of this.ambient.active) f.mesh.visible &&= bl.tw < 0.5;
    this.track.update(dt, run);
    for (const k of run.track.picks) {                    // yo'ldagi kuchaytirgichlar o'z rangida nurlanib turadi
      const z = -(k.s - run.s); if (k.taken || z < -75 || z > 3) continue;
      this.effects.halo(k.type, k.x, k.y + 0.12 + Math.sin(this.track.time * 3) * 0.12, z, k.dist >= 1000, dt);
    }
    const bolt = run.bolt > 0 && this.state === 'play', fast = p.flying || bolt ? 1 : clamp((run.speed - 20) / 10, 0, 0.75);
    this.boltK = (this.boltK || 0) + ((bolt ? 1 : 0) - (this.boltK || 0)) * (1 - Math.exp(-(bolt ? 5 : 2.5) * dt));
    this.effects.update(dt, { move, hero: { x: p.x, y: this.heroY, ground }, low: p.slide > 0, shield: (run.power.shield > 0 && !run.over && play) || !!LS?.showShield, warn: !LS && run.power.shield < 2.5, magnet: run.power.magnet > 0 && this.state === 'play', double: (run.power.double > 0 || run.power.triple > 0 || run.power.quint > 0) && this.state === 'play', bolt: this.boltK,
      fx: this.state === 'play' ? { star: PW.star > 0, ghost: PW.ghost > 0, auto: PW.autopilot > 0, vacuum: PW.vacuum > 0, jump: PW.superJump > 0 && !p.grounded, small: PW.shrink > 0 } : null, fast: this.state === 'play' ? fast : 0, blob: st.quality.shadow ? 0.26 : 0.5 });
    this.pedestal?.update(dt, this.state === 'menu' || this.state === 'heroes' || this.state === 'look', p.x, this.heroY);
    this.camera(dt, false, ground, fast); st.update(dt, run.s, 5); this.portraits?.step(); st.render();
  }

  camera(dt, snap, ground = 0, fast = 0) {
    const p = this.run.player, play = ['play', 'dying', 'count', 'revive', 'over'].includes(this.state);
    this.ease = Math.min(1, (this.ease ?? 1) + dt * 0.9);
    this.rig.update(dt, { mode: play ? (this.run.over ? 'dead' : 'play') : this.state === 'look' ? 'look' : this.state === 'heroes' ? 'heroes' : 'menu', frame: this.frames[this.state === 'heroes' || this.state === 'look' ? this.state : 'menu'], x: p.x, y: this.heroY, ground, fast: fast * 0.8 + this.run.diff * 0.3, bolt: this.boltK || 0, fly: p.flying || p.gliding, slide: p.slide > 0 ? 1 : 0, baseFov: this.stage.baseFov, aspect: this.stage.aspect, ease: play ? this.ease : 1 }, snap);
  }
}
