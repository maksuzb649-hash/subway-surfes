// MAXFIY ADMIN PANEL bo'limlari. Har bir bo'lim: (ctx, opts) => { el, back?(), leave?() }.
// Hamma ma'lumot serverdan keladi (soxta yoki taxminiy raqam yo'q); saqlash — serverdagi tekshiruvdan o'tgandan keyin.
import { h, ic, num, dec, when, ago, toLocalInput, fromLocalInput, host, errText, field, numIn, textIn, toggle, seg, chip, loading, empty, failBox, btn, busy, toast, confirmBox } from './kit.js';
import { HEROES, ITEMS, POWER_TYPES, MAX_UPGRADE, UPGRADE_COST } from '../config.js';
import { COSMETICS, MISSIONS, missionGoal } from '../logic/progress.js';
import { STAGES } from '../logic/difficulty.js';
import { DEFAULTS, SUB_PLANS, COIN_PACKS, DIAMOND_PACKS, FREE_HEROES, SHOP_TABS, applyDiscount, safeUrl } from '../logic/economy.js';
import { tuz, heroNameUz } from '../ui/i18n.js';
import { RANKS } from '../logic/ranks.js';

const card = (title, icon, ...kids) => h('section.adm-card', title ? h('header.adm-card-h', icon ? ic(icon) : null, h('h3', title)) : null, ...kids);
const row = (...kids) => h('div.adm-row', ...kids);
const AUD = { one: 'Bitta o‘yinchi', selected: 'Tanlanganlar', all: 'Hammaga', subscribers: 'Obunachilar', vip: 'VIP', welcome: 'Yangi o‘yinchilar' };
const PLACE = { menu: 'Asosiy menyu', shop: 'Do‘kon', over: 'O‘yin tugagach', popup: 'Maxsus oyna' };
const STATE = { live: ['Faol', 'live'], soon: ['Kutilmoqda', 'soon'], ended: ['Tugagan', 'off'], off: ['O‘chiq', 'off'] };
const codeNorm = (s) => { const x = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return x.length === 8 ? `${x.slice(0, 4)}-${x.slice(4)}` : x; };
const missionName = (m) => (m.stat === 'stage' ? tuz('ms.stage', { s: tuz(`st.${STAGES[Math.min(5, missionGoal(m, 0) - 1)].id}`) }) : tuz(`ms.${m.stat}`, { n: num(missionGoal(m, 0)) }));
/** Saqlanmagan o'zgarish bo'lsa, bo'limdan chiqishdan oldin so'raladi */
const leaveGuard = (isDirty) => async () => !isDirty() || confirmBox({ title: 'Saqlanmagan o‘zgarishlar', text: 'O‘zgarishlar saqlanmagan. Ular bekor qilinsinmi?', yes: 'Bekor qilish', no: 'Qolish', danger: true });

/** Pastdagi saqlash paneli: o'zgarish bo'lganda chiqadi */
function saveBar(onSave, onReset, text = 'Saqlanmagan o‘zgarishlar bor') {
  const save = btn('Saqlash', null, 'gold', 'o-save'), reset = btn('Bekor qilish', null, 'ghost');
  const bar = h('div.adm-savebar', h('span', ic('o-edit'), text), reset, save);
  save.addEventListener('click', () => busy(save, onSave)); reset.addEventListener('click', onReset);
  bar.show = (v) => bar.classList.toggle('show', !!v);
  return bar;
}

// =====================================================================================================================
// 1) STATISTIKA
// =====================================================================================================================
function bars(title, list, key, cls) {
  const max = Math.max(1, ...list.map((d) => d[key] || 0)), last = list[list.length - 1]?.[key] || 0;
  const b = h(`div.adm-bars.${cls}`, list.map((d) => h('i', { style: `--v:${Math.max(2, (d[key] || 0) / max * 100)}%`, title: `${d.day}: ${num(d[key])}` })));
  return h('div.adm-chart', h('div.adm-chart-h', h('b', title), h('span', `bugun ${num(last)} · eng ko‘pi ${num(max)}`)), b,
    h('div.adm-chart-x', h('span', list[0]?.day?.slice(5) || ''), h('span', list[list.length - 1]?.day?.slice(5) || '')));
}
export function statsView(ctx) {
  const el = h('div.adm-view'), S = ctx.S;
  const load = async () => {
    el.replaceChildren(loading('Statistika yuklanmoqda…'));
    let d; try { d = await S.call('tr_admin_dashboard'); } catch (e) { el.replaceChildren(failBox(e, load)); return; }
    const stat = (icon, label, value, note, cls = '') => h(`div.adm-stat${cls ? `.${cls}` : ''}`, h('div.adm-stat-ic', ic(icon)), h('b', num(value)), h('span', label), note ? h('small', note) : null);
    const ctr = d.ads.views ? `${dec(d.ads.clicks / d.ads.views * 100)}%` : '—';
    el.replaceChildren(
      h('div.adm-head', h('div', h('h2', 'Statistika'), h('p', `Server vaqti: ${when(d.server_time)} · hamma raqam bazadagi haqiqiy yozuvlardan`)), btn('Yangilash', load, 'ghost', 'o-pulse')),
      h('div.adm-stats',
        stat('o-down', 'Yuklab olib ochganlar', d.installs, `bugun yangi: ${num(d.new_today)}`),
        stat('o-pulse', 'Hozir onlayn', d.online, 'so‘nggi 5 daqiqada faol', 'live'),
        stat('o-user', 'Ro‘yxatdan o‘tganlar', d.registered, 'kamida bitta o‘yin yakunlagan'),
        stat('o-users', 'Bugungi foydalanuvchilar', d.today, 'Toshkent vaqti bilan bugun'),
        stat('i-play', 'Jami o‘yinlar', d.runs_total, `bugun: ${num(d.runs_today)}`),
        stat('i-coin', 'Jami tangalar', d.coins_total, `yugurishlarda yig‘ilgan · sovg‘a: ${num(d.coins_granted)}`, 'gold'),
        stat('i-gem', 'Jami olmoslar', d.diamonds_total, `yo‘lda topilgan · sovg‘a: ${num(d.diamonds_granted)}`, 'gem'),
        stat('o-mega', 'Reklamadan kelganlar', d.ad_users, 'havoladagi ?ref= yoki utm_source orqali'),
      ),
      h('p.adm-note', ic('o-eye'), 'Yuklab olishlar — o‘yinni internet bilan kamida bir marta ochgan qurilmalar. Google Play’dagi o‘rnatishlar soni Play Console’da ko‘rinadi.'),
      h('div.adm-grid2',
        card('Oxirgi 14 kun', 'o-chart', bars('Faol o‘yinchilar', d.daily || [], 'active', 'blue'), bars('Yangi o‘yinchilar', d.daily || [], 'new', 'gold'), bars('O‘yinlar', d.daily || [], 'runs', 'teal')),
        h('div.adm-stack',
          card('Obunalar', 'o-crown', h('div.adm-kv', h('span', 'Premium'), h('b', num(d.subs.premium)), h('span', 'VIP'), h('b', num(d.subs.vip)), h('span', 'O‘yinchilardagi olmoslar'), h('b', num(d.diamonds_balance)))),
          card('Reklama', 'o-mega', h('div.adm-kv', h('span', 'Faol reklamalar'), h('b', num(d.ads.active)), h('span', 'Ko‘rishlar'), h('b', num(d.ads.views)), h('span', 'Bosishlar'), h('b', num(d.ads.clicks)), h('span', 'Bosish ulushi (CTR)'), h('b', ctr))),
          card('Qayerdan kelishdi', 'o-link', d.referrers?.length ? h('div.adm-kv', d.referrers.map((r) => [h('span', r.ref), h('b', num(r.n))])) : empty('o-link', 'Hali manba bilan kelgan o‘yinchi yo‘q')),
          card('Versiyalar (7 kun)', 'o-devices', d.versions?.length ? h('div.adm-kv', d.versions.map((v) => [h('span', `${v.version || '?'} · ${v.platform || '?'}`), h('b', num(v.n))])) : empty('o-devices', 'Ma’lumot yo‘q'),
            h('p.adm-sub', d.errors_24h ? `So‘nggi 24 soatda ${num(d.errors_24h)} ta xato yozildi (Xavfsizlik → Xatolar).` : 'So‘nggi 24 soatda xato yozilmagan.')),
        ),
      ),
    );
  };
  load();
  return { el };
}

// =====================================================================================================================
// 2) NARXLAR
// =====================================================================================================================
function priceModel(p = {}) {
  const O = (src, k) => (src && typeof src[k] === 'object' && src[k] ? src[k] : {});
  const base = (o, def) => ({ cost: Number.isInteger(o.cost) ? o.cost : def, discount: Number.isInteger(o.discount) ? o.discount : 0, enabled: o.enabled !== false });
  return {
    heroes: HEROES.filter((x) => !FREE_HEROES.includes(x.id)).map((x) => { const o = O(p.heroes, x.id); return { id: x.id, name: heroNameUz(x), icon: 'i-hero', def: x.cost, ...base(o, x.cost), currency: o.currency === 'diamonds' ? 'diamonds' : 'coins' }; }),
    upgrades: POWER_TYPES.map((k) => { const o = O(p.upgrades, k); return { id: k, name: k === 'shield' ? `${tuz('p.shield')} (qalqon)` : tuz(`p.${k}`), icon: `i-${k}`, costs: Array.isArray(o.costs) && o.costs.length === MAX_UPGRADE ? [...o.costs] : [...UPGRADE_COST], discount: Number.isInteger(o.discount) ? o.discount : 0, enabled: o.enabled !== false }; }),
    items: Object.keys(ITEMS).map((k) => { const o = O(p.items, k); return { id: k, name: tuz(`i.${k}`), icon: k === 'heart' ? 'i-heart' : 'i-jetpack', def: ITEMS[k].cost, ...base(o, ITEMS[k].cost), max: Number.isInteger(o.max) ? o.max : ITEMS[k].max }; }),
    cosmetics: COSMETICS.filter((c) => c.cost).map((c) => { const o = O(p.cosmetics, c.id); return { id: c.id, name: tuz(`c.${c.id}`), icon: `i-${c.slot === 'hat' ? 'hat' : c.slot === 'step' ? 'step' : 'trail'}`, def: c.cost, ...base(o, c.cost) }; }),
    subs: SUB_PLANS.map((s) => { const o = O(p.subs, s.id); return { id: s.id, name: `${s.tier === 'vip' ? 'VIP' : 'Premium'} — ${s.days} kun`, icon: 'o-crown', def: s.cost, ...base(o, s.cost) }; }),
    coinPacks: (Array.isArray(p.coinPacks) && p.coinPacks.length ? p.coinPacks : COIN_PACKS).map((x) => ({ id: x.id, diamonds: x.diamonds, coins: x.coins, discount: x.discount || 0, enabled: x.enabled !== false })),
    diamondPacks: (Array.isArray(p.diamondPacks) && p.diamondPacks.length ? p.diamondPacks : DIAMOND_PACKS).map((x) => ({ id: x.id, diamonds: x.diamonds, price: x.price, discount: x.discount || 0, enabled: x.enabled !== false })),
  };
}
function pricesValue(M) {
  const P = (o) => ({ cost: o.cost, enabled: o.enabled, discount: o.discount });
  return {
    heroes: Object.fromEntries(M.heroes.map((o) => [o.id, { ...P(o), currency: o.currency }])),
    upgrades: Object.fromEntries(M.upgrades.map((o) => [o.id, { costs: o.costs, enabled: o.enabled, discount: o.discount }])),
    items: Object.fromEntries(M.items.map((o) => [o.id, { ...P(o), max: o.max }])),
    cosmetics: Object.fromEntries(M.cosmetics.map((o) => [o.id, P(o)])),
    subs: Object.fromEntries(M.subs.map((o) => [o.id, P(o)])),
    coinPacks: M.coinPacks.map((o) => ({ id: o.id, diamonds: o.diamonds, coins: o.coins, discount: o.discount, enabled: o.enabled })),
    diamondPacks: M.diamondPacks.map((o) => ({ id: o.id, diamonds: o.diamonds, price: o.price, discount: o.discount, enabled: o.enabled })),
  };
}
const CUR = { coins: ['tanga', 'i-coin'], diamonds: ['olmos', 'i-gem'], uzs: ['so‘m', null] };
/** Narx ko'rinishi: 1 200 → 960 tanga */
function pricePreview(cost, discount, currency) {
  const [w, icon] = CUR[currency]; const fin = applyDiscount(cost || 0, discount || 0);
  return h('span.adm-price', icon ? ic(icon) : null, discount > 0 ? h('s', num(cost)) : null, h('b', num(fin)), ` ${w}`, discount > 0 ? chip(`−${discount}%`, 'sale') : null);
}

export function pricesView(ctx) {
  const el = h('div.adm-view'), S = ctx.S; let M = null, saved = '', bar = null;
  const dirty = () => !!M && JSON.stringify(pricesValue(M)) !== saved;
  const changed = () => bar?.show(dirty());
  /** Mahsulot qatori: narx, chegirma, sotuvda, (valyuta) */
  const product = (o, { currency = 'coins', currencyPick = false, costMax = 1e6, extra = [] } = {}) => {
    const prev = h('div.adm-prev'); const paint = () => prev.replaceChildren(pricePreview(o.cost, o.discount, o.currency || currency));
    const cost = numIn({ value: o.cost, max: costMax, onInput: () => { o.cost = cost.val; paint(); changed(); } });
    const disc = numIn({ value: o.discount, max: 90, onInput: () => { o.discount = disc.val; paint(); changed(); } });
    const on = toggle(o.enabled, (v) => { o.enabled = v; r.classList.toggle('off', !v); changed(); }, 'Sotuvda');
    const r = h(`div.adm-prod${o.enabled ? '' : '.off'}`, { 'data-id': o.id },
      h('div.adm-prod-h', h('span.adm-prod-ic', ic(o.icon || 'i-coin')), h('b', o.name), o.def !== undefined ? h('small', `asl narxi ${num(o.def)}`) : null, h('label.adm-onoff', h('span', 'Sotuvda'), on)),
      h('div.adm-prod-f',
        field('Narx', cost),
        currencyPick ? field('Valyuta', seg([['coins', 'Tanga', 'i-coin'], ['diamonds', 'Olmos', 'i-gem']], o.currency, (v) => { o.currency = v; paint(); changed(); }, 'small')) : null,
        field('Chegirma, %', disc), ...extra),
      prev);
    paint(); return r;
  };
  const group = (title, icon, note, nodes) => h('details.adm-acc', { open: true }, h('summary', ic(icon), h('b', title), note ? h('small', note) : null, ic('o-down', 'chev')), h('div.adm-acc-b', nodes));
  const render = () => {
    const upg = (o) => {
      const prev = h('div.adm-prev');
      const paint = () => prev.replaceChildren(h('span.adm-price', ic('i-coin'), h('b', o.costs.map((c) => num(applyDiscount(c || 0, o.discount || 0))).join(' → ')), o.discount > 0 ? chip(`−${o.discount}%`, 'sale') : null));
      const ins = o.costs.map((c, i) => numIn({ value: c, onInput: () => { o.costs[i] = ins[i].val; paint(); changed(); } }));
      const disc = numIn({ value: o.discount, max: 90, onInput: () => { o.discount = disc.val; paint(); changed(); } });
      const on = toggle(o.enabled, (v) => { o.enabled = v; r.classList.toggle('off', !v); changed(); }, 'Sotuvda');
      const r = h(`div.adm-prod${o.enabled ? '' : '.off'}`, { 'data-id': o.id },
        h('div.adm-prod-h', h('span.adm-prod-ic', ic(o.icon)), h('b', o.name), h('small', `asl: ${UPGRADE_COST.map(num).join(' · ')}`), h('label.adm-onoff', h('span', 'Sotuvda'), on)),
        h('div.adm-prod-f.levels', ins.map((x, i) => field(`${i + 1}-daraja`, x)), field('Chegirma, %', disc)), prev);
      paint(); return r;
    };
    const pack = (o, kind) => {
      const prev = h('div.adm-prev'), uzs = kind === 'dp';
      const paint = () => prev.replaceChildren(uzs ? h('span.adm-price', ic('i-gem'), h('b', num(o.diamonds)), ' olmos — ', pricePreview(o.price, o.discount, 'uzs')) : h('span.adm-price', ic('i-coin'), h('b', num(o.coins)), ' tanga — ', pricePreview(o.diamonds, o.discount, 'diamonds')));
      const a = numIn({ value: uzs ? o.diamonds : o.coins, min: 1, max: uzs ? 1e5 : 1e7, onInput: () => { if (uzs) o.diamonds = a.val; else o.coins = a.val; paint(); changed(); } });
      const b = numIn({ value: uzs ? o.price : o.diamonds, min: uzs ? 100 : 1, max: uzs ? 1e7 : 1e5, onInput: () => { if (uzs) o.price = b.val; else o.diamonds = b.val; paint(); changed(); } });
      const disc = numIn({ value: o.discount, max: 90, onInput: () => { o.discount = disc.val; paint(); changed(); } });
      const on = toggle(o.enabled, (v) => { o.enabled = v; r.classList.toggle('off', !v); changed(); }, 'Sotuvda');
      const r = h(`div.adm-prod${o.enabled ? '' : '.off'}`, { 'data-id': o.id }, h('div.adm-prod-h', h('span.adm-prod-ic', ic(uzs ? 'i-gem' : 'i-coin')), h('b', `Paket ${o.id.slice(2)}`), h('label.adm-onoff', h('span', 'Sotuvda'), on)),
        h('div.adm-prod-f', field(uzs ? 'Olmos' : 'Tanga', a), field(uzs ? 'Narx, so‘m' : 'Narx, olmos', b), field('Chegirma, %', disc)), prev);
      paint(); return r;
    };
    bar = saveBar(save, () => { load(); });
    el.replaceChildren(
      h('div.adm-head', h('div', h('h2', 'Narxlar'), h('p', 'Saqlangach o‘yinchilarda keyingi aloqada (3 daqiqagacha) yoki o‘yin qayta ochilganda yangilanadi.'))),
      group('Qahramonlar', 'i-hero', 'Bola va Jasur — bepul, narxi o‘zgarmaydi. “Olmos” tanlansa — premium qahramon.', M.heroes.map((o) => product(o, { currencyPick: true }))),
      group('Bonus kuchaytirgichlari', 'i-bolt', '5 ta daraja narxi (tangada)', M.upgrades.map(upg)),
      group('Maxsus buyumlar (inventar)', 'i-heart', 'Yurak va tez start', M.items.map((o) => product(o, { extra: [field('Ko‘pi bilan', (() => { const m = numIn({ value: o.max, min: 1, max: 99, onInput: () => { o.max = m.val; changed(); } }); return m; })())] }))),
      group('Aksessuarlar (skinlar)', 'i-hat', 'Darajada ochiladiganlari sotilmaydi', M.cosmetics.map((o) => product(o))),
      group('VIP va Premium obunalar', 'o-crown', 'Narxi olmosda', M.subs.map((o) => product(o, { currency: 'diamonds', costMax: 1e5 }))),
      group('Tanga paketlari', 'i-coin', 'O‘yinchi olmos evaziga tanga oladi', M.coinPacks.map((o) => pack(o, 'cp'))),
      group('Olmos paketlari (haqiqiy pul)', 'i-gem', 'To‘lov tizimi ulanmagan — o‘yinchilarga ko‘rsatilmaydi', [h('p.adm-note.warn', ic('o-warn'), 'Click, Payme yoki Google Play to‘lovi ulanmaguncha bu paketlar o‘yinda chiqmaydi. Narxlarni oldindan tayyorlab qo‘yish mumkin.'), ...M.diamondPacks.map((o) => pack(o, 'dp'))]),
      bar,
    );
  };
  async function save() {
    const v = pricesValue(M), bad = JSON.stringify(v).includes('null');
    if (bad) { toast('Ba’zi maydonlar noto‘g‘ri (qizil bilan belgilangan).', 'err'); return; }
    try {
      await S.call('tr_admin_config_set', { p_section: 'prices', p_value: v });
      saved = JSON.stringify(v); changed(); toast('Narxlar saqlandi.'); ctx.refreshGame();
    } catch (e) { toast(errText(e), 'err'); }
  }
  async function load() {
    el.replaceChildren(loading('Narxlar yuklanmoqda…'));
    try { const c = await S.call('tr_admin_config'); M = priceModel(c.sections?.prices || {}); saved = JSON.stringify(pricesValue(M)); render(); } catch (e) { el.replaceChildren(failBox(e, load)); }
  }
  load();
  return { el, leave: leaveGuard(dirty) };
}

// =====================================================================================================================
// Kimga (tarqatish va xabarlar uchun umumiy)
// =====================================================================================================================
export function audiencePicker(ctx, opts = {}) {
  const S = ctx.S; let player = null;
  const info = h('div.adm-target');
  const code = textIn({ value: opts.code || '', max: 12, placeholder: 'Masalan: K7QF-39XM' }); code.autocapitalize = 'characters'; code.classList.add('code'); code.name = 'code';
  const find = btn('Topish', null, 'ghost', 'o-search');
  const many = textIn({ max: 6000, area: true, placeholder: 'Bir nechta ID: vergul, bo‘sh joy yoki yangi qatordan ajrating' });
  const addMany = btn('Qo‘shish', null, 'ghost', 'o-users');
  const selBox = h('div.adm-chips');
  /** ID bo'yicha o'yinchi (aniq mos kelgani) */
  const resolve = async (c) => { const q = codeNorm(c); if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(q)) return null; const r = await S.call('tr_admin_players', { p_q: q, p_sort: 'recent', p_offset: 0 }); return (r.items || []).find((x) => x.code === q) || null; };
  const showPlayer = (p) => info.replaceChildren(p ? h('div.adm-pchip', h('i', { class: p.online ? 'on' : '' }), h('b.code', p.code), h('span', `${num(p.runs)} o‘yin · ${num(p.best_distance)} m · ${ago(p.last_seen_at)}`), p.sub ? chip(p.sub === 'vip' ? 'VIP' : 'Premium', 'gold') : null) : h('p.adm-sub', 'O‘yinchi tanlanmagan'));
  const paintSel = () => { selBox.replaceChildren(...[...ctx.sel].map(([c]) => h('span.adm-chip.sel', c, h('button', { type: 'button', 'aria-label': `${c} ni olib tashlash`, onclick: () => { ctx.sel.delete(c); paintSel(); } }, ic('o-close'))))); if (!ctx.sel.size) selBox.append(h('p.adm-sub', 'Hali hech kim tanlanmagan. O‘yinchilar bo‘limida belgilash ham mumkin.')); };
  find.addEventListener('click', () => busy(find, async () => {
    try { player = await resolve(code.value); showPlayer(player); if (!player) toast('Bu ID bilan o‘yinchi topilmadi.', 'err'); } catch (e) { toast(errText(e), 'err'); }
  }));
  addMany.addEventListener('click', () => busy(addMany, async () => {
    const list = [...new Set(many.value.split(/[\s,;]+/).map(codeNorm).filter((x) => /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(x)))].slice(0, 100);
    const miss = [];
    try { for (const c of list) { const p = await resolve(c); if (p) ctx.sel.set(p.code, p.id); else miss.push(c); } } catch (e) { toast(errText(e), 'err'); return; }
    many.value = miss.join(' '); paintSel();
    toast(miss.length ? `${list.length - miss.length} ta qo‘shildi, topilmadi: ${miss.join(', ')}` : `${list.length} ta qo‘shildi`, miss.length ? 'err' : 'ok');
  }));
  const oneBox = h('div.adm-aud-one', row(field('O‘yinchi ID', code), find), info);
  const selWrap = h('div.adm-aud-sel', selBox, field('ID lar', many), addMany);
  const note = h('p.adm-sub');
  const NOTE = { all: 'Hamma o‘yinchilar (o‘yinni ochganlarida oladi).', subscribers: 'Premium yoki VIP obunasi faol o‘yinchilar.', vip: 'VIP obunasi faol o‘yinchilar.' };
  const paint = (v) => { oneBox.hidden = v !== 'one'; selWrap.hidden = v !== 'selected'; note.hidden = !NOTE[v]; note.textContent = NOTE[v] || ''; };
  const aud = seg(Object.entries(AUD).filter(([k]) => k !== 'welcome').map(([k, v]) => [k, v]), opts.audience || 'one', paint, 'wrap');
  paint(aud.value); paintSel(); showPlayer(null);
  if (opts.code) find.click();
  return {
    el: h('div.adm-aud', field('Kimga', aud), oneBox, selWrap, note),
    /** { audience, ids, label } yoki xato matni */
    async get() {
      const a = aud.value;
      if (a === 'one') { if (!player || codeNorm(code.value) !== player.code) { player = await resolve(code.value); showPlayer(player); } if (!player) throw new Error('O‘yinchi ID sini kiriting va “Topish” ni bosing.'); return { audience: a, ids: [player.id], label: `o‘yinchi ${player.code}` }; }
      if (a === 'selected') { if (!ctx.sel.size) throw new Error('Kamida bitta o‘yinchini tanlang.'); return { audience: a, ids: [...ctx.sel.values()], label: `${ctx.sel.size} ta tanlangan o‘yinchi` }; }
      return { audience: a, ids: null, label: AUD[a].toLowerCase() };
    },
  };
}

// =====================================================================================================================
// 3) TANGA VA OLMOS TARQATISH
// =====================================================================================================================
export function grantsView(ctx, opts = {}) {
  const el = h('div.adm-view'), S = ctx.S;
  const pick = audiencePicker(ctx, opts);
  const coins = numIn({ value: '', max: 1e6, placeholder: '0' }), gems = numIn({ value: '', max: 1e5, placeholder: '0' }), note = textIn({ max: 200, placeholder: 'Masalan: Turnir g‘olibiga sovg‘a' });
  coins.name = 'coins'; gems.name = 'diamonds'; note.name = 'note';
  const send = btn('Yuborish', null, 'gold', 'i-gem');
  const hist = h('div.adm-list'); let off = 0;
  send.addEventListener('click', () => busy(send, async () => {
    let a; try { a = await pick.get(); } catch (e) { toast(e.message || errText(e), 'err'); return; }
    const c = coins.val ?? 0, d = gems.val ?? 0;
    if ((coins.value && coins.val === null) || (gems.value && gems.val === null)) { toast('Miqdor noto‘g‘ri: tanga 0–1 000 000, olmos 0–100 000.', 'err'); return; }
    if (c + d === 0) { toast('Tanga yoki olmos miqdorini kiriting.', 'err'); return; }
    let n; try { n = (await S.call('tr_admin_audience', { p_audience: a.audience, p_ids: a.ids })).targets; } catch (e) { toast(errText(e), 'err'); return; }
    if (!n) { toast('Bu guruhda o‘yinchi yo‘q.', 'err'); return; }
    const what = [c ? `${num(c)} tanga` : '', d ? `${num(d)} olmos` : ''].filter(Boolean).join(' va ');
    if (!await confirmBox({ title: 'Sovg‘ani tasdiqlang', text: `${num(n)} ta o‘yinchiga (${a.label}) har biriga ${what} yuboriladi. O‘yinchi o‘yinni ochganda oladi.`, yes: 'Yuborish' })) return;
    try {
      const r = await S.call('tr_admin_grant', { p_audience: a.audience, p_ids: a.ids, p_coins: c, p_diamonds: d, p_note: note.value.trim() });
      toast(`Yuborildi: ${num(r.targets)} ta o‘yinchi.`); coins.value = ''; gems.value = ''; note.value = ''; off = 0; loadHist();
    } catch (e) { toast(errText(e), 'err'); }
  }));
  const item = (g) => h('div.adm-li',
    h('div.adm-li-ic', ic(g.diamonds ? 'i-gem' : 'i-coin')),
    h('div.adm-li-m', h('b', [g.coins ? `${num(g.coins)} tanga` : '', g.diamonds ? `${num(g.diamonds)} olmos` : '', ...(g.items || [])].filter(Boolean).join(' + ')),
      h('small', `${AUD[g.audience] || g.audience}${g.player ? ` · ${g.player}` : ''} · ${when(g.at)}${g.note ? ` · ${g.note}` : ''}`)),
    h('div.adm-li-r', h('b', `${num(g.claimed)} / ${num(g.targets)}`), h('small', 'oldi')));
  async function loadHist(more) {
    if (!more) hist.replaceChildren(loading());
    try {
      const list = await S.call('tr_admin_grants', { p_offset: off });
      if (!more) hist.replaceChildren();
      hist.querySelector('.adm-more')?.remove();
      if (!list.length && !off) hist.append(empty('i-gem', 'Hali sovg‘a yuborilmagan'));
      hist.append(...list.map(item));
      if (list.length === 30) hist.append(btn('Ko‘proq', () => { off += 30; loadHist(true); }, 'ghost.adm-more'));
    } catch (e) { hist.replaceChildren(failBox(e, () => loadHist())); }
  }
  el.append(
    h('div.adm-head', h('div', h('h2', 'Tanga va olmos tarqatish'), h('p', 'Sovg‘a o‘yinchiga keyingi aloqada beriladi (o‘yin ochiq bo‘lsa 3 daqiqagacha). Har bir yuborish tarixga yoziladi.'))),
    card('Yangi sovg‘a', 'i-gem', pick.el, h('div.adm-row.wrap', field('Tanga', coins, '0 – 1 000 000'), field('Olmos', gems, '0 – 100 000')), field('Izoh', note, 'O‘yinchiga ko‘rinmaydi, faqat tarixda'), h('div.adm-actions', send)),
    card('Tarix', 'o-clock', hist),
  );
  loadHist();
  return { el };
}

// =====================================================================================================================
// 4) REKLAMA
// =====================================================================================================================
/** Rasmni kichraytiradi: WebP (bo'lmasa JPEG), eng uzun tomoni ≤ 1080 px, hajmi ≤ ~290 KB */
export async function prepareImage(file) {
  if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Faqat PNG, JPEG, WebP yoki GIF rasm.');
  if (file.size > 15e6) throw new Error('Rasm juda katta (15 MB dan oshmasin).');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Rasmni o‘qib bo‘lmadi.')); i.src = url; });
    for (const [side, q] of [[1080, 0.86], [1080, 0.74], [900, 0.7], [720, 0.66], [600, 0.6], [480, 0.55]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      let d = c.toDataURL('image/webp', q);
      if (!d.startsWith('data:image/webp')) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#0b2a74'; g.fillRect(0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); }
      const bytes = Math.floor((d.length - d.indexOf(',') - 1) * 3 / 4);
      if (bytes <= 290000) return { data: d, w: c.width, h: c.height, bytes };
    }
    throw new Error('Rasmni 300 KB gacha kichraytirib bo‘lmadi.');
  } finally { URL.revokeObjectURL(url); }
}
export function adsView(ctx) {
  const el = h('div.adm-view'), S = ctx.S; let editor = null;
  const thumbs = new Map();
  const thumb = (a) => {
    const box = h('div.adm-thumb', ic('o-image'));
    if (a.image) {
      const k = `${a.id}:${a.image_ver}`;
      if (!thumbs.has(k)) thumbs.set(k, S.call('tr_admin_ad_image', { p_ad: a.id }).then((r) => r.src).catch(() => null));
      thumbs.get(k).then((src) => { if (src) { const i = new Image(); i.alt = ''; i.src = src; box.replaceChildren(i); } });
    }
    return box;
  };
  const list = h('div.adm-list');
  const item = (a) => {
    const [st, cls] = STATE[a.state] || STATE.off, ctr = a.views ? `${dec(a.clicks / a.views * 100)}%` : '—';
    return h('div.adm-ad',
      thumb(a),
      h('div.adm-ad-m', h('div.adm-ad-t', h('b', a.title), chip(st, cls)), h('small', host(a.url)), h('div.adm-chips', a.placements.map((p) => chip(PLACE[p] || p))),
        h('div.adm-ad-n', h('span', ic('o-eye'), `${num(a.views)} ko‘rish`, h('em', ` (${num(a.viewers)} kishi)`)), h('span', ic('o-link'), `${num(a.clicks)} bosish`), h('span', ic('o-chart'), `CTR ${ctr}`))),
      h('div.adm-ad-a',
        toggle(a.enabled, async (v) => { try { await S.call('tr_admin_ad_save', { p_ad: { ...a, enabled: v }, p_image: null }); toast(v ? 'Reklama yoqildi.' : 'Reklama o‘chirildi.'); ctx.refreshGame(); load(); } catch (e) { toast(errText(e), 'err'); load(); } }, 'Yoqilgan'),
        btn('', () => openEditor(a), 'ghost.icon', 'o-edit', { 'aria-label': 'Tahrirlash' }),
        btn('', async () => {
          if (!await confirmBox({ title: 'Reklamani o‘chirish', text: `“${a.title}” butunlay o‘chiriladi (statistikasi bilan). Buni qaytarib bo‘lmaydi.`, yes: 'O‘chirish', danger: true })) return;
          try { await S.call('tr_admin_ad_delete', { p_id: a.id }); toast('Reklama o‘chirildi.'); ctx.refreshGame(); load(); } catch (e) { toast(errText(e), 'err'); }
        }, 'ghost.icon.danger', 'o-trash', { 'aria-label': 'O‘chirish' })));
  };
  async function load() {
    list.replaceChildren(loading());
    try { const ads = await S.call('tr_admin_ads'); list.replaceChildren(...(ads.length ? ads.map(item) : [empty('o-mega', 'Hali reklama yo‘q. “Yangi reklama” tugmasini bosing.')])); } catch (e) { list.replaceChildren(failBox(e, load)); }
  }
  function openEditor(a = null) {
    const m = { title: a?.title || '', body: a?.body || '', button: a?.button || 'Batafsil', url: a?.url || 'https://', placements: [...(a?.placements || ['menu'])], enabled: a ? a.enabled : true,
      starts_at: a?.starts_at || null, ends_at: a?.ends_at || null, priority: a?.priority || 0 };
    let image = null, removeImg = false, dirty = false;
    const mark = () => { dirty = true; paintPrev(); };
    const title = textIn({ value: m.title, max: 60, placeholder: 'Masalan: Yangi do‘kon ochildi', onInput: () => { m.title = title.value; mark(); } });
    const body = textIn({ value: m.body, max: 200, area: true, placeholder: 'Qisqa tavsif (ixtiyoriy)', onInput: () => { m.body = body.value; mark(); } });
    const button = textIn({ value: m.button, max: 24, onInput: () => { m.button = button.value; mark(); } });
    const url = textIn({ value: m.url, max: 500, type: 'url', onInput: () => { m.url = url.value.trim(); url.classList.toggle('bad', !safeUrl(m.url)); mark(); } }); url.autocapitalize = 'off';
    title.name = 'title'; body.name = 'body'; button.name = 'button'; url.name = 'url';
    const places = h('div.adm-checks', Object.entries(PLACE).map(([k, v]) => {
      const b = h('button.adm-check', { type: 'button', role: 'checkbox', 'aria-checked': String(m.placements.includes(k)) }, ic('o-check'), h('span', v));
      b.addEventListener('click', () => { const on = !m.placements.includes(k); m.placements = on ? [...m.placements, k] : m.placements.filter((x) => x !== k); b.setAttribute('aria-checked', String(on)); mark(); });
      return b;
    }));
    const starts = h('input.adm-in', { type: 'datetime-local', value: toLocalInput(m.starts_at), onchange: () => { m.starts_at = fromLocalInput(starts.value); mark(); } });
    const ends = h('input.adm-in', { type: 'datetime-local', value: toLocalInput(m.ends_at), onchange: () => { m.ends_at = fromLocalInput(ends.value); mark(); } });
    const prio = numIn({ value: m.priority, max: 100, onInput: () => { m.priority = prio.val; mark(); } });
    const on = toggle(m.enabled, (v) => { m.enabled = v; mark(); }, 'Yoqilgan');
    // rasm
    const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true });
    const imgBox = h('div.adm-imgbox'), imgInfo = h('small.adm-hint');
    let curSrc = null;
    const paintImg = () => {
      imgBox.replaceChildren(curSrc ? Object.assign(new Image(), { src: curSrc, alt: '' }) : h('div.adm-imgph', ic('o-image'), h('span', 'Rasm yo‘q')));
      rm.hidden = !curSrc; paintPrev();
    };
    const pickB = btn('Rasm yuklash', () => file.click(), 'ghost', 'o-image'), rm = btn('Rasmni olib tashlash', () => { image = null; removeImg = !!a?.image; curSrc = null; imgInfo.textContent = ''; mark(); paintImg(); }, 'ghost.danger', 'o-trash');
    file.addEventListener('change', async () => {
      const f = file.files?.[0]; file.value = ''; if (!f) return;
      try { const r = await prepareImage(f); image = r.data; removeImg = false; curSrc = r.data; imgInfo.textContent = `${r.w}×${r.h}, ${Math.round(r.bytes / 1024)} KB`; mark(); paintImg(); } catch (e) { toast(e.message, 'err'); }
    });
    if (a?.image) S.call('tr_admin_ad_image', { p_ad: a.id }).then((r) => { if (!image && !removeImg && r.src) { curSrc = r.src; paintImg(); } }).catch(() => {});
    // ko'rinish (o'yinchiga qanday ko'rinadi)
    const prev = h('div.adm-adprev');
    function paintPrev() {
      prev.replaceChildren(h('div.card.adcard.preview', h('div.adcard-img', curSrc ? Object.assign(new Image(), { src: curSrc, alt: '' }) : ic('o-mega')),
        h('span.adcard-txt', h('b', m.title || 'Sarlavha'), m.body ? h('small', m.body) : null), h('span.adcard-go', m.button || 'Batafsil'), h('span.tag.adtag', 'Reklama')));
    }
    const save = btn(a ? 'Saqlash' : 'Reklamani qo‘shish', null, 'gold', 'o-save');
    save.addEventListener('click', () => busy(save, async () => {
      if ((m.title || '').trim().length < 2) { toast('Sarlavha kamida 2 belgi bo‘lsin.', 'err'); return; }
      if (!safeUrl(m.url)) { toast('Havola https:// bilan boshlanadigan to‘liq manzil bo‘lsin.', 'err'); return; }
      if (!m.placements.length) { toast('Kamida bitta joyni tanlang.', 'err'); return; }
      if (m.priority === null) { toast('Ustuvorlik 0 – 100 oralig‘ida bo‘lsin.', 'err'); return; }
      if (m.starts_at && m.ends_at && m.ends_at <= m.starts_at) { toast('Tugash vaqti boshlanishdan keyin bo‘lsin.', 'err'); return; }
      try {
        await S.call('tr_admin_ad_save', { p_ad: { ...(a ? { id: a.id } : {}), title: m.title.trim(), body: m.body.trim(), button: m.button.trim() || 'Batafsil', url: m.url, placements: m.placements, enabled: m.enabled, starts_at: m.starts_at, ends_at: m.ends_at, priority: m.priority, remove_image: removeImg }, p_image: image });
        dirty = false; toast(a ? 'Reklama saqlandi.' : 'Reklama qo‘shildi.'); ctx.refreshGame(); close(); load();
      } catch (e) { toast(errText(e), 'err'); }
    }));
    const close = () => { editor?.el.remove(); editor = null; listWrap.hidden = false; };
    const box = h('div.adm-editor',
      h('div.adm-head', h('div', h('h2', a ? 'Reklamani tahrirlash' : 'Yangi reklama'), h('p', 'Reklama faqat menyu, do‘kon va o‘yin tugagan oynada chiqadi — yugurish paytida hech qachon.')), btn('Orqaga', async () => { if (!dirty || await confirmBox({ title: 'Saqlanmagan o‘zgarishlar', text: 'O‘zgarishlar bekor qilinsinmi?', yes: 'Bekor qilish', no: 'Qolish', danger: true })) close(); }, 'ghost', 'i-back')),
      h('div.adm-grid2',
        card('Ma’lumot', 'o-edit', field('Nomi (sarlavha)', title, '2 – 60 belgi'), field('Tavsif', body, 'ixtiyoriy, 200 belgigacha'), h('div.adm-row.wrap', field('Tugma matni', button), field('Ustuvorlik', prio, '0 – 100, kattasi oldin')), field('Havola (tugma bosilganda ochiladi)', url, 'faqat https://'),
          field('Qayerda ko‘rinadi', places), h('div.adm-row.wrap', field('Boshlanishi', starts, 'ixtiyoriy'), field('Tugashi', ends, 'ixtiyoriy')), h('label.adm-onoff.big', h('span', 'Yoqilgan'), on)),
        h('div.adm-stack', card('Rasm', 'o-image', imgBox, imgInfo, h('div.adm-actions', pickB, rm), file, h('p.adm-sub', 'Rasm avtomatik kichraytiriladi (WebP, 1080 px gacha, 300 KB gacha).')),
          card('O‘yinchiga ko‘rinishi', 'o-eye', prev), h('div.adm-actions.end', save))));
    paintImg(); paintPrev();
    listWrap.hidden = true; editor = { el: box, back: async () => { box.querySelector('.adm-head .adm-btn').click(); return true; }, dirty: () => dirty };
    el.append(box); box.scrollIntoView?.({ block: 'start' });
  }
  const listWrap = h('div', h('div.adm-head', h('div', h('h2', 'Reklama'), h('p', 'Ko‘rishlar — o‘yinchiga ko‘rsatilgan marta (bir o‘yinchidan kuniga ko‘pi bilan 20), bosishlar — havolaga o‘tishlar.')), btn('Yangi reklama', () => openEditor(), 'gold', 'o-mega')), list);
  el.append(listWrap); load();
  return { el, back: () => (editor ? (editor.back(), true) : false), leave: async () => !editor?.dirty() || confirmBox({ title: 'Saqlanmagan o‘zgarishlar', text: 'Reklamadagi o‘zgarishlar saqlanmagan. Bekor qilinsinmi?', yes: 'Bekor qilish', no: 'Qolish', danger: true }) };
}

// =====================================================================================================================
// 5) O'YIN SOZLAMALARI: iqtisod, missiyalar, tezlik, bonuslar, do'kon, bildirishnoma, tadbirlar
// =====================================================================================================================
export function gameView(ctx, opts = {}) {
  const el = h('div.adm-view'), S = ctx.S; let C = null, sub = opts.sub || 'economy', cur = null;
  const body = h('div.adm-subbody');
  const SUBS = [['economy', 'Iqtisod', 'i-coin'], ['missions', 'Missiyalar', 'i-task'], ['speed', 'Tezlik', 'i-bolt'], ['powers', 'Bonuslar', 'i-shield'], ['shop', 'Do‘kon', 'i-shop'], ['notice', 'Bildirishnoma', 'o-mega'], ['events', 'Tadbirlar', 'i-star']];
  const tabs = seg(SUBS, sub, async (v) => { if (cur?.dirty?.() && !await leaveGuard(() => true)()) { tabs.set(sub); return; } sub = v; show(); }, 'tabs');
  /** Bo'lim formasi: qiymatlar — .get() (noto'g'ri bo'lsa null), saqlash — config_set */
  const sectionForm = (section, title, note, build) => {
    const v = C.sections?.[section] || {}; const f = build(v); let saved = JSON.stringify(f.get());
    const bar = saveBar(async () => {
      const val = f.get(); if (!val) { toast('Ba’zi qiymatlar noto‘g‘ri (qizil bilan belgilangan).', 'err'); return; }
      if (val._err) { toast(val._err, 'err'); return; }
      try { await S.call('tr_admin_config_set', { p_section: section, p_value: val }); C.sections = { ...C.sections, [section]: val }; saved = JSON.stringify(val); bar.show(false); toast('Saqlandi. O‘yinchilarda keyingi aloqada qo‘llanadi.'); ctx.refreshGame(); } catch (e) { toast(errText(e), 'err'); }
    }, () => show());
    const watch = () => bar.show(JSON.stringify(f.get()) !== saved);
    f.el.addEventListener('input', watch); f.el.addEventListener('click', () => setTimeout(watch));
    cur = { dirty: () => JSON.stringify(f.get()) !== saved };
    return h('div', h('div.adm-head', h('div', h('h2', title), h('p', note))), f.el, bar);
  };
  const nf = (label, v, d, min, max, step = 1, int = true, hint = '') => { const i = numIn({ value: v ?? d, min, max, step, int }); return [field(label, i, hint || `asl: ${dec(d)} · ${dec(min)} – ${dec(max)}`), i]; };
  const forms = {
    economy: () => sectionForm('economy', 'Iqtisod', 'Tangalar va olmoslar qancha berilishi, obuna imtiyozlari, yangi o‘yinchiga sovg‘a.', (v) => {
      const D = DEFAULTS.economy, P = DEFAULTS.perks;
      const [f1, coinMul] = nf('Yugurishdagi tangalar ko‘paytmasi', v.coinMul, D.coinMul, 0.5, 5, 0.1, false);
      const [f2, gemD] = nf('Yo‘ldagi har bir javohir — olmos', v.gemDiamonds, D.gemDiamonds, 0, 10);
      const [f3, dailyD] = nf('Kunlik sinov uchun olmos', v.dailyDiamonds, D.dailyDiamonds, 0, 100);
      const [f4, wc] = nf('Yangi o‘yinchiga tanga', v.welcomeCoins, D.welcomeCoins, 0, 1e5);
      const [f5, wd] = nf('Yangi o‘yinchiga olmos', v.welcomeDiamonds, D.welcomeDiamonds, 0, 1000);
      const perk = (t) => { const o = v.perks?.[t] || {}, d = P[t]; const [a, m] = nf('Tangalar ko‘paytmasi', o.coinMul, d.coinMul, 1, 5, 0.1, false); const [b, c] = nf('Har kuni tanga', o.dailyCoins, d.dailyCoins, 0, 1e5); const [e, g] = nf('Har kuni olmos', o.dailyDiamonds, d.dailyDiamonds, 0, 1000); return { el: card(t === 'vip' ? 'VIP imtiyozlari' : 'Premium imtiyozlari', 'o-crown', h('div.adm-row.wrap', a, b, e)), get: () => (m.val === null || c.val === null || g.val === null ? null : { coinMul: m.val, dailyCoins: c.val, dailyDiamonds: g.val }) }; };
      const pr = perk('premium'), vp = perk('vip');
      return { el: h('div', card('Umumiy', 'i-coin', h('div.adm-row.wrap', f1, f2, f3)), card('Yangi o‘yinchi sovg‘asi', 'i-gem', h('div.adm-row.wrap', f4, f5), h('p.adm-sub', '0 dan katta bo‘lsa, har bir yangi o‘yinchi birinchi ochilishda oladi.')), pr.el, vp.el),
        get: () => { const x = { coinMul: coinMul.val, gemDiamonds: gemD.val, dailyDiamonds: dailyD.val, welcomeCoins: wc.val, welcomeDiamonds: wd.val, perks: { premium: pr.get(), vip: vp.get() } }; return Object.values(x).some((y) => y === null) || !x.perks.premium || !x.perks.vip ? null : x; } };
    }),
    missions: () => sectionForm('missions', 'Missiyalar va mukofotlar', 'Missiya mukofotlari, yutuq va daraja mukofoti ko‘paytmasi, kunlik sinov. Kamida 3 ta missiya yoqilgan bo‘ladi.', (v) => {
      const [f1, rm] = nf('Missiya tanga mukofoti ko‘paytmasi', v.rewardMul, 1, 0, 10, 0.1, false);
      const [f2, am] = nf('Yutuq tanga mukofoti ko‘paytmasi', v.achMul, 1, 0, 10, 0.1, false);
      const [f3, lm] = nf('Daraja tanga mukofoti ko‘paytmasi', v.levelMul, 1, 0, 10, 0.1, false);
      const [f4, dc] = nf('Kunlik sinov uchun tanga', v.dailyCoins, DEFAULTS.daily.coins, 0, 1e5);
      const rows = MISSIONS.map((mm) => {
        const o = v.list?.[mm.id] || {}, d = DEFAULTS.missions[mm.id];
        const c = numIn({ value: o.coins ?? d.coins, max: 1e5 }), x = numIn({ value: o.xp ?? d.xp, max: 1e5 }), on = toggle(o.enabled !== false, null, 'Yoqilgan');
        return { el: h('div.adm-mis', h('div.adm-mis-n', h('b', missionName(mm)), h('small', `asl: ${num(d.coins)} tanga, ${num(d.xp)} XP`)), field('Tanga', c), field('XP', x), h('label.adm-onoff', h('span', 'Yoqilgan'), on)), get: () => (c.val === null || x.val === null ? null : [mm.id, { coins: c.val, xp: x.val, enabled: on.on }]), on };
      });
      return { el: h('div', card('Mukofotlar', 'i-cup', h('div.adm-row.wrap', f1, f2, f3, f4)), card(`Missiyalar (${MISSIONS.length})`, 'i-task', h('div.adm-mislist', rows.map((r) => r.el)))),
        get: () => {
          const list = rows.map((r) => r.get()); if ([rm.val, am.val, lm.val, dc.val].includes(null) || list.includes(null)) return null;
          if (rows.filter((r) => r.on.on).length < 3) return { _err: 'Kamida 3 ta missiya yoqilgan bo‘lsin.' };
          return { rewardMul: rm.val, achMul: am.val, levelMul: lm.val, dailyCoins: dc.val, list: Object.fromEntries(list) };
        } };
    }),
    speed: () => sectionForm('speed', 'O‘yin tezligi', 'Keyingi yugurishdan qo‘llanadi (o‘yin paytida tezlik o‘zgarmaydi).', (v) => {
      const D = DEFAULTS.speed;
      const [a, s] = nf('Boshlang‘ich tezlik, m/s', v.start, D.start, 10, 16, 0.5, false), [b, m] = nf('Eng yuqori tezlik, m/s', v.max, D.max, 24, 32, 0.5, false), [c, r] = nf('Eng yuqori tezlikkacha masofa, m', v.ramp, D.ramp, 2500, 5000, 50);
      return { el: card('Tezlik', 'i-bolt', h('div.adm-row.wrap', a, b, c), h('p.adm-sub', `Hozirgi: ${dec(s.val * 3.6)} → ${dec(m.val * 3.6)} km/soat`)), get: () => (s.val === null || m.val === null || r.val === null ? null : { start: s.val, max: m.val, ramp: r.val }) };
    }),
    powers: () => sectionForm('powers', 'Bonuslar davomiyligi', 'Har bir bonus necha soniya ishlaydi: asosiy vaqt + har bir kuchaytirish darajasi uchun qo‘shimcha.', (v) => {
      const rows = POWER_TYPES.map((k) => {
        const o = v[k] || {}, d = DEFAULTS.powers[k], jet = k === 'jetpack';
        const [a, b] = nf('Asosiy, soniya', o.base, d.base, 3, jet ? 8 : 40, 0.5, false), [c, e] = nf('Har daraja, +soniya', o.per, d.per, 0, jet ? 1.5 : 8, 0.1, false);
        return { el: card(k === 'shield' ? `${tuz('p.shield')} (qalqon)` : tuz(`p.${k}`), `i-${k}`, h('div.adm-row.wrap', a, c)), get: () => (b.val === null || e.val === null ? null : [k, { base: b.val, per: e.val }]) };
      });
      return { el: h('div.adm-grid2', rows.map((r) => r.el)), get: () => { const l = rows.map((r) => r.get()); return l.includes(null) ? null : Object.fromEntries(l); } };
    }),
    shop: () => sectionForm('shop', 'Do‘kon bo‘limlari', 'O‘chirilgan bo‘lim do‘konda ko‘rinmaydi. Kamida bittasi yoqilgan qoladi.', (v) => {
      const NAMES = { powers: 'Bonuslar', heroes: 'Qahramonlar', style: 'Aksessuarlar', items: 'Maxsus buyumlar', coins: 'Olmos va tanga paketlari', vip: 'VIP va Premium' };
      const ts = SHOP_TABS.map((k) => ({ k, t: toggle(v.tabs?.[k] !== false, null, NAMES[k]) }));
      return { el: card('Bo‘limlar', 'i-shop', h('div.adm-tabsw', ts.map(({ k, t }) => h('label.adm-onoff.big', h('span', NAMES[k]), t)))), get: () => (ts.some((x) => x.t.on) ? { tabs: Object.fromEntries(ts.map((x) => [x.k, x.t.on])) } : null) };
    }),
    notice: () => sectionForm('notice', 'O‘yindagi bildirishnoma', 'Menyuda O‘YNASH tugmasi ustida ko‘rinadigan qisqa e’lon.', (v) => {
      const on = toggle(v.enabled === true, null, 'Ko‘rsatish'), text = textIn({ value: v.text || '', max: 140, placeholder: 'Masalan: Bugun kechqurun yangi tadbir boshlanadi!' });
      const color = seg([['gold', 'Oltin'], ['blue', 'Ko‘k'], ['green', 'Yashil'], ['red', 'Qizil']], v.color || 'gold', () => paint(), 'small');
      const until = h('input.adm-in', { type: 'datetime-local', value: toLocalInput(v.until) });
      const prev = h('div.adm-noticeprev'); const paint = () => prev.replaceChildren(h(`div.feed-item.notice.c-${color.value}`, ic('o-mega'), h('span.ft', text.value || 'Bildirishnoma matni')));
      text.addEventListener('input', paint); paint();
      return { el: h('div', card('Bildirishnoma', 'o-mega', h('label.adm-onoff.big', h('span', 'Ko‘rsatish'), on), field('Matn', text, '140 belgigacha'), field('Rang', color), field('Qachongacha', until, 'ixtiyoriy: bo‘sh bo‘lsa, o‘chirilguncha'), field('Ko‘rinishi', prev))),
        get: () => { const t = text.value.trim(); if (on.on && !t) return null; return { enabled: on.on, text: t, color: color.value, until: fromLocalInput(until.value) }; } };
    }),
    events: () => eventsForm(),
  };
  function eventsForm() {
    const box = h('div'), list = h('div.adm-list'); cur = null;
    const load = async () => {
      list.replaceChildren(loading());
      try {
        const evs = await S.call('tr_admin_events');
        list.replaceChildren(...(evs.length ? evs.map((e) => {
          const [st, cls] = STATE[e.state] || STATE.off;
          const fx = [e.coin_mul > 1 ? `tangalar ×${dec(e.coin_mul)}` : '', e.diamond_mul > 1 ? `olmos ×${dec(e.diamond_mul)}` : '', e.shop_discount ? `do‘konda −${e.shop_discount}%` : ''].filter(Boolean).join(' · ') || 'ta’sirsiz (faqat e’lon)';
          return h('div.adm-li', h('div.adm-li-ic', ic('i-star')), h('div.adm-li-m', h('b', e.title, ' ', chip(st, cls)), h('small', `${when(e.starts_at)} → ${when(e.ends_at)} · ${fx}`)),
            h('div.adm-li-r.row', btn('', () => edit(e), 'ghost.icon', 'o-edit', { 'aria-label': 'Tahrirlash' }), btn('', async () => {
              if (!await confirmBox({ title: 'Tadbirni o‘chirish', text: `“${e.title}” o‘chiriladi.`, yes: 'O‘chirish', danger: true })) return;
              try { await S.call('tr_admin_event_delete', { p_id: e.id }); toast('Tadbir o‘chirildi.'); ctx.refreshGame(); load(); } catch (err) { toast(errText(err), 'err'); }
            }, 'ghost.icon.danger', 'o-trash', { 'aria-label': 'O‘chirish' })));
        }) : [empty('i-star', 'Tadbirlar yo‘q')]));
      } catch (e) { list.replaceChildren(failBox(e, load)); }
    };
    const edit = (e = null) => {
      const now = Date.now();
      const title = textIn({ value: e?.title || '', max: 60, placeholder: 'Masalan: Navro‘z bayrami' }), bodyT = textIn({ value: e?.body || '', max: 200, area: true, placeholder: 'Qisqa tavsif (ixtiyoriy)' });
      const a = h('input.adm-in', { type: 'datetime-local', value: toLocalInput(e?.starts_at || new Date(now).toISOString()) }), b = h('input.adm-in', { type: 'datetime-local', value: toLocalInput(e?.ends_at || new Date(now + 3 * 864e5).toISOString()) });
      const cm = numIn({ value: e?.coin_mul ?? 1, min: 1, max: 5, step: 0.1, int: false }), dm = numIn({ value: e?.diamond_mul ?? 1, min: 1, max: 5, step: 0.1, int: false }), dc = numIn({ value: e?.shop_discount ?? 0, max: 90 });
      const on = toggle(e ? e.enabled : true, null, 'Yoqilgan');
      const save = btn(e ? 'Saqlash' : 'Tadbir qo‘shish', null, 'gold', 'o-save');
      save.addEventListener('click', () => busy(save, async () => {
        const s = fromLocalInput(a.value), en = fromLocalInput(b.value);
        if (title.value.trim().length < 2) { toast('Sarlavha kamida 2 belgi bo‘lsin.', 'err'); return; }
        if (!s || !en || en <= s) { toast('Tugash vaqti boshlanishdan keyin bo‘lsin.', 'err'); return; }
        if (new Date(en) - new Date(s) > 90 * 864e5) { toast('Tadbir ko‘pi bilan 90 kun davom etadi.', 'err'); return; }
        if ([cm.val, dm.val, dc.val].includes(null)) { toast('Ta’sir qiymatlari noto‘g‘ri.', 'err'); return; }
        try { await S.call('tr_admin_event_save', { p_event: { ...(e ? { id: e.id } : {}), title: title.value.trim(), body: bodyT.value.trim(), starts_at: s, ends_at: en, coin_mul: cm.val, diamond_mul: dm.val, shop_discount: dc.val, enabled: on.on } }); toast('Tadbir saqlandi.'); ctx.refreshGame(); form.remove(); load(); } catch (err) { toast(errText(err), 'err'); }
      }));
      const form = card(e ? 'Tadbirni tahrirlash' : 'Yangi tadbir', 'i-star', field('Sarlavha', title), field('Tavsif', bodyT), h('div.adm-row.wrap', field('Boshlanishi', a), field('Tugashi', b, '90 kungacha')),
        h('div.adm-row.wrap', field('Tangalar ×', cm, '1 – 5'), field('Olmos ×', dm, '1 – 5'), field('Do‘kon chegirmasi, %', dc, '0 – 90')), h('label.adm-onoff.big', h('span', 'Yoqilgan'), on), h('div.adm-actions', btn('Bekor qilish', () => form.remove(), 'ghost'), save));
      box.querySelector('.adm-card.form')?.remove(); form.classList.add('form'); list.before(form); form.scrollIntoView?.({ block: 'start' });
    };
    box.append(h('div.adm-head', h('div', h('h2', 'Maxsus tadbirlar'), h('p', 'Tadbir vaqtida tangalar va olmoslar ko‘payadi yoki do‘konda chegirma bo‘ladi; menyuda ko‘rinadi.')), btn('Yangi tadbir', () => edit(), 'gold', 'i-star')), list);
    load(); return box;
  }
  async function show() {
    cur = null; body.replaceChildren(loading());
    if (sub !== 'events' && !C) { try { C = await S.call('tr_admin_config'); } catch (e) { body.replaceChildren(failBox(e, show)); return; } }
    body.replaceChildren(forms[sub]());
  }
  el.append(tabs, body); show();
  return { el, leave: async () => !cur?.dirty?.() || leaveGuard(() => true)() };
}

// =====================================================================================================================
// 6) XABARLAR
// =====================================================================================================================
export function messagesView(ctx, opts = {}) {
  const el = h('div.adm-view'), S = ctx.S;
  const pick = audiencePicker(ctx, opts);
  const title = textIn({ max: 60, placeholder: 'Sarlavha' }), body = textIn({ max: 500, area: true, placeholder: 'Xabar matni (500 belgigacha)' });
  title.name = 'title'; body.name = 'body';
  const send = btn('Yuborish', null, 'gold', 'o-mail');
  const hist = h('div.adm-list'); let off = 0;
  send.addEventListener('click', () => busy(send, async () => {
    let a; try { a = await pick.get(); } catch (e) { toast(e.message || errText(e), 'err'); return; }
    if (title.value.trim().length < 2) { toast('Sarlavha kamida 2 belgi bo‘lsin.', 'err'); return; }
    if (!body.value.trim()) { toast('Xabar matnini yozing.', 'err'); return; }
    let n; try { n = (await S.call('tr_admin_audience', { p_audience: a.audience, p_ids: a.ids })).targets; } catch (e) { toast(errText(e), 'err'); return; }
    if (!n) { toast('Bu guruhda o‘yinchi yo‘q.', 'err'); return; }
    if (!await confirmBox({ title: 'Xabarni yuborish', text: `“${title.value.trim()}” — ${num(n)} ta o‘yinchiga (${a.label}). O‘yinchi menyuda ko‘radi.`, yes: 'Yuborish' })) return;
    try { const r = await S.call('tr_admin_message_send', { p_audience: a.audience, p_ids: a.ids, p_title: title.value.trim(), p_body: body.value.trim() }); toast(`Yuborildi: ${num(r.targets)} ta o‘yinchi.`); title.value = ''; body.value = ''; off = 0; loadHist(); } catch (e) { toast(errText(e), 'err'); }
  }));
  async function loadHist(more) {
    if (!more) hist.replaceChildren(loading());
    try {
      const list = await S.call('tr_admin_messages', { p_offset: off });
      if (!more) hist.replaceChildren(); hist.querySelector('.adm-more')?.remove();
      if (!list.length && !off) hist.append(empty('o-mail', 'Hali xabar yuborilmagan'));
      hist.append(...list.map((m) => h('div.adm-li', h('div.adm-li-ic', ic('o-mail')), h('div.adm-li-m', h('b', m.title), h('small', `${AUD[m.audience] || m.audience} · ${when(m.at)}`), h('p.adm-msgb', m.body)), h('div.adm-li-r', h('b', `${num(m.read)} / ${num(m.targets)}`), h('small', 'o‘qidi')))));
      if (list.length === 30) hist.append(btn('Ko‘proq', () => { off += 30; loadHist(true); }, 'ghost.adm-more'));
    } catch (e) { hist.replaceChildren(failBox(e, () => loadHist())); }
  }
  el.append(h('div.adm-head', h('div', h('h2', 'Foydalanuvchilarga xabar'), h('p', 'Xabar o‘yinchiga menyuda oyna bo‘lib chiqadi (yugurish paytida emas). 30 kun saqlanadi.'))),
    card('Yangi xabar', 'o-mail', pick.el, field('Sarlavha', title, '2 – 60 belgi'), field('Matn', body), h('div.adm-actions', send)), card('Yuborilganlar', 'o-clock', hist));
  loadHist();
  return { el };
}

// =====================================================================================================================
// 7) O'YINCHILAR
// =====================================================================================================================
/** O'yinchi ranki: qurilmasi xabar bergan holat (ranklar, nishon, kiyim, qobiliyatlar) va akkauntdagi doimiy mahsulotlar */
function rankCard(p) {
  const rs = p.rank_state || {}, R = (id) => RANKS.find((r) => r.id === id), own = (rs.own || []).map(R).filter(Boolean);
  const kv = (k, v) => [h('span', k), h('b', v)];
  const abil = Object.entries(rs.abil || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}/10`).join(' · ');
  return card('Rank va premium', 'i-rank',
    h('div.adm-kv', kv('Eng yuqori rank', p.rank_top ? `${R(p.rank_top)?.n}. ${R(p.rank_top)?.name}` : '—'), kv('Ranklari', own.length ? own.map((r) => r.name).join(', ') : 'yo‘q'),
      kv('Profil nishoni', rs.badge ? R(rs.badge)?.name : '—'), kv('Kiyimi', rs.outfit ? `${R(rs.outfit)?.name} kiyimi` : '—'), kv('Qobiliyatlar', abil || '—'),
      kv('Premium buyumlari', (rs.prem || []).length ? rs.prem.join(', ') : '—'), kv('Akkauntda (serverda)', (p.items || []).length ? p.items.map((i) => i.item).join(', ') : '—')),
    h('p.adm-sub', rs.at ? `Qurilma holati: ${when(rs.at)} (faqat ko‘rsatish uchun). “Akkauntda” — admin bergan yoki sotib olingan, qurilmadan o‘chsa ham qaytadi.` : 'Qurilma hali rank holatini yubormagan (eski versiya yoki aloqa bo‘lmagan).'));
}

export function playersView(ctx) {
  const el = h('div.adm-view'), S = ctx.S; let off = 0, sort = 'recent', q = '', detail = null, timer = 0;
  const list = h('div.adm-list'), total = h('span.adm-sub');
  const search = textIn({ max: 12, placeholder: 'ID bo‘yicha qidirish (masalan K7QF)' }); search.classList.add('code'); search.autocapitalize = 'characters';
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { q = search.value.trim(); off = 0; load(); }, 350); });
  const sorts = seg([['recent', 'So‘nggi faol'], ['best', 'Eng uzoq'], ['coins', 'Ko‘p tanga'], ['new', 'Yangilari']], sort, (v) => { sort = v; off = 0; load(); }, 'small wrap');
  const selInfo = h('div.adm-selbar');
  const paintSel = () => selInfo.replaceChildren(...(ctx.sel.size ? [h('span', ic('o-users'), `${ctx.sel.size} ta tanlangan`), btn('Sovg‘a', () => ctx.nav('grants', { audience: 'selected' }), 'ghost', 'i-gem'), btn('Xabar', () => ctx.nav('messages', { audience: 'selected' }), 'ghost', 'o-mail'), btn('Tozalash', () => { ctx.sel.clear(); paintSel(); load(); }, 'ghost')] : []));
  const item = (p) => {
    const chk = h('button.adm-check.mini', { type: 'button', role: 'checkbox', 'aria-checked': String(ctx.sel.has(p.code)), 'aria-label': `${p.code} ni tanlash` }, ic('o-check'));
    chk.addEventListener('click', (e) => { e.stopPropagation(); if (ctx.sel.has(p.code)) ctx.sel.delete(p.code); else ctx.sel.set(p.code, p.id); chk.setAttribute('aria-checked', String(ctx.sel.has(p.code))); paintSel(); });
    return h('div.adm-player', { tabindex: 0, role: 'button', onclick: () => openDetail(p.id), onkeydown: (e) => { if (e.key === 'Enter') openDetail(p.id); } },
      chk, h('i.adm-dot', { class: p.online ? 'on' : '' }),
      h('div.adm-player-m', h('b.code', p.code, p.sub ? chip(p.sub === 'vip' ? 'VIP' : 'Premium', 'gold') : null, p.rank_top ? chip(RANKS.find((r) => r.id === p.rank_top)?.name || p.rank_top, 'rank') : null), h('small', `${p.platform || '?'} · ${p.version || '?'} · ${ago(p.last_seen_at)}`)),
      h('div.adm-player-n', h('span', ic('i-play'), num(p.runs)), h('span', ic('i-flag'), `${num(p.best_distance)} m`), h('span', ic('i-coin'), num(p.coins)), h('span', ic('i-gem'), num(p.diamonds))));
  };
  async function load(more) {
    if (!more) list.replaceChildren(loading());
    try {
      const r = await S.call('tr_admin_players', { p_q: q || null, p_sort: sort, p_offset: off });
      total.textContent = `Jami: ${num(r.total)}`;
      if (!more) list.replaceChildren(); list.querySelector('.adm-more')?.remove();
      if (!r.items.length && !off) list.append(empty('o-users', q ? 'Bu ID bilan o‘yinchi topilmadi' : 'Hali o‘yinchi yo‘q'));
      list.append(...r.items.map(item));
      if (off + r.items.length < r.total) list.append(btn('Ko‘proq', () => { off += 30; load(true); }, 'ghost.adm-more'));
    } catch (e) { list.replaceChildren(failBox(e, () => load())); }
  }
  async function openDetail(id) {
    const box = h('div.adm-editor', loading()); main.hidden = true; el.append(box); detail = box;
    const close = () => { box.remove(); detail = null; main.hidden = false; };
    let p; try { p = await S.call('tr_admin_player', { p_player: id }); } catch (e) { box.replaceChildren(failBox(e, () => { close(); openDetail(id); }), btn('Orqaga', close, 'ghost', 'i-back')); return; }
    const kv = (k, v) => [h('span', k), h('b', v)];
    box.replaceChildren(
      h('div.adm-head', h('div', h('h2.code', p.code, ' ', h('i.adm-dot', { class: p.online ? 'on' : '' })), h('p', `Birinchi ochilish: ${when(p.created_at)} · so‘nggi faollik: ${ago(p.last_seen_at)}`)), btn('Orqaga', close, 'ghost', 'i-back')),
      h('div.adm-actions', btn('Sovg‘a yuborish', () => ctx.nav('grants', { audience: 'one', code: p.code }), 'gold', 'i-gem'), btn('Xabar yuborish', () => ctx.nav('messages', { audience: 'one', code: p.code }), 'ghost', 'o-mail'), btn('Rank berish', () => ctx.nav('ranks', { audience: 'one', code: p.code }), 'ghost', 'i-rank')),
      rankCard(p),
      h('div.adm-grid2',
        card('Ko‘rsatkichlar', 'o-chart', h('div.adm-kv', kv('O‘yinlar', num(p.runs)), kv('O‘ynagan kunlari', num(p.days)), kv('Eng uzoq masofa', `${num(p.best_distance)} m`), kv('Eng ko‘p ochko', num(p.best_score)), kv('Jami masofa', `${num(p.total_distance)} m`), kv('Jami vaqt', `${num(p.total_seconds / 60)} daq`), kv('Yig‘ilgan tangalar', num(p.coins_earned)), kv('Topilgan olmoslar', num(p.diamonds_earned)))),
        card('Hozirgi holat', 'o-user', h('div.adm-kv', kv('Tangalar (o‘yinda)', num(p.coins)), kv('Olmoslar (o‘yinda)', num(p.diamonds)), kv('Obuna', p.sub ? `${p.sub === 'vip' ? 'VIP' : 'Premium'} · ${when(p.sub_until)} gacha` : 'yo‘q'), kv('Qurilma', `${p.platform || '?'} · ${p.version || '?'} · ${p.lang || '?'}`), kv('Manba', p.referrer || '—')), h('p.adm-sub', 'Balanslar o‘yinchining qurilmasidan so‘nggi aloqada kelgan qiymat.'))),
      card('So‘nggi o‘yinlar', 'i-play', p.recent_runs.length ? h('div.adm-table', h('div.th', h('span', 'Vaqt'), h('span', 'Masofa'), h('span', 'Ochko'), h('span', 'Tanga'), h('span', 'Olmos')), p.recent_runs.map((r) => h('div', h('span', when(r.at)), h('span', `${num(r.distance)} m`), h('span', num(r.score)), h('span', num(r.coins)), h('span', num(r.diamonds))))) : empty('i-play', 'Hali o‘yin yo‘q')),
      h('div.adm-grid2',
        card('Sovg‘alar', 'i-gem', p.grants.length ? h('div.adm-list', p.grants.map((g) => h('div.adm-li', h('div.adm-li-m', h('b', [g.coins ? `${num(g.coins)} tanga` : '', g.diamonds ? `${num(g.diamonds)} olmos` : ''].filter(Boolean).join(' + ')), h('small', `${when(g.at)}${g.note ? ` · ${g.note}` : ''}`)), chip(g.claimed_at ? 'olindi' : 'kutilmoqda', g.claimed_at ? 'live' : 'soon')))) : empty('i-gem', 'Sovg‘a yuborilmagan')),
        card('Xabarlar', 'o-mail', p.messages.length ? h('div.adm-list', p.messages.map((m) => h('div.adm-li', h('div.adm-li-m', h('b', m.title), h('small', when(m.at))), chip(m.read_at ? 'o‘qildi' : 'o‘qilmagan', m.read_at ? 'live' : 'soon')))) : empty('o-mail', 'Xabar yuborilmagan'))),
    );
  }
  const main = h('div', h('div.adm-head', h('div', h('h2', 'O‘yinchilar'), h('p', 'O‘yinchi o‘z ID sini Sozlamalar oxirida ko‘radi. Belgilangan o‘yinchilarga birdaniga sovg‘a yoki xabar yuborish mumkin.')), total),
    h('div.adm-tools', field('Qidirish', search), field('Tartib', sorts)), selInfo, list);
  el.append(main); paintSel(); load();
  return { el, back: () => { if (!detail) return false; detail.remove(); detail = null; main.hidden = false; return true; } };
}
