// SINOV UCHUN soxta Supabase moduli (faqat Playwright sinovlarida vendor/supabase/supabase.mjs o'rniga beriladi).
// Haqiqiy serverni almashtirmaydi: interfeys oqimlarini (tugmalar, oynalar, realtime hodisalari) tekshirish uchun.
const ME0 = '11111111-1111-4111-8111-111111111111', ALI = '22222222-2222-4222-8222-222222222222', ZAR = '33333333-3333-4333-8333-333333333333';
const AS = new URLSearchParams(location.search).get('as');
const ME = AS === 'ali' ? ALI : ME0;
const BC = typeof BroadcastChannel === 'function' ? new BroadcastChannel('fake-rt') : null;   // sahifalar orasida "realtime"
const post = (m) => { try { BC?.postMessage(m); } catch { /* yo'q */ } };
const C1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', G1 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', R1 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const now = () => new Date().toISOString();
const ago = (m) => new Date(Date.now() - m * 60000).toISOString();
const F = window.__fake = {
  calls: [], admin: window.__fakeAdmin ?? (AS !== 'ali'), setupDone: AS === 'ali', banned: null, failNext: null, aal: 'aal1', factors: [], callRows: {}, friends: { [ZAR]: 'incoming' },
  profiles: {
    [ME0]: { id: ME0, nickname: 'Yuguruvchi0420', code: 'TRAB12CD', avatar_url: null, age_group: AS === 'ali' ? '18p' : null, dm_policy: 'requests', show_online: true, online: true },
    [ALI]: { id: ALI, nickname: 'Ali', code: 'TRALI777', avatar_url: null, age_group: '13_17', online: true, dm_policy: 'requests', show_online: true },
    [ZAR]: { id: ZAR, nickname: 'Zarina', code: 'TRZAR888', avatar_url: null, age_group: '18p', online: false },
  },
  convs: {
    [C1]: { id: C1, kind: 'direct', title: null, locked: false, members: { [ME0]: { state: 'active', role: 'member', read: 3, delivered: 3 }, [ALI]: { state: 'active', role: 'member', read: 2, delivered: 3 } } },
    [G1]: { id: G1, kind: 'group', title: 'Yuguruvchilar', locked: false, members: { [ME0]: { state: 'active', role: 'owner', read: 5, delivered: 5 }, [ALI]: { state: 'active', role: 'member', read: 5, delivered: 5 }, [ZAR]: { state: 'active', role: 'admin', read: 4, delivered: 5 } } },
    [R1]: { id: R1, kind: 'direct', title: null, locked: false, members: { [ME0]: { state: 'pending', role: 'member', read: 0, delivered: 0 }, [ZAR]: { state: 'active', role: 'member', read: 6, delivered: 6 } } },
  },
  msgs: [
    { id: 1, conversation_id: C1, sender_id: ALI, kind: 'text', body: 'Salom! Qalesan?', created_at: ago(300) },
    { id: 2, conversation_id: C1, sender_id: ME0, kind: 'text', body: 'Zo‘r, rahmat. Bugun 3 km yugurdim!', created_at: ago(298) },
    { id: 3, conversation_id: C1, sender_id: ALI, kind: 'sticker', body: 's07', created_at: ago(297) },
    { id: 4, conversation_id: G1, sender_id: ME0, kind: 'system', body: 'created', created_at: ago(200) },
    { id: 5, conversation_id: G1, sender_id: ZAR, kind: 'text', body: 'Kim bugun Samarqandgacha yetdi?', created_at: ago(30) },
    { id: 6, conversation_id: R1, sender_id: ZAR, kind: 'text', body: 'Salom, men ham yuguraman. Do‘st bo‘lamizmi?', created_at: ago(5) },
  ],
  notifs: [{ id: 1, kind: 'announcement', title: 'Yangi mavsum!', body: 'Ertadan boshlab yangi viloyat musobaqasi.', data: {}, created_at: ago(60), read_at: null },
    { id: 2, kind: 'admin', title: 'Xush kelibsiz', body: 'Toshkent Runner online bo‘limiga xush kelibsiz.', data: {}, created_at: ago(600), read_at: ago(500) }],
  nextId: 100, listeners: [], blocked: [],
};
try { const sv = JSON.parse(sessionStorage.getItem('__fakeSrv') || 'null'); if (sv && AS !== 'ali') { F.setupDone = true; F.profiles[ME0].nickname = sv.nick; F.profiles[ME0].age_group = sv.age; } } catch { /* yo'q */ }

const nick = (u) => F.profiles[u]?.nickname || '';
function msgJson(m) {
  const r = m.reply_to ? F.msgs.find((x) => x.id === m.reply_to) : null;
  return { id: m.id, conv: m.conversation_id, sender: m.sender_id, kind: m.kind, body: m.deleted_at ? null : m.body, media: m.deleted_at ? null : m.media_path || null, meta: m.deleted_at ? null : m.media_meta || null,
    fwd: m.forwarded || null, cid: m.client_id || null, flagged: !!m.flagged, at: m.created_at, edited: m.edited_at || null, deleted: !!m.deleted_at, nick: nick(m.sender_id), ava: null,
    reply: r ? { id: r.id, sender: r.sender_id, nick: nick(r.sender_id), kind: r.kind, body: r.body, deleted: !!r.deleted_at } : null, own: !!F.profiles[m.sender_id]?.owner };
}
function emit(table, event, row, local) { for (const l of F.listeners) if (l.table === table && (l.event === '*' || l.event === event)) l.cb({ new: row, old: row }); if (!local) post({ k: 'pg', table, event, row }); }
function me() {
  const p = F.profiles[ME];
  if (F.admin) p.nickname = 'MINFIK';
  const guest = !!session?.user?.is_anonymous;
  return { profile: { id: ME, nickname: p.nickname, avatar_kind: 'initials', avatar_url: null, age_group: F.setupDone ? (p.age_group || '13_17') : null, dm_policy: p.dm_policy, show_online: p.show_online,
    created_at: ago(9000), email: guest ? null : 'test.oyinchi@gmail.com', google_avatar: null, owner: F.admin, guest }, is_admin: F.admin, ban: F.banned,
  friends: Object.values(F.friends).filter((x) => x === 'friends').length, friend_requests: Object.values(F.friends).filter((x) => x === 'incoming').length,
  stats: { runs: 12, best_distance: 2380, best_score: 15400, total_distance: 18200, total_coins: 940, play_seconds: 3720, max_region: 2, imported: false, last_run_at: ago(40) },
  blocked: F.blocked, unread_notifications: F.notifs.filter((n) => !n.read_at).length, server_time: now() };
}
function chatList() {
  const items = Object.values(F.convs).filter((c) => ['active', 'pending'].includes(c.members[ME]?.state)).map((c) => {
    const other = c.kind === 'direct' ? Object.keys(c.members).find((u) => u !== ME) : null, ms = F.msgs.filter((m) => m.conversation_id === c.id), lm = ms.at(-1), my = c.members[ME];
    return { id: c.id, kind: c.kind, locked: c.locked, state: my.state, role: my.role, muted: !!my.muted, sort: lm?.created_at, title: c.kind === 'group' ? c.title : nick(other), avatar_url: null, other,
      other_state: other ? c.members[other].state : null, online: other ? !!F.profiles[other].online : null, members: Object.values(c.members).filter((x) => x.state === 'active').length,
      unread: ms.filter((m) => m.id > my.read && m.sender_id !== ME && !m.deleted_at && m.kind !== 'system').length,
      last: lm ? { id: lm.id, kind: lm.kind, sender: lm.sender_id, nick: nick(lm.sender_id), body: lm.body, deleted: !!lm.deleted_at, at: lm.created_at } : null, blocked: F.blocked.includes(other) };
  }).sort((a, b) => (b.sort || '').localeCompare(a.sort || ''));
  const a = F.notifs.find((n) => n.kind === 'announcement');
  return { items, announcement: a ? { id: a.id, title: a.title, body: a.body, at: a.created_at, read: !!a.read_at } : null };
}
function info(id) {
  const c = F.convs[id];
  return { id, kind: c.kind, title: c.title, locked: c.locked, created_at: ago(1000), me: { state: c.members[ME].state, role: c.members[ME].role, muted: !!c.members[ME].muted, last_read_id: c.members[ME].read },
    members: Object.entries(c.members).map(([u, m]) => ({ id: u, nickname: nick(u), owner: !!F.profiles[u].owner, rev: m.rev || 0, avatar_url: null, role: m.role, state: m.state, read: m.read, delivered: m.delivered, online: !!F.profiles[u].online, last_seen: ago(12) })) };
}
const ERR = (code) => ({ data: null, error: { code: 'P0001', message: code } });
// ega funksiyalari: MFA (aal2) bo'lmasa server {"_denied": "mfa_required"} qaytaradi
const gate = () => (!F.admin ? { _denied: 'forbidden' } : F.aal !== 'aal2' ? { _denied: 'mfa_required' } : null);
const RPC = {
  me: () => me(), profile_ensure: () => null,
  profile_setup: (a) => { if (String(a.p_nickname).length < 3) return ERR('nick_length'); if (/m[i1l]nf[i1l]k/i.test(a.p_nickname)) return { _denied: 'nick_reserved' }; if (/^ali$/i.test(a.p_nickname)) return ERR('nick_taken'); F.profiles[ME].nickname = a.p_nickname; F.profiles[ME].age_group = a.p_age_group; F.setupDone = true;
    try { sessionStorage.setItem('__fakeSrv', JSON.stringify({ nick: a.p_nickname, age: a.p_age_group })); } catch { /* yo'q */ } return me(); },
  profile_update: (a) => { if (a.p_nickname && a.p_nickname !== F.profiles[ME].nickname) { F.profiles[ME].nickname = a.p_nickname;
      for (const c of Object.values(F.convs)) { const mm = c.members[ME]; if (!mm) continue; mm.rev = (mm.rev || 0) + 1;
        setTimeout(() => emit('conversation_members', 'UPDATE', { conversation_id: c.id, user_id: ME, last_read_id: mm.read, last_delivered_id: mm.delivered || mm.read, state: mm.state, role: mm.role, nick_rev: mm.rev, _nick: a.p_nickname }), 10); } } if (a.p_dm_policy) F.profiles[ME].dm_policy = a.p_dm_policy; if (a.p_show_online != null) F.profiles[ME].show_online = a.p_show_online; return me(); },
  touch: () => ({ unread_notifications: F.notifs.filter((n) => !n.read_at).length, ban: F.banned, is_admin: F.admin, friend_requests: Object.values(F.friends).filter((x) => x === 'incoming').length }),
  nick_check: (a) => (/m[i1l]nf[i1l]k/i.test(a.p_nickname) ? { ok: false, code: 'nick_reserved' } : /^(ali|zarina)$/i.test(String(a.p_nickname).replace(/[\s_.]/g, '')) ? { ok: false, code: 'nick_taken' } : { ok: true, nickname: a.p_nickname }),
  friends_list: () => ({
    friends: Object.entries(F.friends).filter(([, s]) => s === 'friends').map(([u]) => ({ id: u, nickname: nick(u), avatar_url: null, owner: false, online: !!F.profiles[u].online, last_seen: ago(5), direct: u === ALI ? C1 : null })),
    incoming: Object.entries(F.friends).filter(([, s]) => s === 'incoming').map(([u]) => ({ id: u, nickname: nick(u), avatar_url: null, owner: false, at: ago(3) })),
    outgoing: Object.entries(F.friends).filter(([, s]) => s === 'outgoing').map(([u]) => ({ id: u, nickname: nick(u), avatar_url: null, owner: false, at: ago(2) })) }),
  friend_request: (a) => { const s = F.friends[a.p_user]; F.friends[a.p_user] = s === 'incoming' ? 'friends' : 'outgoing'; return { friend: F.friends[a.p_user] }; },
  friend_respond: (a) => { if (a.p_accept) F.friends[a.p_user] = 'friends'; else delete F.friends[a.p_user]; return { friend: F.friends[a.p_user] || 'none' }; },
  friend_remove: (a) => { delete F.friends[a.p_user]; return { friend: 'none', removed: 1 }; },
  call_start: (a) => { const c = F.convs[a.p_conv]; const other = Object.keys(c.members).find((u) => u !== ME); const id = `eeeeeeee-eeee-4eee-8eee-${String(F.nextId++).padStart(12, '0')}`;
    const row = { id, conversation_id: a.p_conv, caller: ME, callee: other, status: 'ringing', created_at: now() }; F.callRows[id] = row; setTimeout(() => emit('calls', 'INSERT', row), 20); return { id, callee: other, ice: [] }; },
  call_answer: (a) => { const r = F.callRows[a.p_call]; if (!r || r.status !== 'ringing') return ERR('call_over'); r.status = 'active'; r.answered_at = now(); setTimeout(() => emit('calls', 'UPDATE', { ...r }), 10); return { id: r.id, caller: r.caller, ice: [] }; },
  call_end: (a) => { const r = F.callRows[a.p_call]; if (!r) return ERR('not_found'); if (!['ringing', 'active'].includes(r.status)) return { status: r.status };
    r.status = r.status === 'active' ? 'ended' : ME === r.callee ? 'declined' : 'canceled'; setTimeout(() => emit('calls', 'UPDATE', { ...r }), 10); return { status: r.status }; },
  call_beat: (a) => ({ status: F.callRows[a.p_call]?.status || 'ended' }), call_pending: () => null,
  admin_status: () => ({ owner: F.admin, aal: F.aal, totp_fresh: F.aal === 'aal2', session_ok: true, factors: F.factors.length, ready: F.aal === 'aal2' }),
  admin_security: () => gate() || ({ events: [{ id: 1, kind: 'admin_denied', action: 'admin_stats', hits: 3, ip: '10.0.0.5', ua: 'x', detail: {}, created_at: ago(30), last_at: ago(2), user_id: ALI, nickname: 'Ali' },
      { id: 2, kind: 'owner_impersonation', action: 'profile_setup', hits: 1, ip: null, ua: null, detail: { nick: 'M1NF1K' }, created_at: ago(20), last_at: ago(20), user_id: ZAR, nickname: 'Zarina' }],
    audit: [{ id: 1, action: 'block', target_user: ZAR, target_nick: 'Zarina', target: 'chat', detail: { reason: 'Spam' }, ip: '10.0.0.1', ua: 'x', created_at: ago(15) }],
    sessions: [{ id: 's1', created_at: ago(100), refreshed_at: ago(1), aal: 'aal2', ip: '10.0.0.1', ua: 'Mozilla/5.0 (Linux; Android 14) ToshkentRunnerApp', current: true }, { id: 's2', created_at: ago(900), refreshed_at: ago(300), aal: 'aal1', ip: '10.0.0.9', ua: 'Mozilla/5.0 (Windows NT 10.0)', current: false }],
    factors: [{ id: 'f1', name: 'MINFIK', type: 'totp', status: 'verified', created_at: ago(50), last_used: ago(1) }], auth_log: [{ action: 'login', ip: '10.0.0.1', created_at: ago(100) }],
    counts: { denied_24h: 3, events_24h: 4, impersonation_7d: 1, search_flood_24h: 0 } }),
  admin_session_revoke: () => gate() || ({ revoked: 1 }),
  admin_realtime: () => gate() || ({ online_now: 2, online_guests: 1, active_chats_5m: 1, messages_1m: 0, messages_1h: 6, calls_active: 0, calls_ringing: 0, calls_today: 2, calls_answered_today: 1, calls_failed_today: 0, avg_call_sec_today: 95, turn: false, publication: ['calls', 'messages'], push_devices_24h: 1, server_time: now() }),
  admin_settings: () => gate() || ({ turn: F.turn || null, turn_updated_at: F.turn ? now() : null }),
  admin_settings_set: (a) => { const g = gate(); if (g) return g; if (a.p_value && !String(a.p_value.urls?.[0] || '').startsWith('turn')) return ERR('bad_value'); F.turn = a.p_value ? { urls: a.p_value.urls, username: a.p_value.username, has_credential: true } : null; return { turn: F.turn, turn_updated_at: now() }; },
  admin_backups: () => gate() || ({ items: (F.backups ||= [{ id: 1, kind: 'auto', created_at: ago(300), note: 'kunlik', counts: { profiles: 3, friendships: 1, conversations: 3 }, bytes: 8192 }]), cron: true }),
  admin_backup_create: () => { const g = gate(); if (g) return g; const b = { id: (F.backups?.length || 0) + 1, kind: 'manual', created_at: now(), note: 'qo‘lda', counts: { profiles: 3, friendships: 1, conversations: 3 }, bytes: 8300 }; (F.backups ||= []).unshift(b); return { id: b.id, counts: b.counts }; },
  admin_backup_export: () => gate() || ({ format: 'toshkent-runner-backup', version: 1, profiles: [] }),
  admin_backup_delete: (a) => { F.backups = (F.backups || []).filter((b) => b.id !== a.p_backup); return { ok: true }; },
  admin_backup_restore_player: () => gate() || ({ ok: true, nickname: true, stats: true, friends: 1 }),
  game_submit_run: () => null, game_import_local: () => null,
  notif_list: () => F.notifs, notif_read: () => { let n = 0; for (const x of F.notifs) if (!x.read_at) { x.read_at = now(); n++; } return n; },
  search_players: (a) => Object.values(F.profiles).filter((p) => p.id !== ME && p.nickname.toLowerCase().includes(String(a.p_q).toLowerCase())).map((p) => ({ id: p.id, nickname: p.nickname, avatar_url: null, owner: !!p.owner, online: !!p.online, friend: F.friends[p.id] || 'none' })),
  profile_card: (a) => ({ id: a.p_user, nickname: nick(a.p_user), avatar_url: null, owner: !!F.profiles[a.p_user].owner, guest: false, friend: F.friends[a.p_user] || 'none', online: !!F.profiles[a.p_user].online, last_seen: ago(20), since: ago(90000), best_distance: 1880, runs: 30,
    blocked: F.blocked.includes(a.p_user), can_message: true, can_friend: true, direct: a.p_user === ALI ? C1 : null }),
  user_block: (a) => { F.blocked.push(a.p_user); return null; }, user_unblock: (a) => { F.blocked = F.blocked.filter((x) => x !== a.p_user); return null; },
  blocked_list: () => F.blocked.map((id) => ({ id, nickname: nick(id), avatar_url: null, at: now() })),
  report_create: () => 7,
  chat_list: () => chatList(), chat_open_direct: (a) => (a.p_user === ALI ? C1 : R1),
  chat_create_group: (a) => { const id = `dddddddd-dddd-4ddd-8ddd-${String(F.nextId++).padStart(12, '0')}`; F.convs[id] = { id, kind: 'group', title: a.p_title, locked: false, members: { [ME]: { state: 'active', role: 'owner', read: 0, delivered: 0 } } }; for (const u of a.p_members || []) F.convs[id].members[u] = { state: 'pending', role: 'member', read: 0, delivered: 0 }; return id; },
  chat_group_invite: (a) => (a.p_users || []).length, chat_group_update: (a) => { F.convs[a.p_conv].title = a.p_title; return null; }, chat_group_remove: () => null, chat_group_role: () => null,
  chat_accept: (a) => { F.convs[a.p_conv].members[ME].state = 'active'; return null; }, chat_leave: (a) => { F.convs[a.p_conv].members[ME].state = 'left'; return null; },
  chat_mute: (a) => { F.convs[a.p_conv].members[ME].muted = a.p_muted; return null; },
  chat_info: (a) => info(a.p_conv),
  chat_messages: (a) => F.msgs.filter((m) => m.conversation_id === a.p_conv && (a.p_after == null || m.id > a.p_after) && (a.p_before == null || m.id < a.p_before)).slice(-(a.p_limit || 40)).map(msgJson),
  chat_send: (a) => {
    if (F.failNext) { const c = F.failNext; F.failNext = null; return ERR(c); }
    let body = a.p_body, flagged = false; if (body && /\d{9,}|@\w+\.\w+/.test(body.replace(/\s/g, ''))) { body = body.replace(/\+?\d[\d ()-]{7,}\d/g, '•••'); flagged = true; }
    const m = { id: F.nextId++, conversation_id: a.p_conv, sender_id: ME, kind: a.p_kind, body, media_path: a.p_media_path, media_meta: a.p_media_meta, reply_to: a.p_reply_to, forwarded: a.p_forwarded, client_id: a.p_client_id, flagged, created_at: now() };
    F.msgs.push(m); const mm = F.convs[a.p_conv].members[ME]; mm.read = m.id; mm.delivered = Math.max(mm.delivered || 0, m.id); setTimeout(() => emit('messages', 'INSERT', m), 30);
    // haqiqiy bazadagi kabi: yuboruvchining a'zolik qatori (last_read_id) yangilanadi → realtime UPDATE
    setTimeout(() => emit('conversation_members', 'UPDATE', { conversation_id: a.p_conv, user_id: ME, last_read_id: mm.read, last_delivered_id: mm.delivered, state: mm.state, role: mm.role, nick_rev: mm.rev || 0 }), 35);
    return msgJson(m);
  },
  chat_edit: (a) => { const m = F.msgs.find((x) => x.id === a.p_message); m.body = a.p_body; m.edited_at = now(); return msgJson(m); },
  chat_delete: (a) => { const m = F.msgs.find((x) => x.id === a.p_message); m.deleted_at = now(); m.body = null; setTimeout(() => emit('messages', 'UPDATE', m), 30); return null; },
  chat_mark: (a) => { const c = F.convs[a.p_conv], mm = c.members[ME]; const r0 = mm.read; if (a.p_read) mm.read = Math.max(mm.read, a.p_read); if (a.p_delivered) mm.delivered = Math.max(mm.delivered || 0, a.p_delivered);
    if (mm.read !== r0) setTimeout(() => emit('conversation_members', 'UPDATE', { conversation_id: a.p_conv, user_id: ME, last_read_id: mm.read, last_delivered_id: Math.max(mm.delivered || 0, mm.read), state: mm.state, role: mm.role, nick_rev: mm.rev || 0 }), 10);
    return null; }, chat_mark_all_delivered: () => null,
  push_register: () => null, push_unregister: () => null,
  admin_stats: () => gate() || ({ guests: 1, friendships: 1, calls_today: 2, security_24h: 4, admin_denied_24h: 3, total_players: 3, online_now: 2, active_today: 2, new_today: 1, new_7d: 3, push_subscribers: 1, banned_now: 0, reports_open: 1, messages_today: 4, messages_total: 6, directs: 2, groups: 1, runs_today: 5, runs_total: 42, errors_24h: 1,
    versions: [{ version: '1.9.0', platform: 'android-app', players: 2 }, { version: '1.9.0', platform: 'web', players: 1 }], daily: Array.from({ length: 14 }, (_, i) => ({ day: new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10), active: i % 5, new: i === 13 ? 1 : 0, messages: i * 2 })), server_time: now(), today_start: now() }),
  admin_activity: () => [{ id: 9, user_id: ALI, nickname: 'Ali', code: 'TRALI777', kind: 'run', meta: { m: 1880, s: 9000 }, created_at: ago(3) }, { id: 8, user_id: ZAR, nickname: 'Zarina', code: 'TRZAR888', kind: 'session', meta: { v: '1.9.0', p: 'web' }, created_at: ago(9) }],
  admin_players: () => gate() || ({ total: 2, items: [{ id: ALI, email: 'ali.test@gmail.com', nickname: 'Ali', code: 'TRALI777', avatar: null, created_at: ago(9000), last_seen_at: ago(1), online: true, version: '1.9.0', platform: 'android-app', age_group: '13_17', ban: null, runs: 30, best_distance: 1880, open_reports: 1 },
    { id: ZAR, email: 'zarina.test@gmail.com', nickname: 'Zarina', code: 'TRZAR888', avatar: null, created_at: ago(5000), last_seen_at: ago(60), online: false, version: '1.9.0', platform: 'web', age_group: '18p', ban: { scope: 'chat', until: ago(-600), reason: 'Spam' }, runs: 4, best_distance: 500, open_reports: 0 }] }),
  admin_player: (a) => ({ id: a.p_user, email: 'ali.test@gmail.com', google_name: 'Ali Test', google_avatar: null, providers: ['google'], last_sign_in_at: ago(100), nickname: nick(a.p_user), code: F.profiles[a.p_user].code, avatar: null, avatar_kind: 'initials', age_group: '13_17', dm_policy: 'requests', show_online: true,
    created_at: ago(9000), last_seen_at: ago(1), online: true, version: '1.9.0', platform: 'android-app', is_owner: false, ban: null, bans: [], stats: { runs: 30, best_distance: 1880, best_score: 9000, total_distance: 20000, total_coins: 1200, play_seconds: 5400, max_region: 1, imported: null, last_run_at: ago(3) },
    counts: { messages: 12, messages_7d: 5, flagged_7d: 1, conversations: 2, reports_against: 1, reports_open: 1, reports_made: 0, blocked_by: 0, devices: 1 }, activity: [{ id: 9, kind: 'run', meta: { m: 1880, s: 9000 }, created_at: ago(3) }] }),
  admin_block: () => gate() || ({ id: 1, scope: 'chat' }), admin_unblock: () => gate() || ({ lifted: 1 }),
  admin_notify: () => ({ id: 3, recipients: 3 }), admin_notifications: () => [{ id: 1, target: 'all', target_user: null, target_nick: null, kind: 'announcement', title: 'Yangi mavsum!', body: 'Ertadan boshlab…', recipients: 3, read: 1, created_at: ago(60) }],
  admin_reports: () => [{ id: 7, status: 'open', reason: 'abuse', details: 'Haqorat qildi', created_at: ago(20), conversation_id: C1, message_id: 3, reporter_id: ZAR, reporter_nick: 'Zarina', target_user: ALI, target_nick: 'Ali', target_code: 'TRALI777', reported_message: { id: 3, kind: 'text', body: 'yomon so‘z', reported: true }, evidence_count: 3, target_open: 1 }],
  admin_report: () => ({ id: 7, status: 'open', reason: 'abuse', details: 'Haqorat qildi', created_at: ago(20), conversation_id: C1, message_id: 3, conversation_kind: 'direct', reporter: { id: ZAR, nickname: 'Zarina', code: 'TRZAR888' },
    target: { id: ALI, nickname: 'Ali', code: 'TRALI777', age_group: '13_17', ban: null, reports_total: 1, reports_open: 1 }, evidence: [{ id: 1, sender: ALI, nick: 'Ali', kind: 'text', body: 'Salom', at: ago(25) }, { id: 3, sender: ALI, nick: 'Ali', kind: 'text', body: 'yomon so‘z', at: ago(21), reported: true }] }),
  admin_resolve_report: () => null, admin_delete_message: () => null,
  admin_chat_overview: () => ({ flagged_24h: 1, flagged_7d: 2, messages_7d: 6, media_7d: 0, pending_requests: 1, auto_bans_7d: 0, reports_by_reason: { abuse: 1 }, top_groups: [{ id: G1, title: 'Yuguruvchilar', locked: false, n: 2 }] }),
  admin_groups: () => [{ id: G1, title: 'Yuguruvchilar', locked: false, created_at: ago(200), last_message_at: ago(30), deleted_at: null, owner_nick: 'Yuguruvchi0420', members: 3, messages: 1, open_reports: 0 }],
  admin_group: () => ({ id: G1, title: 'Yuguruvchilar', locked: false, created_at: ago(200), deleted_at: null, last_message_at: ago(30), members: [{ id: ME, nickname: nick(ME), code: 'TRAB12CD', role: 'owner', state: 'active', joined_at: ago(200) }, { id: ALI, nickname: 'Ali', code: 'TRALI777', role: 'member', state: 'active', joined_at: ago(190) }] }),
  admin_group_set: () => null, admin_group_kick: () => null,
  admin_open_conversation: (a) => ({ access: 1, expires_at: new Date(Date.now() + 1800e3).toISOString(), kind: 'direct', title: null, locked: false, members: [{ id: ME, nickname: 'Ali', code: 'TRALI777', role: 'member', state: 'active' }, { id: ZAR, nickname: 'Zarina', code: 'TRZAR888', role: 'member', state: 'active' }], conv: a.p_conv }),
  admin_conversation_messages: (a) => ({ expires_at: new Date(Date.now() + 1800e3).toISOString(), items: F.msgs.filter((m) => m.conversation_id === a.p_conv).map(msgJson) }),
  admin_access_log: () => [{ id: 1, admin_email: 'owner@example.com', conversation_id: C1, kind: 'direct', title: null, basis: 'report', reason: 'Shikoyat #7 ni tekshirish uchun', report_id: 7, created_at: ago(10), expires_at: ago(-20), messages_viewed: 3, members: 'Ali, Zarina' }],
  admin_errors: () => ({ groups: [{ message: 'TypeError: x is undefined', n: 2, last: ago(30), users: 1, versions: ['1.9.0'], platforms: ['web'] }], latest: [{ id: 1, message: 'TypeError: x is undefined', stack: 'at foo (main.js:1)', version: '1.9.0', platform: 'web', created_at: ago(30), nickname: 'Ali' }] }),
  admin_server: () => ({ db_time: now(), db_size: 12582912, pg_version: '17.4', started_at: ago(9000), connections: 9, auth_users: 3, storage: [{ bucket: 'chat-media', files: 2, bytes: 204800 }], tables: { messages: { rows: 6, bytes: 65536 }, profiles: { rows: 3, bytes: 32768 } }, realtime_tables: ['messages', 'conversation_members'], last_error_at: ago(30) }),
};
let session = null, ST = localStorage, SK = 'tr-auth';   // sessiya mijoz bergan xotirada (ilovada — Keystore ko'prigi)
const authCbs = [];
export function createClient(url, key, opts) {
  ST = opts?.auth?.storage || localStorage; SK = (opts?.auth?.storageKey || 'tr-auth') + (AS ? `-${AS}` : '');
  try { session = JSON.parse(ST.getItem(SK) || 'null'); } catch { session = null; }
  if (!session && AS === 'ali') session = { access_token: 'tok', user: { id: ALI, email: 'ali.test@gmail.com' } };
  return {
    auth: {
      onAuthStateChange: (cb) => { authCbs.push(cb); setTimeout(() => cb('INITIAL_SESSION', session), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      getSession: async () => ({ data: { session } }),
      signInWithOAuth: async (o) => {
        F.calls.push(['oauth', o.options?.redirectTo]);
        if (o.options?.skipBrowserRedirect) return { data: { url: 'https://example.supabase.co/auth/v1/authorize?provider=google' }, error: null };
        session = { access_token: 'tok', user: { id: ME, email: 'test.oyinchi@gmail.com' } }; ST.setItem(SK, JSON.stringify(session));
        setTimeout(() => authCbs.forEach((cb) => cb('SIGNED_IN', session)), 50); return { data: {}, error: null };
      },
      exchangeCodeForSession: async () => { session = { access_token: 'tok', user: { id: ME, email: 'test.oyinchi@gmail.com' } }; setTimeout(() => authCbs.forEach((cb) => cb('SIGNED_IN', session)), 10); return { data: { session }, error: null }; },
      signOut: async (o) => { F.calls.push(['signOut', o?.scope]); session = null; ST.removeItem(SK); authCbs.forEach((cb) => cb('SIGNED_OUT', null)); return { error: null }; },
      signInAnonymously: async () => {
        F.calls.push(['anon']); if (F.anonOff) return { data: null, error: { message: 'Anonymous sign-ins are disabled' } };
        session = { access_token: 'tok', user: { id: ME, email: '', is_anonymous: true } }; ST.setItem(SK, JSON.stringify(session));
        setTimeout(() => authCbs.forEach((cb) => cb('SIGNED_IN', session)), 30); return { data: { session }, error: null };
      },
      linkIdentity: async (o) => {
        F.calls.push(['link', o.options?.redirectTo]);
        if (o.options?.skipBrowserRedirect) return { data: { url: 'https://example.supabase.co/auth/v1/authorize?provider=google&link=1' }, error: null };
        session = { ...session, user: { ...session.user, is_anonymous: false, email: 'linked@gmail.com' } }; ST.setItem(SK, JSON.stringify(session));
        setTimeout(() => authCbs.forEach((cb) => cb('USER_UPDATED', session)), 30); return { data: {}, error: null };
      },
      mfa: {
        getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: F.aal, nextLevel: F.factors.some((f) => f.status === 'verified') ? 'aal2' : 'aal1' }, error: null }),
        listFactors: async () => ({ data: { totp: F.factors, all: F.factors }, error: null }),
        enroll: async () => { const f = { id: `f${F.factors.length + 1}`, factor_type: 'totp', status: 'unverified', friendly_name: 'MINFIK' }; F.factors.push(f);
          return { data: { id: f.id, totp: { qr_code: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>', secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/x' } }, error: null }; },
        unenroll: async ({ factorId }) => { F.factors = F.factors.filter((f) => f.id !== factorId); return { error: null }; },
        challengeAndVerify: async ({ factorId, code }) => { F.calls.push(['mfa', code]); if (code !== '123456') return { data: null, error: { message: 'Invalid TOTP code entered' } };
          const f = F.factors.find((x) => x.id === factorId); if (f) f.status = 'verified'; F.aal = 'aal2'; return { data: {}, error: null }; },
      },
      refreshSession: async () => ({ data: { session }, error: null }),
    },
    rpc: async (name, args) => {
      F.calls.push([name, args]); await new Promise((r) => setTimeout(r, 15));
      const f = RPC[name]; if (!f) return ERR(`no_rpc_${name}`);
      const out = f(args || {}); return out && out.error ? out : { data: out ?? null, error: null };
    },
    storage: { from: () => ({ createSignedUrls: async (paths) => ({ data: paths.map((p) => ({ path: p, signedUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="%23ffd84a"/></svg>' })), error: null }), copy: async () => ({ error: null }) }) },
    channel: (name, opts) => {
      const ch = { name, handlers: [], on(type, filter, cb) { if (type === 'postgres_changes') F.listeners.push({ table: filter.table, event: filter.event, cb }); else ch.handlers.push({ type, filter, cb }); return ch; },
        self: !!opts?.config?.broadcast?.self,
        subscribe(cb) { setTimeout(() => cb?.('SUBSCRIBED'), 20); return ch; },
        send: async (m) => { F.calls.push(['broadcast', name, m.event]); post({ k: 'bc', topic: name, event: m.event, payload: m.payload }); if (ch.self) setTimeout(() => ch.fire(m.event, m.payload), 5); return 'ok'; },
        track: async () => 'ok', untrack: async () => 'ok', presenceState: () => ({}),
        fire(event, payload) { for (const h of ch.handlers) if (h.type === 'broadcast' && h.filter.event === event) h.cb({ payload }); } };
      (F.channels ||= []).push(ch); return ch;
    },
    removeChannel: (ch) => { F.channels = (F.channels || []).filter((x) => x !== ch); },
  };
}
F.incoming = (conv, body, sender = ALI) => { const m = { id: F.nextId++, conversation_id: conv, sender_id: sender, kind: 'text', body, created_at: now() }; F.msgs.push(m); emit('messages', 'INSERT', m); return m.id; };
F.readBy = (conv, user, upto) => { F.convs[conv].members[user].read = upto; F.convs[conv].members[user].delivered = upto; emit('conversation_members', 'UPDATE', { conversation_id: conv, user_id: user, last_read_id: upto, last_delivered_id: upto, state: 'active', role: 'member' }); };
F.typing = (conv, user = ALI) => { for (const ch of F.channels || []) if (ch.name === `conv:${conv}`) ch.fire('typing', { u: user }); };
F.notify = (title, body) => { const n = { id: F.nextId++, user_id: ME, kind: 'admin', title, body, data: {}, created_at: now(), read_at: null }; F.notifs.unshift(n); emit('user_notifications', 'INSERT', n); };

// boshqa sahifadan (ikkinchi "qurilma") kelgan realtime hodisalari
if (BC) BC.onmessage = (e) => {
  const m = e.data || {};
  if (m.k === 'bc') { for (const ch of F.channels || []) if (ch.name === m.topic) ch.fire(m.event, m.payload); return; }
  if (m.k !== 'pg') return;
  if (m.table === 'messages' && m.event === 'INSERT' && !F.msgs.some((x) => x.id === m.row.id)) { F.msgs.push(m.row); F.nextId = Math.max(F.nextId, m.row.id + 1); }
  if (m.table === 'calls') F.callRows[m.row.id] = { ...(F.callRows[m.row.id] || {}), ...m.row };
  if (m.table === 'conversation_members') { const c = F.convs[m.row.conversation_id], mm = c?.members[m.row.user_id];
    if (mm) { mm.read = m.row.last_read_id; mm.delivered = m.row.last_delivered_id; mm.rev = m.row.nick_rev; } if (m.row._nick && F.profiles[m.row.user_id]) F.profiles[m.row.user_id].nickname = m.row._nick; }
  emit(m.table, m.event, m.row, true);
};
F.friendReq = (from = ALI) => { F.friends[from] = 'incoming'; const n = { id: F.nextId++, user_id: ME, kind: 'system', title: 'Do‘stlik so‘rovi', body: 'x', data: { type: 'friend_request', from, nick: nick(from) }, created_at: now(), read_at: null }; F.notifs.unshift(n); emit('user_notifications', 'INSERT', n, true); };
