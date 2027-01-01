import { t } from './i18n.js';
import { fmt, fmtDate } from './text.js';
import { HEROES, ITEMS } from '../config.js';
import { rankById } from '../logic/ranks.js';
import { STAGES } from '../logic/difficulty.js';
import { MISSIONS, ACHIEVEMENTS, COSMETICS, SLOT_IDS, DAILY, missionGoal, missionReward, dailyFor, dailyGoal, xpNeed, syncDaily, buyCosmetic, equip, cosmetic } from '../logic/progress.js';
import { cosmeticPrice, ECONOMY } from '../logic/economy.js';
import { heroName } from './i18n.js';
import { itemText, regionText } from './text.js';
import { REGIONS } from '../logic/regions.js';

// Missiyalar, yutuqlar, inventar va statistika ekranlari. Hamma tugma haqiqiy amal bajaradi.

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ic'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${name}`); s.append(u); return s; };
const tileIcon = (name) => { const d = el('div', 'tile-ic'); d.append(icon(name)); return d; };
const bar = (k) => { const b = el('span', 'pbar'), i = el('i'); i.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; b.append(i); return b; };

/** Missiya matni: "Bitta yugurishda 500 m yuguring" */
export function missionText(m, goal) {
  if (m.stat === 'stage') return t('ms.stage', { s: t(`st.${STAGES[Math.min(5, goal - 1)].id}`) });
  return t(`ms.${m.stat}`, { n: fmt(goal) });
}
const STAT_ICON = { m: 'play', coins: 'coin', jumps: 'superJump', slides: 'slowmo', powers: 'mystery', pts: 'star', perfect: 'star', near: 'ghost', combo: 'triple', roof: 'jetpack', doubles: 'superJump', events: 'star', eventsOk: 'shield', gems: 'star', smashed: 'clearPath', regions: 'hero', stage: 'bolt', clean: 'shield', air: 'coin', lanes: 'superJump', doppi: 'coin' };
export const ACH_ICON = { firstRun: 'play', km1: 'play', km5: 'play', km10: 'cup', total10k: 'play', total100k: 'cup', coins1k: 'coin', coins10k: 'coin', score100k: 'star', regions12: 'hero', expert: 'bolt', events10: 'shield', combo50: 'triple', perfect100: 'star', gems25: 'star', doppi3: 'hat', powers100: 'mystery', missions10: 'task', missions25: 'task', streak7: 'cup' };
const SLOT_ICON = { trail: 'trail', step: 'step', hat: 'hat' };

/** Daraja va tajriba kartochkasi */
function levelCard(p) {
  const c = el('div', 'card lvlcard'), need = xpNeed(p.level);
  c.append(el('b', '', t('levelN', { n: p.level })), bar(p.xp / need), el('small', '', t('xpOf', { a: fmt(p.xp), b: fmt(need) })));
  return c;
}
function reward(coins, xp, gems) { const r = el('span', 'rw'), a = el('span'); a.append(icon('coin'), fmt(coins)); r.append(a); if (gems) { const g = el('span', 'g'); g.append(icon('gem'), fmt(gems)); r.append(g); } if (xp) r.append(el('em', '', `+${fmt(xp)} XP`)); return r; }

export class ProgressUI {
  constructor(ui) { this.ui = ui; this.tab = 'missions'; }
  get p() { return this.ui.save.data.prog; }

  // ---------- Missiyalar va yutuqlar ----------
  missions(tab = this.tab) {
    this.tab = tab; const p = this.p, box = $('missionsList'); syncDaily(p, Date.now()); this.ui.coins();
    for (const [id, k] of [['tabMissions', 'missions'], ['tabAch', 'ach']]) $(id).setAttribute('aria-selected', String(k === tab));
    const nodes = [];
    if (tab === 'missions') {
      nodes.push(levelCard(p));
      const dm = dailyFor(p.daily.day), dg = dailyGoal(dm), dv = Math.min(dg, p.daily.prog);
      const d = el('div', `card mission daily${p.daily.done ? ' ok' : ''}`), m = el('div');
      m.append(el('small', '', t('daily')), el('h3', '', missionText(dm, dg)), bar(p.daily.done ? 1 : dv / dg), el('p', '', p.daily.done ? t('dailyDone') : `${fmt(dv)} / ${fmt(dg)}`));
      if (p.daily.streak) m.append(el('em', 'streak', t('streak', { n: p.daily.streak })));
      d.append(icon('cup'), m, reward(DAILY.coins, DAILY.xp, ECONOMY.dailyDiamonds)); nodes.push(d);
      p.missions.slots.forEach((idx, i) => {
        const mm = MISSIONS[idx], goal = missionGoal(mm, p.missions.tier), v = Math.min(goal, p.missions.prog[i]);
        const c = el('div', 'card mission'), body = el('div');
        body.append(el('h3', '', missionText(mm, goal)), bar(v / goal), el('p', '', `${fmt(v)} / ${fmt(goal)}`));
        const rw = missionReward(mm, p.missions.tier); c.append(icon(STAT_ICON[mm.stat] || 'task'), body, reward(rw.coins, rw.xp)); nodes.push(c);
      });
    } else {
      const got = ACHIEVEMENTS.filter((a) => p.ach.includes(a.id)).length;
      nodes.push(el('p', 'sub', `${t('achievements')}: ${got} / ${ACHIEVEMENTS.length}`));
      for (const a of ACHIEVEMENTS) {
        const ok = p.ach.includes(a.id), v = Math.min(a.goal, a.val(p)), c = el('div', `card mission ach${ok ? ' ok' : ''}`), body = el('div');
        body.append(el('h3', '', t(`a.${a.id}`)), el('p', '', t(`a.${a.id}.d`)));
        if (!ok) body.append(bar(v / a.goal));
        c.append(icon(ACH_ICON[a.id] || 'cup'), body, ok ? el('span', 'rw done', t('done')) : reward(a.coins)); nodes.push(c);
      }
    }
    box.replaceChildren(...nodes); box.scrollTop = 0;
  }

  // ---------- Kosmetika kartalari (do'konning "Aksessuarlar" bo'limi va inventar uchun umumiy) ----------
  cosmetics(refresh) {
    const p = this.p, d = this.ui.save.data, nodes = [];
    for (const slot of SLOT_IDS) {
      nodes.push(el('p', 'sub', t({ trail: 'trails', step: 'steps', hat: 'hats' }[slot])));
      for (const c of COSMETICS.filter((k) => k.slot === slot)) {
        const own = p.cos.own.includes(c.id), on = p.cos.on[slot] === c.id, name = t(`c.${c.id}`), pr = cosmeticPrice(c.id);
        if (pr && !pr.enabled && !own) continue;                        // admin sotuvdan olgan (sizda bo'lmasa ko'rinmaydi)
        if (c.prem && !own) continue;                                    // premium iz: PREMIUM SHOP da (sizda bo'lsa — shu yerda kiyiladi)
        const card = el('div', `card item cos${on ? ' on' : ''}`), m = el('div'), h3 = el('h3', '', name); card.dataset.k = c.id;
        if (own) h3.append(' ', el('span', 'tag own', t('ownedT'))); else if (pr?.discount > 0) h3.append(' ', el('span', 'tag sale', t('saleTag', { n: pr.discount })));
        const note = c.level ? t('unlockLevel', { n: c.level }) : c.ach ? t('unlockAch', { name: t(`a.${c.ach}`) }) : '';
        m.append(h3, el('p', '', [t(`cd.${slot}`), slot === 'hat' ? t('hatNote') : ''].filter(Boolean).join(' ')));
        let b;
        if (own) {
          b = el('button', `btn ${on ? 'on' : 'gold'}`); b.append(...(on ? [icon('check'), t('equipped')] : [t('equip')])); b.setAttribute('aria-pressed', String(on));
          b.addEventListener('click', () => { this.ui.audio.unlock(); equip(p, c.id); this.ui.save.write(); this.ui.audio.play('click'); this.ui.toast(t(p.cos.on[slot] === c.id ? 'equippedT' : 'removedT', { name })); this.ui.on.cosmetics?.(); refresh(); });
        } else if (pr) {
          b = el('button', 'btn buy'); b.append(icon('coin'), fmt(pr.cost)); if (pr.discount > 0 && pr.base > pr.cost) b.append(el('s', 'old', fmt(pr.base)));
          b.setAttribute('aria-label', t('price', { label: name, n: fmt(pr.cost) }));
          b.addEventListener('click', () => {
            this.ui.audio.unlock(); const r = buyCosmetic(p, c.id, d.coins, cosmeticPrice(c.id)?.cost);
            if (r.ok) { d.coins -= r.cost; this.ui.save.write(); this.ui.audio.play('buy'); this.ui.toast(t('boughtT', { name }), true); this.ui.on.cosmetics?.(); refresh(); }
            else { this.ui.audio.play('deny'); this.ui.toast(t('needCoins', { n: fmt(r.need || 0) })); }
          });
        } else { b = el('div', 'lock'); b.append(icon('lock'), el('span', '', note)); }      // faqat daraja yoki yutuq bilan ochiladi — bu tugma emas
        card.append(tileIcon(SLOT_ICON[slot]), m, b); nodes.push(card);
      }
    }
    return nodes;
  }

  // ---------- Inventar: bor narsalar va kiyilganlari ----------
  inventory() {
    const p = this.p, d = this.ui.save.data, box = $('inventoryList'), top = box.scrollTop; this.ui.coins();
    const nodes = [levelCard(p), ...this.cosmetics(() => this.inventory())];
    nodes.push(el('p', 'sub', t('itemsInv')));
    for (const k in ITEMS) { const it = itemText(k), c = el('div', 'card item'), m = el('div'); m.append(el('h3', '', it.name), el('p', '', `${it.note}.`)); c.append(tileIcon(it.icon), m, el('span', 'tag', t('haveN', { n: d.items[k] }))); nodes.push(c); }
    box.replaceChildren(...nodes); box.scrollTop = top;
  }

  // ---------- Statistika va tarix (Rekordlar ekrani). Hamma qiymat saqlangan ma'lumotdan ----------
  stats() {
    const p = this.p, d = this.ui.save.data, L = p.life, B = p.best, nodes = [];
    // asosiy to'rt ko'rsatkich
    const big = el('div', 'big4');
    for (const [ic, key, v] of [['crown', 'bestDist', t('meters', { n: fmt(d.best) })], ['star', 'bestScore', fmt(d.bestScore)], ['coin', 'totalCoins', fmt(d.stats.coins)], ['flag', 'runs', fmt(d.stats.runs)]]) {
      const c = el('div', 'card bigstat'); c.append(icon(ic), el('small', '', t(key)), el('b', '', v)); big.append(c);
    }
    nodes.push(big, levelCard(p));
    // viloyatlar: qaysilariga borilgan
    const rc = el('div', 'card'), head = el('div', 'cardhead'), hb = el('b'); hb.append(icon('pin'), t('regionsT'));
    head.append(hb, el('span', '', `${p.regions.length} / ${REGIONS.length}`)); rc.append(head);
    const grid = el('div', 'regions');
    for (const k of REGIONS) {
      const r = regionText(k), on = p.regions.includes(k), g = el('div', `rg${on ? ' on' : ''}`), i = el('i'), ic = icon(on ? '' : 'lock');
      if (on) { ic.querySelector('use').setAttribute('href', `#e-${k}`); g.style.setProperty('--accent', r.color); }
      i.append(ic); g.append(i, el('span', '', r.name)); g.title = r.name; grid.append(g);
    }
    rc.append(grid); nodes.push(rc);
    // yutuqlar: halqa va ko'rish tugmasi (Missiyalar ekranining "Yutuqlar" bo'limini ochadi)
    const got = p.ach.length, ac = el('div', 'card achsum'), ring = el('div', 'ring');
    ring.innerHTML = '<svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="32"/><circle cx="38" cy="38" r="32" pathLength="100" stroke-dasharray="100"/></svg>';
    ring.querySelectorAll('circle')[1].style.strokeDashoffset = String(100 - got / ACHIEVEMENTS.length * 100); ring.append(el('b', '', `${got}/${ACHIEVEMENTS.length}`));
    const view = el('button', 'btn gold'); view.append(icon('cup'), t('achView'));
    view.addEventListener('click', () => { this.ui.audio.unlock(); this.ui.audio.play('click'); this.next = 'ach'; this.ui.on.open('missions'); });
    ac.append(ring, el('b', '', t('achievements')), view); nodes.push(ac);
    // oxirgi yugurishlar grafigi
    const hist = p.history.slice(0, 15).reverse();
    if (hist.length >= 2) {
      const cc = el('div', 'card'), ch = el('div', 'cardhead'), cb = el('b'), max = Math.max(...hist.map((r) => r.m)), chart = el('div', 'chart');
      cb.append(icon('chart'), t('chartT')); ch.append(cb, el('span', '', t('meters', { n: fmt(max) }))); cc.append(ch);
      hist.forEach((r, i) => { const b = el('i', r.m === max ? 'best' : ''); b.style.height = `${Math.max(4, r.m / max * 100)}%`; b.style.animationDelay = `${i * 0.03}s`; b.title = t('meters', { n: fmt(r.m) }); chart.append(b); });
      const note = el('div', 'chartnote'); note.append(el('span', '', t('older')), el('span', '', t('newer')));
      cc.append(chart, note); nodes.push(cc);
    }
    // batafsil statistika
    nodes.push(el('p', 'sub', t('statsT')));
    const h = Math.floor(L.time / 3600), mi = Math.floor(L.time % 3600 / 60);
    const rows = [
      ['sx.passed', fmt(L.passed)], ['sx.powers', fmt(L.powers)], ['sx.jumps', fmt(L.jumps)], ['sx.slides', fmt(L.slides)], ['sx.perfect', fmt(L.perfect)], ['sx.near', fmt(L.near)],
      ['sx.smashed', fmt(L.smashed)], ['sx.eventsOk', fmt(L.eventsOk)], ['sx.gems', fmt(L.gems)], ['sx.doppi', fmt(L.doppi)], ['sx.combo', fmt(B.combo)], ['sx.clean', t('meters', { n: fmt(B.clean) })],
      ['sx.stage', B.stage ? t(`st.${STAGES[Math.min(5, B.stage - 1)].id}`) : '—'], ['totalDist', t('meters', { n: fmt(d.stats.meters) })], ['sx.missions', fmt(L.missions)], ['sx.time', h ? t('hm', { h, m: mi }) : t('mOnly', { m: mi })],
    ];
    const g = el('div', 'stats'); for (const [k, v] of rows) { const c = el('div'); c.append(el('small', '', t(k)), el('b', '', v)); g.append(c); }
    nodes.push(g);
    if (p.history.length) {
      nodes.push(el('p', 'sub', t('historyT')));
      for (const r of p.history) {
        const c = el('article', 'card rec hist'), hero = HEROES.find((x) => x.id === r.h), k = el('span', 'c'); k.append(icon('coin'), fmt(r.c));
        c.append(el('b', '', t('meters', { n: fmt(r.m) })), k, el('small', '', [t('pts', { n: fmt(r.p) }), r.st ? t(`st.${STAGES[Math.min(5, r.st - 1)].id}`) : '', hero ? heroName(hero) : '', fmtDate(r.t)].filter(Boolean).join(', ')));
        nodes.push(c);
      }
    }
    if (d.records.length) nodes.push(el('p', 'sub', t('recordsT')));
    return nodes;
  }

  /** Menyudagi daraja belgisi va missiyalar tugmasidagi nuqta (kunlik sinov hali bajarilmagan) */
  menu() {
    const p = this.p, e = $('menuLevel'); syncDaily(p, Date.now());
    e.querySelector('small').textContent = t('levelN', { n: p.level }); e.querySelector('i').style.transform = `scaleX(${p.xp / xpNeed(p.level)})`;
    e.setAttribute('aria-label', `${t('levelN', { n: p.level })}, ${t('xpOf', { a: fmt(p.xp), b: fmt(xpNeed(p.level)) })}`);
  }

  /** O'yin tugaganda: olingan tajriba, daraja va mukofotlar */
  over(res, before) {
    const p = this.p, box = $('overGains'); if (!res) { box.hidden = true; return; }
    box.hidden = false;
    $('overLevel').textContent = t('levelN', { n: p.level }); $('overXp').textContent = t('xpGain', { n: fmt(res.xp) });
    const B = $('overXpBar'); B.style.transition = 'none'; B.style.transform = `scaleX(${res.levels.length ? 0 : before / xpNeed(p.level)})`; void B.offsetWidth;
    B.style.transition = ''; B.style.transform = `scaleX(${p.xp / xpNeed(p.level)})`;
    const bonus = res.bonus, lab = { event: 'bEvent', premium: 'bPremium', vip: 'bVip', economy: 'bEconomy', boost: 'bBoost' }, mul = (m) => String(Math.round(m * 100) / 100).replace('.', ',');
    const lines = [
      ...(res.ranks || []).map((g) => [t('gRank', { name: rankById(g.id)?.name || '' }), g.coins]),
      ...(res.world ? [[t('gWorld'), res.world]] : []),
      ...(bonus && bonus.coins ? [[t('gBonus', { list: bonus.parts.map((x) => t(lab[x.key], { m: mul(x.mul) })).join(', ') }), bonus.coins]] : []),
      ...(res.diamonds ? [[t('gGems'), res.diamonds, 'gem']] : []),
      ...res.levels.map((l) => [t('gLevel', { n: l.level }), l.coins]),
      ...res.missions.map((m) => [t('gMission', { d: missionText(MISSIONS.find((x) => x.id === m.id), m.goal) }), m.coins]),
      ...(res.daily ? [[t('gDaily', { d: t('streak', { n: res.daily.streak }) }), res.daily.coins]] : []),
      ...res.ach.map((a) => [t('gAch', { name: t(`a.${a.id}`) }), a.coins]),
    ];
    const list = $('overList'), max = 4, items = lines.slice(0, max).map(([text, c, ic = 'coin']) => { const li = el('li'), r = el('span', `rw${ic === 'gem' ? ' g' : ''}`); r.append(icon(ic), `${c < 0 ? '−' : '+'}${fmt(Math.abs(c))}`); li.append(el('span', '', text), r); return li; });
    if (lines.length > max) items.push(el('li', 'more', t('gMore', { n: lines.length - max })));
    list.replaceChildren(...items);
  }
}

export { cosmetic };
