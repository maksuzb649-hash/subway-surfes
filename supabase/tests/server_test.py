# Server sinovlari (mahalliy Supabase'ga o'xshash muhitda): o'yinchi ID, statistika, mukofotlar, xabarlar, sozlamalar, reklama
# va MAXFIY ADMIN PANEL (parol serverda, urinish cheklovi, sessiya, jurnal). Har bir chaqiruv o'yin qiladigan kabi anon roli bilan,
# so'rov sarlavhalari (IP) bilan bajariladi. Sinov paroli — faqat shu yerda (haqiqiy parol repozitoriyda yo'q).
import psycopg2, json, uuid, sys, os, hashlib, base64
DB = dict(host=os.environ.get('PGHOST', '127.0.0.1'), dbname=os.environ.get('PGDB', 'trtest'), user='postgres', password=os.environ.get('PGPASS', 'test'))
conn = psycopg2.connect(**DB); conn.autocommit = True
R = []
def ok(name, cond, extra=''):
    R.append((name, bool(cond))); print(('OK   ' if cond else 'FAIL ') + name + ('' if cond else f'  — {extra}'), flush=True)

IP = ['10.1.0.1']
def run(sql, args=None, role='anon', ip=None):
    cur = conn.cursor(); cur.execute('reset role')
    cur.execute("select set_config('request.headers', %s, false)", (json.dumps({'x-forwarded-for': ip or IP[0], 'user-agent': 'pytest'}),))
    cur.execute("select set_config('request.jwt.claims', %s, false)", (json.dumps({'role': role}) if role else '',))
    if role: cur.execute(f'set role {role}')
    try:
        cur.execute(sql, args)
        return cur.fetchall() if cur.description else None
    finally:
        cur.execute('reset role')
def one(sql, args=None, role='anon', ip=None):
    r = run(sql, args, role, ip); return r[0][0] if r else None
def err(sql, args=None, role='anon', ip=None):
    try: run(sql, args, role, ip); return None
    except psycopg2.Error as e: return ((e.diag.message_primary or str(e)).strip() + ('|' + e.diag.message_detail if e.diag.message_detail else ''))
def den(sql, args=None, role='anon', ip=None):
    try: r = one(sql, args, role, ip)
    except psycopg2.Error as e: return 'error:' + (e.diag.message_primary or str(e)).strip()
    return r.get('_denied') if isinstance(r, dict) else None
def db(sql, args=None): return one(sql, args, role=None)

PW = 'Sinov_Parol_2027'

# ---------------------------------------------------------------- eski online qism olib tashlangan
ok('eski jadvallar yo\'q (profil, chat, do\'stlar, qo\'ng\'iroq)', not db("select count(*) from pg_class where relnamespace = 'public'::regnamespace and relname in ('profiles','messages','conversations','friendships','calls','user_notifications','game_stats')"))
ok('eski funksiyalar yo\'q (me, chat_send, admin_stats, search_players)', not db("select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('me','chat_send','admin_stats','search_players','call_start','friend_request','log_error')"))
ok('auth triggerlari olib tashlangan', not db("select count(*) from pg_trigger where not tgisinternal and tgrelid in ('auth.users'::regclass, 'auth.identities'::regclass)"))
ok('realtime nashrida chat jadvallari yo\'q', not db("select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'"))
ok('fayl ombori qoidalari olib tashlangan', not db("select count(*) from pg_policies where schemaname = 'storage' and policyname like 'tr %'"))

# ---------------------------------------------------------------- ruxsatlar
tables = [r[0] for r in run("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'", role=None)]
ok('hamma jadvalda RLS yoqilgan', all(db("select relrowsecurity from pg_class where oid = %s::regclass", (f'public.{t}',)) for t in tables), tables)
ok('anon jadvalni o\'qiy olmaydi (players)', 'permission denied' in (err("select * from public.players") or ''))
ok('anon jadvalga yoza olmaydi (grants)', 'permission denied' in (err("insert into public.grants (audience, coins) values ('all', 5)") or ''))
ok('anon private funksiyani chaqira olmaydi', 'permission denied' in (err("select private.admin_unlock()") or ''))
ok('authenticated roli tr_* ni chaqira olmaydi (faqat anon kalit)', 'permission denied' in (err("select public.tr_config()", role='authenticated') or ''))
fns = [r[0] for r in run("select proname from pg_proc where pronamespace = 'public'::regnamespace", role=None)]
ok('hamma ochiq funksiyalar tr_ bilan boshlanadi', all(f.startswith('tr_') for f in fns), fns)
defs = run("select proname, prosecdef, coalesce(array_to_string(proconfig, ','), '') from pg_proc where pronamespace = 'public'::regnamespace", role=None)
ok('hamma funksiyalar SECURITY DEFINER va bo\'sh search_path', all(d[1] and 'search_path=""' in d[2] for d in defs), [d for d in defs if not (d[1] and 'search_path=""' in d[2])])

# ---------------------------------------------------------------- o'yinchi ID
P = one("select public.tr_register('android-app', '2.1.0', 'uz', 'Instagram!!')")
ok('ro\'yxatdan o\'tish: id, 64 belgili kalit, kod', P and len(P['secret']) == 64 and len(P['code']) == 9 and P['code'][4] == '-', P)
row = run("select secret_hash, referrer, platform from public.players where id = %s", (P['id'],), role=None)[0]
ok('serverda faqat kalit izi saqlanadi', row[0] == hashlib.sha256(P['secret'].encode()).hexdigest() and P['secret'] not in json.dumps(row))
ok('reklama manbasi tozalanadi', row[1] == 'instagram', row)
P2 = one("select public.tr_register('web', '2.1.0', 'ru', null)", ip='10.1.0.2')
P3 = one("select public.tr_register('web', '2.1.0', 'en', 'tg_kanal')", ip='10.1.0.3')
ok('kodlar takrorlanmaydi', len({P['code'], P2['code'], P3['code']}) == 3)
for i in range(20): one("select public.tr_register('web', '2.1.0', 'uz', null)", ip='10.9.9.9')
ok('bitta IP dan soatiga 20 tadan ortiq ro\'yxat yo\'q', 'rate_limit' in (err("select public.tr_register('web', '2.1.0', 'uz', null)", ip='10.9.9.9') or ''))

ok('noto\'g\'ri kalit bilan aloqa yo\'q', 'player_auth' in (err("select public.tr_sync(%s, %s, '{}')", (P['id'], 'f' * 64)) or ''))
ok('kalit formati tekshiriladi', 'player_auth' in (err("select public.tr_sync(%s, %s, '{}')", (P['id'], 'abc')) or ''))
S = one("select public.tr_sync(%s, %s, %s)", (P['id'], P['secret'], json.dumps({'coins': 1500, 'diamonds': 12, 'version': '2.1.0', 'platform': 'android-app'})))
ok('aloqa: kod, sozlama versiyasi, mukofot va xabarlar ro\'yxati', S['code'] == P['code'] and S['config_version'] >= 1 and S['grants'] == [] and S['messages'] == [], S)
ok('balans yozildi', db("select coins = 1500 and diamonds = 12 from public.players where id = %s", (P['id'],)))
one("select public.tr_sync(%s, %s, %s)", (P['id'], P['secret'], json.dumps({'coins': 'abc', 'diamonds': -5})))
ok('noto\'g\'ri son balansni buzmaydi', db("select coins = 1500 and diamonds = 0 from public.players where id = %s", (P['id'],)))

# ---------------------------------------------------------------- yugurishlar
def runj(**k): return json.dumps({'id': str(uuid.uuid4()), 'distance': 1200, 'score': 9000, 'coins': 140, 'diamonds': 2, 'seconds': 80, **k})
r1 = runj()
one("select public.tr_run(%s, %s, %s)", (P['id'], P['secret'], r1))
again = one("select public.tr_run(%s, %s, %s)", (P['id'], P['secret'], r1))
ok('yugurish yozildi, qayta yuborilsa ikki marta hisoblanmaydi', again['new'] is False and db("select runs = 1 and coins_earned = 140 and diamonds_earned = 2 and best_distance = 1200 from public.players where id = %s", (P['id'],)))
ok('ishonchsiz yugurish rad etiladi (10 s da 100 km)', 'bad_value' in (err("select public.tr_run(%s, %s, %s)", (P['id'], P['secret'], runj(distance=100000, seconds=10))) or ''))
ok('noto\'g\'ri qiymat rad etiladi', 'bad_value' in (err("select public.tr_run(%s, %s, %s)", (P['id'], P['secret'], runj(distance='ko\'p'))) or ''))
one("select public.tr_run(%s, %s, %s)", (P2['id'], P2['secret'], runj(distance=3400, coins=380, diamonds=0, seconds=200)))
for i in range(6): one("select public.tr_run(%s, %s, %s)", (P3['id'], P3['secret'], runj(distance=300, coins=20, seconds=30)))
for i in range(2): one("select public.tr_run(%s, %s, %s)", (P3['id'], P3['secret'], runj()))
ok('daqiqasiga 8 tadan ortiq yugurish yozilmaydi', 'rate_limit' in (err("select public.tr_run(%s, %s, %s)", (P3['id'], P3['secret'], runj())) or ''))

# ---------------------------------------------------------------- admin kirish
ok('parol o\'rnatilmagan bo\'lsa kirish yo\'q', den("select public.tr_admin_login(%s)", (PW,)) == 'admin_not_configured')
ok('kuchsiz parol o\'rnatilmaydi', 'weak_password' in (err("select private.admin_set_password('qisqa1')", role=None) or ''))
db("select private.admin_set_password(%s)", (PW,))
ok('parol bazada bcrypt izi bo\'lib saqlanadi', db("select value ->> 'hash' like '$2a$12$%%' and value::text not like %s from private.settings where key = 'admin_password'", (f'%{PW}%',)))
bad = one("select public.tr_admin_login('Talant_noto''g''ri1')", ip='10.2.0.1')
ok('noto\'g\'ri parol: kirish yo\'q, qolgan urinishlar aytiladi', bad.get('_denied') == 'admin_bad_password' and bad.get('left') == 4 and 'token' not in bad, bad)
for i in range(4): one("select public.tr_admin_login('noto''g''ri parol')", ip='10.2.0.1')
lk = one("select public.tr_admin_login(%s)", (PW,), ip='10.2.0.1')
ok('5 ta xatodan keyin shu IP qulflanadi (to\'g\'ri parol bilan ham)', lk.get('_denied') == 'admin_locked' and lk.get('retry_after', 0) >= 60 and 'token' not in lk, lk)
L = one("select public.tr_admin_login(%s)", (PW,), ip='10.2.0.2')
ok('boshqa IP dan to\'g\'ri parol bilan kirish: 64 belgili kalit, 30 daqiqa', L.get('token') and len(L['token']) == 64 and L.get('idle_minutes') == 30, L)
T = L['token']
ok('kirishlar jurnalga yozildi (muvaffaqiyatli va xato)', db("select count(*) filter (where ok and reason = 'ok') = 1 and count(*) filter (where reason = 'bad_password') = 5 and count(*) filter (where reason = 'locked') = 1 from public.admin_logins"))
ok('jurnalni o\'zgartirib bo\'lmaydi', 'append_only' in (err("update public.admin_logins set ok = true", role=None) or ''))
ok('jurnalni o\'chirib bo\'lmaydi', 'append_only' in (err("delete from public.admin_logins", role=None) or ''))
for i in range(15): one("select public.tr_admin_login('xato parol 2')", ip=f'10.3.0.{i}')
glock = one("select public.tr_admin_login(%s)", (PW,), ip='10.3.9.9')
ok('umumiy qulf: 15 daqiqada 20 ta xato — hamma IP uchun', glock.get('_denied') == 'admin_locked', glock)
db("select private.admin_unlock()")
ok('ega SQL muharriridan qulfni ochadi', one("select public.tr_admin_login(%s)", (PW,), ip='10.3.9.9').get('token'))

# ruxsatsiz admin so'rovlari
ok('kalitsiz admin so\'rovi rad etiladi', den("select public.tr_admin_dashboard(null)") == 'admin_required')
ok('soxta kalit rad etiladi', den("select public.tr_admin_dashboard(%s)", ('a' * 64,)) == 'admin_required')
ok('noto\'g\'ri formatdagi kalit rad etiladi', den("select public.tr_admin_dashboard('../../etc')") == 'admin_required')
for fn, args in [('tr_admin_grant', "(%s, 'all', null, 100, 0, 'x')"), ('tr_admin_config_set', "(%s, 'speed', '{\"start\": 14}')"),
                 ('tr_admin_ad_save', "(%s, '{\"title\":\"x\"}', null)"), ('tr_admin_message_send', "(%s, 'all', null, 'Salom', 'Matn')"),
                 ('tr_admin_players', "(%s, null, 'recent', 0)"), ('tr_admin_history', "(%s, 'logins', 0)"), ('tr_admin_backup_export', "(%s, 1)")]:
    ok(f'{fn}: oddiy o\'yinchi (kalitsiz) chaqira olmaydi', den(f"select public.{fn}{args}", ('0' * 64,)) == 'admin_required')
ok('rad etilgan so\'rov hech narsa o\'zgartirmadi', db("select count(*) from public.grants") == 0 and db("select count(*) from private.config") == 0)

# ---------------------------------------------------------------- statistika
D = one("select public.tr_admin_dashboard(%s)", (T,))
ok('statistika: yuklab olgan / ro\'yxatdagi / bugun / yugurishlar', D['installs'] == 23 and D['registered'] == 3 and D['today'] == 23 and D['runs_total'] == 10 and D['runs_today'] == 10, D)
ok('statistika: tangalar, olmoslar, reklamadan kelganlar', D['coins_total'] == 140 + 380 + 6 * 20 + 2 * 140 and D['diamonds_total'] == 2 + 6 * 2 + 2 * 2 and D['ad_users'] == 2 and {r['ref'] for r in D['referrers']} == {'instagram', 'tg_kanal'}, D)
ok('statistika: online (oxirgi 5 daqiqa) va 14 kunlik jadval', D['online'] >= 3 and len(D['daily']) == 14 and D['daily'][-1]['runs'] == 10 and D['daily'][-1]['new'] == 23, D['daily'][-1])
db("update public.players set last_seen_at = now() - interval '6 minutes' where id = %s", (P3['id'],))
ok('6 daqiqa oldin ko\'ringan o\'yinchi online emas', one("select public.tr_admin_dashboard(%s)", (T,))['online'] == D['online'] - 1)
PL = one("select public.tr_admin_players(%s, %s, 'recent', 0)", (T, P['code'].lower().replace('-', '')))
ok('o\'yinchini ID (kod) bo\'yicha topish: katta-kichik harf va chiziqchasiz ham', PL['total'] == 1 and PL['items'][0]['id'] == P['id'], PL)
ok('o\'yinchilar ro\'yxatida kalit izi yo\'q', 'secret' not in json.dumps(one("select public.tr_admin_players(%s, null, 'best', 0)", (T,))))
ok('eng yaxshi natija bo\'yicha tartib', one("select public.tr_admin_players(%s, null, 'best', 0)", (T,))['items'][0]['id'] == P2['id'])
PD = one("select public.tr_admin_player(%s, %s)", (T, P['id']))
ok('o\'yinchi kartasi: yugurishlar va balans', PD['runs'] == 1 and len(PD['recent_runs']) == 1 and PD['coins'] == 1500, PD)

# ---------------------------------------------------------------- tanga va olmos tarqatish
ok('miqdor 0 bo\'lsa rad', 'bad_value' in (err("select public.tr_admin_grant(%s, 'all', null, 0, 0, '')", (T,)) or ''))
ok('noma\'lum auditoriya rad', 'bad_value' in (err("select public.tr_admin_grant(%s, 'hackers', null, 5, 0, '')", (T,)) or ''))
ok('"bitta" uchun aniq bitta o\'yinchi kerak', 'bad_value' in (err("select public.tr_admin_grant(%s, 'one', %s::uuid[], 5, 0, '')", (T, [P['id'], P2['id']])) or ''))
ok('auditoriya hajmi (tasdiqlash oynasi uchun)', one("select public.tr_admin_audience(%s, 'all', null)", (T,))['targets'] == 23)
G1 = one("select public.tr_admin_grant(%s, 'one', %s::uuid[], 500, 3, 'Musobaqa g''olibi')", (T, [P['id']]))
ok('bitta o\'yinchiga mukofot', G1['targets'] == 1)
S = one("select public.tr_sync(%s, %s, '{}')", (P['id'], P['secret']))
ok('mukofot o\'yinchiga yetib bordi', len(S['grants']) == 1 and S['grants'][0]['coins'] == 500 and S['grants'][0]['diamonds'] == 3 and S['grants'][0]['note'] == "Musobaqa g'olibi", S['grants'])
ok('boshqa o\'yinchiga bormadi', one("select public.tr_sync(%s, %s, '{}')", (P2['id'], P2['secret']))['grants'] == [])
c1 = one("select public.tr_claim(%s, %s, %s)", (P['id'], P['secret'], G1['id']))
c2 = one("select public.tr_claim(%s, %s, %s)", (P['id'], P['secret'], G1['id']))
ok('mukofot bir marta olinadi (ikkinchisida "already")', c1['already'] is False and c1['coins'] == 500 and c2['already'] is True)
ok('olingan mukofot qayta ko\'rinmaydi', one("select public.tr_sync(%s, %s, '{}')", (P['id'], P['secret']))['grants'] == [])
ok('begona o\'yinchi boshqaning mukofotini ola olmaydi', 'not_found' in (err("select public.tr_claim(%s, %s, %s)", (P2['id'], P2['secret'], G1['id'])) or ''))
G2 = one("select public.tr_admin_grant(%s, 'all', null, 100, 0, 'Bayram')", (T,))
ok('hammaga mukofot: barcha o\'yinchilar', G2['targets'] == 23)
one("select public.tr_sync(%s, %s, %s)", (P2['id'], P2['secret'], json.dumps({'sub': 'premium', 'subUntil': (__import__('time').time() + 86400 * 5) * 1000})))
one("select public.tr_sync(%s, %s, %s)", (P3['id'], P3['secret'], json.dumps({'sub': 'vip', 'subUntil': (__import__('time').time() + 86400 * 20) * 1000})))
one("select public.tr_sync(%s, %s, %s)", (P['id'], P['secret'], json.dumps({'sub': 'vip', 'subUntil': (__import__('time').time() - 60) * 1000})))
ok('obunachilar: premium + VIP (muddati tugagani hisoblanmaydi)', one("select public.tr_admin_audience(%s, 'subscribers', null)", (T,))['targets'] == 2)
G3 = one("select public.tr_admin_grant(%s, 'vip', null, 0, 10, 'VIP bonusi')", (T,))
ok('faqat VIP o\'yinchilarga', G3['targets'] == 1 and [g['diamonds'] for g in one("select public.tr_sync(%s, %s, '{}')", (P3['id'], P3['secret']))['grants']] == [0, 10][-len(one("select public.tr_sync(%s, %s, '{}')", (P3['id'], P3['secret']))['grants']):] and
   all(g['note'] != 'VIP bonusi' for g in one("select public.tr_sync(%s, %s, '{}')", (P2['id'], P2['secret']))['grants']))
G4 = one("select public.tr_admin_grant(%s, 'selected', %s::uuid[], 50, 0, '')", (T, [P2['id'], P3['id']]))
ok('tanlangan o\'yinchilarga', G4['targets'] == 2)
db("update public.grants set expires_at = now() - interval '1 minute' where id = %s", (G4['id'],))
ok('muddati o\'tgan mukofot olinmaydi', 'expired' in (err("select public.tr_claim(%s, %s, %s)", (P2['id'], P2['secret'], G4['id'])) or ''))
GL = one("select public.tr_admin_grants(%s, 0)", (T,))
ok('tarqatish tarixi: olinganlar soni bilan', len(GL) == 4 and [g for g in GL if g['id'] == G1['id']][0]['claimed'] == 1 and [g for g in GL if g['id'] == G1['id']][0]['player'] == P['code'], GL[:1])
ok('tarqatish o\'zgarishlar jurnalida', db("select count(*) from public.admin_changes where action = 'grant'") == 4)

# ---------------------------------------------------------------- xabarlar
M = one("select public.tr_admin_message_send(%s, 'all', null, 'Yangilanish', %s)", (T, "Yangi viloyatlar qo'shildi!\nO'ynab ko'ring."))
S = one("select public.tr_sync(%s, %s, '{}')", (P['id'], P['secret']))
ok('xabar hammaga yetib bordi (ko\'p qatorli matn)', M['targets'] == 23 and S['messages'][0]['title'] == 'Yangilanish' and '\n' in S['messages'][0]['body'])
one("select public.tr_read(%s, %s, %s)", (P['id'], P['secret'], M['id']))
ok('o\'qilgan xabar qayta chiqmaydi', one("select public.tr_sync(%s, %s, '{}')", (P['id'], P['secret']))['messages'] == [])
ok('xabarlar tarixi: o\'qilganlar soni', one("select public.tr_admin_messages(%s, 0)", (T,))[0]['read'] == 1)
ok('bo\'sh xabar rad', 'bad_value' in (err("select public.tr_admin_message_send(%s, 'all', null, 'Sarlavha', '   ')", (T,)) or ''))

# ---------------------------------------------------------------- o'yin sozlamalari
v0 = one("select public.tr_config()")['version']
prices = {'heroes': {'temirjon': {'cost': 90, 'currency': 'diamonds', 'enabled': True, 'discount': 10}, 'polvon': {'enabled': False}},
          'upgrades': {'shield': {'costs': [200, 500, 1000, 2000, 3500], 'discount': 20}}, 'items': {'heart': {'cost': 350, 'max': 5}},
          'cosmetics': {'trPetal': {'cost': 450}}, 'subs': {'vip30': {'cost': 180, 'discount': 15}},
          'coinPacks': [{'id': 'cp1', 'diamonds': 10, 'coins': 1200, 'enabled': True, 'discount': 0}],
          'diamondPacks': [{'id': 'dp1', 'diamonds': 50, 'price': 9000, 'enabled': True}]}
r = one("select public.tr_admin_config_set(%s, 'prices', %s)", (T, json.dumps(prices)))
C = one("select public.tr_config()")
ok('narxlar saqlandi va versiya oshdi (o\'yin yangisini oladi)', r['ok'] and C['version'] == v0 + 1 and C['sections']['prices']['heroes']['temirjon']['currency'] == 'diamonds')
ok('to\'lov tizimi ulanmagan: pullik paketlar o\'chiq', C['payments'] is False)
for bad, what in [({'heroes': {'bola': {'discount': 95}}}, 'heroes.bola.discount'), ({'heroes': {'bola': {'cost': -1}}}, 'heroes.bola.cost'),
                  ({'heroes': {'bola': {'cost': 10.5}}}, 'heroes.bola.cost'), ({'heroes': {'bola': {'currency': 'usd'}}}, 'heroes.bola.currency'),
                  ({'upgrades': {'shield': {'costs': [1, 2, 3]}}}, 'upgrades.shield.costs'), ({'hack': {}}, 'prices.hack'),
                  ({'coinPacks': [{'id': 'x1', 'diamonds': 1, 'coins': 1}]}, 'coinPacks.id')]:
    e = err("select public.tr_admin_config_set(%s, 'prices', %s)", (T, json.dumps(bad))) or ''
    ok(f'noto\'g\'ri narx rad etiladi: {what}', 'bad_value' in e and what in e, e)
ok('tezlik: chegaradan tashqari rad', 'speed.max' in (err("select public.tr_admin_config_set(%s, 'speed', '{\"start\": 15, \"max\": 22}')", (T,)) or ''))
ok('tezlik: boshlang\'ich tezlik chegaradan tashqari rad', 'speed.start' in (err("select public.tr_admin_config_set(%s, 'speed', '{\"start\": 20}')", (T,)) or ''))
ok('tezlik saqlanadi', one("select public.tr_admin_config_set(%s, 'speed', '{\"start\": 14, \"max\": 30, \"ramp\": 3200}')", (T,))['ok'])
ok('jetpak 8 soniyadan uzun bo\'lmaydi', 'powers.jetpack' in (err("select public.tr_admin_config_set(%s, 'powers', '{\"jetpack\": {\"base\": 12}}')", (T,)) or ''))
ok('bonuslar saqlanadi', one("select public.tr_admin_config_set(%s, 'powers', '{\"shield\": {\"base\": 18, \"per\": 3}}')", (T,))['ok'])
ok('bildirishnoma matnsiz yoqilmaydi', 'notice.text' in (err("select public.tr_admin_config_set(%s, 'notice', '{\"enabled\": true, \"text\": \"\"}')", (T,)) or ''))
ok('do\'konda hech bo\'lmasa bitta bo\'lim qoladi', 'shop.tabs' in (err("select public.tr_admin_config_set(%s, 'shop', %s)", (T, json.dumps({'tabs': {k: False for k in ['powers', 'heroes', 'style', 'items', 'coins', 'vip']}}))) or ''))
ok('missiya mukofoti va o\'chirish saqlanadi', one("select public.tr_admin_config_set(%s, 'missions', %s)", (T, json.dumps({'rewardMul': 1.5, 'list': {'run500': {'coins': 250, 'enabled': False}}})))['ok'])
ok('noma\'lum bo\'lim rad', 'bad_value' in (err("select public.tr_admin_config_set(%s, 'secret', '{}')", (T,)) or ''))
ok('sozlama o\'zgarishi jurnalda (eski va yangi qiymat bilan)', db("select detail ? 'old' and detail ? 'new' from public.admin_changes where action = 'config' and target = 'speed' order by id desc limit 1"))
db("update public.players set last_seen_at = now() where true")
one("select public.tr_admin_config_set(%s, 'economy', %s)", (T, json.dumps({'welcomeCoins': 300, 'welcomeDiamonds': 5})))
W = one("select public.tr_register('web', '2.1.0', 'uz', null)", ip='10.1.0.77')
WS = one("select public.tr_sync(%s, %s, '{}')", (W['id'], W['secret']))
ok('yangi o\'yinchiga xush kelibsiz sovg\'asi', len(WS['grants']) == 1 and WS['grants'][0]['coins'] == 300 and WS['grants'][0]['diamonds'] == 5, WS['grants'])

# tadbirlar
ok('tadbir: noto\'g\'ri sana rad', 'dates' in (err("select public.tr_admin_event_save(%s, %s)", (T, json.dumps({'title': 'Bayram', 'starts_at': '2027-01-05', 'ends_at': '2027-01-01'}))) or ''))
import datetime as _dt
_now = _dt.datetime.now(_dt.timezone.utc)
E1 = one("select public.tr_admin_event_save(%s, %s)", (T, json.dumps({'title': 'Yangi yil', 'body': 'Tangalar 2 barobar', 'starts_at': (_now - _dt.timedelta(hours=1)).isoformat(), 'ends_at': (_now + _dt.timedelta(days=2)).isoformat(), 'coin_mul': 2, 'shop_discount': 25})))
ok('tadbir: 90 kundan uzun bo\'lmaydi', 'dates' in (err("select public.tr_admin_event_save(%s, %s)", (T, json.dumps({'id': E1['id'], 'title': 'Yangi yil', 'starts_at': '2027-01-01', 'ends_at': '2027-06-01'}))) or ''))
C = one("select public.tr_config()")
ok('faol tadbir o\'yinga boradi (ko\'paytma, chegirma)', len(C['events']) == 1 and float(C['events'][0]['coinMul']) == 2 and C['events'][0]['discount'] == 25, C['events'])
ok('tadbirlar ro\'yxati holati bilan', one("select public.tr_admin_events(%s)", (T,))[0]['state'] == 'live')

# ---------------------------------------------------------------- reklama
png = 'data:image/png;base64,' + base64.b64encode(b'\x89PNG\r\n\x1a\n' + bytes(200)).decode()
ad = {'title': 'Yangi do\'kon', 'body': 'Chegirmalar', 'button': 'Ochish', 'url': 'https://example.uz/aksiya?ref=tr', 'placements': ['menu', 'over'], 'enabled': True}
for u in ['javascript:alert(1)', 'http://example.uz', 'https://', 'https://ex ample.uz', 'data:text/html,x']:
    ok(f'xavfli havola rad etiladi: {u}', 'url' in (err("select public.tr_admin_ad_save(%s, %s, null)", (T, json.dumps({**ad, 'url': u}))) or ''))
ok('noma\'lum joy rad', 'placements' in (err("select public.tr_admin_ad_save(%s, %s, null)", (T, json.dumps({**ad, 'placements': ['hud']}))) or ''))
ok('rasm bo\'lmagan fayl rad', 'image' in (err("select public.tr_admin_ad_save(%s, %s, %s)", (T, json.dumps(ad), 'data:text/html;base64,PGh0bWw+')) or ''))
ok('juda katta rasm rad', 'image' in (err("select public.tr_admin_ad_save(%s, %s, %s)", (T, json.dumps(ad), 'data:image/png;base64,' + base64.b64encode(bytes(310000)).decode())) or ''))
A1 = one("select public.tr_admin_ad_save(%s, %s, %s)", (T, json.dumps(ad), png))
C = one("select public.tr_config()")
ok('reklama o\'yinga boradi (rasm versiyasi bilan)', any(a['id'] == A1['id'] and a['img'] == 1 and a['placements'] == ['menu', 'over'] for a in C['ads']), C['ads'])
img = one("select public.tr_ad_image(%s)", (A1['id'],))
ok('reklama rasmi data: manzil bo\'lib keladi', img and img.startswith('data:image/png;base64,') and '\n' not in img)
for i in range(25): one("select public.tr_ad_event(%s, %s, %s, 'view')", (P['id'], P['secret'], A1['id']))
one("select public.tr_ad_event(%s, %s, %s, 'view')", (P2['id'], P2['secret'], A1['id']))
one("select public.tr_ad_event(%s, %s, %s, 'click')", (P2['id'], P2['secret'], A1['id']))
AL = [a for a in one("select public.tr_admin_ads(%s)", (T,)) if a['id'] == A1['id']][0]
ok('ko\'rishlar va bosishlar sanaladi (bir o\'yinchidan kuniga ko\'pi bilan 20 ko\'rish)', AL['views'] == 21 and AL['viewers'] == 2 and AL['clicks'] == 1 and AL['clickers'] == 1, AL)
ok('noma\'lum hodisa turi rad', 'bad_value' in (err("select public.tr_ad_event(%s, %s, %s, 'install')", (P['id'], P['secret'], A1['id'])) or ''))
one("select public.tr_admin_ad_save(%s, %s, null)", (T, json.dumps({**ad, 'id': A1['id'], 'enabled': False})))
ok('o\'chirilgan reklama o\'yinga bormaydi, rasmi ham berilmaydi', all(a['id'] != A1['id'] for a in one("select public.tr_config()")['ads']) and one("select public.tr_ad_image(%s)", (A1['id'],)) is None)
ok('o\'chirilgan reklamaning rasmi admin uchun ko\'rinadi', one("select public.tr_admin_ad_image(%s, %s)", (T, A1['id']))['src'].startswith('data:image/png'))
one("select public.tr_admin_ad_save(%s, %s, null)", (T, json.dumps({**ad, 'id': A1['id'], 'remove_image': True})))
ok('rasmni olib tashlash', not [a for a in one("select public.tr_admin_ads(%s)", (T,)) if a['id'] == A1['id']][0]['image'])
one("select public.tr_admin_ad_delete(%s, %s)", (T, A1['id']))
ok('reklama o\'chirildi (statistikasi bilan)', not db("select count(*) from public.ads") and not db("select count(*) from public.ad_events"))

# ---------------------------------------------------------------- sessiyalar va parol
T2 = one("select public.tr_admin_login(%s)", (PW,), ip='10.4.0.1')['token']
ss = one("select public.tr_admin_sessions(%s)", (T,))
ok('faol sessiyalar ro\'yxati (joriy belgilangan)', len(ss) >= 2 and sum(1 for x in ss if x['current']) == 1)
ok('eski parol noto\'g\'ri bo\'lsa almashtirilmaydi', den("select public.tr_admin_password(%s, 'xato_parol_1', 'Yangi_parol_2028')", (T,)) == 'admin_bad_password')
ok('yangi parol kuchsiz bo\'lsa rad', 'weak_password' in (err("select public.tr_admin_password(%s, %s, 'abc')", (T, PW)) or ''))
ok('parol almashtirildi', one("select public.tr_admin_password(%s, %s, 'Yangi_parol_2028')", (T, PW))['ok'])
ok('boshqa sessiyalar yopildi, joriysi ishlaydi', den("select public.tr_admin_dashboard(%s)", (T2,)) == 'admin_required' and 'installs' in one("select public.tr_admin_dashboard(%s)", (T,)))
ok('eski parol bilan kirib bo\'lmaydi', den("select public.tr_admin_login(%s)", (PW,), ip='10.4.0.2') == 'admin_bad_password')
db("update private.admin_sessions set last_at = now() - interval '31 minutes' where token_hash = encode(extensions.digest(%s, 'sha256'), 'hex')", (T,))
ok('30 daqiqa harakatsizlikdan keyin sessiya tugaydi', den("select public.tr_admin_dashboard(%s)", (T,)) == 'admin_expired')
ok('tugagan sessiya qayta tiklanmaydi', den("select public.tr_admin_dashboard(%s)", (T,)) == 'admin_required')
T = one("select public.tr_admin_login('Yangi_parol_2028')", ip='10.4.0.3')['token']
ok('chiqish', one("select public.tr_admin_logout(%s)", (T,))['ok'] and den("select public.tr_admin_check(%s)", (T,)) == 'admin_required')
T = one("select public.tr_admin_login('Yangi_parol_2028')", ip='10.4.0.4')['token']
db("update private.admin_sessions set expires_at = now() - interval '1 second' where token_hash = encode(extensions.digest(%s, 'sha256'), 'hex')", (T,))
ok('8 soatlik muddat tugasa sessiya yopiladi', den("select public.tr_admin_check(%s)", (T,)) == 'admin_expired')
T = one("select public.tr_admin_login('Yangi_parol_2028')", ip='10.4.0.5')['token']
ok('kirishlar tarixi', len(one("select public.tr_admin_history(%s, 'logins', 0)", (T,))) >= 10)
ok('o\'zgarishlar tarixi', {'grant', 'config', 'message', 'ad_save', 'ad_delete', 'password', 'event_save'} <= {x['action'] for x in one("select public.tr_admin_history(%s, 'changes', 0)", (T,))})

# ---------------------------------------------------------------- ranklar, qobiliyatlar, premium (2.2.0)
ok('yangi bo\'limlar sozlamaga yoziladi', db("select pg_get_constraintdef(oid) like '%%premium%%' from pg_constraint where conname = 'config_section_check'"))
RK = {'ranks': {'diamond': {'cond': {'level': 2, 'meters': 100}, 'perks': {'coin': 5}, 'reward': {'coins': 700}},
                'absolute': {'price': 20000, 'discount': 10, 'enabled': True, 'perks': {'coin': 20, 'hit': 1}},
                'godlike': {'currency': 'diamonds', 'cost': 900}},
      'events': [{'id': 'e1', 'rank': 'supreme', 'title': 'Hafta', 'from': '2027-01-10T00:00:00Z', 'to': '2027-01-12T00:00:00Z'}]}
ok('ranklar sozlamasi saqlanadi', one("select public.tr_admin_config_set(%s, 'ranks', %s)", (T, json.dumps(RK)))['ok'])
for bad, why in [({'ranks': {'diamond': {'perks': {'coin': 31}}}}, 'bonus chegaradan oshmaydi'), ({'ranks': {'diamond': {'price': 5000}}}, 'ochiladigan rank sotilmaydi'),
                 ({'ranks': {'xyz': {}}}, 'noma\'lum rank'), ({'ranks': {'mythic': {'cond': {'level': 0}}}}, 'shart 1 dan kichik emas'),
                 ({'ranks': {'mythic': {'cond': {'hack': 5}}}}, 'noma\'lum shart'), ({'events': [{'rank': 'supreme', 'title': 'x', 'from': '2027-01-12T00:00:00Z', 'to': '2027-01-11T00:00:00Z'}]}, 'tadbir oxiri boshidan keyin'),
                 ({'ranks': {'absolute': {'currency': 'usd'}}}, 'valyuta faqat so\'m yoki olmos')]:
    ok('ranklar: ' + why, 'bad_value' in (err("select public.tr_admin_config_set(%s, 'ranks', %s)", (T, json.dumps(bad))) or ''))
AB = {'coin': {'costs': [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 'discount': 20, 'step': 3}, 'luck': {'enabled': False}, 'shield': {'costs': [1] * 10}}
ok('qobiliyatlar sozlamasi saqlanadi', one("select public.tr_admin_config_set(%s, 'abilities', %s)", (T, json.dumps(AB)))['ok'])
for bad, why in [({'coin': {'step': 5}}, 'foiz qadami chegarada'), ({'shield': {'step': 1}}, 'davomiylik qobiliyatida foiz qadami yo\'q'),
                 ({'coin': {'costs': [1, 2, 3]}}, '10 ta narx'), ({'fly': {}}, 'noma\'lum qobiliyat'), ({'coin': {'costs': [1.5] * 10}}, 'narx butun son')]:
    ok('qobiliyatlar: ' + why, 'bad_value' in (err("select public.tr_admin_config_set(%s, 'abilities', %s)", (T, json.dumps(bad))) or ''))
PR = {'products': {'skin:galaxy': {'currency': 'diamonds', 'cost': 40, 'discount': 50}, 'fx:nova': {'price': 15000, 'name': 'Nova', 'enabled': False}},
      'outfits': {'supreme': {'enabled': False}},
      'bundles': [{'id': 'c1', 'name': 'Bayram', 'price': 5000, 'coins': 7000, 'heart': 2, 'items': ['magnet:gold']}]}
ok('premium sozlamasi saqlanadi', one("select public.tr_admin_config_set(%s, 'premium', %s)", (T, json.dumps(PR)))['ok'])
for bad, why in [({'products': {'rank:absolute': {'price': 9000}}}, 'rank narxi ranklar bo\'limida'), ({'products': {'skin:galaxy': {'currency': 'diamonds', 'cost': 200000}}}, 'olmos narxi chegarada'),
                 ({'bundles': [{'id': 'x1', 'price': 5000}]}, 'paket ID si c1..c99'), ({'bundles': [{'id': 'c2', 'items': ['rank:overlord']}]}, 'paketga rank qo\'shilmaydi'),
                 ({'outfits': {'nobody': {'enabled': False}}}, 'kiyim — faqat 25 rankdan'), ({'products': {'skin:galaxy': {'name': 'x' * 41}}}, 'nom 40 belgigacha')]:
    ok('premium: ' + why, 'bad_value' in (err("select public.tr_admin_config_set(%s, 'premium', %s)", (T, json.dumps(bad))) or ''))
CF = one("select public.tr_config()")
ok('o\'yin sozlamasida yangi bo\'limlar, to\'lov o\'chiq', {'ranks', 'abilities', 'premium'} <= set(CF['sections']) and CF['payments'] is False)
ok('eski bo\'limlar eski tekshiruvdan o\'tadi', 'bad_value' in (err("select public.tr_admin_config_set(%s, 'speed', '{\"start\": 99}')", (T,)) or ''))
# rank va mahsulot berish
ok('mahsulot nomi tekshiriladi', 'bad_value' in (err("select public.tr_admin_grant_items(%s, 'one', %s::uuid[], %s, '')", (T, [P['id']], ['rank:nobody'])) or ''))
ok('bo\'sh ro\'yxat rad', 'bad_value' in (err("select public.tr_admin_grant_items(%s, 'one', %s::uuid[], %s, '')", (T, [P['id']], [])) or ''))
ok('admin sessiyasisiz berib bo\'lmaydi', den("select public.tr_admin_grant_items(%s, 'all', null, %s, '')", ('x' * 64, ['rank:overlord'])) == 'admin_required')
GI = one("select public.tr_admin_grant_items(%s, 'one', %s::uuid[], %s, 'Sinov')", (T, [P['id']], ['rank:overlord', 'skin:galaxy', 'bundle:starter', 'rank:overlord']))
ok('rank va mahsulot berildi (takrorlar birlashadi)', GI['targets'] == 1 and db("select items = array['bundle:starter','rank:overlord','skin:galaxy'] from public.grants where id = %s", (GI['id'],)))
ok('doimiy mahsulotlar akkauntga yozildi, bonus paketi — yo\'q', db("select array_agg(item order by item) = array['rank:overlord','skin:galaxy'] from public.player_items where player_id = %s", (P['id'],)))
SY = one("select public.tr_sync(%s, %s, %s)", (P['id'], P['secret'], json.dumps({'rank': {'top': 'overlord', 'own': ['diamond', 'overlord', 'fake'], 'badge': 'overlord', 'outfit': 'nope', 'abil': {'coin': 12, 'luck': 3, 'bad': 5, 'xp': '1e9'}, 'prem': ['skin:galaxy', 'x:y']}})))
ok('aloqada doimiy mahsulotlar va sovg\'adagi mahsulotlar', sorted(SY['items']) == ['rank:overlord', 'skin:galaxy'] and any(g['id'] == GI['id'] and 'bundle:starter' in g['items'] for g in SY['grants']), SY)
rs = db("select rank_state from public.players where id = %s", (P['id'],))
ok('rank holati tozalanib yozildi (noma\'lum qiymatlarsiz)', rs['own'] == ['diamond', 'overlord'] and rs['badge'] == 'overlord' and rs['outfit'] is None and rs['abil'] == {'coin': 10, 'luck': 3} and rs['prem'] == ['skin:galaxy'], rs)
CL = one("select public.tr_claim(%s, %s, %s)", (P['id'], P['secret'], GI['id']))
ok('sovg\'ani olishda mahsulotlar ro\'yxati', CL['items'] == ['bundle:starter', 'rank:overlord', 'skin:galaxy'] and CL['already'] is False)
ok('qayta olinsa "already"', one("select public.tr_claim(%s, %s, %s)", (P['id'], P['secret'], GI['id']))['already'] is True)
one("select public.tr_admin_grant_items(%s, 'selected', %s::uuid[], %s, '')", (T, [P['id'], P2['id']], ['rank:overlord', 'style:ninja']))
ok('takror berilsa akkauntda bitta qoladi', db("select count(*) from public.player_items where player_id = %s and item = 'rank:overlord'", (P['id'],)) == 1 and db("select count(*) from public.player_items where player_id = %s", (P2['id'],)) == 2)
PD = one("select public.tr_admin_player(%s, %s)", (T, P['id']))
ok('admin: o\'yinchining rank holati va mahsulotlari', PD['rank_top'] == 'overlord' and PD['rank_state']['own'] == ['diamond', 'overlord'] and {i['item'] for i in PD['items']} == {'rank:overlord', 'skin:galaxy', 'style:ninja'} and PD['grants'][0]['items'])
ok('admin: o\'yinchilar ro\'yxatida rank', any(x.get('rank_top') == 'overlord' for x in one("select public.tr_admin_players(%s, null, 'recent', 0)", (T,))['items']))
RS = one("select public.tr_admin_rank_stats(%s)", (T,))
ok('admin: ranklar statistikasi', RS['ranks'].get('overlord') == 1 and RS['items'].get('rank:overlord') == 2 and RS['players'] >= 3, RS)
ok('tarixda mahsulot berish yozilgan', 'grant_items' in {x['action'] for x in one("select public.tr_admin_history(%s, 'changes', 0)", (T,))})
ok('anon player_items ni o\'qiy olmaydi', 'permission denied' in (err("select * from public.player_items") or ''))

# ---------------------------------------------------------------- xatolar, zaxira, texnik xizmat
one("select public.tr_log_error('TypeError: x is undefined', 'at a.js:1', '2.1.0', 'web', %s)", (P['id'],))
ok('xatolar jurnali', one("select public.tr_admin_errors(%s)", (T,))[0]['message'].startswith('TypeError'))
B = one("select public.tr_admin_backup_create(%s)", (T,))
X = one("select public.tr_admin_backup_export(%s, %s)", (T, B['id']))
ok('zaxira: o\'yinchilar maxfiy kalit izisiz', X['counts']['players'] == 24 and 'secret_hash' not in json.dumps(X['data']['players']) and 'prices' in X['data']['config'])
ok('zaxirada doimiy mahsulotlar ham bor', X['counts']['player_items'] == 5 and len(X['data']['player_items']) == 5)
ok('zaxiralar ro\'yxati', one("select public.tr_admin_backups(%s)", (T,))[0]['id'] == B['id'])
db("select private.maintenance()")
ok('texnik xizmat ishlaydi (jurnal yozuvlari saqlanadi)', db("select count(*) from public.admin_logins") > 0)

print(json.dumps({'pass': sum(1 for r in R if r[1]), 'fail': [r[0] for r in R if not r[1]]}, ensure_ascii=False))
sys.exit(0 if all(r[1] for r in R) else 1)
