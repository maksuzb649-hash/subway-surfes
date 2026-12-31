// Suhbat oynasi: xabarlar (matn, stiker, rasm, video, ovoz), javob, tahrir, o'chirish, uzatish, shikoyat,
// yetkazildi/o'qildi belgilari, "yozmoqda…" va online holat (yopiq realtime kanal), so'rov/taklif, yopilgan suhbat.
import { h, ic, btn, avatar, hm, dayLabel, seen, dur, toast, sheet, confirmBox, promptBox, custom, spinner, copyText, hasModal } from './dom.js';
import { tt, errText } from '../i18n.js';
import { uuid } from '../core.js';
import { LIMITS } from '../config.js';
import { prepImage, prepVideo, Recorder, uploadBlob, mediaPath } from '../media.js';
import { STICKERS, EMOJI, stickerById } from '../stickers.js';
import { lang } from '../../ui/i18n.js';
import { sysText, pickChats } from './chats.js';
import { playerCard, reportDialog } from './profile.js';

const NEAR = 140;
let player = null;   // bir vaqtda bitta ovozli xabar ijro etiladi

export function convView(ui, id, preset) {
  const o = ui.o, api = o.api, me = o.uid;
  let info = null, msgs = [], noMore = false, loadingOlder = false, replyTo = null, editing = null, visible = false, unsub = [];
  let channel = null, lastTyping = 0, readT = 0, newBelow = 0, rec = null;
  const typers = new Map(), present = new Set(), els = new Map(), temps = new Map();

  // ---------- DOM ----------
  const banner = h('div.cv-banners');
  const list = h('div.msgs-in'), older = btn('older', 'i-again', tt('older'), () => loadOlder());
  older.hidden = true;
  const scroller = h('div.msgs.on-scroll', null, older, list);
  const jump = btn('jump', 'o-down', null, () => toBottom(true), tt('newMsgs')); jump.hidden = true; jump.append(h('b.cnt'));
  const replyBar = h('div.cv-reply', { hidden: true });
  const panel = h('div.cv-panel', { hidden: true });
  const input = h('textarea.cv-input', { rows: 1, maxLength: LIMITS.text, placeholder: tt('placeholder'), enterkeyhint: 'send', 'aria-label': tt('placeholder'), autocomplete: 'off' });
  const file = h('input', { type: 'file', accept: 'image/*,video/*', hidden: true });
  const attachB = btn('cv-btn', 'o-image', null, () => file.click(), tt('attach'));
  const emojiB = btn('cv-btn', 'o-smile', null, () => togglePanel(), tt('emoji'));
  const sendB = btn('cv-send', 'o-send', null, () => sendText(), tt('sendBtn'));
  const micB = btn('cv-send.mic', 'o-mic', null, () => startRec(), tt('record'));
  const recBar = h('div.cv-rec', { hidden: true });
  const composer = h('div.cv-composer', null, replyBar, panel, h('div.cv-row', null, attachB, emojiB, input, micB, sendB), recBar, file);
  const el = h('div.on-col.conv', { cls: preset?.kind === 'group' ? 'group' : '' }, banner, h('div.msgs-wrap', null, scroller, jump), composer);

  const member = (uid) => info?.members?.find((x) => x.id === uid);
  const nickOf = (uid) => member(uid)?.nickname || '';
  const isGroup = () => info?.kind === 'group' || preset?.kind === 'group';
  const other = () => info?.members?.find((x) => x.id !== me);
  const blockedIds = () => o.me?.blocked || [];
  const canSend = () => info && info.me.state === 'active' && !info.locked && o.me?.ban?.scope !== 'chat' && !(info.kind === 'direct' && blockedIds().includes(other()?.id));

  // ---------- sarlavha ----------
  const status = () => {
    if (!info) return '';
    const ty = [...typers.keys()].filter((u) => u !== me);
    if (ty.length) return info.kind === 'group' ? tt('typingN', { n: nickOf(ty[0]) }) : tt('typing');
    if (info.kind === 'group') return tt('membersN', { n: info.members.filter((x) => x.state === 'active').length });
    const x = other(); if (!x) return '';
    return present.has(x.id) || x.online ? tt('online') : seen(x.last_seen);
  };
  const head = () => {
    const title = info ? (info.kind === 'group' ? info.title : other()?.nickname) : preset?.title || '…';
    const av = isGroup() ? h('span.av.grp', null, ic('o-group')) : avatar(title, info ? other()?.avatar_url : preset?.avatar_url, 38, !!(info && (present.has(other()?.id) || other()?.online)));
    const st = status(), typing = typers.size > 0;
    const own = !isGroup() && info && other()?.owner;
    return h('button.on-head-btn', { type: 'button', on: { click: () => openInfo() } }, av, h('span.ht', null, h('b', null, title || '—', own ? h('i.own', null, ic('o-crown', 'ic sm')) : null), h('small', { cls: typing ? 'typing' : '' }, st)));
  };
  const repaintHead = () => { if (ui.top() === view) ui.retitle(); };
  // ovozli qo'ng'iroq: faqat ikkala tomon qabul qilgan, bloklanmagan, yopilmagan shaxsiy suhbatda
  const canCall = () => info && info.kind === 'direct' && info.me.state === 'active' && other()?.state === 'active' && !info.locked
    && !blockedIds().includes(other()?.id) && o.me?.ban?.scope !== 'chat' && ui.calls?.supported();

  // ---------- xabar elementlari ----------
  function bubbleContent(m) {
    if (m.deleted) return h('p.del', null, ic('o-block', 'ic sm'), tt('deleted'));
    if (m.kind === 'sticker') {
      const s = stickerById(m.body); if (!s) return h('p', null, tt('sticker'));
      const st = h('div.stk', null, h('span.e', null, s.e), h('b', null, s.t[lang()] || s.t.uz)); st.style.setProperty('--c1', s.c1); st.style.setProperty('--c2', s.c2); return st;
    }
    if (m.kind === 'image') {
      const w = m.meta?.w || 4, hh = m.meta?.h || 3, f = h('button.media', { type: 'button', style: { aspectRatio: `${w} / ${hh}` }, on: { click: () => viewImage(m) }, 'aria-label': tt('photo') });
      if (m.local) f.append(h('img', { src: m.local, alt: '' })); else ui.signer.get(m.media).then((u) => { if (u) f.append(h('img', { src: u, alt: '', loading: 'lazy' })); });
      return [f, m.body ? h('p', null, m.body) : null];
    }
    if (m.kind === 'video') {
      const w = m.meta?.w || 16, hh = m.meta?.h || 9, f = h('button.media.vid', { type: 'button', style: { aspectRatio: `${w} / ${hh}` }, on: { click: () => viewVideo(m) }, 'aria-label': tt('video') }, h('i.play', null, ic('o-play')), h('small.vd', null, dur(m.meta?.dur)));
      const th = m.meta?.thumb; if (m.localThumb) f.prepend(h('img', { src: m.localThumb, alt: '' })); else if (th) ui.signer.get(th).then((u) => { if (u) f.prepend(h('img', { src: u, alt: '', loading: 'lazy' })); });
      return [f, m.body ? h('p', null, m.body) : null];
    }
    if (m.kind === 'voice') return voiceEl(m);
    return h('p', null, m.body || '');
  }

  function voiceEl(m) {
    const peaks = m.meta?.peaks?.length ? m.meta.peaks : Array.from({ length: 32 }, (_, i) => 20 + ((i * 37) % 50));
    const bars = h('span.bars', null, peaks.map((p) => h('i', { style: { height: `${Math.max(12, p)}%` } })));
    const t = h('small.vt', null, dur(m.meta?.dur));
    const b = btn('vplay', 'o-play', null, () => togglePlay(m, b, bars, t), tt('play'));
    return h('div.voice', null, b, bars, t);
  }
  async function togglePlay(m, b, bars, t) {
    if (player?.m === m) { if (player.a.paused) player.a.play().catch(() => {}); else player.a.pause(); return; }
    player?.stop();
    const src = m.local || await ui.signer.get(m.media); if (!src) { toast(tt('e.media_missing'), { bad: true }); return; }
    const a = new Audio(src), n = bars.children.length, total = m.meta?.dur || 1;
    const paint = () => { const k = Math.min(1, a.currentTime / (a.duration && Number.isFinite(a.duration) ? a.duration : total)); for (let i = 0; i < n; i++) bars.children[i].classList.toggle('f', i / n < k); t.textContent = dur(a.currentTime || total); };
    const icon = (name) => b.querySelector('use').setAttribute('href', `#${name}`);
    a.addEventListener('timeupdate', paint); a.addEventListener('play', () => icon('o-pause')); a.addEventListener('pause', () => icon('o-play'));
    a.addEventListener('ended', () => { icon('o-play'); for (const i of bars.children) i.classList.remove('f'); t.textContent = dur(total); player = null; });
    player = { m, a, stop: () => { a.pause(); icon('o-play'); for (const i of bars.children) i.classList.remove('f'); t.textContent = dur(total); player = null; } };
    a.play().catch(() => { toast(tt('e.media_missing'), { bad: true }); player = null; });
  }

  function statusOf(m) {
    if (m.failed) return 'failed'; if (m.pending) return 'pending';
    const others = (info?.members || []).filter((x) => x.id !== me && x.state === 'active');
    if (others.some((x) => x.read >= m.id)) return 'read';
    if (others.some((x) => x.delivered >= m.id)) return 'delivered';
    return 'sent';
  }
  function meta(m) {
    const s = h('span.tm', null, m.edited && !m.deleted ? h('em', null, tt('edited')) : null, hm(m.at));
    if (m.sender === me && !m.deleted) {
      const st = statusOf(m), name = { failed: 'o-warn', pending: 'o-clock', sent: 'o-tick', delivered: 'o-ticks', read: 'o-ticks' }[st];
      const i = ic(name, `ic st ${st}`); s.append(i); s.title = tt({ failed: 'sendFail', pending: 'sending', sent: 'sent', delivered: 'delivered', read: 'read' }[st]);
    }
    return s;
  }

  function msgEl(m, prev) {
    if (m.kind === 'system') return h('div.msg.sys', { dataset: { id: m.id } }, h('span', null, sysText(m.body, m.nick)));
    const mine = m.sender === me, cont = prev && prev.kind !== 'system' && prev.sender === m.sender && (new Date(m.at) - new Date(prev.at)) < 180000 && sameDay(prev.at, m.at);
    if (!mine && blockedIds().includes(m.sender) && isGroup()) return h('div.msg.hid', { dataset: { id: m.id } }, h('span', null, tt('blocked')));
    const bub = h('div.bub', { cls: m.kind === 'sticker' && !m.deleted ? 'bare' : (m.kind === 'image' || m.kind === 'video') && !m.deleted ? 'pic' : '' });
    if (m.fwd?.name && !m.deleted) bub.append(h('small.fwd', null, ic('o-forward', 'ic sm'), tt('fwdFrom', { n: m.fwd.name })));
    if (m.reply && !m.deleted) bub.append(h('button.rq', { type: 'button', on: { click: (e) => { e.stopPropagation(); scrollToMsg(m.reply.id); } } }, h('b', null, m.reply.sender === me ? tt('you') : m.reply.nick || nickOf(m.reply.sender)),
      h('span', null, m.reply.deleted ? tt('deleted') : m.reply.kind === 'text' ? m.reply.body : tt({ image: 'photo', video: 'video', voice: 'voice', sticker: 'sticker' }[m.reply.kind] || 'system'))));
    bub.append(...[bubbleContent(m)].flat().filter(Boolean), meta(m));
    if (m.progress != null) bub.append(h('div.prog', null, h('i', { style: { width: `${Math.round(m.progress * 100)}%` } })));
    const row = h('div.msg', { dataset: { id: m.id }, cls: `${mine ? 'mine' : 'theirs'}${cont ? ' cont' : ''}${m.failed ? ' failed' : ''}` },
      !mine && isGroup() && !cont ? h('small.nick', { style: { color: `hsl(${(hashStr(m.sender) % 360)} 85% 75%)` } }, m.nick || nickOf(m.sender)) : null, bub);
    if (!mine && isGroup()) row.prepend(cont ? h('span.avsp') : avatar(m.nick || nickOf(m.sender), m.ava || member(m.sender)?.avatar_url, 30));
    attachPress(row, m);
    if (m.failed) row.addEventListener('click', () => retry(m));
    return row;
  }

  let pressedAt = 0;
  function attachPress(row, m) {
    let t = 0, sx = 0, sy = 0;
    // telefonda uzoq bosish: o'zimizning taymer; brauzerning "contextmenu" hodisasi ham keladi — ikkinchi marta ochilmaydi
    row.addEventListener('contextmenu', (e) => { e.preventDefault(); if (Date.now() - pressedAt > 900) actions(m); });
    row.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; t = setTimeout(() => { pressedAt = Date.now(); navigator.vibrate?.(15); actions(m); }, 480); });
    const stop = () => clearTimeout(t);
    row.addEventListener('pointerup', stop); row.addEventListener('pointercancel', stop);
    row.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) stop(); });
  }

  function dayEl(ts) { return h('div.day', null, h('span', null, dayLabel(ts))); }
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

  function renderAll(keepOffset) {
    const firstUnread = info ? msgs.find((m) => m.sender !== me && m.kind !== 'system' && typeof m.id === 'number' && m.id > (info.me.last_read_id || 0)) : null;
    const frag = document.createDocumentFragment(); els.clear(); let prev = null;
    for (const m of msgs) {
      if (!prev || !sameDay(prev.at, m.at)) frag.append(dayEl(m.at));
      if (m === firstUnread && !unreadShown) { frag.append(h('div.unread', null, h('span', null, tt('newMsgs')))); }
      const e = msgEl(m, prev); els.set(m.id, e); frag.append(e); prev = m;
    }
    if (firstUnread) unreadShown = true;
    const before = scroller.scrollHeight - scroller.scrollTop;
    list.replaceChildren(frag);
    older.hidden = noMore || !msgs.length;
    if (keepOffset) scroller.scrollTop = scroller.scrollHeight - before;
  }
  let unreadShown = false;

  function appendMsg(m) {
    const prev = msgs.at(-1); msgs.push(m);
    if (!prev || !sameDay(prev.at, m.at)) list.append(dayEl(m.at));
    const e = msgEl(m, prev); els.set(m.id, e); list.append(e);
    older.hidden = noMore || !msgs.length;
  }
  function replaceMsg(oldId, m) {
    const i = msgs.findIndex((x) => x.id === oldId); if (i < 0) return false;
    msgs[i] = m; const e = els.get(oldId), n = msgEl(m, msgs[i - 1]);
    els.delete(oldId); els.set(m.id, n); e?.replaceWith(n); return true;
  }
  const repaintTicks = () => { for (const m of msgs) if (m.sender === me && typeof m.id === 'number') { const e = els.get(m.id), old = e?.querySelector('.tm'); if (old) old.replaceWith(meta(m)); } };

  const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < NEAR;
  function toBottom(smooth) { scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); newBelow = 0; jump.hidden = true; }
  function scrollToMsg(mid) { const e = els.get(mid); if (e) { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); } }
  scroller.addEventListener('scroll', () => { if (scroller.scrollTop < 80) loadOlder(); if (nearBottom()) { newBelow = 0; jump.hidden = true; markRead(); } }, { passive: true });

  // ---------- yuklash ----------
  async function load() {
    list.replaceChildren(spinner(tt('loading')));
    try {
      info = await api.info(id);
      el.classList.toggle('group', info.kind === 'group');
      paintBanner(); repaintHead();
      if (info.me.state === 'pending' && info.kind === 'group') { list.replaceChildren(); return; }
      const r = await api.messages(id, { limit: 50 });
      msgs = r; noMore = r.length < 50; renderAll(); toBottom(); markRead(); joinChannel();
    } catch (e) {
      list.replaceChildren(h('div.on-empty', null, ic('o-warn'), h('p', null, errText(e)), btn('btn.gold', 'i-again', tt('retry'), () => load())));
    }
  }
  async function loadOlder() {
    if (loadingOlder || noMore || !msgs.length || typeof msgs[0].id !== 'number') return;
    loadingOlder = true;
    try { const r = await api.messages(id, { before: msgs[0].id, limit: 40 }); noMore = r.length < 40; msgs = [...r, ...msgs]; renderAll(true); }
    catch { /* keyinroq */ } finally { loadingOlder = false; }
  }
  /** Realtime uzilib qolgan bo'lsa: oxirgi xabardan keyingilarini olish */
  async function catchUp() {
    const last = [...msgs].reverse().find((m) => typeof m.id === 'number');
    try {
      const r = await api.messages(id, last ? { after: last.id, limit: 100 } : { limit: 50 });
      for (const m of r) if (!els.has(m.id) && !(m.cid && temps.has(m.cid))) appendMsg(m);
      info = await api.info(id); repaintTicks(); paintBanner(); repaintHead();
      if (nearBottom()) toBottom(); markRead();
    } catch { /* keyinroq */ }
  }

  function markRead() {
    if (!visible || document.hidden || !info || info.me.state !== 'active') return;
    const top = [...msgs].reverse().find((m) => typeof m.id === 'number' && m.sender !== me);
    if (!top || top.id <= (info.me.last_read_id || 0) || !nearBottom()) return;
    clearTimeout(readT);
    readT = setTimeout(() => { info.me.last_read_id = Math.max(info.me.last_read_id || 0, top.id); api.mark(id, top.id, top.id).then(() => o.refreshChatsSoon()).catch(() => {}); }, 400);
  }

  // ---------- realtime ----------
  function onMsg(raw) {
    if (raw.conversation_id !== id) return;
    if (raw.sender_id === me && raw.client_id && temps.has(raw.client_id)) return;      // o'zimizniki: javob bilan almashtiriladi
    if (els.has(raw.id)) return;
    const m = fromRaw(raw);
    if (raw.reply_to && !m.reply) { catchUp(); return; }
    const atBottom = nearBottom(); appendMsg(m);
    if (m.sender !== me) {
      if (atBottom && visible) { toBottom(true); markRead(); } else { newBelow++; jump.hidden = false; jump.querySelector('.cnt').textContent = String(newBelow); }
      typers.delete(m.sender); repaintHead();
    } else toBottom(true);
  }
  function fromRaw(r) {
    const rep = r.reply_to ? msgs.find((x) => x.id === r.reply_to) : null;
    return { id: r.id, conv: r.conversation_id, sender: r.sender_id, kind: r.kind, body: r.deleted_at ? null : r.body, media: r.deleted_at ? null : r.media_path, meta: r.deleted_at ? null : r.media_meta,
      fwd: r.forwarded, cid: r.client_id, flagged: r.flagged, at: r.created_at, edited: r.edited_at, deleted: !!r.deleted_at, nick: nickOf(r.sender_id), ava: member(r.sender_id)?.avatar_url,
      reply: rep ? { id: rep.id, sender: rep.sender, nick: rep.nick, kind: rep.kind, body: rep.deleted ? null : String(rep.body || '').slice(0, 120), deleted: rep.deleted } : null };
  }
  function onUpdate(raw) {
    if (raw.conversation_id !== id) return;
    const i = msgs.findIndex((x) => x.id === raw.id); if (i < 0) return;
    const m = { ...msgs[i], body: raw.deleted_at ? null : raw.body, media: raw.deleted_at ? null : raw.media_path, meta: raw.deleted_at ? null : raw.media_meta, edited: raw.edited_at, deleted: !!raw.deleted_at };
    replaceMsg(raw.id, m);
  }
  function onMember(raw) {
    if (!raw || raw.conversation_id !== id || !info) return;
    const x = member(raw.user_id);
    if (raw.user_id === me) { if (raw.state !== info.me.state) { load(); return; } info.me.last_read_id = raw.last_read_id; return; }
    if (x) {
      x.read = raw.last_read_id; x.delivered = raw.last_delivered_id; const st = x.state; x.state = raw.state; x.role = raw.role;
      const renamed = x.rev !== undefined && raw.nick_rev !== x.rev; x.rev = raw.nick_rev;
      if (st !== raw.state || renamed) {
        api.info(id).then((r) => {
          info = r; for (const y of info.members) if (y.id === raw.user_id) y.rev = raw.nick_rev;
          if (renamed) { for (const m of msgs) if (m.sender === raw.user_id) { m.nick = nickOf(m.sender); m.ava = member(m.sender)?.avatar_url; } renderAll(true); }
          paintBanner(); repaintHead();
        }).catch(() => {});
      }
      repaintTicks();
    }
    else api.info(id).then((r) => { info = r; repaintHead(); }).catch(() => {});
  }
  function onConv(raw) { if (raw.id !== id || !info) return; const ch = raw.locked !== info.locked || raw.title !== info.title || raw.deleted_at; info.locked = raw.locked; info.title = raw.title; if (raw.deleted_at) { ui.pop(); return; } if (ch) { paintBanner(); repaintHead(); } }

  function joinChannel() {
    if (channel || info?.me.state !== 'active' || !o.sb) return;
    channel = o.sb.channel(`conv:${id}`, { config: { private: true, broadcast: { self: false }, presence: { key: me } } });
    channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
      const u = payload?.u; if (!u || u === me || !member(u)) return;  // faqat suhbat a'zosi nomidan
      clearTimeout(typers.get(u)); typers.set(u, setTimeout(() => { typers.delete(u); repaintHead(); }, 4500)); repaintHead();
    });
    channel.on('presence', { event: 'sync' }, () => { present.clear(); for (const k of Object.keys(channel.presenceState())) present.add(k); repaintHead(); });
    channel.subscribe((s) => { if (s === 'SUBSCRIBED' && o.me?.profile?.show_online !== false && visible) channel.track({ at: Date.now() }).catch(() => {}); });
  }
  function leaveChannel() { if (channel) { o.sb.removeChannel(channel); channel = null; present.clear(); } }
  input.addEventListener('input', () => {
    autosize(); paintSend();
    if (channel && Date.now() - lastTyping > 2500 && input.value.trim()) { lastTyping = Date.now(); channel.send({ type: 'broadcast', event: 'typing', payload: { u: me } }).catch(() => {}); }
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(hover: hover)').matches) { e.preventDefault(); sendText(); } if (e.key === 'Escape' && (replyTo || editing)) { e.stopPropagation(); clearReply(); } });
  function autosize() { input.style.height = 'auto'; input.style.height = `${Math.min(120, input.scrollHeight)}px`; }
  function paintSend() { const has = !!input.value.trim() || !!editing; sendB.hidden = !has; micB.hidden = has || !Recorder.supported() || otherPending(); }
  const otherPending = () => info?.kind === 'direct' && other()?.state === 'pending';

  // ---------- bannerlar ----------
  function paintBanner() {
    const b = []; composer.hidden = false;
    if (!info) { banner.replaceChildren(); return; }
    const x = other();
    if (info.me.state === 'pending') {
      const inviter = info.members.find((m) => m.role === 'owner') || x;
      b.push(h('div.on-banner.req', null, ic('o-mail'), h('p', null, info.kind === 'group' ? tt('invIn', { n: inviter?.nickname || '', g: info.title }) : tt('reqIn', { n: x?.nickname || '' })),
        h('div.brow', null, btn('btn.buy', 'o-check', tt('accept'), async () => { try { await api.accept(id); await o.refreshChats(); load(); } catch (e) { toast(errText(e), { bad: true }); } }),
          btn('btn.ghost', 'o-close', tt('decline'), async () => { try { await api.leave(id); await o.refreshChats(); ui.pop(); } catch (e) { toast(errText(e), { bad: true }); } })),
        info.kind === 'direct' && x ? h('div.brow', null, btn('lnk', 'o-block', tt('block'), () => blockOther()), btn('lnk', 'o-flag', tt('report'), () => reportDialog(ui, { target: x.id, conv: id, name: x.nickname }))) : null));
      composer.hidden = true;
    } else if (info.locked) { b.push(h('div.on-banner.warn', null, ic('o-lock'), h('p', null, tt('lockedBar')))); composer.hidden = true; }
    else if (o.me?.ban?.scope === 'chat') { b.push(h('div.on-banner.warn', null, ic('o-block'), h('p', null, tt('chatBan', { r: o.me.ban.reason })))); composer.hidden = true; }
    else if (info.kind === 'direct' && x && blockedIds().includes(x.id)) {
      b.push(h('div.on-banner.warn', null, ic('o-block'), h('p', null, tt('blockedBar')), btn('btn.ghost.sm', null, tt('unblock'), async () => { try { await api.unblock(x.id); await o.refreshMe(); paintBanner(); toast(tt('unblocked')); } catch (e) { toast(errText(e), { bad: true }); } })));
      composer.hidden = true;
    } else if (otherPending()) b.push(h('div.on-banner.info', null, ic('o-clock'), h('p', null, tt('reqOut'))));
    banner.replaceChildren(...b);
    attachB.hidden = otherPending(); paintSend();
  }

  // ---------- yuborish ----------
  function tempMsg(extra) { const cid = uuid(); return { id: `tmp-${cid}`, cid, sender: me, at: new Date().toISOString(), pending: true, nick: o.me?.profile?.nickname, reply: replyTo ? { id: replyTo.id, sender: replyTo.sender, nick: replyTo.nick, kind: replyTo.kind, body: String(replyTo.body || '').slice(0, 120) } : null, ...extra }; }
  async function deliver(t, payload) {
    temps.set(t.cid, t);
    try {
      const m = await api.send({ conv: id, cid: t.cid, reply: t.reply?.id, ...payload });
      temps.delete(t.cid); replaceMsg(t.id, { ...m, local: t.local, localThumb: t.localThumb });   // yuklangan fayl qayta yuklanmaydi
      if (m.flagged) toast(tt('masked'));
      o.refreshChatsSoon();
    } catch (e) {
      temps.delete(t.cid); t.failed = true; t.pending = false; t.err = e.message; t.payload = payload; replaceMsg(t.id, { ...t });
      toast(errText(e), { bad: true });
      if (e.message === 'banned' || e.message === 'locked' || e.message === 'blocked') { o.refreshMe().catch(() => {}); api.info(id).then((r) => { info = r; paintBanner(); }).catch(() => {}); }
    }
  }
  function retry(m) {
    if (!m.failed || !m.payload) return;
    const t = { ...m, failed: false, pending: true }; replaceMsg(m.id, t); deliver(t, m.payload);
  }
  async function sendText() {
    const body = input.value.trim(); if (!body || !canSend()) return;
    if (editing) {
      const ed = editing; clearReply();
      try { const m = await api.edit(ed.id, body); replaceMsg(ed.id, { ...m }); if (m.flagged) toast(tt('masked')); } catch (e) { toast(errText(e), { bad: true }); }
      input.value = ''; autosize(); paintSend(); return;
    }
    if (body.length > LIMITS.text) { toast(tt('e.too_long'), { bad: true }); return; }
    const t = tempMsg({ kind: 'text', body }); input.value = ''; autosize(); clearReply(); paintSend();
    appendMsg(t); toBottom(true); deliver(t, { kind: 'text', body });
  }
  function sendSticker(sid) {
    if (!canSend()) return; panel.hidden = true;
    const t = tempMsg({ kind: 'sticker', body: sid }); clearReply(); appendMsg(t); toBottom(true); deliver(t, { kind: 'sticker', body: sid });
  }
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; file.value = ''; if (!f || !canSend()) return;
    const kind = f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : null;
    if (!kind) { toast(tt('badFile'), { bad: true }); return; }
    let prep;
    try { prep = kind === 'image' ? await prepImage(f) : await prepVideo(f); }
    catch (e) { toast(e.message === 'tooBig' ? tt('tooBig', { n: e.mb }) : e.message === 'tooLong' ? tt('tooLong', { n: e.sec }) : tt('badFile'), { bad: true }); return; }
    const caption = input.value.trim().slice(0, LIMITS.caption) || null; if (caption) { input.value = ''; autosize(); paintSend(); }
    const t = tempMsg({ kind, body: caption, meta: { w: prep.w, h: prep.h, dur: prep.dur }, progress: 0, local: kind === 'image' ? URL.createObjectURL(prep.blob) : null, localThumb: prep.thumb ? URL.createObjectURL(prep.thumb) : null });
    clearReply(); appendMsg(t); toBottom(true); uploadAndSend(t, prep, kind, caption);
  });
  async function uploadAndSend(t, prep, kind, caption) {
    try {
      const token = o.session?.access_token, path = mediaPath(id, me, prep.ext);
      let thumb = null;
      if (prep.thumb) { thumb = mediaPath(id, me, 'jpg'); await uploadBlob(token, 'chat-media', thumb, prep.thumb, 'image/jpeg'); }
      await uploadBlob(token, 'chat-media', path, prep.blob, prep.mime, (p) => { t.progress = p; const e = els.get(t.id)?.querySelector('.prog i'); if (e) e.style.width = `${Math.round(p * 100)}%`; });
      t.progress = null;
      deliver(t, { kind, body: caption, media: path, meta: { w: prep.w, h: prep.h, dur: prep.dur, size: prep.blob.size, mime: prep.mime, thumb, peaks: prep.peaks } });
    } catch (e) {
      t.failed = true; t.pending = false; t.progress = null; replaceMsg(t.id, { ...t, payload: null });
      toast(e.message === 'tooBig' ? tt('tooBig', { n: LIMITS.videoMB }) : errText(e), { bad: true });
    }
  }

  // ---------- ovoz yozish ----------
  async function startRec() {
    if (!canSend() || rec) return;
    if (!Recorder.supported()) { toast(tt('noRec'), { bad: true }); return; }
    rec = new Recorder(); player?.stop();
    const time = h('b', null, '0:00'), lvl = h('span.lvl', null, Array.from({ length: 16 }, () => h('i')));
    recBar.replaceChildren(btn('cv-btn.bad', 'o-trash', null, () => stopRec(false), tt('cancelRec')), h('span.rdot'), time, lvl, btn('cv-send', 'o-send', null, () => stopRec(true), tt('sendBtn')));
    try {
      await rec.start((sec, v) => { time.textContent = dur(sec); const i = Math.floor(sec * 10) % 16; lvl.children[i].style.height = `${Math.max(10, Math.round(v * 100))}%`; }, () => stopRec(true));
      recBar.hidden = false; composer.classList.add('recording'); ui.hooks.audio?.suspendMusic?.(true);
    } catch { rec = null; toast(tt('micDenied'), { bad: true }); }
  }
  async function stopRec(send) {
    const r = rec; rec = null; recBar.hidden = true; composer.classList.remove('recording'); ui.hooks.audio?.suspendMusic?.(false);
    if (!r) return;
    if (!send) { r.cancel(); return; }
    let out; try { out = await r.stop(); } catch { toast(tt('noRec'), { bad: true }); return; }
    if (out.dur < 0.6) return;
    const t = tempMsg({ kind: 'voice', meta: { dur: out.dur, peaks: out.peaks }, progress: 0, local: URL.createObjectURL(out.blob) });
    clearReply(); appendMsg(t); toBottom(true);
    uploadAndSend(t, { blob: out.blob, ext: out.ext, mime: out.mime, dur: out.dur, peaks: out.peaks }, 'voice', null);
  }

  // ---------- emoji va stikerlar ----------
  let panelTab = 'emoji';
  function togglePanel() { panel.hidden = !panel.hidden; if (!panel.hidden) paintPanel(); }
  function paintPanel() {
    const tabs = h('div.ptabs', null, ...[['emoji', tt('emoji')], ['stk', tt('stickers')]].map(([k, text]) => { const b = btn('pt', null, text, () => { panelTab = k; paintPanel(); }); b.setAttribute('aria-pressed', String(panelTab === k)); return b; }));
    const grid = panelTab === 'emoji'
      ? h('div.egrid', null, EMOJI.map((e) => h('button', { type: 'button', on: { click: () => insert(e) } }, e)))
      : h('div.sgrid', null, STICKERS.map((s) => { const b = h('button.stk', { type: 'button', on: { click: () => sendSticker(s.id) }, 'aria-label': s.t[lang()] }, h('span.e', null, s.e), h('b', null, s.t[lang()] || s.t.uz)); b.style.setProperty('--c1', s.c1); b.style.setProperty('--c2', s.c2); return b; }));
    panel.replaceChildren(tabs, grid);
  }
  function insert(e) { const s = input.selectionStart ?? input.value.length, en = input.selectionEnd ?? s; input.value = input.value.slice(0, s) + e + input.value.slice(en); input.selectionStart = input.selectionEnd = s + e.length; autosize(); paintSend(); }

  // ---------- javob va tahrir ----------
  function setReply(m, isEdit) {
    replyTo = isEdit ? null : m; editing = isEdit ? m : null;
    replyBar.replaceChildren(ic(isEdit ? 'o-edit' : 'o-reply'), h('div', null, h('b', null, isEdit ? tt('editing') : tt('replyTo', { n: m.sender === me ? tt('you') : m.nick || nickOf(m.sender) })),
      h('span', null, m.kind === 'text' ? m.body : tt({ image: 'photo', video: 'video', voice: 'voice', sticker: 'sticker' }[m.kind] || 'system'))), btn('cv-btn', 'o-close', null, () => clearReply(), tt('close')));
    replyBar.hidden = false;
    if (isEdit) { input.value = m.body || ''; autosize(); }
    paintSend(); input.focus();
  }
  function clearReply() { if (editing) { input.value = ''; autosize(); } replyTo = null; editing = null; replyBar.hidden = true; paintSend(); }

  // ---------- amallar ----------
  async function actions(m) {
    if (m.pending || m.kind === 'system' || typeof m.id !== 'number' || hasModal()) return;
    const mine = m.sender === me, myRole = member(me)?.role, mod = isGroup() && (myRole === 'owner' || myRole === 'admin');
    const items = [
      canSend() && !m.deleted ? { key: 'reply', icon: 'o-reply', text: tt('reply') } : null,
      m.kind === 'text' && !m.deleted ? { key: 'copy', icon: 'o-copy', text: tt('copy') } : null,
      !m.deleted ? { key: 'fwd', icon: 'o-forward', text: tt('forward') } : null,
      mine && !m.deleted && canSend() && ['text', 'image', 'video', 'voice'].includes(m.kind) && Date.now() - new Date(m.at) < 48 * 3600e3 && (m.kind === 'text' || m.body !== undefined) ? { key: 'edit', icon: 'o-edit', text: tt('edit') } : null,
      mine && isGroup() ? { key: 'info', icon: 'o-ticks', text: tt('info') } : null,
      (mine || mod) && !m.deleted ? { key: 'del', icon: 'o-trash', text: tt('del'), danger: true } : null,
      !mine ? { key: 'report', icon: 'o-flag', text: tt('report'), danger: true } : null,
    ];
    const k = await sheet(null, items);
    if (k === 'reply') setReply(m);
    else if (k === 'copy') { if (await copyText(m.body || '')) toast(tt('copied')); }
    else if (k === 'edit') setReply(m, true);
    else if (k === 'del') { if (await confirmBox(tt('delQ'), null, tt('delYes'))) { try { await api.remove(m.id); replaceMsg(m.id, { ...m, deleted: true, body: null, media: null, meta: null }); } catch (e) { toast(errText(e), { bad: true }); } } }
    else if (k === 'report') reportDialog(ui, { message: m.id, name: m.nick || nickOf(m.sender), target: m.sender });
    else if (k === 'fwd') forward(m);
    else if (k === 'info') { const rd = (info?.members || []).filter((x) => x.id !== me && x.read >= m.id).map((x) => x.nickname); toast(rd.length ? `${tt('readBy', { n: rd.length })}: ${rd.join(', ')}` : tt('sent'), { ms: 4000 }); }
  }
  async function forward(m) {
    const to = await pickChats(ui); if (!to?.length) return;
    const name = m.sender === me ? o.me?.profile?.nickname : m.nick || nickOf(m.sender);
    let ok = 0;
    for (const conv of to) {
      try {
        let media = null, meta = m.meta;
        if (m.media) {   // fayl nusxasi qabul qiluvchi suhbat papkasiga ko'chiriladi
          media = mediaPath(conv, me, m.media.split('.').pop());
          const r = await o.sb.storage.from('chat-media').copy(m.media, media); if (r.error) throw new Error('bad_media');
          if (m.meta?.thumb) { const th = mediaPath(conv, me, 'jpg'); const r2 = await o.sb.storage.from('chat-media').copy(m.meta.thumb, th); meta = { ...m.meta, thumb: r2.error ? undefined : th }; }
        }
        await api.send({ conv, kind: m.kind, body: m.body, media, meta, fwd: { name }, cid: uuid() }); ok++;
      } catch (e) { toast(errText(e), { bad: true }); }
    }
    if (ok) { toast(tt('fwdDone')); o.refreshChatsSoon(); }
  }

  async function blockOther() {
    const x = other(); if (!x) return;
    if (!(await confirmBox(tt('blockQ', { n: x.nickname }), null, tt('block')))) return;
    try { await api.block(x.id); await o.refreshMe(); toast(tt('blocked')); paintBanner(); } catch (e) { toast(errText(e), { bad: true }); }
  }
  async function more() {
    if (!info) return;
    const g = info.kind === 'group', x = other(), isBlocked = x && blockedIds().includes(x.id);
    const k = await sheet(null, [
      g ? { key: 'ginfo', icon: 'o-group', text: tt('groupInfo') } : { key: 'profile', icon: 'o-user', text: tt('viewProfile') },
      info.me.state === 'active' ? { key: 'mute', icon: info.me.muted ? 'o-bell' : 'o-mute', text: info.me.muted ? tt('unmute') : tt('mute') } : null,
      !g && x ? (isBlocked ? { key: 'unblock', icon: 'o-block', text: tt('unblock') } : { key: 'block', icon: 'o-block', text: tt('block'), danger: true }) : null,
      { key: 'report', icon: 'o-flag', text: tt('report'), danger: true },
      { key: 'leave', icon: 'o-logout', text: g ? tt('leaveGroup') : tt('leave'), danger: true },
    ]);
    if (k === 'ginfo') ui.push(groupInfoView(ui, id, () => info, (r) => { info = r; paintBanner(); repaintHead(); }));
    else if (k === 'profile' && x) playerCard(ui, x.id);
    else if (k === 'mute') { try { await api.mute(id, !info.me.muted); info.me.muted = !info.me.muted; o.refreshChatsSoon(); } catch (e) { toast(errText(e), { bad: true }); } }
    else if (k === 'block') blockOther();
    else if (k === 'unblock') { try { await api.unblock(x.id); await o.refreshMe(); paintBanner(); toast(tt('unblocked')); } catch (e) { toast(errText(e), { bad: true }); } }
    else if (k === 'report') reportDialog(ui, g ? { conv: id, name: info.title } : { target: x?.id, conv: id, name: x?.nickname });
    else if (k === 'leave') { if (await confirmBox(tt('leaveQ'), null, g ? tt('leaveGroup') : tt('leave'))) { try { await api.leave(id); await o.refreshChats(); ui.pop(); } catch (e) { toast(errText(e), { bad: true }); } } }
  }
  function openInfo() { if (!info) return; if (info.kind === 'group') ui.push(groupInfoView(ui, id, () => info, (r) => { info = r; paintBanner(); repaintHead(); })); else if (other()) playerCard(ui, other().id); }

  // ---------- rasm va video ko'rish ----------
  async function viewImage(m) {
    const src = m.local || await ui.signer.get(m.media); if (!src) return;
    custom((close) => h('div.viewer', { on: { click: () => close() } }, h('img', { src, alt: '' }), btn('btn.round.vclose', 'o-close', null, () => close(), tt('close'))), 'dark');
  }
  async function viewVideo(m) {
    const src = m.local || await ui.signer.get(m.media); if (!src) return;
    player?.stop();
    custom((close) => { const v = h('video', { src, controls: true, autoplay: true, playsInline: true }); return h('div.viewer', null, v, btn('btn.round.vclose', 'o-close', null, () => { v.pause(); close(); }, tt('close'))); }, 'dark');
  }

  const onVis = () => { if (!document.hidden && visible) markRead(); };
  const view = {
    key: 'conv', id, head: true, title: head,
    act: () => [canCall() ? btn('btn.round.sm.call', 'o-phone', null, () => { ui.hooks.audio?.play('click'); const x = other(); ui.calls.start(id, { id: x.id, nickname: x.nickname, avatar_url: x.avatar_url, owner: x.owner }); }, tt('callTitle')) : null,
      btn('btn.round.sm', 'o-more', null, () => more(), tt('info'))].filter(Boolean),
    el,
    show: () => {
      visible = true;
      if (!unsub.length) {
        unsub = [o.on('msg', onMsg), o.on('msgUpdate', onUpdate), o.on('member', onMember), o.on('conv', onConv), o.on('resync', catchUp), o.on('me', () => { paintBanner(); })];
        document.addEventListener('visibilitychange', onVis);
      }
      if (!info) load(); else { catchUp(); joinChannel(); channel?.track({ at: Date.now() }).catch(() => {}); }
      markRead();
    },
    hide: () => { visible = false; channel?.untrack?.().catch(() => {}); player?.stop(); if (rec) stopRec(false); },
    back: () => { if (!panel.hidden) { panel.hidden = true; return true; } if (replyTo || editing) { clearReply(); return true; } return false; },
    destroy: () => {
      unsub.forEach((f) => f()); unsub = []; document.removeEventListener('visibilitychange', onVis);
      leaveChannel(); for (const t of typers.values()) clearTimeout(t); clearTimeout(readT);
      for (const m of msgs) { if (m.local) URL.revokeObjectURL(m.local); if (m.localThumb) URL.revokeObjectURL(m.localThumb); }
    },
  };
  paintSend();
  return view;
}

function hashStr(s) { let x = 0; for (const ch of String(s || '')) x = (x * 31 + ch.charCodeAt(0)) | 0; return Math.abs(x); }

// ---------- guruh ma'lumoti ----------
export function groupInfoView(ui, id, getInfo, setInfo) {
  const o = ui.o, api = o.api, me = o.uid, box = h('div.on-scroll'), err = h('p.on-err', { role: 'alert' });
  async function reload() { try { const r = await api.info(id); setInfo(r); paint(); } catch (e) { err.textContent = errText(e); } }
  function paint() {
    const info = getInfo(); if (!info) return;
    const my = info.members.find((x) => x.id === me), mod = my && (my.role === 'owner' || my.role === 'admin'), owner = my?.role === 'owner';
    const rows = info.members.map((x) => h('button.crow', { type: 'button', on: { click: () => memberActions(x, mod, owner) } }, avatar(x.nickname, x.avatar_url, 42, x.online),
      h('div.cm', null, h('b', null, x.nickname, x.owner ? h('i.own', null, ic('o-crown', 'ic sm')) : null, x.id === me ? ` (${tt('you')})` : ''), h('span', null, x.state === 'pending' ? tt('pendingM') : x.online ? tt('online') : seen(x.last_seen))),
      x.role !== 'member' ? h('span.role', null, x.role === 'owner' ? tt('owner') : tt('groupAdmin')) : null));
    box.replaceChildren(h('div.card.ginfo', null, h('span.av.grp.big', null, ic('o-group')), h('h3', null, info.title), h('p', null, tt('membersN', { n: info.members.filter((x) => x.state === 'active').length })),
      mod && !info.locked ? h('div.brow', null, btn('btn.sm', 'o-edit', tt('rename'), rename), btn('btn.sm.buy', 'o-group-add', tt('addMembers'), add)) : null),
      h('div.sub', null, ic('o-group'), tt('members')), ...rows, err);
  }
  async function rename() {
    const v = await promptBox(tt('rename'), { value: getInfo().title, max: 40, min: 1 }); if (!v) return;
    try { await api.groupUpdate(id, v); await reload(); o.refreshChatsSoon(); } catch (e) { toast(errText(e), { bad: true }); }
  }
  async function add() {
    const picked = await pickPlayers(ui); if (!picked?.length) return;
    try { const n = await api.groupInvite(id, picked); toast(tt('inviteSent', { n })); reload(); } catch (e) { toast(errText(e), { bad: true }); }
  }
  async function memberActions(x, mod, owner) {
    if (x.id === me) return;
    const k = await sheet(x.nickname, [
      { key: 'profile', icon: 'o-user', text: tt('viewProfile') },
      owner && x.state === 'active' ? (x.role === 'admin' ? { key: 'unadmin', icon: 'o-shield', text: tt('unAdmin') } : { key: 'admin', icon: 'o-shield', text: tt('makeAdmin') }) : null,
      mod && x.role !== 'owner' && !(x.role === 'admin' && !owner) ? { key: 'kick', icon: 'o-close', text: tt('kick'), danger: true } : null,
    ]);
    try {
      if (k === 'profile') playerCard(ui, x.id);
      else if (k === 'admin' || k === 'unadmin') { await api.groupRole(id, x.id, k === 'admin' ? 'admin' : 'member'); reload(); }
      else if (k === 'kick' && await confirmBox(`${tt('kick')}: ${x.nickname}?`, null, tt('kick'))) { await api.groupRemove(id, x.id); reload(); }
    } catch (e) { toast(errText(e), { bad: true }); }
  }
  const view = {
    key: 'ginfo', title: tt('groupInfo'), el: h('div.on-col.on-pad2', null, box,
      btn('btn.wide.danger-btn', 'o-logout', tt('leaveGroup'), async () => { if (await confirmBox(tt('leaveQ'), null, tt('leaveGroup'))) { try { await api.leave(id); await o.refreshChats(); ui.pop(); ui.pop(); } catch (e) { toast(errText(e), { bad: true }); } } })),
    show: () => { paint(); reload(); },
  };
  return view;
}

/** Qidiruv orqali o'yinchilarni tanlash (guruhga qo'shish uchun) */
export function pickPlayers(ui) {
  const o = ui.o, picked = new Map(); let seq = 0, t = 0;
  return custom((close) => {
    const s = h('input.on-input.search', { type: 'search', placeholder: tt('search'), maxLength: 40, autofocus: true, 'aria-label': tt('search') });
    const found = h('div.on-list.scrolly'), done = btn('btn.wide.gold', 'o-check', tt('done'), () => close([...picked.keys()]));
    s.addEventListener('input', () => {
      clearTimeout(t); const v = s.value.trim(); if (v.length < 2) { found.replaceChildren(); return; }
      t = setTimeout(async () => {
        const my = ++seq; try {
          const r = await o.api.search(v); if (my !== seq) return;
          found.replaceChildren(...r.map((p) => { const b = h('button.crow.pick', { type: 'button', on: { click: () => { if (picked.has(p.id)) picked.delete(p.id); else picked.set(p.id, p); b.setAttribute('aria-pressed', String(picked.has(p.id))); } } }, avatar(p.nickname, p.avatar_url, 40), h('div.cm', null, h('b', null, p.nickname)), h('i.tick', null, ic('o-check'))); b.setAttribute('aria-pressed', String(picked.has(p.id))); return b; }));
        } catch (e) { found.replaceChildren(h('p.on-err', null, errText(e))); }
      }, 320);
    });
    return h('div.on-sheet.tall', null, h('div.sh-title', null, tt('addMembers')), s, found, done, btn('sh-item.cancel', null, tt('cancel'), () => close(null)));
  }, 'bottom');
}
