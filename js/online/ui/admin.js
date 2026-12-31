// EGA PANELI — faqat server ega deb tasdiqlagan akkauntga ko'rinadi (me().is_admin) va har bir amal serverda yana tekshiriladi.
// Hamma raqamlar haqiqiy jadvallardan (admin_* funksiyalari). Shaxsiy yozishmaga kirish faqat sabab yozilib, 30 daqiqalik
// ruxsat bilan va jurnalga yozilgan holda.
import { h, ic, btn, avatar, stamp, hm, num, bytes, toast, confirmBox, promptBox, custom, spinner, empty, copyText } from './dom.js';
import { errText } from '../i18n.js';
import { VERSION } from '../../config.js';
import { platform } from '../config.js';
import { sysText } from './chats.js';

const T = (s) => s;   // ega paneli o'zbekcha
const when = (ts) => (ts ? stamp(ts) : '—');
/** null/false bolalarni tashlab, elementni to'ldirish (replaceChildren null ni "null" matniga aylantiradi) */
const put = (el, ...kids) => el.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
const REASON = { spam: 'Spam', abuse: 'Haqorat', personal: 'Shaxsiy ma‘lumot', sexual: 'Nomaqbul mazmun', violence: 'Zo‘ravonlik/tahdid', scam: 'Firibgarlik', other: 'Boshqa' };
const ACT = {
  signup: 'Ro‘yxatdan o‘tdi', session: 'O‘yinga kirdi', run: 'O‘ynadi', setup: 'Profilni sozladi', nick: 'Taxallusini o‘zgartirdi', report: 'Shikoyat yubordi',
  banned: 'Bloklandi', unbanned: 'Blokdan chiqarildi', auto_ban: 'Avtomatik cheklandi', group_create: 'Guruh yaratdi', notify: 'Bildirishnoma yubordi',
  moderation_access: 'Yozishmaga moderatsiya kirishi', block_user: 'O‘yinchini blokladi', report_resolved: 'Unga oid shikoyat ko‘rib chiqildi',
  message_removed: 'Xabari moderator tomonidan o‘chirildi', group_moderated: 'Guruh moderatsiyasi', group_kicked: 'Guruhdan chiqarildi',
};
const actText = (a) => {
  const m = a.meta || {};
  if (a.kind === 'run') return `${ACT.run}: ${num(m.m)} m, ${num(m.s)} ochko`;
  if (a.kind === 'session') return `${ACT.session}${m.v ? ` (v${m.v}, ${m.p || ''})` : ''}`;
  if (a.kind === 'banned') return `${ACT.banned}: ${m.reason || ''}${m.until ? ` — ${when(m.until)} gacha` : ' — cheksiz'}`;
  if (a.kind === 'nick') return `${ACT.nick}: ${m.from || ''} → ${m.to || ''}`;
  if (a.kind === 'report') return `${ACT.report} (${REASON[m.reason] || m.reason || ''})`;
  if (a.kind === 'notify') return `${ACT.notify} (${m.target === 'all' ? 'hammaga' : 'bitta o‘yinchiga'}, ${num(m.recipients)} ta)`;
  return ACT[a.kind] || a.kind;
};
const scopeText = (b) => (b?.scope === 'chat' ? 'Chat cheklangan' : 'Bloklangan');
const banLine = (b) => (b ? `${scopeText(b)}: ${b.reason}${b.until ? ` — ${when(b.until)} gacha` : ' — cheksiz'}${b.auto ? ' (avtomatik)' : ''}` : 'Faol');

function kpi(label, value, cls) { return h('div.kpi', { cls: cls || '' }, h('b', null, value), h('small', null, label)); }
function section(icon, title, ...kids) { return h('div.card.group.adm', null, h('div.ghead', null, ic(icon), h('span', null, title)), ...kids); }
function seg(opts, cur, fn) { return h('div.seg', null, opts.map(([k, text]) => { const b = btn('', null, text, () => fn(k)); b.setAttribute('aria-pressed', String(k === cur)); return b; })); }
const fail = (box, e) => box.replaceChildren(h('div.on-empty', null, ic('o-warn'), h('p', null, errText(e))));

export function adminView(ui) {
  const o = ui.o, A = o.api.admin, body = h('div.on-scroll.on-pad2'); let sub = 'stats', timer = 0;
  const tabs = h('div.seg.adm-tabs');
  const defs = [['stats', 'Statistika'], ['players', 'O‘yinchilar'], ['notify', 'Bildirishnoma'], ['mod', 'Moderatsiya'], ['system', 'Tizim']];
  const paintTabs = () => tabs.replaceChildren(...defs.map(([k, text]) => { const b = btn('', null, text, () => { sub = k; paintTabs(); open(); }); b.setAttribute('aria-pressed', String(k === sub)); return b; }));
  function open() { clearInterval(timer); body.scrollTop = 0; ({ stats, players, notify: notifyTab, mod, system })[sub](); }

  // ---------- statistika ----------
  async function stats() {
    body.replaceChildren(spinner('Yuklanmoqda…'));
    try {
      const s = await A.stats(), act = await A.activity({ limit: 30 });
      if (sub !== 'stats') return;
      const max = Math.max(1, ...s.daily.map((d) => d.active));
      const chart = h('div.bars14', null, s.daily.map((d) => h('div.b', { title: `${d.day}: ${d.active} faol, ${d.new} yangi, ${d.messages} xabar` },
        h('i', { style: { height: `${Math.round(d.active / max * 100)}%` } }), h('em', null, d.active || ''), h('small', null, d.day.slice(8)))));
      body.replaceChildren(
        h('div.kpis', null, kpi('Jami o‘yinchilar', num(s.total_players)), kpi('Hozir online', num(s.online_now), 'teal'), kpi('Bugun kirganlar', num(s.active_today)),
          kpi('Bugun yangi', num(s.new_today), 'gold'), kpi('7 kunda yangi', num(s.new_7d)), kpi('Bildirishnoma obunachilari (faol qurilma)', num(s.push_subscribers)),
          kpi('Bloklanganlar', num(s.banned_now), s.banned_now ? 'red' : ''), kpi('Ochiq shikoyatlar', num(s.reports_open), s.reports_open ? 'red' : ''),
          kpi('Bugungi xabarlar', num(s.messages_today)), kpi('Bugungi o‘yinlar', num(s.runs_today)), kpi('Jami o‘yinlar', num(s.runs_total)), kpi('24 soatdagi xatolar', num(s.errors_24h), s.errors_24h ? 'red' : '')),
        section('o-chart', 'Faol o‘yinchilar — 14 kun (Toshkent vaqti)', chart, h('small.on-note', null, 'Faol: o‘sha kuni o‘yinga kirgan, o‘ynagan yoki ro‘yxatdan o‘tgan o‘yinchilar.')),
        section('o-server', 'O‘yin versiyalari (so‘nggi 7 kun)', s.versions.length ? h('div.tbl', null, s.versions.map((v) => h('div.tr', null, h('span', null, `v${v.version}`), h('span', null, v.platform), h('b', null, num(v.players))))) : h('p.on-note', null, 'Hali ma‘lumot yo‘q')),
        section('o-clock', 'So‘nggi faoliyat', act.length ? h('div.alist', null, act.map((a) => h('button.ar', { type: 'button', on: { click: () => a.user_id && ui.push(playerView(ui, a.user_id)) } }, h('b', null, a.nickname || '—'), h('span', null, actText(a)), h('small', null, when(a.created_at))))) : h('p.on-note', null, 'Hali faoliyat yo‘q')),
        h('small.on-note', null, `Yangilandi: ${hm(s.server_time)}. Har 30 soniyada yangilanadi.`));
      timer = setInterval(() => { if (ui.visible && sub === 'stats' && ui.top()?.key === 'admin') stats(); }, 30000);
    } catch (e) { fail(body, e); }
  }

  // ---------- o'yinchilar ----------
  let pq = '', pf = 'all', poff = 0;
  function players() {
    const input = h('input.on-input.search', { type: 'search', value: pq, placeholder: 'Gmail, o‘yinchi ID, TR-kod yoki taxallus', 'aria-label': 'Qidirish' });
    const list = h('div.on-list'), filters = h('div');
    const paintF = () => filters.replaceChildren(seg([['all', 'Hammasi'], ['online', 'Online'], ['today', 'Bugun'], ['new', 'Yangi'], ['banned', 'Bloklangan'], ['reported', 'Shikoyat']], pf, (k) => { pf = k; poff = 0; paintF(); load(); }));
    let t = 0; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { pq = input.value.trim(); poff = 0; load(); }, 350); });
    async function load() {
      list.replaceChildren(spinner());
      try {
        const r = await A.players(pq, pf, poff);
        list.replaceChildren(h('small.on-note', null, `Topildi: ${num(r.total)}`), ...r.items.map((p) => h('button.crow', { type: 'button', on: { click: () => ui.push(playerView(ui, p.id)) } },
          avatar(p.nickname, p.avatar, 44, p.online), h('div.cm', null, h('b', null, p.nickname, p.ban ? h('span.chip.red', null, scopeText(p.ban)) : null, p.open_reports ? h('span.chip.gold', null, `${p.open_reports} shikoyat`) : null),
            h('span', null, `${p.email} · ${p.code}`), h('small', null, `Oxirgi: ${when(p.last_seen_at)} · ${num(p.runs)} o‘yin`)))),
        h('div.brow', null, poff > 0 ? btn('btn.sm.ghost', null, '← Oldingi', () => { poff = Math.max(0, poff - 30); load(); }) : null, poff + 30 < r.total ? btn('btn.sm.ghost', null, 'Keyingi →', () => { poff += 30; load(); }) : null));
        if (!r.items.length) list.append(empty('o-search', 'Hech kim topilmadi'));
      } catch (e) { fail(list, e); }
    }
    paintF(); body.replaceChildren(h('div.on-searchbar', null, ic('o-search', 'ic lead'), input), filters, list); load();
  }

  // ---------- bildirishnoma ----------
  const draft = { target: 'all', user: null, kind: 'admin', title: '', body: '' };
  function notifyTab(preUser) {
    if (preUser) { draft.target = 'user'; draft.user = preUser; }
    const title = h('input.on-input', { maxLength: 80, value: draft.title, placeholder: 'Sarlavha', 'aria-label': 'Sarlavha' });
    const text = h('textarea.on-input', { maxLength: 1000, rows: 5, value: draft.body, placeholder: 'Matn', 'aria-label': 'Matn' });
    const cnt = h('small.on-note'), prev = h('div'), hist = h('div.on-list'), tgt = h('div'), err = h('p.on-err', { role: 'alert' });
    const upd = () => { draft.title = title.value; draft.body = text.value; cnt.textContent = `${title.value.length}/80 · ${text.value.length}/1000`; };
    title.addEventListener('input', upd); text.addEventListener('input', upd); upd();
    function paintTarget() {
      const pick = draft.target === 'user' ? h('div.fl', null, draft.user ? h('div.crow', null, avatar(draft.user.nickname, draft.user.avatar, 36), h('div.cm', null, h('b', null, draft.user.nickname), h('span', null, draft.user.email || draft.user.code)), btn('btn.sm.ghost', null, 'O‘zgartirish', choose)) : btn('btn.sm.gold', 'o-search', 'O‘yinchini tanlash', choose)) : null;
      put(tgt, seg([['all', 'Hammaga'], ['user', 'Bitta o‘yinchiga']], draft.target, (k) => { draft.target = k; paintTarget(); }), pick,
        draft.target === 'all' ? seg([['admin', 'Oddiy'], ['announcement', 'E‘lon (chatlar tepasida)']], draft.kind, (k) => { draft.kind = k; paintTarget(); }) : null);
    }
    async function choose() {
      const p = await pickAdminPlayer(ui); if (p) { draft.user = p; paintTarget(); }
    }
    const showPreview = () => {
      upd(); err.textContent = '';
      if (!draft.title.trim() || !draft.body.trim()) { err.textContent = 'Sarlavha va matnni yozing'; return false; }
      prev.replaceChildren(h('div.sub', null, 'Ko‘rinishi — o‘yin ichida'),
        h('div.card.nf.new', { cls: `k-${draft.target === 'all' ? draft.kind : 'admin'}` }, h('div.nfh', null, ic(draft.kind === 'announcement' && draft.target === 'all' ? 'o-mega' : 'o-bell'), h('small', null, draft.kind === 'announcement' && draft.target === 'all' ? 'E‘lon' : 'Toshkent Runner'), h('small.t', null, 'hozir')), h('b', null, draft.title.trim()), h('p', null, draft.body.trim())),
        h('div.sub', null, 'Ko‘rinishi — telefon bildirishnomasi'),
        h('div.andr', null, h('img', { src: 'assets/icons/icon-192.png', alt: '' }), h('div', null, h('small', null, 'Toshkent Runner · hozir'), h('b', null, draft.title.trim()), h('span', null, draft.body.trim().slice(0, 140)))));
      return true;
    };
    const send = async () => {
      if (!showPreview()) return;
      if (draft.target === 'user' && !draft.user) { err.textContent = 'O‘yinchini tanlang'; return; }
      const who = draft.target === 'all' ? 'HAMMA o‘yinchilarga' : `${draft.user.nickname} ga`;
      if (!(await confirmBox('Bildirishnoma yuborilsinmi?', `${who}: “${draft.title.trim()}”`, 'YUBORISH', false))) return;
      try {
        const r = await A.notify(draft.target, draft.user?.id, draft.title.trim(), draft.body.trim(), draft.kind);
        toast(`Yuborildi: ${num(r.recipients)} ta o‘yinchiga`); draft.title = ''; draft.body = ''; title.value = ''; text.value = ''; upd(); prev.replaceChildren(); loadHist();
      } catch (e) { err.textContent = errText(e); }
    };
    async function loadHist() {
      hist.replaceChildren(spinner());
      try {
        const r = await A.notifications();
        hist.replaceChildren(...(r.length ? r.map((n) => h('div.card.nf', null, h('div.nfh', null, ic(n.kind === 'announcement' ? 'o-mega' : 'o-bell'), h('small', null, n.target === 'all' ? (n.kind === 'announcement' ? 'E‘lon — hammaga' : 'Hammaga') : `→ ${n.target_nick || 'o‘yinchi'}`), h('small.t', null, when(n.created_at))),
          h('b', null, n.title), h('p', null, n.body), h('small.on-note', null, `Qabul qildi: ${num(n.recipients)} · O‘qidi: ${num(n.read)}`))) : [h('p.on-note', null, 'Hali yuborilmagan')]));
      } catch (e) { fail(hist, e); }
    }
    paintTarget();
    body.replaceChildren(section('o-bell', 'Yangi bildirishnoma', tgt, title, text, cnt, err, h('div.brow', null, btn('btn.sm.ghost', 'o-eye', 'Ko‘rib chiqish', showPreview), btn('btn.sm.gold', 'o-send', 'Yuborish', send)), prev,
      h('small.on-note', null, 'O‘yin ichida darhol ko‘rinadi; Android ilovada ilova yopiq bo‘lsa ham telefon bildirishnomasi bo‘lib keladi (Android uni ~15 daqiqagacha kechiktirishi mumkin).')),
    section('o-clock', 'Yuborilganlar tarixi', hist));
    loadHist();
  }

  // ---------- moderatsiya ----------
  let msub = 'reports', rstat = 'open';
  function mod() {
    const box = h('div'), top = h('div');
    const paintTop = () => top.replaceChildren(seg([['reports', 'Shikoyatlar'], ['groups', 'Guruhlar'], ['overview', 'Chat holati'], ['log', 'Kirish jurnali']], msub, (k) => { msub = k; paintTop(); load(); }));
    async function load() {
      box.replaceChildren(spinner());
      try {
        if (msub === 'reports') {
          const r = await A.reports(rstat);
          box.replaceChildren(seg([['open', 'Ochiq'], ['resolved', 'Hal qilingan'], ['rejected', 'Rad etilgan'], ['all', 'Hammasi']], rstat, (k) => { rstat = k; load(); }),
            ...(r.length ? r.map((x) => h('button.card.rep', { type: 'button', cls: x.status, on: { click: () => ui.push(reportView(ui, x.id, load)) } },
              h('div.nfh', null, ic('o-flag'), h('b', null, REASON[x.reason] || x.reason), h('small.t', null, when(x.created_at))),
              h('p', null, `${x.reporter_nick || '—'} → ${x.target_nick || '—'}${x.target_code ? ` (${x.target_code})` : ''}`),
              x.reported_message ? h('p.q', null, x.reported_message.deleted ? '[o‘chirilgan]' : x.reported_message.kind === 'text' ? x.reported_message.body : `[${x.reported_message.kind}]`) : null,
              h('small.on-note', null, `${x.status === 'open' ? 'Ochiq' : x.status === 'resolved' ? 'Hal qilingan' : 'Rad etilgan'} · dalil: ${x.evidence_count} xabar · bu o‘yinchiga ochiq: ${x.target_open}`))) : [empty('o-check', 'Shikoyat yo‘q')]));
        } else if (msub === 'groups') {
          const input = h('input.on-input.search', { type: 'search', placeholder: 'Guruh nomi', 'aria-label': 'Guruh nomi' }), list = h('div.on-list');
          const fill = async (q) => {
            list.replaceChildren(spinner());
            try {
              const r = await A.groups(q);
              list.replaceChildren(...(r.length ? r.map((g) => h('button.crow', { type: 'button', on: { click: () => ui.push(groupView(ui, g.id)) } }, h('span.av.grp', null, ic('o-group')),
                h('div.cm', null, h('b', null, g.title, g.locked ? h('span.chip.gold', null, 'yopiq') : null, g.deleted_at ? h('span.chip.red', null, 'o‘chirilgan') : null, g.open_reports ? h('span.chip.red', null, `${g.open_reports} shikoyat`) : null),
                  h('span', null, `Ega: ${g.owner_nick || '—'} · ${num(g.members)} a‘zo · ${num(g.messages)} xabar`), h('small', null, `Oxirgi: ${when(g.last_message_at)}`)))) : [empty('o-group', 'Guruh yo‘q')]));
            } catch (e) { fail(list, e); }
          };
          let t = 0; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => fill(input.value.trim()), 350); });
          box.replaceChildren(h('div.on-searchbar', null, ic('o-search', 'ic lead'), input), list); fill('');
        } else if (msub === 'overview') {
          const c = await A.chatOverview();
          box.replaceChildren(h('div.kpis', null, kpi('Yashirilgan (24 soat)', num(c.flagged_24h)), kpi('Yashirilgan (7 kun)', num(c.flagged_7d)), kpi('Xabarlar (7 kun)', num(c.messages_7d)),
            kpi('Rasm/video/ovoz (7 kun)', num(c.media_7d)), kpi('Kutilayotgan so‘rovlar', num(c.pending_requests)), kpi('Avtomatik cheklov (7 kun)', num(c.auto_bans_7d))),
          section('o-flag', 'Ochiq shikoyatlar sababi', Object.keys(c.reports_by_reason).length ? h('div.tbl', null, Object.entries(c.reports_by_reason).map(([k, n]) => h('div.tr', null, h('span', null, REASON[k] || k), h('b', null, num(n))))) : h('p.on-note', null, 'Ochiq shikoyat yo‘q')),
          section('o-group', 'Eng faol guruhlar (7 kun)', c.top_groups.length ? h('div.tbl', null, c.top_groups.map((g) => h('div.tr', null, h('span', null, g.title), h('b', null, `${num(g.n)} xabar`)))) : h('p.on-note', null, 'Hali yo‘q')),
          h('small.on-note', null, '“Yashirilgan” — telefon, email, havola yoki haqoratli so‘z server tomonidan yashirilgan xabarlar.'));
        } else {
          const r = await A.accessLog();
          box.replaceChildren(h('small.on-note', null, 'Ega shaxsiy yozishmani ko‘rgan har bir holat shu yerda saqlanadi va o‘chirilmaydi.'),
            ...(r.length ? r.map((x) => h('div.card.nf', null, h('div.nfh', null, ic('o-eye'), h('small', null, x.basis === 'report' ? `Shikoyat #${x.report_id}` : x.basis === 'legal' ? 'Qonuniy talab' : 'Xavfsizlik'), h('small.t', null, when(x.created_at))),
              h('b', null, x.kind === 'group' ? x.title : x.members || '—'), h('p', null, x.reason), h('small.on-note', null, `Ko‘rilgan xabarlar: ${num(x.messages_viewed)} · ruxsat ${when(x.expires_at)} gacha · ${x.admin_email}`))) : [h('p.on-note', null, 'Hali kirish bo‘lmagan')]));
        }
      } catch (e) { fail(box, e); }
    }
    paintTop(); body.replaceChildren(top, box); load();
  }

  // ---------- tizim ----------
  async function system() {
    body.replaceChildren(spinner('Yuklanmoqda…'));
    try {
      const t0 = performance.now(), s = await A.server(), ping = Math.round(performance.now() - t0), er = await A.errors();
      if (sub !== 'system') return;
      const tables = Object.entries(s.tables || {}).sort((a, b) => b[1].rows - a[1].rows).slice(0, 10);
      body.replaceChildren(
        h('div.kpis', null, kpi('Server javobi', `${ping} ms`, ping < 600 ? 'teal' : 'red'), kpi('Realtime', o.rt === 'SUBSCRIBED' ? 'ulangan' : o.rt, o.rt === 'SUBSCRIBED' ? 'teal' : 'red'),
          kpi('Ma‘lumotlar bazasi', bytes(s.db_size)), kpi('Ulanishlar', num(s.connections)), kpi('Akkauntlar (auth)', num(s.auth_users)), kpi('Ilova versiyasi', `v${VERSION}`)),
        section('o-server', 'Server', h('div.tbl', null,
          h('div.tr', null, h('span', null, 'Server vaqti'), h('b', null, new Date(s.db_time).toLocaleString())), h('div.tr', null, h('span', null, 'PostgreSQL'), h('b', null, s.pg_version)),
          h('div.tr', null, h('span', null, 'Ishga tushgan'), h('b', null, new Date(s.started_at).toLocaleString())), h('div.tr', null, h('span', null, 'Realtime jadvallar'), h('b', null, (s.realtime_tables || []).join(', '))),
          h('div.tr', null, h('span', null, 'Oxirgi xato'), h('b', null, when(s.last_error_at))), h('div.tr', null, h('span', null, 'Bu qurilma'), h('b', null, platform())))),
        section('o-image', 'Fayl ombori', (s.storage || []).length ? h('div.tbl', null, s.storage.map((b) => h('div.tr', null, h('span', null, b.bucket), h('b', null, `${num(b.files)} fayl · ${bytes(b.bytes)}`)))) : h('p.on-note', null, 'Hali fayl yo‘q')),
        section('o-chart', 'Jadvallar', h('div.tbl', null, tables.map(([k, v]) => h('div.tr', null, h('span', null, k), h('b', null, `${num(v.rows)} qator · ${bytes(v.bytes)}`))))),
        section('o-warn', 'Xatolar (7 kun, guruhlangan)', er.groups.length ? h('div.alist', null, er.groups.map((g) => h('details.err', null, h('summary', null, h('b', null, `${num(g.n)}×`), h('span', null, g.message), h('small', null, when(g.last))),
          h('small.on-note', null, `O‘yinchilar: ${num(g.users)} · versiyalar: ${(g.versions || []).join(', ')} · ${(g.platforms || []).join(', ')}`)))) : h('p.on-note', null, 'Xato yo‘q')),
        section('o-clock', 'So‘nggi xatolar', er.latest.length ? h('div.alist', null, er.latest.slice(0, 20).map((x) => h('details.err', null, h('summary', null, h('span', null, x.message), h('small', null, `${when(x.created_at)} · v${x.version || '?'} · ${x.platform || ''}${x.nickname ? ` · ${x.nickname}` : ''}`)), x.stack ? h('pre', null, x.stack) : null))) : h('p.on-note', null, 'Xato yo‘q')));
    } catch (e) { fail(body, e); }
  }

  paintTabs();
  return {
    key: 'admin', title: 'EGA PANELI', el: h('div.on-col', null, tabs, body),
    act: () => [btn('btn.round.sm', 'i-again', null, () => open(), 'Yangilash')],
    show: () => { if (!o.me?.is_admin) { body.replaceChildren(h('p.on-err', null, 'Ruxsat yo‘q')); return; } open(); },
    hide: () => clearInterval(timer),
    openNotify: (p) => { sub = 'notify'; paintTabs(); clearInterval(timer); notifyTab(p); },
  };
}

/** Ega uchun o'yinchi tanlash (admin_players qidiruvi) */
function pickAdminPlayer(ui) {
  const A = ui.o.api.admin; let t = 0;
  return custom((close) => {
    const s = h('input.on-input.search', { type: 'search', placeholder: 'Gmail, ID, TR-kod yoki taxallus', autofocus: true, 'aria-label': 'Qidirish' }), list = h('div.on-list.scrolly');
    s.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => {
      try { const r = await A.players(s.value.trim(), 'all', 0); list.replaceChildren(...r.items.map((p) => h('button.crow', { type: 'button', on: { click: () => close(p) } }, avatar(p.nickname, p.avatar, 38), h('div.cm', null, h('b', null, p.nickname), h('span', null, `${p.email} · ${p.code}`))))); }
      catch (e) { list.replaceChildren(h('p.on-err', null, errText(e))); }
    }, 320); });
    return h('div.on-sheet.tall', null, h('div.sh-title', null, 'O‘yinchini tanlang'), s, list, btn('sh-item.cancel', null, 'Bekor qilish', () => close(null)));
  }, 'bottom');
}

// ---------- o'yinchi tafsiloti ----------
function playerView(ui, id) {
  const o = ui.o, A = o.api.admin, box = h('div.on-scroll.on-pad2');
  const tr = (k, v) => h('div.tr', null, h('span', null, k), h('b', null, v ?? '—'));
  async function load() {
    box.replaceChildren(spinner());
    try {
      const p = await A.player(id), s = p.stats || {}, c = p.counts;
      box.replaceChildren(
        h('div.card.pcard', null, avatar(p.nickname, p.avatar || p.google_avatar, 84, p.online), h('div.pnick', null, h('b', null, p.nickname)),
          h('span.chip', { cls: p.ban ? 'red' : 'teal' }, banLine(p.ban)),
          btn('mycode', 'o-copy', p.email, async () => { if (await copyText(p.email)) toast('Nusxa olindi'); }),
          btn('mycode', 'o-copy', `ID: ${p.id}`, async () => { if (await copyText(p.id)) toast('Nusxa olindi'); }),
          h('small.on-note', null, `${p.code} · ${p.google_name || ''}`)),
        h('div.brow.wrap', null,
          !p.is_owner ? btn('btn.sm.danger-btn', 'o-block', p.ban ? 'Blokni o‘zgartirish' : 'Bloklash', () => blockForm(p)) : null,
          p.ban ? btn('btn.sm.buy', 'o-check', 'Blokdan chiqarish', unblock) : null,
          btn('btn.sm.gold', 'o-bell', 'Bildirishnoma', () => { ui.pop(); ui.adminV?.openNotify({ id: p.id, nickname: p.nickname, email: p.email, avatar: p.avatar || p.google_avatar, code: p.code }); })),
        section('o-user', 'Profil', h('div.tbl', null, tr('Ro‘yxatdan o‘tgan', when(p.created_at)), tr('Oxirgi faollik', `${when(p.last_seen_at)}${p.online ? ' (online)' : ''}`), tr('Oxirgi kirish (Google)', when(p.last_sign_in_at)),
          tr('Qurilma', `${p.platform || '—'} · v${p.version || '?'}`), tr('Yosh guruhi', { u13: '13 yoshgacha', '13_17': '13–17', '18p': '18+' }[p.age_group] || 'tanlanmagan'), tr('Kim yoza oladi', { everyone: 'Hamma', requests: 'So‘rov orqali', nobody: 'Hech kim' }[p.dm_policy]),
          tr('Online holat', p.show_online ? 'ko‘rinadi' : 'yashirin'), tr('Kirish usuli', (p.providers || []).join(', ')))),
        section('o-chart', 'O‘yin statistikasi', h('div.tbl', null, tr('O‘yinlar', num(s.runs)), tr('Eng uzoq masofa', `${num(s.best_distance)} m`), tr('Eng ko‘p ochko', num(s.best_score)), tr('Jami masofa', `${num(s.total_distance)} m`),
          tr('Jami tanga', num(s.total_coins)), tr('O‘ynagan vaqt', `${Math.round((s.play_seconds || 0) / 60)} daqiqa`), tr('Eng uzoq viloyat', `${(s.max_region || 0) + 1}`), tr('Oxirgi o‘yin', when(s.last_run_at)),
          s.imported ? tr('Qurilmadan qo‘shilgan', `${num(s.imported.runs)} o‘yin, ${num(s.imported.distance)} m`) : null)),
        section('o-chat', 'Chat va xavfsizlik', h('div.tbl', null, tr('Xabarlar (jami / 7 kun)', `${num(c.messages)} / ${num(c.messages_7d)}`), tr('Yashirilgan xabarlar (7 kun)', num(c.flagged_7d)), tr('Faol suhbatlar', num(c.conversations)),
          tr('Unga shikoyatlar (jami / ochiq)', `${num(c.reports_against)} / ${num(c.reports_open)}`), tr('U yuborgan shikoyatlar', num(c.reports_made)), tr('Uni bloklaganlar', num(c.blocked_by)), tr('Bildirishnoma qurilmalari', num(c.devices)))),
        section('o-block', 'Bloklar tarixi', p.bans.length ? h('div.alist', null, p.bans.map((b) => h('div.ar', null, h('b', null, scopeText(b)), h('span', null, `${b.reason}${b.auto ? ' (avtomatik)' : ''}`), h('small', null, `${when(b.since)} → ${b.lifted_at ? `olib tashlangan ${when(b.lifted_at)}` : b.until ? when(b.until) : 'cheksiz'}`)))) : h('p.on-note', null, 'Blok bo‘lmagan')),
        section('o-clock', 'Faoliyat tarixi', p.activity.length ? h('div.alist', null, p.activity.map((a) => h('div.ar', null, h('span', null, actText(a)), h('small', null, when(a.created_at))))) : h('p.on-note', null, 'Faoliyat yo‘q')));
    } catch (e) { fail(box, e); }
  }
  function blockForm(p) {
    let scope = 'all', minutes = 1440;
    custom((close) => {
      const reason = h('textarea.on-input', { rows: 3, maxLength: 500, placeholder: 'Bloklash sababi (o‘yinchiga ko‘rinadi)', 'aria-label': 'Sabab', autofocus: true });
      const scopeBox = h('div'), durBox = h('div'), err = h('p.on-err');
      const paint = () => {
        scopeBox.replaceChildren(seg([['all', 'To‘liq (online)'], ['chat', 'Faqat chat']], scope, (k) => { scope = k; paint(); }));
        durBox.replaceChildren(seg([[60, '1 soat'], [1440, '1 kun'], [10080, '7 kun'], [43200, '30 kun'], [0, 'Cheksiz']], minutes, (k) => { minutes = k; paint(); }));
      };
      paint();
      return h('div.on-sheet.tall', null, h('div.sh-title', null, `Bloklash: ${p.nickname}`), h('div.scrolly', null, h('small.on-note', null, 'Turi'), scopeBox, h('small.on-note', null, 'Muddati'), durBox, reason, err,
        h('small.on-note', null, 'O‘yinchiga sabab va muddat bildirishnoma bo‘lib boradi. O‘yinni oflayn o‘ynashi cheklanmaydi.')),
      btn('btn.wide.danger-btn', 'o-block', 'BLOKLASH', async () => {
        if (reason.value.trim().length < 3) { err.textContent = 'Sababni yozing (kamida 3 belgi)'; return; }
        try { await A.block(p.id, reason.value.trim(), minutes || null, scope); close(); toast('Bloklandi'); load(); } catch (e) { err.textContent = errText(e); }
      }), btn('sh-item.cancel', null, 'Bekor qilish', () => close()));
    }, 'bottom');
  }
  async function unblock() {
    const note = await promptBox('Blokdan chiqarish', { placeholder: 'Izoh (ixtiyoriy)', max: 300, yes: 'BLOKDAN CHIQARISH' });
    if (note === null) return;
    try { const n = await A.unblock(id, note || null); toast(n ? 'Blokdan chiqarildi' : 'Faol blok yo‘q'); load(); } catch (e) { toast(errText(e), { bad: true }); }
  }
  return { key: 'adm-player', title: 'O‘yinchi', el: box, show: load };
}

// ---------- shikoyat tafsiloti ----------
function evidenceList(ui, items) {
  return h('div.evid', null, items.map((m) => {
    const media = m.media && !m.deleted ? h('button.media.ev', { type: 'button' }, m.kind === 'video' ? h('i.play', null, ic('o-play')) : null) : null;
    if (media) {
      const path = m.kind === 'image' ? m.media : m.meta?.thumb;
      if (path) ui.signer.get(path).then((u) => { if (u) media.prepend(h('img', { src: u, alt: '' })); });
      media.addEventListener('click', async () => { const u = await ui.signer.get(m.media); if (!u) { toast('Fayl ochilmadi', { bad: true }); return; } custom((close) => h('div.viewer', { on: { click: () => close() } }, m.kind === 'image' ? h('img', { src: u, alt: '' }) : m.kind === 'video' ? h('video', { src: u, controls: true, autoplay: true, playsInline: true }) : h('audio', { src: u, controls: true, autoplay: true })), 'dark'); });
    }
    return h('div.evm', { cls: m.reported ? 'hl' : '' }, h('small', null, `${m.nick || '—'} · ${when(m.at)}${m.deleted ? ' · o‘chirilgan' : ''}`),
      m.kind === 'system' ? h('p', null, sysText(m.body, m.nick)) : m.kind === 'text' || m.body ? h('p', null, m.body || '') : null, media, m.kind === 'voice' && !m.deleted ? h('small.on-note', null, '[ovozli xabar — bosib eshiting]') : null);
  }));
}

function reportView(ui, id, onDone) {
  const o = ui.o, A = o.api.admin, box = h('div.on-scroll.on-pad2');
  async function load() {
    box.replaceChildren(spinner());
    try {
      const r = await A.report(id);
      let banScope = null, banMin = 1440, del = false;
      const note = h('textarea.on-input', { rows: 2, maxLength: 500, placeholder: 'Qaror izohi (ichki)', 'aria-label': 'Izoh' }), err = h('p.on-err'), opts = h('div');
      const paintOpts = () => put(opts,
        r.message_id ? h('label.chk', null, Object.assign(h('input', { type: 'checkbox', on: { change: (e) => { del = e.target.checked; } } }), { checked: del }), h('span', null, 'Shikoyat qilingan xabarni o‘chirish')) : null,
        r.target ? h('div.fl', null, h('small.on-note', null, 'O‘yinchiga chora'), seg([[null, 'Chorasiz'], ['chat', 'Chatni cheklash'], ['all', 'To‘liq bloklash']], banScope, (k) => { banScope = k; paintOpts(); }),
          banScope ? seg([[60, '1 soat'], [1440, '1 kun'], [10080, '7 kun'], [43200, '30 kun'], [0, 'Cheksiz']], banMin, (k) => { banMin = k; paintOpts(); }) : null) : null);
      paintOpts();
      const resolve = async (status) => {
        if (banScope && note.value.trim().length < 3) { err.textContent = 'Chora uchun izoh (sabab) yozing — u o‘yinchiga ko‘rinadi'; return; }
        try { await A.resolve(id, { status, note: note.value.trim() || null, banScope, banMinutes: banScope ? banMin || null : null, deleteMessage: del }); toast(status === 'resolved' ? 'Hal qilindi' : 'Rad etildi'); onDone?.(); ui.pop(); }
        catch (e) { err.textContent = errText(e); }
      };
      put(box,
        h('div.card.nf', null, h('div.nfh', null, ic('o-flag'), h('b', null, `#${r.id} · ${REASON[r.reason] || r.reason}`), h('small.t', null, when(r.created_at))),
          h('p', null, `Shikoyatchi: ${r.reporter?.nickname || '—'} (${r.reporter?.code || ''})`),
          r.target ? h('button.lnk', { type: 'button', on: { click: () => ui.push(playerView(ui, r.target.id)) } }, `Ayblanuvchi: ${r.target.nickname} (${r.target.code}) — ${banLine(r.target.ban)} · shikoyatlar: ${r.target.reports_open} ochiq / ${r.target.reports_total} jami →`) : null,
          r.details ? h('p.q', null, r.details) : null, h('small.on-note', null, `Holat: ${{ open: 'ochiq', resolved: 'hal qilingan', rejected: 'rad etilgan' }[r.status] || r.status}${r.action ? ` · ${r.action}` : ''}${r.resolution ? ` · ${r.resolution}` : ''}`)),
        section('o-chat', `Dalil: ${r.evidence.length} xabar (shikoyat paytidagi nusxa)`, evidenceList(ui, r.evidence)),
        r.status === 'open' ? section('o-shield', 'Qaror', opts, note, err, h('div.brow', null, btn('btn.sm.buy', 'o-check', 'Hal qilindi', () => resolve('resolved')), btn('btn.sm.ghost', 'o-close', 'Rad etish', () => resolve('rejected')))) : null,
        (r.conversation_id || r.direct_id) ? section('o-eye', r.conversation_id ? 'Suhbatni to‘liq ko‘rish' : 'Ikkalasi o‘rtasidagi shaxsiy suhbat',
          h('small.on-note', null, 'Faqat zarur bo‘lsa. Sabab yoziladi, 30 daqiqalik ruxsat beriladi va jurnalga yoziladi.'),
          btn('btn.sm.ghost', 'o-eye', 'Sabab yozib ochish', () => openConversation(ui, r.conversation_id || r.direct_id, 'report', r.id))) : null);
    } catch (e) { fail(box, e); }
  }
  return { key: 'adm-report', title: 'Shikoyat', el: box, show: load };
}

/** Moderatsiya kirishi: asos va sabab → 30 daqiqalik ruxsat → faqat o'qish uchun ko'rinish */
async function openConversation(ui, conv, basis0, report) {
  const A = ui.o.api.admin; let basis = basis0 || 'safety';
  const res = await custom((close) => {
    const reason = h('textarea.on-input', { rows: 3, maxLength: 500, placeholder: 'Sabab (kamida 10 belgi): nima uchun yozishmani ko‘rish zarur', autofocus: true, 'aria-label': 'Sabab' }), err = h('p.on-err'), bx = h('div');
    const paint = () => bx.replaceChildren(seg([['report', 'Shikoyat asosida'], ['safety', 'Xavfsizlik'], ['legal', 'Qonuniy talab']], basis, (k) => { basis = k; paint(); }));
    paint();
    return h('div.on-sheet.tall', null, h('div.sh-title', null, 'Shaxsiy yozishmani ko‘rish'), h('div.scrolly', null, h('small.on-note', null, 'Foydalanuvchilar maxfiyligi muhim: faqat aniq moderatsiya, xavfsizlik yoki qonuniy zarurat bo‘lsa oching. Har bir kirish o‘chirilmaydigan jurnalga yoziladi.'), bx, reason, err),
      btn('btn.wide.danger-btn', 'o-eye', 'RUXSAT OLISH', async () => {
        if (reason.value.trim().length < 10) { err.textContent = 'Sababni batafsilroq yozing (kamida 10 belgi)'; return; }
        try { close(await A.openConversation(conv, basis, reason.value.trim(), basis === 'report' ? report : null)); } catch (e) { err.textContent = errText(e); }
      }), btn('sh-item.cancel', null, 'Bekor qilish', () => close(null)));
  }, 'bottom');
  if (res) ui.push(modConvView(ui, conv, res));
}

function modConvView(ui, conv, access) {
  const A = ui.o.api.admin, list = h('div.evid'), info = h('small.on-note'); let items = [], more = true;
  const box = h('div.on-scroll.on-pad2', null, h('div.on-banner.warn', null, ic('o-eye'), h('p', null, `Moderatsiya rejimi: faqat o‘qish. Ruxsat ${hm(access.expires_at)} gacha. Ko‘rilgan har bir xabar jurnalga yoziladi.`)),
    h('div.card', null, h('b', null, access.kind === 'group' ? access.title : 'Shaxsiy suhbat'), h('p', null, access.members.map((m) => `${m.nickname} (${m.code})`).join(', '))), info, list);
  const older = btn('btn.sm.ghost', 'i-again', 'Avvalgi xabarlar', () => load(items[0]?.id));
  async function load(before) {
    try {
      const r = await A.conversationMessages(conv, before); items = [...r.items, ...items]; more = r.items.length >= 50;
      list.replaceChildren(more ? older : '', evidenceList(ui, items.map((m) => ({ ...m, at: m.at, nick: m.nick }))));
      info.textContent = `Ko‘rsatilgan: ${items.length} xabar`;
    } catch (e) { list.replaceChildren(h('p.on-err', null, errText(e))); }
  }
  return { key: 'adm-conv', title: 'Moderatsiya', el: box, show: () => { if (!items.length) load(null); } };
}

// ---------- guruh tafsiloti ----------
function groupView(ui, id) {
  const A = ui.o.api.admin, box = h('div.on-scroll.on-pad2');
  async function load() {
    box.replaceChildren(spinner());
    try {
      const g = await A.group(id);
      box.replaceChildren(
        h('div.card.ginfo', null, h('span.av.grp.big', null, ic('o-group')), h('h3', null, g.title), h('p', null, `${g.members.filter((m) => m.state === 'active').length} a‘zo · yaratilgan ${when(g.created_at)} · oxirgi xabar ${when(g.last_message_at)}`),
          g.deleted_at ? h('span.chip.red', null, `o‘chirilgan ${when(g.deleted_at)}`) : null,
          h('div.brow.wrap', null,
            btn('btn.sm.gold', g.locked ? 'o-check' : 'o-lock', g.locked ? 'Ochish' : 'Yopish (yozish taqiqlanadi)', async () => { try { await A.groupSet(id, { locked: !g.locked }); load(); } catch (e) { toast(errText(e), { bad: true }); } }),
            btn('btn.sm.ghost', 'o-edit', 'Nomini o‘zgartirish', async () => { const v = await promptBox('Yangi nom', { value: g.title, max: 40, min: 1 }); if (!v) return; try { await A.groupSet(id, { title: v }); load(); } catch (e) { toast(errText(e), { bad: true }); } }),
            !g.deleted_at ? btn('btn.sm.danger-btn', 'o-trash', 'O‘chirish', async () => { const r = await promptBox('Guruhni o‘chirish', { placeholder: 'Sabab', max: 300, min: 3, yes: 'O‘CHIRISH' }); if (!r) return; try { await A.groupSet(id, { del: true, reason: r }); toast('O‘chirildi'); load(); } catch (e) { toast(errText(e), { bad: true }); } }) : null,
            btn('btn.sm.ghost', 'o-eye', 'Yozishmani ko‘rish', () => openConversation(ui, id, 'safety')))),
        section('o-group', 'A‘zolar', h('div.on-list', null, g.members.map((m) => h('div.crow', null, avatar(m.nickname, null, 38), h('div.cm', null, h('b', null, m.nickname, m.role !== 'member' ? h('span.chip', null, m.role === 'owner' ? 'ega' : 'admin') : null), h('span', null, `${m.code} · ${m.state} · ${when(m.joined_at)}`)),
          m.state === 'active' || m.state === 'pending' ? btn('btn.sm.ghost', 'o-close', null, async () => { const r = await promptBox(`${m.nickname} — guruhdan chiqarish`, { placeholder: 'Sabab (ixtiyoriy)', max: 300, yes: 'CHIQARISH' }); if (r === null) return; try { await A.groupKick(id, m.id, r || null); load(); } catch (e) { toast(errText(e), { bad: true }); } }, 'Chiqarish') : null)))));
    } catch (e) { fail(box, e); }
  }
  return { key: 'adm-group', title: 'Guruh', el: box, show: load };
}

export const _test = { actText, banLine, T };
