// Chatlar ro'yxati: o'yinchi qidirish, e'lonlar, so'rovlar/takliflar, suhbatlar; yangi guruh yaratish; uzatish uchun tanlash.
import { h, ic, btn, avatar, shortTime, toast, empty, spinner, copyText, custom } from './dom.js';
import { tt, errText } from '../i18n.js';
import { playerCard } from './profile.js';

/** Oxirgi xabar matni ro'yxat uchun */
export function preview(o, last, kind) {
  if (!last) return '';
  if (last.deleted) return tt('deleted');
  let t = last.kind === 'text' ? last.body : last.kind === 'sticker' ? tt('sticker') : last.kind === 'system' ? sysText(last.body, last.nick) : tt({ image: 'photo', video: 'video', voice: 'voice' }[last.kind] || 'system');
  if (last.kind !== 'system') { if (last.sender === o.uid) t = `${tt('you')}: ${t}`; else if (kind === 'group' && last.nick) t = `${last.nick}: ${t}`; }
  return String(t || '').replace(/\s+/g, ' ').slice(0, 90);
}
/** Tizim xabari: server qisqa kod yozadi (created, renamed:Nom, ...), matn har kimga o'z tilida */
export function sysText(body, nick) {
  const [k, ...rest] = String(body || '').split(':'), arg = rest.join(':'), n = nick || '';
  const map = { created: 'sys.created', renamed: 'sys.renamed', joined: 'sys.joined', left: 'sys.left', removed: 'sys.removed', locked_by_moderator: 'sys.locked', unlocked_by_moderator: 'sys.unlocked', renamed_by_moderator: 'sys.renamedMod', removed_by_moderator: 'sys.removedMod' };
  return map[k] ? tt(map[k], { n, t: arg }) : tt('system');
}

function row(ui, c) {
  const o = ui.o, group = c.kind === 'group';
  const av = group ? h('span.av.grp', null, ic('o-group')) : avatar(c.title, c.avatar_url, 48, !!c.online);
  const sub = c.state === 'pending' ? (group ? tt('invite') : tt('request')) : c.kind === 'direct' && c.other_state === 'pending' && !c.last ? tt('waiting') : preview(o, c.last, c.kind);
  const right = h('div.cr', null, h('small', null, shortTime(c.last?.at || c.sort)), c.unread && c.state !== 'pending' ? h('b.cnt', { cls: c.muted ? 'muted' : '' }, c.unread > 99 ? '99+' : String(c.unread)) : c.muted ? ic('o-mute', 'ic sm') : null);
  const b = h('button.crow', { type: 'button', on: { click: () => { ui.hooks.audio?.play('click'); ui.openConv(c.id, c); } } },
    av, h('div.cm', null, h('b', null, c.title || '—', c.locked ? ic('o-lock', 'ic sm') : null), h('span', { cls: c.state === 'pending' ? 'req' : '' }, sub)), right);
  b.setAttribute('aria-label', `${c.title || ''}. ${sub}${c.unread ? `. ${c.unread}` : ''}`);
  return b;
}

export function chatsView(ui) {
  const o = ui.o; let q = '', searchT = 0, seq = 0, unsub = [], on = false;
  const input = h('input.on-input.search', { type: 'search', placeholder: tt('search'), maxLength: 40, enterkeyhint: 'search', autocomplete: 'off', spellcheck: false, 'aria-label': tt('search') });
  const clear = btn('clr', 'o-close', null, () => { input.value = ''; q = ''; paint(); }, tt('close'));
  const results = h('div.on-list'), list = h('div.on-list');
  const code = o.me?.profile?.code;
  const mine = code ? btn('mycode', 'o-copy', tt('myCode', { c: code }), async () => { if (await copyText(code)) toast(tt('copied')); }) : null;
  const scroller = h('div.on-scroll', null, mine, results, list);

  input.addEventListener('input', () => {
    q = input.value.trim(); clearTimeout(searchT);
    if (q.length < 2) { paint(); return; }
    searchT = setTimeout(async () => {
      const my = ++seq; results.replaceChildren(spinner());
      try {
        const r = await o.api.search(q); if (my !== seq) return;
        results.replaceChildren(h('div.sub', null, ic('o-search'), tt('search').split(':')[0]),
          ...(r.length ? r.map((p) => h('button.crow', { type: 'button', on: { click: () => playerCard(ui, p.id) } }, avatar(p.nickname, p.avatar_url, 44, p.online),
            h('div.cm', null, h('b', null, p.nickname), h('span', null, p.code)), ic('o-chat', 'ic go'))) : [empty('o-search', tt('noResults'))]));
      } catch (e) { if (my === seq) results.replaceChildren(h('p.on-err', null, errText(e))); }
    }, 320);
    paint();
  });

  function paint() {
    clear.hidden = !input.value;
    if (q.length >= 2) { list.hidden = true; results.hidden = false; return; }
    results.hidden = true; list.hidden = false; results.replaceChildren();
    const r = o.chats; if (!r) { list.replaceChildren(spinner(tt('loading'))); return; }
    const items = r.items || [], req = items.filter((c) => c.state === 'pending'), act = items.filter((c) => c.state !== 'pending');
    const nodes = [];
    if (o.me?.ban?.scope === 'chat') nodes.push(h('div.on-banner.warn', null, ic('o-block'), tt('chatBan', { r: o.me.ban.reason })));
    const a = r.announcement;
    nodes.push(h('button.crow.ann', { type: 'button', on: { click: () => ui.home?.select('notifs') } }, h('span.av.ann', null, ic('o-mega')),
      h('div.cm', null, h('b', null, tt('ann')), h('span', null, a ? `${a.title}: ${a.body}` : tt('annNone'))), h('div.cr', null, a ? h('small', null, shortTime(a.at)) : null, a && !a.read ? h('i.dot2') : null)));
    if (req.length) { nodes.push(h('div.sub', null, ic('o-mail'), tt('requests'), h('b.cnt', null, String(req.length)))); nodes.push(...req.map((c) => row(ui, c))); }
    if (act.length) { if (req.length) nodes.push(h('div.sub', null, ic('o-chat'), tt('chats'))); nodes.push(...act.map((c) => row(ui, c))); }
    else nodes.push(empty('o-chat', tt('chatsEmpty')));
    list.replaceChildren(...nodes);
  }

  return {
    key: 'chats',
    el: h('div.on-col', null, h('div.on-searchbar', null, ic('o-search', 'ic lead'), input, clear), scroller),
    act: () => [btn('btn.round.sm', 'o-group-add', null, () => { ui.hooks.audio?.play('click'); ui.push(newGroupView(ui)); }, tt('newGroup'))],
    show: () => { if (on) return; on = true; unsub.push(o.on('chats', paint), o.on('me', paint)); paint(); o.refreshChats(); },
    hide: () => { on = false; unsub.forEach((f) => f()); unsub = []; },
    destroy: () => { unsub.forEach((f) => f()); unsub = []; },
  };
}

// ---------- yangi guruh ----------
export function newGroupView(ui) {
  const o = ui.o, picked = new Map(); let seq = 0, t = 0;
  const name = h('input.on-input', { maxLength: 40, placeholder: tt('ngName'), autocomplete: 'off', 'aria-label': tt('ngName') });
  const search = h('input.on-input.search', { type: 'search', placeholder: tt('search'), maxLength: 40, autocomplete: 'off', 'aria-label': tt('search') });
  const chips = h('div.chips'), found = h('div.on-list'), err = h('p.on-err', { role: 'alert' });
  const recent = (o.chats?.items || []).filter((c) => c.kind === 'direct' && c.state === 'active' && c.other).map((c) => ({ id: c.other, nickname: c.title, avatar_url: c.avatar_url, code: '' }));
  const pickRow = (p) => {
    const b = h('button.crow.pick', { type: 'button', on: { click: () => { if (picked.has(p.id)) picked.delete(p.id); else if (picked.size < 49) picked.set(p.id, p); paintChips(); b.setAttribute('aria-pressed', String(picked.has(p.id))); } } },
      avatar(p.nickname, p.avatar_url, 40), h('div.cm', null, h('b', null, p.nickname), p.code ? h('span', null, p.code) : null), h('i.tick', null, ic('o-check')));
    b.setAttribute('aria-pressed', String(picked.has(p.id))); return b;
  };
  const paintChips = () => {
    chips.replaceChildren(...[...picked.values()].map((p) => btn('chip', 'o-close', p.nickname, () => { picked.delete(p.id); paintChips(); for (const r of found.querySelectorAll('.pick')) r.setAttribute('aria-pressed', 'false'); showRecent(); })));
  };
  const showRecent = () => { if (!search.value.trim()) found.replaceChildren(...(recent.length ? [h('div.sub', null, tt('ngRecent')), ...recent.map(pickRow)] : [h('p.on-note', null, tt('ngPick'))])); };
  search.addEventListener('input', () => {
    clearTimeout(t); const v = search.value.trim(); if (v.length < 2) { showRecent(); return; }
    t = setTimeout(async () => { const my = ++seq; try { const r = await o.api.search(v); if (my === seq) found.replaceChildren(...(r.length ? r.map(pickRow) : [empty('o-search', tt('noResults'))])); } catch (e) { err.textContent = errText(e); } }, 320);
  });
  const create = btn('btn.play', 'o-group', tt('ngCreate'), async () => {
    err.textContent = ''; create.disabled = true;
    try {
      const id = await o.api.createGroup(name.value, [...picked.keys()]);
      await o.refreshChats(); ui.pop(); ui.openConv(id);
    } catch (e) { err.textContent = errText(e); } finally { create.disabled = false; }
  });
  showRecent();
  return {
    key: 'newgroup', title: tt('newGroup'),
    el: h('div.on-scroll.on-pad2', null, h('div.card.on-form', null, h('label.fl', null, h('span', null, tt('ngName')), name), h('div.fl', null, h('span', null, tt('ngMembers')), chips, search), h('small.on-note', null, tt('ngNote'))),
      found, err, create),
  };
}

/** Uzatish: suhbatlarni tanlash (5 tagacha) → tanlanganlar ro'yxati yoki null */
export function pickChats(ui, title) {
  const items = (ui.o.chats?.items || []).filter((c) => c.state === 'active' && !c.locked), picked = new Set();
  return custom((close) => {
    const done = btn('btn.wide.gold', 'o-forward', tt('forward'), () => close([...picked]));
    done.disabled = true;
    const rows = items.map((c) => {
      const b = h('button.crow.pick', { type: 'button', on: { click: () => { if (picked.has(c.id)) picked.delete(c.id); else if (picked.size < 5) picked.add(c.id); b.setAttribute('aria-pressed', String(picked.has(c.id))); done.disabled = !picked.size; } } },
        c.kind === 'group' ? h('span.av.grp', null, ic('o-group')) : avatar(c.title, c.avatar_url, 40), h('div.cm', null, h('b', null, c.title)), h('i.tick', null, ic('o-check')));
      b.setAttribute('aria-pressed', 'false'); return b;
    });
    return h('div.on-sheet.tall', null, h('div.sh-title', null, title || tt('fwdTitle')), h('div.on-list.scrolly', null, rows.length ? rows : empty('o-chat', tt('chatsEmpty'))), done, btn('sh-item.cancel', null, tt('cancel'), () => close(null)));
  }, 'bottom');
}
