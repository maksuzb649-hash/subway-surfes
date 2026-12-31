// Profil (rasm, taxallus, mehmon/Google akkaunt, maxfiylik, bloklanganlar, bildirishnomalar, statistika, chiqish), bildirishnomalar
// ro'yxati, boshqa o'yinchi kartasi (do'stlik, yozish, bloklash, shikoyat) va shikoyat oynasi. O'yinchi kodi (ID) ko'rsatilmaydi.
import { h, ic, btn, avatar, stamp, seen, num, toast, sheet, confirmBox, promptBox, custom, spinner, empty } from './dom.js';
import { tt, errText } from '../i18n.js';
import { inApp, SUPABASE_URL } from '../config.js';
import { prepAvatar, uploadBlob } from '../media.js';

// ---------- profil ----------
export function profileView(ui) {
  const o = ui.o, box = h('div.on-scroll.on-pad2'); let unsub = [], on = false;
  const row = (label, value, extra) => h('div.prow', null, h('span', null, label), h('b', null, value), extra || null);

  async function paint() {
    const me = o.me; if (!me) { box.replaceChildren(spinner()); return; }
    const p = me.profile, s = me.stats || {};
    const av = h('button.pav', { type: 'button', on: { click: changeAvatar }, 'aria-label': tt('pfAvatar') }, avatar(p.nickname, p.avatar_url, 88), h('i.pe', null, ic('o-edit')));
    const nick = h('div.pnick', null, h('b', null, p.nickname, p.owner ? h('i.own', { title: tt('ownerBadge') }, ic('o-crown', 'ic sm')) : null),
      p.owner ? null : btn('btn.round.sm', 'o-edit', null, editNick, tt('pfNick')));
    const minor = p.age_group !== '18p';
    const dmSeg = h('div.seg.wrap', null, ...[['everyone', tt('dmEveryone')], ['friends', tt('dmFriends')], ['requests', tt('dmRequests')], ['nobody', tt('dmNobody')]].map(([k, text]) => {
      const b = btn('', null, text, () => setPrivacy({ dm: k })); b.setAttribute('aria-pressed', String(p.dm_policy === k)); if (k === 'everyone' && minor) b.disabled = true; return b;
    }));
    const onl = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(p.show_online), 'aria-label': tt('pfOnline'), on: { click: () => setPrivacy({ showOnline: !p.show_online }) } });
    const ageName = { u13: tt('stU13'), '13_17': tt('st1317'), '18p': tt('st18') }[p.age_group] || '—';
    const nodes = [
      h('div.card.pcard', null, av, nick, p.owner ? h('small.own-tag', null, ic('o-crown', 'ic sm'), tt('ownerBadge')) : null,
        p.guest ? h('p.pmail.guest', null, ic('o-user', 'ic sm'), tt('pfGuest')) : h('p.pmail', null, ic('o-lock', 'ic sm'), tt('pfEmail'), h('br'), h('b', null, p.email || o.email)),
        h('small.on-note', null, `${tt('pfAge')}: ${ageName}`)),
      p.guest ? guestCard(ui) : null,
      h('div.card.group', null, h('div.ghead', null, ic('o-chart'), h('span', null, tt('pfStats'))),
        row(tt('pfRuns'), num(s.runs)), row(tt('pfBest'), `${num(s.best_distance)} m`), row(tt('pfDist'), `${num(s.total_distance)} m`), row(tt('pfCoins'), num(s.total_coins)),
        row(tt('pfTime'), tt('hours', { n: (Math.round((s.play_seconds || 0) / 360) / 10).toString().replace('.', ',') }))),
      h('div.card.group', null, h('div.ghead', null, ic('o-shield'), h('span', null, tt('pfPrivacy'))),
        h('div.row.col', null, h('span.lab', null, tt('pfDm')), dmSeg), h('div.row', null, h('span.lab', null, tt('pfOnline')), onl)),
      notifCard(ui),
      blockedCard(ui),
      h('details.card.rules', null, h('summary', null, tt('pfRules')), h('p', null, tt('rules'))),
      me.is_admin ? btn('btn.wide.gold', 'o-crown', tt('pfAdmin'), () => ui.openAdmin()) : null,
      btn('btn.wide.ghost', 'o-logout', tt('pfLogout'), async () => {
        if (await confirmBox(tt('pfLogoutQ'), p.guest ? tt('pfGuestLogoutWarn') : null, tt('pfLogout'))) await o.signOut();
      }),
      p.guest ? null : btn('btn.wide.ghost', 'o-devices', tt('pfLogoutAll'), async () => {
        if (await confirmBox(tt('pfLogoutAllQ'), tt('pfLogoutAllText'), tt('pfLogoutAll'))) await o.signOut({ everywhere: true });
      }),
    ];
    box.replaceChildren(...nodes.filter(Boolean));
  }
  async function setPrivacy(x) {
    try { const me = await o.api.profileUpdate(x); o.applyMe(me); toast(tt('saved')); } catch (e) { toast(errText(e), { bad: true }); }
  }
  // taxallus: yozayotganda band/bo'shligi serverdan tekshiriladi (o'xshash yozuvlar ham band hisoblanadi)
  async function editNick() {
    const v = await promptBox(tt('pfNick'), { value: o.me.profile.nickname, max: 20, min: 3, hint: tt('stNickHint'), check: (x) => o.api.nickCheck(x).then((r) => (r.ok ? '' : errText({ message: r.code }))) }); if (!v) return;
    try { const me = await o.api.profileUpdate({ nickname: v }); o.applyMe(me); toast(tt('saved')); } catch (e) { toast(errText(e), { bad: true }); }
  }
  async function changeAvatar() {
    const p = o.me.profile;
    const k = await sheet(tt('pfAvatar'), [{ key: 'initials', icon: 'o-user', text: tt('avInit') }, p.google_avatar ? { key: 'google', icon: 'o-image', text: tt('avGoogle') } : null, { key: 'upload', icon: 'o-camera', text: tt('avUpload') }]);
    if (!k) return;
    if (k !== 'upload') { setPrivacy({ avatarKind: k }); return; }
    const f = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    f.addEventListener('change', async () => {
      const file = f.files?.[0]; if (!file) return;
      try {
        const blob = await prepAvatar(file), path = `${o.uid}/a-${Date.now().toString(36)}.jpg`;
        await uploadBlob(o.session.access_token, 'avatars', path, blob, 'image/jpeg');
        await setPrivacy({ avatarKind: 'upload', avatarUrl: `${SUPABASE_URL}/storage/v1/object/public/avatars/${path}` });
      } catch (e) { toast(errText(e), { bad: true }); }
    });
    f.click();
  }
  return {
    key: 'profile', el: box,
    show: () => { if (on) return; on = true; unsub.push(o.on('me', paint)); paint(); o.refreshMe().catch(() => {}); },
    hide: () => { on = false; unsub.forEach((f) => f()); unsub = []; },
  };
}

/** Mehmon akkaunt: shu qurilmada saqlanadi; Google bilan bog'lansa profil, do'stlar va suhbatlar saqlanib qoladi */
function guestCard(ui) {
  const o = ui.o, st = h('p.on-err', { role: 'alert' });
  const link = btn('btn.wide.play.sm', 'o-link', tt('pfLinkGoogle'), async () => {
    st.textContent = ''; link.disabled = true;
    try { await o.linkGoogle(); st.textContent = inApp() ? tt('lgWait') : ''; }
    catch (e) { st.textContent = e.message === 'google_disabled' ? tt('lgNotReady') : e.message === 'manual_linking_disabled' ? tt('lnkOff') : errText(e); }
    finally { setTimeout(() => { link.disabled = false; }, 1500); }
  });
  return h('div.card.group.guest-card', null, h('div.ghead', null, ic('o-link'), h('span', null, tt('pfGuestTitle'))),
    h('p.on-note', null, tt('pfGuestText')), link, st);
}

function notifCard(ui) {
  const o = ui.o, st = h('b'), note = h('small.on-note'), act = h('div');
  const paint = () => {
    const p = o.notifPermission();
    st.textContent = p === 'granted' ? tt('nfOn') : p === 'unsupported' ? '—' : tt('nfOff');
    note.textContent = p === 'unsupported' ? tt('nfNoSupport') : p === 'denied' ? tt('nfDenied') : inApp() ? tt('nfAppNote') : tt('nfWebNote');
    act.replaceChildren(p === 'default' || (inApp() && p === 'denied') ? btn('btn.sm.buy', 'o-bell', tt('nfEnable'), async () => { await o.askNotifPermission(); paint(); }) : '');
  };
  paint();
  return h('div.card.group', null, h('div.ghead', null, ic('o-bell'), h('span', null, tt('nfPhone'))), h('div.row', null, h('span.lab', null, tt('nfPhone')), st), h('div.row.col', null, note, act));
}

function blockedCard(ui) {
  const o = ui.o, list = h('div.on-list');
  const load = async () => {
    list.replaceChildren(spinner());
    try {
      const r = await o.api.blockedList();
      list.replaceChildren(...(r.length ? r.map((p) => h('div.crow', null, avatar(p.nickname, p.avatar_url, 38), h('div.cm', null, h('b', null, p.nickname)),
        btn('btn.sm.ghost', null, tt('unblock'), async () => { try { await o.api.unblock(p.id); await o.refreshMe(); toast(tt('unblocked')); load(); } catch (e) { toast(errText(e), { bad: true }); } }))) : [h('p.on-note', null, tt('pfNoBlocked'))]));
    } catch (e) { list.replaceChildren(h('p.on-err', null, errText(e))); }
  };
  const d = h('details.card.group', null, h('summary.ghead', null, ic('o-block'), h('span', null, tt('pfBlocked')), h('b.cnt', null, String((o.me?.blocked || []).length))), list);
  d.addEventListener('toggle', () => { if (d.open) load(); });
  return d;
}

// ---------- bildirishnomalar ----------
export function notifsView(ui) {
  const o = ui.o, list = h('div.on-list'); let items = [], more = true, busy = false, unsub = [], readT = 0, on = false;
  const scroller = h('div.on-scroll', null, list);
  const card = (n) => {
    const t = n.data?.type, nick = n.data?.nick || '';
    const known = { friend_request: ['o-user-add', 'nfFriendReq'], friend_accepted: ['o-users', 'nfFriendOk'], missed_call: ['o-phone', 'nfMissed'] }[t];
    const el = h('div.card.nf', { cls: `${n.read_at ? '' : 'new'} k-${n.kind}` },
      h('div.nfh', null, ic(known ? known[0] : n.kind === 'announcement' ? 'o-mega' : n.kind === 'moderation' ? 'o-shield' : n.kind === 'system' ? 'o-warn' : 'o-bell'),
        h('small', null, tt(`nk.${n.kind}`)), h('small.t', null, stamp(n.created_at))),
      h('b', null, known ? tt(`${known[1]}T`) : n.title), h('p', null, known ? tt(known[1], { n: nick }) : n.body));
    if (t === 'friend_request' || t === 'friend_accepted') { el.classList.add('tap'); el.addEventListener('click', () => { ui.home?.select('chats'); ui.tabs.chats?.showFriends?.(); }); }
    else if (t === 'missed_call' && n.data?.conv) { el.classList.add('tap'); el.addEventListener('click', () => ui.openConv(n.data.conv)); }
    return el;
  };
  const paint = () => list.replaceChildren(...(items.length ? items.map(card) : [empty('o-bell', tt('nfEmpty'))]), more && items.length ? h('div.on-wait', null, h('i.spin')) : '');
  async function load(reset) {
    if (busy || (!more && !reset)) return; busy = true;
    try {
      const r = await o.api.notifList(reset ? null : items.at(-1)?.id);
      items = reset ? r : [...items, ...r]; more = r.length >= 30; paint();
      clearTimeout(readT); readT = setTimeout(markRead, 1200);
    } catch (e) { if (!items.length) list.replaceChildren(h('p.on-err', null, errText(e))); } finally { busy = false; }
  }
  async function markRead() {
    if (!items.some((n) => !n.read_at) || !ui.visible) return;
    try { await o.api.notifRead(null); const now = new Date().toISOString(); for (const n of items) n.read_at ||= now; o.counts.notifs = 0; o.emit('counts', o.counts); setTimeout(paint, 2500); } catch { /* keyinroq */ }
  }
  scroller.addEventListener('scroll', () => { if (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 200) load(); }, { passive: true });
  return {
    key: 'notifs', el: h('div.on-col', null, scroller),
    act: () => [btn('btn.round.sm', 'o-ticks', null, () => markRead(), tt('nfReadAll'))],
    show: () => { if (on) return; on = true; unsub.push(o.on('notif', (n) => { if (!items.some((x) => x.id === n.id)) items.unshift(n); paint(); clearTimeout(readT); readT = setTimeout(markRead, 1500); })); load(true); },
    hide: () => { on = false; unsub.forEach((f) => f()); unsub = []; clearTimeout(readT); },
  };
}

// ---------- boshqa o'yinchi kartasi ----------
export async function playerCard(ui, id, onChange) {
  const o = ui.o;
  let c; try { c = await o.api.card(id); } catch (e) { toast(errText(e), { bad: true }); return; }
  const friendAct = async (fn, done) => { try { const r = await fn(); c.friend = r.friend; toast(done(c.friend)); o.refreshFriends(); onChange?.(); return true; } catch (e) { toast(errText(e), { bad: true }); return false; } };
  const since = new Date(c.since);
  custom((close) => {
    const msg = c.direct || c.can_message ? btn('btn.wide.play.sm', 'o-chat', c.direct ? tt('pcOpen') : tt('pcMsg'), async () => {
      try { const conv = c.direct || await o.api.openDirect(c.id); close(); await o.refreshChats(); ui.hooks.openOnline?.(); ui.openConv(conv); } catch (e) { toast(errText(e), { bad: true }); }
    }) : h('p.on-note', null, tt('cantMsg'));
    const blockB = c.blocked
      ? btn('btn.sm.ghost', 'o-block', tt('unblock'), async () => { try { await o.api.unblock(c.id); await o.refreshMe(); toast(tt('unblocked')); close(); } catch (e) { toast(errText(e), { bad: true }); } })
      : btn('btn.sm.ghost', 'o-block', tt('block'), async () => { if (!(await confirmBox(tt('blockQ', { n: c.nickname }), null, tt('block')))) return; try { await o.api.block(c.id); await o.refreshMe(); toast(tt('blocked')); close(); } catch (e) { toast(errText(e), { bad: true }); } });
    const fr = h('div.brow.fr');
    const paintFr = () => {
      const st = c.friend;
      fr.replaceChildren(...[
        st === 'friends' ? btn('btn.sm.ghost', 'o-users', tt('frRemove'), async () => { if (await confirmBox(tt('frRemoveQ', { n: c.nickname }), null, tt('frRemove'))) { await friendAct(() => o.api.friendRemove(c.id), () => tt('frRemoved')); paintFr(); } })
        : st === 'outgoing' ? btn('btn.sm.ghost', 'o-close', tt('frCancel'), async () => { await friendAct(() => o.api.friendRemove(c.id), () => tt('frCanceled')); paintFr(); })
        : st === 'incoming' ? btn('btn.sm.gold', 'o-check', tt('frAccept'), async () => { await friendAct(() => o.api.friendRespond(c.id, true), () => tt('frNowFriends')); paintFr(); })
        : c.can_friend ? btn('btn.sm.gold', 'o-user-add', tt('frAdd'), async () => { await friendAct(() => o.api.friendRequest(c.id), (x) => (x === 'friends' ? tt('frNowFriends') : tt('frSentToast'))); paintFr(); }) : null,
        st === 'incoming' ? btn('btn.sm.ghost', 'o-close', tt('decline'), async () => { await friendAct(() => o.api.friendRespond(c.id, false), () => tt('frDeclined')); paintFr(); }) : null].filter(Boolean));
    };
    paintFr();
    return h('div.on-sheet.pc', null,
      avatar(c.nickname, c.avatar_url, 84, c.online), h('h3', null, c.nickname, c.owner ? h('i.own', { title: tt('ownerBadge') }, ic('o-crown', 'ic sm')) : null),
      c.owner ? h('small.own-tag', null, ic('o-crown', 'ic sm'), tt('ownerBadge')) : c.guest ? h('small.guest-tag', null, tt('guestTag')) : null,
      c.friend === 'friends' ? h('small.fr-tag', null, ic('o-users', 'ic sm'), tt('frIsFriend')) : null,
      h('small.on-note', null, c.online ? tt('online') : c.last_seen ? seen(c.last_seen) : ''),
      h('div.pstats', null, h('div', null, h('b', null, `${num(c.best_distance)} m`), h('small', null, tt('pcBest'))), h('div', null, h('b', null, num(c.runs)), h('small', null, tt('pcRuns')))),
      h('small.on-note', null, tt('pcSince', { d: `${String(since.getMonth() + 1).padStart(2, '0')}.${since.getFullYear()}` })),
      c.id !== o.uid ? fr : null,
      c.id !== o.uid ? msg : null,
      c.id !== o.uid ? h('div.brow', null, blockB, btn('btn.sm.ghost', 'o-flag', tt('report'), () => { close(); reportDialog(ui, { target: c.id, name: c.nickname }); })) : null,
      btn('sh-item.cancel', null, tt('close'), () => close()));
  }, 'bottom');
}

// ---------- shikoyat ----------
export function reportDialog(ui, { target, conv, message, name }) {
  const o = ui.o; let reason = null;
  return custom((close) => {
    const err = h('p.on-err', { role: 'alert' });
    const opts = ['abuse', 'personal', 'sexual', 'violence', 'spam', 'scam', 'other'].map((k) => { const b = btn('opt.left', null, tt(`rp.${k}`), () => { reason = k; for (const x of opts) x.setAttribute('aria-pressed', String(x === b)); }); b.setAttribute('aria-pressed', 'false'); return b; });
    const details = h('textarea.on-input', { rows: 3, maxLength: 500, placeholder: tt('rpDetails'), 'aria-label': tt('rpDetails') });
    const alsoBlock = target && target !== o.uid ? h('label.chk', null, h('input', { type: 'checkbox' }), h('span', null, tt('rpBlock'))) : null;
    const send = btn('btn.wide.danger-btn', 'o-flag', tt('rpSend'), async () => {
      if (!reason) { err.textContent = tt('rpReason'); return; }
      send.disabled = true;
      try {
        await o.api.report({ target: message ? null : target, conv: message ? null : conv, message, reason, details: details.value.trim() || null });
        if (alsoBlock?.querySelector('input').checked) { await o.api.block(target).catch(() => {}); await o.refreshMe().catch(() => {}); }
        close(); toast(tt('rpSent'));
      } catch (e) { err.textContent = errText(e); send.disabled = false; }
    });
    return h('div.on-sheet.tall', null, h('div.sh-title', null, `${tt('rpTitle')}${name ? `: ${name}` : ''}`), h('div.scrolly', null, h('div.opts.col', null, opts), details, alsoBlock, h('small.on-note', null, tt('rpNote')), err), send, btn('sh-item.cancel', null, tt('cancel'), () => close()));
  }, 'bottom');
}
