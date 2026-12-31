-- TOSHKENT RUNNER — online tizim, 4-qism: do'stlar.
-- O'yinchilar bir-birini faqat taxallus bo'yicha topadi (o'yinchi kodi ko'rsatilmaydi), do'stlik so'rovi yuboradi,
-- qabul qiladi yoki rad etadi. Do'stlar bir-biriga darhol yoza oladi ("faqat do'stlar" sozlamasi ham shunga tayanadi).

create table if not exists public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index if not exists friendships_b on public.friendships (user_b, status);
create index if not exists friendships_requester on public.friendships (requested_by, status, created_at desc);

alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;

/** a uchun b bilan holat: none | outgoing (a so'rov yuborgan) | incoming (b so'rov yuborgan) | friends */
create or replace function private.friend_state(a uuid, b uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when f.status = 'accepted' then 'friends' when f.requested_by = a then 'outgoing' else 'incoming' end
    from public.friendships f where f.user_a = least(a, b) and f.user_b = greatest(a, b)), 'none')
$$;

/** Do'stlik so'rovi. Qarshi tomon allaqachon so'rov yuborgan bo'lsa — darhol do'st bo'lishadi */
create or replace function public.friend_request(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_member(); t public.profiles; st text; g boolean := private.is_guest(u); my_age text; nick text;
begin
  if p_user is null or p_user = u then raise exception 'bad_value'; end if;
  select age_group, nickname into my_age, nick from public.profiles where id = u;
  if my_age is null then raise exception 'age_required'; end if;
  if my_age = 'u13' then raise exception 'chat_disabled'; end if;
  select * into t from public.profiles where id = p_user;
  if t.id is null then raise exception 'not_found'; end if;
  if not private.user_chat_ok(p_user) or t.dm_policy = 'nobody' then raise exception 'user_unavailable'; end if;
  if private.blocked_between(u, p_user) then raise exception 'blocked'; end if;
  st := private.friend_state(u, p_user);
  if st in ('friends', 'outgoing') then return jsonb_build_object('friend', st); end if;
  if st = 'incoming' then return public.friend_respond(p_user, true); end if;
  -- spamdan himoya: soatiga 20 (mehmonga 10), kuniga 100 (mehmonga 30), javobsiz so'rovlar 200 tagacha
  if not private.rate('friend:' || u::text, case when g then 10 else 20 end, 3600)
     or not private.rate('friend_day:' || u::text, case when g then 30 else 100 end, 86400) then raise exception 'rate_limit'; end if;
  if (select count(*) from public.friendships where requested_by = u and status = 'pending') >= 200 then raise exception 'limit'; end if;
  if (select count(*) from public.friendships where (user_a = u or user_b = u) and status = 'accepted') >= 1000 then raise exception 'limit'; end if;
  insert into public.friendships (user_a, user_b, requested_by) values (least(u, p_user), greatest(u, p_user), u);
  if not exists (select 1 from public.user_notifications where user_id = p_user and data ->> 'type' = 'friend_request'
                 and data ->> 'from' = u::text and created_at > now() - interval '1 day') then
    insert into public.user_notifications (user_id, kind, title, body, data)
    values (p_user, 'system', 'Do‘stlik so‘rovi', nick || ' sizni do‘stlar ro‘yxatiga qo‘shmoqchi',
            jsonb_build_object('type', 'friend_request', 'from', u, 'nick', nick));
  end if;
  insert into public.activity (user_id, kind, meta) values (u, 'friend_request', jsonb_build_object('to', p_user));
  return jsonb_build_object('friend', 'outgoing');
end $$;

/** Kelgan so'rovga javob. Qabul qilinsa, ular o'rtasidagi kutilayotgan shaxsiy suhbat ham ochiladi */
create or replace function public.friend_respond(p_user uuid, p_accept boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_member(); f public.friendships; nick text;
begin
  select * into f from public.friendships where user_a = least(u, p_user) and user_b = greatest(u, p_user);
  if f.user_a is null or f.status <> 'pending' or f.requested_by = u then raise exception 'not_found'; end if;
  if not coalesce(p_accept, false) then
    delete from public.friendships where user_a = f.user_a and user_b = f.user_b;
    return jsonb_build_object('friend', 'none');
  end if;
  if private.blocked_between(u, p_user) then raise exception 'blocked'; end if;
  update public.friendships set status = 'accepted', accepted_at = now() where user_a = f.user_a and user_b = f.user_b;
  update public.conversation_members m set state = 'active', accepted_at = coalesce(m.accepted_at, now())
  from public.conversations c
  where c.id = m.conversation_id and c.kind = 'direct' and c.deleted_at is null and m.state = 'pending'
    and c.direct_key = least(u::text, p_user::text) || ':' || greatest(u::text, p_user::text);
  select nickname into nick from public.profiles where id = u;
  insert into public.user_notifications (user_id, kind, title, body, data)
  values (p_user, 'system', 'Do‘stlik qabul qilindi', nick || ' do‘stlik so‘rovingizni qabul qildi',
          jsonb_build_object('type', 'friend_accepted', 'from', u, 'nick', nick));
  insert into public.activity (user_id, kind, meta) values (u, 'friend_accept', jsonb_build_object('user', p_user));
  return jsonb_build_object('friend', 'friends');
end $$;

/** Do'stlikdan chiqarish yoki o'z so'rovini bekor qilish */
create or replace function public.friend_remove(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_member(); n integer;
begin
  delete from public.friendships where user_a = least(u, p_user) and user_b = greatest(u, p_user) and (status = 'accepted' or requested_by = u);
  get diagnostics n = row_count;
  if n > 0 then insert into public.activity (user_id, kind, meta) values (u, 'friend_remove', jsonb_build_object('user', p_user)); end if;
  return jsonb_build_object('friend', private.friend_state(u, p_user), 'removed', n);
end $$;

/** Do'stlar, kelgan va yuborilgan so'rovlar (online holati bilan; o'yinchi kodi va email qaytarilmaydi) */
create or replace function public.friends_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.need_member();
begin
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(x order by x.online desc, lower(x.nickname)) from (
       select p.id, p.nickname, p.avatar_url, p.is_owner as owner,
         (p.show_online and p.last_seen_at > now() - interval '90 seconds') as online,
         case when p.show_online then p.last_seen_at end as last_seen,
         (select c.id from public.conversations c where c.deleted_at is null
            and c.direct_key = least(u::text, p.id::text) || ':' || greatest(u::text, p.id::text)) as direct,
         f.accepted_at as since
       from public.friendships f join public.profiles p on p.id = case when f.user_a = u then f.user_b else f.user_a end
       where (f.user_a = u or f.user_b = u) and f.status = 'accepted') x), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(x order by x.at desc) from (
       select p.id, p.nickname, p.avatar_url, p.is_owner as owner, f.created_at as at
       from public.friendships f join public.profiles p on p.id = f.requested_by
       where (f.user_a = u or f.user_b = u) and f.status = 'pending' and f.requested_by <> u) x), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(x order by x.at desc) from (
       select p.id, p.nickname, p.avatar_url, p.is_owner as owner, f.created_at as at
       from public.friendships f join public.profiles p on p.id = case when f.user_a = u then f.user_b else f.user_a end
       where (f.user_a = u or f.user_b = u) and f.status = 'pending' and f.requested_by = u) x), '[]'::jsonb));
end $$;
