import { Stage, QUALITY } from './render/stage.js';
import { U, worldMaterial, worldStdMaterial, shinyMaterial, characterMaterial } from './render/materials.js';
import { Residents } from './render/residents.js';
import { Ambient } from './render/ambient.js';
import { Weather } from './render/weather.js';
import { Portraits } from './render/portraits.js';
import { Pedestal } from './render/pedestal.js';
import { makeAtlas } from './render/textures.js';
import { Scenery, TrackView } from './render/world.js';
import { Hero } from './render/hero.js';
import { loadBola } from './render/bola.js';
import { Effects } from './render/effects.js';
import { CameraRig } from './render/camera.js';
import { Save, safeStore } from './core/storage.js';
import { Audio } from './core/audio.js';
import { Input } from './core/input.js';
import { Game } from './core/game.js';
import { UI } from './ui/ui.js';
import { t, setLang } from './ui/i18n.js';
import { warmUp } from './render/warmup.js';
import { REGIONS } from './logic/regions.js';
import { Live, bootConfig } from './live/live.js';
import { LiveView } from './live/liveUI.js';
import { attachGate } from './admin/gate.js';
import { MultiFX } from './multi/render/fx.js';
import { MultiUI } from './multi/ui.js';
import { RankUI } from './ui/rankUI.js';

const canvas = document.getElementById('game');
const store = safeStore(), save = new Save(store);
setLang(save.data.settings.lang);           // saqlangan til: interfeys birinchi kadrdan shu tilda
bootConfig(store);                          // oxirgi olingan server sozlamasi (narx, tadbir, reklama): internetni kutmasdan
const audio = new Audio(save.data.settings);
let game = null;
const ui = new UI(save, audio, {
  play: () => game.play(), restart: () => game.restart(), pause: () => game.pause(), resume: () => game.resume(), menu: () => game.menu(true),
  open: (n, a) => game.open(n, a), back: () => game.back(), preview: (id) => game.preview(id), heroPicked: (id, isNew) => game.heroPicked(id, isNew),
  revive: (y) => game.revive(y), setting: (k) => game?.setting(k), wiped: () => game.wiped(), fullscreen: (v) => game.fullscreen(v), cosmetics: () => game?.wear(),
  portraits: (ids, cb) => game?.portraits?.want(ids, cb),
});

const pause = () => new Promise((r) => setTimeout(r));


/** Bola teksturalari o'zgarmaydi: faqat qiya burchakda xiralashmasligi uchun anizotrop filtr yoqiladi */
function sharpen(model, aniso) {
  model.traverse((o) => {
    for (const m of o.isMesh ? [o.material].flat() : []) {
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (m[k]) m[k].anisotropy = aniso;
    }
  });
}

async function boot() {
  window.__booted = true;                 // modullar yuklandi: bundan keyingi xatolarni boot() o'zi ko'rsatadi
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) { ui.error(t('errWebgl')); return; }
  probe.getExtension('WEBGL_lose_context')?.loseContext();

  // Bola modeli (≈3,4 MB) dunyo qurilayotgan paytda parallel yuklanadi
  const load = { work: 0, model: 0 }, paint = () => ui.progress(load.work * 0.85 + load.model * 0.15);
  const bolaP = loadBola((p) => { load.model = p; paint(); }).catch((e) => { console.warn("Bola modeli yuklanmadi, koddan yasalgan qahramonlar bilan davom etiladi:", e); return null; });

  await Promise.race([Promise.all([document.fonts.load('900 40px Kufam'), document.fonts.load('600 20px Kufam')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  let last = performance.now(); const breathe = async () => { if (performance.now() - last > 24) { await pause(); last = performance.now(); } };

  const stage = new Stage(canvas), rig = new CameraRig(stage.camera);
  const world = worldMaterial(), worldStd = worldStdMaterial(), shiny = shinyMaterial(), material = characterMaterial();
  game = new Game({ stage, rig, save, audio, ui, world, worldStd, shiny, material });
  const q = new URLSearchParams(location.search), debug = q.has('debug');
  game.startRegion = debug && q.has('region') ? (+q.get('region') || 0) : 0;
  game.level = game.autoLevel();
  const want = save.data.settings.quality, first = QUALITY[want === 'auto' ? game.level : want];

  U.atlas.value = await makeAtlas(first.atlas, (p) => { load.work = p * 0.3; paint(); });
  U.atlas.value.anisotropy = stage.aniso(first);     // yo'l, yo'lka va devorlar qiya burchakda ham tiniq ko'rinadi
  // aholi modellari fon rejimida yuklanadi (avval boshlang'ich viloyatda kerak bo'ladiganlari)
  const people = new Residents(stage.scene), ambient = new Ambient(stage.scene), weather = new Weather(stage.scene);
  const peopleP = people.loadAll(REGIONS[game.startRegion] || REGIONS[0]);
  const scenery = new Scenery(stage.scene, first.pbr ? worldStd : world, people, ambient, stage);
  await scenery.prepare(async (p) => { load.work = 0.3 + p * 0.45; paint(); await breathe(); }, game.startRegion);
  const track = new TrackView(stage.scene, world, shiny); await track.prepare(async (p) => { load.work = 0.75 + p * 0.1; paint(); await breathe(); });
  const multiFx = new MultiFX(stage, track, first.pbr ? worldStd : world); scenery.fx = multiFx;   // MULTIDUNYO: fon, jonli obyektlar, portal
  const hero = new Hero(material, shiny), effects = new Effects(stage.scene); stage.scene.add(hero.group);
  const bola = await bolaP;
  if (bola) { hero.addBola(bola); sharpen(bola.model, stage.aniso(QUALITY.high)); } else ui.hasBola = false;
  const input = new Input(canvas, (a) => game.action(a), (e) => game.key(e)); input.sens = save.data.settings.swipe;
  Object.assign(game, { scenery, track, hero, effects, input, people, ambient, weather, multiFx, portraits: new Portraits(stage, hero), pedestal: new Pedestal(stage.scene) });
  game.applyQuality(); game.wear();
  rig.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  game.freshRun();
  load.work = 0.88; paint(); await pause();
  // modellar tayyor bo'lsa shaderlari ham oldindan tayyorlanadi; tarmoq sekin bo'lsa kutib o'tirmaymiz
  await Promise.race([peopleP, new Promise((r) => setTimeout(r, 4000))]);
  await warmUp(game, (p) => { load.work = 0.88 + p * 0.12; paint(); });

  const fit = () => { stage.resize(); game.layout(); };
  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
  document.addEventListener('visibilitychange', () => game.hidden(document.hidden)); addEventListener('pagehide', () => game.hidden(true));
  window.__appHidden = (h) => game.hidden(!!h);      // Android ilova: fonga o'tganda pauza va ovozni to'xtatish
  addEventListener('popstate', () => game.deviceBack()); addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerdown', () => audio.unlock(), { passive: true });
  document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); game.pause(); }); canvas.addEventListener('webglcontextrestored', () => location.reload());

  // server bilan aloqa: o'yinchi ID si, sozlamalar, sovg'a va xabarlar, reklama, statistika (internet bo'lmasa o'yin odatdagidek)
  const live = new Live({ save, store, game });
  new LiveView({ ui, game, live, save, audio });
  new MultiUI({ ui, game, save, audio });          // MULTIDUNYO: menyu tugmasi, dunyolar, HUD
  game.rankUI = new RankUI({ ui, game, save, audio });   // ranklar, UPGRADE CENTER, PREMIUM SHOP
  game.onRun = (r) => live.run(r);
  ui.setPlayerCode(live.code);
  addEventListener('error', (e) => { if (!e.filename || e.filename.startsWith(location.origin)) live.logError(e.message, e.error?.stack); });
  addEventListener('unhandledrejection', (e) => { const r = e.reason; if (r?.name !== 'RpcError') live.logError(String(r?.message || r), r?.stack); });
  // MAXFIY ADMIN PANEL: sozlamalarda maxfiy harakat (faqat menyudan ochilgan sozlamalarda); panel kodi shundan keyin yuklanadi
  attachGate(document.getElementById('settings'), {
    allowed: () => game.state === 'settings' && game.from === 'menu',
    onArm: () => { if (save.data.settings.vibrate) navigator.vibrate?.(15); },
    onOpen: () => import('./admin/panel.js').then((m) => m.openAdmin({ game, ui, save, live, audio })).catch(() => ui.toast(t('errFiles'))),
  });

  game.menu(true);
  if (debug) { window.__game = game; window.__live = live; }
  // sinov uchun: ?debug&multi=3 — to'g'ridan-to'g'ri 4-dunyoda, &auto — AVTOSAYOHAT
  if (debug && q.has('multi')) game.enterMulti({ world: +q.get('multi') || 0, auto: q.has('auto'), sec: +q.get('sec') || 0 }, async () => { await pause(); }).catch((e) => console.error(e));
  // birinchi aloqa o'yin yuklangach, bo'sh paytda (birinchi kadrlar uzilmasin)
  (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => live.start(), { timeout: 2500 });
  let prev = 0;
  const loop = (now) => { requestAnimationFrame(loop); const ms = prev ? Math.max(0, now - prev) : 16; prev = now; if (document.hidden || window.__manual) return; game.frame(ms); };
  requestAnimationFrame(loop);
}

boot().catch((e) => { console.error(e); ui.error(t('errStart')); });
// oflayn kesh faqat brauzerda (Android ilovada hamma fayl ilovaning o'zida)
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/ToshkentRunnerApp/.test(navigator.userAgent)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
