import { t } from '../ui/i18n.js';
import { fmt } from '../ui/text.js';
import { WORLDS, WORLD_META } from './worlds.js';
import { worldPreview } from './render/preview.js';

// MULTIDUNYO interfeysi: bosh menyudagi tugma, dunyolar kartochkalari (3D ko'rinish, tavsif, maxsus bonus, rekord,
// O'YNASH), AVTOSAYOHAT, yuklanish oynasi, HUD da dunyo nomi va portalgacha qolgan vaqt, dunyo almashganda xabar.

const $ = (id) => document.getElementById(id);
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
export const worldName = (k) => t(`w.${k}`);
const clock = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class MultiUI {
  constructor({ ui, game, save, audio }) {
    Object.assign(this, { ui, game, save, audio });
    this.loading = false; this.timerS = -1; this.glow = -1;
    $('btnMulti').addEventListener('click', () => { audio?.play?.('click'); game.open('multi'); });
    const prev = ui.onScreen;
    ui.onScreen = (name) => { prev?.(name); if (name === 'multi') this.fill(); if (name !== 'hud' && name !== 'pause' && name !== 'revive') this.hudOff(); };
    ui.world = (key, kind, k) => this.banner(key, kind, k);
    ui.multiHud = (run, near) => this.hud(run, near);
    ui.busy = (on) => this.busy(on);
  }

  // ---------- Dunyolar menyusi ----------

  fill() {
    const list = $('multiList'), m = this.save.data.multi;
    list.textContent = '';
    const tour = document.createElement('div'); tour.className = 'mtour';
    tour.innerHTML = '<div class="ring"><svg class="ic"><use href="#i-multi"/></svg></div><h3></h3><p></p><button class="btn play"><svg class="ic"><use href="#i-play"/></svg><span></span></button>';
    tour.querySelector('h3').textContent = t('autoTour');
    tour.querySelector('p').textContent = t('autoTourSub') + (m.tourBest ? ` · ${t('worldBest', { m: fmt(m.tourBest) })}` : '');
    tour.querySelector('span').textContent = t('autoStart');
    tour.querySelector('button').addEventListener('click', () => this.start(0, true));
    const grid = document.createElement('div'); grid.className = 'wgrid';
    this.pics = [];
    for (const [i, key] of WORLDS.entries()) {
      const c = document.createElement('article'); c.className = 'wcard'; c.style.setProperty('--wa', WORLD_META[key].accent); c.dataset.world = key;
      c.innerHTML = `<div class="pic"><img alt=""><span class="num"></span><span class="emb"><svg class="ic"><use href="#e-${key}"/></svg></span></div>
        <div class="body"><h3></h3><span class="tag"></span><p></p><div class="meta"><span class="chip bonus"></span><span class="chip best"></span></div>
        <button class="btn"><svg class="ic"><use href="#i-play"/></svg><span></span></button></div>`;
      c.querySelector('.num').textContent = t('worldN', { n: i + 1 });
      c.querySelector('h3').textContent = worldName(key);
      c.querySelector('.tag').textContent = t(`wt.${key}`);
      c.querySelector('p').textContent = t(`wd.${key}`);
      c.querySelector('.bonus').textContent = t('worldBonus', { b: t(`wb.${key}`) });
      c.querySelector('.best').textContent = m.best[key] ? t('worldBest', { m: fmt(m.best[key]) }) : t('worldNew');
      c.querySelector('button span').textContent = t('worldPlay');
      c.querySelector('button').addEventListener('click', () => this.start(i, false));
      c.querySelector('img').alt = worldName(key);
      grid.append(c); this.pics.push(c.querySelector('.pic'));
    }
    list.append(tour, grid);
    this.previews();
  }

  /** Kartochka rasmlari: har biri o'yinning o'z renderida chiziladi (bittadan, kadrlar orasida — menyu qotmaydi) */
  async previews() {
    const g = this.game, pics = this.pics;
    for (const [i, key] of WORLDS.entries()) {
      if (this.pics !== pics || g.state !== 'multi') return;
      try {
        const url = await worldPreview(key, g.stage.renderer, g.world, g.shiny);
        const img = pics[i].querySelector('img');
        img.onload = () => { img.classList.add('ok'); pics[i].classList.add('ready'); };
        img.src = url;
      } catch (e) { console.warn('preview', key, e); pics[i].classList.add('ready'); }
      await frame();
    }
  }

  /** Dunyoni yuklab, o'yinni boshlaydi (AVTOSAYOHAT da doim 1-dunyodan) */
  async start(i, auto) {
    if (this.loading) return; this.loading = true;
    const key = WORLDS[i], L = $('multiLoad'), bar = $('mlBar');
    L.querySelector('use').setAttribute('href', `#e-${key}`);
    L.querySelector('.ic').style.background = `radial-gradient(circle at 50% 35%, #fff8, ${WORLD_META[key].accent})`;
    $('mlName').textContent = auto ? t('autoTour') : worldName(key);
    $('mlText').textContent = t('worldLoading', { w: worldName(key) });
    bar.style.width = '4%'; L.hidden = false;
    this.audio?.play?.('region');
    try {
      let last = 0;
      await this.game.enterMulti({ world: i, auto }, async (p) => { const v = Math.round(p * 100); if (v > last) { last = v; bar.style.width = `${Math.max(4, v)}%`; } await frame(); });
      bar.style.width = '100%';
    } catch (e) {
      console.error(e); $('mlText').textContent = t('worldFail'); await new Promise((r) => setTimeout(r, 1600));
      this.game.multi = null; this.game.menu(true);
    } finally { L.hidden = true; this.loading = false; }
  }

  /** Rejim almashayotganda qisqa "tayyorlanmoqda" oynasi */
  busy(on) {
    const L = $('multiLoad');
    if (on) { L.querySelector('use').setAttribute('href', '#i-multi'); $('mlName').textContent = t('multiBusy'); $('mlText').textContent = ''; $('mlBar').style.width = '60%'; L.hidden = false; return true; }
    L.hidden = true; return false;
  }

  // ---------- O'yin paytida ----------

  /** Dunyo nomi HUD da, almashganda katta xabar, portal yaqinlashganda — keyingi dunyo */
  banner(key, kind, k = 0) {
    const meta = WORLD_META[key]; if (!meta) return;
    const name = worldName(key);
    if (kind === 'next') { this.ui.notify('next', { key: `wnext:${k}`, once: true, label: t('nextWorld'), text: name, emblem: key, color: meta.accent }); return; }
    const c = $('regionChip'); c.style.setProperty('--accent', meta.accent); c.querySelector('use').setAttribute('href', `#e-${key}`); c.querySelector('span').textContent = name;
    $('worldTimer').style.setProperty('--accent', meta.accent);
    $('portalGlow').style.setProperty('--pc', meta.accent);
    this.ui.notify('region', { key: `world:${k}`, once: true, label: t('welcomeWorld'), text: `${name}!`, sub: t(`wt.${key}`), emblem: key, color: meta.accent, aria: `${t('welcomeWorld')} ${name}` });
    const w = $('sweep'); if (w) { w.style.setProperty('--accent', meta.accent); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
  }

  /** Har kadr: portalgacha qolgan vaqt (faqat AVTOSAYOHAT da) va portal ichidagi nur */
  hud(run, near = 0) {
    const T = $('worldTimer'), hud = $('hud'), R = run.regions, auto = !!run.multi?.auto;
    hud.classList.toggle('multi', auto);
    if (auto) {
      const k = R.at(run.s), nb = R.start(k + 1);
      const left = nb !== undefined ? R.eta(nb) - run.time : (k + 1) * R.sec - run.time;
      const s = Math.max(0, Math.ceil(left));
      if (T.hidden) T.hidden = false;
      if (s !== this.timerS) { this.timerS = s; T.querySelector('b').textContent = clock(s); T.classList.toggle('soon', s <= 5); }
    } else if (!T.hidden) T.hidden = true;
    const g = Math.round(near * 20) / 20;
    if (g !== this.glow) { this.glow = g; $('portalGlow').style.opacity = String(g * 0.55); }
  }

  hudOff() { const T = $('worldTimer'); if (T && !T.hidden) T.hidden = true; $('hud')?.classList.remove('multi'); if (this.glow) { this.glow = 0; $('portalGlow').style.opacity = '0'; } this.timerS = -1; }
}
