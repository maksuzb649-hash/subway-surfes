// MINFIK OWNER PANEL — faqat server ega deb tasdiqlagan akkauntga ko'rinadi (me().is_admin). Har bir amal serverda yana
// tekshiriladi: Google + email, MFA (TOTP, aal2), oxirgi 12 soatdagi kod va bekor qilinmagan sessiya. Panel ochilganda MFA
// yoqilmagan bo'lsa — yoqish, yoqilgan bo'lsa — 6 xonali kod so'raladi; 15 daqiqa harakatsizlikda panel qulflanadi.
// Hamma raqamlar haqiqiy jadvallardan. Shaxsiy yozishmaga kirish faqat sabab yozilib, 30 daqiqalik ruxsat bilan va jurnalga yozilgan holda.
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
  signup: 'Ro‘yxatdan o‘tdi', session: 'O‘yinga kirdi', friend_request: 'Do‘stlik so‘rovi yubordi', friend_accept: 'Do‘stlikni qabul qildi',
  friend_remove: 'Do‘stlikdan chiqardi', call: 'Qo‘ng‘iroq qildi', run: 'O‘ynadi', setup: 'Profilni sozladi', nick: 'Taxallusini o‘zgartirdi', report: 'Shikoyat yubordi',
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
const EVENT = {
  admin_denied: 'Ega funksiyasiga ruxsatsiz urinish', admin_probe: 'Ega panelini tekshirish urinishi', mfa_required: 'MFA kodisiz urinish',
  mfa_stale: 'Eskirgan MFA bilan urinish', session_revoked: 'Bekor qilingan sessiya bilan urinish', owner_impersonation: 'Egaga taqlid (MINFIK nomi)',
  search_flood: 'Qidiruv hujumi (avtomatik so‘rovlar)', not_authenticated: 'Kirmasdan urinish',
};
const AUDIT = {
  block: 'Blokladi', unblock: 'Blokdan chiqardi', notify: 'Bildirishnoma yubordi', report_resolved: 'Shikoyatni hal qildi', report_rejected: 'Shikoyatni rad etdi',
  delete_message: 'Xabarni o‘chirdi', group_set: 'Guruhni boshqardi', group_kick: 'Guruhdan chiqardi', open_conversation: 'Yozishmani ochdi (moderatsiya)',
  view_player: 'O‘yinchi kartasini ko‘rdi', session_revoke: 'Sessiyani bekor qildi', settings_turn: 'Qo‘ng‘iroq serverini o‘zgartirdi',
  backup_create: 'Zaxira oldi', backup_export: 'Zaxirani yuklab oldi', backup_delete: 'Zaxirani o‘chirdi', backup_restore_player: 'O‘yinchini zaxiradan tikladi',
};
const uaShort = (ua) => { const u = String(ua || ''); return /ToshkentRunnerApp/.test(u) ? 'Android ilova' : /Android/.test(u) ? 'Android brauzer' : /iPhone|iPad/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : (u.slice(0, 40) || 'noma‘lum'); };
const scopeText = (b) => (b?.scope === 'chat' ? 'Chat cheklangan' : 'Bloklangan');
const banLine = (b) => (b ? `${scopeText(b)}: ${b.reason}${b.until ? ` — ${when(b.until)} gacha` : ' — cheksiz'}${b.auto ? ' (avtomatik)' : ''}` : 'Faol');

function kpi(label, value, cls) { return h('div.kpi', { cls: cls || '' }, h('b', null, value), h('small', null, label)); }
function section(icon, title, ...kids) { return h('div.card.group.adm', null, h('div.ghead', null, ic(icon), h('span', null, title)), ...kids); }
function seg(opts, cur, fn) { return h('div.seg', null, opts.map(([k, text]) => { const b = btn('', null, text, () => fn(k)); b.setAttribute('aria-pressed', String(k === cur)); return b; })); }
const fail = (box, e) => box.replaceChildren(h('div.on-empty', null, ic('o-warn'), h('p', null, GATE_TEXT[e?.message] || errText(e))));
const GATE_TEXT = { mfa_required: 'MFA kodi kerak — panelni qayta oching', mfa_stale: 'MFA kodi eskirgan — panelni qayta oching', session_revoked: 'Sessiya bekor qilingan — qayta kiring' };

const GATE = new Set(['mfa_required', 'mfa_stale', 'session_revoked', 'forbidden', 'not_authenticated']);

export function adminView(ui) {
  const o = ui.o, A = o.api.admin, body = h('div.on-scroll.on-pad2'); let sub = 'stats', timer = 0, unlocked = false, idleT = 0;
  const tabs = h('div.seg.adm-tabs');
  const defs = [['stats', 'Statistika'], ['players', 'O‘yinchilar'], ['notify', 'Bildirishnoma'], ['mod', 'Moderatsiya'], ['security', 'Xavfsizlik'], ['system', 'Tizim']];
  const paintTabs = () => tabs.replaceChildren(...defs.map(([k, text]) => { const b = btn('', null, text, () => { sub = k; paintTabs(); open(); }); b.setAttribute('aria-pressed', String(k === sub)); return b; }));
  function open() { clearInterval(timer); body.scrollTop = 0; if (!unlocked) { gate(); return; } tabs.hidden = false; ({ stats, players, notify: notifyTab, mod, security, system })[sub](); }
  // server darvozadan o'tkazmasa (MFA eskirdi, sessiya bekor qilindi) — kod qayta so'raladi
  const fail = (box, e) => { if (GATE.has(e?.message)) { unlocked = false; gate(e.message); return; } box.replaceChildren(h('div.on-empty', null, ic('o-warn'), h('p', null, errText(e)))); };
  // 15 daqiqa harakatsiz — panel qulflanadi (TOTP kodi qayta so'raladi)
  const poke = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (unlocked) { unlocked = false; if (ui.top()?.key === 'admin') gate('idle'); } }, 15 * 60 * 1000); };
  body.addEventListener('pointerdown', poke, { passive: true });

  // ---------- MFA darvozasi ----------
  async function gate(why) {
    clearInterval(timer); tabs.hidden = true; body.replaceChildren(spinner('Xavfsizlik tekshirilmoqda…'));
    let st, mf;
    try { [st, mf] = await Promise.all([A.status(), o.mfaState()]); } catch (e) { body.replaceChildren(h('div.on-empty', null, ic('o-warn'), h('p', null, errText(e)), btn('btn.gold', 'i-again', 'Qayta urinish', () => gate()))); return; }
    if (!st.owner) { body.replaceChildren(h('p.on-err', null, 'Ruxsat yo‘q')); return; }
    if (st.ready && why !== 'idle') { unlocked = true; poke(); open(); return; }
    if (!st.session_ok && st.aal === 'aal2') {
      body.replaceChildren(section('o-devices', 'Sessiya bekor qilingan', h('p', null, 'Bu qurilmadagi sessiya boshqa joydan bekor qilingan. Xavfsizlik uchun qaytadan kiring.'),
        btn('btn.wide.gold', 'o-logout', 'Chiqish va qayta kirish', () => o.signOut())));
      return;
    }
    const err = h('p.on-err', { role: 'alert' });
    const codeIn = h('input.on-input.mfa-code', { inputmode: 'numeric', autocomplete: 'one-time-code', maxLength: 6, placeholder: '000000', 'aria-label': '6 xonali kod' });
    const verify = async (factorId, b) => {
      err.textContent = ''; const code = codeIn.value.replace(/\D/g, '');
      if (code.length !== 6) { err.textContent = '6 xonali kodni kiriting'; return; }
      b.disabled = true;
      try { await o.mfaVerify(factorId, code); const s2 = await A.status(); if (!s2.ready) throw new Error(s2.session_ok ? 'mfa_required' : 'session_revoked'); unlocked = true; poke(); toast('Ega paneli ochildi'); open(); }
      catch (e) { err.textContent = e.message === 'mfa_code_bad' ? 'Kod noto‘g‘ri yoki eskirgan — ilovadagi yangi kodni kiriting' : errText(e); b.disabled = false; codeIn.select(); }
    };
    if (mf.factors.length) {
      const f = mf.factors[0];
      const go = btn('btn.wide.gold', 'o-key', 'TASDIQLASH', () => verify(f.id, go));
      codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') verify(f.id, go); });
      body.replaceChildren(section('o-shield', why === 'idle' ? 'Panel qulflandi' : 'Ikki bosqichli tasdiq (MFA)',
        h('p', null, why === 'idle' ? '15 daqiqa harakat bo‘lmadi. Davom etish uchun autentifikator ilovasidagi kodni kiriting.' : why === 'mfa_stale' ? 'Kod oxirgi marta 12 soatdan oldin kiritilgan. Yangi kodni kiriting.' : 'MINFIK paneli faqat Google akkaunt + autentifikator ilovasidagi 6 xonali kod bilan ochiladi.'),
        codeIn, err, go, h('small.on-note', null, `Omil: ${f.friendly_name || 'TOTP'}. Telefon yo‘qolsa — Supabase panelida Authentication → Users → MFA omilini o‘chiring.`)));
      setTimeout(() => codeIn.focus(), 50);
      return;
    }
    // omil yo'q: yoqish (QR kod)
    const start = btn('btn.wide.gold', 'o-shield', 'HIMOYANI YOQISH', async () => {
      start.disabled = true; err.textContent = '';
      try {
        const en = await o.mfaEnroll();
        const go = btn('btn.wide.gold', 'o-key', 'TASDIQLASH VA OCHISH', () => verify(en.id, go));
        codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') verify(en.id, go); });
        body.replaceChildren(section('o-shield', 'MFA: autentifikator ilovasini ulash',
          h('ol.mfa-steps', null, h('li', null, 'Google Authenticator, Microsoft Authenticator yoki shunga o‘xshash ilovani oching.'), h('li', null, 'QR kodni skanerlang (yoki kalitni qo‘lda kiriting).'), h('li', null, 'Ilova ko‘rsatgan 6 xonali kodni yozing.')),
          en.qr ? h('img.mfa-qr', { src: en.qr, alt: 'MFA QR kodi', width: 200, height: 200 }) : null,
          btn('mycode', 'o-copy', en.secret, async () => { if (await copyText(en.secret)) toast('Kalit nusxalandi'); }),
          codeIn, err, go, h('small.on-note', null, 'Kalitni hech kimga bermang. U faqat shu qurilmada bir marta ko‘rsatiladi.')));
        setTimeout(() => codeIn.focus(), 50);
      } catch (e) { err.textContent = errText(e); start.disabled = false; }
    });
    body.replaceChildren(section('o-shield', 'Ega akkauntini himoyalash',
      h('p', null, 'MINFIK OWNER PANEL ikki bosqichli tasdiqsiz ochilmaydi. Server har bir ega amalida Google akkaunt, MFA kodi (oxirgi 12 soat) va sessiya bekor qilinmaganini tekshiradi.'),
      start, err));
  }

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
          kpi('Bugungi xabarlar', num(s.messages_today)), kpi('Bugungi o‘yinlar', num(s.runs_today)), kpi('Jami o‘yinlar', num(s.runs_total)), kpi('24 soatdagi xatolar', num(s.errors_24h), s.errors_24h ? 'red' : ''),
          kpi('Mehmon akkauntlar', num(s.guests)), kpi('Do‘stliklar', num(s.friendships)), kpi('Bugungi qo‘ng‘iroqlar', num(s.calls_today)),
          kpi('Xavfsizlik hodisalari (24 soat)', num(s.security_24h), s.security_24h ? 'gold' : ''), kpi('Rad etilgan ega urinishlari (24 soat)', num(s.admin_denied_24h), s.admin_denied_24h ? 'red' : '')),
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
    const input = h('input.on-input.search', { type: 'search', value: pq, placeholder: 'Gmail, o‘yinchi ID, TR-kod yoki taxallus (faqat egaga)', 'aria-label': 'Qidirish' });
    const list = h('div.on-list'), filters = h('div');
    const paintF = () => filters.replaceChildren(seg([['all', 'Hammasi'], ['online', 'Online'], ['today', 'Bugun'], ['new', 'Yangi'], ['banned', 'Bloklangan'], ['reported', 'Shikoyat'], ['guests', 'Mehmon'], ['google', 'Google']], pf, (k) => { pf = k; poff = 0; paintF(); load(); }));
    let t = 0; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { pq = input.value.trim(); poff = 0; load(); }, 350); });
    async function load() {
      list.replaceChildren(spinner());
      try {
        const r = await A.players(pq, pf, poff);
        list.replaceChildren(h('small.on-note', null, `Topildi: ${num(r.total)}`), ...r.items.map((p) => h('button.crow', { type: 'button', on: { click: () => ui.push(playerView(ui, p.id)) } },
          avatar(p.nickname, p.avatar, 44, p.online), h('div.cm', null, h('b', null, p.nickname, p.owner ? h('i.own', null, ic('o-crown', 'ic sm')) : null, p.guest ? h('span.chip', null, 'mehmon') : null, p.ban ? h('span.chip.red', null, scopeText(p.ban)) : null, p.open_reports ? h('span.chip.gold', null, `${p.open_reports} shikoyat`) : null),
            h('span', null, `${p.guest ? 'Google’siz (mehmon)' : p.email} · ${p.code}`), h('small', null, `Oxirgi: ${when(p.last_seen_at)} · ${num(p.runs)} o‘yin`)))),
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

  // ---------- xavfsizlik ----------
  async function security() {
    body.replaceChildren(spinner('Yuklanmoqda…'));
    try {
      const x = await A.security();
      if (sub !== 'security') return;
      const sess = x.sessions.map((q) => h('div.crow.sess', null, ic('o-devices', 'ic'), h('div.cm', null, h('b', null, uaShort(q.ua), q.current ? h('span.chip.teal', null, 'shu qurilma') : null, q.aal === 'aal2' ? h('span.chip', null, 'MFA') : null),
        h('span', null, `IP ${q.ip || '—'} · kirgan ${when(q.created_at)}`), h('small', null, `Oxirgi faollik: ${when(q.refreshed_at)}`)),
        q.current ? null : btn('btn.sm.danger-btn', 'o-close', 'Chiqarish', async () => {
          if (!(await confirmBox('Bu sessiya bekor qilinsinmi?', `${uaShort(q.ua)}, IP ${q.ip || '—'}. O‘sha qurilmada ega funksiyalari darhol ishlamay qoladi.`, 'BEKOR QILISH'))) return;
          try { await A.sessionRevoke(q.id); toast('Sessiya bekor qilindi'); security(); } catch (e) { toast(errText(e), { bad: true }); }
        })));
      body.replaceChildren(
        h('div.kpis', null, kpi('Rad etilgan ega urinishlari (24 soat)', num(x.counts.denied_24h), x.counts.denied_24h ? 'red' : 'teal'), kpi('Barcha hodisalar (24 soat)', num(x.counts.events_24h)),
          kpi('Egaga taqlid (7 kun)', num(x.counts.impersonation_7d), x.counts.impersonation_7d ? 'gold' : ''), kpi('Qidiruv hujumi (24 soat)', num(x.counts.search_flood_24h)),
          kpi('Faol sessiyalar', num(x.sessions.length)), kpi('MFA omillari', num(x.factors.filter((f) => f.status === 'verified').length), 'teal')),
        section('o-devices', 'Ega akkaunti sessiyalari', sess.length ? h('div.on-list', null, sess) : h('p.on-note', null, 'Sessiya yo‘q'),
          x.sessions.length > 1 ? btn('btn.sm.danger-btn', 'o-logout', 'Boshqa barcha qurilmalardan chiqarish', async () => {
            if (!(await confirmBox('Boshqa barcha sessiyalar bekor qilinsinmi?', 'Faqat shu qurilma qoladi.', 'HAMMASINI BEKOR QILISH'))) return;
            try { const r = await A.sessionRevoke(null, true); toast(`Bekor qilindi: ${num(r.revoked)}`); security(); } catch (e) { toast(errText(e), { bad: true }); }
          }) : null,
          h('small.on-note', null, 'Ega funksiyalari har chaqiruvda sessiya bekor qilinmaganini tekshiradi: bekor qilingan qurilma darhol ruxsatini yo‘qotadi.')),
        section('o-shield', 'MFA (ikki bosqichli tasdiq)', h('div.tbl', null, ...x.factors.map((f) => h('div.tr', null, h('span', null, f.name || f.type), h('b', null, `${f.status === 'verified' ? 'faol' : 'tasdiqlanmagan'} · ${when(f.last_used)}`)))),
          h('small.on-note', null, 'Ega funksiyalari faqat MFA kodi bilan (aal2) va kod oxirgi 12 soatda kiritilgan bo‘lsa ishlaydi.')),
        section('o-warn', 'Xavfsizlik hodisalari', x.events.length ? h('div.alist', null, x.events.map((e) => h('button.ar', { type: 'button', on: { click: () => e.user_id && ui.push(playerView(ui, e.user_id)) } },
          h('b', null, `${EVENT[e.kind] || e.kind}${e.hits > 1 ? ` · ${num(e.hits)}×` : ''}`), h('span', null, `${e.nickname || (e.user_id ? 'o‘yinchi' : 'kirmagan')} · ${e.action || ''}${e.ip ? ` · IP ${e.ip}` : ''}${e.detail?.nick ? ` · “${e.detail.nick}”` : ''}`),
          h('small', null, `${when(e.last_at)}${e.hits > 1 ? ` (birinchi: ${when(e.created_at)})` : ''}`)))) : h('p.on-note', null, 'Hodisa yo‘q')),
        section('o-clock', 'Ega harakatlari jurnali (o‘zgartirib bo‘lmaydi)', x.audit.length ? h('div.alist', null, x.audit.map((a) => h('div.ar', null, h('b', null, AUDIT[a.action] || a.action),
          h('span', null, `${a.target_nick || a.target || ''}${a.detail?.reason ? ` · ${a.detail.reason}` : ''}${a.ip ? ` · IP ${a.ip}` : ''}`), h('small', null, when(a.created_at))))) : h('p.on-note', null, 'Hali harakat yo‘q')),
        section('o-key', 'Kirish jurnali (Supabase Auth, ega akkaunti)', x.auth_log.length ? h('div.alist', null, x.auth_log.map((l) => h('div.ar', null, h('b', null, l.action || '—'), h('span', null, l.ip ? `IP ${l.ip}` : ''), h('small', null, when(l.created_at))))) : h('p.on-note', null, 'Yozuv yo‘q (Supabase bu jurnalni bazaga yozmasligi mumkin — loglar bo‘limida ko‘rinadi)')));
    } catch (e) { fail(body, e); }
  }

  // ---------- tizim ----------
  async function system() {
    body.replaceChildren(spinner('Yuklanmoqda…'));
    try {
      const t0 = performance.now(), s = await A.server(), ping = Math.round(performance.now() - t0);
      const [er, rt, cfg, bk] = await Promise.all([A.errors(), A.realtime(), A.settings(), A.backups()]);
      if (sub !== 'system') return;
      const rtBox = h('div'), turnBox = h('div'), bkBox = h('div');
      paintRealtime(rtBox, rt); paintTurn(turnBox, cfg); paintBackups(bkBox, bk);
      const tables = Object.entries(s.tables || {}).sort((a, b) => b[1].rows - a[1].rows).slice(0, 10);
      body.replaceChildren(
        h('div.kpis', null, kpi('Server javobi', `${ping} ms`, ping < 600 ? 'teal' : 'red'), kpi('Realtime', o.rt === 'SUBSCRIBED' ? 'ulangan' : o.rt, o.rt === 'SUBSCRIBED' ? 'teal' : 'red'),
          kpi('Ma‘lumotlar bazasi', bytes(s.db_size)), kpi('Ulanishlar', num(s.connections)), kpi('Akkauntlar (auth)', num(s.auth_users)), kpi('Ilova versiyasi', `v${VERSION}`)),
        section('o-server', 'Server', h('div.tbl', null,
          h('div.tr', null, h('span', null, 'Server vaqti'), h('b', null, new Date(s.db_time).toLocaleString())), h('div.tr', null, h('span', null, 'PostgreSQL'), h('b', null, s.pg_version)),
          h('div.tr', null, h('span', null, 'Ishga tushgan'), h('b', null, new Date(s.started_at).toLocaleString())), h('div.tr', null, h('span', null, 'Realtime jadvallar'), h('b', null, (s.realtime_tables || []).join(', '))),
          h('div.tr', null, h('span', null, 'Oxirgi xato'), h('b', null, when(s.last_error_at))), h('div.tr', null, h('span', null, 'Bu qurilma'), h('b', null, platform())))),
        section('o-pulse', 'Chat, qo‘ng‘iroq va realtime holati', rtBox),
        section('o-phone', 'Qo‘ng‘iroq serveri (TURN)', turnBox),
        section('o-save', 'Zaxira va tiklash', bkBox),
        section('o-image', 'Fayl ombori', (s.storage || []).length ? h('div.tbl', null, s.storage.map((b) => h('div.tr', null, h('span', null, b.bucket), h('b', null, `${num(b.files)} fayl · ${bytes(b.bytes)}`)))) : h('p.on-note', null, 'Hali fayl yo‘q')),
        section('o-chart', 'Jadvallar', h('div.tbl', null, tables.map(([k, v]) => h('div.tr', null, h('span', null, k), h('b', null, `${num(v.rows)} qator · ${bytes(v.bytes)}`))))),
        section('o-warn', 'Xatolar (7 kun, guruhlangan)', er.groups.length ? h('div.alist', null, er.groups.map((g) => h('details.err', null, h('summary', null, h('b', null, `${num(g.n)}×`), h('span', null, g.message), h('small', null, when(g.last))),
          h('small.on-note', null, `O‘yinchilar: ${num(g.users)} · versiyalar: ${(g.versions || []).join(', ')} · ${(g.platforms || []).join(', ')}`)))) : h('p.on-note', null, 'Xato yo‘q')),
        section('o-clock', 'So‘nggi xatolar', er.latest.length ? h('div.alist', null, er.latest.slice(0, 20).map((x) => h('details.err', null, h('summary', null, h('span', null, x.message), h('small', null, `${when(x.created_at)} · v${x.version || '?'} · ${x.platform || ''}${x.nickname ? ` · ${x.nickname}` : ''}`)), x.stack ? h('pre', null, x.stack) : null))) : h('p.on-note', null, 'Xato yo‘q')));
    } catch (e) { fail(body, e); }
  }

  // realtime: server ko'rsatkichlari + shu qurilmadan haqiqiy kanal sinovi (yuborilgan xabar qancha vaqtda qaytadi)
  function paintRealtime(box, rt) {
    const test = h('b', null, '—');
    const run = async () => {
      test.textContent = 'tekshirilmoqda…';
      const t1 = performance.now(), ch = o.sb.channel(`tr-ping-${Math.random().toString(36).slice(2, 10)}`, { config: { broadcast: { self: true } } });
      let done = false;
      const end = (txt) => { if (done) return; done = true; test.textContent = txt; try { o.sb.removeChannel(ch); } catch { /* yopilgan */ } };
      ch.on('broadcast', { event: 'ping' }, () => end(`${Math.round(performance.now() - t1)} ms — ishlayapti`));
      ch.subscribe((st) => { if (st === 'SUBSCRIBED') ch.send({ type: 'broadcast', event: 'ping', payload: { t: Date.now() } }); else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') end(`xato: ${st}`); });
      setTimeout(() => end('javob kelmadi (10 s)'), 10000);
    };
    put(box, h('div.kpis', null, kpi('Hozir online', num(rt.online_now), 'teal'), kpi('Online mehmonlar', num(rt.online_guests)), kpi('Faol suhbatlar (5 daq.)', num(rt.active_chats_5m)),
      kpi('Xabarlar (1 daq. / 1 soat)', `${num(rt.messages_1m)} / ${num(rt.messages_1h)}`), kpi('Qo‘ng‘iroq: faol / jiringlayapti', `${num(rt.calls_active)} / ${num(rt.calls_ringing)}`),
      kpi('Bugun: qo‘ng‘iroq / javob', `${num(rt.calls_today)} / ${num(rt.calls_answered_today)}`), kpi('Bugun ulanmagan', num(rt.calls_failed_today), rt.calls_failed_today ? 'gold' : ''),
      kpi('O‘rtacha suhbat', `${Math.floor((rt.avg_call_sec_today || 0) / 60)}:${String((rt.avg_call_sec_today || 0) % 60).padStart(2, '0')}`)),
    h('div.tbl', null, h('div.tr', null, h('span', null, 'Realtime jadvallari'), h('b', null, (rt.publication || []).join(', '))),
      h('div.tr', null, h('span', null, 'Shu qurilma realtime ulanishi'), h('b', null, o.rt === 'SUBSCRIBED' ? 'ulangan' : String(o.rt))),
      h('div.tr', null, h('span', null, 'Kanal sinovi (yuborish → qabul)'), test),
      h('div.tr', null, h('span', null, 'TURN server'), h('b', null, rt.turn ? 'sozlangan' : 'yo‘q (faqat STUN)')),
      h('div.tr', null, h('span', null, 'Fon bildirishnoma qurilmalari (24 soat)'), h('b', null, num(rt.push_devices_24h)))),
    btn('btn.sm.ghost', 'o-pulse', 'Realtime’ni sinash', run),
    h('small.on-note', null, 'O‘yinning o‘zi bir kishilik; "multiplayer" bu yerda o‘yinchilar o‘rtasidagi jonli aloqa — chat, qo‘ng‘iroq, online holati.'));
    run();
  }
  function paintTurn(box, cfg) {
    const t = cfg.turn;
    const urls = h('input.on-input', { value: (t?.urls || []).join(', '), placeholder: 'turn:turn.misol.uz:3478, turns:turn.misol.uz:5349', 'aria-label': 'TURN manzillari' });
    const user = h('input.on-input', { value: t?.username || '', placeholder: 'Foydalanuvchi nomi', autocomplete: 'off', 'aria-label': 'TURN foydalanuvchi' });
    const pass = h('input.on-input', { type: 'password', placeholder: t?.has_credential ? '•••••• (saqlangan — o‘zgartirish uchun yozing)' : 'Parol', autocomplete: 'new-password', 'aria-label': 'TURN paroli' });
    const err = h('p.on-err', { role: 'alert' });
    put(box, h('p.on-note', null, 'Ovoz to‘g‘ridan-to‘g‘ri qurilmalar orasida o‘tadi (STUN). Ba‘zi mobil tarmoqlarda ulanish uchun TURN server kerak bo‘ladi. Ma‘lumotlar kodda emas, serverda saqlanadi va faqat qo‘ng‘iroq paytida kirgan o‘yinchiga beriladi.'),
      urls, user, pass, err,
      h('div.brow', null, btn('btn.sm.gold', 'o-save', 'Saqlash', async () => {
        err.textContent = '';
        const list = urls.value.split(/[\s,]+/).filter(Boolean);
        if (!list.length || !user.value.trim() || (!pass.value && !t?.has_credential)) { err.textContent = 'Manzil, foydalanuvchi va parolni kiriting'; return; }
        if (!pass.value) { err.textContent = 'Xavfsizlik uchun parolni qayta kiriting'; return; }
        try { paintTurn(box, await A.settingsSet('turn', { urls: list, username: user.value.trim(), credential: pass.value })); toast('Saqlandi'); } catch (e) { err.textContent = e.message === 'bad_value' ? 'Noto‘g‘ri qiymat: manzil turn:host:port ko‘rinishida bo‘lsin' : errText(e); }
      }), t ? btn('btn.sm.ghost', 'o-trash', 'O‘chirish', async () => { if (await confirmBox('TURN sozlamasi o‘chirilsinmi?', null, 'O‘CHIRISH')) { try { paintTurn(box, await A.settingsSet('turn', null)); toast('O‘chirildi'); } catch (e) { err.textContent = errText(e); } } }) : null),
      t ? h('small.on-note', null, `Oxirgi o‘zgarish: ${when(cfg.turn_updated_at)}`) : null);
  }
  function paintBackups(box, bk) {
    const list = bk.items.map((b) => h('div.crow.bk', null, ic(b.kind === 'auto' ? 'o-clock' : 'o-save', 'ic'), h('div.cm', null, h('b', null, `${b.kind === 'auto' ? 'Avtomatik' : 'Qo‘lda'} · ${when(b.created_at)}`),
      h('span', null, `${num(b.counts.profiles)} profil · ${num(b.counts.friendships)} do‘stlik · ${num(b.counts.conversations)} suhbat · ${bytes(b.bytes)}`), b.note ? h('small', null, b.note) : null),
      btn('btn.sm.ghost', 'o-down', null, () => downloadBackup(ui, b), 'Yuklab olish'),
      btn('btn.sm.ghost', 'o-trash', null, async () => { if (!(await confirmBox('Zaxira o‘chirilsinmi?', when(b.created_at), 'O‘CHIRISH'))) return; try { await A.backupDelete(b.id); paintBackups(box, await A.backups()); } catch (e) { toast(errText(e), { bad: true }); } }, 'O‘chirish')));
    put(box, h('p.on-note', null, `${bk.cron ? 'Har kuni soat 03:00 da (Toshkent) avtomatik zaxira olinadi, oxirgi 7 tasi saqlanadi.' : 'Avtomatik zaxira (pg_cron) yoqilmagan — qo‘lda oling.'} Zaxirada profillar, statistika, do‘stlar, bloklar, suhbatlar ro‘yxati, shikoyatlar va bildirishnomalar bor (chat xabarlari va fayllar yo‘q). Yuklab olingan fayl — bazadan tashqaridagi nusxa.`),
      btn('btn.sm.gold', 'o-save', 'Hozir zaxira olish', async (ev) => {
        const b = ev.currentTarget; b.disabled = true;
        try { const r = await A.backupCreate(null); toast(`Zaxira olindi: ${num(r.counts.profiles)} profil`); paintBackups(box, await A.backups()); } catch (e) { toast(errText(e), { bad: true }); b.disabled = false; }
      }),
      list.length ? h('div.on-list', null, list) : h('p.on-note', null, 'Hali zaxira yo‘q'),
      h('small.on-note', null, 'O‘yinchini tiklash: O‘yinchilar → o‘yinchi → “Zaxiradan tiklash”.'));
  }

  paintTabs();
  return {
    key: 'admin', title: 'MINFIK OWNER PANEL', el: h('div.on-col', null, tabs, body),
    act: () => [btn('btn.round.sm', 'i-again', null, () => open(), 'Yangilash')],
    show: () => { if (!o.me?.is_admin) { body.replaceChildren(h('p.on-err', null, 'Ruxsat yo‘q')); return; } open(); },
    hide: () => clearInterval(timer),
    destroy: () => { clearInterval(timer); clearTimeout(idleT); },
    openNotify: (p) => { sub = 'notify'; paintTabs(); clearInterval(timer); notifyTab(p); },
  };
}

/** Ega uchun o'yinchi tanlash (admin_players qidiruvi) */
function pickAdminPlayer(ui) {
  const A = ui.o.api.admin; let t = 0;
  return custom((close) => {
    const s = h('input.on-input.search', { type: 'search', placeholder: 'Gmail, ID, TR-kod yoki taxallus', autofocus: true, 'aria-label': 'Qidirish' }), list = h('div.on-list.scrolly');
    s.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => {
      try { const r = await A.players(s.value.trim(), 'all', 0); list.replaceChildren(...r.items.map((p) => h('button.crow', { type: 'button', on: { click: () => close(p) } }, avatar(p.nickname, p.avatar, 38), h('div.cm', null, h('b', null, p.nickname), h('span', null, `${p.guest ? 'mehmon' : p.email} · ${p.code}`))))); }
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
      put(box,
        h('div.card.pcard', null, avatar(p.nickname, p.avatar || p.google_avatar, 84, p.online), h('div.pnick', null, h('b', null, p.nickname)),
          h('span.chip', { cls: p.ban ? 'red' : 'teal' }, banLine(p.ban)),
          p.is_owner ? h('span.chip.gold', null, 'MINFIK — ega') : null, p.guest ? h('span.chip', null, 'Mehmon akkaunt (Google’siz)') : null,
          p.email ? btn('mycode', 'o-copy', p.email, async () => { if (await copyText(p.email)) toast('Nusxa olindi'); }) : null,
          btn('mycode', 'o-copy', `ID: ${p.id}`, async () => { if (await copyText(p.id)) toast('Nusxa olindi'); }),
          h('small.on-note', null, `${p.code} · ${p.google_name || ''}`)),
        h('div.brow.wrap', null,
          !p.is_owner ? btn('btn.sm.danger-btn', 'o-block', p.ban ? 'Blokni o‘zgartirish' : 'Bloklash', () => blockForm(p)) : null,
          p.ban ? btn('btn.sm.buy', 'o-check', 'Blokdan chiqarish', unblock) : null,
          btn('btn.sm.gold', 'o-bell', 'Bildirishnoma', () => { ui.pop(); ui.adminV?.openNotify({ id: p.id, nickname: p.nickname, email: p.email, avatar: p.avatar || p.google_avatar, code: p.code }); }),
          btn('btn.sm.ghost', 'o-save', 'Zaxiradan tiklash', () => restoreFromBackup(ui, p, load))),
        section('o-user', 'Profil', h('div.tbl', null, tr('Ro‘yxatdan o‘tgan', when(p.created_at)), tr('Oxirgi faollik', `${when(p.last_seen_at)}${p.online ? ' (online)' : ''}`), tr('Oxirgi kirish (Google)', when(p.last_sign_in_at)),
          tr('Qurilma', `${p.platform || '—'} · v${p.version || '?'}`), tr('Yosh guruhi', { u13: '13 yoshgacha', '13_17': '13–17', '18p': '18+' }[p.age_group] || 'tanlanmagan'), tr('Kim yoza oladi', { everyone: 'Hamma', friends: 'Faqat do‘stlar', requests: 'So‘rov orqali', nobody: 'Hech kim' }[p.dm_policy]),
          tr('Online holat', p.show_online ? 'ko‘rinadi' : 'yashirin'), tr('Kirish usuli', (p.providers || []).join(', ')))),
        section('o-chart', 'O‘yin statistikasi', h('div.tbl', null, tr('O‘yinlar', num(s.runs)), tr('Eng uzoq masofa', `${num(s.best_distance)} m`), tr('Eng ko‘p ochko', num(s.best_score)), tr('Jami masofa', `${num(s.total_distance)} m`),
          tr('Jami tanga', num(s.total_coins)), tr('O‘ynagan vaqt', `${Math.round((s.play_seconds || 0) / 60)} daqiqa`), tr('Eng uzoq viloyat', `${(s.max_region || 0) + 1}`), tr('Oxirgi o‘yin', when(s.last_run_at)),
          s.imported ? tr('Qurilmadan qo‘shilgan', `${num(s.imported.runs)} o‘yin, ${num(s.imported.distance)} m`) : null)),
        section('o-chat', 'Chat va xavfsizlik', h('div.tbl', null, tr('Xabarlar (jami / 7 kun)', `${num(c.messages)} / ${num(c.messages_7d)}`), tr('Yashirilgan xabarlar (7 kun)', num(c.flagged_7d)), tr('Faol suhbatlar', num(c.conversations)),
          tr('Unga shikoyatlar (jami / ochiq)', `${num(c.reports_against)} / ${num(c.reports_open)}`), tr('U yuborgan shikoyatlar', num(c.reports_made)), tr('Uni bloklaganlar', num(c.blocked_by)), tr('Bildirishnoma qurilmalari', num(c.devices)),
          tr('Do‘stlar', num(c.friends)), tr('Qo‘ng‘iroqlar (7 kun)', num(c.calls_7d)), tr('Xavfsizlik hodisalari', num(c.security_events)))),
        (p.events || []).length ? section('o-shield', 'Xavfsizlik hodisalari', h('div.alist', null, p.events.map((e) => h('div.ar', null, h('b', null, EVENT[e.kind] || e.kind), h('span', null, `${e.action || ''} · ${e.hits}×${e.ip ? ` · IP ${e.ip}` : ''}`), h('small', null, when(e.last_at)))))) : null,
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
    try { const r = await A.unblock(id, note || null); toast(r.lifted ? 'Blokdan chiqarildi' : 'Faol blok yo‘q'); load(); } catch (e) { toast(errText(e), { bad: true }); }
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

/** Zaxirani JSON fayl qilib yuklab olish (Android ilovada ham ishlaydi) */
async function downloadBackup(ui, b) {
  try {
    const data = await ui.o.api.admin.backupExport(b.id);
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const name = `toshkent-runner-zaxira-${String(b.created_at).slice(0, 16).replace(/[:T]/g, '-')}.json`;
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast(`Yuklab olindi: ${name}`);
  } catch (e) { toast(errText(e), { bad: true }); }
}

/** Bitta o'yinchini tanlangan zaxiradagi holatiga tiklash (statistika kamaymaydi, taxallus band bo'lsa o'zgarmaydi) */
async function restoreFromBackup(ui, p, done) {
  const A = ui.o.api.admin;
  let bk; try { bk = await A.backups(); } catch (e) { toast(errText(e), { bad: true }); return; }
  if (!bk.items.length) { toast('Hali zaxira yo‘q — Tizim bo‘limida zaxira oling'); return; }
  const pick = await custom((close) => h('div.on-sheet.tall', null, h('div.sh-title', null, `Tiklash: ${p.nickname}`),
    h('div.on-list.scrolly', null, bk.items.map((b) => h('button.crow', { type: 'button', on: { click: () => close(b) } }, ic(b.kind === 'auto' ? 'o-clock' : 'o-save', 'ic'),
      h('div.cm', null, h('b', null, when(b.created_at)), h('span', null, `${b.kind === 'auto' ? 'avtomatik' : 'qo‘lda'} · ${num(b.counts.profiles)} profil`))))),
    h('small.on-note', null, 'Profil sozlamalari, rasm, taxallus (bo‘sh bo‘lsa), statistika (eng yaxshi natijalar kamaymaydi) va do‘stlar tiklanadi. Amal jurnalga yoziladi.'),
    btn('sh-item.cancel', null, 'Bekor qilish', () => close(null))), 'bottom');
  if (!pick) return;
  if (!(await confirmBox('O‘yinchi tiklansinmi?', `${p.nickname} — ${when(pick.created_at)} holatiga`, 'TIKLASH', false))) return;
  try {
    const r = await A.backupRestorePlayer(pick.id, p.id);
    toast(`Tiklandi: ${r.stats ? 'statistika, ' : ''}${r.nickname ? 'taxallus, ' : ''}${num(r.friends)} do‘st`); done?.();
  } catch (e) { toast(e.message === 'not_found' ? 'Bu zaxirada o‘yinchi yo‘q' : errText(e), { bad: true }); }
}
