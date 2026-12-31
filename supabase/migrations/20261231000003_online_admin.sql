-- TOSHKENT RUNNER — online tizim, 3-qism: EGA PANELI funksiyalari.
-- Har bir funksiya boshida private.admin_id(): server egani (Google + email), MFA (aal2), oxirgi 12 soatdagi TOTP kodini
-- va sessiya bekor qilinmaganini tekshiradi. Rad etilsa {"_denied": sabab} qaytadi va urinish security_events ga yoziladi.
-- Ma'lumotni o'zgartiradigan har bir amal admin_audit jurnaliga yoziladi.
-- Statistikalar faqat haqiqiy jadvallardan hisoblanadi.

create or replace function private.ban_json(b public.bans) returns jsonb
language sql stable set search_path = '' as $$
  select case when b.id is null then null else jsonb_build_object('id', b.id, 'scope', b.scope, 'reason', b.reason, 'until', b.until, 'auto', b.auto,
    'since', b.created_at, 'lifted_at', b.lifted_at, 'lift_note', b.lift_note) end
$$;

-- ---------------------------------------------------------------- umumiy statistika

create or replace function public.admin_stats() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_stats'); t0 timestamptz := private.today_start();
begin
  if a is null then return private.denied(); end if;
  return jsonb_build_object(
    'total_players', (select count(*) from public.profiles),
    'guests', (select count(*) from public.profiles p join auth.users u on u.id = p.id where u.is_anonymous),
    'friendships', (select count(*) from public.friendships where status = 'accepted'),
    'calls_today', (select count(*) from public.calls where created_at >= t0),
    'security_24h', (select coalesce(sum(hits), 0) from public.security_events where last_at > now() - interval '24 hours'),
    'admin_denied_24h', (select coalesce(sum(hits), 0) from public.security_events where kind = 'admin_denied' and last_at > now() - interval '24 hours'),
    'online_now', (select count(*) from public.profiles where last_seen_at > now() - interval '2 minutes'),
    'active_today', (select count(*) from public.profiles where last_seen_at >= t0),
    'new_today', (select count(*) from public.profiles where created_at >= t0),
    'new_7d', (select count(*) from public.profiles where created_at >= now() - interval '7 days'),
    'push_subscribers', (select count(distinct user_id) from private.push_devices where enabled and coalesce(last_poll_at, created_at) > now() - interval '7 days'),
    'banned_now', (select count(distinct user_id) from public.bans where lifted_at is null and (until is null or until > now())),
    'reports_open', (select count(*) from public.reports where status = 'open'),
    'messages_today', (select count(*) from public.messages where created_at >= t0 and kind <> 'system'),
    'messages_total', (select count(*) from public.messages where kind <> 'system'),
    'directs', (select count(*) from public.conversations where deleted_at is null and kind = 'direct'),
    'groups', (select count(*) from public.conversations where deleted_at is null and kind = 'group'),
    'runs_today', (select count(*) from public.activity where kind = 'run' and created_at >= t0),
    'runs_total', (select coalesce(sum(runs), 0) from public.game_stats),
    'errors_24h', (select count(*) from public.error_logs where created_at > now() - interval '24 hours'),
    'versions', (select coalesce(jsonb_agg(jsonb_build_object('version', v, 'platform', pl, 'players', n) order by n desc), '[]'::jsonb) from (
       select coalesce(last_version, '—') as v, coalesce(last_platform, '—') as pl, count(*) as n from public.profiles
       where last_seen_at > now() - interval '7 days' group by 1, 2) s),
    'daily', (select jsonb_agg(jsonb_build_object('day', s.d::date,
       'active', (select count(distinct x.user_id) from public.activity x where x.created_at >= s.d0 and x.created_at < s.d0 + interval '1 day' and x.kind in ('session', 'run', 'signup')),
       'new', (select count(*) from public.profiles p where p.created_at >= s.d0 and p.created_at < s.d0 + interval '1 day'),
       'messages', (select count(*) from public.messages m where m.created_at >= s.d0 and m.created_at < s.d0 + interval '1 day' and m.kind <> 'system')) order by s.d)
       from (select gs as d, gs at time zone 'Asia/Tashkent' as d0
             from generate_series((now() at time zone 'Asia/Tashkent')::date - 13, (now() at time zone 'Asia/Tashkent')::date, interval '1 day') gs) s),
    'server_time', now(), 'today_start', t0);
end $$;

create or replace function public.admin_activity(p_user uuid default null, p_kind text default null, p_before bigint default null, p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_activity');
begin
  if a is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(x order by x.id desc) from (
    select ac.id, ac.user_id, p.nickname, p.player_code as code, ac.kind, ac.meta, ac.created_at
    from public.activity ac left join public.profiles p on p.id = ac.user_id
    where (p_user is null or ac.user_id = p_user) and (p_kind is null or ac.kind = p_kind) and (p_before is null or ac.id < p_before)
    order by ac.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- o'yinchilar

create or replace function public.admin_players(p_q text default null, p_filter text default 'all', p_limit integer default 30, p_offset integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_players'); q text := nullif(btrim(coalesce(p_q, '')), ''); t0 timestamptz := private.today_start(); lim integer := least(greatest(coalesce(p_limit, 30), 1), 100);
begin
  if a is null then return private.denied(); end if;
  return (with base as (
    select p.*, u.email, private.google_avatar(p.id) as g_avatar, u.last_sign_in_at, coalesce(u.is_anonymous, false) as guest, b.id as ban_id, b.scope as ban_scope, b.until as ban_until, b.reason as ban_reason,
      s.runs, s.best_distance,
      (select count(*) from public.reports r where r.target_user = p.id and r.status = 'open') as open_reports
    from public.profiles p
    join auth.users u on u.id = p.id
    left join lateral private.ban_of(p.id) b on true
    left join public.game_stats s on s.user_id = p.id
    where (q is null
        or (q ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and p.id = q::uuid)
        or lower(u.email) like '%' || lower(q) || '%'
        or upper(p.player_code) = upper(q)
        or lower(p.nickname) like '%' || lower(q) || '%'
        or p.nick_key like '%' || private.nick_key(q) || '%')
      and case coalesce(p_filter, 'all')
        when 'online' then p.last_seen_at > now() - interval '2 minutes'
        when 'today' then p.last_seen_at >= t0
        when 'new' then p.created_at >= now() - interval '7 days'
        when 'banned' then b.id is not null
        when 'reported' then exists (select 1 from public.reports r where r.target_user = p.id and r.status = 'open')
        when 'guests' then coalesce(u.is_anonymous, false)
        when 'google' then not coalesce(u.is_anonymous, false)
        else true end)
  select jsonb_build_object('total', (select count(*) from base),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'email', x.email, 'nickname', x.nickname, 'code', x.player_code,
        'avatar', coalesce(x.avatar_url, x.g_avatar), 'created_at', x.created_at, 'last_seen_at', x.last_seen_at,
        'online', x.last_seen_at > now() - interval '2 minutes', 'version', x.last_version, 'platform', x.last_platform, 'age_group', x.age_group,
        'ban', case when x.ban_id is null then null else jsonb_build_object('scope', x.ban_scope, 'until', x.ban_until, 'reason', x.ban_reason) end,
        'runs', coalesce(x.runs, 0), 'best_distance', coalesce(x.best_distance, 0), 'open_reports', x.open_reports,
        'guest', x.guest, 'owner', x.is_owner) order by x.last_seen_at desc)
      from (select * from base order by last_seen_at desc limit lim offset greatest(coalesce(p_offset, 0), 0)) x), '[]'::jsonb)));
end $$;

create or replace function public.admin_player(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_player'); p public.profiles; u auth.users; s public.game_stats;
begin
  if a is null then return private.denied(); end if;
  select * into p from public.profiles where id = p_user;
  select * into u from auth.users where id = p_user;
  if p.id is null or u.id is null then raise exception 'not_found'; end if;
  select * into s from public.game_stats where user_id = p_user;
  perform private.audit('view_player', p_user);
  return jsonb_build_object(
    'id', p.id, 'email', u.email, 'google_name', u.raw_user_meta_data ->> 'full_name', 'google_avatar', private.google_avatar(p_user),
    'guest', coalesce(u.is_anonymous, false),
    'providers', u.raw_app_meta_data -> 'providers', 'last_sign_in_at', u.last_sign_in_at,
    'nickname', p.nickname, 'code', p.player_code, 'avatar', p.avatar_url, 'avatar_kind', p.avatar_kind, 'age_group', p.age_group,
    'dm_policy', p.dm_policy, 'show_online', p.show_online, 'created_at', p.created_at, 'last_seen_at', p.last_seen_at,
    'online', p.last_seen_at > now() - interval '2 minutes', 'version', p.last_version, 'platform', p.last_platform,
    'is_owner', private.is_owner(p_user),
    'ban', private.ban_json(private.ban_of(p_user)),
    'bans', coalesce((select jsonb_agg(private.ban_json(b) order by b.id desc) from public.bans b where b.user_id = p_user), '[]'::jsonb),
    'stats', case when s.user_id is null then null else jsonb_build_object('runs', s.runs, 'best_distance', s.best_distance, 'best_score', s.best_score,
      'total_distance', s.total_distance, 'total_coins', s.total_coins, 'play_seconds', s.play_seconds, 'max_region', s.max_region,
      'imported', s.imported, 'last_run_at', s.last_run_at) end,
    'counts', jsonb_build_object(
      'messages', (select count(*) from public.messages where sender_id = p_user and kind <> 'system'),
      'messages_7d', (select count(*) from public.messages where sender_id = p_user and kind <> 'system' and created_at > now() - interval '7 days'),
      'flagged_7d', (select count(*) from public.messages where sender_id = p_user and flagged and created_at > now() - interval '7 days'),
      'conversations', (select count(*) from public.conversation_members where user_id = p_user and state = 'active'),
      'reports_against', (select count(*) from public.reports where target_user = p_user),
      'reports_open', (select count(*) from public.reports where target_user = p_user and status = 'open'),
      'reports_made', (select count(*) from public.reports where reporter_id = p_user),
      'blocked_by', (select count(*) from public.user_blocks where blocked = p_user),
      'devices', (select count(*) from private.push_devices where user_id = p_user and enabled),
      'friends', (select count(*) from public.friendships f where (f.user_a = p_user or f.user_b = p_user) and f.status = 'accepted'),
      'calls_7d', (select count(*) from public.calls c where p_user in (c.caller, c.callee) and c.created_at > now() - interval '7 days'),
      'security_events', (select coalesce(sum(hits), 0) from public.security_events e where e.user_id = p_user)),
    'activity', public.admin_activity(p_user, null, null, 60),
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'action', e.action, 'hits', e.hits, 'last_at', e.last_at, 'ip', e.ip) order by e.last_at desc)
      from (select * from public.security_events where user_id = p_user order by last_at desc limit 20) e), '[]'::jsonb));
end $$;

create or replace function public.admin_block(p_user uuid, p_reason text, p_minutes integer default null, p_scope text default 'all') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_block'); r text := btrim(coalesce(p_reason, '')); b public.bans; until_ts timestamptz;
begin
  if a is null then return private.denied(); end if;
  if p_user = a or exists (select 1 from auth.users where id = p_user and lower(email) = private.owner_email()) then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  if char_length(r) < 3 or char_length(r) > 500 then raise exception 'reason_required'; end if;
  if p_scope not in ('all', 'chat') then raise exception 'bad_value'; end if;
  if p_minutes is not null and (p_minutes < 1 or p_minutes > 525600 * 5) then raise exception 'bad_value'; end if;
  until_ts := case when p_minutes is null or p_minutes = 0 then null else now() + make_interval(mins => p_minutes) end;
  -- avvalgi faol bloklar yangisi bilan almashadi
  update public.bans set lifted_at = now(), lifted_by = a, lift_note = 'yangi blok bilan almashtirildi'
  where user_id = p_user and lifted_at is null and (until is null or until > now());
  insert into public.bans (user_id, scope, reason, until, created_by) values (p_user, p_scope, r, until_ts, a) returning * into b;
  insert into public.activity (user_id, kind, meta) values (p_user, 'banned', jsonb_build_object('scope', p_scope, 'until', until_ts, 'reason', r, 'by', a));
  perform private.audit('block', p_user, p_scope, jsonb_build_object('reason', r, 'until', until_ts, 'minutes', p_minutes));
  insert into public.user_notifications (user_id, kind, title, body, data)
  values (p_user, 'moderation', case when p_scope = 'chat' then 'Chat cheklandi' else 'Akkaunt bloklandi' end,
    'Sabab: ' || r || case when until_ts is null then '. Muddati: cheksiz.' else '. Tugash vaqti: ' || to_char(until_ts at time zone 'Asia/Tashkent', 'DD.MM.YYYY HH24:MI') || ' (Toshkent).' end,
    jsonb_build_object('scope', p_scope, 'until', until_ts));
  return private.ban_json(b);
end $$;

create or replace function public.admin_unblock(p_user uuid, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_unblock'); n integer;
begin
  if a is null then return private.denied(); end if;
  update public.bans set lifted_at = now(), lifted_by = a, lift_note = left(nullif(btrim(coalesce(p_note, '')), ''), 300)
  where user_id = p_user and lifted_at is null and (until is null or until > now());
  get diagnostics n = row_count;
  if n > 0 then
    insert into public.activity (user_id, kind, meta) values (p_user, 'unbanned', jsonb_build_object('by', a, 'note', left(p_note, 300)));
    insert into public.user_notifications (user_id, kind, title, body) values (p_user, 'moderation', 'Blok olib tashlandi', 'Akkauntingiz yana to''liq ishlaydi.');
  end if;
  perform private.audit('unblock', p_user, null, jsonb_build_object('note', left(p_note, 300), 'lifted', n));
  return jsonb_build_object('lifted', n);
end $$;

-- ---------------------------------------------------------------- bildirishnomalar

create or replace function public.admin_notify(p_target text, p_user uuid, p_title text, p_body text, p_kind text default 'admin') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_notify'); t text := btrim(coalesce(p_title, '')); bd text := btrim(coalesce(p_body, '')); nid bigint; n integer;
begin
  if a is null then return private.denied(); end if;
  if p_target not in ('all', 'user') or p_kind not in ('admin', 'announcement') then raise exception 'bad_value'; end if;
  if char_length(t) < 1 or char_length(t) > 80 or char_length(bd) < 1 or char_length(bd) > 1000 then raise exception 'bad_value'; end if;
  if p_target = 'user' and not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  if (select count(*) from public.notifications where created_by = a and created_at > now() - interval '1 minute') >= 10 then raise exception 'rate_limit'; end if;
  insert into public.notifications (target, target_user, kind, title, body, created_by)
  values (p_target, case when p_target = 'user' then p_user end, case when p_target = 'user' then 'admin' else p_kind end, t, bd, a) returning id into nid;
  insert into public.user_notifications (user_id, notification_id, kind, title, body)
  select p.id, nid, case when p_target = 'user' then 'admin' else p_kind end, t, bd from public.profiles p
  where p_target = 'all' or p.id = p_user;
  get diagnostics n = row_count;
  update public.notifications set recipients = n where id = nid;
  insert into public.activity (user_id, kind, meta) values (a, 'notify', jsonb_build_object('id', nid, 'target', p_target, 'user', p_user, 'recipients', n));
  perform private.audit('notify', case when p_target = 'user' then p_user end, p_target, jsonb_build_object('id', nid, 'title', t, 'kind', p_kind, 'recipients', n));
  return jsonb_build_object('id', nid, 'recipients', n);
end $$;

create or replace function public.admin_notifications(p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_notifications');
begin
  if a is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(x order by x.id desc) from (
    select n.id, n.target, n.target_user, p.nickname as target_nick, n.kind, n.title, n.body, n.recipients, n.created_at,
      (select count(*) from public.user_notifications un where un.notification_id = n.id and un.read_at is not null) as read
    from public.notifications n left join public.profiles p on p.id = n.target_user
    order by n.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- shikoyatlar va moderatsiya

create or replace function public.admin_reports(p_status text default 'open', p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_reports');
begin
  if a is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(x order by x.id desc) from (
    select r.id, r.status, r.reason, r.details, r.created_at, r.resolved_at, r.action, r.conversation_id, r.message_id,
      r.reporter_id, rp.nickname as reporter_nick, r.target_user, tp.nickname as target_nick, tp.player_code as target_code,
      (select e from jsonb_array_elements(r.evidence) e where (e ->> 'reported')::boolean limit 1) as reported_message,
      jsonb_array_length(r.evidence) as evidence_count,
      (select count(*) from public.reports r2 where r2.target_user = r.target_user and r2.status = 'open') as target_open
    from public.reports r left join public.profiles rp on rp.id = r.reporter_id left join public.profiles tp on tp.id = r.target_user
    where p_status is null or p_status = 'all' or r.status = p_status
    order by r.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x), '[]'::jsonb);
end $$;

create or replace function public.admin_report(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_report'); r public.reports;
begin
  if a is null then return private.denied(); end if;
  select * into r from public.reports where id = p_id;
  if r.id is null then raise exception 'not_found'; end if;
  return jsonb_build_object('id', r.id, 'status', r.status, 'reason', r.reason, 'details', r.details, 'evidence', r.evidence,
    'created_at', r.created_at, 'resolved_at', r.resolved_at, 'action', r.action, 'resolution', r.resolution,
    'conversation_id', r.conversation_id, 'message_id', r.message_id,
    'conversation_kind', (select kind from public.conversations where id = r.conversation_id),
    -- profil shikoyatida: shikoyatchi va ayblanuvchi o'rtasidagi shaxsiy suhbat (bo'lsa)
    'direct_id', case when r.conversation_id is null and r.reporter_id is not null and r.target_user is not null then
      (select c.id from public.conversations c where c.deleted_at is null
         and c.direct_key = least(r.reporter_id::text, r.target_user::text) || ':' || greatest(r.reporter_id::text, r.target_user::text)) end,
    'reporter', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'code', p.player_code) from public.profiles p where p.id = r.reporter_id),
    'target', (select jsonb_build_object('id', p.id, 'nickname', p.nickname, 'code', p.player_code, 'age_group', p.age_group,
        'ban', private.ban_json(private.ban_of(p.id)),
        'reports_total', (select count(*) from public.reports x where x.target_user = p.id),
        'reports_open', (select count(*) from public.reports x where x.target_user = p.id and x.status = 'open'))
      from public.profiles p where p.id = r.target_user));
end $$;

create or replace function public.admin_resolve_report(p_id bigint, p_status text, p_note text default null, p_ban_minutes integer default null,
  p_ban_scope text default null, p_delete_message boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_resolve_report'); r public.reports; act text := '';
begin
  if a is null then return private.denied(); end if;
  if p_status not in ('resolved', 'rejected') then raise exception 'bad_value'; end if;
  select * into r from public.reports where id = p_id;
  if r.id is null then raise exception 'not_found'; end if;
  if p_delete_message and r.message_id is not null then
    update public.messages set deleted_at = now(), body = null, media_path = null, media_meta = null where id = r.message_id and deleted_at is null;
    act := act || 'message_deleted ';
  end if;
  if p_ban_scope is not null and r.target_user is not null then
    perform public.admin_block(r.target_user, coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Shikoyat #' || p_id), p_ban_minutes, p_ban_scope);
    act := act || 'banned:' || p_ban_scope || ' ';
  end if;
  update public.reports set status = p_status, action = nullif(btrim(act), ''), resolution = left(p_note, 500), resolved_at = now(), resolved_by = a where id = p_id;
  -- bir xil odam haqidagi, shu xabarga oid boshqa ochiq shikoyatlar ham yopiladi
  if r.message_id is not null then
    update public.reports set status = p_status, action = 'duplicate_of:' || p_id, resolved_at = now(), resolved_by = a
    where message_id = r.message_id and status = 'open' and id <> p_id;
  end if;
  insert into public.activity (user_id, kind, meta) values (r.target_user, 'report_resolved', jsonb_build_object('report', p_id, 'status', p_status, 'action', act, 'by', a));
  if r.reporter_id is not null then
    insert into public.user_notifications (user_id, kind, title, body, data)
    values (r.reporter_id, 'moderation', 'Shikoyatingiz ko''rib chiqildi', 'Rahmat! Moderator shikoyatingizni ko''rib chiqdi.', jsonb_build_object('report', p_id));
  end if;
  perform private.audit('report_' || p_status, r.target_user, 'report:' || p_id, jsonb_build_object('action', act, 'note', left(p_note, 300)));
  return jsonb_build_object('ok', true, 'action', nullif(btrim(act), ''));
end $$;

/** Shikoyat dalilidagi yoki ruxsat olingan suhbatdagi xabarni o'chirish */
create or replace function public.admin_delete_message(p_message bigint, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_delete_message'); m public.messages;
begin
  if a is null then return private.denied(); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required'; end if;
  select * into m from public.messages where id = p_message;
  if m.id is null then raise exception 'not_found'; end if;
  if not exists (select 1 from public.reports r where r.evidence @> jsonb_build_array(jsonb_build_object('id', p_message)))
     and not exists (select 1 from public.moderation_access x where x.conversation_id = m.conversation_id and x.admin_id = a and x.expires_at > now()) then
    raise exception 'access_required';
  end if;
  update public.messages set deleted_at = now(), body = null, media_path = null, media_meta = null where id = p_message;
  insert into public.activity (user_id, kind, meta) values (m.sender_id, 'message_removed', jsonb_build_object('message', p_message, 'reason', left(p_reason, 300), 'by', a));
  perform private.audit('delete_message', m.sender_id, 'message:' || p_message, jsonb_build_object('reason', left(p_reason, 300), 'conv', m.conversation_id));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_chat_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_chat_overview');
begin
  if a is null then return private.denied(); end if;
  return jsonb_build_object(
    'flagged_24h', (select count(*) from public.messages where flagged and created_at > now() - interval '24 hours'),
    'flagged_7d', (select count(*) from public.messages where flagged and created_at > now() - interval '7 days'),
    'messages_7d', (select count(*) from public.messages where kind <> 'system' and created_at > now() - interval '7 days'),
    'media_7d', (select count(*) from public.messages where kind in ('image', 'video', 'voice') and created_at > now() - interval '7 days'),
    'pending_requests', (select count(*) from public.conversation_members m join public.conversations c on c.id = m.conversation_id where m.state = 'pending' and c.kind = 'direct' and c.deleted_at is null),
    'auto_bans_7d', (select count(*) from public.bans where auto and created_at > now() - interval '7 days'),
    'reports_by_reason', (select coalesce(jsonb_object_agg(reason, n), '{}'::jsonb) from (select reason, count(*) as n from public.reports where status = 'open' group by reason) s),
    'top_groups', (select coalesce(jsonb_agg(x order by x.n desc), '[]'::jsonb) from (
       select c.id, c.title, c.locked, count(m.id) as n from public.conversations c join public.messages m on m.conversation_id = c.id and m.created_at > now() - interval '7 days'
       where c.kind = 'group' and c.deleted_at is null group by c.id order by count(m.id) desc limit 5) x));
end $$;

-- ---------------------------------------------------------------- guruhlar

create or replace function public.admin_groups(p_q text default null, p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_groups'); q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  if a is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(x order by x.last_message_at desc nulls last) from (
    select c.id, c.title, c.locked, c.created_at, c.last_message_at, c.deleted_at,
      (select p.nickname from public.conversation_members m join public.profiles p on p.id = m.user_id where m.conversation_id = c.id and m.role = 'owner' and m.state = 'active' limit 1) as owner_nick,
      (select count(*) from public.conversation_members m where m.conversation_id = c.id and m.state = 'active') as members,
      (select count(*) from public.messages m where m.conversation_id = c.id and m.kind <> 'system') as messages,
      (select count(*) from public.reports r where r.conversation_id = c.id and r.status = 'open') as open_reports
    from public.conversations c
    where c.kind = 'group' and (q is null or lower(c.title) like '%' || lower(q) || '%' or c.id::text = q)
    order by c.last_message_at desc nulls last limit least(greatest(coalesce(p_limit, 50), 1), 200)) x), '[]'::jsonb);
end $$;

create or replace function public.admin_group(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_group'); c public.conversations;
begin
  if a is null then return private.denied(); end if;
  select * into c from public.conversations where id = p_id and kind = 'group';
  if c.id is null then raise exception 'not_found'; end if;
  return jsonb_build_object('id', c.id, 'title', c.title, 'locked', c.locked, 'created_at', c.created_at, 'deleted_at', c.deleted_at, 'last_message_at', c.last_message_at,
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'code', p.player_code, 'role', m.role, 'state', m.state, 'joined_at', m.joined_at)
       order by (m.role = 'owner') desc, (m.role = 'admin') desc, m.joined_at)
      from public.conversation_members m join public.profiles p on p.id = m.user_id where m.conversation_id = p_id), '[]'::jsonb));
end $$;

create or replace function public.admin_group_set(p_id uuid, p_locked boolean default null, p_title text default null, p_delete boolean default false, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_group_set'); t text;
begin
  if a is null then return private.denied(); end if;
  if not exists (select 1 from public.conversations where id = p_id and kind = 'group') then raise exception 'not_found'; end if;
  if p_delete then
    if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required'; end if;
    update public.conversations set deleted_at = now() where id = p_id and deleted_at is null;
  end if;
  if p_locked is not null then
    update public.conversations set locked = p_locked where id = p_id;
    perform private.sys_message(p_id, null, case when p_locked then 'locked_by_moderator' else 'unlocked_by_moderator' end);
  end if;
  if p_title is not null then
    t := private.check_title(p_title);
    update public.conversations set title = t where id = p_id;
    perform private.sys_message(p_id, null, 'renamed_by_moderator:' || t);
  end if;
  insert into public.activity (user_id, kind, meta) values (a, 'group_moderated', jsonb_build_object('group', p_id, 'locked', p_locked, 'title', p_title, 'delete', p_delete, 'reason', left(p_reason, 300)));
  perform private.audit('group_set', null, 'group:' || p_id, jsonb_build_object('locked', p_locked, 'title', p_title, 'delete', p_delete, 'reason', left(p_reason, 300)));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_group_kick(p_id uuid, p_user uuid, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_group_kick'); r text;
begin
  if a is null then return private.denied(); end if;
  select role into r from public.conversation_members where conversation_id = p_id and user_id = p_user and state in ('active', 'pending');
  if r is null then raise exception 'not_found'; end if;
  update public.conversation_members set state = 'removed', role = 'member' where conversation_id = p_id and user_id = p_user;
  if r = 'owner' then
    update public.conversation_members set role = 'owner' where conversation_id = p_id and user_id = (
      select user_id from public.conversation_members where conversation_id = p_id and state = 'active' order by (role = 'admin') desc, joined_at limit 1);
  end if;
  perform private.sys_message(p_id, null, 'removed_by_moderator:' || p_user::text);
  insert into public.activity (user_id, kind, meta) values (p_user, 'group_kicked', jsonb_build_object('group', p_id, 'reason', left(p_reason, 300), 'by', a));
  perform private.audit('group_kick', p_user, 'group:' || p_id, jsonb_build_object('reason', left(p_reason, 300)));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- shaxsiy yozishmaga moderatsiya kirishi (sabab bilan, 30 daqiqa, jurnalga yoziladi)

create or replace function public.admin_open_conversation(p_conv uuid, p_basis text, p_reason text, p_report bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_open_conversation'); r text := btrim(coalesce(p_reason, '')); c public.conversations; acc public.moderation_access;
begin
  if a is null then return private.denied(); end if;
  if p_basis not in ('report', 'safety', 'legal') then raise exception 'bad_value'; end if;
  if char_length(r) < 10 then raise exception 'reason_required'; end if;
  select * into c from public.conversations where id = p_conv;
  if c.id is null then raise exception 'not_found'; end if;
  -- shikoyat asosida faqat shikoyat qilingan suhbat ochiladi; profil shikoyatida — shikoyatchi va shikoyat qilingan o'rtasidagi shaxsiy suhbat.
  -- boshqa suhbatlar uchun alohida "xavfsizlik" yoki "qonuniy" asos va sabab kerak (hammasi jurnalga yoziladi).
  if p_basis = 'report' and not exists (
      select 1 from public.reports x where x.id = p_report and (x.conversation_id = p_conv
        or (x.conversation_id is null and c.kind = 'direct' and c.direct_key = least(x.reporter_id::text, x.target_user::text) || ':' || greatest(x.reporter_id::text, x.target_user::text)))) then
    raise exception 'report_required';
  end if;
  insert into public.moderation_access (admin_id, conversation_id, report_id, basis, reason, expires_at)
  values (a, p_conv, case when p_basis = 'report' then p_report end, p_basis, r, now() + interval '30 minutes') returning * into acc;
  insert into public.activity (user_id, kind, meta) values (a, 'moderation_access', jsonb_build_object('access', acc.id, 'conv', p_conv, 'basis', p_basis, 'report', p_report));
  perform private.audit('open_conversation', null, 'conv:' || p_conv, jsonb_build_object('basis', p_basis, 'reason', r, 'report', p_report, 'access', acc.id));
  return jsonb_build_object('access', acc.id, 'expires_at', acc.expires_at, 'kind', c.kind, 'title', c.title, 'locked', c.locked,
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'code', p.player_code, 'role', m.role, 'state', m.state))
      from public.conversation_members m join public.profiles p on p.id = m.user_id where m.conversation_id = p_conv), '[]'::jsonb));
end $$;

create or replace function public.admin_conversation_messages(p_conv uuid, p_before bigint default null, p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_conversation_messages'); acc public.moderation_access; items jsonb; n integer;
begin
  if a is null then return private.denied(); end if;
  select * into acc from public.moderation_access where conversation_id = p_conv and admin_id = a and expires_at > now() order by expires_at desc limit 1;
  if acc.id is null then raise exception 'access_required'; end if;
  select coalesce(jsonb_agg(private.msg_json(m) order by m.id), '[]'::jsonb), count(*) into items, n from public.messages m
  where m.id in (select id from public.messages where conversation_id = p_conv and (p_before is null or id < p_before) order by id desc
                 limit least(greatest(coalesce(p_limit, 50), 1), 100));
  update public.moderation_access set messages_viewed = messages_viewed + n where id = acc.id;
  return jsonb_build_object('expires_at', acc.expires_at, 'items', items);
end $$;

create or replace function public.admin_access_log(p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_access_log');
begin
  if a is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(x order by x.id desc) from (
    select ma.id, u.email as admin_email, ma.conversation_id, c.kind, c.title, ma.basis, ma.reason, ma.report_id, ma.created_at, ma.expires_at, ma.messages_viewed,
      (select string_agg(p.nickname, ', ') from public.conversation_members m join public.profiles p on p.id = m.user_id where m.conversation_id = ma.conversation_id) as members
    from public.moderation_access ma join auth.users u on u.id = ma.admin_id left join public.conversations c on c.id = ma.conversation_id
    order by ma.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- xatolar va server holati

create or replace function public.admin_errors(p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_errors');
begin
  if a is null then return private.denied(); end if;
  return jsonb_build_object(
    'groups', coalesce((select jsonb_agg(x order by x.last desc) from (
      select left(message, 200) as message, count(*) as n, max(created_at) as last, count(distinct user_id) as users,
        array_agg(distinct coalesce(version, '—')) as versions, array_agg(distinct coalesce(platform, '—')) as platforms
      from public.error_logs where created_at > now() - interval '7 days' group by left(message, 200) order by max(created_at) desc limit 30) x), '[]'::jsonb),
    'latest', coalesce((select jsonb_agg(x order by x.id desc) from (
      select e.id, e.message, left(e.stack, 1500) as stack, e.version, e.platform, e.created_at, p.nickname
      from public.error_logs e left join public.profiles p on p.id = e.user_id order by e.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x), '[]'::jsonb));
end $$;

create or replace function public.admin_server() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_server');
begin
  if a is null then return private.denied(); end if;
  return jsonb_build_object(
    'db_time', now(), 'db_size', pg_database_size(current_database()), 'pg_version', current_setting('server_version'),
    'started_at', pg_postmaster_start_time(),
    'connections', (select count(*) from pg_stat_activity where datname = current_database()),
    'auth_users', (select count(*) from auth.users),
    'storage', coalesce((select jsonb_agg(jsonb_build_object('bucket', bucket_id, 'files', n, 'bytes', bytes)) from (
       select bucket_id, count(*) as n, coalesce(sum((metadata ->> 'size')::bigint), 0) as bytes from storage.objects
       where bucket_id in ('chat-media', 'avatars') group by bucket_id) s), '[]'::jsonb),
    'tables', (select jsonb_object_agg(relname, jsonb_build_object('rows', n_live_tup, 'bytes', pg_total_relation_size(relid)))
       from pg_stat_user_tables where schemaname = 'public'),
    'realtime_tables', (select coalesce(jsonb_agg(tablename), '[]'::jsonb) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'),
    'last_error_at', (select max(created_at) from public.error_logs));
end $$;

-- ---------------------------------------------------------------- ega paneli: holat, xavfsizlik, sessiyalar, realtime

/** Panel holati (darvoza emas): egaga MFA va sessiya holatini ko'rsatadi; boshqalarga faqat {"owner": false} */
create or replace function public.admin_status() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_user(); j jsonb := auth.jwt(); sid uuid; sess boolean;
begin
  if not private.is_owner(u) then
    perform private.security_event('admin_probe', 'admin_status');
    return jsonb_build_object('owner', false);
  end if;
  begin sid := nullif(j ->> 'session_id', '')::uuid; exception when others then sid := null; end;
  sess := sid is not null and exists (select 1 from auth.sessions s where s.id = sid and s.user_id = u and (s.not_after is null or s.not_after > now()));
  return jsonb_build_object('owner', true, 'aal', coalesce(j ->> 'aal', 'aal1'), 'totp_fresh', private.totp_fresh(), 'session_ok', sess,
    'factors', (select count(*) from auth.mfa_factors f where f.user_id = u and f.factor_type = 'totp' and f.status = 'verified'),
    'ready', coalesce(j ->> 'aal', 'aal1') = 'aal2' and private.totp_fresh() and sess);
end $$;

/** Xavfsizlik: hodisalar, ega harakatlari, ega sessiyalari, MFA omillari, Supabase Auth jurnali (ega akkaunti) */
create or replace function public.admin_security(p_limit integer default 100) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_security'); lim integer := least(greatest(coalesce(p_limit, 100), 1), 300); sid uuid;
begin
  if a is null then return private.denied(); end if;
  begin sid := nullif(auth.jwt() ->> 'session_id', '')::uuid; exception when others then sid := null; end;
  return jsonb_build_object(
    'events', coalesce((select jsonb_agg(x order by x.last_at desc) from (
        select e.id, e.kind, e.action, e.hits, e.ip, e.ua, e.detail, e.created_at, e.last_at, e.user_id, p.nickname
        from public.security_events e left join public.profiles p on p.id = e.user_id
        order by e.last_at desc limit lim) x), '[]'::jsonb),
    'audit', coalesce((select jsonb_agg(x order by x.id desc) from (
        select l.id, l.action, l.target_user, tp.nickname as target_nick, l.target, l.detail, l.ip, l.ua, l.created_at
        from public.admin_audit l left join public.profiles tp on tp.id = l.target_user
        order by l.id desc limit lim) x), '[]'::jsonb),
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'created_at', s.created_at, 'refreshed_at', coalesce(s.refreshed_at, s.updated_at),
        'aal', s.aal, 'ip', host(s.ip), 'ua', left(s.user_agent, 200), 'current', s.id = sid) order by coalesce(s.refreshed_at, s.updated_at, s.created_at) desc)
      from auth.sessions s where s.user_id = a), '[]'::jsonb),
    'factors', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.friendly_name, 'type', f.factor_type, 'status', f.status,
        'created_at', f.created_at, 'last_used', f.last_challenged_at) order by f.created_at)
      from auth.mfa_factors f where f.user_id = a), '[]'::jsonb),
    'auth_log', coalesce((select jsonb_agg(x order by x.created_at desc) from (
        select l.payload ->> 'action' as action, l.ip_address as ip, l.created_at
        from auth.audit_log_entries l where l.payload ->> 'actor_id' = a::text order by l.created_at desc limit 50) x), '[]'::jsonb),
    'counts', jsonb_build_object(
        'denied_24h', (select coalesce(sum(hits), 0) from public.security_events where kind = 'admin_denied' and last_at > now() - interval '1 day'),
        'events_24h', (select coalesce(sum(hits), 0) from public.security_events where last_at > now() - interval '1 day'),
        'impersonation_7d', (select count(*) from public.security_events where kind = 'owner_impersonation' and last_at > now() - interval '7 days'),
        'search_flood_24h', (select count(*) from public.security_events where kind = 'search_flood' and last_at > now() - interval '1 day')));
end $$;

/** Ega sessiyasini (boshqa qurilmadagi) bekor qilish: o'sha qurilmada ega funksiyalari darhol ishlamay qoladi */
create or replace function public.admin_session_revoke(p_session uuid default null, p_all_others boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_session_revoke'); sid uuid; n integer;
begin
  if a is null then return private.denied(); end if;
  sid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  if p_all_others then
    delete from auth.sessions where user_id = a and id <> sid;
  else
    if p_session is null or p_session = sid then raise exception 'bad_value'; end if;
    delete from auth.sessions where user_id = a and id = p_session;
  end if;
  get diagnostics n = row_count;
  perform private.audit('session_revoke', a, coalesce(p_session::text, 'others'), jsonb_build_object('count', n));
  return jsonb_build_object('revoked', n);
end $$;

/** Chat, qo'ng'iroq va realtime holati */
create or replace function public.admin_realtime() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_realtime'); t0 timestamptz := private.today_start();
begin
  if a is null then return private.denied(); end if;
  perform private.calls_sweep();
  return jsonb_build_object(
    'online_now', (select count(*) from public.profiles where last_seen_at > now() - interval '2 minutes'),
    'online_guests', (select count(*) from public.profiles p join auth.users u on u.id = p.id where u.is_anonymous and p.last_seen_at > now() - interval '2 minutes'),
    'active_chats_5m', (select count(distinct conversation_id) from public.messages where created_at > now() - interval '5 minutes' and kind <> 'system'),
    'messages_1m', (select count(*) from public.messages where created_at > now() - interval '1 minute' and kind <> 'system'),
    'messages_1h', (select count(*) from public.messages where created_at > now() - interval '1 hour' and kind <> 'system'),
    'calls_active', (select count(*) from public.calls where status = 'active'),
    'calls_ringing', (select count(*) from public.calls where status = 'ringing'),
    'calls_today', (select count(*) from public.calls where created_at >= t0),
    'calls_answered_today', (select count(*) from public.calls where created_at >= t0 and answered_at is not null),
    'calls_failed_today', (select count(*) from public.calls where created_at >= t0 and status = 'failed'),
    'avg_call_sec_today', (select coalesce(round(avg(extract(epoch from ended_at - answered_at))), 0) from public.calls
                           where created_at >= t0 and answered_at is not null and ended_at is not null),
    'turn', exists (select 1 from private.settings where key = 'turn' and value is not null),
    'publication', coalesce((select jsonb_agg(tablename::text order by tablename) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'), '[]'::jsonb),
    'push_devices_24h', (select count(*) from private.push_devices where last_poll_at > now() - interval '1 day'),
    'server_time', now());
end $$;
