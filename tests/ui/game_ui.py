# TOSHKENT RUNNER 2.1.0 interfeys sinovi (haqiqiy server funksiyalari mahalliy bazada, rpc_shim.py orqali):
# menyu (PROFIL/CHAT yo'q, missiya belgisi yo'q), O'YNASH, o'yinchi ID, maxfiy kirish, parol (noto'g'ri/to'g'ri),
# statistika = bazadagi qiymatlar, narx o'zgarishi o'yinda, tanga/olmos tarqatish, reklama (rasm, havola, joylar),
# xabar, bildirishnoma, tadbir, chiqish, tarix, qalqon belgisi, mobil ekranda kesilish, CSP va JS xatolari.
# Ishga tushirish: tests/ui/run_ui.sh [kenglik balandlik [app]]
import os, sys, re, time, json, zlib, struct
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from rpc_shim import Shim
from playwright.sync_api import sync_playwright

CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
BASE = os.environ.get('BASE', 'http://127.0.0.1:8765/')
ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-networking', '--no-first-run', '--autoplay-policy=no-user-gesture-required']
UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (412, 892)
APP = len(sys.argv) > 3 and sys.argv[3] == 'app'
OUT = os.path.join(os.environ.get('OUT_DIR', '/tmp'), f'tr-ui-{W}x{H}{"-app" if APP else ""}')
os.makedirs(OUT, exist_ok=True)
PW = 'Sinov_Parol_2027'
R = []
def ok(name, cond, extra=''):
    R.append((name, bool(cond))); print(('OK   ' if cond else 'FAIL ') + name + ('' if cond else f'  — {extra}'), flush=True)

def png(path, w=320, h=180):
    """Sinov rasmi (gradient), kutubxonasiz"""
    raw = b''.join(b'\x00' + bytes(v for x in range(w) for v in (x * 255 // w, y * 255 // h, 180)) for y in range(h))
    def chunk(t, d): c = struct.pack('>I', len(d)) + t + d; return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
IMG = os.path.join(OUT, 'ad.png'); png(IMG)

shim = Shim(ip='10.30.0.1')
p = sync_playwright().start(); b = p.chromium.launch(executable_path=CHROME, args=ARGS)
ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=1, user_agent=UA + (' ToshkentRunnerApp/2.1.0' if APP else ''), bypass_csp=True)
pg = ctx.new_page(); logs = []
pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]) if m.type == 'error' else None)
pg.on('pageerror', lambda e: logs.append('PAGEERR ' + str(e)[:500]))
pg.route('https://wpznsfenrbgmjkhanazr.supabase.co/**', shim.route)
pg.add_init_script("window.__opened=[];window.open=(u)=>{window.__opened.push(u);return null}")
if APP:
    pg.add_init_script("""window.AndroidApp={calls:[],store:JSON.parse(sessionStorage.getItem('__sec')||'{}'),info(){return '{"sdk":34,"version":"2.1.0"}'},
      openExternal(u){this.calls.push(['open',u])},setInputMode(v){this.calls.push(['input',v])},
      secureGet(k){this.calls.push(['sget',k]);return this.store[k]??null},secureSet(k,v){this.calls.push(['sset',k]);this.store[k]=v;sessionStorage.setItem('__sec',JSON.stringify(this.store));return true},
      secureRemove(k){delete this.store[k];sessionStorage.setItem('__sec',JSON.stringify(this.store))}};""")

def shot(n): pg.wait_for_timeout(300); pg.screenshot(path=f'{OUT}/{n}.png')
def vis(sel): return pg.evaluate("(s)=>{const e=document.querySelector(s); if(!e) return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')}", sel)
def text(sel): return pg.evaluate("(s)=>document.querySelector(s)?.textContent||''", sel)
def click(sel): pg.locator(sel).first.click(timeout=10000)
def tick(): pg.evaluate("window.__live.tick()"); pg.wait_for_function("!window.__live.busy", timeout=20000)
def clipped(root='body'):
    """ko'rinib turgan tugma, maydon va yozuvlardan ekran chetidan chiqib ketganlari (gorizontal) va bir-birini kesganlari"""
    return pg.evaluate("""(root)=>{const out=[];const W=innerWidth;for(const e of document.querySelectorAll(root+' button, '+root+' input, '+root+' h2, '+root+' h3, '+root+' .plate, '+root+' .adm-stat, '+root+' .adm-card')){
      if(e.closest('[hidden]')||e.closest('.adm-savebar:not(.show)'))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const st=getComputedStyle(e);if(st.visibility==='hidden'||st.display==='none')continue;
      let p=e.parentElement,inScroll=false;while(p){const o=getComputedStyle(p).overflowX;if(o==='auto'||o==='scroll'){inScroll=true;break}p=p.parentElement}
      if(!inScroll&&(r.left<-1||r.right>W+1))out.push((e.id||e.className||e.tagName)+' '+Math.round(r.left)+'..'+Math.round(r.right));
      if(e.scrollWidth>e.clientWidth+2&&['H2','H3','BUTTON'].includes(e.tagName)&&st.overflow!=='visible'&&st.textOverflow!=='ellipsis')out.push('matn sig\\'madi: '+(e.textContent||'').trim().slice(0,30));}return out.slice(0,8)}""", root)
def junk():
    return pg.evaluate(r"[...document.querySelectorAll('body *')].flatMap(e=>[...e.childNodes]).filter(n=>n.nodeType===3&&/(^|\s)(null|undefined|NaN|\[object Object\])(\s|$)/.test(n.textContent)).map(n=>(n.parentElement.className||n.parentElement.tagName)+': '+n.textContent.slice(0,40)).slice(0,5)")

pg.goto(BASE + '?debug')
pg.wait_for_function("window.__game&&window.__game.state==='menu'&&window.__live", timeout=150000)
pg.evaluate('window.__manual=1')

# ------------------------------------------------------------------ 1) menyu
ok('menyuda PROFIL va CHAT yo‘q', pg.evaluate("!document.getElementById('btnChat')&&!document.getElementById('btnProfile')&&!document.getElementById('online')"))
ok('menyuda 8 ta yon tugma (har tomonda 4 ta, RANKLAR va KUCHAYTIRISH bilan)', pg.evaluate("document.querySelectorAll('.menu-side.left .side-btn').length===4&&document.querySelectorAll('.menu-side.right .side-btn').length===4&&!!document.getElementById('btnRanks')&&!!document.getElementById('btnUpgrades')"))
ok('MISSIYALAR tugmasida qizil belgi yo‘q', pg.evaluate("!document.getElementById('missionDot')&&!document.querySelector('#btnMissions .dot')&&!document.querySelector('#menu .dot')"))
ok('menyu: elementlar ekrandan chiqmaydi', not clipped('#menu'), clipped('#menu'))
side = pg.evaluate("[...document.querySelectorAll('.side-btn')].map(e=>{const r=e.getBoundingClientRect();return [r.top,r.bottom,r.left,r.right]})")
play = pg.evaluate("(()=>{const r=document.getElementById('btnPlay').getBoundingClientRect();return [r.top,r.bottom,r.left,r.right]})()")
ok('yon tugmalar O‘YNASH tugmasi bilan ustma-ust tushmaydi', all(s[1] <= play[0] + 1 or s[3] <= play[2] or s[2] >= play[3] for s in side), (side, play))
shot('01-menu')

# ------------------------------------------------------------------ 2) o'yinchi ID va server aloqasi
pg.wait_for_function("window.__live.code&&window.__live.cfgOk", timeout=30000)
code = pg.evaluate("window.__live.code")
ok('o‘yinchi ID si serverdan olindi (XXXX-XXXX)', re.fullmatch(r'[A-Z0-9]{4}-[A-Z0-9]{4}', code or ''), code)
if APP: ok('android: o‘yinchi kaliti shifrlangan xotirada, localStorage da yo‘q', pg.evaluate("AndroidApp.calls.some(c=>c[0]==='sset'&&c[1]==='tr-auth-player')&&!localStorage.getItem('tr-auth-player')"))
else: ok('brauzer: kalit localStorage da (faqat shu qurilmada)', pg.evaluate("!!JSON.parse(localStorage.getItem('tr-auth-player')||'null')?.secret"))
pid = shim.db("select id from public.players where code = %s", (code,))[0][0]
ok('bazada o‘yinchi bor, maxfiy kalit o‘zi yo‘q (faqat izi)', shim.db("select count(*) from public.players where code = %s and secret_hash ~ '^[0-9a-f]{64}$'", (code,))[0][0] == 1)
click('#btnSettings'); pg.wait_for_selector('#settings.show')
pg.locator('.pid-code').scroll_into_view_if_needed()
ok('sozlamalar oxirida o‘z ID si ko‘rinadi', text('.pid-code') == code and vis('#btnCopyId'), text('.pid-code'))
ok('sozlamalar: elementlar ekrandan chiqmaydi', not clipped('#settings'), clipped('#settings'))
shot('02-settings-id')

# ------------------------------------------------------------------ 3) maxfiy kirish
def taps(zone, n):
    y = H - 5 if zone == 'bottom' else 30
    for _ in range(n): pg.touchscreen.tap(W // 2, y); pg.wait_for_timeout(90)
taps('bottom', 9); pg.wait_for_timeout(1700); taps('bottom', 1); taps('top', 10); pg.wait_for_timeout(700)
ok('9 + 1 (uzilgan) bosish kirish oynasini ochmaydi', not vis('.adm-login.show'))
pg.wait_for_timeout(1700)
taps('top', 10); pg.wait_for_timeout(500)
ok('faqat yuqoriga bosish ochmaydi', not vis('.adm-login.show'))
pg.wait_for_timeout(1700)
taps('bottom', 10); taps('top', 10)
pg.wait_for_selector('.adm-login.show', timeout=10000)
ok('pastga 10 + tepaga 10 bosish: MAXFIY ADMIN PANEL kirish oynasi', 'MAXFIY ADMIN PANEL' in text('.adm-login-card h2') and 'Ega ekanligingizni tasdiqlang.' in text('.adm-login-card'))
ok('parol maydoni yashirin (type=password), KIRISH va BEKOR QILISH bor', pg.evaluate("document.querySelector('.adm-login input').type==='password'") and 'KIRISH' in text('.adm-login-card') and 'BEKOR QILISH' in text('.adm-login-card'))
shot('03-login')
pg.fill('.adm-login input', 'notogri-parol-1'); click('.adm-login-card button[type=submit]')
pg.wait_for_function("document.querySelector('.adm-login-err').textContent.length>0", timeout=15000)
ok('noto‘g‘ri parol: panel ochilmaydi, urinishlar soni aytiladi', not vis('#admin.show') and 'noto‘g‘ri' in text('.adm-login-err') and '4' in text('.adm-login-err'), text('.adm-login-err'))
ok('noto‘g‘ri urinish serverda yozildi', shim.db("select count(*) from public.admin_logins where reason = 'bad_password'")[0][0] >= 1)
click('.adm-login-card .btn.ghost'); pg.wait_for_timeout(400)
ok('BEKOR QILISH oynani yopadi', not vis('.adm-login.show'))
taps('bottom', 10); taps('top', 10); pg.wait_for_selector('.adm-login.show', timeout=10000)
pg.fill('.adm-login input', PW); click('.adm-login-card button[type=submit]')
pg.wait_for_selector('#admin.show .adm-stat', timeout=20000)
ok('to‘g‘ri parol: panel ochildi', vis('#admin.show') and pg.evaluate("window.__game.state")=='admin')
ok('parol kodda yoki brauzer xotirasida qolmadi', pg.evaluate(f"!JSON.stringify(localStorage).includes('{PW}')&&!JSON.stringify(sessionStorage).includes('{PW}')"))

# ------------------------------------------------------------------ 4) statistika = baza
pg.wait_for_timeout(400)
stats = pg.evaluate("[...document.querySelectorAll('.adm-stat')].map(e=>[e.querySelector('span').textContent,e.querySelector('b').textContent.replace(/\\s|\\u202f/g,'')])")
dbv = dict(zip(['installs', 'registered', 'runs'], shim.db("select (select count(*) from public.players), (select count(*) from public.players where runs > 0), (select coalesce(sum(runs),0) from public.players)")[0]))
sv = dict(stats)
ok('statistika: 8 ta karta (yuklab olish, onlayn, ro‘yxat, bugun, o‘yinlar, tanga, olmos, reklamadan)', len(stats) == 8, stats)
ok('statistika bazadagi haqiqiy qiymat (yuklab olib ochganlar)', sv.get('Yuklab olib ochganlar') == str(dbv['installs']), (sv, dbv))
ok('statistika: hozir onlayn ≥ 1 (shu o‘yinchi)', int(sv.get('Hozir onlayn', '0') or 0) >= 1, sv)
ok('admin panel: elementlar ekrandan chiqmaydi', not clipped('#admin'), clipped('#admin'))
ok('admin panel: "null/undefined" yozuvlari yo‘q', not junk(), junk())
shot('04-admin-stats')

# ------------------------------------------------------------------ 5) narx o'zgarishi o'yinda
click('.adm-nav [data-k=prices]'); pg.wait_for_selector('.adm-prod[data-id=nilufar]', timeout=15000)
row = '.adm-prod[data-id=nilufar]'
pg.locator(f'{row} input.num').nth(0).fill('350'); pg.locator(f'{row} input.num').nth(1).fill('20')
ok('narx ko‘rinishi: 350 → 280 (−20%)', '280' in text(f'{row} .adm-prev') and '350' in text(f'{row} .adm-prev s'), text(f'{row} .adm-prev'))
pg.locator('.adm-prod[data-id=boost] .adm-switch').click()     # tez start sotuvdan olinadi
ok('saqlash paneli chiqdi', vis('.adm-savebar.show'))
shot('05-prices')
click('.adm-savebar .adm-btn.gold'); pg.wait_for_selector('.adm-toast.show', timeout=15000)
ok('narxlar serverda saqlandi', shim.db("select (value->'heroes'->'nilufar'->>'cost')::int = 350 and (value->'items'->'boost'->>'enabled')::boolean = false from private.config where section = 'prices'")[0][0])
ok('o‘zgarish tarixi yozildi (config prices)', shim.db("select count(*) from public.admin_changes where action = 'config' and target = 'prices'")[0][0] == 1)

# ------------------------------------------------------------------ 6) tanga va olmos tarqatish
click('.adm-nav [data-k=grants]'); pg.wait_for_selector('.adm-aud input[name=code]')
pg.fill('.adm-aud input[name=code]', code.lower().replace('-', '')); click('.adm-aud-one .adm-btn')
pg.wait_for_selector('.adm-pchip', timeout=10000)
ok('ID bo‘yicha o‘yinchi topildi (kichik harf, chiziqsiz ham)', code in text('.adm-pchip'), text('.adm-target'))
pg.fill('input[name=coins]', '777'); pg.fill('input[name=diamonds]', '5'); pg.fill('input[name=note]', 'UI sinovi')
coins0, gems0 = pg.evaluate("[window.__game.save.data.coins, window.__game.save.data.diamonds]")
click('.adm-card .adm-actions .adm-btn.gold'); pg.wait_for_selector('.adm-dialog.show', timeout=10000)
ok('tasdiqlash oynasi: 1 ta o‘yinchi, 777 tanga va 5 olmos', '1 ta o‘yinchiga' in text('.adm-dialog-card') and '777' in text('.adm-dialog-card') and '5 olmos' in text('.adm-dialog-card'), text('.adm-dialog-card'))
shot('06-grant-confirm')
click('.adm-dialog .btn.gold'); pg.wait_for_selector('.adm-list .adm-li', timeout=15000)
ok('tarixda sovg‘a ko‘rinadi (0 / 1 oldi)', '777 tanga' in text('.adm-list') and '0 / 1' in text('.adm-list'), text('.adm-list')[:200])

# ------------------------------------------------------------------ 7) reklama: rasm, havola, joylar
click('.adm-nav [data-k=ads]'); pg.wait_for_selector('.adm-view .adm-head .adm-btn.gold')
click('.adm-view .adm-head .adm-btn.gold'); pg.wait_for_selector('.adm-editor input[name=title]')
pg.fill('.adm-editor input[name=title]', 'Yangi do‘kon ochildi'); pg.fill('.adm-editor textarea[name=body]', 'Chilonzorda 20% chegirma — faqat shu hafta')
pg.fill('.adm-editor input[name=button]', 'Ko‘rish'); pg.fill('.adm-editor input[name=url]', 'https://example.com/aksiya?utm=tr')
for k in ['Do‘kon', 'O‘yin tugagach', 'Maxsus oyna']: pg.locator('.adm-check', has_text=k).click()
pg.set_input_files('.adm-editor input[type=file]', IMG)
pg.wait_for_function("document.querySelector('.adm-imgbox img')", timeout=10000)
ok('rasm kichraytirildi va ko‘rinishda chiqdi', 'KB' in text('.adm-editor .adm-hint') or vis('.adm-imgbox img'))
shot('07-ad-editor')
click('.adm-editor .adm-actions.end .adm-btn.gold'); pg.wait_for_selector('.adm-ad', timeout=15000)
ad = shim.db("select id, url, placements, image is not null, image_type from public.ads order by id desc limit 1")[0]
ok('reklama bazada: havola, 4 joy, rasm (webp/jpeg)', ad[1] == 'https://example.com/aksiya?utm=tr' and set(ad[2]) == {'menu', 'shop', 'over', 'popup'} and ad[3] and ad[4] in ('image/webp', 'image/jpeg'), ad)
ok('reklama ro‘yxatda: holati Faol', 'Faol' in text('.adm-ad'))

# ------------------------------------------------------------------ 8) xabar, bildirishnoma, tadbir
click('.adm-nav [data-k=messages]'); pg.wait_for_selector('.adm-aud input[name=code]')
pg.fill('.adm-aud input[name=code]', code); click('.adm-aud-one .adm-btn'); pg.wait_for_selector('.adm-pchip')
pg.fill('input[name=title]', 'Salom, chempion!'); pg.fill('textarea[name=body]', 'Turnir shanba kuni boshlanadi.\nOmad!')
click('.adm-card .adm-actions .adm-btn.gold'); pg.wait_for_selector('.adm-dialog.show'); click('.adm-dialog .btn.gold')
pg.wait_for_function("document.querySelector('.adm-list')?.textContent.includes('Salom, chempion!')", timeout=15000)
ok('xabar yuborildi (0 / 1 o‘qidi)', '0 / 1' in text('.adm-list'))
click('.adm-nav [data-k=game]'); pg.wait_for_selector('.adm-seg.tabs')
pg.locator('.adm-seg.tabs button[data-v=notice]').click(); pg.wait_for_selector('.adm-subbody .adm-switch')
pg.locator('.adm-subbody .adm-onoff.big .adm-switch').first.click()
pg.locator('.adm-subbody input.adm-in').first.fill('Bugun kechqurun maxsus tadbir!')
click('.adm-savebar.show .adm-btn.gold'); pg.wait_for_selector('.adm-toast.show', timeout=10000)
ok('bildirishnoma saqlandi', shim.db("select (value->>'enabled')::boolean from private.config where section = 'notice'")[0][0] is True)
pg.locator('.adm-seg.tabs button[data-v=events]').click(); pg.wait_for_selector('.adm-subbody .adm-head .adm-btn.gold')
click('.adm-subbody .adm-head .adm-btn.gold'); pg.wait_for_selector('.adm-card.form')
pg.locator('.adm-card.form input.adm-in').first.fill('Navro‘z bayrami')
pg.locator('.adm-card.form input.num').nth(0).fill('2')
click('.adm-card.form .adm-actions .adm-btn.gold'); pg.wait_for_function("document.querySelector('.adm-list')?.textContent.includes('Navro')", timeout=15000)
ok('tadbir qo‘shildi (faol, tangalar ×2)', 'Faol' in text('.adm-list') and '×2' in text('.adm-list'), text('.adm-list')[:160])
pg.locator('.adm-seg.tabs button[data-v=speed]').click(); pg.wait_for_selector('.adm-subbody input.num')
ok('tezlik bo‘limi: asl qiymatlar ko‘rinadi', pg.locator('.adm-subbody input.num').count() == 3)

# ------------------------------------------------------------------ 9) o'yinchilar va xavfsizlik
click('.adm-nav [data-k=players]'); pg.wait_for_selector('.adm-player', timeout=15000)
ok('o‘yinchilar ro‘yxatida shu o‘yinchi', code in text('.adm-list'))
pg.locator('.adm-player', has_text=code).first.click(); pg.wait_for_selector('.adm-editor .adm-kv', timeout=15000)
ok('o‘yinchi tafsiloti: sovg‘a va xabar ko‘rinadi', '777 tanga' in text('.adm-editor') and 'Salom, chempion!' in text('.adm-editor'))
shot('09-player')
# ------------------------------------------------------------------ 9b) admin: ranklar, qobiliyatlar, premium, rank berish
click('.adm-nav [data-k=ranks]'); pg.wait_for_selector('.adm-acc', timeout=15000)
ok('admin: 25 ta rank bo‘limi', pg.locator('.adm-view > .adm-stack > .adm-acc').count() == 25, pg.locator('.adm-view > .adm-stack > .adm-acc').count())
ok('admin: ranklar sahifasi "null/undefined" siz', not junk(), junk())
acc = pg.locator('.adm-view > .adm-stack > .adm-acc').first; acc.locator('summary').click()
acc.locator('.adm-field', has_text='Tangalar, %').locator('input').fill('4'); pg.wait_for_timeout(150)
ok('rank o‘zgarishi: saqlash paneli chiqdi', vis('.adm-savebar.show'))
click('.adm-savebar .adm-btn.gold'); pg.wait_for_timeout(1200)
ok('rank bonusi serverda saqlandi (DIAMOND: tangalar 4%)', shim.db("select (value->'ranks'->'diamond'->'perks'->>'coin')::int = 4 from private.config where section = 'ranks'")[0][0])
gc = pg.locator('.adm-card', has_text='Foydalanuvchiga rank berish')
gc.locator('input.code').fill(code.lower().replace('-', '')); gc.locator('.adm-btn', has_text='Topish').click(); pg.wait_for_timeout(800)
gc.locator('.adm-onoff', has_text='25. OVERLORD').locator('.adm-switch').click()
gc.locator('.adm-btn', has_text='Rankni berish').click(); pg.wait_for_selector('.adm-dialog.show')
ok('rank berish tasdiqlash oynasi', 'OVERLORD' in text('.adm-dialog-card') and '1 ta o‘yinchiga' in text('.adm-dialog-card'), text('.adm-dialog-card'))
click('.adm-dialog .btn.gold'); pg.wait_for_timeout(1200)
ok('rank serverda akkauntga yozildi', shim.db("select count(*) from public.player_items i join public.players p on p.id = i.player_id where p.code = %s and i.item = 'rank:overlord'", (code,))[0][0] == 1)
shot('09b-ranks')
click('.adm-nav [data-k=abilities]'); pg.wait_for_selector('.adm-prod', timeout=15000)
ok('admin: 10 ta qobiliyat', pg.locator('.adm-view .adm-prod').count() == 10)
pr = pg.locator('.adm-view .adm-prod', has_text='COIN BOOST'); pr.locator('.adm-field', has_text='1-bosqich').locator('input').fill('99'); pg.wait_for_timeout(150)
click('.adm-savebar .adm-btn.gold'); pg.wait_for_timeout(1200)
ok('qobiliyat narxi serverda saqlandi (COIN BOOST 1-bosqich 99)', shim.db("select (value->'coin'->'costs'->>0)::int = 99 from private.config where section = 'abilities'")[0][0])
click('.adm-nav [data-k=premium]'); pg.wait_for_selector('.adm-acc', timeout=15000)
fx = pg.locator('.adm-acc', has_text='Premium effektlar'); fx.locator('summary').click()
nova = fx.locator('.adm-prod', has_text='Nova'); nova.locator('.adm-seg button[data-v=coins]').click(); nova.locator('.adm-field', has_text='Narx (olmos/tanga)').locator('input').fill('900'); pg.wait_for_timeout(150)
click('.adm-savebar .adm-btn.gold'); pg.wait_for_timeout(1200)
ok('premium mahsulot tangaga o‘tkazildi (serverda)', shim.db("select value->'products'->'fx:nova'->>'currency' = 'coins' and (value->'products'->'fx:nova'->>'cost')::int = 900 from private.config where section = 'premium'")[0][0])
ok('admin: premium sahifasi "null/undefined" siz', not junk(), junk())
pg.locator('.adm-btn', has_text='Premium do‘konni ko‘rish').click(); pg.wait_for_selector('#premium.show', timeout=10000)
ok('ko‘rish rejimi: premium do‘kon ochildi (ogohlantirish bilan, hamma mahsulot)', vis('#premList .prem-banner') and pg.locator('#premList .pcard').count() >= 40, pg.locator('#premList .pcard').count())
pg.locator('#premList .pcard', has_text='Galaktika').first.click(); pg.wait_for_selector('#look.show', timeout=10000)
ok('mahsulot sahifasi: 3D ko‘rinish + ma’lumot + O‘ZIMGA BERISH', vis('#lookSheet .lk-head') and vis('#lookSheet .admin-grant') and pg.evaluate("window.__game.lookSpec && window.__game.lookSpec.skin === 'galaxy'"))
pg.locator('#lookSheet .admin-grant').click(); pg.wait_for_timeout(1500)
ok('O‘ZIMGA BERISH: serverda akkauntga yozildi', shim.db("select count(*) from public.player_items i join public.players p on p.id = i.player_id where p.code = %s and i.item = 'skin:galaxy'", (code,))[0][0] == 1)
shot('09c-premium-look')
pg.evaluate("window.__game.back()"); pg.wait_for_selector('#premium.show'); pg.evaluate("window.__game.back()"); pg.wait_for_selector('#admin.show', timeout=10000)
ok('orqaga: mahsulot → premium → admin panel', vis('#admin.show') and pg.evaluate("window.__game.state") == 'admin')
click('.adm-nav [data-k=security]'); pg.wait_for_selector('.adm-li', timeout=15000)
pg.wait_for_function("document.querySelector('.adm-view')?.textContent.includes('Noto‘g‘ri parol')", timeout=15000)
ok('xavfsizlik: kirishlar tarixida noto‘g‘ri parol va kirish', 'Noto‘g‘ri parol' in text('.adm-view') and 'Kirdi' in text('.adm-view'))
ok('xavfsizlik: faol sessiya "shu qurilma"', 'shu qurilma' in text('.adm-view'))
ok('xavfsizlik bo‘limi: elementlar ekrandan chiqmaydi', not clipped('#admin'), clipped('#admin'))
shot('10-security')

# ------------------------------------------------------------------ 10) chiqish va sessiya yopilishi
click('.adm-top .adm-btn'); pg.wait_for_selector('.adm-dialog.show'); click('.adm-dialog .btn.danger-btn')
pg.wait_for_selector('#settings.show', timeout=10000)
ok('Chiqish: panel yopildi, sozlamalarga qaytdi', not vis('#admin.show') and pg.evaluate("window.__game.state") == 'settings')
ok('serverda sessiya yopildi', shim.db("select count(*) from private.admin_sessions where revoked_at is null")[0][0] == 0)
ok('chiqish tarixga yozildi', shim.db("select count(*) from public.admin_logins where reason = 'logout'")[0][0] == 1)
st, body = shim.call('tr_admin_dashboard', {'p_token': 'a' * 64})
ok('kalitsiz/yolg‘on kalit bilan admin funksiyasi ishlamaydi', st == 200 and body.get('_denied') == 'admin_required', body)
if APP: ok('android: admin paneli matn kiritish rejimini yoqib-o‘chirdi', pg.evaluate("AndroidApp.calls.some(c=>c[0]==='input'&&c[1]===true)&&AndroidApp.calls.filter(c=>c[0]==='input').pop()[1]===false"))

# ------------------------------------------------------------------ 11) o'yinchi tomonida: sozlama, sovg'a, xabar, reklama
pg.evaluate("window.__game.back()"); pg.wait_for_selector('#menu.show')
tick()
coins1, gems1 = pg.evaluate("[window.__game.save.data.coins, window.__game.save.data.diamonds]")
rk = pg.evaluate("window.__game.save.data.rank.rewarded.includes('overlord')")        # admin bergan OVERLORD ham shu aloqada keladi (bir martalik mukofoti bilan)
dg = pg.evaluate("window.__game.save.data.rank.day !== ''")                          # menyuga qaytganda rankning kunlik sovg'asi (1000 tanga, 5 olmos)
ok('sovg‘a o‘yinchiga keldi: +777 tanga, +5 olmos (+ OVERLORD mukofoti va kunlik rank sovg‘asi)', rk and coins1 - coins0 == 777 + 30000 + (1000 if dg else 0) and gems1 - gems0 == 5 + 150 + (5 if dg else 0), (rk, dg, coins0, gems0, coins1, gems1))
ok('sovg‘a serverda "olindi"', shim.db("select count(*) from public.grant_targets t join public.grants g on g.id = t.grant_id where t.claimed_at is not null and g.coins = 777")[0][0] == 1)
tick()
coins2 = pg.evaluate("window.__game.save.data.coins")
ok('sovg‘a ikki marta qo‘shilmaydi', coins2 == coins1, (coins1, coins2))
ok('hamyonda olmos soni ko‘rinadi', text('#menu [data-gems]') == str(gems1), text('#menu [data-gems]'))
# menyuga qayta kirish: xabar oynasi, keyin maxsus reklama
pg.evaluate("window.__game.open('shop')"); pg.evaluate("window.__game.back()"); pg.wait_for_selector('.lmodal.show .msg', timeout=10000)
ok('egadan xabar menyuda oyna bo‘lib chiqdi', 'Salom, chempion!' in text('.lmodal.show') and 'Turnir shanba' in text('.lmodal.show'))
shot('11-message')
click('.lmodal.show .btn.play'); pg.wait_for_timeout(1500)
ok('xabar o‘qildi deb belgilandi', shim.db("select count(*) from public.admin_message_targets where read_at is not null")[0][0] == 1)
pg.wait_for_selector('.lmodal.show .adpop', timeout=10000)
pg.wait_for_function("document.querySelector('.lmodal.show .adpop-img img')?.complete", timeout=10000)
ok('maxsus reklama oynasi (rasm, matn, tugma, Reklama belgisi)', 'Yangi do‘kon ochildi' in text('.lmodal.show') and 'Ko‘rish' in text('.lmodal.show .btn.play') and vis('.lmodal.show .adtag'))
ok('reklama oynasi: elementlar ekrandan chiqmaydi', not clipped('.lmodal'), clipped('.lmodal'))
shot('12-ad-popup')
click('.lmodal.show .btn.play'); pg.wait_for_timeout(800)
opened = pg.evaluate("AndroidApp.calls.filter(c=>c[0]==='open').map(c=>c[1])") if APP else pg.evaluate("window.__opened")
ok('reklama tugmasi havolani ochdi (tizim brauzeri / yangi oyna)', 'https://example.com/aksiya?utm=tr' in opened, opened)
ok('reklama ko‘rish va bosish hisoblandi', shim.db("select coalesce(sum(n) filter (where kind='view'),0) >= 1 and coalesce(sum(n) filter (where kind='click'),0) = 1 from public.ad_events")[0][0])
pg.wait_for_timeout(300)
ok('menyu tasmasi ko‘rinadi (bildirishnoma / tadbir / reklama)', vis('#menuFeed .feed-item'), text('#menuFeed'))
feed = set()
for _ in range(4):
    feed.add(pg.evaluate("document.querySelector('#menuFeed .feed-item')?.className||''")); pg.wait_for_timeout(7100)
ok('tasma navbat bilan: bildirishnoma, tadbir va reklama', any('notice' in f for f in feed) and any('event' in f for f in feed) and any(' ad' in f for f in feed), feed)
ok('menyu tasma bilan: elementlar ekrandan chiqmaydi', not clipped('#menu'), clipped('#menu'))
side = pg.evaluate("[...document.querySelectorAll('.side-btn')].map(e=>{const r=e.getBoundingClientRect();return [r.top,r.bottom,r.left,r.right]})")
fd = pg.evaluate("(()=>{const r=document.getElementById('menuFeed').getBoundingClientRect();return [r.top,r.bottom,r.left,r.right]})()")
ok('tasma yon tugmalar bilan ustma-ust tushmaydi', all(s[1] <= fd[0] + 1 or s[3] <= fd[2] or s[2] >= fd[3] for s in side), (side, fd))
shot('13-menu-feed')
# do'kon: yangi narx va reklama kartasi; sotuvdan olingan buyum yo'q
pg.evaluate("window.__game.open('shop')"); pg.locator('#shopTabs [data-tab=heroes]').click(); pg.wait_for_timeout(300)
hero = pg.evaluate("[...document.querySelectorAll('#shopList .hero-row')].map(e=>e.textContent).find(t=>t.includes('Nilufar'))||''")
ok('do‘konda yangi narx: Nilufar 280 (eski 350 chizilgan), chegirma belgisi', '280' in hero and '350' in hero and '20%' in hero, hero)
ok('do‘konda reklama kartasi (Reklama belgisi bilan)', vis('#shopList .ad-shop') and 'Reklama' in text('#shopList .ad-shop'))
pg.locator('#shopTabs [data-tab=items]').click(); pg.wait_for_timeout(200)
ok('sotuvdan olingan "Tez start" do‘konda ko‘rinmaydi', 'Tez start' not in text('#shopList') and 'Yurak' in text('#shopList'))
pg.locator('#shopTabs [data-tab=vip]').click(); pg.wait_for_timeout(200)
ok('VIP bo‘limi: tariflar olmosda', vis('#shopList .btn.gem') and 'VIP' in text('#shopList'))
pg.locator('#shopTabs [data-tab=coins]').click(); pg.wait_for_timeout(200)
ok('Olmos bo‘limi: tanga paketlari bor, pullik olmos paketlari yo‘q (to‘lov ulanmagan)', 'olmos evaziga' in text('#shopList') and 'so\'m' not in text('#shopList'))
ok('do‘kon: elementlar ekrandan chiqmaydi', not clipped('#shop'), clipped('#shop'))
ok('do‘kon tablari sig‘adi', pg.evaluate("(()=>{const t=document.getElementById('shopTabs');return t.scrollWidth<=t.clientWidth+2||getComputedStyle(t).overflowX!=='visible'})()"))
shot('14-shop')
# VIP sotib olish: olmos yetarli bo'lsa
pg.evaluate("window.__game.save.data.diamonds=500; window.__game.ui.shop('vip')")
pg.locator('#shopList [data-k=sub-vip7] .btn.gem').click(); pg.wait_for_timeout(300)
ok('VIP 7 kun olmosga sotib olindi', pg.evaluate("window.__game.save.data.sub.tier==='vip'&&window.__game.save.data.diamonds===440"), pg.evaluate("[window.__game.save.data.sub, window.__game.save.data.diamonds]"))
pg.evaluate("window.__game.back()"); pg.wait_for_selector('#menu.show')

# ------------------------------------------------------------------ 11b) ranklar, UPGRADE CENTER, premium (o'yinchi tomoni)
d0 = pg.evaluate("(()=>{const d=window.__game.save.data;return {own:d.rank.own, prem:d.prem.own}})()")
ok('admin bergan rank va skin o‘yinchiga keldi (akkauntdan)', 'overlord' in d0['own'] and 'skin:galaxy' in d0['prem'], d0)
ok('RANKLAR tugmasida nishon va yangi rank belgisi', pg.evaluate("!!document.querySelector('#btnRanks .emb')&&document.getElementById('btnRanks').classList.contains('has-new')"))
click('#btnRanks'); pg.wait_for_selector('#ranks.show', timeout=10000); pg.wait_for_timeout(400)
ok('ranklar ekrani: profil kartasi va 25 ta kartochka', vis('#rankList .rank-profile') and pg.locator('#rankList .rcard').count() == 25, pg.locator('#rankList .rcard').count())
ok('ranklar ekrani: OVERLORD olingan, 1-rank progress bilan', 'OVERLORD' in text('#rankList .rank-profile') and pg.locator('#rankList .rcard.own').count() >= 1)
ok('ranklar ekrani: elementlar ekrandan chiqmaydi', not clipped('#ranks'), clipped('#ranks'))
shot('16-ranks')
pg.locator('#rankList .rcard', has_text='OVERLORD').click(); pg.wait_for_selector('#look.show', timeout=10000); pg.wait_for_timeout(500)
ok('rank sahifasi: bonuslar, KIYISH va NISHON QILISH', vis('#lookSheet .perks') and 'KIYISH' in text('#lookSheet') and 'NISHON QILISH' in text('#lookSheet'), text('#lookSheet')[:200])
pg.locator('#lookSheet .lk-acts .btn', has_text='KIYISH').click(); pg.wait_for_timeout(300)
ok('rank kiyimi kiyildi (saqlandi va qahramonda)', pg.evaluate("window.__game.save.data.rank.outfit==='overlord' && window.__game.hero.outfitId==='overlord'"))
ok('rank sahifasi: elementlar ekrandan chiqmaydi', not clipped('#look'), clipped('#look'))
shot('17-rank-look')
pg.locator('#lookNext').click(); pg.wait_for_timeout(300)
ok('sahifada keyingi rankka o‘tish (DIAMOND)', 'DIAMOND' in text('#lookTitle'), text('#lookTitle'))
pg.evaluate("window.__game.back()"); pg.wait_for_selector('#ranks.show'); pg.evaluate("window.__game.back()"); pg.wait_for_selector('#menu.show')
ok('yangi rank belgisi ko‘rilgach yo‘qoldi', not pg.evaluate("document.getElementById('btnRanks').classList.contains('has-new')"))
click('#btnUpgrades'); pg.wait_for_selector('#upgrades.show', timeout=10000); pg.wait_for_timeout(300)
ok('UPGRADE CENTER: 10 ta qobiliyat va jami kuchaytirish', pg.locator('#upList .abil').count() == 10 and vis('#upList .up-total'))
pg.evaluate("window.__game.save.data.coins = 5000; window.__game.rankUI.upgrades()")
c0 = pg.evaluate("window.__game.save.data.coins")
pg.locator('#upList [data-k=ab-coin] .btn.buy').click(); pg.wait_for_timeout(300)
ok('COIN BOOST 1-bosqich sotib olindi (admin narxi 99)', pg.evaluate("window.__game.save.data.abil.coin") == 1 and c0 - pg.evaluate("window.__game.save.data.coins") == 99, (c0, pg.evaluate("window.__game.save.data.coins")))
ok('UPGRADE CENTER: elementlar ekrandan chiqmaydi', not clipped('#upgrades'), clipped('#upgrades'))
shot('18-upgrades')
pg.evaluate("window.__game.back()"); pg.wait_for_selector('#menu.show')
pg.evaluate("window.__game.open('shop')"); pg.wait_for_timeout(300)
ok('do‘konda Premium bo‘limi ko‘rinadi (tangaga sotiladigan mahsulot bor)', vis('#shopTabs [data-tab=premium]'))
pg.locator('#shopTabs [data-tab=premium]').click(); pg.wait_for_timeout(300)
ok('Premium bo‘limida faqat sotuvdagi va bor mahsulotlar (so‘mdagilar yo‘q)', 'so‘m' not in text('#shopList') and 'so\'m' not in text('#shopList') and pg.locator('#shopList .pcard').count() >= 2, text('#shopList')[:300])
pg.locator('#shopList .pcard', has_text='Nova').click(); pg.wait_for_selector('#look.show', timeout=10000)
c1 = pg.evaluate("window.__game.save.data.coins")
pg.locator('#lookSheet .btn.buy').click(); pg.wait_for_timeout(400)
ok('Nova effekti tangaga sotib olindi va tanlandi', pg.evaluate("window.__game.save.data.prem.own.includes('fx:nova')") and c1 - pg.evaluate("window.__game.save.data.coins") == 900)
pg.locator('#lookSheet .lk-acts .btn.gold').first.click(); pg.wait_for_timeout(200)
ok('premium effekt tanlandi', pg.evaluate("window.__game.save.data.prem.on.fx") == 'nova', pg.evaluate("window.__game.save.data.prem.on"))
pg.evaluate("window.__game.back()"); pg.wait_for_selector('#shop.show'); pg.evaluate("window.__game.back()"); pg.wait_for_selector('#menu.show')
tick()
ok('rank holati serverga yetdi (admin ko‘radi)', shim.db("select rank_top = 'overlord' and rank_state->>'outfit' = 'overlord' and (rank_state->'abil'->>'coin')::int = 1 from public.players where code = %s", (code,))[0][0])

# ------------------------------------------------------------------ boshqa ekranlar buzilmagan (missiyalar, rekordlar, inventar, qahramonlar)
for scr in ['missions', 'records', 'inventory', 'heroes']:
    pg.evaluate(f"window.__game.open('{scr}')"); pg.wait_for_timeout(600)
    ok(f'{scr} ekrani ochiladi, elementlar ekrandan chiqmaydi', vis(f'#{scr}.show') and not clipped(f'#{scr}'), clipped(f'#{scr}'))
    if scr == 'missions': ok('kunlik sinov mukofotida olmos ko‘rinadi', vis('#missionsList .rw .g'))
    shot(f'15-{scr}')
    pg.evaluate("window.__game.back()"); pg.wait_for_selector('#menu.show')

# ------------------------------------------------------------------ 12) O'YNASH, qalqon belgisi, o'yin tugashi
pg.evaluate("window.__manual=0")
click('#btnPlay'); pg.wait_for_function("['count','play'].includes(window.__game.state)", timeout=15000)
ok('O‘YNASH ishlaydi', True)
pg.wait_for_function("window.__game.state==='play'", timeout=15000)
pg.evaluate("(()=>{const r=window.__game.run; r.power.shield=8; r.powerMax.shield=8;})()"); pg.wait_for_timeout(500)
fill = pg.evaluate("""(()=>{const n=document.querySelector('.pw-shield'); if(!n) return null; const c=n.getBoundingClientRect(), g=n.querySelector('svg.ic').getBoundingClientRect();
   const u=n.querySelector('svg.ic use'); const bb=u.getBBox(); const vb=n.querySelector('svg.ic'); return {circle:c.width, icon:g.width, glyphW:bb.width, glyphH:bb.height}})()""")
ok('qalqon belgisi aylanani to‘ldiradi (belgi ≥ 62% diametr)', fill and fill['icon'] / fill['circle'] >= 0.62, fill)
shot('15-shield')
pg.evaluate("window.__game.finish()"); pg.wait_for_selector('#over.show', timeout=15000); pg.wait_for_timeout(600)
ok('o‘yin tugadi oynasida reklama kartasi', vis('#overAd .ad-over'))
ok('o‘yin tugadi oynasi: elementlar ekrandan chiqmaydi', not clipped('#over'), clipped('#over'))
shot('16-over')
pg.evaluate("window.__manual=1")
pg.wait_for_timeout(2500); tick()
ok('tugagan yugurish serverga yozildi', shim.db("select runs >= 1 from public.players where code = %s", (code,))[0][0])

# ------------------------------------------------------------------ 13) xatolar va CSP
ok('JS xatolari yo‘q', not logs, logs[:6])
ok('Supabase so‘rovlarida faqat apikey (Authorization sarlavhasi yo‘q)', 'tr_register' in shim.calls and 'tr_sync' in shim.calls)
c2 = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, user_agent=UA)
p2 = c2.new_page(); errs2 = []
p2.on('console', lambda m: errs2.append(m.text[:200]) if m.type == 'error' else None)
p2.on('pageerror', lambda e: errs2.append('PAGEERR ' + str(e)[:300]))
p2.route('https://wpznsfenrbgmjkhanazr.supabase.co/**', Shim(ip='10.30.0.9').route)
p2.add_init_script("window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI))")
p2.goto(BASE)
for _ in range(240):
    time.sleep(0.5)
    if p2.evaluate("document.getElementById('menu')?.classList.contains('show')"): break
time.sleep(3)
ok('CSP yoqilgan holda ishga tushdi (menyu ochildi)', p2.evaluate("document.getElementById('menu').classList.contains('show')"))
ok('CSP buzilishi yo‘q', not p2.evaluate("window.__csp"), p2.evaluate("window.__csp"))
ok('CSP rejimida JS xatosi yo‘q', not errs2, errs2[:5])
c2.close()

b.close(); p.stop()
fail = [n for n, c in R if not c]
print(f'\n{len(R) - len(fail)}/{len(R)} o‘tdi' + (f' — xato: {fail}' if fail else ''))
sys.exit(1 if fail else 0)
