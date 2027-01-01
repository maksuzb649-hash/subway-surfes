// MAXFIY ADMIN PANEL: Ranklar, Qobiliyatlar (UPGRADE CENTER) va Premium do'kon bo'limlari, rank/mahsulot berish.
// Hamma o'zgarish serverda tekshiriladi (tr_admin_config_set → private.config_check2) va o'yinchilarga keyingi aloqada boradi.
import { h, ic, num, toLocalInput, fromLocalInput, errText, field, numIn, textIn, toggle, seg, chip, loading, failBox, btn, busy, toast, confirmBox } from './kit.js';
import { audiencePicker } from './views.js';
import { RANKS, PERK_KEYS, PERK_CAPS, COND_KEYS, isPremium } from '../logic/ranks.js';
import { ABILITIES, MAX_ABIL, defaultCosts } from '../logic/abilities.js';
import { PRODUCTS, PRODUCT_TYPES, BUNDLES } from '../logic/premium.js';
import { POWERS } from '../config.js';
import { tuz } from '../ui/i18n.js';

const card = (title, icon, ...kids) => h('section.adm-card', title ? h('header.adm-card-h', icon ? ic(icon) : null, h('h3', title)) : null, ...kids);
const group = (title, icon, note, nodes, open = false) => h('details.adm-acc', { open }, h('summary', ic(icon), h('b', title), note ? h('small', note) : null, ic('o-down', 'chev')), h('div.adm-acc-b', nodes));
const O = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const clone = (o) => JSON.parse(JSON.stringify(o));
const leaveGuard = (isDirty) => async () => !isDirty() || confirmBox({ title: 'Saqlanmagan o‘zgarishlar', text: 'O‘zgarishlar saqlanmagan. Ular bekor qilinsinmi?', yes: 'Bekor qilish', no: 'Qolish', danger: true });
function saveBar(onSave, onReset) {
  const save = btn('Saqlash', null, 'gold', 'o-save'), reset = btn('Bekor qilish', null, 'ghost');
  const bar = h('div.adm-savebar', h('span', ic('o-edit'), 'Saqlanmagan o‘zgarishlar bor'), reset, save);
  save.addEventListener('click', () => busy(save, onSave)); reset.addEventListener('click', onReset);
  bar.show = (v) => bar.classList.toggle('show', !!v);
  return bar;
}
/** Bo'lim ustasi: serverdan sozlama → model → tahrir → saqlash (o'zgargan bo'lsa pastda saqlash paneli) */
function sectionEditor(ctx, { section, title, intro, model, value, render }) {
  const el = h('div.adm-view'), S = ctx.S; let M = null, saved = '', bar = null;
  const dirty = () => !!M && JSON.stringify(value(M)) !== saved;
  const changed = () => bar?.show(dirty());
  async function save() {
    const v = value(M);
    if (JSON.stringify(v).includes('null') || el.querySelector('.adm-in.bad')) { toast('Ba’zi maydonlar noto‘g‘ri (qizil bilan belgilangan).', 'err'); return; }
    try { await S.call('tr_admin_config_set', { p_section: section, p_value: v }); saved = JSON.stringify(v); changed(); toast(`${title}: saqlandi.`); ctx.refreshGame(); }
    catch (e) { toast(errText(e), 'err'); }
  }
  async function load() {
    el.replaceChildren(loading(`${title} yuklanmoqda…`));
    try {
      const c = await S.call('tr_admin_config'); M = model(O(c.sections?.[section])); saved = JSON.stringify(value(M));
      bar = saveBar(save, load);
      el.replaceChildren(h('div.adm-head', h('div', h('h2', title), h('p', intro))), ...render(M, changed), bar);
    } catch (e) { el.replaceChildren(failBox(e, load)); }
  }
  load();
  return { el, leave: leaveGuard(dirty) };
}
/** Son maydoni modelga bog'langan: o[k] (bo'sh — asl qiymat) */
const bindNum = (o, k, changed, { min = 0, max = 1e6, int = true, placeholder = '' } = {}) => {
  const i = numIn({ value: o[k] ?? '', min, max, int, placeholder, onInput: () => { if (i.value.trim() === '') delete o[k]; else o[k] = i.val; changed(); } });
  return i;
};

// =====================================================================================================================
// RANKLAR: shartlar, bonuslar, mukofotlar, premium narxlari, vaqtinchalik tadbirlar, o'yinchilar statistikasi
// =====================================================================================================================
const COND_UZ = { level: 'Daraja', meters: 'Jami masofa, m', best: 'Rekord, m', runs: 'Yugurishlar', missions: 'Missiyalar', ach: 'Yutuqlar', coins: 'Jami tanga', worlds: 'MULTIDUNYO dunyolari', tour: 'AVTOSAYOHAT: bir yugurishda dunyo', tours: 'To‘liq aylanishlar', abil: 'Qobiliyat bosqichlari (jami)', score: 'Ochko rekordi', regions: 'Viloyatlar', streak: 'Kunlik sinov ketma-ket' };
const PERK_UZ = { coin: 'Tangalar, %', score: 'Ochko, %', xp: 'Tajriba, %', dur: 'Bonuslar vaqti, %', luck: 'Omad, %', revive: 'Yuraksiz tiklanish, %', shield: 'Boshida qalqon, s', hit: 'Qo‘shimcha jon', dailyCoins: 'Kunlik tanga', dailyGems: 'Kunlik olmos', world: 'Har dunyo uchun tanga' };
export function ranksView(ctx, opts = {}) {
  const stats = h('div.adm-rank-stats', loading('Ranklar statistikasi…'));
  ctx.S.call('tr_admin_rank_stats').then((r) => {
    const top = RANKS.map((x) => [x, r.ranks?.[x.id] || 0]).filter(([, n]) => n > 0);
    stats.replaceChildren(h('p.adm-sub', `Rank ma’lumotini yuborgan o‘yinchilar: ${num(Object.values(r.ranks || {}).reduce((a, b) => a + b, 0))} / ${num(r.players)} (eng yuqori rank bo‘yicha)`),
      top.length ? h('div.adm-chips', top.map(([x, n]) => chip(`${x.n}. ${x.name}: ${num(n)}`, isPremium(x) ? 'gold' : ''))) : h('p.adm-sub', 'Hali rankli o‘yinchi yo‘q'));
  }).catch((e) => stats.replaceChildren(failBox(e)));
  const view = sectionEditor(ctx, {
    section: 'ranks', title: 'Ranklar',
    intro: '1–10 ranklar o‘yinda ochiladi (shartlar ketma-ket), 11–25 — premium (narxi so‘mda; to‘lov ulanmaguncha o‘yinchilarga sotilmaydi). Bonuslar chegarasi o‘yin va serverda bir xil.',
    model: (v) => ({ ranks: Object.fromEntries(RANKS.map((r) => [r.id, clone(O(O(v.ranks)[r.id]))])), events: Array.isArray(v.events) ? clone(v.events) : [] }),
    value: (M) => {
      const ranks = {};
      for (const [id, o] of Object.entries(M.ranks)) {
        const x = {};
        for (const k of ['cond', 'perks', 'reward']) if (o[k] && Object.keys(o[k]).length) x[k] = o[k];
        for (const k of ['price', 'cost', 'currency', 'discount']) if (o[k] !== undefined) x[k] = o[k];
        if (o.enabled === false) x.enabled = false;
        if (Object.keys(x).length) ranks[id] = x;
      }
      return { ranks, events: M.events.map((e) => ({ id: e.id, rank: e.rank, title: e.title, from: e.from, to: e.to })) };
    },
    render: (M, changed) => {
      const rankBox = (r) => {
        const o = M.ranks[r.id], prem = isPremium(r), kids = [];
        if (!prem) {
          o.cond = O(o.cond);
          kids.push(h('p.adm-sub', 'Ochilish shartlari (bo‘sh — asl qiymat):'), h('div.adm-prod-f', r.cond.map(([k, g]) => field(COND_UZ[k] || k, bindNum(o.cond, k, changed, { min: 1, max: COND_KEYS[k], placeholder: String(g) }), `asl: ${num(g)}`))));
        } else {
          const cur = seg([['som', 'So‘m'], ['diamonds', 'Olmos', 'i-gem']], o.currency || 'som', (v) => { if (v === 'som') delete o.currency; else o.currency = v; costF.hidden = v === 'som'; changed(); }, 'small');
          const costF = field('Narx, olmos', bindNum(o, 'cost', changed, { min: 1, max: 1e5 })); costF.hidden = (o.currency || 'som') === 'som';
          const on = toggle(o.enabled !== false, (v) => { if (v) delete o.enabled; else o.enabled = false; changed(); }, 'Sotuvda');
          kids.push(h('div.adm-prod-f', field('Narx, so‘m', bindNum(o, 'price', changed, { min: 1000, max: 1e8, placeholder: String(r.price) }), `asl: ${num(r.price)} so‘m`), field('Valyuta', cur), costF, field('Chegirma, %', bindNum(o, 'discount', changed, { max: 90 })), h('label.adm-onoff', h('span', 'Sotuvda'), on)));
        }
        o.perks = O(o.perks);
        kids.push(h('p.adm-sub', 'Bonuslar (bo‘sh — asl qiymat; ko‘pi bilan chegaragacha):'), h('div.adm-prod-f', PERK_KEYS.map((k) => field(PERK_UZ[k], bindNum(o.perks, k, changed, { max: PERK_CAPS[k], placeholder: String(r.perks[k] || 0) }), `asl: ${r.perks[k] || 0} · chegara ${PERK_CAPS[k]}`))));
        o.reward = O(o.reward);
        kids.push(h('p.adm-sub', 'Bir martalik mukofot (rank olinganda):'), h('div.adm-prod-f', field('Tanga', bindNum(o.reward, 'coins', changed, { max: 1e6, placeholder: String(r.reward.coins) })), field('Olmos', bindNum(o.reward, 'diamonds', changed, { max: 1e5, placeholder: String(r.reward.diamonds) }))));
        return group(`${r.n}. ${r.name}`, prem ? 'o-crown' : 'i-rank', prem ? `premium · ${num(r.price)} so‘m` : r.tier === 'omni' ? 'eng qiyin rank' : 'o‘yinda ochiladi', kids);
      };
      // vaqtinchalik rank tadbirlari
      const evList = h('div.adm-list');
      const paintEv = () => evList.replaceChildren(...(M.events.length ? M.events.map((e, i) => {
        const rk = h('select.adm-in', { onchange: (ev) => { e.rank = ev.target.value; changed(); } }, RANKS.map((r) => h('option', { value: r.id, selected: r.id === e.rank }, `${r.n}. ${r.name}`)));
        const ti = textIn({ value: e.title, max: 60, onInput: () => { e.title = ti.value; changed(); } });
        const a = textIn({ type: 'datetime-local', value: toLocalInput(e.from), onInput: () => { e.from = fromLocalInput(a.value); changed(); } });
        const b = textIn({ type: 'datetime-local', value: toLocalInput(e.to), onInput: () => { e.to = fromLocalInput(b.value); changed(); } });
        return h('div.adm-prod', h('div.adm-prod-h', h('span.adm-prod-ic', ic('o-star')), h('b', e.title || 'Tadbir'), btn('O‘chirish', () => { M.events.splice(i, 1); paintEv(); changed(); }, 'ghost.danger', 'o-trash')),
          h('div.adm-prod-f', field('Rank (bonuslari hammaga)', rk), field('Sarlavha', ti), field('Boshlanishi', a), field('Tugashi', b)));
      }) : [h('p.adm-sub', 'Tadbir yo‘q. Tadbir davomida hamma o‘yinchi tanlangan rankning bonuslarini oladi (rankning o‘zi berilmaydi).')]));
      const addEv = btn('Tadbir qo‘shish', () => {
        if (M.events.length >= 10) { toast('Ko‘pi bilan 10 ta tadbir.', 'err'); return; }
        const now = Date.now(); M.events.push({ id: `e${now.toString(36)}`, rank: 'supreme', title: 'Rank haftaligi', from: new Date(now).toISOString(), to: new Date(now + 7 * 864e5).toISOString() }); paintEv(); changed();
      }, 'ghost', 'o-plus');
      paintEv();
      return [card('O‘yinchilar ranklari', 'o-users', stats), grantCard(ctx, 'rank', opts),
        card('Vaqtinchalik rank tadbirlari', 'o-star', evList, h('div.adm-actions', addEv)),
        h('div.adm-stack', RANKS.map(rankBox))];
    },
  });
  return view;
}

// =====================================================================================================================
// QOBILIYATLAR (UPGRADE CENTER): 10 ta, har biri 10 bosqich — narxlar, chegirma, sotuvda, foiz qadami
// =====================================================================================================================
const AB_UZ = { shield: 'QALQON', magnet: 'MAGNET', turbo: 'TURBO (jetpak)', multi: 'MULTIPLIER (2X)', bonus: 'BONUS (boshqa bonuslar vaqti)', jump: 'JUMP (Sakrash va Oy)', coin: 'COIN BOOST (tangalar)', revive: 'REVIVE (yuraksiz tiklanish)', luck: 'LUCK (noyob bonuslar)', xp: 'EXPERIENCE (tajriba)' };
export function abilitiesView(ctx) {
  return sectionEditor(ctx, {
    section: 'abilities', title: 'Qobiliyatlar',
    intro: 'UPGRADE CENTER: har bir qobiliyatning 10 bosqichi narxi (tangada). QALQON, MAGNET, TURBO, MULTIPLIER vaqti “O‘yin → Bonuslar” dagi asosiy vaqt va qadamdan hisoblanadi; qolganlarida — har bosqich foizi.',
    model: (v) => Object.fromEntries(ABILITIES.map((a) => { const o = clone(O(v[a.id])); if (!Array.isArray(o.costs) || o.costs.length !== MAX_ABIL) o.costs = defaultCosts(a.id); return [a.id, o]; })),
    value: (M) => Object.fromEntries(ABILITIES.map((a) => { const o = M[a.id], x = { costs: o.costs }; if (o.discount) x.discount = o.discount; if (o.enabled === false) x.enabled = false; if (o.step !== undefined) x.step = o.step; return [a.id, x]; })),
    render: (M, changed) => ABILITIES.map((a) => {
      const o = M[a.id], prev = h('div.adm-prev');
      const paint = () => {
        const d = o.discount || 0, total = o.costs.reduce((s, c) => s + Math.round((c || 0) * (100 - d) / 100), 0);
        const eff = a.kind === 'dur' ? `${POWERS[a.power].base} s → ${POWERS[a.power].base + POWERS[a.power].per * 5} s (10-bosqich)` : `+${(o.step ?? a.step) * 10}% (10-bosqich)`;
        prev.replaceChildren(h('span.adm-price', ic('i-coin'), h('b', num(total)), ' tanga jami · ', eff, d ? chip(`−${d}%`, 'sale') : null));
      };
      const ins = o.costs.map((c, i) => numIn({ value: c, onInput: () => { o.costs[i] = ins[i].val; paint(); changed(); } }));
      const on = toggle(o.enabled !== false, (v) => { if (v) delete o.enabled; else o.enabled = false; r.classList.toggle('off', !v); changed(); }, 'Sotuvda');
      const disc = numIn({ value: o.discount || 0, max: 90, onInput: () => { o.discount = disc.val; paint(); changed(); } });
      const step = a.kind === 'pct' ? field(`Har bosqich, % (0–${a.lim})`, (() => { const s = numIn({ value: o.step ?? '', max: a.lim, int: false, placeholder: String(a.step), onInput: () => { if (s.value.trim() === '') delete o.step; else o.step = s.val; paint(); changed(); } }); return s; })(), `asl: ${a.step}%`) : null;
      const r = h(`div.adm-prod${o.enabled === false ? '.off' : ''}`,
        h('div.adm-prod-h', h('span.adm-prod-ic', ic(`i-${a.icon}`)), h('b', AB_UZ[a.id]), h('small', `asl: ${defaultCosts(a.id).map(num).join(' · ')}`), h('label.adm-onoff', h('span', 'Sotuvda'), on)),
        h('div.adm-prod-f.levels', ins.map((x, i) => field(`${i + 1}-bosqich`, x)), field('Chegirma, %', disc), step), prev);
      paint(); return r;
    }),
  });
}

// =====================================================================================================================
// PREMIUM DO'KON: mahsulot narxi/valyuta/chegirma/sotuvda/nom, kiyimlarni yoqish-o'chirish, yangi paketlar, ko'rish rejimi
// =====================================================================================================================
const TYPE_UZ = { outfit: 'Noyob kiyimlar (premium rank kiyimi alohida)', hero: 'Maxsus qahramonlar', skin: 'Kosmik skinlar', trail: 'Yugurish izlari', style: 'Animatsiyalar (yugurish uslubi)', shield: 'Qalqon dizaynlari', magnet: 'Magnit dizaynlari', bundle: 'Bonus paketlari', fx: 'Premium effektlar' };
const productLabel = (p) => (p.type === 'outfit' ? `${RANKS.find((r) => r.id === p.rank).name} kiyimi` : p.type === 'hero' ? (p.key === 'nurbek' ? 'Nurbek' : 'Oyqiz') : tuz(p.type === 'magnet' && p.key !== 'cosmic' ? `pp.${p.key}M` : p.type === 'bundle' && p.key === 'cosmic' ? 'pp.cosmicB' : `pp.${p.key}`));
export function premiumView(ctx, opts = {}) {
  const view = sectionEditor(ctx, {
    section: 'premium', title: 'Premium do‘kon',
    intro: 'Narx odatda so‘mda: to‘lov tizimi (Click/Payme/Google Play) ulanmaguncha o‘yinchilarga ko‘rsatilmaydi. Valyutani olmos yoki tangaga o‘tkazsangiz — o‘yinchi hozir sotib oladi. Premium ranklar narxi “Ranklar” bo‘limida.',
    model: (v) => ({ products: Object.fromEntries(PRODUCTS.filter((p) => p.type !== 'rank').map((p) => [p.id, clone(O(O(v.products)[p.id]))])), outfits: clone(O(v.outfits)), bundles: Array.isArray(v.bundles) ? clone(v.bundles) : [] }),
    value: (M) => {
      const products = {};
      for (const [id, o] of Object.entries(M.products)) { const x = {}; for (const k of ['price', 'cost', 'currency', 'discount', 'name', 'desc']) if (o[k] !== undefined && o[k] !== '') x[k] = o[k]; if (o.enabled === false) x.enabled = false; if (Object.keys(x).length) products[id] = x; }
      const outfits = Object.fromEntries(Object.entries(M.outfits).filter(([, o]) => o?.enabled === false).map(([k]) => [k, { enabled: false }]));
      return { products, outfits, bundles: M.bundles.map((b) => Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined && v !== ''))) };
    },
    render: (M, changed) => {
      const prod = (p) => {
        const o = M.products[p.id], cur = o.currency || 'som';
        const costF = field('Narx (olmos/tanga)', bindNum(o, 'cost', changed, { min: 1, max: 1e7 })); costF.hidden = cur === 'som';
        const curSeg = seg([['som', 'So‘m'], ['diamonds', 'Olmos', 'i-gem'], ['coins', 'Tanga', 'i-coin']], cur, (v) => { if (v === 'som') delete o.currency; else o.currency = v; costF.hidden = v === 'som'; changed(); }, 'small');
        const on = toggle(o.enabled !== false, (v) => { if (v) delete o.enabled; else o.enabled = false; r.classList.toggle('off', !v); changed(); }, 'Sotuvda');
        const nm = textIn({ value: o.name || '', max: 40, placeholder: productLabel(p), onInput: () => { o.name = nm.value.trim() || undefined; changed(); } });
        const r = h(`div.adm-prod${o.enabled === false ? '.off' : ''}`,
          h('div.adm-prod-h', h('span.adm-prod-ic', ic(p.type === 'bundle' ? 'i-gift' : p.type === 'hero' ? 'i-hero' : 'o-star')), h('b', productLabel(p)), h('small', `asl: ${num(p.price)} so‘m`), h('label.adm-onoff', h('span', 'Sotuvda'), on)),
          h('div.adm-prod-f', field('Narx, so‘m', bindNum(o, 'price', changed, { min: 1000, max: 1e8, placeholder: String(p.price) })), field('Valyuta', curSeg), costF, field('Chegirma, %', bindNum(o, 'discount', changed, { max: 90 })), field('Nomi (ixtiyoriy)', nm)));
        return r;
      };
      const groups = PRODUCT_TYPES.filter((t) => t !== 'rank').map((t) => group(TYPE_UZ[t], t === 'bundle' ? 'i-gift' : 'o-star', `${PRODUCTS.filter((p) => p.type === t).length} ta`, PRODUCTS.filter((p) => p.type === t).map(prod)));
      // rank kiyimlarini yoqish/o'chirish
      const outfits = h('div.adm-chips', RANKS.map((r) => {
        const on = toggle(M.outfits[r.id]?.enabled !== false, (v) => { if (v) delete M.outfits[r.id]; else M.outfits[r.id] = { enabled: false }; changed(); }, r.name);
        return h('label.adm-onoff', h('span', `${r.n}. ${r.name}`), on);
      }));
      // admin qo'shadigan bonus paketlari
      const list = h('div.adm-list');
      const opts = PRODUCTS.filter((p) => p.type !== 'rank' && p.type !== 'bundle');
      const paint = () => list.replaceChildren(...(M.bundles.length ? M.bundles.map((b, i) => {
        const nm = textIn({ value: b.name || '', max: 40, placeholder: 'Nomi', onInput: () => { b.name = nm.value; changed(); } });
        const ds = textIn({ value: b.desc || '', max: 160, placeholder: 'Tavsif (ixtiyoriy)', onInput: () => { b.desc = ds.value; changed(); } });
        const items = h('div.adm-chips', opts.map((p) => {
          const on = toggle((b.items || []).includes(p.id), (v) => { b.items = (b.items || []).filter((x) => x !== p.id); if (v) { if (b.items.length >= 6) { toast('Paketda ko‘pi bilan 6 ta mahsulot.', 'err'); on.set(false); return; } b.items.push(p.id); } changed(); }, productLabel(p));
          return h('label.adm-onoff', h('span', productLabel(p)), on);
        }));
        const cur = seg([['som', 'So‘m'], ['diamonds', 'Olmos', 'i-gem'], ['coins', 'Tanga', 'i-coin']], b.currency || 'som', (v) => { if (v === 'som') delete b.currency; else b.currency = v; costF.hidden = v === 'som'; changed(); }, 'small');
        const costF = field('Narx (olmos/tanga)', bindNum(b, 'cost', changed, { min: 1, max: 1e7 })); costF.hidden = (b.currency || 'som') === 'som';
        return h('div.adm-prod', h('div.adm-prod-h', h('span.adm-prod-ic', ic('i-gift')), h('b', `${b.name || 'Yangi paket'} (${b.id})`), btn('O‘chirish', () => { M.bundles.splice(i, 1); paint(); changed(); }, 'ghost.danger', 'o-trash')),
          h('div.adm-prod-f', field('Nomi', nm), field('Tavsif', ds), field('Narx, so‘m', bindNum(b, 'price', changed, { min: 1000, max: 1e8 })), field('Valyuta', cur), costF, field('Chegirma, %', bindNum(b, 'discount', changed, { max: 90 })),
            field('Tanga', bindNum(b, 'coins', changed, { max: 1e7 })), field('Olmos', bindNum(b, 'diamonds', changed, { max: 1e5 })), field('Yurak', bindNum(b, 'heart', changed, { max: 9 })), field('Tezlashtirgich', bindNum(b, 'boost', changed, { max: 9 }))),
          h('p.adm-sub', 'Paketdagi mahsulotlar (ko‘pi bilan 6):'), items);
      }) : [h('p.adm-sub', `Qo‘shimcha paket yo‘q. Asl paketlar: ${Object.keys(BUNDLES).join(', ')}.`)]));
      const add = btn('Paket qo‘shish', () => {
        if (M.bundles.length >= 12) { toast('Ko‘pi bilan 12 ta paket.', 'err'); return; }
        let n = 1; while (M.bundles.some((b) => b.id === `c${n}`)) n++;
        M.bundles.push({ id: `c${n}`, name: 'Yangi paket', price: 10000, coins: 5000 }); paint(); changed();
      }, 'ghost', 'o-plus');
      paint();
      const preview = btn('Premium do‘konni ko‘rish (o‘yinchi ko‘rinishi)', () => ctx.game.rankUI?.openPreview(), 'gold', 'o-eye');
      return [card('Ko‘rish rejimi', 'o-eye', h('p.adm-sub', 'Hamma premium mahsulotni o‘yindagi sahifasi va 3D ko‘rinishi bilan ko‘rasiz; “O‘ZIMGA BERISH” bilan mahsulotni o‘z akkauntingizga berib sinab ko‘rish mumkin.'), h('div.adm-actions', preview)),
        grantCard(ctx, 'product', opts), card('Rank kiyimlari', 'i-hat', h('p.adm-sub', 'O‘chirilgan kiyim o‘yinda kiyilmaydi va sotilmaydi (rank bonuslari qoladi).'), outfits),
        card('Admin qo‘shgan bonus paketlari', 'i-gift', list, h('div.adm-actions', add)), ...groups];
    },
  });
  return view;
}

// =====================================================================================================================
// Rank yoki premium mahsulot berish (bitta o'yinchi, tanlanganlar, hamma...)
// =====================================================================================================================
export function grantCard(ctx, kind, opts = {}) {
  const pick = audiencePicker(ctx, opts), chosen = new Set();
  const items = kind === 'rank' ? RANKS.map((r) => [`rank:${r.id}`, `${r.n}. ${r.name}`]) : PRODUCTS.filter((p) => p.type !== 'rank').map((p) => [p.id, productLabel(p)]);
  const box = h('div.adm-chips', items.map(([id, label]) => h('label.adm-onoff', h('span', label), toggle(false, (v) => { if (v) chosen.add(id); else chosen.delete(id); }, label))));
  const note = textIn({ max: 200, placeholder: 'Izoh (faqat tarixda)' });
  const send = btn(kind === 'rank' ? 'Rankni berish' : 'Mahsulotni berish', null, 'gold', 'i-gift');
  send.addEventListener('click', () => busy(send, async () => {
    if (!chosen.size) { toast('Kamida bittasini tanlang.', 'err'); return; }
    if (chosen.size > 20) { toast('Bir yo‘la ko‘pi bilan 20 ta.', 'err'); return; }
    let a; try { a = await pick.get(); } catch (e) { toast(e.message || errText(e), 'err'); return; }
    let n; try { n = (await ctx.S.call('tr_admin_audience', { p_audience: a.audience, p_ids: a.ids })).targets; } catch (e) { toast(errText(e), 'err'); return; }
    if (!n) { toast('Bu guruhda o‘yinchi yo‘q.', 'err'); return; }
    const names = items.filter(([id]) => chosen.has(id)).map(([, l]) => l).join(', ');
    if (!await confirmBox({ title: 'Berishni tasdiqlang', text: `${num(n)} ta o‘yinchiga (${a.label}): ${names}. Doimiy mahsulotlar darhol akkauntga yoziladi va qaytarib olinmaydi; o‘yinchi keyingi aloqada oladi.`, yes: 'Berish' })) return;
    try { const r = await ctx.S.call('tr_admin_grant_items', { p_audience: a.audience, p_ids: a.ids, p_items: [...chosen], p_note: note.value.trim() }); toast(`Berildi: ${num(r.targets)} ta o‘yinchi.`); note.value = ''; }
    catch (e) { toast(errText(e), 'err'); }
  }));
  return card(kind === 'rank' ? 'Foydalanuvchiga rank berish' : 'Foydalanuvchiga premium mahsulot berish', 'i-gift', pick.el, box, field('Izoh', note), h('div.adm-actions', send));
}

/** Ko'rish rejimidagi "O'ZIMGA BERISH": admin o'z qurilmasidagi o'yinchi ID siga beradi (serverda yoziladi, aloqa tezlashtiriladi) */
export async function grantSelf(ctx, id) {
  const me = ctx.live?.me?.id; if (!me) throw new Error('O‘yinchi ID si hali yo‘q (internet?)');
  await ctx.S.call('tr_admin_grant_items', { p_audience: 'one', p_ids: [me], p_items: [id], p_note: 'Admin: o‘ziga (ko‘rish rejimi)' });
  ctx.live?.kick?.(300);
}
