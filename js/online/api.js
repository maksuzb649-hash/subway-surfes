// Server funksiyalari (Postgres RPC) — har biriga bitta chaqiruv, parametr nomlari migratsiyadagi bilan aynan bir xil.
// tests/online.test.js bu fayldagi nomlar va parametrlarni supabase/migrations/*.sql bilan solishtiradi.

/** rpc(name, args) → Promise<data>; xato bo'lsa Error(code) tashlaydi */
export function makeApi(rpc) {
  return {
    // profil va holat
    me: () => rpc('me'),
    profileEnsure: () => rpc('profile_ensure'),
    profileSetup: (nickname, age) => rpc('profile_setup', { p_nickname: nickname, p_age_group: age }),
    profileUpdate: (o) => rpc('profile_update', { p_nickname: o.nickname ?? null, p_dm_policy: o.dm ?? null, p_show_online: o.showOnline ?? null, p_avatar_kind: o.avatarKind ?? null, p_avatar_url: o.avatarUrl ?? null }),
    touch: (version, platform) => rpc('touch', { p_version: version, p_platform: platform }),
    submitRun: (r) => rpc('game_submit_run', { p_distance: r.distance, p_score: r.score, p_coins: r.coins, p_seconds: r.seconds, p_region: r.region, p_version: r.version }),
    importLocal: (s) => rpc('game_import_local', { p_runs: s.runs, p_distance: s.distance, p_coins: s.coins, p_best: s.best, p_best_score: s.bestScore }),
    // bildirishnomalar
    notifList: (before) => rpc('notif_list', { p_before: before ?? null, p_limit: 30 }),
    notifRead: (ids) => rpc('notif_read', { p_ids: ids ?? null }),
    // o'yinchilar
    search: (q) => rpc('search_players', { p_q: q }),
    card: (id) => rpc('profile_card', { p_user: id }),
    block: (id) => rpc('user_block', { p_user: id }),
    unblock: (id) => rpc('user_unblock', { p_user: id }),
    blockedList: () => rpc('blocked_list'),
    report: (o) => rpc('report_create', { p_target: o.target ?? null, p_conv: o.conv ?? null, p_message: o.message ?? null, p_reason: o.reason, p_details: o.details ?? null }),
    // chat
    chatList: () => rpc('chat_list', { p_limit: 150 }),
    openDirect: (id) => rpc('chat_open_direct', { p_user: id }),
    createGroup: (title, members) => rpc('chat_create_group', { p_title: title, p_members: members }),
    groupInvite: (conv, users) => rpc('chat_group_invite', { p_conv: conv, p_users: users }),
    groupUpdate: (conv, title) => rpc('chat_group_update', { p_conv: conv, p_title: title }),
    groupRemove: (conv, user) => rpc('chat_group_remove', { p_conv: conv, p_user: user }),
    groupRole: (conv, user, role) => rpc('chat_group_role', { p_conv: conv, p_user: user, p_role: role }),
    accept: (conv) => rpc('chat_accept', { p_conv: conv }),
    leave: (conv) => rpc('chat_leave', { p_conv: conv }),
    mute: (conv, muted) => rpc('chat_mute', { p_conv: conv, p_muted: muted }),
    info: (conv) => rpc('chat_info', { p_conv: conv }),
    messages: (conv, o = {}) => rpc('chat_messages', { p_conv: conv, p_before: o.before ?? null, p_after: o.after ?? null, p_limit: o.limit ?? 40 }),
    send: (m) => rpc('chat_send', { p_conv: m.conv, p_kind: m.kind, p_body: m.body ?? null, p_media_path: m.media ?? null, p_media_meta: m.meta ?? null, p_reply_to: m.reply ?? null, p_forwarded: m.fwd ?? null, p_client_id: m.cid ?? null }),
    edit: (id, body) => rpc('chat_edit', { p_message: id, p_body: body }),
    remove: (id) => rpc('chat_delete', { p_message: id }),
    mark: (conv, read, delivered) => rpc('chat_mark', { p_conv: conv, p_read: read ?? null, p_delivered: delivered ?? null }),
    markAllDelivered: () => rpc('chat_mark_all_delivered'),
    // Android fon bildirishnomalari
    pushRegister: (device, secret, platform, version) => rpc('push_register', { p_device: device, p_secret: secret, p_platform: platform, p_version: version }),
    pushUnregister: (device) => rpc('push_unregister', { p_device: device }),
    // ega paneli (server har birida egalikni tekshiradi)
    admin: {
      stats: () => rpc('admin_stats'),
      activity: (o = {}) => rpc('admin_activity', { p_user: o.user ?? null, p_kind: o.kind ?? null, p_before: o.before ?? null, p_limit: o.limit ?? 50 }),
      players: (q, filter, offset) => rpc('admin_players', { p_q: q || null, p_filter: filter || 'all', p_limit: 30, p_offset: offset || 0 }),
      player: (id) => rpc('admin_player', { p_user: id }),
      block: (id, reason, minutes, scope) => rpc('admin_block', { p_user: id, p_reason: reason, p_minutes: minutes ?? null, p_scope: scope }),
      unblock: (id, note) => rpc('admin_unblock', { p_user: id, p_note: note ?? null }),
      notify: (target, user, title, body, kind) => rpc('admin_notify', { p_target: target, p_user: user ?? null, p_title: title, p_body: body, p_kind: kind || 'admin' }),
      notifications: () => rpc('admin_notifications', { p_limit: 50 }),
      reports: (status) => rpc('admin_reports', { p_status: status || 'open', p_limit: 100 }),
      report: (id) => rpc('admin_report', { p_id: id }),
      resolve: (id, o) => rpc('admin_resolve_report', { p_id: id, p_status: o.status, p_note: o.note ?? null, p_ban_minutes: o.banMinutes ?? null, p_ban_scope: o.banScope ?? null, p_delete_message: !!o.deleteMessage }),
      deleteMessage: (id, reason) => rpc('admin_delete_message', { p_message: id, p_reason: reason }),
      chatOverview: () => rpc('admin_chat_overview'),
      groups: (q) => rpc('admin_groups', { p_q: q || null, p_limit: 100 }),
      group: (id) => rpc('admin_group', { p_id: id }),
      groupSet: (id, o) => rpc('admin_group_set', { p_id: id, p_locked: o.locked ?? null, p_title: o.title ?? null, p_delete: !!o.del, p_reason: o.reason ?? null }),
      groupKick: (id, user, reason) => rpc('admin_group_kick', { p_id: id, p_user: user, p_reason: reason ?? null }),
      openConversation: (conv, basis, reason, report) => rpc('admin_open_conversation', { p_conv: conv, p_basis: basis, p_reason: reason, p_report: report ?? null }),
      conversationMessages: (conv, before) => rpc('admin_conversation_messages', { p_conv: conv, p_before: before ?? null, p_limit: 50 }),
      accessLog: () => rpc('admin_access_log', { p_limit: 100 }),
      errors: () => rpc('admin_errors', { p_limit: 50 }),
      server: () => rpc('admin_server'),
    },
  };
}
