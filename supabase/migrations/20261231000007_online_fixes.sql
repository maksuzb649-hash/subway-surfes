-- TOSHKENT RUNNER 2.0.0 — tuzatish: suhbat a'zolari ro'yxatida taxallus/rasm versiyasi (rev).
-- Mijoz realtime orqali kelgan conversation_members.nick_rev ni shu qiymat bilan solishtiradi: farq bo'lsa,
-- suhbatdosh taxallusi yoki rasmi o'zgargan — suhbat sarlavhasi va xabarlardagi ism sahifani yangilamasdan almashadi.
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
        'role', m.role, 'state', m.state, 'read', m.last_read_id, 'delivered', m.last_delivered_id, 'rev', m.nick_rev,
        'online', p.show_online and p.last_seen_at > now() - interval '90 seconds',
        'last_seen', case when p.show_online then p.last_seen_at end) order by (m.role = 'owner') desc, (m.role = 'admin') desc, p.nickname)
      from public.conversation_members m join public.profiles p on p.id = m.user_id
      where m.conversation_id = p_conv and m.state in ('active', 'pending')), '[]'::jsonb));
end $$;
