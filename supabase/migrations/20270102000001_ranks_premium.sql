-- =====================================================================================================================
-- TOSHKENT RUNNER 2.2.0 — RANKLAR, UPGRADE CENTER, PREMIUM SHOP (qo'shimcha migratsiya: eski jadval va ma'lumotlar saqlanadi)
-- =====================================================================================================================
--   * Yangi sozlama bo'limlari: ranks (25 rank shartlari, bonuslari, mukofotlari, premium narxlari, vaqtinchalik tadbirlar),
--     abilities (10 qobiliyat × 10 bosqich narxi va foizi), premium (premium mahsulotlar, kiyimlarni yoqish/o'chirish,
--     admin qo'shgan bonus paketlari). Har bir qiymat serverda chegaraga tekshiriladi (o'yin ham qayta tekshiradi).
--   * Rank va premium mahsulot berish (bitta o'yinchiga, tanlanganlarga yoki hammaga): doimiy mahsulotlar player_items ga
--     yoziladi — o'yin har aloqada ro'yxatni oladi va o'zidagisi bilan birlashtiradi (qurilmada o'chib ketsa ham qaytadi).
--   * O'yinchi qurilmasi o'z rank holatini (ranklar, nishon, kiyim, qobiliyatlar, premium buyumlar) xabar beradi — admin
--     "foydalanuvchi rankini tekshirish" uchun ko'radi. Bu faqat ko'rsatish uchun: hech narsa shu qiymat bilan berilmaydi.
--   * To'lov tizimi hali ulanmagan: tr_config da payments = false, so'mdagi mahsulotlar o'yinchiga ko'rsatilmaydi.

-- ---------------------------------------------------------------------------------------------------------------------
-- 1) Sozlama bo'limlari, o'yinchi rank holati, doimiy mahsulotlar, sovg'adagi mahsulotlar
-- ---------------------------------------------------------------------------------------------------------------------
alter table private.config drop constraint if exists config_section_check;
alter table private.config add constraint config_section_check
  check (section in ('prices', 'economy', 'missions', 'speed', 'powers', 'shop', 'notice', 'ranks', 'abilities', 'premium'));

alter table public.players add column if not exists rank_top text;
alter table public.players add column if not exists rank_state jsonb;

alter table public.grants add column if not exists items text[] not null default '{}';
alter table public.grants drop constraint if exists grants_check;
alter table public.grants add constraint grants_check check (coins > 0 or diamonds > 0 or cardinality(items) > 0);
alter table public.grants drop constraint if exists grants_items_check;
alter table public.grants add constraint grants_items_check check (cardinality(items) <= 20);

create table if not exists public.player_items (
  player_id uuid not null references public.players (id) on delete cascade,
  item text not null check (item ~ '^(rank|outfit|hero|skin|trail|style|shield|magnet|fx):[A-Za-z]{2,24}$'),
  source text not null default 'grant' check (source in ('grant', 'purchase')),
  grant_id bigint references public.grants (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (player_id, item)
);
create index if not exists player_items_item on public.player_items (item);
alter table public.player_items enable row level security;
revoke all on public.player_items from anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- 2) Katalog nomlari (o'yindagi ro'yxat bilan bir xil) va tekshiruvchilar
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function private.rank_ids() returns text[]
language sql immutable set search_path = '' as $$
  select array['diamond', 'mythic', 'divine', 'celestial', 'immortal', 'eternal', 'transcendent', 'supreme', 'infinity', 'omnipotent',
    'absolute', 'omniversal', 'godlike', 'beyondInfinity', 'unrivaled', 'primordial', 'almighty', 'supremeEternal', 'transcendence',
    'absoluteInfinity', 'creator', 'theOne', 'boundless', 'genesis', 'overlord'] $$;
create or replace function private.ability_ids() returns text[]
language sql immutable set search_path = '' as $$ select array['shield', 'magnet', 'turbo', 'multi', 'bonus', 'jump', 'coin', 'revive', 'luck', 'xp'] $$;

/** Mahsulot/rank nomi: tur:kalit (rank va kiyim — faqat 25 ta rankdan biri) */
create or replace function private.item_ok(p text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p ~ '^(rank|outfit|hero|skin|trail|style|shield|magnet|fx|bundle):[A-Za-z0-9]{2,24}$'
    and (split_part(p, ':', 1) not in ('rank', 'outfit') or split_part(p, ':', 2) = any(private.rank_ids())), false) $$;

create or replace function private.chk_int(p jsonb, p_key text, lo numeric, hi numeric, p_what text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  perform private.chk_num(p, p_key, lo, hi, p_what);
  if p ? p_key and (p ->> p_key)::numeric <> floor((p ->> p_key)::numeric) then raise exception 'bad_value' using detail = p_what || '.' || p_key; end if;
end $$;
create or replace function private.chk_text(p jsonb, p_key text, p_max integer, p_what text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p ? p_key and (jsonb_typeof(p -> p_key) <> 'string' or char_length(p ->> p_key) > p_max) then raise exception 'bad_value' using detail = p_what || '.' || p_key; end if;
end $$;
create or replace function private.chk_ts(p jsonb, p_key text, p_what text) returns timestamptz
language plpgsql immutable set search_path = '' as $$
begin
  if not p ? p_key or jsonb_typeof(p -> p_key) <> 'string' then raise exception 'bad_value' using detail = p_what || '.' || p_key; end if;
  return (p ->> p_key)::timestamptz;
exception when others then raise exception 'bad_value' using detail = p_what || '.' || p_key;
end $$;

/** Yangi bo'limlar: ranks, abilities, premium (qolganlari — eski tekshiruvda) */
create or replace function private.config_check2(p_section text, v jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare k text; x jsonb; y jsonb; i integer; w text;
  caps constant jsonb := '{"coin":30,"score":20,"xp":20,"dur":25,"luck":30,"revive":10,"shield":8,"hit":2,"dailyCoins":1000,"dailyGems":5,"world":150}';
  conds constant jsonb := '{"level":99,"meters":100000000,"best":1000000,"runs":1000000,"missions":100000,"ach":20,"coins":1000000000,"worlds":10,"tour":50,"tours":1000,"abil":100,"score":10000000000,"regions":12,"streak":365}';
  steps constant jsonb := '{"bonus":8,"jump":12,"coin":4,"revive":5,"luck":8,"xp":5}';
begin
  if p_section not in ('ranks', 'abilities', 'premium') then perform private.config_check(p_section, v); return; end if;
  if v is null or jsonb_typeof(v) <> 'object' or octet_length(v::text) > 65536 then raise exception 'bad_value' using detail = p_section; end if;
  if p_section = 'ranks' then
    perform private.chk_keys(v, array['ranks', 'events'], 'ranks');
    for k, x in select * from jsonb_each(coalesce(v -> 'ranks', '{}')) loop
      w := 'ranks.' || k;
      if not (k = any(private.rank_ids())) then raise exception 'bad_value' using detail = w; end if;
      perform private.chk_keys(x, array['cond', 'perks', 'reward', 'price', 'cost', 'currency', 'discount', 'enabled'], w);
      if x ? 'cond' then
        perform private.chk_keys(x -> 'cond', array(select jsonb_object_keys(conds)), w || '.cond');
        perform private.chk_int(x -> 'cond', c.key, 1, (conds ->> c.key)::numeric, w || '.cond') from jsonb_object_keys(x -> 'cond') c(key);
      end if;
      if x ? 'perks' then
        perform private.chk_keys(x -> 'perks', array(select jsonb_object_keys(caps)), w || '.perks');
        perform private.chk_num(x -> 'perks', c.key, 0, (caps ->> c.key)::numeric, w || '.perks') from jsonb_object_keys(x -> 'perks') c(key);
      end if;
      if x ? 'reward' then
        perform private.chk_keys(x -> 'reward', array['coins', 'diamonds'], w || '.reward');
        perform private.chk_int(x -> 'reward', 'coins', 0, 1000000, w || '.reward'); perform private.chk_int(x -> 'reward', 'diamonds', 0, 100000, w || '.reward');
      end if;
      perform private.chk_int(x, 'price', 1000, 100000000, w); perform private.chk_int(x, 'cost', 1, 100000, w);
      perform private.chk_int(x, 'discount', 0, 90, w); perform private.chk_bool(x, 'enabled', w);
      if x ? 'currency' and x ->> 'currency' not in ('som', 'diamonds') then raise exception 'bad_value' using detail = w || '.currency'; end if;
      if (x ? 'price' or x ? 'cost' or x ? 'currency') and k = any((private.rank_ids())[1:10]) then raise exception 'bad_value' using detail = w || '.price'; end if;
    end loop;
    if v ? 'events' then
      if jsonb_typeof(v -> 'events') <> 'array' or jsonb_array_length(v -> 'events') > 10 then raise exception 'bad_value' using detail = 'ranks.events'; end if;
      for x in select * from jsonb_array_elements(v -> 'events') loop
        perform private.chk_keys(x, array['id', 'rank', 'title', 'from', 'to'], 'ranks.events');
        if not (x ->> 'rank' = any(private.rank_ids())) then raise exception 'bad_value' using detail = 'ranks.events.rank'; end if;
        perform private.chk_text(x, 'id', 24, 'ranks.events'); perform private.chk_text(x, 'title', 60, 'ranks.events');
        if private.chk_ts(x, 'to', 'ranks.events') <= private.chk_ts(x, 'from', 'ranks.events') then raise exception 'bad_value' using detail = 'ranks.events.to'; end if;
      end loop;
    end if;
  elsif p_section = 'abilities' then
    perform private.chk_keys(v, private.ability_ids(), 'abilities');
    for k, x in select * from jsonb_each(v) loop
      w := 'abilities.' || k;
      perform private.chk_keys(x, array['costs', 'discount', 'enabled', 'step'], w);
      perform private.chk_int(x, 'discount', 0, 90, w); perform private.chk_bool(x, 'enabled', w);
      if x ? 'step' then
        if not steps ? k then raise exception 'bad_value' using detail = w || '.step'; end if;
        perform private.chk_num(x, 'step', 0, (steps ->> k)::numeric, w);
      end if;
      if x ? 'costs' then
        if jsonb_typeof(x -> 'costs') <> 'array' or jsonb_array_length(x -> 'costs') <> 10 then raise exception 'bad_value' using detail = w || '.costs'; end if;
        for i in 0..9 loop
          y := x -> 'costs' -> i;
          if jsonb_typeof(y) <> 'number' or (y #>> '{}')::numeric not between 0 and 1000000 or (y #>> '{}')::numeric <> floor((y #>> '{}')::numeric) then raise exception 'bad_value' using detail = w || '.costs'; end if;
        end loop;
      end if;
    end loop;
  else
    perform private.chk_keys(v, array['products', 'bundles', 'outfits'], 'premium');
    for k, x in select * from jsonb_each(coalesce(v -> 'products', '{}')) loop
      w := 'products.' || k;
      if not private.item_ok(k) or k like 'rank:%' then raise exception 'bad_value' using detail = w; end if;
      perform private.chk_keys(x, array['price', 'cost', 'currency', 'discount', 'enabled', 'name', 'desc'], w);
      perform private.chk_int(x, 'price', 1000, 100000000, w); perform private.chk_int(x, 'cost', 1, 10000000, w);
      perform private.chk_int(x, 'discount', 0, 90, w); perform private.chk_bool(x, 'enabled', w);
      perform private.chk_text(x, 'name', 40, w); perform private.chk_text(x, 'desc', 160, w);
      if x ? 'currency' and x ->> 'currency' not in ('som', 'diamonds', 'coins') then raise exception 'bad_value' using detail = w || '.currency'; end if;
      if x ->> 'currency' = 'diamonds' and coalesce((x ->> 'cost')::numeric, 0) > 100000 then raise exception 'bad_value' using detail = w || '.cost'; end if;
    end loop;
    for k, x in select * from jsonb_each(coalesce(v -> 'outfits', '{}')) loop
      if not (k = any(private.rank_ids())) then raise exception 'bad_value' using detail = 'outfits.' || k; end if;
      perform private.chk_keys(x, array['enabled'], 'outfits.' || k); perform private.chk_bool(x, 'enabled', 'outfits.' || k);
    end loop;
    if v ? 'bundles' then
      if jsonb_typeof(v -> 'bundles') <> 'array' or jsonb_array_length(v -> 'bundles') > 12 then raise exception 'bad_value' using detail = 'bundles'; end if;
      for x in select * from jsonb_array_elements(v -> 'bundles') loop
        perform private.chk_keys(x, array['id', 'name', 'desc', 'price', 'cost', 'currency', 'discount', 'enabled', 'coins', 'diamonds', 'heart', 'boost', 'items'], 'bundles');
        if coalesce(x ->> 'id', '') !~ '^c[0-9]{1,2}$' then raise exception 'bad_value' using detail = 'bundles.id'; end if;
        perform private.chk_text(x, 'name', 40, 'bundles'); perform private.chk_text(x, 'desc', 160, 'bundles');
        perform private.chk_int(x, 'price', 1000, 100000000, 'bundles'); perform private.chk_int(x, 'cost', 1, 10000000, 'bundles');
        perform private.chk_int(x, 'discount', 0, 90, 'bundles'); perform private.chk_bool(x, 'enabled', 'bundles');
        perform private.chk_int(x, 'coins', 0, 10000000, 'bundles'); perform private.chk_int(x, 'diamonds', 0, 100000, 'bundles');
        perform private.chk_int(x, 'heart', 0, 9, 'bundles'); perform private.chk_int(x, 'boost', 0, 9, 'bundles');
        if x ? 'currency' and x ->> 'currency' not in ('som', 'diamonds', 'coins') then raise exception 'bad_value' using detail = 'bundles.currency'; end if;
        if x ->> 'currency' = 'diamonds' and coalesce((x ->> 'cost')::numeric, 0) > 100000 then raise exception 'bad_value' using detail = 'bundles.cost'; end if;
        if x ? 'items' then
          if jsonb_typeof(x -> 'items') <> 'array' or jsonb_array_length(x -> 'items') > 6 then raise exception 'bad_value' using detail = 'bundles.items'; end if;
          if exists (select 1 from jsonb_array_elements(x -> 'items') e where jsonb_typeof(e) <> 'string' or not private.item_ok(e #>> '{}') or (e #>> '{}') ~ '^(rank|bundle):') then
            raise exception 'bad_value' using detail = 'bundles.items';
          end if;
        end if;
      end loop;
    end if;
  end if;
end $$;

-- saqlash: yangi tekshiruv orqali (eski bo'limlar ham o'sha yerdan eski tekshiruvga boradi)
create or replace function public.tr_admin_config_set(p_token text, p_section text, p_value jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); old jsonb; v bigint;
begin
  if s is null then return private.denied(); end if;
  if not private.rate('cfg:' || s, 120, 3600) then raise exception 'rate_limit'; end if;
  perform private.config_check2(p_section, p_value);
  select value into old from private.config where section = p_section;
  insert into private.config (section, value, updated_at) values (p_section, p_value, now())
  on conflict (section) do update set value = excluded.value, updated_at = now();
  update private.settings set value = to_jsonb(coalesce((value #>> '{}')::bigint, 1) + 1), updated_at = now() where key = 'config_version'
  returning (value #>> '{}')::bigint into v;
  perform private.change(s, 'config', p_section, jsonb_build_object('old', old, 'new', p_value));
  return jsonb_build_object('ok', true, 'version', v);
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 3) O'yinchi: muntazam aloqa (rank holati), sovg'a olish (mahsulotlar bilan)
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function public.tr_sync(p_id uuid, p_secret text, p_state jsonb default '{}'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.players := private.player(p_id, p_secret); s jsonb := coalesce(p_state, '{}'::jsonb); tier text; until timestamptz; rs jsonb;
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
  -- rank holati (faqat ko'rsatish uchun): noma'lum qiymatlar tashlab yuboriladi, hajmi cheklangan
  rs := s -> 'rank';
  if jsonb_typeof(rs) = 'object' and octet_length(rs::text) <= 6000 then
    update public.players set
      rank_top = case when rs ->> 'top' = any(private.rank_ids()) then rs ->> 'top' end,
      rank_state = jsonb_build_object(
        'own', (select coalesce(jsonb_agg(x order by array_position(private.rank_ids(), x)), '[]'::jsonb) from (select distinct x from jsonb_array_elements_text(case when jsonb_typeof(rs -> 'own') = 'array' then rs -> 'own' else '[]'::jsonb end) x where x = any(private.rank_ids())) q),
        'badge', case when rs ->> 'badge' = any(private.rank_ids()) then rs ->> 'badge' end,
        'outfit', case when rs ->> 'outfit' = any(private.rank_ids()) then rs ->> 'outfit' end,
        'abil', (select coalesce(jsonb_object_agg(k, least(greatest(v::integer, 0), 10)), '{}'::jsonb) from jsonb_each_text(case when jsonb_typeof(rs -> 'abil') = 'object' then rs -> 'abil' else '{}'::jsonb end) e(k, v) where k = any(private.ability_ids()) and v ~ '^[0-9]{1,2}$'),
        'prem', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select distinct x from jsonb_array_elements_text(case when jsonb_typeof(rs -> 'prem') = 'array' then rs -> 'prem' else '[]'::jsonb end) x where private.item_ok(x) limit 80) q),
        'at', now())
    where id = p.id;
  end if;
  insert into public.player_days (day, player_id) values (private.today(), p.id) on conflict do nothing;
  return jsonb_build_object(
    'code', p.code,
    'config_version', coalesce((select (value #>> '{}')::bigint from private.settings where key = 'config_version'), 1),
    'server_time', now(),
    -- doimiy mahsulotlar (berilgan/sotib olingan ranklar va premium buyumlar): o'yin o'zidagisi bilan birlashtiradi
    'items', coalesce((select jsonb_agg(i.item order by i.created_at) from public.player_items i where i.player_id = p.id), '[]'::jsonb),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'items', to_jsonb(g.items), 'note', g.note, 'at', g.created_at) order by g.id)
        from public.grant_targets t join public.grants g on g.id = t.grant_id
        where t.player_id = p.id and t.claimed_at is null and g.expires_at > now()), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(x order by (x ->> 'id')::bigint) from (
        select jsonb_build_object('id', m.id, 'title', m.title, 'body', m.body, 'at', m.created_at) x
        from public.admin_message_targets t join public.admin_messages m on m.id = t.message_id
        where t.player_id = p.id and t.read_at is null and m.expires_at > now() order by m.id limit 10) q), '[]'::jsonb));
end $$;

create or replace function public.tr_claim(p_id uuid, p_secret text, p_grant bigint) returns jsonb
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
      return jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'items', to_jsonb(g.items), 'note', g.note, 'already', true);
    end if;
    raise exception 'expired';
  end if;
  return jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'items', to_jsonb(g.items), 'note', g.note, 'already', false);
end $$;

-- ---------------------------------------------------------------------------------------------------------------------
-- 4) Admin: rank/mahsulot berish, o'yinchi rankini ko'rish, ranklar statistikasi
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function public.tr_admin_grant_items(p_token text, p_audience text, p_ids uuid[], p_items text[], p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); g bigint; n integer; its text[];
begin
  if s is null then return private.denied(); end if;
  if not private.rate('grant:' || s, 30, 3600) then raise exception 'rate_limit'; end if;
  if p_audience is null or p_audience not in ('one', 'selected', 'all', 'subscribers', 'vip') then raise exception 'bad_value' using detail = 'audience'; end if;
  select array_agg(distinct x order by x) into its from unnest(coalesce(p_items, '{}'::text[])) x;
  if coalesce(cardinality(its), 0) not between 1 and 20 or exists (select 1 from unnest(its) x where not private.item_ok(x)) then raise exception 'bad_value' using detail = 'items'; end if;
  insert into public.grants (audience, coins, diamonds, items, note) values (p_audience, 0, 0, its, coalesce(private.clean(p_note, 200), '')) returning id into g;
  insert into public.grant_targets (grant_id, player_id) select g, a from private.audience(p_audience, p_ids) a;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'no_targets'; end if;
  update public.grants set targets = n where id = g;
  -- doimiy mahsulotlar darhol akkauntga yoziladi (bonus paketi — bir martalik, faqat sovg'a orqali)
  insert into public.player_items (player_id, item, source, grant_id)
  select t.player_id, x, 'grant', g from public.grant_targets t cross join unnest(its) x where t.grant_id = g and x !~ '^bundle:'
  on conflict (player_id, item) do nothing;
  perform private.change(s, 'grant_items', p_audience, jsonb_build_object('grant', g, 'items', to_jsonb(its), 'targets', n, 'note', private.clean(p_note, 200)));
  return jsonb_build_object('id', g, 'targets', n);
end $$;

create or replace function private.player_json(p public.players) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'created_at', p.created_at, 'last_seen_at', p.last_seen_at,
    'online', p.last_seen_at > now() - interval '5 minutes', 'platform', p.platform, 'version', p.version, 'lang', p.lang, 'referrer', p.referrer,
    'runs', p.runs, 'best_distance', p.best_distance, 'best_score', p.best_score, 'total_distance', p.total_distance, 'total_seconds', p.total_seconds,
    'coins_earned', p.coins_earned, 'diamonds_earned', p.diamonds_earned, 'coins', p.coins, 'diamonds', p.diamonds,
    'sub', case when p.sub_until > now() then p.sub_tier end, 'sub_until', case when p.sub_until > now() then p.sub_until end,
    'rank_top', p.rank_top) $$;

create or replace function public.tr_admin_player(p_token text, p_player uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token); p public.players;
begin
  if s is null then return private.denied(); end if;
  select * into p from public.players where id = p_player;
  if p.id is null then raise exception 'not_found'; end if;
  return private.player_json(p) || jsonb_build_object(
    'days', (select count(*) from public.player_days where player_id = p.id),
    'rank_state', coalesce(p.rank_state, '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('item', i.item, 'source', i.source, 'at', i.created_at) order by i.created_at) from public.player_items i where i.player_id = p.id), '[]'::jsonb),
    'recent_runs', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'distance', distance, 'score', score, 'coins', coins, 'diamonds', diamonds, 'seconds', seconds) order by at desc)
        from (select * from public.player_runs where player_id = p.id order by at desc limit 10) r), '[]'::jsonb),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'coins', g.coins, 'diamonds', g.diamonds, 'items', to_jsonb(g.items), 'note', g.note, 'at', g.created_at, 'claimed_at', t.claimed_at) order by g.id desc)
        from (select * from public.grant_targets where player_id = p.id order by grant_id desc limit 10) t join public.grants g on g.id = t.grant_id), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'at', m.created_at, 'read_at', t.read_at) order by m.id desc)
        from (select * from public.admin_message_targets where player_id = p.id order by message_id desc limit 10) t join public.admin_messages m on m.id = t.message_id), '[]'::jsonb));
end $$;

create or replace function public.tr_admin_grants(p_token text, p_offset integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'audience', g.audience, 'coins', g.coins, 'diamonds', g.diamonds, 'items', to_jsonb(g.items), 'note', g.note,
      'targets', g.targets, 'claimed', (select count(*) from public.grant_targets t where t.grant_id = g.id and t.claimed_at is not null),
      'at', g.created_at, 'expires_at', g.expires_at,
      'player', case when g.audience = 'one' then (select p.code from public.grant_targets t join public.players p on p.id = t.player_id where t.grant_id = g.id limit 1) end) order by g.id desc)
    from (select * from public.grants order by id desc offset greatest(coalesce(p_offset, 0), 0) limit 30) g), '[]'::jsonb);
end $$;

/** Ranklar bo'yicha o'yinchilar soni (eng yuqori rank) va berilgan mahsulotlar */
create or replace function public.tr_admin_rank_stats(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.admin_session(p_token);
begin
  if s is null then return private.denied(); end if;
  return jsonb_build_object(
    'ranks', coalesce((select jsonb_object_agg(rank_top, n) from (select rank_top, count(*) n from public.players where rank_top is not null group by rank_top) q), '{}'::jsonb),
    'players', (select count(*) from public.players),
    'items', coalesce((select jsonb_object_agg(item, n) from (select item, count(*) n from public.player_items group by item order by n desc limit 60) q), '{}'::jsonb));
end $$;

revoke execute on function private.rank_ids(), private.ability_ids(), private.item_ok(text), private.chk_int(jsonb, text, numeric, numeric, text),
  private.chk_text(jsonb, text, integer, text), private.chk_ts(jsonb, text, text), private.config_check2(text, jsonb) from public, anon, authenticated;
revoke execute on function public.tr_admin_grant_items(text, text, uuid[], text[], text), public.tr_admin_rank_stats(text) from public, authenticated;
grant execute on function public.tr_admin_grant_items(text, text, uuid[], text[], text), public.tr_admin_rank_stats(text) to anon;

-- ---------------------------------------------------------------------------------------------------------------------
-- 5) Zaxirada o'yinchilarning doimiy mahsulotlari ham saqlanadi
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function private.backup_make(p_kind text, p_note text default null) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; c jsonb; bid bigint;
begin
  d := jsonb_build_object(
    'players', coalesce((select jsonb_agg(to_jsonb(p) - 'secret_hash') from public.players p), '[]'::jsonb),
    'config', coalesce((select jsonb_object_agg(section, value) from private.config), '{}'::jsonb),
    'events', coalesce((select jsonb_agg(to_jsonb(e)) from public.game_events e), '[]'::jsonb),
    'ads', coalesce((select jsonb_agg(to_jsonb(a) - 'image') from public.ads a), '[]'::jsonb),
    'grants', coalesce((select jsonb_agg(to_jsonb(g)) from public.grants g), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m)) from public.admin_messages m), '[]'::jsonb),
    'player_items', coalesce((select jsonb_agg(to_jsonb(i)) from public.player_items i), '[]'::jsonb));
  c := jsonb_build_object('players', jsonb_array_length(d -> 'players'), 'events', jsonb_array_length(d -> 'events'), 'ads', jsonb_array_length(d -> 'ads'),
    'grants', jsonb_array_length(d -> 'grants'), 'messages', jsonb_array_length(d -> 'messages'), 'player_items', jsonb_array_length(d -> 'player_items'));
  insert into private.backups (kind, note, counts, data) values (p_kind, p_note, c, d) returning id into bid;
  delete from private.backups where kind = p_kind and id not in (select id from private.backups where kind = p_kind order by id desc limit case when p_kind = 'auto' then 7 else 10 end);
  return bid;
end $$;
revoke execute on function private.backup_make(text, text) from public, anon, authenticated;
