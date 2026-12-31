-- =====================================================================================================================
-- TOSHKENT RUNNER 2.1.0 — o'yin serveri va MAXFIY ADMIN PANEL
-- =====================================================================================================================
-- 2.0 dagi chat, profil, do'stlar, ovozli qo'ng'iroq va Google bilan kiriladigan eski ega paneli butunlay olib tashlanadi.
-- Endi:
--   * har bir qurilma birinchi ochilishda o'z-o'zidan o'yinchi ID oladi (kirish oynasi yo'q): statistika, mukofotlar va
--     xabarlar shu ID ga bog'lanadi; o'yinchi ID ni sozlamalarda ko'radi;
--   * o'yin sozlamalari (narx, chegirma, yoqish/o'chirish, tezlik, bonuslar, missiya mukofotlari, tadbirlar, bildirishnoma,
--     reklama) serverda turadi va hamma o'yinchiga boradi;
--   * admin paneli paroli faqat shu bazada bcrypt izi bo'lib saqlanadi (repozitoriyda ham, o'yin kodida ham yo'q).
--     Kirish urinishlari cheklanadi, har bir kirish va har bir muhim o'zgarish o'chirib bo'lmaydigan jurnalga yoziladi.
--   * Barcha admin funksiyalari serverda sessiya kalitini tekshiradi: interfeysni chetlab so'rov yuborilsa ham rad etiladi.
-- Ma'lumot yozish faqat SECURITY DEFINER funksiyalar orqali; jadvallarda RLS yoqilgan, mijozga to'g'ridan-to'g'ri ruxsat yo'q.

-- ---------------------------------------------------------------------------------------------------------------------
-- 0) Eski online qismni olib tashlash (2.0: chat, profil, do'stlar, qo'ng'iroq, Google + MFA ega paneli)
-- ---------------------------------------------------------------------------------------------------------------------
do $$
declare r record;
begin
  -- rejalashtirilgan ishlar
  begin
    perform cron.unschedule(j.jobname) from cron.job j where j.jobname in ('tr-backup-daily', 'tr-maintenance', 'tr-guest-cleanup');
  exception when others then null;
  end;
  -- Google/mehmon kirishi uchun auth triggerlari
  drop trigger if exists tr_only_google on auth.users;
  drop trigger if exists tr_user_created on auth.users;
  drop trigger if exists tr_only_google_identity on auth.identities;
  -- realtime nashri
  for r in select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
           and tablename in ('user_notifications', 'conversations', 'conversation_members', 'messages', 'calls') loop
    execute format('alter publication supabase_realtime drop table public.%I', r.tablename);
  end loop;
  -- fayl ombori va realtime kanal qoidalari (chat rasmlari, profil rasmlari, chat/qo'ng'iroq kanallari)
  for r in select schemaname, tablename, policyname from pg_policies
           where (schemaname = 'storage' and tablename = 'objects' or schemaname = 'realtime' and tablename = 'messages') and policyname like 'tr %' loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
  begin
    update storage.buckets set public = false where id in ('avatars', 'chat-media');
  exception when others then null;
  end;
end $$;

drop table if exists public.messages, public.conversation_members, public.conversations, public.reports, public.moderation_access,
  public.friendships, public.calls, public.user_notifications, public.notifications, public.bans, public.user_blocks, public.activity,
  public.game_stats, public.security_events, public.admin_audit, public.error_logs, public.profiles cascade;
drop table if exists private.backups, private.bad_words, private.push_devices cascade;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' loop
    execute format('drop function if exists %s cascade', r.f);
  end loop;
  for r in select p.oid::regprocedure as f from pg_proc p where p.pronamespace = 'private'::regnamespace and p.prokind = 'f' loop
    execute format('drop function if exists %s cascade', r.f);
  end loop;
end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (key text primary key, value jsonb, updated_at timestamptz not null default now(), updated_by uuid);
create table if not exists private.rate_hits (key text not null, window_start timestamptz not null, hits integer not null default 0, primary key (key, window_start));
delete from private.settings where key in ('turn');

-- ---------------------------------------------------------------------------------------------------------------------
-- 1) Yordamchilar
-- ---------------------------------------------------------------------------------------------------------------------

/** So'rov kelgan IP va brauzer (Supabase API sarlavhalaridan) */
create function private.req_meta(out ip text, out ua text)
language plpgsql stable set search_path = '' as $$
declare h jsonb;
begin
  begin h := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then h := null; end;
  ip := nullif(left(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', btrim(split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1))), 64), '');
  ua := left(h ->> 'user-agent', 200);
end $$;

/** Qat'iy oynali tezlik cheklovi: true — ruxsat, false — chegaradan oshdi */
create function private.rate(p_key text, p_limit integer, p_seconds integer) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds); n integer;
begin
  insert into private.rate_hits (key, window_start, hits) values (left(p_key, 120), w, 1)
  on conflict (key, window_start) do update set hits = private.rate_hits.hits + 1
  returning hits into n;
  return n <= p_limit;
end $$;

/** Rad javobi: mijoz {"_denied": sabab} ni xato sifatida ko'rsatadi (jurnal yozuvi bekor bo'lmasligi uchun istisno emas) */
create function private.denied() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('_denied', coalesce(nullif(current_setting('tr.denied', true), ''), 'admin_required')) $$;

create function private.sha(p text) returns text
language sql immutable set search_path = '' as $$ select encode(extensions.digest(p, 'sha256'), 'hex') $$;

/** Toshkent vaqti bo'yicha bugungi sana va kun boshlanishi */
create function private.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Tashkent')::date $$;
create function private.day_start() returns timestamptz
language sql stable set search_path = '' as $$ select (private.today()::timestamp at time zone 'Asia/Tashkent') $$;

/** Toza matn: boshqaruv belgilarisiz, chetlari kesilgan */
create function private.clean(p text, p_max integer) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(left(regexp_replace(coalesce(p, ''), '[\u0001-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]', ' ', 'g'), p_max)), '') $$;

/** Matndan son (noto'g'ri bo'lsa — null) */
create function private.to_num(p text) returns numeric
language plpgsql immutable set search_path = '' as $$
begin
  return p::numeric;
exception when others then return null;
end $$;

/** Ko'p qatorli toza matn (xabar matni): faqat \n saqlanadi */
create function private.clean_text(p text, p_max integer) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(left(regexp_replace(replace(coalesce(p, ''), E'\r', ''), '[\u0001-\u0009\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]', ' ', 'g'), p_max)), '') $$;

/** O'zgartirib bo'lmaydigan jurnal: tahrir taqiqlangan, o'chirish faqat texnik xizmatda (eski yozuvlar) */
create function private.append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and current_setting('tr.maint', true) = '1' then return old; end if;
  raise exception 'append_only';
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 2) O'yinchilar (har bir qurilma)
-- ---------------------------------------------------------------------------------------------------------------------
create table public.players (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  secret_hash text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  platform text, version text, lang text,
  referrer text,                                   -- birinchi ochilishdagi reklama/kampaniya manbasi (?ref= yoki utm_source)
  runs integer not null default 0,
  best_distance integer not null default 0,
  best_score bigint not null default 0,
  total_distance bigint not null default 0,
  total_seconds bigint not null default 0,
  coins_earned bigint not null default 0,          -- yugurishlarda yig'ilgan tangalar (jami)
  diamonds_earned bigint not null default 0,       -- yugurishlarda yig'ilgan olmoslar (jami)
  coins bigint not null default 0,                 -- oxirgi ma'lum balans (qurilma xabar beradi)
  diamonds bigint not null default 0,
  sub_tier text check (sub_tier in ('premium', 'vip')),
  sub_until timestamptz
);
create index players_last_seen on public.players (last_seen_at desc);
create index players_created on public.players (created_at desc);
create index players_best on public.players (best_distance desc);

create table public.player_runs (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  client_id uuid not null,
  at timestamptz not null default now(),
  distance integer not null, score bigint not null, coins integer not null, diamonds integer not null, seconds integer not null,
  unique (player_id, client_id)
);
create index player_runs_at on public.player_runs (at);

create table public.player_days (
  day date not null,
  player_id uuid not null references public.players (id) on delete cascade,
  primary key (day, player_id)
);

create table public.error_logs (
  id bigint generated always as identity primary key,
  player_id uuid references public.players (id) on delete set null,
  message text not null, stack text, version text, platform text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------------------------
-- 3) O'yin sozlamalari, tadbirlar, reklama, mukofotlar, xabarlar
-- ---------------------------------------------------------------------------------------------------------------------
create table private.config (
  section text primary key check (section in ('prices', 'economy', 'missions', 'speed', 'powers', 'shop', 'notice')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into private.settings (key, value) values ('config_version', '1'::jsonb) on conflict (key) do nothing;

create table public.game_events (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 2 and 60),
  body text not null default '' check (char_length(body) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  coin_mul numeric(4, 2) not null default 1 check (coin_mul between 1 and 5),
  diamond_mul numeric(4, 2) not null default 1 check (diamond_mul between 1 and 5),
  shop_discount integer not null default 0 check (shop_discount between 0 and 90),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.ads (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 2 and 60),
  body text not null default '' check (char_length(body) <= 200),
  button text not null default 'Batafsil' check (char_length(button) between 1 and 24),
  url text not null check (char_length(url) <= 500 and url ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{2,5})?([/?#][^\s]*)?$'),
  placements text[] not null check (cardinality(placements) between 1 and 4 and placements <@ array['menu', 'shop', 'over', 'popup']),
  image bytea,
  image_type text check (image_type in ('image/webp', 'image/jpeg', 'image/png')),
  image_ver integer not null default 0,
  enabled boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  priority integer not null default 0 check (priority between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (image is null or octet_length(image) <= 300000),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table public.ad_events (
  ad_id bigint not null references public.ads (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('view', 'click')),
  n integer not null default 1,
  primary key (ad_id, player_id, day, kind)
);

create table public.grants (
  id bigint generated always as identity primary key,
  audience text not null check (audience in ('one', 'selected', 'all', 'subscribers', 'vip', 'welcome')),
  coins integer not null default 0 check (coins between 0 and 1000000),
  diamonds integer not null default 0 check (diamonds between 0 and 100000),
  note text not null default '' check (char_length(note) <= 200),
  targets integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  check (coins > 0 or diamonds > 0)
);
create table public.grant_targets (
  grant_id bigint not null references public.grants (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  claimed_at timestamptz,
  primary key (grant_id, player_id)
);
create index grant_targets_open on public.grant_targets (player_id) where claimed_at is null;

create table public.admin_messages (
  id bigint generated always as identity primary key,
  audience text not null check (audience in ('one', 'selected', 'all', 'subscribers', 'vip')),
  title text not null check (char_length(title) between 2 and 60),
  body text not null check (char_length(body) between 1 and 500),
  targets integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create table public.admin_message_targets (
  message_id bigint not null references public.admin_messages (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  read_at timestamptz,
  primary key (message_id, player_id)
);
create index admin_message_targets_open on public.admin_message_targets (player_id) where read_at is null;

-- ---------------------------------------------------------------------------------------------------------------------
-- 4) Admin: parol (faqat bcrypt izi), sessiyalar, kirishlar va o'zgarishlar jurnali, zaxira
-- ---------------------------------------------------------------------------------------------------------------------
create table private.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ip text, ua text,
  revoked_at timestamptz
);

create table public.admin_logins (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  ok boolean not null,
  reason text not null check (reason in ('ok', 'bad_password', 'locked', 'not_configured', 'logout', 'expired', 'unlock')),
  ip text, ua text
);
create index admin_logins_fail on public.admin_logins (at) where not ok;
create trigger tr_admin_logins_lock before update or delete on public.admin_logins for each row execute function private.append_only();

create table public.admin_changes (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  session_id uuid,
  action text not null,
  target text,
  detail jsonb not null default '{}'::jsonb,
  ip text
);
create trigger tr_admin_changes_lock before update or delete on public.admin_changes for each row execute function private.append_only();

create table private.backups (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('auto', 'manual')),
  created_at timestamptz not null default now(),
  note text,
  counts jsonb not null default '{}'::jsonb,
  data jsonb not null
);

-- hamma jadvalda RLS; mijozga to'g'ridan-to'g'ri ruxsat yo'q (faqat quyidagi funksiyalar orqali)
alter table public.players enable row level security;
alter table public.player_runs enable row level security;
alter table public.player_days enable row level security;
alter table public.error_logs enable row level security;
alter table public.game_events enable row level security;
alter table public.ads enable row level security;
alter table public.ad_events enable row level security;
alter table public.grants enable row level security;
alter table public.grant_targets enable row level security;
alter table public.admin_messages enable row level security;
alter table public.admin_message_targets enable row level security;
alter table public.admin_logins enable row level security;
alter table public.admin_changes enable row level security;
alter table private.config enable row level security;
alter table private.admin_sessions enable row level security;
alter table private.backups enable row level security;
alter table private.settings enable row level security;
alter table private.rate_hits enable row level security;

-- ---------------------------------------------------------------------------------------------------------------------
-- 5) O'yinchi funksiyalari (o'yin o'zi chaqiradi; kalit: o'yinchi ID + maxfiy kalit)
-- ---------------------------------------------------------------------------------------------------------------------

/** O'yinchi kalitini tekshiradi; noto'g'ri bo'lsa — 'player_auth' */
create function private.player(p_id uuid, p_secret text) returns public.players
language plpgsql stable security definer set search_path = '' as $$
declare p public.players;
begin
  if p_id is null or p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then raise exception 'player_auth'; end if;
  select * into p from public.players where id = p_id;
  if p.id is null or p.secret_hash <> private.sha(p_secret) then raise exception 'player_auth'; end if;
  return p;
end $$;

/** Qisqa o'yinchi kodi: 8 belgi (o'xshash 0/O, 1/I belgilarsiz), masalan K7QF-39XM */
create function private.new_code() returns text
language plpgsql volatile set search_path = '' as $$
declare a constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(8); s text := ''; i integer;
begin
  for i in 0..7 loop s := s || substr(a, (get_byte(b, i) % 32) + 1, 1); if i = 3 then s := s || '-'; end if; end loop;
  return s;
end $$;

create function private.cfg(p_section text) returns jsonb
language sql stable security definer set search_path = '' as $$ select coalesce((select value from private.config where section = p_section), '{}'::jsonb) $$;

/** Birinchi ochilish: yangi o'yinchi ID va maxfiy kalit (kalit faqat bir marta qaytariladi, serverda izi saqlanadi) */
create function public.tr_register(p_platform text default null, p_version text default null, p_lang text default null, p_ref text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m record; sec text := encode(extensions.gen_random_bytes(32), 'hex'); pid uuid; c text; k integer := 0; e jsonb; g bigint;
begin
  select * into m from private.req_meta();
  if not private.rate('reg:' || coalesce(m.ip, '?'), 20, 3600) or not private.rate('reg:all', 3000, 3600) then raise exception 'rate_limit'; end if;
  loop
    k := k + 1; c := private.new_code();
    begin
      insert into public.players (code, secret_hash, platform, version, lang, referrer)
      values (c, private.sha(sec), private.clean(p_platform, 24), private.clean(p_version, 16), private.clean(p_lang, 5),
              nullif(left(lower(regexp_replace(coalesce(p_ref, ''), '[^A-Za-z0-9_.-]', '', 'g')), 40), ''))
      returning id into pid;
      exit;
    exception when unique_violation then if k >= 6 then raise; end if;
    end;
  end loop;
  insert into public.player_days (day, player_id) values (private.today(), pid) on conflict do nothing;
  -- yangi o'yinchiga sovg'a (admin belgilagan bo'lsa)
  e := private.cfg('economy');
  if coalesce(round(private.to_num(e ->> 'welcomeCoins')), 0) > 0 or coalesce(round(private.to_num(e ->> 'welcomeDiamonds')), 0) > 0 then
    insert into public.grants (audience, coins, diamonds, note, targets)
    values ('welcome', least(coalesce(round(private.to_num(e ->> 'welcomeCoins'))::integer, 0), 100000),
            least(coalesce(round(private.to_num(e ->> 'welcomeDiamonds'))::integer, 0), 1000), 'Xush kelibsiz sovg''asi', 1)
    returning id into g;
    insert into public.grant_targets (grant_id, player_id) values (g, pid);
  end if;
  return jsonb_build_object('id', pid, 'secret', sec, 'code', c);
end $$;

/** Muntazam aloqa (o'yin ochiq turganda ~3 daqiqada): online holat, balanslar, obuna; javobda — yangi mukofot va xabarlar */
create function public.tr_sync(p_id uuid, p_secret text, p_state jsonb default '{}'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.players := private.player(p_id, p_secret); s jsonb := coalesce(p_state, '{}'::jsonb); tier text; until timestamptz;
begin
  if not private.rate('sync:' || p.id, 60, 600) then raise exception 'rate_limit'; end if;
  tier := s ->> 'sub';
  until := to_timestamp(least(greatest(coalesce(private.to_num(s ->> 'subUntil'), 0), 0), extract(epoch from now() + interval '400 days') * 1000) / 1000.0);
  if tier not in ('premium', 'vip') or until is null or until <= now() then tier := null; until := null; end if;
  update public.players set last_seen_at = now(),
    platform = coalesce(private.clean(s ->> 'platform', 24), platform), version = coalesce(private.clean(s ->> 'version', 16), version),
    lang = coalesce(private.clean(s ->> 'lang', 5), lang),
    coins = least(greatest(coalesce(round(private.to_num(s ->> 'coins'))::bigint, coins), 0), 1000000000),
    diamonds = least(greatest(coalesce(round(private.to_num(s ->> 'diamonds'))::bigint, diamonds), 0), 100000000),
    sub_tier = tier, sub_until = until
  where id = p.id;
  insert into public.player_days (day, player_id) values (private.today(), p.id) on conflict do nothing;
  return jsonb_build_object(
    'code', p.code,
    'config_version', coalesce((select (value #>> '{}')::bigint from private.settings where key = 'config_version'), 1),
    'server_time', now(),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'note', g.note, 'at', g.created_at) order by g.id)
        from public.grant_targets t join public.grants g on g.id = t.grant_id
        where t.player_id = p.id and t.claimed_at is null and g.expires_at > now()), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(x order by (x ->> 'id')::bigint) from (
        select jsonb_build_object('id', m.id, 'title', m.title, 'body', m.body, 'at', m.created_at) x
        from public.admin_message_targets t join public.admin_messages m on m.id = t.message_id
        where t.player_id = p.id and t.read_at is null and m.expires_at > now() order by m.id limit 10) q), '[]'::jsonb));
end $$;

/** Tugagan yugurish (statistika uchun). client_id — qayta yuborilsa ikki marta hisoblanmaydi */
create function public.tr_run(p_id uuid, p_secret text, p_run jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.players := private.player(p_id, p_secret); cid uuid; d integer; sc bigint; co integer; di integer; se integer; n integer;
begin
  if not private.rate('run:' || p.id, 8, 60) or not private.rate('runday:' || p.id, 1500, 86400) then raise exception 'rate_limit'; end if;
  begin
    cid := (p_run ->> 'id')::uuid;
    d := (p_run ->> 'distance')::integer; sc := (p_run ->> 'score')::bigint; co := (p_run ->> 'coins')::integer;
    di := coalesce((p_run ->> 'diamonds')::integer, 0); se := (p_run ->> 'seconds')::integer;
  exception when others then raise exception 'bad_value';
  end;
  if cid is null or d is null or sc is null or co is null or se is null then raise exception 'bad_value'; end if;
  -- ishonarli qiymatlar (eng tez yugurish ~62 m/s, tangalar va olmoslar masofaga mutanosib)
  if d not between 0 and 300000 or se not between 0 and 36000 or sc not between 0 and 2000000000 or co not between 0 and 200000 or di not between 0 and 2000
     or d > se * 70 + 150 or co > d * 5 + 2000 or di > d / 5 + 300 then raise exception 'bad_value'; end if;
  insert into public.player_runs (player_id, client_id, distance, score, coins, diamonds, seconds)
  values (p.id, cid, d, sc, co, di, se) on conflict (player_id, client_id) do nothing;
  get diagnostics n = row_count;
  if n = 1 then
    update public.players set runs = runs + 1, best_distance = greatest(best_distance, d), best_score = greatest(best_score, sc),
      total_distance = total_distance + d, total_seconds = total_seconds + se, coins_earned = coins_earned + co,
      diamonds_earned = diamonds_earned + di, last_seen_at = now()
    where id = p.id;
    insert into public.player_days (day, player_id) values (private.today(), p.id) on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'new', n = 1);
end $$;

/** Mukofotni olish. Takror so'ralsa ham bir marta hisoblanadi ("already": true qaytadi, o'yin o'zi ikkinchi marta qo'shmaydi) */
create function public.tr_claim(p_id uuid, p_secret text, p_grant bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.players := private.player(p_id, p_secret); g public.grants; n integer;
begin
  if not private.rate('claim:' || p.id, 60, 600) then raise exception 'rate_limit'; end if;
  select * into g from public.grants where id = p_grant;
  if g.id is null or not exists (select 1 from public.grant_targets where grant_id = p_grant and player_id = p.id) then raise exception 'not_found'; end if;
  update public.grant_targets set claimed_at = now() where grant_id = g.id and player_id = p.id and claimed_at is null and g.expires_at > now();
  get diagnostics n = row_count;
  if n = 0 then
    if exists (select 1 from public.grant_targets where grant_id = g.id and player_id = p.id and claimed_at is not null) then
      return jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'note', g.note, 'already', true);
    end if;
    raise exception 'expired';
  end if;
  return jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'note', g.note, 'already', false);
end $$;

/** Xabar o'qildi */
create function public.tr_read(p_id uuid, p_secret text, p_message bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.players := private.player(p_id, p_secret);
begin
  update public.admin_message_targets set read_at = coalesce(read_at, now()) where message_id = p_message and player_id = p.id;
  return jsonb_build_object('ok', found);
end $$;

/** Reklama ko'rildi / bosildi (bir o'yinchidan kuniga ko'pi bilan 20 ko'rish va 10 bosish hisoblanadi) */
create function public.tr_ad_event(p_id uuid, p_secret text, p_ad bigint, p_kind text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.players := private.player(p_id, p_secret);
begin
  if p_kind not in ('view', 'click') then raise exception 'bad_value'; end if;
  if not exists (select 1 from public.ads where id = p_ad) then raise exception 'not_found'; end if;
  insert into public.ad_events (ad_id, player_id, day, kind, n) values (p_ad, p.id, private.today(), p_kind, 1)
  on conflict (ad_id, player_id, day, kind) do update
    set n = least(public.ad_events.n + 1, case when excluded.kind = 'view' then 20 else 10 end);
  return jsonb_build_object('ok', true);
end $$;

/** Hamma o'yinchiga beriladigan o'yin sozlamalari (versiya o'zgarganda o'yin qayta oladi) */
create function public.tr_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', coalesce((select (value #>> '{}')::bigint from private.settings where key = 'config_version'), 1),
    'sections', coalesce((select jsonb_object_agg(section, value) from private.config), '{}'::jsonb),
    'payments', false,           -- to'lov tizimi (Click/Payme/Google Play) ulanmagan: pullik paketlar o'yinchiga ko'rsatilmaydi
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'body', e.body, 'from', e.starts_at, 'to', e.ends_at,
        'coinMul', e.coin_mul, 'diamondMul', e.diamond_mul, 'discount', e.shop_discount) order by e.starts_at)
      from public.game_events e where e.enabled and e.ends_at > now() and e.starts_at < now() + interval '30 days'), '[]'::jsonb),
    'ads', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'body', a.body, 'button', a.button, 'url', a.url,
        'placements', to_jsonb(a.placements), 'img', case when a.image is null then 0 else a.image_ver end, 'priority', a.priority,
        'to', a.ends_at) order by a.priority desc, a.id desc)
      from public.ads a where a.enabled and (a.starts_at is null or a.starts_at <= now()) and (a.ends_at is null or a.ends_at > now())), '[]'::jsonb),
    'server_time', now()) $$;

/** Reklama rasmi (data: manzil ko'rinishida) — faqat faol reklama uchun */
create function public.tr_ad_image(p_ad bigint) returns text
language sql stable security definer set search_path = '' as $$
  select 'data:' || a.image_type || ';base64,' || replace(encode(a.image, 'base64'), E'\n', '')
  from public.ads a where a.id = p_ad and a.image is not null and a.enabled and (a.ends_at is null or a.ends_at > now()) $$;

/** Kutilmagan xatolar (admin panelidagi "Tizim" bo'limi uchun) */
create function public.tr_log_error(p_message text, p_stack text default null, p_version text default null, p_platform text default null,
  p_player uuid default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare m record;
begin
  select * into m from private.req_meta();
  if not private.rate('err:' || coalesce(m.ip, '?'), 30, 3600) then return; end if;
  if private.clean(p_message, 500) is null then return; end if;
  insert into public.error_logs (player_id, message, stack, version, platform)
  values ((select id from public.players where id = p_player), private.clean(p_message, 500), left(p_stack, 4000), private.clean(p_version, 16), private.clean(p_platform, 24));
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 6) Admin: kirish, sessiya, chiqish, parolni almashtirish
-- ---------------------------------------------------------------------------------------------------------------------

/** Sessiya kalitini tekshiradi: to'g'ri bo'lsa sessiya ID, aks holda null (sabab tr.denied da). 30 daqiqa harakatsizlik yoki 8 soat — tugaydi */
create function private.admin_session(p_token text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare s private.admin_sessions; why text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then why := 'admin_required';
  else
    select * into s from private.admin_sessions where token_hash = private.sha(p_token);
    if s.id is null or s.revoked_at is not null then why := 'admin_required';
    elsif s.expires_at <= now() or s.last_at < now() - interval '30 minutes' then
      update private.admin_sessions set revoked_at = now() where id = s.id;
      insert into public.admin_logins (ok, reason, ip, ua) values (false, 'expired', s.ip, s.ua);
      why := 'admin_expired';
    else
      update private.admin_sessions set last_at = now() where id = s.id;
      return s.id;
    end if;
  end if;
  perform set_config('tr.denied', why, true);
  return null;
end $$;

/** Muhim o'zgarish jurnalga yoziladi */
create function private.change(p_session uuid, p_action text, p_target text, p_detail jsonb default '{}'::jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare m record;
begin
  select * into m from private.req_meta();
  insert into public.admin_changes (session_id, action, target, detail, ip) values (p_session, p_action, left(p_target, 120), coalesce(p_detail, '{}'::jsonb), m.ip);
end $$;

/** Qulf: shu IP dan 15 daqiqada 5 ta, umuman 20 ta noto'g'ri parol (oxirgi qulfdan chiqarishdan keyin) */
create function private.admin_fails(p_ip text, out by_ip integer, out total integer, out oldest timestamptz)
language sql stable security definer set search_path = '' as $$
  with since as (select greatest(now() - interval '15 minutes', coalesce((select max(at) from public.admin_logins where reason = 'unlock'), '-infinity'::timestamptz)) t)
  select count(*) filter (where l.ip is not distinct from p_ip)::integer, count(*)::integer,
         min(l.at) filter (where l.ip is not distinct from p_ip)
  from public.admin_logins l, since where l.reason = 'bad_password' and l.at > since.t $$;

/** Ega Supabase SQL muharririda ishga tushiradi: select private.admin_unlock(); — qulfni darhol ochadi */
create function private.admin_unlock() returns void
language sql volatile security definer set search_path = '' as $$ insert into public.admin_logins (ok, reason) values (true, 'unlock') $$;

/** Ega yangi parol o'rnatadi (faqat Supabase SQL muharriridan): select private.admin_set_password('...'); */
create function private.admin_set_password(p_password text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_password is null or char_length(p_password) < 10 or char_length(p_password) > 72 or p_password !~ '[A-Za-z]' or p_password !~ '[0-9]' then
    raise exception 'weak_password';
  end if;
  insert into private.settings (key, value, updated_at) values ('admin_password', jsonb_build_object('hash', extensions.crypt(p_password, extensions.gen_salt('bf', 12)), 'changed_at', now()), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  update private.admin_sessions set revoked_at = now() where revoked_at is null;
end $$;

/** MAXFIY ADMIN PANEL ga kirish: parol serverda bcrypt bilan tekshiriladi */
create function public.tr_admin_login(p_password text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m record; f record; h text; tok text; sid uuid; exp timestamptz := now() + interval '8 hours';
begin
  select * into m from private.req_meta();
  select * into f from private.admin_fails(m.ip);
  if f.by_ip >= 5 or f.total >= 20 then
    insert into public.admin_logins (ok, reason, ip, ua) values (false, 'locked', m.ip, m.ua);
    return jsonb_build_object('_denied', 'admin_locked', 'retry_after',
      greatest(60, ceil(extract(epoch from (coalesce(f.oldest, now()) + interval '15 minutes' - now())))::integer));
  end if;
  select value ->> 'hash' into h from private.settings where key = 'admin_password';
  if h is null then
    insert into public.admin_logins (ok, reason, ip, ua) values (false, 'not_configured', m.ip, m.ua);
    return jsonb_build_object('_denied', 'admin_not_configured');
  end if;
  if p_password is null or char_length(p_password) > 200 or extensions.crypt(p_password, h) <> h then
    insert into public.admin_logins (ok, reason, ip, ua) values (false, 'bad_password', m.ip, m.ua);
    return jsonb_build_object('_denied', 'admin_bad_password', 'left', greatest(0, 4 - f.by_ip));
  end if;
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.admin_sessions (token_hash, expires_at, ip, ua) values (private.sha(tok), exp, m.ip, m.ua) returning id into sid;
  -- bir vaqtda ko'pi bilan 5 ta faol sessiya: eng eskilari yopiladi
  update private.admin_sessions set revoked_at = now()
  where revoked_at is null and id not in (select id from private.admin_sessions where revoked_at is null order by created_at desc limit 5);
  insert into public.admin_logins (ok, reason, ip, ua) values (true, 'ok', m.ip, m.ua);
  return jsonb_build_object('token', tok, 'expires_at', exp, 'idle_minutes', 30, 'session', sid);
end $$;

/** Sessiya hali faolmi (panel qayta ochilganda) */
create function public.tr_admin_check(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return (select jsonb_build_object('ok', true, 'session', id, 'expires_at', expires_at, 'idle_minutes', 30) from private.admin_sessions where id = s);
end $$;

create function public.tr_admin_logout(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); m record;
begin
  if s is null then return jsonb_build_object('ok', true); end if;
  select * into m from private.req_meta();
  update private.admin_sessions set revoked_at = now() where id = s;
  insert into public.admin_logins (ok, reason, ip, ua) values (true, 'logout', m.ip, m.ua);
  return jsonb_build_object('ok', true);
end $$;

create function public.tr_admin_password(p_token text, p_old text, p_new text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); h text;
begin
  if s is null then return private.denied(); end if;
  if not private.rate('pw:' || s, 5, 900) then raise exception 'rate_limit'; end if;
  select value ->> 'hash' into h from private.settings where key = 'admin_password';
  if p_old is null or extensions.crypt(p_old, h) <> h then perform set_config('tr.denied', 'admin_bad_password', true); return private.denied(); end if;
  if p_new is null or char_length(p_new) < 10 or char_length(p_new) > 72 or p_new !~ '[A-Za-z]' or p_new !~ '[0-9]' or p_new = p_old then raise exception 'weak_password'; end if;
  update private.settings set value = jsonb_build_object('hash', extensions.crypt(p_new, extensions.gen_salt('bf', 12)), 'changed_at', now()), updated_at = now()
  where key = 'admin_password';
  update private.admin_sessions set revoked_at = now() where revoked_at is null and id <> s;
  perform private.change(s, 'password', 'admin', '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

create function public.tr_admin_sessions(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'created_at', created_at, 'last_at', last_at, 'expires_at', expires_at,
      'ip', ip, 'ua', ua, 'current', id = s) order by created_at desc)
    from private.admin_sessions where revoked_at is null and expires_at > now() and last_at > now() - interval '30 minutes'), '[]'::jsonb);
end $$;

create function public.tr_admin_session_revoke(p_token text, p_session uuid default null, p_all_others boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); n integer;
begin
  if s is null then return private.denied(); end if;
  if p_all_others then update private.admin_sessions set revoked_at = now() where revoked_at is null and id <> s;
  else update private.admin_sessions set revoked_at = now() where revoked_at is null and id = p_session and id <> s;
  end if;
  get diagnostics n = row_count;
  perform private.change(s, 'session_revoke', coalesce(p_session::text, 'boshqalari'), jsonb_build_object('n', n));
  return jsonb_build_object('revoked', n);
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 7) Admin: statistika va o'yinchilar
-- ---------------------------------------------------------------------------------------------------------------------
create function public.tr_admin_dashboard(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); t0 timestamptz := private.day_start(); d0 date := private.today();
begin
  if s is null then return private.denied(); end if;
  return jsonb_build_object(
    'installs', (select count(*) from public.players),
    'online', (select count(*) from public.players where last_seen_at > now() - interval '5 minutes'),
    'registered', (select count(*) from public.players where runs > 0),
    'today', (select count(*) from public.player_days where day = d0),
    'new_today', (select count(*) from public.players where created_at >= t0),
    'runs_total', coalesce((select sum(runs) from public.players), 0),
    'runs_today', (select count(*) from public.player_runs where at >= t0),
    'coins_total', coalesce((select sum(coins_earned) from public.players), 0),
    'diamonds_total', coalesce((select sum(diamonds_earned) from public.players), 0),
    'coins_granted', coalesce((select sum(g.coins) from public.grant_targets t join public.grants g on g.id = t.grant_id where t.claimed_at is not null), 0),
    'diamonds_granted', coalesce((select sum(g.diamonds) from public.grant_targets t join public.grants g on g.id = t.grant_id where t.claimed_at is not null), 0),
    'diamonds_balance', coalesce((select sum(diamonds) from public.players), 0),
    'ad_users', (select count(*) from public.players where referrer is not null),
    'referrers', coalesce((select jsonb_agg(jsonb_build_object('ref', referrer, 'n', n) order by n desc) from
        (select referrer, count(*) n from public.players where referrer is not null group by referrer order by count(*) desc limit 10) q), '[]'::jsonb),
    'subs', jsonb_build_object('premium', (select count(*) from public.players where sub_tier = 'premium' and sub_until > now()),
                               'vip', (select count(*) from public.players where sub_tier = 'vip' and sub_until > now())),
    'ads', jsonb_build_object('active', (select count(*) from public.ads where enabled and (ends_at is null or ends_at > now())),
        'views', coalesce((select sum(n) from public.ad_events where kind = 'view'), 0), 'clicks', coalesce((select sum(n) from public.ad_events where kind = 'click'), 0)),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
        'new', (select count(*) from public.players p where (p.created_at at time zone 'Asia/Tashkent')::date = d::date),
        'active', (select count(*) from public.player_days x where x.day = d::date),
        'runs', (select count(*) from public.player_runs r where (r.at at time zone 'Asia/Tashkent')::date = d::date)) order by d)
      from generate_series(d0 - 13, d0, interval '1 day') d),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('version', version, 'platform', platform, 'n', n) order by n desc) from
        (select version, platform, count(*) n from public.players where last_seen_at > now() - interval '7 days' group by version, platform order by count(*) desc limit 8) q), '[]'::jsonb),
    'errors_24h', (select count(*) from public.error_logs where created_at > now() - interval '24 hours'),
    'server_time', now());
end $$;

/** Kod (K7QF-39XM, k7qf39xm) — qidiruv uchun bir ko'rinishga keltiriladi */
create function private.code_norm(p text) returns text
language sql immutable set search_path = '' as $$
  select case when char_length(x) = 8 then substr(x, 1, 4) || '-' || substr(x, 5, 4) else x end
  from (select upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g')) x) q $$;

create function private.player_json(p public.players) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'created_at', p.created_at, 'last_seen_at', p.last_seen_at,
    'online', p.last_seen_at > now() - interval '5 minutes', 'platform', p.platform, 'version', p.version, 'lang', p.lang, 'referrer', p.referrer,
    'runs', p.runs, 'best_distance', p.best_distance, 'best_score', p.best_score, 'total_distance', p.total_distance, 'total_seconds', p.total_seconds,
    'coins_earned', p.coins_earned, 'diamonds_earned', p.diamonds_earned, 'coins', p.coins, 'diamonds', p.diamonds,
    'sub', case when p.sub_until > now() then p.sub_tier end, 'sub_until', case when p.sub_until > now() then p.sub_until end) $$;

create function public.tr_admin_players(p_token text, p_q text default null, p_sort text default 'recent', p_offset integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); q text := private.code_norm(p_q); o integer := greatest(coalesce(p_offset, 0), 0);
begin
  if s is null then return private.denied(); end if;
  return jsonb_build_object(
    'total', (select count(*) from public.players p where q = '' or p.code like '%' || q || '%'),
    'items', coalesce((select jsonb_agg(private.player_json(p) order by
        case when p_sort = 'best' then p.best_distance end desc nulls last,
        case when p_sort = 'coins' then p.coins_earned end desc nulls last,
        case when p_sort = 'new' then p.created_at end desc nulls last,
        p.last_seen_at desc)
      from (select * from public.players p where q = '' or p.code like '%' || q || '%'
            order by case when p_sort = 'best' then p.best_distance end desc nulls last,
                     case when p_sort = 'coins' then p.coins_earned end desc nulls last,
                     case when p_sort = 'new' then p.created_at end desc nulls last,
                     p.last_seen_at desc
            offset o limit 30) p), '[]'::jsonb));
end $$;

create function public.tr_admin_player(p_token text, p_player uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); p public.players;
begin
  if s is null then return private.denied(); end if;
  select * into p from public.players where id = p_player;
  if p.id is null then raise exception 'not_found'; end if;
  return private.player_json(p) || jsonb_build_object(
    'days', (select count(*) from public.player_days where player_id = p.id),
    'recent_runs', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'distance', distance, 'score', score, 'coins', coins, 'diamonds', diamonds, 'seconds', seconds) order by at desc)
        from (select * from public.player_runs where player_id = p.id order by at desc limit 10) r), '[]'::jsonb),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'note', g.note, 'at', g.created_at, 'claimed_at', t.claimed_at) order by g.id desc)
        from (select * from public.grant_targets where player_id = p.id order by grant_id desc limit 10) t join public.grants g on g.id = t.grant_id), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'at', m.created_at, 'read_at', t.read_at) order by m.id desc)
        from (select * from public.admin_message_targets where player_id = p.id order by message_id desc limit 10) t join public.admin_messages m on m.id = t.message_id), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 8) Admin: tanga va olmos tarqatish, xabarlar
-- ---------------------------------------------------------------------------------------------------------------------

/** Auditoriya: kimga (bitta / tanlangan / hamma / obunachilar / VIP) */
create function private.audience(p_audience text, p_ids uuid[]) returns setof uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_audience = 'one' then
    if coalesce(cardinality(p_ids), 0) <> 1 then raise exception 'bad_value' using detail = 'audience'; end if;
    return query select id from public.players where id = p_ids[1];
  elsif p_audience = 'selected' then
    if coalesce(cardinality(p_ids), 0) not between 1 and 500 then raise exception 'bad_value' using detail = 'audience'; end if;
    return query select id from public.players where id = any(p_ids);
  elsif p_audience = 'all' then return query select id from public.players;
  elsif p_audience = 'subscribers' then return query select id from public.players where sub_tier in ('premium', 'vip') and sub_until > now();
  elsif p_audience = 'vip' then return query select id from public.players where sub_tier = 'vip' and sub_until > now();
  else raise exception 'bad_value' using detail = 'audience';
  end if;
end $$;

create function public.tr_admin_audience(p_token text, p_audience text, p_ids uuid[] default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return jsonb_build_object('targets', (select count(*) from private.audience(p_audience, p_ids)));
end $$;

create function public.tr_admin_grant(p_token text, p_audience text, p_ids uuid[], p_coins integer, p_diamonds integer, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); g bigint; n integer;
begin
  if s is null then return private.denied(); end if;
  if not private.rate('grant:' || s, 30, 3600) then raise exception 'rate_limit'; end if;
  if p_audience is null or p_audience not in ('one', 'selected', 'all', 'subscribers', 'vip') then raise exception 'bad_value' using detail = 'audience'; end if;
  if coalesce(p_coins, 0) not between 0 and 1000000 or coalesce(p_diamonds, 0) not between 0 and 100000
     or coalesce(p_coins, 0) + coalesce(p_diamonds, 0) = 0 then raise exception 'bad_value' using detail = 'amount'; end if;
  insert into public.grants (audience, coins, diamonds, note) values (p_audience, coalesce(p_coins, 0), coalesce(p_diamonds, 0), coalesce(private.clean(p_note, 200), ''))
  returning id into g;
  insert into public.grant_targets (grant_id, player_id) select g, a from private.audience(p_audience, p_ids) a;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'no_targets'; end if;
  update public.grants set targets = n where id = g;
  perform private.change(s, 'grant', p_audience, jsonb_build_object('grant', g, 'coins', coalesce(p_coins, 0), 'diamonds', coalesce(p_diamonds, 0), 'targets', n, 'note', private.clean(p_note, 200)));
  return jsonb_build_object('id', g, 'targets', n);
end $$;

create function public.tr_admin_grants(p_token text, p_offset integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'audience', g.audience, 'coins', g.coins, 'diamonds', g.diamonds, 'note', g.note,
      'targets', g.targets, 'claimed', (select count(*) from public.grant_targets t where t.grant_id = g.id and t.claimed_at is not null),
      'at', g.created_at, 'expires_at', g.expires_at,
      'player', case when g.audience = 'one' then (select p.code from public.grant_targets t join public.players p on p.id = t.player_id where t.grant_id = g.id limit 1) end) order by g.id desc)
    from (select * from public.grants order by id desc offset greatest(coalesce(p_offset, 0), 0) limit 30) g), '[]'::jsonb);
end $$;

create function public.tr_admin_message_send(p_token text, p_audience text, p_ids uuid[], p_title text, p_body text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); m bigint; n integer; ti text := private.clean(p_title, 60); bo text := private.clean_text(p_body, 500);
begin
  if s is null then return private.denied(); end if;
  if not private.rate('msg:' || s, 30, 3600) then raise exception 'rate_limit'; end if;
  if p_audience is null or p_audience not in ('one', 'selected', 'all', 'subscribers', 'vip') then raise exception 'bad_value' using detail = 'audience'; end if;
  if ti is null or char_length(ti) < 2 then raise exception 'bad_value' using detail = 'title'; end if;
  if bo is null then raise exception 'bad_value' using detail = 'body'; end if;
  insert into public.admin_messages (audience, title, body) values (p_audience, ti, bo) returning id into m;
  insert into public.admin_message_targets (message_id, player_id) select m, a from private.audience(p_audience, p_ids) a;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'no_targets'; end if;
  update public.admin_messages set targets = n where id = m;
  perform private.change(s, 'message', p_audience, jsonb_build_object('message', m, 'title', ti, 'targets', n));
  return jsonb_build_object('id', m, 'targets', n);
end $$;

create function public.tr_admin_messages(p_token text, p_offset integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'audience', m.audience, 'title', m.title, 'body', m.body, 'targets', m.targets,
      'read', (select count(*) from public.admin_message_targets t where t.message_id = m.id and t.read_at is not null), 'at', m.created_at) order by m.id desc)
    from (select * from public.admin_messages order by id desc offset greatest(coalesce(p_offset, 0), 0) limit 30) m), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 9) Admin: o'yin sozlamalari (narxlar, iqtisod, missiyalar, tezlik, bonuslar, do'kon, bildirishnoma) — serverda tekshiriladi
-- ---------------------------------------------------------------------------------------------------------------------

/** Son tekshiruvi: bor bo'lsa — oraliqda bo'lishi shart */
create function private.chk_num(p jsonb, p_key text, lo numeric, hi numeric, p_what text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p ? p_key and (jsonb_typeof(p -> p_key) <> 'number' or (p ->> p_key)::numeric < lo or (p ->> p_key)::numeric > hi) then
    raise exception 'bad_value' using detail = p_what || '.' || p_key;
  end if;
end $$;
create function private.chk_bool(p jsonb, p_key text, p_what text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p ? p_key and jsonb_typeof(p -> p_key) <> 'boolean' then raise exception 'bad_value' using detail = p_what || '.' || p_key; end if;
end $$;
create function private.chk_keys(p jsonb, p_allowed text[], p_what text) returns void
language plpgsql immutable set search_path = '' as $$
declare k text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'bad_value' using detail = p_what; end if;
  for k in select jsonb_object_keys(p) loop
    if not (k = any(p_allowed)) then raise exception 'bad_value' using detail = p_what || '.' || k; end if;
  end loop;
end $$;
/** Mahsulot: narx, yoqilgan, chegirma (+ qo'shimcha sonli maydonlar) */
create function private.chk_product(p jsonb, p_what text, p_extra text[] default '{}') returns void
language plpgsql immutable set search_path = '' as $$
begin
  perform private.chk_keys(p, array['cost', 'enabled', 'discount', 'currency', 'max', 'costs'] || p_extra, p_what);
  perform private.chk_num(p, 'cost', 0, 1000000, p_what);
  perform private.chk_num(p, 'discount', 0, 90, p_what);
  perform private.chk_num(p, 'max', 1, 99, p_what);
  perform private.chk_bool(p, 'enabled', p_what);
  if p ? 'cost' and ((p ->> 'cost')::numeric <> floor((p ->> 'cost')::numeric)) then raise exception 'bad_value' using detail = p_what || '.cost'; end if;
  if p ? 'currency' and p ->> 'currency' not in ('coins', 'diamonds') then raise exception 'bad_value' using detail = p_what || '.currency'; end if;
end $$;

create function private.config_check(p_section text, v jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare k text; x jsonb; i integer;
begin
  if v is null or jsonb_typeof(v) <> 'object' or octet_length(v::text) > 65536 then raise exception 'bad_value' using detail = p_section; end if;
  if p_section = 'prices' then
    perform private.chk_keys(v, array['heroes', 'upgrades', 'items', 'cosmetics', 'subs', 'coinPacks', 'diamondPacks'], 'prices');
    for k, x in select * from jsonb_each(coalesce(v -> 'heroes', '{}')) loop
      if k !~ '^[a-z]{2,20}$' then raise exception 'bad_value' using detail = 'heroes.' || k; end if;
      perform private.chk_product(x, 'heroes.' || k);
    end loop;
    for k, x in select * from jsonb_each(coalesce(v -> 'upgrades', '{}')) loop
      if k not in ('magnet', 'shield', 'double', 'jetpack') then raise exception 'bad_value' using detail = 'upgrades.' || k; end if;
      perform private.chk_product(x, 'upgrades.' || k);
      if x ? 'costs' then
        if jsonb_typeof(x -> 'costs') <> 'array' or jsonb_array_length(x -> 'costs') <> 5 then raise exception 'bad_value' using detail = 'upgrades.' || k || '.costs'; end if;
        for i in 0..4 loop
          if jsonb_typeof(x -> 'costs' -> i) <> 'number' or (x -> 'costs' ->> i)::numeric not between 0 and 1000000 then raise exception 'bad_value' using detail = 'upgrades.' || k || '.costs'; end if;
        end loop;
      end if;
    end loop;
    for k, x in select * from jsonb_each(coalesce(v -> 'items', '{}')) loop
      if k not in ('heart', 'boost') then raise exception 'bad_value' using detail = 'items.' || k; end if;
      perform private.chk_product(x, 'items.' || k);
    end loop;
    for k, x in select * from jsonb_each(coalesce(v -> 'cosmetics', '{}')) loop
      if k !~ '^[a-zA-Z]{2,20}$' then raise exception 'bad_value' using detail = 'cosmetics.' || k; end if;
      perform private.chk_product(x, 'cosmetics.' || k);
    end loop;
    for k, x in select * from jsonb_each(coalesce(v -> 'subs', '{}')) loop
      if k not in ('premium7', 'premium30', 'vip7', 'vip30') then raise exception 'bad_value' using detail = 'subs.' || k; end if;
      perform private.chk_product(x, 'subs.' || k);
    end loop;
    for k in select unnest(array['coinPacks', 'diamondPacks']) loop
      if v ? k then
        if jsonb_typeof(v -> k) <> 'array' or jsonb_array_length(v -> k) > 6 then raise exception 'bad_value' using detail = k; end if;
        for x in select * from jsonb_array_elements(v -> k) loop
          perform private.chk_product(x, k, array['id', 'coins', 'diamonds', 'price']);
          if coalesce(x ->> 'id', '') !~ (case when k = 'coinPacks' then '^cp[0-9]{1,2}$' else '^dp[0-9]{1,2}$' end) then raise exception 'bad_value' using detail = k || '.id'; end if;
          perform private.chk_num(x, 'diamonds', 1, 100000, k);
          perform private.chk_num(x, 'coins', 1, 10000000, k);
          perform private.chk_num(x, 'price', 100, 10000000, k);
        end loop;
      end if;
    end loop;
  elsif p_section = 'economy' then
    perform private.chk_keys(v, array['coinMul', 'gemDiamonds', 'dailyDiamonds', 'welcomeCoins', 'welcomeDiamonds', 'perks'], 'economy');
    perform private.chk_num(v, 'coinMul', 0.5, 5, 'economy'); perform private.chk_num(v, 'gemDiamonds', 0, 10, 'economy');
    perform private.chk_num(v, 'dailyDiamonds', 0, 100, 'economy'); perform private.chk_num(v, 'welcomeCoins', 0, 100000, 'economy');
    perform private.chk_num(v, 'welcomeDiamonds', 0, 1000, 'economy');
    for k, x in select * from jsonb_each(coalesce(v -> 'perks', '{}')) loop
      if k not in ('premium', 'vip') then raise exception 'bad_value' using detail = 'perks.' || k; end if;
      perform private.chk_keys(x, array['coinMul', 'dailyCoins', 'dailyDiamonds'], 'perks.' || k);
      perform private.chk_num(x, 'coinMul', 1, 5, 'perks.' || k); perform private.chk_num(x, 'dailyCoins', 0, 100000, 'perks.' || k);
      perform private.chk_num(x, 'dailyDiamonds', 0, 1000, 'perks.' || k);
    end loop;
  elsif p_section = 'missions' then
    perform private.chk_keys(v, array['rewardMul', 'dailyCoins', 'achMul', 'levelMul', 'list'], 'missions');
    perform private.chk_num(v, 'rewardMul', 0, 10, 'missions'); perform private.chk_num(v, 'dailyCoins', 0, 100000, 'missions');
    perform private.chk_num(v, 'achMul', 0, 10, 'missions'); perform private.chk_num(v, 'levelMul', 0, 10, 'missions');
    for k, x in select * from jsonb_each(coalesce(v -> 'list', '{}')) loop
      if k !~ '^[a-z0-9]{2,20}$' then raise exception 'bad_value' using detail = 'list.' || k; end if;
      perform private.chk_keys(x, array['coins', 'xp', 'enabled'], 'list.' || k);
      perform private.chk_num(x, 'coins', 0, 100000, 'list.' || k); perform private.chk_num(x, 'xp', 0, 100000, 'list.' || k);
      perform private.chk_bool(x, 'enabled', 'list.' || k);
    end loop;
  elsif p_section = 'speed' then
    perform private.chk_keys(v, array['start', 'max', 'ramp'], 'speed');
    perform private.chk_num(v, 'start', 10, 16, 'speed'); perform private.chk_num(v, 'max', 24, 32, 'speed'); perform private.chk_num(v, 'ramp', 2500, 5000, 'speed');
  elsif p_section = 'powers' then
    perform private.chk_keys(v, array['magnet', 'shield', 'double', 'jetpack'], 'powers');
    for k, x in select * from jsonb_each(v) loop
      perform private.chk_keys(x, array['base', 'per'], 'powers.' || k);
      if k = 'jetpack' then perform private.chk_num(x, 'base', 3, 8, 'powers.jetpack'); perform private.chk_num(x, 'per', 0, 1.5, 'powers.jetpack');
      else perform private.chk_num(x, 'base', 3, 40, 'powers.' || k); perform private.chk_num(x, 'per', 0, 8, 'powers.' || k);
      end if;
    end loop;
  elsif p_section = 'shop' then
    perform private.chk_keys(v, array['tabs'], 'shop');
    perform private.chk_keys(coalesce(v -> 'tabs', '{}'), array['powers', 'heroes', 'style', 'items', 'coins', 'vip'], 'shop.tabs');
    for k, x in select * from jsonb_each(coalesce(v -> 'tabs', '{}')) loop
      if jsonb_typeof(x) <> 'boolean' then raise exception 'bad_value' using detail = 'shop.tabs.' || k; end if;
    end loop;
    if v ? 'tabs' and not exists (select 1 from jsonb_each(v -> 'tabs') t where t.value = 'true'::jsonb)
       and (select count(*) from jsonb_object_keys(v -> 'tabs')) = 6 then raise exception 'bad_value' using detail = 'shop.tabs'; end if;
  elsif p_section = 'notice' then
    perform private.chk_keys(v, array['enabled', 'text', 'color', 'until'], 'notice');
    perform private.chk_bool(v, 'enabled', 'notice');
    if v ? 'text' and (jsonb_typeof(v -> 'text') <> 'string' or char_length(v ->> 'text') > 140) then raise exception 'bad_value' using detail = 'notice.text'; end if;
    if v ? 'color' and v ->> 'color' not in ('gold', 'blue', 'green', 'red') then raise exception 'bad_value' using detail = 'notice.color'; end if;
    if coalesce((v ->> 'enabled')::boolean, false) and coalesce(btrim(v ->> 'text'), '') = '' then raise exception 'bad_value' using detail = 'notice.text'; end if;
    if v ? 'until' and jsonb_typeof(v -> 'until') <> 'null' then
      begin perform (v ->> 'until')::timestamptz; exception when others then raise exception 'bad_value' using detail = 'notice.until'; end;
    end if;
  else
    raise exception 'bad_value' using detail = 'section';
  end if;
end $$;

create function public.tr_admin_config(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return jsonb_build_object(
    'version', coalesce((select (value #>> '{}')::bigint from private.settings where key = 'config_version'), 1),
    'sections', coalesce((select jsonb_object_agg(section, value) from private.config), '{}'::jsonb),
    'updated', coalesce((select jsonb_object_agg(section, updated_at) from private.config), '{}'::jsonb),
    'payments', false);
end $$;

create function public.tr_admin_config_set(p_token text, p_section text, p_value jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); old jsonb; v bigint;
begin
  if s is null then return private.denied(); end if;
  if not private.rate('cfg:' || s, 120, 3600) then raise exception 'rate_limit'; end if;
  perform private.config_check(p_section, p_value);
  select value into old from private.config where section = p_section;
  insert into private.config (section, value, updated_at) values (p_section, p_value, now())
  on conflict (section) do update set value = excluded.value, updated_at = now();
  update private.settings set value = to_jsonb(coalesce((value #>> '{}')::bigint, 1) + 1), updated_at = now() where key = 'config_version'
  returning (value #>> '{}')::bigint into v;
  perform private.change(s, 'config', p_section, jsonb_build_object('old', old, 'new', p_value));
  return jsonb_build_object('ok', true, 'version', v);
end $$;

-- tadbirlar
create function public.tr_admin_events(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'body', body, 'starts_at', starts_at, 'ends_at', ends_at,
      'coin_mul', coin_mul, 'diamond_mul', diamond_mul, 'shop_discount', shop_discount, 'enabled', enabled,
      'state', case when not enabled then 'off' when ends_at <= now() then 'ended' when starts_at > now() then 'soon' else 'live' end) order by starts_at desc)
    from public.game_events), '[]'::jsonb);
end $$;

create function private.bump_config() returns void
language sql volatile security definer set search_path = '' as $$
  update private.settings set value = to_jsonb(coalesce((value #>> '{}')::bigint, 1) + 1), updated_at = now() where key = 'config_version' $$;

create function public.tr_admin_event_save(p_token text, p_event jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); e jsonb := coalesce(p_event, '{}'::jsonb); eid bigint := (e ->> 'id')::bigint;
  ti text := private.clean(e ->> 'title', 60); bo text := coalesce(private.clean(e ->> 'body', 200), '');
  a timestamptz; b timestamptz; cm numeric; dm numeric; dc integer; en boolean := coalesce((e ->> 'enabled')::boolean, true);
begin
  if s is null then return private.denied(); end if;
  begin a := (e ->> 'starts_at')::timestamptz; b := (e ->> 'ends_at')::timestamptz;
  exception when others then raise exception 'bad_value' using detail = 'dates'; end;
  if ti is null or char_length(ti) < 2 then raise exception 'bad_value' using detail = 'title'; end if;
  if a is null or b is null or b <= a or b > a + interval '90 days' then raise exception 'bad_value' using detail = 'dates'; end if;
  cm := coalesce((e ->> 'coin_mul')::numeric, 1); dm := coalesce((e ->> 'diamond_mul')::numeric, 1); dc := coalesce((e ->> 'shop_discount')::integer, 0);
  if cm not between 1 and 5 or dm not between 1 and 5 or dc not between 0 and 90 then raise exception 'bad_value' using detail = 'effects'; end if;
  if eid is null then
    insert into public.game_events (title, body, starts_at, ends_at, coin_mul, diamond_mul, shop_discount, enabled)
    values (ti, bo, a, b, cm, dm, dc, en) returning id into eid;
  else
    update public.game_events set title = ti, body = bo, starts_at = a, ends_at = b, coin_mul = cm, diamond_mul = dm, shop_discount = dc, enabled = en where id = eid;
    if not found then raise exception 'not_found'; end if;
  end if;
  perform private.bump_config();
  perform private.change(s, 'event_save', eid::text, e);
  return jsonb_build_object('id', eid);
end $$;

create function public.tr_admin_event_delete(p_token text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); old jsonb;
begin
  if s is null then return private.denied(); end if;
  delete from public.game_events where id = p_id returning to_jsonb(game_events) into old;
  if old is null then raise exception 'not_found'; end if;
  perform private.bump_config();
  perform private.change(s, 'event_delete', p_id::text, old);
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 10) Admin: reklama
-- ---------------------------------------------------------------------------------------------------------------------
create function public.tr_admin_ads(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'body', a.body, 'button', a.button, 'url', a.url,
      'placements', to_jsonb(a.placements), 'enabled', a.enabled, 'starts_at', a.starts_at, 'ends_at', a.ends_at, 'priority', a.priority,
      'image', a.image is not null, 'image_ver', a.image_ver, 'image_size', octet_length(a.image), 'created_at', a.created_at, 'updated_at', a.updated_at,
      'views', coalesce((select sum(n) from public.ad_events x where x.ad_id = a.id and x.kind = 'view'), 0),
      'viewers', (select count(distinct player_id) from public.ad_events x where x.ad_id = a.id and x.kind = 'view'),
      'clicks', coalesce((select sum(n) from public.ad_events x where x.ad_id = a.id and x.kind = 'click'), 0),
      'clickers', (select count(distinct player_id) from public.ad_events x where x.ad_id = a.id and x.kind = 'click'),
      'state', case when not a.enabled then 'off' when a.ends_at is not null and a.ends_at <= now() then 'ended'
                    when a.starts_at is not null and a.starts_at > now() then 'soon' else 'live' end) order by a.id desc)
    from public.ads a), '[]'::jsonb);
end $$;

/** Admin uchun rasm (oldindan ko'rish), reklama o'chirilgan bo'lsa ham */
create function public.tr_admin_ad_image(p_token text, p_ad bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return jsonb_build_object('src', (select 'data:' || image_type || ';base64,' || replace(encode(image, 'base64'), E'\n', '') from public.ads where id = p_ad and image is not null));
end $$;

create function public.tr_admin_ad_save(p_token text, p_ad jsonb, p_image text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); a jsonb := coalesce(p_ad, '{}'::jsonb); aid bigint := (a ->> 'id')::bigint;
  ti text := private.clean(a ->> 'title', 60); bo text := coalesce(private.clean(a ->> 'body', 200), ''); bt text := coalesce(private.clean(a ->> 'button', 24), 'Batafsil');
  u text := btrim(coalesce(a ->> 'url', '')); pl text[]; st timestamptz; en timestamptz; img bytea; typ text; pr integer := coalesce((a ->> 'priority')::integer, 0);
  remove_img boolean := coalesce((a ->> 'remove_image')::boolean, false);
begin
  if s is null then return private.denied(); end if;
  if not private.rate('ad:' || s, 120, 3600) then raise exception 'rate_limit'; end if;
  if ti is null or char_length(ti) < 2 then raise exception 'bad_value' using detail = 'title'; end if;
  if char_length(u) > 500 or u !~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{2,5})?([/?#][^\s]*)?$' then raise exception 'bad_value' using detail = 'url'; end if;
  begin pl := array(select x from jsonb_array_elements_text(a -> 'placements') with ordinality t(x, i) group by x order by min(i));
  exception when others then raise exception 'bad_value' using detail = 'placements'; end;
  if coalesce(cardinality(pl), 0) = 0 or not (pl <@ array['menu', 'shop', 'over', 'popup']) then raise exception 'bad_value' using detail = 'placements'; end if;
  begin st := nullif(a ->> 'starts_at', '')::timestamptz; en := nullif(a ->> 'ends_at', '')::timestamptz;
  exception when others then raise exception 'bad_value' using detail = 'dates'; end;
  if st is not null and en is not null and en <= st then raise exception 'bad_value' using detail = 'dates'; end if;
  if pr not between 0 and 100 then raise exception 'bad_value' using detail = 'priority'; end if;
  if p_image is not null then
    if p_image !~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$' then raise exception 'bad_value' using detail = 'image'; end if;
    typ := substring(p_image from '^data:(image/[a-z]+);');
    begin img := decode(substring(p_image from ',(.*)$'), 'base64'); exception when others then raise exception 'bad_value' using detail = 'image'; end;
    if octet_length(img) > 300000 or octet_length(img) < 100 then raise exception 'bad_value' using detail = 'image_size'; end if;
  end if;
  if aid is null then
    insert into public.ads (title, body, button, url, placements, enabled, starts_at, ends_at, priority, image, image_type, image_ver)
    values (ti, bo, bt, u, pl, coalesce((a ->> 'enabled')::boolean, true), st, en, pr, img, typ, case when img is null then 0 else 1 end)
    returning id into aid;
  else
    update public.ads set title = ti, body = bo, button = bt, url = u, placements = pl, enabled = coalesce((a ->> 'enabled')::boolean, enabled),
      starts_at = st, ends_at = en, priority = pr, updated_at = now(),
      image = case when img is not null then img when remove_img then null else image end,
      image_type = case when img is not null then typ when remove_img then null else image_type end,
      image_ver = case when img is not null or remove_img then image_ver + 1 else image_ver end
    where id = aid;
    if not found then raise exception 'not_found'; end if;
  end if;
  perform private.bump_config();
  perform private.change(s, 'ad_save', aid::text, jsonb_build_object('title', ti, 'url', u, 'placements', to_jsonb(pl), 'enabled', coalesce((a ->> 'enabled')::boolean, true),
    'image', case when img is not null then 'yangi' when remove_img then 'o''chirildi' end));
  return jsonb_build_object('id', aid);
end $$;

create function public.tr_admin_ad_delete(p_token text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); t text;
begin
  if s is null then return private.denied(); end if;
  delete from public.ads where id = p_id returning title into t;
  if t is null then raise exception 'not_found'; end if;
  perform private.bump_config();
  perform private.change(s, 'ad_delete', p_id::text, jsonb_build_object('title', t));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 11) Admin: tarix, xatolar, zaxira
-- ---------------------------------------------------------------------------------------------------------------------
create function public.tr_admin_history(p_token text, p_kind text default 'changes', p_offset integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); o integer := greatest(coalesce(p_offset, 0), 0);
begin
  if s is null then return private.denied(); end if;
  if p_kind = 'logins' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'at', at, 'ok', ok, 'reason', reason, 'ip', ip, 'ua', ua) order by id desc)
      from (select * from public.admin_logins order by id desc offset o limit 50) q), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'at', at, 'action', action, 'target', target, 'detail', detail, 'ip', ip) order by id desc)
    from (select * from public.admin_changes order by id desc offset o limit 50) q), '[]'::jsonb);
end $$;

create function public.tr_admin_errors(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('message', message, 'n', n, 'last', last, 'versions', versions) order by last desc) from
    (select message, count(*) n, max(created_at) last, jsonb_agg(distinct version) versions from public.error_logs
     where created_at > now() - interval '7 days' group by message order by max(created_at) desc limit 20) q), '[]'::jsonb);
end $$;

/** Zaxira: o'yinchilar (maxfiy kalit izisiz), sozlamalar, tadbirlar, reklama (rasmsiz), mukofot va xabarlar tarixi */
create function private.backup_make(p_kind text, p_note text default null) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; c jsonb; bid bigint;
begin
  d := jsonb_build_object(
    'players', coalesce((select jsonb_agg(to_jsonb(p) - 'secret_hash') from public.players p), '[]'::jsonb),
    'config', coalesce((select jsonb_object_agg(section, value) from private.config), '{}'::jsonb),
    'events', coalesce((select jsonb_agg(to_jsonb(e)) from public.game_events e), '[]'::jsonb),
    'ads', coalesce((select jsonb_agg(to_jsonb(a) - 'image') from public.ads a), '[]'::jsonb),
    'grants', coalesce((select jsonb_agg(to_jsonb(g)) from public.grants g), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m)) from public.admin_messages m), '[]'::jsonb));
  c := jsonb_build_object('players', jsonb_array_length(d -> 'players'), 'events', jsonb_array_length(d -> 'events'), 'ads', jsonb_array_length(d -> 'ads'),
    'grants', jsonb_array_length(d -> 'grants'), 'messages', jsonb_array_length(d -> 'messages'));
  insert into private.backups (kind, note, counts, data) values (p_kind, p_note, c, d) returning id into bid;
  delete from private.backups where kind = p_kind and id not in (select id from private.backups where kind = p_kind order by id desc limit case when p_kind = 'auto' then 7 else 10 end);
  return bid;
end $$;

create function public.tr_admin_backups(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'at', created_at, 'note', note, 'counts', counts, 'size', octet_length(data::text)) order by id desc)
    from private.backups), '[]'::jsonb);
end $$;

create function public.tr_admin_backup_create(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); b bigint;
begin
  if s is null then return private.denied(); end if;
  if not private.rate('backup:' || s, 3, 600) then raise exception 'rate_limit'; end if;
  b := private.backup_make('manual', 'Admin paneli');
  perform private.change(s, 'backup', b::text, '{}'::jsonb);
  return jsonb_build_object('id', b);
end $$;

create function public.tr_admin_backup_export(p_token text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); d jsonb;
begin
  if s is null then return private.denied(); end if;
  select jsonb_build_object('id', id, 'kind', kind, 'created_at', created_at, 'counts', counts, 'data', data) into d from private.backups where id = p_id;
  if d is null then raise exception 'not_found'; end if;
  perform private.change(s, 'backup_export', p_id::text, '{}'::jsonb);
  return d;
end $$;

/** Texnik xizmat (har soatda): eski yozuvlar tozalanadi */
create function private.maintenance() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform set_config('tr.maint', '1', true);
  delete from private.rate_hits where window_start < now() - interval '2 days';
  delete from private.admin_sessions where (revoked_at is not null and revoked_at < now() - interval '30 days') or expires_at < now() - interval '30 days';
  delete from public.player_runs where at < now() - interval '180 days';
  delete from public.player_days where day < private.today() - 400;
  delete from public.ad_events where day < private.today() - 365;
  delete from public.error_logs where created_at < now() - interval '60 days';
  delete from public.admin_logins where at < now() - interval '365 days';
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 12) Ruxsatlar: mijoz faqat quyidagi funksiyalarni chaqira oladi (anon kalit bilan). Jadvallarga to'g'ridan-to'g'ri ruxsat yo'q.
-- ---------------------------------------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on function
  public.tr_register(text, text, text, text), public.tr_sync(uuid, text, jsonb), public.tr_run(uuid, text, jsonb), public.tr_claim(uuid, text, bigint),
  public.tr_read(uuid, text, bigint), public.tr_ad_event(uuid, text, bigint, text), public.tr_config(), public.tr_ad_image(bigint),
  public.tr_log_error(text, text, text, text, uuid),
  public.tr_admin_login(text), public.tr_admin_check(text), public.tr_admin_logout(text), public.tr_admin_password(text, text, text),
  public.tr_admin_sessions(text), public.tr_admin_session_revoke(text, uuid, boolean),
  public.tr_admin_dashboard(text), public.tr_admin_players(text, text, text, integer), public.tr_admin_player(text, uuid),
  public.tr_admin_audience(text, text, uuid[]), public.tr_admin_grant(text, text, uuid[], integer, integer, text), public.tr_admin_grants(text, integer),
  public.tr_admin_message_send(text, text, uuid[], text, text), public.tr_admin_messages(text, integer),
  public.tr_admin_config(text), public.tr_admin_config_set(text, text, jsonb),
  public.tr_admin_events(text), public.tr_admin_event_save(text, jsonb), public.tr_admin_event_delete(text, bigint),
  public.tr_admin_ads(text), public.tr_admin_ad_image(text, bigint), public.tr_admin_ad_save(text, jsonb, text), public.tr_admin_ad_delete(text, bigint),
  public.tr_admin_history(text, text, integer), public.tr_admin_errors(text),
  public.tr_admin_backups(text), public.tr_admin_backup_create(text), public.tr_admin_backup_export(text, bigint)
to anon;

-- ---------------------------------------------------------------------------------------------------------------------
-- 13) Rejalashtirilgan ishlar (pg_cron bo'lsa): har kuni 03:00 (Toshkent) zaxira, har soatda texnik xizmat
-- ---------------------------------------------------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tr-backup-daily', '0 22 * * *', $c$select private.backup_make('auto', 'Kunlik avtomatik zaxira')$c$);
    perform cron.schedule('tr-maintenance', '17 * * * *', $c$select private.maintenance()$c$);
  else
    raise notice 'pg_cron yo''q: zaxira va texnik xizmat rejalashtirilmadi';
  end if;
end $$;
