-- TOSHKENT RUNNER — online tizim, 6-qism: zaxira va tiklash, rejali xizmat (pg_cron).
--
-- Zaxira: har kuni (va ega xohlagan paytda) profillar, statistika, do'stlar, bloklar, suhbatlar ro'yxati, shikoyatlar va
-- bildirishnomalar nusxasi private sxemasiga yoziladi (API orqali ko'rinmaydi). Ega uni faylga yuklab oladi (bazadan
-- tashqaridagi nusxa) va bitta o'yinchini tanlangan sanadagi holatiga tiklay oladi. Chat xabarlari va fayllar nusxaga
-- kirmaydi (bepul tarifda baza hajmi 500 MB) — to'liq zaxira uchun Supabase Pro kunlik zaxirasi yoki `supabase db dump`.
--
-- Rejali xizmat: osilib qolgan qo'ng'iroqlarni yopish, eski hisoblagichlarni tozalash, 45 kun kirmagan mehmon
-- akkauntlarni o'chirish.

create table if not exists private.backups (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('auto', 'manual')),
  created_at timestamptz not null default now(),
  created_by uuid,
  note text,
  counts jsonb not null default '{}'::jsonb,
  data jsonb not null
);

/** Zaxira nusxasi. Avtomatiklardan oxirgi 7 tasi, qo'lda olinganlardan oxirgi 10 tasi saqlanadi */
create or replace function private.backup_make(p_kind text, p_by uuid, p_note text) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; bid bigint;
begin
  d := jsonb_build_object(
    'format', 'toshkent-runner-backup', 'version', 1, 'created_at', now(),
    'profiles', coalesce((select jsonb_agg(to_jsonb(p) - 'nick_key' order by p.created_at) from public.profiles p), '[]'::jsonb),
    'game_stats', coalesce((select jsonb_agg(to_jsonb(s)) from public.game_stats s), '[]'::jsonb),
    'friendships', coalesce((select jsonb_agg(to_jsonb(f)) from public.friendships f), '[]'::jsonb),
    'user_blocks', coalesce((select jsonb_agg(to_jsonb(b)) from public.user_blocks b), '[]'::jsonb),
    'bans', coalesce((select jsonb_agg(to_jsonb(b)) from public.bans b), '[]'::jsonb),
    'conversations', coalesce((select jsonb_agg(to_jsonb(c)) from public.conversations c), '[]'::jsonb),
    'conversation_members', coalesce((select jsonb_agg(to_jsonb(m)) from public.conversation_members m), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(r)) from public.reports r), '[]'::jsonb),
    'notifications', coalesce((select jsonb_agg(to_jsonb(n)) from public.notifications n), '[]'::jsonb));
  insert into private.backups (kind, created_by, note, counts, data)
  values (p_kind, p_by, left(p_note, 200), jsonb_build_object(
    'profiles', jsonb_array_length(d -> 'profiles'), 'game_stats', jsonb_array_length(d -> 'game_stats'),
    'friendships', jsonb_array_length(d -> 'friendships'), 'user_blocks', jsonb_array_length(d -> 'user_blocks'),
    'bans', jsonb_array_length(d -> 'bans'), 'conversations', jsonb_array_length(d -> 'conversations'),
    'conversation_members', jsonb_array_length(d -> 'conversation_members'), 'reports', jsonb_array_length(d -> 'reports'),
    'notifications', jsonb_array_length(d -> 'notifications')), d)
  returning id into bid;
  delete from private.backups where kind = 'auto' and id not in (select id from private.backups where kind = 'auto' order by id desc limit 7);
  delete from private.backups where kind = 'manual' and id not in (select id from private.backups where kind = 'manual' order by id desc limit 10);
  return bid;
end $$;

/** Rejali xizmat (har 10 daqiqada) */
create or replace function private.maintenance() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.calls_sweep();
  delete from private.rate_hits where window_start < now() - interval '2 days';
  delete from public.security_events where last_at < now() - interval '180 days';
  delete from public.error_logs where created_at < now() - interval '60 days';
end $$;

/** 45 kun kirmagan mehmon (anonim) akkauntlar o'chiriladi (profil, statistika, a'zoliklar bilan; xabarlari "o'chirilgan foydalanuvchi" bo'lib qoladi) */
create or replace function private.cleanup_guests() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare n integer;
begin
  delete from auth.users u
  where u.is_anonymous and u.created_at < now() - interval '45 days'
    and coalesce((select p.last_seen_at from public.profiles p where p.id = u.id), u.last_sign_in_at, u.created_at) < now() - interval '45 days'
    and not exists (select 1 from public.reports r where r.target_user = u.id and r.status = 'open');
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- ega: zaxira

create or replace function public.admin_backups() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_backups');
begin
  if a is null then return private.denied(); end if;
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'kind', b.kind, 'created_at', b.created_at, 'note', b.note, 'counts', b.counts,
               'bytes', pg_column_size(b.data)) order by b.id desc) from private.backups b), '[]'::jsonb),
    'cron', exists (select 1 from pg_extension where extname = 'pg_cron'));
end $$;

create or replace function public.admin_backup_create(p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_backup_create'); bid bigint;
begin
  if a is null then return private.denied(); end if;
  if (select count(*) from private.backups where kind = 'manual' and created_at > now() - interval '1 minute') >= 2 then raise exception 'rate_limit'; end if;
  bid := private.backup_make('manual', a, coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'qo''lda'));
  perform private.audit('backup_create', null, 'backup:' || bid, jsonb_build_object('note', left(p_note, 200)));
  return jsonb_build_object('id', bid, 'counts', (select counts from private.backups where id = bid));
end $$;

/** Nusxani yuklab olish (JSON). Har bir yuklab olish jurnalga yoziladi */
create or replace function public.admin_backup_export(p_backup bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_backup_export'); d jsonb;
begin
  if a is null then return private.denied(); end if;
  select data into d from private.backups where id = p_backup;
  if d is null then raise exception 'not_found'; end if;
  perform private.audit('backup_export', null, 'backup:' || p_backup);
  return d;
end $$;

create or replace function public.admin_backup_delete(p_backup bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_backup_delete'); n integer;
begin
  if a is null then return private.denied(); end if;
  delete from private.backups where id = p_backup;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not_found'; end if;
  perform private.audit('backup_delete', null, 'backup:' || p_backup);
  return jsonb_build_object('ok', true);
end $$;

/** Bitta o'yinchini nusxadagi holatiga tiklash: profil sozlamalari, taxallus (bo'sh bo'lsa), rasm, statistika (eng yaxshi
    natijalar kamaymaydi), do'stlar (ikkala tomon mavjud va bloklanmagan bo'lsa) */
create or replace function public.admin_backup_restore_player(p_backup bigint, p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_backup_restore_player'); d jsonb; pr jsonb; st jsonb; nick_ok boolean := false; fr integer := 0;
begin
  if a is null then return private.denied(); end if;
  select data into d from private.backups where id = p_backup;
  if d is null then raise exception 'not_found'; end if;
  select x into pr from jsonb_array_elements(d -> 'profiles') x where x ->> 'id' = p_user::text;
  if pr is null then raise exception 'not_found'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'user_deleted'; end if;
  perform private.make_profile(p_user);
  update public.profiles set
    avatar_kind = coalesce(pr ->> 'avatar_kind', avatar_kind), avatar_url = pr ->> 'avatar_url',
    age_group = coalesce(pr ->> 'age_group', age_group), dm_policy = coalesce(pr ->> 'dm_policy', dm_policy),
    show_online = coalesce((pr ->> 'show_online')::boolean, show_online)
  where id = p_user;
  if pr ->> 'nickname' is not null and not private.is_owner_nick(pr ->> 'nickname')
     and not exists (select 1 from public.profiles where nick_key = private.nick_key(pr ->> 'nickname') and id <> p_user) then
    update public.profiles set nickname = pr ->> 'nickname' where id = p_user;
    nick_ok := true;
  end if;
  perform private.owner_sync(p_user);
  perform private.nick_changed(p_user);
  select x into st from jsonb_array_elements(d -> 'game_stats') x where x ->> 'user_id' = p_user::text;
  if st is not null then
    insert into public.game_stats (user_id, runs, best_distance, best_score, total_distance, total_coins, play_seconds, max_region, last_run_at, updated_at)
    values (p_user, coalesce((st ->> 'runs')::integer, 0), coalesce((st ->> 'best_distance')::integer, 0), coalesce((st ->> 'best_score')::bigint, 0),
            coalesce((st ->> 'total_distance')::bigint, 0), coalesce((st ->> 'total_coins')::bigint, 0), coalesce((st ->> 'play_seconds')::bigint, 0),
            coalesce((st ->> 'max_region')::integer, 0), (st ->> 'last_run_at')::timestamptz, now())
    on conflict (user_id) do update set
      runs = greatest(public.game_stats.runs, excluded.runs), best_distance = greatest(public.game_stats.best_distance, excluded.best_distance),
      best_score = greatest(public.game_stats.best_score, excluded.best_score), total_distance = greatest(public.game_stats.total_distance, excluded.total_distance),
      total_coins = greatest(public.game_stats.total_coins, excluded.total_coins), play_seconds = greatest(public.game_stats.play_seconds, excluded.play_seconds),
      max_region = greatest(public.game_stats.max_region, excluded.max_region), updated_at = now();
  end if;
  insert into public.friendships (user_a, user_b, requested_by, status, created_at, accepted_at)
  select (x ->> 'user_a')::uuid, (x ->> 'user_b')::uuid, (x ->> 'requested_by')::uuid, x ->> 'status', (x ->> 'created_at')::timestamptz, (x ->> 'accepted_at')::timestamptz
  from jsonb_array_elements(coalesce(d -> 'friendships', '[]'::jsonb)) x
  where (x ->> 'user_a' = p_user::text or x ->> 'user_b' = p_user::text)
    and exists (select 1 from public.profiles where id = (x ->> 'user_a')::uuid)
    and exists (select 1 from public.profiles where id = (x ->> 'user_b')::uuid)
    and exists (select 1 from public.profiles where id = (x ->> 'requested_by')::uuid)
    and not private.blocked_between((x ->> 'user_a')::uuid, (x ->> 'user_b')::uuid)
  on conflict do nothing;
  get diagnostics fr = row_count;
  perform private.audit('backup_restore_player', p_user, 'backup:' || p_backup, jsonb_build_object('nickname', nick_ok, 'stats', st is not null, 'friends', fr));
  return jsonb_build_object('ok', true, 'nickname', nick_ok, 'stats', st is not null, 'friends', fr);
end $$;

-- ---------------------------------------------------------------- rejali ishlar (pg_cron bo'lsa)

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      create extension if not exists pg_cron with schema pg_catalog;
    exception when others then
      raise notice 'pg_cron yoqilmadi (%): zaxirani ega paneldan qo''lda olish mumkin', sqlerrm;
    end;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tr-backup-daily', '0 22 * * *', $c$select private.backup_make('auto', null, 'kunlik')$c$);   -- 03:00 Toshkent
    perform cron.schedule('tr-maintenance', '*/10 * * * *', $c$select private.maintenance()$c$);
    perform cron.schedule('tr-guest-cleanup', '30 21 * * *', $c$select private.cleanup_guests()$c$);
  end if;
end $$;
