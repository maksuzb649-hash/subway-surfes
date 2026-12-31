-- TOSHKENT RUNNER — online tizim, 1-qism: profillar, ega (MINFIK) huquqi, xavfsizlik jurnali, statistika, faoliyat,
-- bloklar, bildirishnomalar, qurilmalar, xatolar.
--
-- Xavfsizlik tamoyillari:
--  * Mijoz jadvallarga to'g'ridan-to'g'ri yozmaydi: hamma yozish SECURITY DEFINER funksiyalar orqali,
--    ular foydalanuvchini (auth.uid()), blokni va cheklovlarni tekshiradi.
--  * Ega (admin, taxallusi MINFIK) faqat Google orqali kirgan va Google tasdiqlagan maksuzb649@gmail.com akkaunti.
--    Tekshiruv har safar serverda auth.users + auth.identities bo'yicha qilinadi; foydalanuvchi o'zgartira
--    oladigan user_metadata, taxallus, o'yinchi kodi yoki qurilma xotirasi hech qachon hisobga olinmaydi.
--  * Ega funksiyalari qo'shimcha ravishda MFA (TOTP, aal2), oxirgi 12 soatda kiritilgan kod va bekor qilinmagan
--    sessiyani talab qiladi. Rad etilgan har bir urinish security_events jurnaliga yoziladi.
--  * Gmail manzili boshqa o'yinchilarga hech qachon qaytarilmaydi (faqat o'ziga va egaga).

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to postgres, service_role;

-- ---------------------------------------------------------------- yordamchilar

create or replace function private.owner_email() returns text
language sql immutable set search_path = '' as $$ select 'maksuzb649@gmail.com'::text $$;

/** Egasining ommaviy taxallusi: boshqa hech kim (o'xshash yozuvlar bilan ham) ola olmaydi */
create or replace function private.owner_nick() returns text
language sql immutable set search_path = '' as $$ select 'MINFIK'::text $$;

/** Shu foydalanuvchi egami: email tasdiqlangan, Google identifikatori shu email bilan, boshqa kirish usuli yo'q, anonim emas */
create or replace function private.is_owner(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select true from auth.users u
    where u.id = p_user and not coalesce(u.is_anonymous, false)
      and lower(u.email) = private.owner_email()
      and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now())
      and exists (
        select 1 from auth.identities i
        where i.user_id = u.id and i.provider = 'google'
          and lower(i.identity_data ->> 'email') = private.owner_email()
          and coalesce((i.identity_data ->> 'email_verified')::boolean, false))
      and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider <> 'google')
  ), false)
$$;

/** Ega (faqat shaxsni bildiradi; ega funksiyalari bundan tashqari MFA va sessiyani ham talab qiladi — private.admin_id) */
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select private.is_owner(auth.uid()) $$;

create or replace function private.need_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_authenticated'; end if;
  return u;
end $$;

/** So'rov sarlavhalari (PostgREST): IP va brauzer — xavfsizlik jurnali uchun */
create or replace function private.req_meta(out ip text, out ua text)
language plpgsql stable set search_path = '' as $$
declare h jsonb;
begin
  begin h := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then h := null; end;
  ip := nullif(left(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', btrim(split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1))), 64), '');
  ua := left(h ->> 'user-agent', 200);
end $$;

/** Xavfsizlik hodisasi: bir xil hodisa 10 daqiqa ichida takrorlansa yangi qator emas, hisoblagich oshadi */
create or replace function private.security_event(p_kind text, p_action text default null, p_detail jsonb default '{}'::jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := auth.uid(); m record; eid bigint;
begin
  select * into m from private.req_meta();
  select id into eid from public.security_events
  where user_id is not distinct from u and kind = p_kind and action is not distinct from left(p_action, 60) and last_at > now() - interval '10 minutes'
  order by id desc limit 1;
  if eid is not null then
    update public.security_events set hits = hits + 1, last_at = now(), ip = coalesce(m.ip, ip) where id = eid;
  else
    insert into public.security_events (user_id, kind, action, detail, ip, ua) values (u, p_kind, left(p_action, 60), coalesce(p_detail, '{}'::jsonb), m.ip, m.ua);
  end if;
end $$;

/** Ega harakatlari jurnali (o'zgartirib ham, o'chirib ham bo'lmaydi) */
create or replace function private.audit(p_action text, p_target_user uuid default null, p_target text default null, p_detail jsonb default '{}'::jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare m record; sid uuid;
begin
  select * into m from private.req_meta();
  begin sid := nullif(auth.jwt() ->> 'session_id', '')::uuid; exception when others then sid := null; end;
  insert into public.admin_audit (admin_id, action, target_user, target, detail, ip, ua, session_id)
  values (auth.uid(), p_action, p_target_user, left(p_target, 200), coalesce(p_detail, '{}'::jsonb), m.ip, m.ua, sid);
end $$;

/** JWT da oxirgi 12 soat ichida TOTP kodi kiritilgani (amr da method = totp) */
create or replace function private.totp_fresh() returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end) e
                 where e ->> 'method' = 'totp' and coalesce((e ->> 'timestamp')::bigint, 0) > extract(epoch from now() - interval '12 hours'))
$$;

/** Ega darvozasi: shaxs (Google + email), MFA (aal2), yangi TOTP, sessiya bekor qilinmagan.
    Rad etilsa — null qaytadi, sababi tr.denied ga yoziladi va jurnalga tushadi (xato chiqarilmaydi: jurnal saqlanib qolishi uchun). */
create or replace function private.admin_id(p_action text default null) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := auth.uid(); j jsonb := auth.jwt(); why text; sid uuid;
begin
  begin sid := nullif(j ->> 'session_id', '')::uuid; exception when others then sid := null; end;
  if u is null then why := 'not_authenticated';
  elsif not private.is_owner(u) then why := 'forbidden';
  elsif coalesce(j ->> 'aal', 'aal1') <> 'aal2' then why := 'mfa_required';
  elsif not private.totp_fresh() then why := 'mfa_stale';
  elsif sid is null or not exists (select 1 from auth.sessions s where s.id = sid and s.user_id = u and (s.not_after is null or s.not_after > now())) then why := 'session_revoked';
  end if;
  if why is null then return u; end if;
  perform set_config('tr.denied', why, true);
  perform private.security_event(case when why = 'forbidden' then 'admin_denied' else why end, p_action);
  return null;
end $$;

/** Rad javobi: mijoz {"_denied": sabab} ni xato sifatida ko'rsatadi */
create or replace function private.denied() returns jsonb
language sql stable set search_path = '' as $$ select jsonb_build_object('_denied', coalesce(nullif(current_setting('tr.denied', true), ''), 'forbidden')) $$;

/** Qat'iy oynali tezlik cheklovi: true — ruxsat, false — chegaradan oshdi */
create or replace function private.rate(p_key text, p_limit integer, p_seconds integer) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds); n integer;
begin
  insert into private.rate_hits (key, window_start, hits) values (left(p_key, 120), w, 1)
  on conflict (key, window_start) do update set hits = private.rate_hits.hits + 1
  returning hits into n;
  return n <= p_limit;
end $$;

/** Mehmon (anonim) akkaunt */
create or replace function private.is_guest(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce((select is_anonymous from auth.users where id = p_user), false) $$;

/** Taxallus kaliti: kichik harf, bo'shliq/ajratgichlarsiz, ko'rinishi o'xshash harf va raqamlar bitta harfga keltiriladi */
create or replace function private.nick_key(p text) returns text
language sql immutable set search_path = '' as $$
  select translate(regexp_replace(lower(coalesce(p, '')), '[[:space:]_.''`´‘’ʻʼ̀-ͯ​-‏⁠-⁤﻿-]+', '', 'g'),
    'авеёкмнорстухіјѕԁӏўқҳьгпшщ0134578|láàâäãåāéèêëēíìîïīıóòôöõōøúùûüūçşğñýÿžšč',
    'abeekmhopctyxijsdiykxbrnwwoieastbiiaaaaaaaeeeeeiiiiiiooooooouuuuucsgnyyzsc')
$$;

/** Ommaviy fayllar manzili (avatarlar faqat shu loyiha omboridan bo'lishi mumkin) */
create or replace function private.public_storage() returns text
language sql immutable set search_path = '' as $$ select 'https://wpznsfenrbgmjkhanazr.supabase.co/storage/v1/object/public/'::text $$;

/** Toshkent vaqti bo'yicha bugungi kun boshi */
create or replace function private.today_start() returns timestamptz
language sql stable set search_path = '' as $$ select (date_trunc('day', now() at time zone 'Asia/Tashkent')) at time zone 'Asia/Tashkent' $$;

-- ---------------------------------------------------------------- jadvallar

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  player_code text not null unique,
  nickname text not null,
  avatar_kind text not null default 'initials' check (avatar_kind in ('initials', 'google', 'upload')),
  avatar_url text,
  age_group text check (age_group in ('u13', '13_17', '18p')),
  dm_policy text not null default 'requests' check (dm_policy in ('everyone', 'friends', 'requests', 'nobody')),
  show_online boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_version text,
  last_platform text,
  nick_changed_at timestamptz,
  -- taxallus kaliti: MINFIK = m1nf1k = мinfik = Min_Fik — hammasi bitta kalit
  nick_key text generated always as (private.nick_key(nickname)) stored,
  is_owner boolean not null default false
);
create index if not exists profiles_last_seen on public.profiles (last_seen_at desc);
create index if not exists profiles_created on public.profiles (created_at desc);
-- taxallus takrorlanmaydi (o'xshash yozuvlar ham); qidiruv ham shu indeks bilan
create unique index if not exists profiles_nick_key on public.profiles (nick_key text_pattern_ops);

create table if not exists public.game_stats (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  runs integer not null default 0,
  best_distance integer not null default 0,
  best_score bigint not null default 0,
  total_distance bigint not null default 0,
  total_coins bigint not null default 0,
  play_seconds bigint not null default 0,
  max_region integer not null default 0,
  imported jsonb,
  last_run_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete cascade,
  kind text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_user on public.activity (user_id, created_at desc);
create index if not exists activity_time on public.activity (created_at desc);
create index if not exists activity_kind on public.activity (kind, created_at desc);

create table if not exists public.bans (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  scope text not null default 'all' check (scope in ('all', 'chat')),
  reason text not null check (char_length(reason) between 3 and 500),
  until timestamptz,
  auto boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  lifted_at timestamptz,
  lifted_by uuid references auth.users (id) on delete set null,
  lift_note text
);
create index if not exists bans_user on public.bans (user_id, created_at desc);

create table if not exists public.user_blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists user_blocks_blocked on public.user_blocks (blocked);

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  target text not null check (target in ('all', 'user')),
  target_user uuid references public.profiles (id) on delete set null,
  kind text not null default 'admin' check (kind in ('admin', 'announcement')),
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 1000),
  recipients integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  notification_id bigint references public.notifications (id) on delete cascade,
  kind text not null check (kind in ('admin', 'announcement', 'moderation', 'system')),
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists user_notifications_user on public.user_notifications (user_id, id desc);
create index if not exists user_notifications_notif on public.user_notifications (notification_id);

-- qurilmalar: Android ilovaning fon bildirishnomalari (maxfiy kalitning faqat SHA-256 izi saqlanadi)
create table if not exists private.push_devices (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('android', 'web')),
  kind text not null default 'poll' check (kind in ('poll', 'webpush', 'fcm')),
  secret_hash text not null,
  app_version text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  last_poll_at timestamptz,
  last_notif_id bigint not null default 0,
  last_msg_id bigint not null default 0
);
create index if not exists push_devices_user on private.push_devices (user_id);

create table if not exists public.error_logs (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  message text not null,
  stack text,
  version text,
  platform text,
  created_at timestamptz not null default now()
);
create index if not exists error_logs_time on public.error_logs (created_at desc);

-- xavfsizlik hodisalari: rad etilgan ega urinishlari, MFA talab qilingan, egaga taqlid, qidiruv hujumi va h.k.
create table if not exists public.security_events (
  id bigint generated always as identity primary key,
  user_id uuid,
  kind text not null,
  action text,
  detail jsonb not null default '{}'::jsonb,
  ip text,
  ua text,
  hits integer not null default 1,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create index if not exists security_events_time on public.security_events (last_at desc);
create index if not exists security_events_user on public.security_events (user_id, kind, last_at desc);

-- ega harakatlari jurnali
create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  admin_id uuid,
  action text not null,
  target_user uuid,
  target text,
  detail jsonb not null default '{}'::jsonb,
  ip text,
  ua text,
  session_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_time on public.admin_audit (created_at desc);

-- jurnalni hech kim (ega funksiyalari ham) o'zgartira yoki o'chira olmaydi
create or replace function private.no_change() returns trigger
language plpgsql set search_path = '' as $$ begin raise exception 'append_only'; end $$;
drop trigger if exists tr_admin_audit_lock on public.admin_audit;
create trigger tr_admin_audit_lock before update or delete on public.admin_audit for each row execute function private.no_change();

-- tezlik cheklovi hisoblagichlari
create table if not exists private.rate_hits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

-- haqoratli so'zlar: muntazam ifodalar (lotin va kirill harflari, ko'rinishi bir xil harflar bilan almashtirishlar ham)
create table if not exists private.bad_words (pattern text primary key);

-- ---------------------------------------------------------------- RLS: mijozga faqat o'qish (realtime uchun) ruxsatlari

alter table public.profiles enable row level security;
alter table public.game_stats enable row level security;
alter table public.activity enable row level security;
alter table public.bans enable row level security;
alter table public.user_blocks enable row level security;
alter table public.notifications enable row level security;
alter table public.user_notifications enable row level security;
alter table public.error_logs enable row level security;
alter table public.security_events enable row level security;
alter table public.admin_audit enable row level security;

revoke all on public.profiles, public.game_stats, public.activity, public.bans, public.user_blocks,
  public.notifications, public.user_notifications, public.error_logs, public.security_events, public.admin_audit from anon, authenticated;

grant select on public.profiles, public.user_notifications to authenticated;

drop policy if exists "o'z profili" on public.profiles;
create policy "o'z profili" on public.profiles for select to authenticated using (id = (select auth.uid()));

drop policy if exists "o'z bildirishnomalari" on public.user_notifications;
create policy "o'z bildirishnomalari" on public.user_notifications for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- matn tekshiruvi

/** Xabar matni: email, telefon, havola va @foydalanuvchi nomlari yashiriladi, haqoratli so'zlar yulduzcha bilan */
create or replace function private.clean_text(p text, out body text, out flagged boolean)
language plpgsql stable set search_path = '' as $$
declare
  m text[]; w text; d int;
begin
  body := p; flagged := false;
  if body is null then return; end if;
  -- email
  if body ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then
    body := regexp_replace(body, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '•••', 'gi'); flagged := true;
  end if;
  -- havolalar
  if body ~* '(https?://|www\.)\S+' then
    body := regexp_replace(body, '(https?://|www\.)\S+', '•••', 'gi'); flagged := true;
  end if;
  if body ~* '[a-z0-9-]+\.(com|ru|uz|net|org|me|io|gg|tv|xyz|app|link|site|info|biz|online|club|top|pro|su|kz|tj|kg|ly|to|cc)(/\S*)?(\s|$)' then
    body := regexp_replace(body, '[A-Za-z0-9-]+\.(com|ru|uz|net|org|me|io|gg|tv|xyz|app|link|site|info|biz|online|club|top|pro|su|kz|tj|kg|ly|to|cc)(/\S*)?', '•••', 'gi'); flagged := true;
  end if;
  -- telefon raqamlari: 9 va undan ko'p raqam (orasida bo'shliq, chiziqcha, qavs bo'lishi mumkin)
  for m in select regexp_matches(body, '\+?[0-9][0-9 ().-]{7,}[0-9]', 'g') loop
    d := char_length(regexp_replace(m[1], '[^0-9]', '', 'g'));
    if d >= 9 then body := replace(body, m[1], '•••'); flagged := true; end if;
  end loop;
  -- @foydalanuvchi_nomi (Telegram, Instagram)
  if body ~ '(^|[\s(,.:;!?])@[A-Za-z0-9_.]{4,}' then
    body := regexp_replace(body, '(^|[\s(,.:;!?])@[A-Za-z0-9_.]{4,}', '\1•••', 'g'); flagged := true;
  end if;
  -- haqoratli so'zlar
  for w in select pattern from private.bad_words loop
    if body ~* ('(^|[^A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9])' || w) then
      body := regexp_replace(body, '(^|[^A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9])' || w || '[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ]*', '\1****', 'gi'); flagged := true;
    end if;
  end loop;
end $$;

/** Egasining nomiga o'xshash taxallus (MINFIK, M1NF1K, мinfik, Min_Fik ...) */
create or replace function private.is_owner_nick(p text) returns boolean
language sql immutable set search_path = '' as $$ select position('minfik' in private.nick_key(p)) > 0 $$;

/** Taxallus: 3–20 belgi, email/telefon/havola/haqorat yo'q, "admin" kabi soxta nomlar yo'q (o'xshash harflar bilan ham) */
create or replace function private.check_nick(p text) returns text
language plpgsql stable set search_path = '' as $$
declare n text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')); c record; k text;
begin
  if char_length(n) < 3 or char_length(n) > 20 then raise exception 'nick_length'; end if;
  if n ~ '[<>@/\\:;"#$%^&*()+=\[\]{}|~`!?,]' or n ~ '[[:cntrl:]]' or n ~ '[​-‏‪-‮⁠-⁤﻿]' then raise exception 'nick_chars'; end if;
  if n ~ '[0-9]{5,}' then raise exception 'nick_digits'; end if;
  k := private.nick_key(n);
  if char_length(k) < 3 then raise exception 'nick_length'; end if;
  if n ~* '(admin|moder|support|owner|toshkent ?runner|оператор|админ|модер|rasmiy|official)'
     or k ~ '(admin|moder|support|owner|toshkentrunner|rasmiy|officiai)' or private.is_owner_nick(n) then raise exception 'nick_reserved'; end if;
  select * into c from private.clean_text(n);
  if c.flagged then raise exception 'nick_bad'; end if;
  return n;
end $$;

-- ---------------------------------------------------------------- foydalanuvchi yaratilganda

create or replace function private.new_player_code() returns text
language plpgsql volatile set search_path = '' as $$
declare c text; i int := 0; b bytea;
begin
  loop
    b := extensions.gen_random_bytes(6);
    select 'TR' || string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + (get_byte(b, n) % 32), 1), '' order by n)
      into c from generate_series(0, 5) n;
    exit when not exists (select 1 from public.profiles where player_code = c);
    i := i + 1; if i > 30 then raise exception 'code_failed'; end if;
  end loop;
  return c;
end $$;

/** Boshlang'ich taxallus: takrorlanmaydi (o'xshash yozuvlar bilan ham) */
create or replace function private.default_nick() returns text
language plpgsql volatile set search_path = '' as $$
declare pre text[] := array['Yuguruvchi', 'Chopqir', 'Tezkor', 'Sakrovchi', 'Uchqun', 'Shamol', 'Chaqmoq', 'Yulduz']; n text; i integer := 0;
begin
  loop
    if i < 25 then n := pre[1 + floor(random() * array_length(pre, 1))::int] || lpad((floor(random() * 10000))::int::text, 4, '0');
    else n := pre[1 + floor(random() * array_length(pre, 1))::int] || translate(substr(md5(random()::text || clock_timestamp()::text), 1, 6), '0123456789', 'abcdefghjk');
    end if;
    exit when not exists (select 1 from public.profiles where nick_key = private.nick_key(n));
    i := i + 1;
    if i > 60 then raise exception 'code_failed'; end if;
  end loop;
  return n;
end $$;

create or replace function private.make_profile(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare code text; tries integer := 0;
begin
  if exists (select 1 from public.profiles where id = p_user) then return; end if;
  code := private.new_player_code();
  loop
    begin
      insert into public.profiles (id, player_code, nickname) values (p_user, code, private.default_nick()) on conflict (id) do nothing;
      exit;
    exception when unique_violation then
      tries := tries + 1; if tries > 5 then raise; end if;
      code := private.new_player_code();
    end;
  end loop;
  insert into public.game_stats (user_id) values (p_user) on conflict do nothing;
  insert into public.activity (user_id, kind) values (p_user, 'signup');
end $$;

/** Ro'yxatdan o'tish: Google yoki mehmon (anonim). Parol va telefon bilan ro'yxatdan o'tish server tomonida rad etiladi */
create or replace function private.only_google() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(new.is_anonymous, false) and coalesce(new.raw_app_meta_data ->> 'provider', '') in ('email', 'phone') then
    raise exception 'Faqat Google yoki mehmon sifatida kirish mumkin';
  end if;
  return new;
end $$;

/** Akkauntga faqat Google kirish usuli qo'shiladi: mehmonni parolli yoki telefonli akkauntga aylantirib bo'lmaydi */
create or replace function private.only_google_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.provider not in ('google', 'anonymous') then raise exception 'Faqat Google bilan bog‘lash mumkin'; end if;
  return new;
end $$;

create or replace function private.on_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform private.make_profile(new.id);
  exception when others then
    raise warning 'profil yaratilmadi: %', sqlerrm;   -- ro'yxatdan o'tish to'xtamasin; profile_ensure() qayta yaratadi
  end;
  return new;
end $$;

drop trigger if exists tr_only_google on auth.users;
create trigger tr_only_google before insert on auth.users for each row execute function private.only_google();
drop trigger if exists tr_user_created on auth.users;
create trigger tr_user_created after insert on auth.users for each row execute function private.on_user_created();
drop trigger if exists tr_only_google_identity on auth.identities;
create trigger tr_only_google_identity before insert on auth.identities for each row execute function private.only_google_identity();

-- ---------------------------------------------------------------- bloklar

create or replace function private.ban_of(p uuid) returns public.bans
language sql stable security definer set search_path = '' as $$
  select b.* from public.bans b
  where b.user_id = p and b.lifted_at is null and (b.until is null or b.until > now())
  order by (b.scope = 'all') desc, b.until desc nulls first
  limit 1
$$;

/** Online amal uchun: kirgan, profili bor, bloklanmagan. scope = 'chat' bo'lsa chatga cheklov ham tekshiriladi */
create or replace function private.need_member(p_scope text default 'all') returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_user(); b public.bans;
begin
  if not exists (select 1 from public.profiles where id = u) then raise exception 'no_profile'; end if;
  b := private.ban_of(u);
  if b.id is not null and (b.scope = 'all' or p_scope = 'chat') then raise exception 'banned'; end if;
  return u;
end $$;

create or replace function private.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a))
$$;

-- ---------------------------------------------------------------- foydalanuvchi funksiyalari

/** Ega profili: taxallus MINFIK va ega belgisi. Ega bo'lmagan akkauntda belgi va o'xshash nom olib tashlanadi */
create or replace function private.owner_sync(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_user;
  if p.id is null then return; end if;
  if private.is_owner(p_user) then
    if p.nickname is distinct from private.owner_nick() or not p.is_owner or p.age_group is null then
      update public.profiles set nickname = private.default_nick() where nick_key = private.nick_key(private.owner_nick()) and id <> p_user;
      update public.profiles set nickname = private.owner_nick(), is_owner = true, age_group = coalesce(age_group, '18p'), nick_changed_at = now()
      where id = p_user;
      perform private.nick_changed(p_user);
    end if;
  elsif p.is_owner or private.is_owner_nick(p.nickname) then
    update public.profiles set is_owner = false, nickname = private.default_nick() where id = p_user;
    perform private.nick_changed(p_user);
  end if;
end $$;

/** Taxallus yoki rasm o'zgardi: suhbatdoshlarga realtime orqali bildiriladi (ular a'zolar ro'yxatini yangilaydi) */
create or replace function private.nick_changed(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.conversation_members set nick_rev = nick_rev + 1 where user_id = p_user and state in ('active', 'pending');
end $$;

/** Profil yo'q bo'lsa yaratadi (trigger ishlamagan holat uchun) */
create or replace function public.profile_ensure() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user();
begin
  perform private.make_profile(u);
end $$;

/** Mening holatim: profil, ega ekanligi, blok, statistika, o'qilmaganlar soni */
/** Google profil rasmi: foydalanuvchi o'zgartira oladigan user_metadata emas, Google bergan identifikator ma'lumoti; faqat googleusercontent.com */
create or replace function private.google_avatar(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select x.url from (
    select coalesce(i.identity_data ->> 'avatar_url', i.identity_data ->> 'picture') as url
    from auth.identities i where i.user_id = p_user and i.provider = 'google' limit 1) x
  where x.url ~ '^https://[A-Za-z0-9.-]+\.googleusercontent\.com/[^\s"''<>]*$' and char_length(x.url) <= 500
$$;

create or replace function public.me() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_user(); p public.profiles; b public.bans; s public.game_stats; usr auth.users; r jsonb;
begin
  perform private.owner_sync(u);
  select * into p from public.profiles where id = u;
  if p.id is null then return jsonb_build_object('profile', null); end if;
  select * into usr from auth.users where id = u;
  b := private.ban_of(u);
  select * into s from public.game_stats where user_id = u;
  r := jsonb_build_object(
    'profile', jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_kind', p.avatar_kind,
      'avatar_url', p.avatar_url, 'age_group', p.age_group, 'dm_policy', p.dm_policy, 'show_online', p.show_online,
      'created_at', p.created_at, 'email', usr.email, 'google_avatar', private.google_avatar(u),
      'owner', p.is_owner, 'guest', coalesce(usr.is_anonymous, false),
      'nick_changed_at', p.nick_changed_at),
    'is_admin', private.is_owner(u),
    'friends', (select count(*) from public.friendships f where (f.user_a = u or f.user_b = u) and f.status = 'accepted'),
    'friend_requests', (select count(*) from public.friendships f where (f.user_a = u or f.user_b = u) and f.status = 'pending' and f.requested_by <> u),
    'ban', case when b.id is null then null else jsonb_build_object('scope', b.scope, 'reason', b.reason, 'until', b.until, 'since', b.created_at) end,
    'stats', case when s.user_id is null then null else jsonb_build_object('runs', s.runs, 'best_distance', s.best_distance, 'best_score', s.best_score,
      'total_distance', s.total_distance, 'total_coins', s.total_coins, 'play_seconds', s.play_seconds, 'max_region', s.max_region,
      'imported', s.imported is not null, 'last_run_at', s.last_run_at) end,
    'blocked', coalesce((select jsonb_agg(blocked) from public.user_blocks where blocker = u), '[]'::jsonb),
    'unread_notifications', (select count(*) from public.user_notifications where user_id = u and read_at is null),
    'server_time', now());
  return r;
end $$;

/** Birinchi sozlash: taxallus va yosh guruhi (chat uchun majburiy) */
create or replace function public.profile_setup(p_nickname text, p_age_group text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_member(); n text;
begin
  if p_age_group not in ('u13', '13_17', '18p') then raise exception 'bad_age'; end if;
  if private.is_owner(u) then
    -- egasining taxallusi doim MINFIK
    update public.profiles set age_group = p_age_group where id = u;
    perform private.owner_sync(u);
  else
    if private.is_owner_nick(p_nickname) then
      perform private.security_event('owner_impersonation', 'profile_setup', jsonb_build_object('nick', left(p_nickname, 40)));
      perform set_config('tr.denied', 'nick_reserved', true);
      return private.denied();
    end if;
    n := private.check_nick(p_nickname);
    if exists (select 1 from public.profiles where nick_key = private.nick_key(n) and id <> u) then raise exception 'nick_taken'; end if;
    begin
      update public.profiles set nickname = n, age_group = p_age_group,
        dm_policy = case when p_age_group = '18p' then dm_policy else (case when dm_policy = 'everyone' then 'requests' else dm_policy end) end,
        nick_changed_at = now()
      where id = u;
    exception when unique_violation then raise exception 'nick_taken';
    end;
    perform private.nick_changed(u);
  end if;
  insert into public.activity (user_id, kind, meta) values (u, 'setup', jsonb_build_object('age_group', p_age_group));
  return public.me();
end $$;

create or replace function public.profile_update(p_nickname text default null, p_dm_policy text default null, p_show_online boolean default null,
  p_avatar_kind text default null, p_avatar_url text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_member(); p public.profiles; n text; pre text;
begin
  select * into p from public.profiles where id = u;
  if p_nickname is not null and p_nickname is distinct from p.nickname then
    if p.is_owner then raise exception 'nick_locked'; end if;
    if private.is_owner_nick(p_nickname) then
      perform private.security_event('owner_impersonation', 'profile_update', jsonb_build_object('nick', left(p_nickname, 40)));
      perform set_config('tr.denied', 'nick_reserved', true);
      return private.denied();
    end if;
    n := private.check_nick(p_nickname);
    if (select count(*) from public.activity where user_id = u and kind = 'nick' and created_at > now() - interval '1 day') >= 5 then raise exception 'rate_limit'; end if;
    if exists (select 1 from public.profiles where nick_key = private.nick_key(n) and id <> u) then raise exception 'nick_taken'; end if;
    begin
      update public.profiles set nickname = n, nick_changed_at = now() where id = u;
    exception when unique_violation then raise exception 'nick_taken';
    end;
    insert into public.activity (user_id, kind, meta) values (u, 'nick', jsonb_build_object('from', p.nickname, 'to', n));
    perform private.nick_changed(u);
  end if;
  if p_dm_policy is not null then
    if p_dm_policy not in ('everyone', 'friends', 'requests', 'nobody') then raise exception 'bad_value'; end if;
    if p_dm_policy = 'everyone' and coalesce(p.age_group, 'u13') <> '18p' then raise exception 'minor_policy'; end if;
    update public.profiles set dm_policy = p_dm_policy where id = u;
  end if;
  if p_show_online is not null then update public.profiles set show_online = p_show_online where id = u; end if;
  if p_avatar_kind is not null then
    if p_avatar_kind = 'initials' then
      update public.profiles set avatar_kind = 'initials', avatar_url = null where id = u;
    elsif p_avatar_kind = 'google' then
      if private.google_avatar(u) is null then raise exception 'bad_avatar'; end if;
      update public.profiles set avatar_kind = 'google', avatar_url = private.google_avatar(u) where id = u;
    elsif p_avatar_kind = 'upload' then
      -- faqat shu loyiha omboridagi o'z papkasidan (avatars/<id>/...) fayl qabul qilinadi: begona serverga havola bo'lmaydi
      pre := private.public_storage() || 'avatars/' || u::text || '/';
      if p_avatar_url is null or left(p_avatar_url, char_length(pre)) <> pre or substr(p_avatar_url, char_length(pre) + 1) !~ '^[A-Za-z0-9._-]{1,80}$' then
        raise exception 'bad_avatar';
      end if;
      update public.profiles set avatar_kind = 'upload', avatar_url = p_avatar_url where id = u;
    else
      raise exception 'bad_value';
    end if;
    perform private.nick_changed(u);
  end if;
  return public.me();
end $$;

/** Ilova ochiq paytida har daqiqada: "online" holati, versiya, sessiya tarixi, nishonlar soni */
create or replace function public.touch(p_version text default null, p_platform text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user(); last_s timestamptz;
begin
  if not exists (select 1 from public.profiles where id = u) then perform private.make_profile(u); end if;
  perform private.owner_sync(u);
  update public.profiles set last_seen_at = now(), last_version = left(coalesce(p_version, last_version), 20),
    last_platform = left(coalesce(p_platform, last_platform), 20) where id = u;
  select max(created_at) into last_s from public.activity where user_id = u and kind = 'session';
  if last_s is null or last_s < now() - interval '30 minutes' then
    insert into public.activity (user_id, kind, meta) values (u, 'session', jsonb_build_object('v', left(p_version, 20), 'p', left(p_platform, 20)));
  end if;
  return jsonb_build_object(
    'unread_notifications', (select count(*) from public.user_notifications where user_id = u and read_at is null),
    'ban', (select case when b.id is null then null else jsonb_build_object('scope', b.scope, 'reason', b.reason, 'until', b.until) end from private.ban_of(u) b),
    'is_admin', private.is_owner(u),
    'friend_requests', (select count(*) from public.friendships f where (f.user_a = u or f.user_b = u) and f.status = 'pending' and f.requested_by <> u));
end $$;

/** Yugurish natijasi (mantiqiy chegaralar bilan); 8 soniyadan tez-tez yozilmaydi */
create or replace function public.game_submit_run(p_distance integer, p_score bigint, p_coins integer, p_seconds integer, p_region integer, p_version text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_member(); last_r timestamptz;
begin
  if p_distance is null or p_distance < 0 or p_distance > 500000 or p_seconds < 0 or p_seconds > 14400
     or p_coins < 0 or p_coins > 200000 or p_score < 0 or p_score > 100000000 or p_region < 0 or p_region > 64 then
    raise exception 'bad_value';
  end if;
  select last_run_at into last_r from public.game_stats where user_id = u;
  if last_r is not null and last_r > now() - interval '8 seconds' then raise exception 'rate_limit'; end if;
  insert into public.game_stats (user_id) values (u) on conflict do nothing;
  update public.game_stats set runs = runs + 1, best_distance = greatest(best_distance, p_distance), best_score = greatest(best_score, p_score),
    total_distance = total_distance + p_distance, total_coins = total_coins + p_coins, play_seconds = play_seconds + p_seconds,
    max_region = greatest(max_region, p_region), last_run_at = now(), updated_at = now()
  where user_id = u;
  insert into public.activity (user_id, kind, meta)
  values (u, 'run', jsonb_build_object('m', p_distance, 's', p_score, 'c', p_coins, 't', p_seconds, 'r', p_region, 'v', left(p_version, 20)));
end $$;

/** Qurilmadagi oldingi natijalarni bir marta qo'shish (ro'yxatdan o'tgunga qadar o'ynalganlar) */
create or replace function public.game_import_local(p_runs integer, p_distance bigint, p_coins bigint, p_best integer, p_best_score bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_member();
begin
  if p_runs < 0 or p_runs > 100000 or p_distance < 0 or p_distance > 1000000000 or p_coins < 0 or p_coins > 100000000
     or p_best < 0 or p_best > 500000 or p_best_score < 0 or p_best_score > 100000000 then raise exception 'bad_value'; end if;
  insert into public.game_stats (user_id) values (u) on conflict do nothing;
  update public.game_stats set runs = runs + p_runs, total_distance = total_distance + p_distance, total_coins = total_coins + p_coins,
    best_distance = greatest(best_distance, p_best), best_score = greatest(best_score, p_best_score),
    imported = jsonb_build_object('runs', p_runs, 'distance', p_distance, 'coins', p_coins, 'best', p_best, 'best_score', p_best_score, 'at', now()),
    updated_at = now()
  where user_id = u and imported is null;
end $$;

/** Mijozdagi xatolar (kirmagan o'yinchilardan ham): foydalanuvchiga soatiga 20 ta, umumiy soatiga 600 ta */
create or replace function public.log_error(p_message text, p_stack text default null, p_version text default null, p_platform text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if p_message is null or btrim(p_message) = '' then return; end if;
  if u is not null and (select count(*) from public.error_logs where user_id = u and created_at > now() - interval '1 hour') >= 20 then return; end if;
  if (select count(*) from public.error_logs where created_at > now() - interval '1 hour') >= 600 then return; end if;
  insert into public.error_logs (user_id, message, stack, version, platform)
  values (u, left(p_message, 500), left(p_stack, 4000), left(p_version, 20), left(p_platform, 40));
end $$;

-- ---------------------------------------------------------------- bildirishnomalar (o'yinchi tomoni)

create or replace function public.notif_list(p_before bigint default null, p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_user();
begin
  return coalesce((select jsonb_agg(x order by x.id desc) from (
    select n.id, n.kind, n.title, n.body, n.data, n.created_at, n.read_at from public.user_notifications n
    where n.user_id = u and (p_before is null or n.id < p_before)
    order by n.id desc limit least(greatest(p_limit, 1), 100)) x), '[]'::jsonb);
end $$;

create or replace function public.notif_read(p_ids bigint[] default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user(); n integer;
begin
  update public.user_notifications set read_at = now()
  where user_id = u and read_at is null and (p_ids is null or id = any (p_ids));
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- bloklash (o'yinchilar orasida)

create or replace function public.user_block(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_member();
begin
  if p_user = u then raise exception 'bad_value'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  if (select count(*) from public.user_blocks where blocker = u) >= 500 then raise exception 'limit'; end if;
  insert into public.user_blocks (blocker, blocked) values (u, p_user) on conflict do nothing;
  delete from public.friendships where user_a = least(u, p_user) and user_b = greatest(u, p_user);
  insert into public.activity (user_id, kind, meta) values (u, 'block_user', jsonb_build_object('user', p_user));
end $$;

create or replace function public.user_unblock(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user();
begin
  delete from public.user_blocks where blocker = u and blocked = p_user;
end $$;

create or replace function public.blocked_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_user();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'code', p.player_code, 'avatar_url', p.avatar_url, 'at', b.created_at) order by b.created_at desc)
    from public.user_blocks b join public.profiles p on p.id = b.blocked where b.blocker = u), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- Android fon bildirishnomalari

create or replace function public.push_register(p_device uuid, p_secret text, p_platform text default 'android', p_version text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_member(); h text; d private.push_devices;
begin
  if p_device is null or p_secret is null or char_length(p_secret) < 32 or p_platform not in ('android', 'web') then raise exception 'bad_value'; end if;
  h := encode(extensions.digest(p_secret, 'sha256'), 'hex');
  select * into d from private.push_devices where id = p_device;
  if d.id is not null and d.secret_hash <> h then raise exception 'device_conflict'; end if;
  if d.id is null and (select count(*) from private.push_devices where user_id = u) >= 5 then
    delete from private.push_devices where id in (select id from private.push_devices where user_id = u order by coalesce(last_poll_at, created_at) limit 1);
  end if;
  insert into private.push_devices (id, user_id, platform, kind, secret_hash, app_version, last_notif_id, last_msg_id)
  values (p_device, u, p_platform, 'poll', h, left(p_version, 20),
    coalesce((select max(id) from public.user_notifications where user_id = u), 0),
    coalesce((select max(id) from public.messages), 0))
  on conflict (id) do update set user_id = excluded.user_id, enabled = true, app_version = excluded.app_version,
    last_notif_id = case when private.push_devices.user_id = excluded.user_id then private.push_devices.last_notif_id else excluded.last_notif_id end,
    last_msg_id = case when private.push_devices.user_id = excluded.user_id then private.push_devices.last_msg_id else excluded.last_msg_id end;
end $$;

create or replace function public.push_unregister(p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.need_user();
begin
  delete from private.push_devices where id = p_device and user_id = u;
end $$;

/** Taxallus bo'shmi (yozayotganda tekshirish uchun; daqiqasiga 30 marta) */
create or replace function public.nick_check(p_nickname text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_member(); n text;
begin
  if not private.rate('nick:' || u::text, 30, 60) then return jsonb_build_object('ok', false, 'code', 'rate_limit'); end if;
  if private.is_owner(u) then return jsonb_build_object('ok', false, 'code', 'nick_locked'); end if;
  begin
    n := private.check_nick(p_nickname);
  exception when raise_exception then
    return jsonb_build_object('ok', false, 'code', sqlerrm);
  end;
  if exists (select 1 from public.profiles where nick_key = private.nick_key(n) and id <> u) then return jsonb_build_object('ok', false, 'code', 'nick_taken'); end if;
  return jsonb_build_object('ok', true, 'nickname', n);
end $$;
