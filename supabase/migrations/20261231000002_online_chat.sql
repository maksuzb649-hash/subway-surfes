-- TOSHKENT RUNNER — online tizim, 2-qism: chat (shaxsiy va guruh), shikoyatlar, moderatsiya jurnali,
-- fayl ombori va realtime ruxsatlari.
--
-- Voyaga yetmaganlar xavfsizligi:
--  * 13 yoshgacha bo'lganlarga chat yopiq; yosh guruhi tanlanmaguncha chat ishlamaydi.
--  * Notanish odamdan shaxsiy xabar "so'rov" bo'lib keladi: qabul qilinmaguncha yuboruvchi 3 tagacha faqat matn/stiker yuboradi.
--  * Guruhga qo'shish ham taklif: odam o'zi qabul qiladi.
--  * Telefon, email, havola, @nom va haqoratli so'zlar serverda yashiriladi; spam cheklovlari serverda.
--  * Shikoyatda xabarlar nusxasi (dalil) saqlanadi; ega shaxsiy yozishmani faqat sabab yozib, vaqtinchalik ruxsat bilan ko'radi.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'group')),
  title text check (title is null or char_length(title) between 1 and 40),
  direct_key text unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_id bigint,
  last_message_at timestamptz,
  locked boolean not null default false,
  deleted_at timestamptz
);
create index if not exists conversations_kind on public.conversations (kind, last_message_at desc);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  state text not null default 'active' check (state in ('active', 'pending', 'left', 'removed')),
  invited_by uuid references public.profiles (id) on delete set null,
  joined_at timestamptz not null default now(),
  accepted_at timestamptz,
  last_read_id bigint not null default 0,
  last_delivered_id bigint not null default 0,
  muted boolean not null default false,
  nick_rev integer not null default 0,          -- a'zoning taxallusi/rasmi o'zgarsa oshadi (realtime orqali yangilash uchun)
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user on public.conversation_members (user_id, state);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('text', 'image', 'video', 'voice', 'sticker', 'system')),
  body text check (body is null or char_length(body) <= 2000),
  media_path text,
  media_meta jsonb,
  reply_to bigint references public.messages (id) on delete set null,
  forwarded jsonb,
  client_id uuid,
  flagged boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index if not exists messages_conv on public.messages (conversation_id, id desc);
create index if not exists messages_sender on public.messages (sender_id, created_at desc);
create unique index if not exists messages_client on public.messages (sender_id, client_id) where client_id is not null;
create index if not exists messages_time on public.messages (created_at desc);

create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references public.profiles (id) on delete set null,
  target_user uuid references public.profiles (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete set null,
  message_id bigint references public.messages (id) on delete set null,
  reason text not null check (reason in ('spam', 'abuse', 'personal', 'sexual', 'violence', 'scam', 'other')),
  details text check (details is null or char_length(details) <= 500),
  evidence jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (status in ('open', 'resolved', 'rejected')),
  action text,
  resolution text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);
create index if not exists reports_status on public.reports (status, created_at desc);
create index if not exists reports_target on public.reports (target_user, created_at desc);

-- ega shaxsiy yozishmani ko'rgan har bir holat: kim, qachon, qaysi suhbat, qaysi asos va sabab bilan (o'chirib bo'lmaydi)
create table if not exists public.moderation_access (
  id bigint generated always as identity primary key,
  admin_id uuid not null references auth.users (id),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  report_id bigint references public.reports (id) on delete set null,
  basis text not null check (basis in ('report', 'safety', 'legal')),
  reason text not null check (char_length(reason) between 10 and 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  messages_viewed integer not null default 0
);
create index if not exists moderation_access_conv on public.moderation_access (conversation_id, expires_at desc);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_access enable row level security;

revoke all on public.conversations, public.conversation_members, public.messages, public.reports, public.moderation_access from anon, authenticated;
grant select on public.conversations, public.conversation_members, public.messages to authenticated;

-- ---------------------------------------------------------------- a'zolik yordamchilari (RLS ichida ham ishlatiladi)

create or replace function private.member_state(p_conv uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.state from public.conversation_members m
  join public.conversations c on c.id = m.conversation_id and c.deleted_at is null
  where m.conversation_id = p_conv and m.user_id = p_user
$$;

/** O'qish: faol a'zo; shaxsiy so'rovni qabul qilmagan qabul qiluvchi ham ko'radi (qaror qilish uchun) */
create or replace function private.can_read_conv(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select m.state = 'active' or (m.state = 'pending' and c.kind = 'direct')
    from public.conversation_members m join public.conversations c on c.id = m.conversation_id
    where m.conversation_id = p_conv and m.user_id = auth.uid() and c.deleted_at is null), false)
$$;

create or replace function private.can_see_members(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.member_state(p_conv, auth.uid()) in ('active', 'pending'), false)
$$;

/** realtime kanallari: conv:<uuid> — suhbatning faol a'zolari (yozmoqda, online);
    call:<uuid> — qo'ng'iroqning ikki qatnashchisi, faqat qo'ng'iroq jiringlayotgan yoki davom etayotgan paytda (ovoz uchun signal) */
create or replace function private.topic_member(t text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if t ~ '^conv:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return coalesce(private.member_state(substr(t, 6)::uuid, auth.uid()) = 'active', false);
  elsif t ~ '^call:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return exists (select 1 from public.calls c where c.id = substr(t, 6)::uuid and auth.uid() in (c.caller, c.callee)
                   and c.status in ('ringing', 'active') and c.created_at > now() - interval '3 hours');
  end if;
  return false;
end $$;

drop policy if exists "a'zo suhbatni ko'radi" on public.conversations;
create policy "a'zo suhbatni ko'radi" on public.conversations for select to authenticated using (private.can_see_members(id));
drop policy if exists "a'zolar ro'yxati" on public.conversation_members;
create policy "a'zolar ro'yxati" on public.conversation_members for select to authenticated using (private.can_see_members(conversation_id));
drop policy if exists "a'zo xabarlarni o'qiydi" on public.messages;
create policy "a'zo xabarlarni o'qiydi" on public.messages for select to authenticated using (private.can_read_conv(conversation_id));

-- ---------------------------------------------------------------- yordamchilar

/** Chat uchun tayyor: yosh guruhi tanlangan, 13 dan katta, chatga cheklov yo'q */
create or replace function private.need_chat() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_member('chat'); g text;
begin
  select age_group into g from public.profiles where id = u;
  if g is null then raise exception 'age_required'; end if;
  if g = 'u13' then raise exception 'chat_disabled'; end if;
  return u;
end $$;

/** Boshqa o'yinchi chatga yaroqlimi (bloklanmagan, sozlangan, 13 dan katta) */
create or replace function private.user_chat_ok(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p and age_group in ('13_17', '18p'))
     and coalesce((private.ban_of(p)).scope, '') <> 'all'
$$;

create or replace function private.msg_json(m public.messages) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'conv', m.conversation_id, 'sender', m.sender_id, 'kind', m.kind,
    'body', case when m.deleted_at is null then m.body end,
    'media', case when m.deleted_at is null then m.media_path end,
    'meta', case when m.deleted_at is null then m.media_meta end,
    'fwd', m.forwarded, 'cid', m.client_id, 'flagged', m.flagged,
    'at', m.created_at, 'edited', m.edited_at, 'deleted', m.deleted_at is not null,
    'nick', p.nickname, 'ava', p.avatar_url, 'own', coalesce(p.is_owner, false),
    'reply', case when r.id is null then null else jsonb_build_object('id', r.id, 'sender', r.sender_id, 'nick', rp.nickname, 'kind', r.kind,
      'body', case when r.deleted_at is null then left(r.body, 120) end, 'deleted', r.deleted_at is not null) end)
  from (select 1) one
  left join public.profiles p on p.id = m.sender_id
  left join public.messages r on r.id = m.reply_to
  left join public.profiles rp on rp.id = r.sender_id
$$;

create or replace function private.sys_message(p_conv uuid, p_actor uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare mid bigint;
begin
  insert into public.messages (conversation_id, sender_id, kind, body) values (p_conv, p_actor, 'system', left(p_text, 300)) returning id into mid;
  update public.conversations set last_message_id = mid, last_message_at = now() where id = p_conv;
end $$;

-- ---------------------------------------------------------------- o'yinchilarni qidirish va profil kartasi

create or replace function public.search_players(p_q text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_member(); k text := private.nick_key(left(btrim(coalesce(p_q, '')), 20)); ke text; g boolean := private.is_guest(u);
begin
  if char_length(k) < 2 then return '[]'::jsonb; end if;
  -- avtomatik so'rovlardan himoya: daqiqasiga 30 (mehmonga 15), kuniga 600 (mehmonga 200)
  if not private.rate('search:' || u::text, case when g then 15 else 30 end, 60)
     or not private.rate('search_day:' || u::text, case when g then 200 else 600 end, 86400) then
    perform private.security_event('search_flood', 'search_players', jsonb_build_object('q', left(p_q, 20)));
    perform set_config('tr.denied', 'rate_limit', true);
    return private.denied();
  end if;
  ke := replace(replace(replace(k, '\', '\\'), '%', '\%'), '_', '\_');
  return coalesce((select jsonb_agg(x) from (
    select p.id, p.nickname, p.avatar_url, p.is_owner as owner,
      (p.show_online and p.last_seen_at > now() - interval '90 seconds') as online,
      private.friend_state(u, p.id) as friend
    from public.profiles p
    where p.id <> u and p.age_group in ('13_17', '18p') and p.dm_policy <> 'nobody'
      and coalesce((private.ban_of(p.id)).scope, '') <> 'all'
      and not exists (select 1 from public.user_blocks b where b.blocker = p.id and b.blocked = u)
      and (p.nick_key like ke || '%' or (char_length(k) >= 3 and p.nick_key like '%' || ke || '%'))
    order by (p.nick_key = k) desc, (p.nick_key like ke || '%') desc, p.last_seen_at desc
    limit 10) x), '[]'::jsonb);
end $$;

create or replace function public.profile_card(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_member(); p public.profiles; s public.game_stats; dk text;
begin
  if not private.rate('card:' || u::text, 60, 60) then perform set_config('tr.denied', 'rate_limit', true); return private.denied(); end if;
  select * into p from public.profiles where id = p_user;
  if p.id is null then raise exception 'not_found'; end if;
  select * into s from public.game_stats where user_id = p_user;
  dk := least(u::text, p_user::text) || ':' || greatest(u::text, p_user::text);
  return jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_url', p.avatar_url, 'owner', p.is_owner,
    'guest', private.is_guest(p_user), 'friend', private.friend_state(u, p_user),
    'online', p.show_online and p.last_seen_at > now() - interval '90 seconds',
    'last_seen', case when p.show_online then p.last_seen_at end,
    'since', date_trunc('month', p.created_at),
    'best_distance', coalesce(s.best_distance, 0), 'runs', coalesce(s.runs, 0),
    'blocked', exists (select 1 from public.user_blocks where blocker = u and blocked = p_user),
    'can_message', p_user <> u and private.user_chat_ok(p_user) and p.dm_policy <> 'nobody' and not private.blocked_between(u, p_user)
      and (p.dm_policy <> 'friends' or private.friend_state(u, p_user) = 'friends'),
    'can_friend', p_user <> u and private.user_chat_ok(p_user) and p.dm_policy <> 'nobody' and not private.blocked_between(u, p_user)
      and coalesce((select age_group from public.profiles where id = u), 'u13') in ('13_17', '18p'),
    'direct', (select id from public.conversations where direct_key = dk and deleted_at is null));
end $$;

-- ---------------------------------------------------------------- suhbatlar ro'yxati

create or replace function public.chat_list(p_limit integer default 100) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_member();
begin
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(x order by x.sort desc) from (
      select c.id, c.kind, c.locked, m.state, m.role, m.muted,
        coalesce(c.last_message_at, c.created_at) as sort,
        case when c.kind = 'group' then c.title else op.nickname end as title,
        case when c.kind = 'direct' then op.avatar_url end as avatar_url,
        case when c.kind = 'direct' then op.id end as other,
        case when c.kind = 'direct' then coalesce(op.is_owner, false) end as owner,
        case when c.kind = 'direct' then om.state end as other_state,
        case when c.kind = 'direct' then (op.show_online and op.last_seen_at > now() - interval '90 seconds') end as online,
        (select count(*) from public.conversation_members x where x.conversation_id = c.id and x.state = 'active') as members,
        (select count(*) from public.messages mm where mm.conversation_id = c.id and mm.id > m.last_read_id
           and mm.sender_id is distinct from u and mm.deleted_at is null and mm.kind <> 'system') as unread,
        case when lm.id is null then null else jsonb_build_object('id', lm.id, 'kind', lm.kind, 'sender', lm.sender_id, 'nick', lp.nickname,
          'body', case when lm.deleted_at is null then left(lm.body, 120) end, 'deleted', lm.deleted_at is not null, 'at', lm.created_at) end as last,
        exists (select 1 from public.user_blocks b where b.blocker = u and b.blocked = op.id) as blocked
      from public.conversation_members m
      join public.conversations c on c.id = m.conversation_id and c.deleted_at is null
      left join public.conversation_members om on c.kind = 'direct' and om.conversation_id = c.id and om.user_id <> u
      left join public.profiles op on op.id = om.user_id
      left join public.messages lm on lm.id = c.last_message_id
      left join public.profiles lp on lp.id = lm.sender_id
      where m.user_id = u and m.state in ('active', 'pending')
      order by coalesce(c.last_message_at, c.created_at) desc
      limit least(greatest(p_limit, 1), 200)) x), '[]'::jsonb),
    'announcement', (select jsonb_build_object('id', n.id, 'title', n.title, 'body', left(n.body, 160), 'at', n.created_at, 'read', n.read_at is not null)
      from public.user_notifications n where n.user_id = u and n.kind = 'announcement' order by n.id desc limit 1));
end $$;

-- ---------------------------------------------------------------- shaxsiy suhbat va guruhlar

create or replace function public.chat_open_direct(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat(); t public.profiles; dk text; cid uuid; my text; fr boolean; direct_ok boolean;
begin
  if p_user is null or p_user = u then raise exception 'bad_value'; end if;
  select * into t from public.profiles where id = p_user;
  if t.id is null then raise exception 'not_found'; end if;
  if not private.user_chat_ok(p_user) then raise exception 'user_unavailable'; end if;
  if private.blocked_between(u, p_user) then raise exception 'blocked'; end if;
  dk := least(u::text, p_user::text) || ':' || greatest(u::text, p_user::text);
  select id into cid from public.conversations where direct_key = dk;
  if cid is not null then
    if exists (select 1 from public.conversations where id = cid and deleted_at is not null) then raise exception 'locked'; end if;
    select state into my from public.conversation_members where conversation_id = cid and user_id = u;
    if my in ('left', 'removed') then
      update public.conversation_members set state = 'active', accepted_at = coalesce(accepted_at, now()) where conversation_id = cid and user_id = u;
    end if;
    return cid;
  end if;
  if t.dm_policy = 'nobody' then raise exception 'dm_closed'; end if;
  fr := private.friend_state(u, p_user) = 'friends';
  if t.dm_policy = 'friends' and not fr then raise exception 'friends_only'; end if;
  if (select count(*) from public.conversations where created_by = u and kind = 'direct' and created_at > now() - interval '1 hour')
     >= (case when private.is_guest(u) then 5 else 10 end) then raise exception 'rate_limit'; end if;
  direct_ok := fr or (t.dm_policy = 'everyone' and t.age_group = '18p');
  insert into public.conversations (kind, direct_key, created_by) values ('direct', dk, u) returning id into cid;
  insert into public.conversation_members (conversation_id, user_id, role, state, accepted_at) values (cid, u, 'member', 'active', now());
  insert into public.conversation_members (conversation_id, user_id, role, state, invited_by, accepted_at)
  values (cid, p_user, 'member', case when direct_ok then 'active' else 'pending' end, u, case when direct_ok then now() end);
  return cid;
end $$;

create or replace function private.check_title(p text) returns text
language plpgsql stable set search_path = '' as $$
declare n text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')); c record;
begin
  if char_length(n) < 1 or char_length(n) > 40 then raise exception 'title_length'; end if;
  select * into c from private.clean_text(n);
  if c.flagged then raise exception 'title_bad'; end if;
  return n;
end $$;

/** Taklif qilish: odam qabul qilmaguncha guruh xabarlarini ko'rmaydi */
create or replace function private.invite(p_conv uuid, p_by uuid, p_users uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare x uuid; n integer := 0; total integer;
begin
  select count(*) into total from public.conversation_members where conversation_id = p_conv and state in ('active', 'pending');
  foreach x in array coalesce(p_users, '{}'::uuid[]) loop
    continue when x = p_by or x is null;
    continue when not private.user_chat_ok(x) or private.blocked_between(p_by, x);
    continue when exists (select 1 from public.profiles where id = x and (dm_policy = 'nobody' or (dm_policy = 'friends' and private.friend_state(p_by, x) <> 'friends')));
    continue when exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id = x and state in ('active', 'pending'));
    if total >= 50 then raise exception 'group_full'; end if;
    insert into public.conversation_members (conversation_id, user_id, role, state, invited_by)
    values (p_conv, x, 'member', 'pending', p_by)
    on conflict (conversation_id, user_id) do update set state = 'pending', role = 'member', invited_by = p_by, joined_at = now();
    n := n + 1; total := total + 1;
  end loop;
  return n;
end $$;

create or replace function public.chat_create_group(p_title text, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat(); t text := private.check_title(p_title); cid uuid;
begin
  if coalesce(array_length(p_members, 1), 0) > 49 then raise exception 'group_full'; end if;
  if private.is_guest(u) then raise exception 'guest_limit'; end if;   -- mehmon guruh ocha olmaydi (Google bilan bog'lagach mumkin)
  if (select count(*) from public.conversations where created_by = u and kind = 'group' and created_at > now() - interval '1 day') >= 5 then raise exception 'rate_limit'; end if;
  insert into public.conversations (kind, title, created_by) values ('group', t, u) returning id into cid;
  insert into public.conversation_members (conversation_id, user_id, role, state, accepted_at) values (cid, u, 'owner', 'active', now());
  perform private.invite(cid, u, p_members);
  perform private.sys_message(cid, u, 'created');
  insert into public.activity (user_id, kind, meta) values (u, 'group_create', jsonb_build_object('conv', cid, 'title', t));
  return cid;
end $$;

create or replace function private.group_role(p_conv uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.conversation_members m join public.conversations c on c.id = m.conversation_id
  where m.conversation_id = p_conv and m.user_id = p_user and m.state = 'active' and c.kind = 'group' and c.deleted_at is null
$$;

create or replace function public.chat_group_invite(p_conv uuid, p_users uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat(); n integer;
begin
  if coalesce(private.group_role(p_conv, u), '') not in ('owner', 'admin') then raise exception 'forbidden'; end if;
  if (select locked from public.conversations where id = p_conv) then raise exception 'locked'; end if;
  n := private.invite(p_conv, u, p_users);
  return n;
end $$;

create or replace function public.chat_group_update(p_conv uuid, p_title text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat(); t text := private.check_title(p_title);
begin
  if coalesce(private.group_role(p_conv, u), '') not in ('owner', 'admin') then raise exception 'forbidden'; end if;
  if (select locked from public.conversations where id = p_conv) then raise exception 'locked'; end if;
  update public.conversations set title = t where id = p_conv;
  perform private.sys_message(p_conv, u, 'renamed:' || t);
end $$;

create or replace function public.chat_group_remove(p_conv uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat(); r text := private.group_role(p_conv, u); tr text;
begin
  select role into tr from public.conversation_members where conversation_id = p_conv and user_id = p_user and state in ('active', 'pending');
  if tr is null then raise exception 'not_found'; end if;
  if coalesce(r, '') not in ('owner', 'admin') or tr = 'owner' or (r = 'admin' and tr = 'admin') then raise exception 'forbidden'; end if;
  update public.conversation_members set state = 'removed' where conversation_id = p_conv and user_id = p_user;
  perform private.sys_message(p_conv, u, 'removed:' || p_user::text);
end $$;

create or replace function public.chat_group_role(p_conv uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat();
begin
  if p_role not in ('admin', 'member') then raise exception 'bad_value'; end if;
  if coalesce(private.group_role(p_conv, u), '') <> 'owner' or p_user = u then raise exception 'forbidden'; end if;
  update public.conversation_members set role = p_role where conversation_id = p_conv and user_id = p_user and state = 'active';
  if not found then raise exception 'not_found'; end if;
end $$;

/** Qabul qilish: shaxsiy so'rov yoki guruh taklifi */
create or replace function public.chat_accept(p_conv uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat(); k text;
begin
  select c.kind into k from public.conversation_members m join public.conversations c on c.id = m.conversation_id
  where m.conversation_id = p_conv and m.user_id = u and m.state = 'pending' and c.deleted_at is null;
  if k is null then raise exception 'not_found'; end if;
  update public.conversation_members set state = 'active', accepted_at = now(), joined_at = case when k = 'group' then now() else joined_at end
  where conversation_id = p_conv and user_id = u;
  if k = 'group' then perform private.sys_message(p_conv, u, 'joined'); end if;
end $$;

/** Rad etish yoki suhbatdan chiqish (guruh egasi chiqsa, egalik eng eski a'zoga o'tadi) */
create or replace function public.chat_leave(p_conv uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user(); m public.conversation_members; k text; nxt uuid;
begin
  select * into m from public.conversation_members where conversation_id = p_conv and user_id = u;
  if m.user_id is null or m.state not in ('active', 'pending') then raise exception 'not_found'; end if;
  select kind into k from public.conversations where id = p_conv;
  update public.conversation_members set state = 'left', role = case when role = 'owner' then 'member' else role end where conversation_id = p_conv and user_id = u;
  if k = 'group' and m.state = 'active' then
    perform private.sys_message(p_conv, u, 'left');
    if m.role = 'owner' then
      select user_id into nxt from public.conversation_members where conversation_id = p_conv and state = 'active'
      order by (role = 'admin') desc, joined_at limit 1;
      if nxt is null then update public.conversations set deleted_at = now() where id = p_conv;
      else update public.conversation_members set role = 'owner' where conversation_id = p_conv and user_id = nxt; end if;
    end if;
  end if;
end $$;

create or replace function public.chat_mute(p_conv uuid, p_muted boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user();
begin
  update public.conversation_members set muted = coalesce(p_muted, false) where conversation_id = p_conv and user_id = u;
end $$;

-- ---------------------------------------------------------------- xabarlar

create or replace function public.chat_info(p_conv uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_member(); c public.conversations; me_m public.conversation_members;
begin
  select * into c from public.conversations where id = p_conv and deleted_at is null;
  select * into me_m from public.conversation_members where conversation_id = p_conv and user_id = u;
  if c.id is null or me_m.user_id is null or me_m.state not in ('active', 'pending') then raise exception 'not_found'; end if;
  return jsonb_build_object('id', c.id, 'kind', c.kind, 'title', c.title, 'locked', c.locked, 'created_at', c.created_at,
    'me', jsonb_build_object('state', me_m.state, 'role', me_m.role, 'muted', me_m.muted, 'last_read_id', me_m.last_read_id),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'owner', p.is_owner, 'avatar_url', p.avatar_url,
        'role', m.role, 'state', m.state, 'read', m.last_read_id, 'delivered', m.last_delivered_id,
        'online', p.show_online and p.last_seen_at > now() - interval '90 seconds',
        'last_seen', case when p.show_online then p.last_seen_at end) order by (m.role = 'owner') desc, (m.role = 'admin') desc, p.nickname)
      from public.conversation_members m join public.profiles p on p.id = m.user_id
      where m.conversation_id = p_conv and m.state in ('active', 'pending')), '[]'::jsonb));
end $$;

create or replace function public.chat_messages(p_conv uuid, p_before bigint default null, p_after bigint default null, p_limit integer default 40) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_member(); lim integer := least(greatest(coalesce(p_limit, 40), 1), 100);
begin
  if not exists (
    select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
    where m.conversation_id = p_conv and m.user_id = u and c.deleted_at is null and (m.state = 'active' or (m.state = 'pending' and c.kind = 'direct'))) then
    raise exception 'not_member';
  end if;
  if p_after is not null then
    return coalesce((select jsonb_agg(private.msg_json(m) order by m.id) from public.messages m
      where m.id in (select id from public.messages where conversation_id = p_conv and id > p_after order by id limit lim)), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(private.msg_json(m) order by m.id) from public.messages m
    where m.id in (select id from public.messages where conversation_id = p_conv and (p_before is null or id < p_before) order by id desc limit lim)), '[]'::jsonb);
end $$;

/** Xabar yuborish: hamma tekshiruvlar serverda (a'zolik, blok, so'rov cheklovi, spam, fayl, matn tozalash) */
create or replace function public.chat_send(p_conv uuid, p_kind text, p_body text default null, p_media_path text default null,
  p_media_meta jsonb default null, p_reply_to bigint default null, p_forwarded jsonb default null, p_client_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := private.need_chat(); c public.conversations; my public.conversation_members; other public.conversation_members; g boolean;
  b text := nullif(btrim(coalesce(p_body, '')), ''); fl boolean := false; cl record; meta jsonb := null; fwd jsonb := null;
  mid bigint; existing public.messages; created timestamptz; rt bigint := null; pfx text;
begin
  if p_client_id is not null then
    select * into existing from public.messages where sender_id = u and client_id = p_client_id;
    if existing.id is not null then return private.msg_json(existing); end if;
  end if;
  select * into c from public.conversations where id = p_conv;
  if c.id is null or c.deleted_at is not null then raise exception 'not_found'; end if;
  if c.locked then raise exception 'locked'; end if;
  select * into my from public.conversation_members where conversation_id = p_conv and user_id = u;
  if my.user_id is null or my.state in ('left', 'removed') then raise exception 'not_member'; end if;
  if my.state = 'pending' then raise exception 'accept_first'; end if;
  if p_kind not in ('text', 'image', 'video', 'voice', 'sticker') then raise exception 'bad_value'; end if;

  if c.kind = 'direct' then
    select * into other from public.conversation_members where conversation_id = p_conv and user_id <> u;
    if private.blocked_between(u, other.user_id) then raise exception 'blocked'; end if;
    if not private.user_chat_ok(other.user_id) then raise exception 'user_unavailable'; end if;
    if other.state in ('left', 'removed') then
      update public.conversation_members set state = case when accepted_at is not null then 'active' else 'pending' end
      where conversation_id = p_conv and user_id = other.user_id;
      select * into other from public.conversation_members where conversation_id = p_conv and user_id <> u;
    end if;
    if other.state = 'pending' then
      if p_kind not in ('text', 'sticker') then raise exception 'request_text_only'; end if;
      if (select count(*) from public.messages where conversation_id = p_conv and sender_id = u) >= 3 then raise exception 'request_limit'; end if;
    end if;
  end if;

  -- spam cheklovlari (mehmon akkauntga qattiqroq)
  g := private.is_guest(u);
  if (select count(*) from public.messages where sender_id = u and created_at > now() - interval '10 seconds') >= (case when g then 3 else 5 end)
     or (select count(*) from public.messages where sender_id = u and created_at > now() - interval '1 minute') >= (case when g then 20 else 40 end) then
    raise exception 'rate_limit';
  end if;
  if g and p_kind = 'video' then raise exception 'guest_limit'; end if;

  if p_kind = 'text' then
    if b is null then raise exception 'empty'; end if;
    if char_length(b) > 2000 then raise exception 'too_long'; end if;
    if exists (select 1 from public.messages where sender_id = u and conversation_id = p_conv and kind = 'text' and body = b and created_at > now() - interval '30 seconds') then
      raise exception 'duplicate';
    end if;
  elsif p_kind = 'sticker' then
    if b is null or b !~ '^s(0[1-9]|1[0-9]|2[0-4])$' then raise exception 'bad_sticker'; end if;
  else
    select created_at into created from public.profiles where id = u;
    if created > now() - interval '10 minutes' then raise exception 'new_account_media'; end if;
    pfx := 'conv/' || p_conv::text || '/' || u::text || '/';
    if p_media_path is null or left(p_media_path, char_length(pfx)) <> pfx
       or substr(p_media_path, char_length(pfx) + 1) !~ '^[A-Za-z0-9_-]{8,64}\.(jpg|jpeg|png|webp|gif|mp4|webm|mov|m4a|ogg|mp3|aac)$' then
      raise exception 'bad_media';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'chat-media' and name = p_media_path) then raise exception 'media_missing'; end if;
    -- metama'lumotlar: faqat ma'lum maydonlar, sonlar chegarada
    meta := jsonb_strip_nulls(jsonb_build_object(
      'w', case when jsonb_typeof(p_media_meta -> 'w') = 'number' then least(greatest((p_media_meta ->> 'w')::numeric, 0), 10000) end,
      'h', case when jsonb_typeof(p_media_meta -> 'h') = 'number' then least(greatest((p_media_meta ->> 'h')::numeric, 0), 10000) end,
      'dur', case when jsonb_typeof(p_media_meta -> 'dur') = 'number' then least(greatest((p_media_meta ->> 'dur')::numeric, 0), 600) end,
      'size', case when jsonb_typeof(p_media_meta -> 'size') = 'number' then least(greatest((p_media_meta ->> 'size')::numeric, 0), 60000000) end,
      'mime', case when p_media_meta ->> 'mime' ~ '^(image|video|audio)/[a-z0-9.+;=, -]{1,60}$' then p_media_meta ->> 'mime' end,
      'peaks', case when jsonb_typeof(p_media_meta -> 'peaks') = 'array' and jsonb_array_length(p_media_meta -> 'peaks') <= 64
                     and not jsonb_path_exists(p_media_meta -> 'peaks', '$[*] ? (@.type() != "number" || @ < 0 || @ > 100)') then p_media_meta -> 'peaks' end,
      'thumb', case when left(p_media_meta ->> 'thumb', char_length(pfx)) = pfx and substr(p_media_meta ->> 'thumb', char_length(pfx) + 1) ~ '^[A-Za-z0-9_-]{8,64}\.(jpg|jpeg|webp)$'
                     then p_media_meta ->> 'thumb' end));
    if b is not null and char_length(b) > 500 then raise exception 'too_long'; end if;
  end if;

  if b is not null and p_kind <> 'sticker' then
    select * into cl from private.clean_text(b);
    b := cl.body; fl := cl.flagged;
  end if;
  if p_reply_to is not null then
    select id into rt from public.messages where id = p_reply_to and conversation_id = p_conv;
  end if;
  if p_forwarded is not null and jsonb_typeof(p_forwarded) = 'object' then
    fwd := jsonb_strip_nulls(jsonb_build_object('name', left(p_forwarded ->> 'name', 40)));
    if fwd = '{}'::jsonb then fwd := null; end if;
  end if;

  insert into public.messages (conversation_id, sender_id, kind, body, media_path, media_meta, reply_to, forwarded, client_id, flagged)
  values (p_conv, u, p_kind, b, case when p_kind in ('image', 'video', 'voice') then p_media_path end, meta, rt, fwd, p_client_id, fl)
  returning * into existing;
  mid := existing.id;
  update public.conversations set last_message_id = mid, last_message_at = existing.created_at where id = p_conv;
  update public.conversation_members set last_read_id = greatest(last_read_id, mid), last_delivered_id = greatest(last_delivered_id, mid)
  where conversation_id = p_conv and user_id = u;
  return private.msg_json(existing);
end $$;

create or replace function public.chat_edit(p_message bigint, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_chat(); m public.messages; b text := nullif(btrim(coalesce(p_body, '')), ''); cl record;
begin
  select * into m from public.messages where id = p_message;
  if m.id is null or m.sender_id is distinct from u or m.deleted_at is not null then raise exception 'not_found'; end if;
  if m.kind <> 'text' and m.kind not in ('image', 'video', 'voice') then raise exception 'bad_value'; end if;
  if m.created_at < now() - interval '48 hours' then raise exception 'too_old'; end if;
  if not private.can_read_conv(m.conversation_id) then raise exception 'not_member'; end if;
  if (select locked from public.conversations where id = m.conversation_id) then raise exception 'locked'; end if;
  if m.kind = 'text' and b is null then raise exception 'empty'; end if;
  if b is not null and char_length(b) > (case when m.kind = 'text' then 2000 else 500 end) then raise exception 'too_long'; end if;
  if b is not null then select * into cl from private.clean_text(b); b := cl.body; end if;
  update public.messages set body = b, edited_at = now(), flagged = flagged or coalesce(cl.flagged, false) where id = p_message returning * into m;
  return private.msg_json(m);
end $$;

/** O'chirish: o'z xabari; guruhda egasi/admini boshqalarnikini ham. Fayl omborda qoladi (shikoyat dalili uchun) */
create or replace function public.chat_delete(p_message bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_member(); m public.messages; r text;
begin
  select * into m from public.messages where id = p_message;
  if m.id is null or m.deleted_at is not null or m.kind = 'system' then raise exception 'not_found'; end if;
  if m.sender_id is distinct from u then
    r := private.group_role(m.conversation_id, u);
    if coalesce(r, '') not in ('owner', 'admin') then raise exception 'forbidden'; end if;
  elsif not private.can_read_conv(m.conversation_id) then
    raise exception 'not_member';
  end if;
  update public.messages set deleted_at = now(), body = null, media_path = null, media_meta = null where id = p_message;
end $$;

/** Yetkazildi / o'qildi belgilari (orqaga qaytmaydi) */
create or replace function public.chat_mark(p_conv uuid, p_read bigint default null, p_delivered bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user(); top bigint;
begin
  select max(id) into top from public.messages where conversation_id = p_conv;
  if top is null then return; end if;
  update public.conversation_members set
    last_delivered_id = greatest(last_delivered_id, least(coalesce(greatest(p_delivered, p_read), 0), top)),
    last_read_id = greatest(last_read_id, least(coalesce(p_read, 0), top))
  where conversation_id = p_conv and user_id = u and state = 'active'
    and (last_delivered_id < least(coalesce(greatest(p_delivered, p_read), 0), top) or last_read_id < least(coalesce(p_read, 0), top));
end $$;

/** Hamma suhbatdagi yangi xabarlar yetkazildi (ilova ochilganda bir marta) */
create or replace function public.chat_mark_all_delivered() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user();
begin
  update public.conversation_members m set last_delivered_id = c.last_message_id
  from public.conversations c
  where c.id = m.conversation_id and m.user_id = u and m.state = 'active' and c.last_message_id is not null and m.last_delivered_id < c.last_message_id;
end $$;

-- ---------------------------------------------------------------- shikoyatlar

create or replace function public.report_create(p_target uuid default null, p_conv uuid default null, p_message bigint default null,
  p_reason text default 'other', p_details text default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := private.need_member(); m public.messages; ev jsonb := '[]'::jsonb; rid bigint; tgt uuid := p_target; conv uuid := p_conv;
  d text := nullif(btrim(coalesce(p_details, '')), ''); cl record; reporters integer; owner_id uuid;
begin
  if p_reason not in ('spam', 'abuse', 'personal', 'sexual', 'violence', 'scam', 'other') then raise exception 'bad_value'; end if;
  if (select count(*) from public.reports where reporter_id = u and created_at > now() - interval '1 hour') >= 10 then raise exception 'rate_limit'; end if;
  if d is not null then select * into cl from private.clean_text(left(d, 500)); d := cl.body; end if;

  if p_message is not null then
    select * into m from public.messages where id = p_message;
    if m.id is null or not private.can_read_conv(m.conversation_id) then raise exception 'not_found'; end if;
    select id into rid from public.reports where reporter_id = u and message_id = p_message;
    if rid is not null then return rid; end if;
    tgt := m.sender_id; conv := m.conversation_id;
    select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'sender', x.sender_id, 'nick', p.nickname, 'kind', x.kind, 'body', x.body,
      'media', x.media_path, 'meta', x.media_meta, 'at', x.created_at, 'deleted', x.deleted_at is not null, 'reported', x.id = p_message) order by x.id), '[]'::jsonb)
    into ev from (select * from public.messages where conversation_id = m.conversation_id and id <= p_message order by id desc limit 11) x
    left join public.profiles p on p.id = x.sender_id;
  elsif p_conv is not null then
    if not private.can_read_conv(p_conv) then raise exception 'not_found'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'sender', x.sender_id, 'nick', p.nickname, 'kind', x.kind, 'body', x.body,
      'media', x.media_path, 'meta', x.media_meta, 'at', x.created_at, 'deleted', x.deleted_at is not null) order by x.id), '[]'::jsonb)
    into ev from (select * from public.messages where conversation_id = p_conv order by id desc limit 15) x
    left join public.profiles p on p.id = x.sender_id;
  elsif p_target is not null then
    select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'sender', x.sender_id, 'nick', p.nickname, 'kind', x.kind, 'body', x.body,
      'media', x.media_path, 'meta', x.media_meta, 'at', x.created_at, 'deleted', x.deleted_at is not null, 'conv', x.conversation_id) order by x.id), '[]'::jsonb)
    into ev from (
      select ms.* from public.messages ms
      where ms.sender_id = p_target and exists (select 1 from public.conversation_members cm where cm.conversation_id = ms.conversation_id and cm.user_id = u and cm.state in ('active', 'pending'))
      order by ms.id desc limit 10) x
    left join public.profiles p on p.id = x.sender_id;
  else
    raise exception 'bad_value';
  end if;
  if tgt = u then raise exception 'bad_value'; end if;
  if tgt is not null and not exists (select 1 from public.profiles where id = tgt) then raise exception 'not_found'; end if;

  insert into public.reports (reporter_id, target_user, conversation_id, message_id, reason, details, evidence)
  values (u, tgt, conv, p_message, p_reason, d, ev) returning id into rid;
  insert into public.activity (user_id, kind, meta) values (u, 'report', jsonb_build_object('report', rid, 'target', tgt, 'reason', p_reason));

  -- avtomatik himoya: 24 soatda 3 xil odam shikoyat qilsa — 24 soatga chat cheklovi (ega ko'rib chiqadi)
  if tgt is not null then
    select count(distinct reporter_id) into reporters from public.reports where target_user = tgt and status = 'open' and created_at > now() - interval '24 hours';
    if reporters >= 3 and (private.ban_of(tgt)).id is null then
      insert into public.bans (user_id, scope, reason, until, auto) values (tgt, 'chat', 'Avtomatik: 24 soat ichida 3 ta shikoyat', now() + interval '24 hours', true);
      insert into public.user_notifications (user_id, kind, title, body, data)
      values (tgt, 'moderation', 'Chat vaqtincha cheklandi', 'Sizga bir nechta shikoyat tushdi. Chat 24 soatga cheklandi, moderator ko''rib chiqadi.', jsonb_build_object('until', now() + interval '24 hours'));
      insert into public.activity (user_id, kind, meta) values (tgt, 'auto_ban', jsonb_build_object('reports', reporters));
    end if;
  end if;

  -- egaga xabar (10 daqiqada ko'pi bilan bitta)
  select u2.id into owner_id from auth.users u2 where lower(u2.email) = private.owner_email() and u2.email_confirmed_at is not null
    and exists (select 1 from auth.identities i where i.user_id = u2.id and i.provider = 'google') limit 1;
  if owner_id is not null and exists (select 1 from public.profiles where id = owner_id)
     and not exists (select 1 from public.user_notifications where user_id = owner_id and kind = 'system' and data ->> 'type' = 'report' and created_at > now() - interval '10 minutes') then
    insert into public.user_notifications (user_id, kind, title, body, data)
    values (owner_id, 'system', 'Yangi shikoyat', 'Ega panelida ko''rib chiqilmagan shikoyat bor.', jsonb_build_object('type', 'report', 'report', rid));
  end if;
  return rid;
end $$;

-- ---------------------------------------------------------------- Android fon bildirishnomalari: tekshiruv

/** Qurilma kaliti bilan (kirish tokenisiz) yangi bildirishnoma va xabarlar xulosasi; daqiqada bir martadan ko'p emas */
create or replace function public.push_poll(p_device uuid, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d private.push_devices; notes jsonb; chats jsonb; top_n bigint; top_m bigint;
begin
  if p_device is null or p_secret is null then return jsonb_build_object('ok', false); end if;
  select * into d from private.push_devices where id = p_device and enabled;
  if d.id is null or d.secret_hash <> encode(extensions.digest(p_secret, 'sha256'), 'hex') then return jsonb_build_object('ok', false); end if;
  if d.last_poll_at is not null and d.last_poll_at > now() - interval '50 seconds' then return jsonb_build_object('ok', true, 'notes', '[]'::jsonb, 'chats', '[]'::jsonb); end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'title', n.title, 'body', left(n.body, 300)) order by n.id), '[]'::jsonb), max(n.id)
  into notes, top_n
  from (select * from public.user_notifications where user_id = d.user_id and id > d.last_notif_id and read_at is null order by id limit 10) n;

  select coalesce(jsonb_agg(x), '[]'::jsonb), max(x.top) into chats, top_m from (
    select mm.conversation_id as conv, count(*) as n, max(mm.id) as top,
      (array_agg(case when c.kind = 'group' then c.title || ': ' || coalesce(p.nickname, '') else coalesce(p.nickname, '') end order by mm.id desc))[1] as title,
      (array_agg(case mm.kind when 'text' then left(mm.body, 120) else mm.kind end order by mm.id desc))[1] as body,
      bool_or(m.state = 'pending') as request
    from public.messages mm
    join public.conversation_members m on m.conversation_id = mm.conversation_id and m.user_id = d.user_id and not m.muted
    join public.conversations c on c.id = mm.conversation_id and c.deleted_at is null
      and (m.state = 'active' or (m.state = 'pending' and c.kind = 'direct'))  -- guruh taklifini qabul qilmagan odam xabarlarni ko'rmaydi
    left join public.profiles p on p.id = mm.sender_id
    where mm.id > d.last_msg_id and mm.id > m.last_read_id and mm.sender_id is distinct from d.user_id and mm.deleted_at is null and mm.kind <> 'system'
      and not exists (select 1 from public.user_blocks b where b.blocker = d.user_id and b.blocked = mm.sender_id)
    group by mm.conversation_id order by max(mm.id) desc limit 10) x;

  update private.push_devices set last_poll_at = now(),
    last_notif_id = greatest(last_notif_id, coalesce(top_n, 0)),
    last_msg_id = greatest(last_msg_id, coalesce(top_m, 0), coalesce((select max(id) from public.messages), 0))
  where id = d.id;
  return jsonb_build_object('ok', true, 'notes', notes, 'chats', chats);
end $$;

-- ---------------------------------------------------------------- fayl ombori

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime',
  'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/x-m4a'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

/** chat-media/conv/<suhbat>/<yuboruvchi>/<fayl>: suhbatning faol a'zosi; ega esa shikoyat dalilidagi yoki ruxsat olingan suhbatdagi faylni */
create or replace function private.can_read_media(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare parts text[] := string_to_array(p_name, '/'); conv uuid;
begin
  if array_length(parts, 1) <> 4 or parts[1] <> 'conv' or parts[2] !~ '^[0-9a-f-]{36}$' then return false; end if;
  conv := parts[2]::uuid;
  if private.member_state(conv, auth.uid()) = 'active' then return true; end if;
  if public.is_admin() then
    return exists (select 1 from public.moderation_access a where a.conversation_id = conv and a.admin_id = auth.uid() and a.expires_at > now())
        or exists (select 1 from public.reports r where r.conversation_id = conv
                     and (r.evidence @> jsonb_build_array(jsonb_build_object('media', p_name))
                          or r.evidence @> jsonb_build_array(jsonb_build_object('meta', jsonb_build_object('thumb', p_name)))));
  end if;
  return false;
end $$;

create or replace function private.can_upload_media(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare parts text[] := string_to_array(p_name, '/'); conv uuid; u uuid := auth.uid(); g text;
begin
  if u is null or array_length(parts, 1) <> 4 or parts[1] <> 'conv' or parts[2] !~ '^[0-9a-f-]{36}$' or parts[3] <> u::text then return false; end if;
  if parts[4] !~ '^[A-Za-z0-9_-]{8,64}\.(jpg|jpeg|png|webp|gif|mp4|webm|mov|m4a|ogg|mp3|aac)$' then return false; end if;
  conv := parts[2]::uuid;
  if coalesce(private.member_state(conv, u), '') <> 'active' then return false; end if;
  if exists (select 1 from public.conversations where id = conv and locked) then return false; end if;
  if (private.ban_of(u)).id is not null then return false; end if;
  select age_group into g from public.profiles where id = u;
  if g is null or g = 'u13' then return false; end if;
  -- shaxsiy so'rov qabul qilinmaguncha fayl yuborilmaydi
  if exists (select 1 from public.conversations c join public.conversation_members m on m.conversation_id = c.id
             where c.id = conv and c.kind = 'direct' and m.user_id <> u and m.state <> 'active') then return false; end if;
  if (select count(*) from storage.objects where owner_id = u::text and created_at > now() - interval '1 minute') >= 20 then return false; end if;
  return true;
end $$;

drop policy if exists "tr chat media o'qish" on storage.objects;
create policy "tr chat media o'qish" on storage.objects for select to authenticated using (bucket_id = 'chat-media' and private.can_read_media(name));
drop policy if exists "tr chat media yuklash" on storage.objects;
create policy "tr chat media yuklash" on storage.objects for insert to authenticated with check (bucket_id = 'chat-media' and private.can_upload_media(name));

drop policy if exists "tr avatar yuklash" on storage.objects;
create policy "tr avatar yuklash" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and array_length(storage.foldername(name), 1) = 1);
drop policy if exists "tr avatar yangilash" on storage.objects;
create policy "tr avatar yangilash" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "tr avatar o'chirish" on storage.objects;
create policy "tr avatar o'chirish" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "tr avatar ko'rish" on storage.objects;
create policy "tr avatar ko'rish" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- realtime

do $$
declare t text;
begin
  foreach t in array array['messages', 'conversation_members', 'conversations', 'user_notifications'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- yopiq kanallar (conv:<id>): yozmoqda belgisi va online holat faqat suhbat a'zolariga
drop policy if exists "tr kanal qabul" on realtime.messages;
create policy "tr kanal qabul" on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('broadcast', 'presence') and private.topic_member((select realtime.topic())));
drop policy if exists "tr kanal yuborish" on realtime.messages;
create policy "tr kanal yuborish" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension in ('broadcast', 'presence') and private.topic_member((select realtime.topic())));
