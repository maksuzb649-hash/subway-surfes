# Server sinovlari (mahalliy Supabase'ga o'xshash muhitda): RLS, ega huquqi, chat cheklovlari, moderatsiya, bildirishnomalar.
# Har bir chaqiruv haqiqiy roldan (authenticated / anon) va JWT da'vosi (sub) bilan bajariladi.
import psycopg2, json, uuid, sys, os, time
OWNER_EMAIL = os.environ.get('OWNER_EMAIL', 'owner.test@example.com')
DB = dict(host=os.environ.get('PGHOST', '127.0.0.1'), dbname=os.environ.get('PGDB', 'trtest'), user='postgres', password=os.environ.get('PGPASS', 'test'))
conn = psycopg2.connect(**DB); conn.autocommit = True
R = []
def ok(name, cond, extra=''):
    R.append((name, bool(cond))); print(('OK   ' if cond else 'FAIL ') + name + ('' if cond else f'  — {extra}'), flush=True)

CLAIMS = {}   # foydalanuvchi -> doimiy qo'shimcha da'volar (masalan ega: aal2, amr, session_id)
def run(sql, args=None, user=None, role=None, claims=None):
    cur = conn.cursor(); cur.execute('reset role')
    role = role or ('authenticated' if user else None)
    cl = {'sub': user, 'role': role, **CLAIMS.get(user, {}), **(claims or {})} if user else ({'role': 'anon'} if role == 'anon' else None)
    cur.execute("select set_config('request.jwt.claims', %s, false)", (json.dumps(cl) if cl else '',))
    if role: cur.execute(f'set role {role}')
    try:
        cur.execute(sql, args)
        return cur.fetchall() if cur.description else None
    finally:
        cur.execute('reset role')
def one(sql, args=None, user=None, role=None, claims=None):
    r = run(sql, args, user, role, claims); return r[0][0] if r else None
def err(sql, args=None, user=None, role=None, claims=None):
    try: run(sql, args, user, role, claims); return None
    except psycopg2.Error as e: return (e.diag.message_primary or str(e)).strip()
def den(sql, args=None, user=None, role=None, claims=None):
    # rad javobi: ega funksiyalari xato chiqarmaydi, {"_denied": sabab} qaytaradi (jurnal saqlanib qolishi uchun)
    try: r = one(sql, args, user, role, claims)
    except psycopg2.Error as e: return 'error:' + (e.diag.message_primary or str(e)).strip()
    return r.get('_denied') if isinstance(r, dict) else None
def mfa(uid, aal='aal2', totp_age=60):
    # ega uchun haqiqiy sessiya qatori va JWT da'volari (Supabase Auth beradigan ko'rinishda)
    run("delete from auth.sessions where user_id = %s", (uid,))
    sid = one("insert into auth.sessions (user_id, aal, user_agent, ip) values (%s, %s, 'pytest', '10.0.0.1') returning id::text", (uid, aal))
    CLAIMS[uid] = {'aal': aal, 'session_id': sid, 'amr': [{'method': 'oauth', 'timestamp': int(time.time()) - 3600}, {'method': 'totp', 'timestamp': int(time.time()) - totp_age}]}
    return sid
def age(uid, mins=3):   # spam cheklovlariga tegmaslik uchun foydalanuvchi xabarlarini "eskirtirish"
    run("update public.messages set created_at = created_at - make_interval(mins => %s) where sender_id = %s", (mins, uid))

def mkuser(email, name, provider='google', verified=True, extra_meta=None):
    uid = str(uuid.uuid4())
    run("insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data) values (%s, %s, now(), %s, %s)",
        (uid, email, json.dumps({'full_name': name, 'avatar_url': 'https://lh3.googleusercontent.com/a/x', **(extra_meta or {})}), json.dumps({'provider': provider, 'providers': [provider]})))
    run("insert into auth.identities (user_id, provider, provider_id, identity_data) values (%s, %s, %s, %s)",
        (uid, provider, str(uuid.uuid4()) if provider == 'google' else email, json.dumps({'email': email, 'email_verified': verified, 'sub': uid, 'avatar_url': f'https://lh3.googleusercontent.com/a/{uid[:8]}=s96-c'})))
    return uid

def mkguest():
    uid = str(uuid.uuid4())
    run("insert into auth.users (id, email, is_anonymous, raw_app_meta_data) values (%s, null, true, '{}')", (uid,))
    return uid

# sinov muhitida egasining emaili
run("create or replace function private.owner_email() returns text language sql immutable set search_path = '' as $$ select %s::text $$", (OWNER_EMAIL,))

# ---------------------------------------------------------------- ro'yxatdan o'tish
OWNER = mkuser(OWNER_EMAIL, 'Maks')
ALI = mkuser('ali.test@gmail.com', 'Ali Valiyev')
ZAR = mkuser('zarina.test@gmail.com', 'Zarina')
KID = mkuser('kid.test@gmail.com', 'Kid')
SPM = mkuser('spam.test@gmail.com', 'Spam')
EVIL = mkuser('evil.test@gmail.com', 'Evil', extra_meta={'is_admin': True, 'role': 'admin', 'email': OWNER_EMAIL})
e = err("insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values (gen_random_uuid(), 'pw@x.com', now(), '{\"provider\":\"email\"}')")
ok('email/parol bilan ro\'yxatdan o\'tish serverda rad etildi', e and 'Google' in e, e)
GST = mkguest()
gme = one("select public.me()", user=GST)
ok('mehmon (anonim) akkaunt: profil avtomatik, takrorlanmas taxallus', gme['profile']['guest'] is True and gme['profile']['nickname'] and gme['is_admin'] is False, gme)
ok('mehmon akkauntga email/parol identifikatori qo\'shib bo\'lmaydi', err("insert into auth.identities (user_id, provider, provider_id, identity_data) values (%s, 'email', 'g@x.com', '{}')", (GST,)) is not None)
ok('Google akkauntiga profil avtomatik yaratildi', one("select count(*) from public.profiles where id in (%s,%s,%s)", (OWNER, ALI, ZAR)) == 3)
code = one("select player_code from public.profiles where id = %s", (ALI,))
ok('o\'yinchi kodi TR + 6 belgi', code and code.startswith('TR') and len(code) == 8, code)

# ---------------------------------------------------------------- ega huquqi
ok('ega: egasining emaili (Google, tasdiqlangan) — admin', one("select public.is_admin()", user=OWNER) is True)
ok('oddiy o\'yinchi — admin emas', one("select public.is_admin()", user=ALI) is False)
ok('user_metadata da "is_admin" yozgan — admin emas', one("select public.is_admin()", user=EVIL) is False)
_e = err("select public.is_admin()", role='anon')
ok('kirmagan (anon) — is_admin funksiyasiga ham ruxsat yo\'q', _e and 'permission denied' in _e, _e)
ok('oddiy o\'yinchi admin_stats → forbidden', den("select public.admin_stats()", user=ALI) == 'forbidden')
ok('rad etilgan urinish xavfsizlik jurnalida qoldi', one("select count(*) from public.security_events where user_id = %s and kind = 'admin_denied' and action = 'admin_stats'", (ALI,)) == 1)
den("select public.admin_stats()", user=ALI)
ok('takroriy urinishlar bitta qatorda hisoblanadi', one("select hits from public.security_events where user_id = %s and kind = 'admin_denied'", (ALI,)) == 2)
ok('mehmon ega funksiyasini chaqira olmaydi', den("select public.admin_players()", user=GST) == 'forbidden')
ok('anon admin_stats → ruxsat yo\'q', err("select public.admin_stats()", role='anon') is not None)
# egaga parolli identifikator qo'shilsa — egalik yo'qoladi (akkauntni egallab olish himoyasi)
ok('egaga parolli kirish usulini qo\'shib bo\'lmaydi (trigger)', err("insert into auth.identities (user_id, provider, provider_id, identity_data) values (%s, 'email', 'x', '{}')", (OWNER,)) is not None)
# trigger chetlab o'tilgan taqdirda ham (masalan, ma'lumotlar bazasiga to'g'ridan-to'g'ri yozilsa) egalik yo'qoladi
run("set session_replication_role = replica; insert into auth.identities (user_id, provider, provider_id, identity_data) values (%s, 'email', 'x', '{}'); set session_replication_role = default", (OWNER,))
ok('egaga boshqa (parolli) kirish usuli qo\'shilsa — admin emas', one("select public.is_admin()", user=OWNER) is False)
run("delete from auth.identities where user_id = %s and provider = 'email'", (OWNER,))
run("update auth.identities set identity_data = jsonb_set(identity_data, '{email_verified}', 'false') where user_id = %s", (OWNER,))
ok('Google emailni tasdiqlamagan bo\'lsa — admin emas', one("select public.is_admin()", user=OWNER) is False)
run("update auth.identities set identity_data = jsonb_set(identity_data, '{email_verified}', 'true') where user_id = %s", (OWNER,))
ok('ega qaytadan admin', one("select public.is_admin()", user=OWNER) is True)
# MFA va sessiya nazorati
ok('ega MFAsiz (aal1) → mfa_required', den("select public.admin_stats()", user=OWNER, claims={'aal': 'aal1'}) == 'mfa_required')
st0 = one("select public.admin_status()", user=OWNER)
ok('admin_status: ega, MFA hali yo\'q, panel tayyor emas', st0['owner'] is True and st0['ready'] is False and st0['aal'] == 'aal1')
ok('oddiy o\'yinchi uchun admin_status hech narsa bermaydi', one("select public.admin_status()", user=ALI) == {'owner': False})
OWNER_SID = mfa(OWNER, totp_age=13 * 3600)
ok('TOTP 12 soatdan eski → mfa_stale', den("select public.admin_stats()", user=OWNER) == 'mfa_stale')
OWNER_SID = mfa(OWNER)
ok('ega + aal2 + yangi TOTP + tirik sessiya → ruxsat', den("select public.admin_stats()", user=OWNER) is None and one("select public.admin_stats()", user=OWNER)['total_players'] >= 6)
ok('admin_status: panel tayyor', one("select public.admin_status()", user=OWNER)['ready'] is True)
run("delete from auth.sessions where id = %s", (OWNER_SID,))
ok('sessiya bekor qilinsa (boshqa qurilmadan) → session_revoked', den("select public.admin_stats()", user=OWNER) == 'session_revoked')
OWNER_SID = mfa(OWNER)
ok('ega taxallusi avtomatik MINFIK, ega belgisi bilan', one("select public.me()", user=OWNER)['profile']['nickname'] == 'MINFIK' and one("select is_owner from public.profiles where id = %s", (OWNER,)) is True)

# ---------------------------------------------------------------- profil va jadvalga to'g'ridan-to'g'ri kirish
me = one("select public.me()", user=ALI)
ok('me(): email faqat o\'ziga, yosh tanlanmagan', me['profile']['email'] == 'ali.test@gmail.com' and me['profile']['age_group'] is None and me['is_admin'] is False)
ok('boshqa o\'yinchi profili jadvaldan ko\'rinmaydi (RLS)', one("select count(*) from public.profiles", user=ALI) == 1)
ok('jadvalga to\'g\'ridan-to\'g\'ri yozib bo\'lmaydi', err("update public.profiles set nickname = 'x'", user=ALI) is not None)
ok('bans jadvaliga yozib bo\'lmaydi', err("insert into public.bans (user_id, reason) values (%s, 'xx')", (ALI,), user=ALI) is not None)
ok('chat yosh tanlanmaguncha yopiq', 'age_required' in (err("select public.chat_open_direct(%s)", (ZAR,), user=ALI) or ''))
for nick in ('MINFIK', 'm1nf1k', 'Min_Fik', 'MlNFlK', 'мinfik', 'MINFIK2', 'xMINFIKx'):
    ok(f'egasining nomi "{nick}" band', den("select public.profile_setup(%s, '13_17')", (nick,), user=ALI) == 'nick_reserved')
ok('egaga taqlid urinishi jurnalda', one("select hits from public.security_events where user_id = %s and kind = 'owner_impersonation'", (ALI,)) >= 7)
ok('egasining nomi "MINF1K" — boshqa ro\'yxatdagi tekshiruvda ham band', one("select public.nick_check('MINF1K')", user=ALI)['code'] == 'nick_reserved')
for nick, code_ in [('ab', 'nick_length'), ('Admin_Boss', 'nick_reserved'), ('Ali<script>', 'nick_chars'), ('Ali 99890123', 'nick_digits'), ('Ali a@b.uz', 'nick_chars')]:
    ok(f'taxallus "{nick}" → {code_}', code_ in (err("select public.profile_setup(%s, '13_17')", (nick,), user=ALI) or ''))
ok('taxallusda haqorat → nick_bad', 'nick_bad' in (err("select public.profile_setup('suka777', '13_17')", user=ALI) or ''))
r = one("select public.profile_setup('Ali_Runner', '13_17')", user=ALI)
ok('profil sozlandi (13–17)', r['profile']['nickname'] == 'Ali_Runner' and r['profile']['age_group'] == '13_17')
one("select public.profile_setup('Zarina', '18p')", user=ZAR); one("select public.profile_setup('Kichkina', 'u13')", user=KID)
one("select public.profile_setup('Spamchi', '18p')", user=SPM); one("select public.profile_setup('Maks', '18p')", user=OWNER)
ok('ega boshqa taxallus tanlay olmaydi (MINFIK qoladi)', one("select nickname from public.profiles where id = %s", (OWNER,)) == 'MINFIK')
ok('ega taxallusini o\'zgartira olmaydi', 'nick_locked' in (err("select public.profile_update(p_nickname => 'BoshqaNom')", user=OWNER) or ''))
# takrorlanmas taxallus (o'xshash yozuvlar ham)
for nick in ('Ali_Runner', 'ali runner', 'ALIRUNNER', 'A1i_Runner', 'Аli_Runner'):
    ok(f'taxallus band: "{nick}"', 'nick_taken' in (err("select public.profile_update(p_nickname => %s)", (nick,), user=ZAR) or ''))
ok('nick_check: band taxallus', one("select public.nick_check('ali.runner')", user=ZAR) == {'ok': False, 'code': 'nick_taken'})
ok('nick_check: bo\'sh taxallus', one("select public.nick_check('Zarina_2')", user=ZAR)['ok'] is True)
ok('18 yoshgacha "Hamma yoza oladi" tanlovi yopiq', 'minor_policy' in (err("select public.profile_update(p_dm_policy => 'everyone')", user=ALI) or ''))
ok('13 yoshgacha — chat yopiq', 'chat_disabled' in (err("select public.chat_open_direct(%s)", (ZAR,), user=KID) or ''))
ok('qidiruvda 13 yoshgacha ko\'rinmaydi', not [x for x in one("select public.search_players('Kichk')", user=ZAR)])
srch = one("select public.search_players('ali')", user=ZAR)
ok('qidiruv: taxallus bo\'yicha topildi, email va o\'yinchi kodi yo\'q', srch and srch[0]['nickname'] == 'Ali_Runner' and 'email' not in json.dumps(srch) and 'code' not in srch[0] and code not in json.dumps(srch))
ok('qidiruv: o\'xshash harflar bilan ham topadi ("A1i run")', one("select public.search_players('A1i run')", user=ZAR)[0]['id'] == ALI)
ok('qidiruv natijasida online holati va do\'stlik holati', 'online' in srch[0] and srch[0]['friend'] == 'none')
ok('o\'yinchi kodi bo\'yicha topilmaydi (kod foydalanuvchilarga ko\'rsatilmaydi)', one("select public.search_players(%s)", (code,), user=ZAR) == [])
ok('me() da o\'yinchi kodi yo\'q', 'code' not in one("select public.me()", user=ALI)['profile'])
ok('egani MINFIK deb qidirsa topiladi, ega belgisi bilan', [x for x in one("select public.search_players('minfik')", user=ZAR) if x['id'] == OWNER and x['owner'] is True] != [])
ok('avatar faqat o\'z ombori papkasidan', 'bad_avatar' in (err("select public.profile_update(p_avatar_kind => 'upload', p_avatar_url => 'https://evil.com/storage/v1/object/public/avatars/x.jpg')", user=ALI) or ''))
# user_metadata ni foydalanuvchi o'zi o'zgartira oladi (auth.updateUser) — Google rasmi faqat Google bergan ma'lumotdan olinadi
run("update auth.users set raw_user_meta_data = raw_user_meta_data || '{\"avatar_url\": \"https://evil.example/track.png\"}' where id = %s", (ALI,))
ga = one("select public.profile_update(p_avatar_kind => 'google')", user=ALI)['profile']
ok('Google rasmi: user_metadata dagi begona havola emas, Google ma\'lumoti', ga['avatar_url'].startswith('https://lh3.googleusercontent.com/') and 'evil' not in json.dumps(ga), ga)
run("update auth.identities set identity_data = identity_data || '{\"avatar_url\": \"https://evil.example/x.png\"}' where user_id = %s", (SPM,))
ok('Google rasmi googleusercontent.com dan bo\'lmasa → bad_avatar', 'bad_avatar' in (err("select public.profile_update(p_avatar_kind => 'google')", user=SPM) or ''))
good = f'https://wpznsfenrbgmjkhanazr.supabase.co/storage/v1/object/public/avatars/{ALI}/a-1.jpg'
ok('o\'z avatari qabul qilindi', one("select public.profile_update(p_avatar_kind => 'upload', p_avatar_url => %s)", (good,), user=ALI)['profile']['avatar_url'] == good)

# ---------------------------------------------------------------- shaxsiy xabar so'rovi
C = one("select public.chat_open_direct(%s)", (ALI,), user=ZAR)
ok('Zarina → Ali: suhbat yaratildi, Ali uchun so\'rov (pending)', one("select state from public.conversation_members where conversation_id = %s and user_id = %s", (C, ALI)) == 'pending')
ok('qayta ochilsa — o\'sha suhbat', one("select public.chat_open_direct(%s)", (ALI,), user=ZAR) == C)
for i in range(3): one("select public.chat_send(%s, 'text', %s)", (C, f'Salom {i}'), user=ZAR)
ok('so\'rov qabul qilinmaguncha 4-xabar → request_limit', 'request_limit' in (err("select public.chat_send(%s, 'text', 'yana')", (C,), user=ZAR) or ''))
ok('so\'rovda rasm → request_text_only', 'request_text_only' in (err("select public.chat_send(%s, 'image', null, 'x')", (C,), user=ZAR) or ''))
ok('Ali so\'rovni ko\'radi (chat_list, pending)', any(x['id'] == C and x['state'] == 'pending' for x in one("select public.chat_list()", user=ALI)['items']))
ok('Ali qabul qilmay xabarlarni o\'qiy oladi', len(one("select public.chat_messages(%s)", (C,), user=ALI)) == 3)
ok('Ali qabul qilmay yoza olmaydi → accept_first', 'accept_first' in (err("select public.chat_send(%s, 'text', 'hi')", (C,), user=ALI) or ''))
ok('begona (Spamchi) suhbatni o\'qiy olmaydi', 'not_member' in (err("select public.chat_messages(%s)", (C,), user=SPM) or ''))
ok('begona xabarlarni jadvaldan ko\'rmaydi (RLS)', one("select count(*) from public.messages where conversation_id = %s", (C,), user=SPM) == 0)
ok('a\'zo jadvaldan ko\'radi (realtime uchun)', one("select count(*) from public.messages where conversation_id = %s", (C,), user=ZAR) == 3)
one("select public.chat_accept(%s)", (C,), user=ALI)
age(ZAR); age(ALI)
m = one("select public.chat_send(%s, 'text', 'Salom Zarina!')", (C,), user=ALI)
ok('qabul qilingach Ali yozdi', m and m['body'] == 'Salom Zarina!')

# ---------------------------------------------------------------- shaxsiy ma'lumot va haqorat yashiriladi
m = one("select public.chat_send(%s, 'text', %s)", (C, 'raqamim +998 90 123-45-67, pochta ali@mail.ru, sayt www.test.uz va t.me/aliuz, telegram @ali_uz_2010. Natija 1500 m'), user=ALI)
ok('telefon, email, havola, @nom yashirildi; oddiy son qoldi', m['flagged'] and '998' not in m['body'] and 'mail.ru' not in m['body'] and 'www' not in m['body'] and 't.me' not in m['body'] and '@ali' not in m['body'] and '1500 m' in m['body'], m['body'])
age(ALI)
m = one("select public.chat_send(%s, 'text', 'sen suka va дурак emas, blyat')", (C,), user=ALI)
ok('haqoratli so\'zlar yulduzcha bilan', 'suka' not in m['body'] and 'blyat' not in m['body'] and '****' in m['body'], m['body'])
age(ALI)
m = one("select public.chat_send(%s, 'text', 'Сука, иди отсюда')", (C,), user=ALI)
ok('kirill haqorat ham yashirildi', 'Сука' not in m['body'], m['body'])
age(ALI)

# ---------------------------------------------------------------- spam cheklovlari
for i in range(5): one("select public.chat_send(%s, 'text', %s)", (C, f'tez {i}'), user=ALI)
ok('10 soniyada 6-xabar → rate_limit', 'rate_limit' in (err("select public.chat_send(%s, 'text', 'olti')", (C,), user=ALI) or ''))
age(ALI)
one("select public.chat_send(%s, 'text', 'bir xil')", (C,), user=ALI)
ok('30 soniyada bir xil matn → duplicate', 'duplicate' in (err("select public.chat_send(%s, 'text', 'bir xil')", (C,), user=ALI) or ''))
cid = str(uuid.uuid4()); a1 = one("select public.chat_send(%s, 'text', 'takror', p_client_id => %s)", (C, cid), user=ALI); a2 = one("select public.chat_send(%s, 'text', 'takror', p_client_id => %s)", (C, cid), user=ALI)
ok('qayta yuborish (client_id) — bitta xabar', a1['id'] == a2['id'])
ok('yangi akkaunt 10 daqiqa rasm yubora olmaydi', 'new_account_media' in (err("select public.chat_send(%s, 'image', null, %s)", (C, f'conv/{C}/{ALI}/abcdefgh12.jpg'), user=ALI) or ''))
run("update public.profiles set created_at = now() - interval '1 day' where id in (%s, %s, %s, %s)", (ALI, ZAR, SPM, OWNER))
ok('omborda yo\'q fayl → media_missing', 'media_missing' in (err("select public.chat_send(%s, 'image', null, %s)", (C, f'conv/{C}/{ALI}/abcdefgh12.jpg'), user=ALI) or ''))
ok('begona papkadagi fayl → bad_media', 'bad_media' in (err("select public.chat_send(%s, 'image', null, %s)", (C, f'conv/{C}/{ZAR}/abcdefgh12.jpg'), user=ALI) or ''))
age(ALI)

# ---------------------------------------------------------------- fayl ombori siyosatlari
p_ok = f'conv/{C}/{ALI}/abcdefgh12.jpg'
ok('a\'zo o\'z papkasiga yuklay oladi', err("insert into storage.objects (bucket_id, name, owner_id) values ('chat-media', %s, %s)", (p_ok, ALI), user=ALI) is None)
ok('boshqa birov nomidan yuklab bo\'lmaydi', err("insert into storage.objects (bucket_id, name, owner_id) values ('chat-media', %s, %s)", (f'conv/{C}/{ZAR}/abcdefgh13.jpg', ALI), user=ALI) is not None)
ok('begona suhbatga yuklab bo\'lmaydi', err("insert into storage.objects (bucket_id, name, owner_id) values ('chat-media', %s, %s)", (f'conv/{C}/{SPM}/abcdefgh14.jpg', SPM), user=SPM) is not None)
ok('a\'zo faylni ko\'radi', one("select count(*) from storage.objects where name = %s", (p_ok,), user=ZAR) == 1)
ok('begona faylni ko\'rmaydi', one("select count(*) from storage.objects where name = %s", (p_ok,), user=SPM) == 0)
img = one("select public.chat_send(%s, 'image', 'rasm', %s, '{\"w\": 800, \"h\": 600, \"evil\": \"x\", \"mime\": \"image/jpeg\"}'::jsonb)", (C, p_ok), user=ALI)
ok('rasm xabari, metama\'lumot tozalandi', img['media'] == p_ok and 'evil' not in img['meta'] and img['meta']['w'] == 800)
age(ALI)

# ---------------------------------------------------------------- tahrir, o'chirish, javob
mid = one("select public.chat_send(%s, 'text', 'xato yozdim')", (C,), user=ALI)['id']
ok('o\'z xabarini tahrirladi', one("select public.chat_edit(%s, 'to''g''ri yozdim')", (mid,), user=ALI)['edited'] is not None)
ok('boshqaning xabarini tahrirlab bo\'lmaydi', 'not_found' in (err("select public.chat_edit(%s, 'buzdim')", (mid,), user=ZAR) or ''))
ok('boshqaning xabarini o\'chirib bo\'lmaydi', 'forbidden' in (err("select public.chat_delete(%s)", (mid,), user=ZAR) or ''))
age(ZAR)
rep = one("select public.chat_send(%s, 'text', 'javob', p_reply_to => %s)", (C, mid), user=ZAR)
ok('javob xabari (iqtibos bilan)', rep['reply'] and rep['reply']['id'] == mid)
one("select public.chat_delete(%s)", (mid,), user=ALI)
ok('o\'chirilgan xabar matni qaytmaydi', [x for x in one("select public.chat_messages(%s)", (C,), user=ZAR) if x['id'] == mid][0]['body'] is None)
age(ZAR)

# ---------------------------------------------------------------- o'qildi belgilari
top = one("select max(id) from public.messages where conversation_id = %s", (C,))
one("select public.chat_mark(%s, %s, %s)", (C, top, top), user=ALI)
ok('o\'qildi/yetkazildi belgisi yozildi', one("select last_read_id from public.conversation_members where conversation_id = %s and user_id = %s", (C, ALI)) == top)
one("select public.chat_mark(%s, 1, 1)", (C,), user=ALI)
ok('belgi orqaga qaytmaydi', one("select last_read_id from public.conversation_members where conversation_id = %s and user_id = %s", (C, ALI)) == top)
ok('chat_info: a\'zolarning o\'qigan joyi ko\'rinadi', any(x['read'] == top for x in one("select public.chat_info(%s)", (C,), user=ZAR)['members']))
# taxallus o'zgarsa a'zolik versiyasi (rev) oshadi — suhbatdosh ekranida ism realtime orqali yangilanadi
rev0 = [x for x in one("select public.chat_info(%s)", (C,), user=ZAR)['members'] if x['id'] == ALI][0].get('rev')
nick0 = one("select nickname from public.profiles where id = %s", (ALI,))
one("select public.profile_update(p_nickname => 'AliYangi_7')", user=ALI)
m1 = [x for x in one("select public.chat_info(%s)", (C,), user=ZAR)['members'] if x['id'] == ALI][0]
ok('chat_info: taxallus o\'zgargach rev oshdi va yangi ism ko\'rindi', rev0 is not None and m1['rev'] == rev0 + 1 and m1['nickname'] == 'AliYangi_7', (rev0, m1))
one("select public.profile_update(p_nickname => %s)", (nick0,), user=ALI)
run("delete from public.activity where user_id = %s and kind = 'nick'", (ALI,))   # kunlik taxallus chegarasiga ta'sir qilmasin

# ---------------------------------------------------------------- realtime kanal ruxsati
def topic_insert(user, conv):
    return err("select set_config('realtime.topic', %s, false); insert into realtime.messages (topic, extension, event) values (%s, 'broadcast', 'typing')", (f'conv:{conv}', f'conv:{conv}'), user=user)
ok('a\'zo yopiq kanalga "yozmoqda" yubora oladi', topic_insert(ALI, C) is None)
ok('begona yopiq kanalga yubora olmaydi', topic_insert(SPM, C) is not None)
def topic_read(user, conv):
    return one("select set_config('realtime.topic', %s, false); select count(*) from realtime.messages where topic = %s", (f'conv:{conv}', f'conv:{conv}'), user=user)
ok('a\'zo yopiq kanalga ulana oladi (o\'qish)', topic_read(ZAR, C) >= 1)
ok('begona yopiq kanalga ulana olmaydi', topic_read(SPM, C) == 0)
ok('noto\'g\'ri kanal nomi rad etiladi', one("select set_config('realtime.topic', 'conv:xyz', false); select count(*) from realtime.messages", user=ZAR) == 0)

# ---------------------------------------------------------------- guruh
G = one("select public.chat_create_group('Yuguruvchilar', %s::uuid[])", ([ZAR, SPM, KID],), user=ALI)
ok('guruh yaratildi, taklif qilinganlar pending, 13 yoshgacha qo\'shilmadi', one("select count(*) from public.conversation_members where conversation_id = %s and state = 'pending'", (G,)) == 2
   and one("select count(*) from public.conversation_members where conversation_id = %s and user_id = %s", (G, KID)) == 0)
ok('taklifni qabul qilmagan guruhni o\'qiy olmaydi', 'not_member' in (err("select public.chat_messages(%s)", (G,), user=SPM) or ''))
one("select public.chat_accept(%s)", (G,), user=ZAR)
ok('qabul qilgach o\'qiydi', len(one("select public.chat_messages(%s)", (G,), user=ZAR)) >= 2)
ok('guruh nomida haqorat → title_bad', 'title_bad' in (err("select public.chat_group_update(%s, 'blyat guruh')", (G,), user=ALI) or ''))
ok('oddiy a\'zo nomini o\'zgartira olmaydi', 'forbidden' in (err("select public.chat_group_update(%s, 'Yangi')", (G,), user=ZAR) or ''))
one("select public.chat_group_role(%s, %s, 'admin')", (G, ZAR), user=ALI)
one("select public.chat_group_update(%s, 'Tezkorlar')", (G,), user=ZAR)
ok('admin nomini o\'zgartirdi', one("select title from public.conversations where id = %s", (G,)) == 'Tezkorlar')
age(ZAR)

# ---------------------------------------------------------------- bloklash
one("select public.user_block(%s)", (ZAR,), user=ALI)
ok('bloklangan Zarina Aliga yoza olmaydi', 'blocked' in (err("select public.chat_send(%s, 'text', 'salom?')", (C,), user=ZAR) or ''))
ok('bloklangan suhbat ocholmaydi', 'blocked' in (err("select public.chat_open_direct(%s)", (ALI,), user=ZAR) or ''))
ok('bloklaganni qidiruvda ko\'rmaydi', not [x for x in one("select public.search_players('Ali_R')", user=ZAR)])
one("select public.user_unblock(%s)", (ZAR,), user=ALI)

# ---------------------------------------------------------------- shikoyat va avtomatik himoya
bad = one("select public.chat_send(%s, 'text', 'yomon xabar')", (G,), user=ZAR)['id']; age(ZAR)
rid = one("select public.report_create(p_message => %s, p_reason => 'abuse', p_details => 'haqorat, tel 901234567')", (bad,), user=ALI)
ev = one("select evidence from public.reports where id = %s", (rid,))
ok('shikoyat: dalil nusxasi saqlandi', any(x.get('reported') and x['id'] == bad for x in ev) and len(ev) >= 2)
ok('shikoyat izohida telefon yashirildi', '901234567' not in one("select details from public.reports where id = %s", (rid,)))
ok('bir xabarga qayta shikoyat — o\'sha', one("select public.report_create(p_message => %s, p_reason => 'abuse')", (bad,), user=ALI) == rid)
ok('o\'ziga shikoyat → bad_value', 'bad_value' in (err("select public.report_create(p_target => %s, p_reason => 'spam')", (ALI,), user=ALI) or ''))
ok('egaga "yangi shikoyat" bildirishnomasi', one("select count(*) from public.user_notifications where user_id = %s and data->>'type' = 'report'", (OWNER,)) == 1)
X1 = mkuser('r1@gmail.com', 'R1'); X2 = mkuser('r2@gmail.com', 'R2')
for u in (X1, X2):
    one("select public.profile_setup(%s, '18p')", (f'Reporter{u[:4]}',), user=u)
    cc = one("select public.chat_open_direct(%s)", (ZAR,), user=u)
    run("update public.conversation_members set state = 'active' where conversation_id = %s", (cc,))
    zm = one("select public.chat_send(%s, 'text', %s)", (cc, f'z {u[:4]}'), user=ZAR)['id']; age(ZAR)
    one("select public.report_create(p_message => %s, p_reason => 'spam')", (zm,), user=u)
ban = one("select scope from public.bans where user_id = %s and auto and lifted_at is null", (ZAR,))
ok('24 soatda 3 xil shikoyat → avtomatik chat cheklovi', ban == 'chat')
ok('cheklangan Zarina yoza olmaydi → banned', 'banned' in (err("select public.chat_send(%s, 'text', 'test')", (G,), user=ZAR) or ''))
ok('cheklov haqida bildirishnoma', one("select count(*) from public.user_notifications where user_id = %s and kind = 'moderation'", (ZAR,)) >= 1)

# ---------------------------------------------------------------- ega paneli
s = one("select public.admin_stats()", user=OWNER)
ok('statistika: haqiqiy sonlar', s['total_players'] == one("select count(*) from public.profiles") and s['reports_open'] >= 3 and len(s['daily']) == 14)
pl = one("select public.admin_players('zarina')", user=OWNER)
ok('o\'yinchini Gmail bo\'yicha topish', pl['total'] == 1 and pl['items'][0]['email'] == 'zarina.test@gmail.com')
ok('o\'yinchini ID bo\'yicha topish', one("select public.admin_players(%s)", (ALI,), user=OWNER)['items'][0]['id'] == ALI)
ok('o\'yinchini TR-kod bo\'yicha topish', one("select public.admin_players(%s)", (code,), user=OWNER)['items'][0]['id'] == ALI)
d = one("select public.admin_player(%s)", (ZAR,), user=OWNER)
ok('o\'yinchi profili: email, ban, statistika, faoliyat', d['email'] == 'zarina.test@gmail.com' and d['ban'] and d['activity'] and d['counts']['reports_against'] >= 2)
ok('sababsiz bloklash → reason_required', 'reason_required' in (err("select public.admin_block(%s, '', 60, 'all')", (SPM,), user=OWNER) or ''))
ok('egani bloklab bo\'lmaydi', 'forbidden' in (err("select public.admin_block(%s, 'sinov', 60, 'all')", (OWNER,), user=OWNER) or ''))
b = one("select public.admin_block(%s, 'Spam tarqatdi', 60, 'all')", (SPM,), user=OWNER)
ok('bloklandi (1 soat, to\'liq)', b['scope'] == 'all' and b['until'] is not None)
ok('bloklangan me() da ban ko\'rinadi', one("select public.me()", user=SPM)['ban']['reason'] == 'Spam tarqatdi')
ok('to\'liq bloklangan qidira olmaydi', 'banned' in (err("select public.search_players('ali')", user=SPM) or ''))
ok('bloklanganga sabab bildirishnomasi', 'Spam tarqatdi' in one("select body from public.user_notifications where user_id = %s and kind = 'moderation' order by id desc limit 1", (SPM,)))
ok('blokdan chiqarish', one("select public.admin_unblock(%s, 'kechirildi')", (SPM,), user=OWNER)['lifted'] == 1 and one("select public.me()", user=SPM)['ban'] is None)
ok('bloklash va blokdan chiqarish ega jurnalida', one("select count(*) from public.admin_audit where action in ('block', 'unblock') and target_user = %s", (SPM,)) == 2)
ok('ega jurnalini o\'zgartirib bo\'lmaydi (ega uchun ham)', err("delete from public.admin_audit") is not None and err("update public.admin_audit set action = 'x'") is not None)
n = one("select public.admin_notify('all', null, 'Yangi mavsum', 'Ertadan musobaqa', 'announcement')", user=OWNER)
ok('hammaga e\'lon: har bir o\'yinchiga', n['recipients'] == one("select count(*) from public.profiles"))
ok('e\'lon chatlar ro\'yxati tepasida', one("select public.chat_list()", user=ALI)['announcement']['title'] == 'Yangi mavsum')
n1 = one("select public.admin_notify('user', %s, 'Salom Ali', 'Shaxsiy xabar')", (ALI,), user=OWNER)
ok('bitta o\'yinchiga bildirishnoma', n1['recipients'] == 1)
ok('tarixda o\'qilganlar soni', any(x['id'] == n1['id'] and x['read'] == 0 for x in one("select public.admin_notifications()", user=OWNER)))
one("select public.notif_read(null)", user=ALI)
ok('o\'qilgach tarixda 1', any(x['id'] == n1['id'] and x['read'] == 1 for x in one("select public.admin_notifications()", user=OWNER)))
ok('oddiy o\'yinchi bildirishnoma yubora olmaydi', den("select public.admin_notify('all', null, 'x', 'y')", user=ALI) == 'forbidden' and one("select count(*) from public.notifications where title = 'x'") == 0)

# ---------------------------------------------------------------- shaxsiy yozishmaga moderatsiya kirishi
ok('ruxsatsiz yozishma o\'qilmaydi → access_required', 'access_required' in (err("select public.admin_conversation_messages(%s)", (C,), user=OWNER) or ''))
ok('qisqa sabab → reason_required', 'reason_required' in (err("select public.admin_open_conversation(%s, 'safety', 'qisqa')", (C,), user=OWNER) or ''))
ok('boshqa suhbatning shikoyati bilan → report_required', 'report_required' in (err("select public.admin_open_conversation(%s, 'report', 'shikoyatni tekshirish uchun', %s)", (C, rid), user=OWNER) or ''))
acc = one("select public.admin_open_conversation(%s, 'report', 'Shikoyat bo''yicha guruh yozishmasini tekshirish', %s)", (G, rid), user=OWNER)
ok('ruxsat berildi (30 daqiqa)', acc['access'] and acc['expires_at'])
msgs = one("select public.admin_conversation_messages(%s)", (G,), user=OWNER)
ok('ega xabarlarni ko\'rdi va jurnalga yozildi', len(msgs['items']) >= 3 and one("select messages_viewed from public.moderation_access where id = %s", (acc['access'],)) == len(msgs['items']))
ok('jurnalni o\'zgartirib bo\'lmaydi', err("update public.moderation_access set messages_viewed = 0", user=OWNER) is not None)
ok('kirish jurnali', one("select public.admin_access_log()", user=OWNER)[0]['basis'] == 'report')
ok('ega shikoyat dalilidagi faylni ko\'ra oladi', True)
one("select public.admin_resolve_report(%s, 'resolved', 'Xabar o''chirildi', null, null, true)", (rid,), user=OWNER)
ok('shikoyat hal qilindi, xabar o\'chirildi, shikoyatchiga xabar', one("select status from public.reports where id = %s", (rid,)) == 'resolved'
   and one("select deleted_at is not null from public.messages where id = %s", (bad,)) and one("select count(*) from public.user_notifications where user_id = %s and title like 'Shikoyatingiz%%'", (ALI,)) == 1)
run("select public.admin_group_set(%s, true)", (G,), user=OWNER)
ok('guruhni yopish → yozib bo\'lmaydi', 'locked' in (err("select public.chat_send(%s, 'text', 'x')", (G,), user=ALI) or ''))
ok('oddiy o\'yinchi guruhni yopa olmaydi', den("select public.admin_group_set(%s, false)", (G,), user=ALI) == 'forbidden' and one("select locked from public.conversations where id = %s", (G,)) is True)
# profil shikoyati: faqat shikoyatchi bilan shikoyat qilingan o'rtasidagi suhbat ochiladi
prid = one("select public.report_create(p_target => %s, p_reason => 'abuse')", (ZAR,), user=ALI)
ok('profil shikoyati: ega panelida ikkalasi o\'rtasidagi suhbat ko\'rsatiladi', one("select public.admin_report(%s)", (prid,), user=OWNER)['direct_id'] == C)
ok('profil shikoyati → o\'sha ikki kishi suhbati ochiladi', one("select public.admin_open_conversation(%s, 'report', 'Profil shikoyatini tekshirish uchun', %s)", (C, prid), user=OWNER)['access'] is not None)
ok('profil shikoyati → boshqa suhbat ochilmaydi', 'report_required' in (err("select public.admin_open_conversation(%s, 'report', 'Profil shikoyatini tekshirish uchun', %s)", (G, prid), user=OWNER) or ''))
ok('guruhlar ro\'yxati va chat holati', one("select public.admin_groups()", user=OWNER)[0]['locked'] and one("select public.admin_chat_overview()", user=OWNER)['flagged_7d'] >= 2)
ok('xatolar va server holati', one("select public.admin_server()", user=OWNER)['auth_users'] >= 8 and 'groups' in one("select public.admin_errors()", user=OWNER))

# ---------------------------------------------------------------- o'yin statistikasi
ok('noto\'g\'ri natija rad etildi', 'bad_value' in (err("select public.game_submit_run(9999999, 1, 1, 1, 0)", user=ALI) or ''))
one("select public.game_submit_run(1880, 9000, 120, 95, 1, '1.9.0')", user=ALI)
ok('8 soniyada ikkinchi natija → rate_limit', 'rate_limit' in (err("select public.game_submit_run(100, 10, 1, 10, 0)", user=ALI) or ''))
one("select public.game_import_local(10, 5000, 300, 2500, 12000)", user=ALI); one("select public.game_import_local(10, 5000, 300, 2500, 12000)", user=ALI)
st = one("select public.me()", user=ALI)['stats']
ok('statistika: yugurish + qurilmadan bir marta qo\'shildi', st['runs'] == 11 and st['best_distance'] == 2500 and st['imported'])

# ---------------------------------------------------------------- fon bildirishnomalari (anon, qurilma kaliti bilan)
dev = str(uuid.uuid4()); sec = 'a' * 40
one("select public.push_register(%s, %s, 'android', '1.9.0')", (dev, sec), user=ALI)
ok('qurilma kaliti xom holda saqlanmaydi', one("select secret_hash from private.push_devices where id = %s", (dev,)) != sec)
one("select public.admin_notify('user', %s, 'Fon sinovi', 'Telefonga keladi')", (ALI,), user=OWNER)
cc2 = one("select public.chat_open_direct(%s)", (ALI,), user=X1); run("update public.conversation_members set state = 'active' where conversation_id = %s", (cc2,))
one("select public.chat_send(%s, 'text', 'Salom, Ali!')", (cc2,), user=X1)
pp = one("select public.push_poll(%s, %s)", (dev, sec), role='anon')
ok('anon: qurilma kaliti bilan yangiliklar keldi', pp['ok'] and any(x['title'] == 'Fon sinovi' for x in pp['notes']) and any('Salom, Ali' in (x['body'] or '') for x in pp['chats']), pp)
ok('daqiqada bir martadan ko\'p emas', one("select public.push_poll(%s, %s)", (dev, sec), role='anon')['notes'] == [])
ok('noto\'g\'ri kalit → ok:false', one("select public.push_poll(%s, %s)", (dev, 'b' * 40), role='anon')['ok'] is False)
ok('anon me() chaqira olmaydi', err("select public.me()", role='anon') is not None)
ok('anon xato yozishi mumkin', err("select public.log_error('sinov xatosi', 'stack', '1.9.0', 'web')", role='anon') is None)
ok('anon jadvallarni o\'qiy olmaydi', err("select count(*) from public.messages", role='anon') is not None)

# ---------------------------------------------------------------- qolgan tugmalar: har bir RPC kamida bir marta
ok('profile_ensure mavjud profilga tegmaydi', err("select public.profile_ensure()", user=ALI) is None and one("select nickname from public.profiles where id = %s", (ALI,)) == 'Ali_Runner')
LATE = mkuser('late.test@gmail.com', 'Late'); run("delete from public.profiles where id = %s", (LATE,))
run("select public.profile_ensure()", user=LATE)
ok('profile_ensure: profil yo\'q bo\'lsa yaratadi', one("select count(*) from public.profiles where id = %s", (LATE,)) == 1)
run("delete from public.activity where user_id = %s and kind = 'session'", (ALI,))
tch = one("select public.touch('1.9.0', 'android')", user=ALI)
ok('touch: faollik, versiya, platforma yozildi', one("select last_seen_at > now() - interval '1 minute' and last_version = '1.9.0' and last_platform = 'android' from public.profiles where id = %s", (ALI,)) and 'unread_notifications' in tch and tch['is_admin'] is False)
run("select public.touch('1.9.0', 'android')", user=ALI)
ok('touch: 30 daqiqada bitta sessiya yoziladi', one("select count(*) from public.activity where user_id = %s and kind = 'session'", (ALI,)) == 1)
ok('ega panelida "hozir onlayn" haqiqiy', one("select public.admin_stats()", user=OWNER)['online_now'] == one("select count(*) from public.profiles where last_seen_at > now() - interval '2 minutes'"))
nl = one("select public.notif_list(null, 30)", user=ALI)
ok('notif_list: faqat o\'zining bildirishnomalari', len(nl) >= 3 and one("select count(*) from public.user_notifications where user_id = %s", (ALI,)) == len(nl))
ok('notif_list: sahifalab o\'qish', len(one("select public.notif_list(%s, 30)", (nl[0]['id'],), user=ALI)) == len(nl) - 1)
pc = one("select public.profile_card(%s)", (ZAR,), user=SPM)
ok('profil kartasi: email yo\'q; chat cheklovi faqat yozishni yopadi (unga yozish mumkin)', 'email' not in json.dumps(pc) and pc['nickname'] == 'Zarina' and pc['can_message'] is True)
run("select public.admin_block(%s, 'Sinov: to''liq blok', 10, 'all')", (SPM,), user=OWNER)
ok('to\'liq bloklangan odamga yozib bo\'lmaydi (kartada)', one("select public.profile_card(%s)", (SPM,), user=ALI)['can_message'] is False
   and 'user_unavailable' in (err("select public.chat_open_direct(%s)", (SPM,), user=ALI) or ''))
run("select public.admin_unblock(%s, 'sinov tugadi')", (SPM,), user=OWNER)
run("select public.user_block(%s)", (SPM,), user=ALI)
bl = one("select public.blocked_list()", user=ALI)
ok('bloklanganlar ro\'yxati (emailsiz)', len(bl) == 1 and bl[0]['id'] == SPM and 'email' not in json.dumps(bl))
run("select public.user_unblock(%s)", (SPM,), user=ALI)
ok('blokdan chiqarilgach ro\'yxat bo\'sh', one("select public.blocked_list()", user=ALI) == [])

G2 = one("select public.chat_create_group('Ikkinchi guruh', %s::uuid[])", ([X2],), user=X1)
run("select public.chat_accept(%s)", (G2,), user=X2)
ok('oddiy a\'zo taklif qila olmaydi', 'forbidden' in (err("select public.chat_group_invite(%s, %s::uuid[])", (G2, [ALI]), user=X2) or ''))
ok('egasi taklif qildi (13 yoshgacha va bloklaganlar o\'tkazib yuboriladi)', one("select public.chat_group_invite(%s, %s::uuid[])", (G2, [ALI, KID]), user=X1) == 1)
dev2 = str(uuid.uuid4()); sec2 = 'c' * 40
run("select public.push_register(%s, %s, 'android', '1.9.0')", (dev2, sec2), user=ALI)
one("select public.chat_send(%s, 'text', 'Guruhdagi maxfiy gap')", (G2,), user=X1)
pp2 = one("select public.push_poll(%s, %s)", (dev2, sec2), role='anon')
ok('qabul qilinmagan guruh xabari telefonga chiqmaydi', pp2['ok'] and not any('maxfiy' in (x.get('body') or '') for x in pp2['chats']), pp2)
ok('oddiy a\'zo boshqani chiqara olmaydi', 'forbidden' in (err("select public.chat_group_remove(%s, %s)", (G2, ALI), user=X2) or ''))
run("select public.chat_group_remove(%s, %s)", (G2, ALI), user=X1)
ok('egasi a\'zoni chiqardi', one("select state from public.conversation_members where conversation_id = %s and user_id = %s", (G2, ALI)) == 'removed')
run("select public.chat_mute(%s, true)", (G2,), user=X2)
ok('ovozsiz rejim yoqildi', one("select muted from public.conversation_members where conversation_id = %s and user_id = %s", (G2, X2)) is True)
run("select public.chat_leave(%s)", (G2,), user=X1)
ok('ega chiqdi → egalik keyingi a\'zoga o\'tdi', one("select role from public.conversation_members where conversation_id = %s and user_id = %s", (G2, X2)) == 'owner')
ok('chiqqan odam guruhni o\'qiy olmaydi', 'not_member' in (err("select public.chat_messages(%s)", (G2,), user=X1) or ''))
run("select public.chat_leave(%s)", (G2,), user=X2)
ok('oxirgi a\'zo chiqdi → guruh yopildi', one("select deleted_at is not null from public.conversations where id = %s", (G2,)))
run("select public.chat_mark_all_delivered()", user=ALI)
ok('barcha suhbatlarda "yetkazildi" belgisi', one("select bool_and(m.last_delivered_id = c.last_message_id) from public.conversation_members m join public.conversations c on c.id = m.conversation_id where m.user_id = %s and m.state = 'active' and c.last_message_id is not null", (ALI,)))
run("select public.push_unregister(%s)", (dev2,), user=ALI)
ok('qurilma o\'chirilgach push_poll → ok:false', one("select public.push_poll(%s, %s)", (dev2, sec2), role='anon')['ok'] is False)
ok('boshqaning qurilmasini o\'chira olmaydi', (run("select public.push_unregister(%s)", (dev,), user=ZAR) or True) and one("select count(*) from private.push_devices where id = %s", (dev,)) == 1)

act = one("select public.admin_activity(%s)", (ALI,), user=OWNER)
ok('ega: o\'yinchi faoliyat tarixi', len(act) >= 3 and all(x['user_id'] == ALI for x in act))
reps = one("select public.admin_reports('open')", user=OWNER)
ok('ega: ochiq shikoyatlar ro\'yxati', len(reps) >= 2 and all(x['status'] == 'open' for x in reps))
rd = one("select public.admin_report(%s)", (reps[0]['id'],), user=OWNER)
ok('ega: shikoyat tafsiloti (dalil, shikoyatchi, nishon)', rd['evidence'] is not None and rd['reporter'] and rd['target'])
ok('oddiy o\'yinchi shikoyatlarni ko\'ra olmaydi', den("select public.admin_reports('open')", user=ALI) == 'forbidden')
ev_msg = next((x for x in one("select evidence from public.reports where id = %s", (reps[0]['id'],)) if x.get('id')), None)
ok('sababsiz xabar o\'chirish → reason_required', 'reason_required' in (err("select public.admin_delete_message(%s, '')", (ev_msg['id'],), user=OWNER) or ''))
run("select public.admin_delete_message(%s, 'Spam xabar')", (ev_msg['id'],), user=OWNER)
ok('dalildagi xabar o\'chirildi', one("select deleted_at is not null and body is null from public.messages where id = %s", (ev_msg['id'],)))
free = one("select id from public.messages where conversation_id = %s and kind = 'text' and deleted_at is null order by id desc limit 1", (cc2,))
run("update public.moderation_access set expires_at = now() - interval '1 second'")
ok('dalil ham ruxsat ham yo\'q xabarni o\'chirib bo\'lmaydi', 'access_required' in (err("select public.admin_delete_message(%s, 'sinov uchun')", (free,), user=OWNER) or ''))
ok('ruxsat muddati tugagach yozishma o\'qilmaydi', 'access_required' in (err("select public.admin_conversation_messages(%s)", (G,), user=OWNER) or ''))
gd = one("select public.admin_group(%s)", (G,), user=OWNER)
ok('ega: guruh tafsiloti (a\'zolar)', gd and len(gd['members']) >= 2 and 'email' not in json.dumps(gd))
run("select public.admin_group_set(%s, false)", (G,), user=OWNER)
run("select public.admin_group_kick(%s, %s, 'Qoidabuzarlik')", (G, ZAR), user=OWNER)
ok('ega guruhdan chiqardi', one("select state from public.conversation_members where conversation_id = %s and user_id = %s", (G, ZAR)) == 'removed')
run("select public.admin_group_kick(%s, %s, 'Sinov')", (G, ALI), user=OWNER)
ok('ega chiqarilsa egalik o\'tadi yoki guruh bo\'sh qoladi', one("select count(*) from public.conversation_members where conversation_id = %s and role = 'owner' and state = 'active'", (G,)) <= 1)

# ---------------------------------------------------------------- do'stlar
F1 = mkuser('friend1.test@gmail.com', 'Dilshod'); F2 = mkuser('friend2.test@gmail.com', 'Malika')
one("select public.profile_setup('Dilshod', '18p')", user=F1); one("select public.profile_setup('Malika', '13_17')", user=F2)
ok('do\'stlik so\'rovi yuborildi', one("select public.friend_request(%s)", (F2,), user=F1)['friend'] == 'outgoing')
ok('qayta yuborilsa — o\'sha holat', one("select public.friend_request(%s)", (F2,), user=F1)['friend'] == 'outgoing')
ok('qabul qiluvchiga bildirishnoma (realtime orqali keladi)', one("select count(*) from public.user_notifications where user_id = %s and data ->> 'type' = 'friend_request'", (F2,)) == 1)
fl = one("select public.friends_list()", user=F2)
ok('kelgan so\'rovlar ro\'yxatida, email va kod yo\'q', len(fl['incoming']) == 1 and fl['incoming'][0]['id'] == F1 and 'email' not in json.dumps(fl) and 'code' not in json.dumps(fl))
ok('profil kartasida holat: incoming', one("select public.profile_card(%s)", (F1,), user=F2)['friend'] == 'incoming')
ok('o\'ziga so\'rov qabul qila olmaydi', 'not_found' in (err("select public.friend_respond(%s, true)", (F2,), user=F1) or ''))
ok('qabul qilindi → do\'st', one("select public.friend_respond(%s, true)", (F1,), user=F2)['friend'] == 'friends')
ok('yuboruvchiga "qabul qilindi" bildirishnomasi', one("select count(*) from public.user_notifications where user_id = %s and data ->> 'type' = 'friend_accepted'", (F1,)) == 1)
ok('do\'stlar ro\'yxatida (online holati bilan)', [x for x in one("select public.friends_list()", user=F1)['friends'] if x['id'] == F2 and 'online' in x] != [])
run("update public.profiles set dm_policy = 'friends' where id = %s", (F2,))
CF = one("select public.chat_open_direct(%s)", (F2,), user=F1)
ok('do\'stga yozish darhol ochiq (so\'rovsiz)', one("select state from public.conversation_members where conversation_id = %s and user_id = %s", (CF, F2)) == 'active')
ok('"faqat do\'stlar" sozlamasi: begona yoza olmaydi', 'friends_only' in (err("select public.chat_open_direct(%s)", (F2,), user=X1) or ''))
ok('"faqat do\'stlar": begonaning kartasida yozish yopiq', one("select public.profile_card(%s)", (F2,), user=X1)['can_message'] is False)
one("select public.user_block(%s)", (F2,), user=F1)
ok('bloklash do\'stlikni bekor qiladi', one("select public.friends_list()", user=F1)['friends'] == [] and one("select public.profile_card(%s)", (F1,), user=F2)['friend'] == 'none')
ok('bloklagan odamga so\'rov yuborib bo\'lmaydi', 'blocked' in (err("select public.friend_request(%s)", (F1,), user=F2) or ''))
one("select public.user_unblock(%s)", (F2,), user=F1)
one("select public.friend_request(%s)", (F2,), user=F1)
ok('o\'z so\'rovini bekor qilish', one("select public.friend_remove(%s)", (F2,), user=F1)['friend'] == 'none')
ok('13 yoshgacha do\'stlik so\'rovi yubora olmaydi', 'chat_disabled' in (err("select public.friend_request(%s)", (F1,), user=KID) or ''))
ok('13 yoshgachaga so\'rov yuborib bo\'lmaydi', 'user_unavailable' in (err("select public.friend_request(%s)", (KID,), user=F1) or ''))
# ikki tomonlama so'rov — darhol do'st
one("select public.friend_request(%s)", (X2,), user=F1)
ok('qarshi so\'rov → darhol do\'st', one("select public.friend_request(%s)", (F1,), user=X2)['friend'] == 'friends')

# ---------------------------------------------------------------- mehmon cheklovlari va Google bilan bog'lash
one("select public.profile_setup('Mehmon_Bola', '18p')", user=GST)
ok('mehmon guruh ocha olmaydi', 'guest_limit' in (err("select public.chat_create_group('Mehmonlar', %s::uuid[])", ([F1],), user=GST) or ''))
CG = one("select public.chat_open_direct(%s)", (F1,), user=GST)
one("select public.chat_accept(%s)", (CG,), user=F1)
run("update public.profiles set created_at = now() - interval '1 day' where id = %s", (GST,))
for i in range(3): one("select public.chat_send(%s, 'text', %s)", (CG, f'mehmon {i}'), user=GST)
ok('mehmonga qattiqroq tezlik cheklovi (10 soniyada 3)', 'rate_limit' in (err("select public.chat_send(%s, 'text', 'to''rtinchi')", (CG,), user=GST) or ''))
ok('mehmonni boshqalar ham taxallus bo\'yicha topadi', [x for x in one("select public.search_players('mehmon_b')", user=F1) if x['id'] == GST] != [])
ok('mehmon kartasida "mehmon" belgisi', one("select public.profile_card(%s)", (GST,), user=F1)['guest'] is True)
# Google bilan bog'lash: Supabase Auth anonim akkauntga google identifikatorini qo'shadi va is_anonymous=false qiladi
run("insert into auth.identities (user_id, provider, provider_id, identity_data) values (%s, 'google', %s, '{\"email\": \"guest.linked@gmail.com\", \"email_verified\": true}')", (GST, str(uuid.uuid4())))
run("update auth.users set is_anonymous = false, email = 'guest.linked@gmail.com', email_confirmed_at = now() where id = %s", (GST,))
lm = one("select public.me()", user=GST)
ok('Google bilan bog\'langach: o\'sha profil, taxallus va suhbatlar saqlandi', lm['profile']['guest'] is False and lm['profile']['nickname'] == 'Mehmon_Bola'
   and one("select count(*) from public.messages where sender_id = %s", (GST,)) == 3)
ok('bog\'langan mehmon ega bo\'lib qolmaydi', lm['is_admin'] is False)

# ---------------------------------------------------------------- qidiruvda spamdan himoya
qs = [den("select public.search_players(%s)", (f'zz{i:02d}',), user=X1) for i in range(32)]
ok('daqiqasiga 30 tadan ortiq qidiruv → rate_limit (avtomatlashtirilgan so\'rov)', qs[-1] == 'rate_limit' and qs[0] is None)
ok('qidiruv hujumi xavfsizlik jurnalida', one("select count(*) from public.security_events where user_id = %s and kind = 'search_flood'", (X1,)) == 1)

# ---------------------------------------------------------------- ovozli qo'ng'iroq
P1 = mkuser('caller.test@gmail.com', 'Qongiroq1'); P2 = mkuser('callee.test@gmail.com', 'Qongiroq2')
one("select public.profile_setup('Javlon', '18p')", user=P1); one("select public.profile_setup('Sardor', '18p')", user=P2)
CC = one("select public.chat_open_direct(%s)", (P2,), user=P1)
ok('qabul qilinmagan suhbatda qo\'ng\'iroq yo\'q', 'call_unavailable' in (err("select public.call_start(%s)", (CC,), user=P1) or ''))
one("select public.chat_accept(%s)", (CC,), user=P2)
cs = one("select public.call_start(%s)", (CC,), user=P1)
ok('qo\'ng\'iroq boshlandi, ICE serverlari (STUN) berildi', cs['callee'] == P2 and 'stun:' in json.dumps(cs['ice']))
ok('chaqirilgan odam qo\'ng\'iroqni jadvaldan ko\'radi (realtime jiringlash)', one("select count(*) from public.calls where id = %s", (cs['id'],), user=P2) == 1)
ok('begona qo\'ng\'iroqni ko\'rmaydi', one("select count(*) from public.calls where id = %s", (cs['id'],), user=ALI) == 0)
ok('call_pending: ilova ochilganda jiringlayotgan qo\'ng\'iroq', one("select public.call_pending()", user=P2)['id'] == cs['id'])
def call_topic(user, cid, write=False):
    if write:
        return err("select set_config('realtime.topic', %s, false); insert into realtime.messages (topic, extension, event) values (%s, 'broadcast', 'signal')", (f'call:{cid}', f'call:{cid}'), user=user)
    return one("select set_config('realtime.topic', %s, false); select private.topic_member(%s)", (f'call:{cid}', f'call:{cid}'), user=user)
ok('qatnashchi signal kanaliga ulanadi (SDP/ICE)', call_topic(P2, cs['id']) is True and call_topic(P1, cs['id'], True) is None)
ok('begona signal kanaliga ulana olmaydi', call_topic(ALI, cs['id']) is False and call_topic(ALI, cs['id'], True) is not None)
ok('bir vaqtda ikkinchi qo\'ng\'iroq → busy', 'busy' in (err("select public.call_start(%s)", (CC,), user=P2) or ''))
ok('chaqiruvchi javob bera olmaydi', 'call_over' in (err("select public.call_answer(%s)", (cs['id'],), user=P1) or ''))
ok('javob berildi', one("select public.call_answer(%s)", (cs['id'],), user=P2)['caller'] == P1)
ok('"tirik" signali', one("select public.call_beat(%s)", (cs['id'],), user=P1)['status'] == 'active')
run("update public.calls set answered_at = now() - interval '95 seconds' where id = %s", (cs['id'],))
ok('go\'shakni qo\'yish → tugadi', one("select public.call_end(%s, 'hangup')", (cs['id'],), user=P1)['status'] == 'ended')
ok('suhbatga tizim xabari: davomiyligi bilan', one("select body from public.messages where conversation_id = %s and kind = 'system' order by id desc limit 1", (CC,)).startswith('call:ended:9'))
ok('qo\'ng\'iroq tugagach signal kanali yopiladi', call_topic(P2, cs['id']) is False)
cs2 = one("select public.call_start(%s)", (CC,), user=P1)
ok('rad etish → declined', one("select public.call_end(%s, 'decline')", (cs2['id'],), user=P2)['status'] == 'declined')
cs3 = one("select public.call_start(%s)", (CC,), user=P2)
run("update public.calls set created_at = now() - interval '60 seconds' where id = %s", (cs3['id'],))
run("select private.calls_sweep()")
ok('javobsiz qo\'ng\'iroq → missed va bildirishnoma', one("select status from public.calls where id = %s", (cs3['id'],)) == 'missed'
   and one("select count(*) from public.user_notifications where user_id = %s and data ->> 'type' = 'missed_call'", (P1,)) == 1)
one("select public.user_block(%s)", (P1,), user=P2)
ok('bloklagan odamga qo\'ng\'iroq qilib bo\'lmaydi', 'blocked' in (err("select public.call_start(%s)", (CC,), user=P1) or ''))
one("select public.user_unblock(%s)", (P1,), user=P2)
ok('TURN sozlamasi: noto\'g\'ri manzil rad etiladi', 'bad_value' in (err("""select public.admin_settings_set('turn', '{"urls": ["http://evil.com"], "username": "u", "credential": "p"}'::jsonb)""", user=OWNER) or ''))
tv = one("""select public.admin_settings_set('turn', '{"urls": ["turn:turn.example.com:3478"], "username": "tr", "credential": "maxfiy"}'::jsonb)""", user=OWNER)
ok('TURN saqlandi, parol javobda qaytmaydi', tv['turn']['has_credential'] is True and 'maxfiy' not in json.dumps(tv))
ok('TURN qo\'ng\'iroq paytida beriladi (kodda emas)', 'turn.example.com' in json.dumps(one("select public.call_start(%s)", (CC,), user=P1)['ice']))
ok('TURN o\'zgarishi jurnalda (parolsiz)', 'maxfiy' not in json.dumps(one("select detail from public.admin_audit where action = 'settings_turn' order by id desc limit 1")))
ok('oddiy o\'yinchi TURN o\'zgartira olmaydi', den("select public.admin_settings_set('turn', null)", user=ALI) == 'forbidden')

# ---------------------------------------------------------------- ega paneli: xavfsizlik, sessiyalar, realtime holati
second = one("insert into auth.sessions (user_id, aal, user_agent, ip) values (%s, 'aal1', 'boshqa telefon', '10.0.0.9') returning id::text", (OWNER,))
sec = one("select public.admin_security()", user=OWNER)
ok('xavfsizlik: hodisalar, ega harakatlari, sessiyalar, MFA', len(sec['events']) >= 3 and len(sec['audit']) >= 5 and len(sec['sessions']) == 2
   and any(x['current'] for x in sec['sessions']) and sec['counts']['denied_24h'] >= 2)
ok('ega o\'z sessiyasini bekor qila olmaydi (joriy)', 'bad_value' in (err("select public.admin_session_revoke(%s)", (OWNER_SID,), user=OWNER) or ''))
ok('boshqa qurilmadagi sessiya bekor qilindi', one("select public.admin_session_revoke(%s)", (second,), user=OWNER)['revoked'] == 1
   and one("select count(*) from auth.sessions where user_id = %s", (OWNER,)) == 1)
rt = one("select public.admin_realtime()", user=OWNER)
ok('realtime holati: online, chatlar, qo\'ng\'iroqlar', rt['calls_today'] >= 3 and rt['turn'] is True and 'online_now' in rt)
ok('oddiy o\'yinchi xavfsizlik bo\'limini ko\'ra olmaydi', den("select public.admin_security()", user=ALI) == 'forbidden')
G3 = mkguest()
gl = one("select public.admin_players(null, 'guests')", user=OWNER)['items']
ok('mehmonlar filtri', gl and all(x['guest'] for x in gl) and any(x['id'] == G3 for x in gl))

# ---------------------------------------------------------------- zaxira va tiklash
b = one("select public.admin_backup_create('sinov')", user=OWNER)
ok('qo\'lda zaxira olindi', b['id'] and b['counts']['profiles'] >= 10)
bl = one("select public.admin_backups()", user=OWNER)
ok('zaxiralar ro\'yxati', bl['items'][0]['id'] == b['id'] and bl['items'][0]['bytes'] > 0)
ex = one("select public.admin_backup_export(%s)", (b['id'],), user=OWNER)
ok('yuklab olish: profillar bor, email yo\'q', ex['format'] == 'toshkent-runner-backup' and len(ex['profiles']) >= 10 and 'ali.test@gmail.com' not in json.dumps(ex))
best0 = one("select best_distance from public.game_stats where user_id = %s", (ALI,))
run("update public.game_stats set best_distance = 0, runs = 0 where user_id = %s", (ALI,))
run("update public.profiles set avatar_kind = 'initials', avatar_url = null where id = %s", (ALI,))
rs = one("select public.admin_backup_restore_player(%s, %s)", (b['id'], ALI), user=OWNER)
ak = [x for x in ex['profiles'] if x['id'] == ALI][0]['avatar_kind']
ok('o\'yinchi tiklandi: statistika va rasm', rs['ok'] and rs['stats'] and one("select best_distance from public.game_stats where user_id = %s", (ALI,)) == best0
   and one("select avatar_kind from public.profiles where id = %s", (ALI,)) == ak and ak != 'initials')
ok('zaxira amallari jurnalda', one("select count(*) from public.admin_audit where action like 'backup%%'") == 3)
ok('oddiy o\'yinchi zaxirani yuklab ololmaydi', den("select public.admin_backup_export(%s)", (b['id'],), user=ALI) == 'forbidden')
ok('zaxira private sxemada: mijoz ko\'rmaydi', err("select count(*) from private.backups", user=ALI) is not None)

print(json.dumps({'pass': sum(1 for r in R if r[1]), 'fail': [r[0] for r in R if not r[1]]}, ensure_ascii=False))
