-- TOSHKENT RUNNER — online tizim, 5-qism: ovozli qo'ng'iroqlar (WebRTC).
-- Ovoz qurilmalar orasida to'g'ridan-to'g'ri (peer-to-peer, shifrlangan DTLS-SRTP) o'tadi. Server qo'ng'iroq holatini
-- saqlaydi, signal (SDP va ICE) esa yopiq realtime kanal call:<id> orqali faqat ikki qatnashchiga yetadi.
-- STUN — Google'ning ochiq serveri; TURN (ba'zi mobil tarmoqlarda zarur) — egasi panelda kiritadi, kodda saqlanmaydi.

create table if not exists private.settings (
  key text primary key,
  value jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  caller uuid references public.profiles (id) on delete set null,
  callee uuid references public.profiles (id) on delete set null,
  status text not null default 'ringing' check (status in ('ringing', 'active', 'ended', 'declined', 'missed', 'canceled', 'failed')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  ended_by uuid,
  end_reason text,
  caller_beat timestamptz,
  callee_beat timestamptz
);
create index if not exists calls_caller on public.calls (caller, created_at desc);
create index if not exists calls_callee on public.calls (callee, created_at desc);
create index if not exists calls_live on public.calls (status) where status in ('ringing', 'active');

alter table public.calls enable row level security;
revoke all on public.calls from anon, authenticated;
grant select on public.calls to authenticated;            -- realtime: jiringlash va holat o'zgarishi faqat qatnashchilarga
drop policy if exists "qo'ng'iroq qatnashchilari" on public.calls;
create policy "qo'ng'iroq qatnashchilari" on public.calls for select to authenticated using ((select auth.uid()) in (caller, callee));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'calls') then
    alter publication supabase_realtime add table public.calls;
  end if;
end $$;

/** ICE serverlari: STUN doim; TURN — egasi kiritgan bo'lsa (faqat kirgan foydalanuvchiga, qo'ng'iroq paytida beriladi) */
create or replace function private.ice_servers() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_array(jsonb_build_object('urls', jsonb_build_array('stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302')))
    || coalesce((select jsonb_build_array(jsonb_build_object('urls', value -> 'urls', 'username', value ->> 'username', 'credential', value ->> 'credential'))
                 from private.settings where key = 'turn' and value is not null), '[]'::jsonb)
$$;

/** Qo'ng'iroqni yakunlash: holat, suhbatga tizim xabari ("call:holat:soniya"), o'tkazib yuborilganda bildirishnoma */
create or replace function private.call_finish(p_call uuid, p_status text, p_by uuid, p_reason text) returns public.calls
language plpgsql volatile security definer set search_path = '' as $$
declare c public.calls; dur integer; nick text;
begin
  update public.calls set status = p_status, ended_at = now(), ended_by = p_by, end_reason = left(p_reason, 40)
  where id = p_call and status in ('ringing', 'active') returning * into c;
  if c.id is null then select * into c from public.calls where id = p_call; return c; end if;
  dur := case when c.answered_at is null then 0 else greatest(0, extract(epoch from c.ended_at - c.answered_at)::integer) end;
  perform private.sys_message(c.conversation_id, c.caller, 'call:' || p_status || ':' || dur);
  if p_status = 'missed' and c.callee is not null then
    select nickname into nick from public.profiles where id = c.caller;
    insert into public.user_notifications (user_id, kind, title, body, data)
    values (c.callee, 'system', 'O‘tkazib yuborilgan qo‘ng‘iroq', coalesce(nick, '') || ' sizga qo‘ng‘iroq qildi',
            jsonb_build_object('type', 'missed_call', 'conv', c.conversation_id, 'from', c.caller, 'nick', nick));
  end if;
  return c;
end $$;

/** Osilib qolgan qo'ng'iroqlar: 50 soniya javobsiz — o'tkazib yuborilgan; 90 soniya "tirik" signali yo'q — tugagan */
create or replace function private.calls_sweep() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare c record;
begin
  for c in select id, status from public.calls
           where (status = 'ringing' and created_at < now() - interval '50 seconds')
              or (status = 'active' and least(coalesce(caller_beat, answered_at), coalesce(callee_beat, answered_at)) < now() - interval '90 seconds')
           for update skip locked loop
    perform private.call_finish(c.id, case when c.status = 'ringing' then 'missed' else 'ended' end, null, 'timeout');
  end loop;
end $$;

/** Qo'ng'iroq boshlash: faqat ikkala tomon qabul qilgan shaxsiy suhbatda, bloklanmagan, band bo'lmagan */
create or replace function public.call_start(p_conv uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_chat(); c public.conversations; other uuid; my text; os text; cid uuid; g boolean := private.is_guest(u);
begin
  perform private.calls_sweep();
  select * into c from public.conversations where id = p_conv and deleted_at is null;
  if c.id is null or c.kind <> 'direct' then raise exception 'not_found'; end if;
  if c.locked then raise exception 'locked'; end if;
  select state into my from public.conversation_members where conversation_id = p_conv and user_id = u;
  if my is distinct from 'active' then raise exception 'not_member'; end if;
  select user_id, state into other, os from public.conversation_members where conversation_id = p_conv and user_id <> u;
  if other is null or os is distinct from 'active' then raise exception 'call_unavailable'; end if;
  if not private.user_chat_ok(other) then raise exception 'user_unavailable'; end if;
  if private.blocked_between(u, other) then raise exception 'blocked'; end if;
  if not private.rate('call:' || u::text, case when g then 5 else 10 end, 600)
     or not private.rate('call_day:' || u::text, case when g then 20 else 60 end, 86400) then raise exception 'rate_limit'; end if;
  if exists (select 1 from public.calls where status in ('ringing', 'active') and (caller in (u, other) or callee in (u, other))) then
    raise exception 'busy';
  end if;
  insert into public.calls (conversation_id, caller, callee) values (p_conv, u, other) returning id into cid;
  insert into public.activity (user_id, kind, meta) values (u, 'call', jsonb_build_object('call', cid, 'to', other));
  return jsonb_build_object('id', cid, 'callee', other, 'ice', private.ice_servers());
end $$;

/** Javob berish (faqat chaqirilgan odam, jiringlash tugamagan bo'lsa) */
create or replace function public.call_answer(p_call uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_chat(); c public.calls;
begin
  update public.calls set status = 'active', answered_at = now(), caller_beat = now(), callee_beat = now()
  where id = p_call and callee = u and status = 'ringing' and created_at > now() - interval '50 seconds' returning * into c;
  if c.id is null then raise exception 'call_over'; end if;
  return jsonb_build_object('id', c.id, 'caller', c.caller, 'ice', private.ice_servers());
end $$;

/** Tugatish: rad etish, bekor qilish, go'shakni qo'yish, javobsiz, ulanib bo'lmadi */
create or replace function public.call_end(p_call uuid, p_reason text default 'hangup') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_user(); c public.calls; st text;
begin
  select * into c from public.calls where id = p_call and u in (caller, callee);
  if c.id is null then raise exception 'not_found'; end if;
  if c.status not in ('ringing', 'active') then return jsonb_build_object('status', c.status); end if;
  st := case
    when p_reason = 'failed' then 'failed'
    when c.status = 'active' then 'ended'
    when p_reason = 'timeout' then 'missed'
    when u = c.callee then 'declined'
    else 'canceled' end;
  c := private.call_finish(p_call, st, u, coalesce(p_reason, 'hangup'));
  return jsonb_build_object('status', c.status);
end $$;

/** Suhbat davomida har 20–30 soniyada: "men hali shu yerdaman" */
create or replace function public.call_beat(p_call uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_user(); st text;
begin
  update public.calls set caller_beat = case when caller = u then now() else caller_beat end,
                          callee_beat = case when callee = u then now() else callee_beat end
  where id = p_call and u in (caller, callee) and status = 'active';
  select status into st from public.calls where id = p_call and u in (caller, callee);
  if st is null then raise exception 'not_found'; end if;
  return jsonb_build_object('status', st);
end $$;

/** Ilova ochilganda: menga hozir jiringlayotgan qo'ng'iroq (realtime xabari o'tkazib yuborilgan bo'lsa ham) */
create or replace function public.call_pending() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := private.need_member();
begin
  perform private.calls_sweep();
  return (select jsonb_build_object('id', c.id, 'conv', c.conversation_id, 'caller', c.caller, 'nick', p.nickname, 'avatar_url', p.avatar_url,
            'owner', p.is_owner, 'at', c.created_at)
          from public.calls c left join public.profiles p on p.id = c.caller
          where c.callee = u and c.status = 'ringing' and c.created_at > now() - interval '50 seconds'
          order by c.created_at desc limit 1);
end $$;

-- ---------------------------------------------------------------- ega: qo'ng'iroq serveri (TURN) sozlamasi

create or replace function public.admin_settings() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_settings');
begin
  if a is null then return private.denied(); end if;
  return jsonb_build_object(
    'turn', (select case when value is null then null else jsonb_build_object('urls', value -> 'urls', 'username', value ->> 'username',
               'has_credential', coalesce(value ->> 'credential', '') <> '') end from private.settings where key = 'turn'),
    'turn_updated_at', (select updated_at from private.settings where key = 'turn'));
end $$;

/** TURN: 1–4 ta turn:/turns: manzil, foydalanuvchi nomi va parol (javobda parol qaytarilmaydi; jurnalga parolsiz yoziladi) */
create or replace function public.admin_settings_set(p_key text, p_value jsonb default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a uuid := private.admin_id('admin_settings_set'); v jsonb := p_value;
begin
  if a is null then return private.denied(); end if;
  if p_key is distinct from 'turn' then raise exception 'bad_value'; end if;
  if v is not null then
    if jsonb_typeof(v -> 'urls') is distinct from 'array' or jsonb_array_length(v -> 'urls') not between 1 and 4
       or exists (select 1 from jsonb_array_elements(v -> 'urls') x
                  where jsonb_typeof(x) <> 'string' or (x #>> '{}') !~ '^turns?:[A-Za-z0-9.-]+(:[0-9]{2,5})?(\?transport=(udp|tcp))?$')
       or char_length(coalesce(v ->> 'username', '')) not between 1 and 200
       or char_length(coalesce(v ->> 'credential', '')) not between 1 and 300 then
      raise exception 'bad_value';
    end if;
    v := jsonb_build_object('urls', v -> 'urls', 'username', v ->> 'username', 'credential', v ->> 'credential');
  end if;
  insert into private.settings (key, value, updated_at, updated_by) values (p_key, v, now(), a)
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = a;
  perform private.audit('settings_turn', null, p_key, jsonb_build_object('cleared', v is null, 'urls', v -> 'urls'));
  return public.admin_settings();
end $$;
