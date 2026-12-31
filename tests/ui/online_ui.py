# MINFIK online bo'limi interfeys sinovi (soxta Supabase moduli bilan): avtomatik mehmon, takrorlanmas/band taxallus,
# do'stlar, Player ID ko'rinmasligi, qo'ng'iroq oynasi, Google bilan bog'lash, barcha qurilmalardan chiqish, ega paneli MFA
# darvozasi, xavfsizlik bo'limi, realtime sinovi, zaxira, CSP buzilishi yo'qligi, 3 til, Android rejimi.
import os, sys, re, time
HERE=os.path.dirname(os.path.abspath(__file__))
CHROME=os.environ.get('CHROME', '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
BASE=os.environ.get('BASE', 'http://localhost:8080/')
from playwright.sync_api import sync_playwright
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-sync','--no-first-run',
      '--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']
UA='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
FAKE=open(os.path.join(HERE, 'fake-supabase.mjs')).read()
OUT=os.path.join(os.environ.get('OUT_DIR', '/tmp'), 'tr-ui')
W,H=int(sys.argv[1]) if len(sys.argv)>1 else 412, int(sys.argv[2]) if len(sys.argv)>2 else 892
APP=len(sys.argv)>3 and sys.argv[3]=='app'
results=[]
def ok(name, cond, extra=''):
    results.append((name, bool(cond), extra)); print(('OK   ' if cond else 'FAIL ')+name+(' — '+str(extra) if extra and not cond else ''), flush=True)

p=sync_playwright().start(); b=p.chromium.launch(executable_path=CHROME, args=ARGS)
# asosiy oqim: Playwright yordamchilari (wait_for_function) sahifa ichida eval ishlatadi — CSP ni chetlab o'tadi; CSP alohida, oxirida tekshiriladi
ctx=b.new_context(viewport={'width':W,'height':H}, has_touch=True, is_mobile=True, device_scale_factor=1, user_agent=UA+(' ToshkentRunnerApp/1.9.0' if APP else ''), bypass_csp=True)
ctx.grant_permissions(['microphone'])
pg=ctx.new_page(); logs=[]
pg.on('console', lambda m: logs.append(m.type+': '+m.text[:300]) if m.type in ('error','warning') and 'GPU stall' not in m.text else None)
pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:500]))
pg.route('**/vendor/supabase/supabase.mjs', lambda r: r.fulfill(status=200, headers={'content-type':'text/javascript; charset=utf-8'}, body=FAKE))
def route_supa(r):
    u=r.request.url
    if '/auth/v1/settings' in u: r.fulfill(status=200, headers={'content-type':'application/json','access-control-allow-origin':'*'}, body='{"external":{"google":true}}')
    else: r.fulfill(status=204, headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'}, body='')
pg.route('https://wpznsfenrbgmjkhanazr.supabase.co/**', route_supa)
pg.add_init_script("window.__fakeAdmin=false")
pg.add_init_script("window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI))")
if APP:
    pg.add_init_script("""window.AndroidApp={calls:[],openExternal(u){this.calls.push(['open',u])},setPushDevice(i,s,u,k){this.calls.push(['push',i])},clearPushDevice(){this.calls.push(['clear'])},
      info(){return JSON.stringify({notif:'default',sdk:34,version:'1.9.0'})},requestNotifPermission(){this.calls.push(['perm']);setTimeout(()=>window.__androidNotifPerm&&window.__androidNotifPerm(true),50)},
      takePendingAuth(){return ''},peekAuth(){return false},takePendingOpen(){return ''},setChatMode(v){this.calls.push(['chat',v])},setCallMode(on,sp){this.calls.push(['callmode',on,sp])},
      secureGet(k){this.calls.push(['sget',k]);return this.store[k]??null},secureSet(k,v){this.calls.push(['sset',k]);this.store[k]=v;sessionStorage.setItem('__sec',JSON.stringify(this.store));return true},
      secureRemove(k){delete this.store[k];sessionStorage.setItem('__sec',JSON.stringify(this.store))}};AndroidApp.store=JSON.parse(sessionStorage.getItem('__sec')||'{}');""")
pg.goto(BASE+'?debug')
pg.wait_for_function("window.__game&&window.__game.state==='menu'", timeout=120000)
pg.evaluate('window.__manual=1')
junk=[]
def shot(n):
    pg.wait_for_timeout(250); pg.screenshot(path=f'{OUT}-{W}x{H}{"-app" if APP else ""}-{n}.png')
    bad=pg.evaluate(r"[...document.querySelectorAll('body *')].flatMap(e=>[...e.childNodes]).filter(n=>n.nodeType===3&&/^\s*(null|undefined|NaN|\[object Object\])\s*$/.test(n.textContent)).map(n=>n.parentElement.className+': '+n.textContent)")
    if bad: junk.append((n, bad[:3]))
def vis(sel): return pg.evaluate("(s)=>{const e=document.querySelector(s); if(!e) return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'}", sel)
def click(sel): pg.locator(sel).first.click(timeout=8000)
def text(sel): return pg.evaluate("(s)=>document.querySelector(s)?.textContent||''", sel)
def fake(js): return pg.evaluate(f"()=>{{const F=window.__fake; return {js};}}")
CODE=re.compile(r'\bTR[0-9A-Z]{6}\b')
pg.wait_for_function("window.__game.onlineUI", timeout=15000)

# 1) avtomatik mehmon: CHAT bosilganda kirish oynasisiz mehmon akkaunt va profil sozlash
click('#btnChat'); pg.wait_for_selector('#online.show', timeout=8000)
pg.wait_for_function("window.__fake", timeout=15000); fake("(F.admin=false, 1)")
pg.wait_for_selector('.on-form', timeout=15000)
ok('Google’siz avtomatik mehmon akkaunt (kirish oynasi chiqmadi)', fake("F.calls.some(c=>c[0]==='anon')") and not vis('.lg-google'))
if APP: ok('android: sessiya shifrlangan xotirada (Keystore)', pg.evaluate("AndroidApp.calls.some(c=>c[0]==='sset'&&c[1]==='tr-auth')") and pg.evaluate("!localStorage.getItem('tr-auth')"))
pg.fill('.on-form input', 'M1NF1K'); click('.opt[data-k="18p"]'); click('.on-form .btn.play'); pg.wait_for_timeout(500)
ok('egasining nomi (M1NF1K) band', 'olib bo' in text('.on-form .on-err') or 'reserved' in text('.on-form .on-err'), text('.on-form .on-err'))
pg.fill('.on-form input', 'Ali'); click('.on-form .btn.play'); pg.wait_for_timeout(500)
ok('takroriy taxallus (Ali) band', 'band' in text('.on-form .on-err'), text('.on-form .on-err'))
pg.fill('.on-form input', 'Bek_2026'); click('.on-form .btn.play')
pg.wait_for_selector('.on-tabs', timeout=10000)
ok('mehmon: asosiy bo\'lim, ega tugmasi yo\'q', pg.evaluate("document.querySelectorAll('.on-tabs button').length")==3 and not vis('#onAct .gold'))
shot('01-home-guest')

# 7-yakuniy tekshiruv: o'yin yopilib qayta ochilganda akkaunt saqlanadi (yangi mehmon yaratilmaydi, sozlash qayta so'ralmaydi)
uid1=pg.evaluate("window.__game.onlineUI.o.uid")
pg.reload(); pg.wait_for_function("window.__game&&window.__game.state==='menu'&&window.__game.onlineUI", timeout=120000); pg.evaluate('window.__manual=1')
pg.wait_for_function("window.__game.onlineUI.o.state==='ready'", timeout=20000)
uid2=pg.evaluate("window.__game.onlineUI.o.uid")
click('#btnChat'); pg.wait_for_selector('.on-tabs', timeout=10000)
ok('qayta ochilganda: o\'sha akkaunt, yangi mehmon yaratilmadi, sozlash so\'ralmadi', uid1 and uid1==uid2 and not fake("F.calls.some(c=>c[0]==='anon')") and not vis('.on-form'), (uid1, uid2))
if APP: ok('android: qayta ochilganda sessiya Keystore\'dan o\'qildi', pg.evaluate("AndroidApp.calls.some(c=>c[0]==='sget'&&c[1]==='tr-auth')") and pg.evaluate("!localStorage.getItem('tr-auth')"))

# 2) do'stlar: kelgan so'rov, qabul qilish; nishon
ok('do\'stlar bo\'limi nishoni (1 so\'rov)', pg.evaluate("(()=>{const b=document.querySelector('.on-seg [data-k=friends] .cnt');return b&&!b.hidden&&b.textContent==='1'})()"))
click('.on-seg [data-k=friends]'); pg.wait_for_selector('.crow.frq', timeout=5000)
ok('kelgan do\'stlik so\'rovi: Zarina', 'Zarina' in text('.crow.frq'))
pg.locator('.crow.frq .btn.gold').first.click(); pg.wait_for_timeout(600)
ok('so\'rov qabul qilindi → do\'stlar ro\'yxatida', fake("F.friends['33333333-3333-4333-8333-333333333333']")=='friends' and 'Zarina' in text('#onBody'))
shot('02-friends')
click('.on-seg [data-k=chats]'); pg.wait_for_timeout(300)

# 3) qidiruv: faqat taxallus, kod ko'rinmaydi, do'st qo'shish
pg.fill('.on-searchbar input', 'al'); pg.wait_for_timeout(900)
ok('qidiruv natijasi: Ali, kod yo\'q', 'Ali' in text('#onBody') and not CODE.search(text('#onBody')), text('#onBody')[:200])
pg.locator('#onBody .crow .btn.round').first.click(); pg.wait_for_timeout(600)
ok('qidiruvdan do\'stlik so\'rovi yuborildi', fake("F.friends['22222222-2222-4222-8222-222222222222']")=='outgoing')
pg.locator('#onBody .crow', has_text='Ali').first.click(); pg.wait_for_selector('.on-sheet.pc', timeout=5000)
ok('o\'yinchi kartasi: kod va email yo\'q, do\'stlik holati', not CODE.search(text('.on-sheet.pc')) and '@' not in text('.on-sheet.pc') and vis('.on-sheet.pc .fr'))
shot('03-card')
pg.locator('.on-sheet.pc .sh-item.cancel').click(); pg.wait_for_timeout(300)
pg.fill('.on-searchbar input', ''); pg.wait_for_timeout(300)

# 4) suhbat va ovozli qo'ng'iroq (chiquvchi): oyna, jiringlash, tugatish
pg.locator('.crow', has_text='Ali').first.click(); pg.wait_for_selector('.conv .msg', timeout=8000)
ok('suhbatda qo\'ng\'iroq tugmasi', vis('#onAct .call'))
click('#onAct .call'); pg.wait_for_selector('.call-ov', timeout=8000)
pg.wait_for_timeout(900)
ok('qo\'ng\'iroq oynasi: jiringlamoqda', 'Jiringlamoqda' in text('.call-ov') or 'Ringing' in text('.call-ov'), text('.call-ov'))
ok('qo\'ng\'iroq serverda boshlandi', fake("F.calls.some(c=>c[0]==='call_start')"))
shot('04-call-out')
pg.locator('.call-ov .cl-b.no').click(); pg.wait_for_timeout(500)
ok('tugatildi: oyna yopildi, call_end', not vis('.call-ov') and fake("F.calls.some(c=>c[0]==='call_end')"))
# kiruvchi qo'ng'iroq
pg.evaluate("""()=>{const F=window.__fake;const id='eeeeeeee-eeee-4eee-8eee-000000009999';F.callRows[id]={id,conversation_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',caller:'22222222-2222-4222-8222-222222222222',callee:'11111111-1111-4111-8111-111111111111',status:'ringing',created_at:new Date().toISOString()};
  for(const l of F.listeners) if(l.table==='calls'&&(l.event==='INSERT'||l.event==='*')) l.cb({new:F.callRows[id]});}""")
pg.wait_for_selector('.call-ov', timeout=5000)
ok('kiruvchi qo\'ng\'iroq oynasi: Ali, javob/rad', 'Ali' in text('.call-ov') and vis('.call-ov .cl-b.yes') and vis('.call-ov .cl-b.no'))
shot('05-call-in')
pg.locator('.call-ov .cl-b.no').click(); pg.wait_for_timeout(500)
ok('rad etildi', not vis('.call-ov') and fake("F.callRows['eeeeeeee-eeee-4eee-8eee-000000009999'].status")=='declined')
click('#onBack'); pg.wait_for_timeout(400)

# 5) profil: mehmon kartasi, kod yo'q, Google bilan bog'lash
pg.locator('.on-tabs button').nth(2).click(); pg.wait_for_selector('.pcard', timeout=5000)
ok('profil: mehmon akkaunt va bog\'lash kartasi, kod yo\'q', vis('.guest-card') and not CODE.search(text('#onBody')) and 'Mehmon' in text('.pcard'))
ok('profil: "Faqat do\'stlar" sozlamasi', "do‘stlar" in text('#onBody .seg') or "Friends" in text('#onBody .seg'))
shot('06-profile-guest')
click('.guest-card .btn')
if APP:
    pg.wait_for_function("AndroidApp.calls.some(c=>c[0]==='open'&&c[1].includes('link=1'))", timeout=6000)
    ok('android: bog\'lash tashqi brauzerda, qaytish ilovaga', fake("F.calls.find(c=>c[0]==='link')[1]")=='uz.toshkentrunner.game://auth')
    pg.evaluate("""()=>{const F=window.__fake;}""")
else:
    pg.wait_for_timeout(900)
    ok('Google bilan bog\'landi: mehmon kartasi yo\'qoldi, Gmail qatori va xabar chiqdi', not vis('.guest-card') and '@gmail.com' in text('.pcard') and 'bog‘landi' in text('#onToast, .on-toast, body'))
    shot('07-profile-linked')
    # barcha qurilmalardan chiqish → kirish oynasi (avtomatik mehmon qayta yaratilmaydi)
    anon_before=fake("F.calls.filter(c=>c[0]==='anon').length")
    pg.locator('#onBody .btn.wide', has_text='BARCHA').click(); pg.wait_for_selector('.on-dialog', timeout=4000)
    pg.locator('.on-dialog .btn.danger-btn').click(); pg.wait_for_selector('.lg-google', timeout=8000)
    ok('barcha qurilmalardan chiqish (global)', fake("F.calls.some(c=>c[0]==='signOut'&&c[1]==='global')"))
    ok('kirish oynasi: Google va mehmon tugmalari, avtomatik mehmon yo\'q', vis('.lg-google') and vis('.lg-guest') and fake("F.calls.filter(c=>c[0]==='anon').length")==anon_before)
    shot('08-login')
    # ega sifatida Google bilan kirish
    fake("(F.admin=true, F.setupDone=true, 1)")
    click('.lg-google'); pg.wait_for_selector('.on-tabs', timeout=10000)
    ok('ega: toj tugmasi', vis('#onAct .gold'))
    pg.locator('#onAct .gold').click(); pg.wait_for_selector('#onBody .card', timeout=8000)
    ok('MINFIK OWNER PANEL sarlavhasi', 'MINFIK OWNER PANEL' in text('#onTitle'))
    ok('MFA yoqilmagan: panel o\'rniga himoyani yoqish', 'HIMOYANI YOQISH' in text('#onBody') and not vis('.kpis'))
    shot('09-mfa-start')
    pg.locator('#onBody .btn.gold', has_text='HIMOYANI').click(); pg.wait_for_selector('.mfa-qr', timeout=5000)
    ok('MFA: QR kod va kalit', vis('.mfa-qr') and 'JBSWY3DPEHPK3PXP' in text('#onBody'))
    pg.fill('.mfa-code', '000000'); pg.locator('#onBody .btn.gold', has_text='TASDIQLASH').click(); pg.wait_for_timeout(500)
    ok('MFA: noto\'g\'ri kod rad etildi', 'noto' in text('#onBody .on-err') and not vis('.kpis'))
    shot('10-mfa-qr')
    pg.fill('.mfa-code', '123456'); pg.locator('#onBody .btn.gold', has_text='TASDIQLASH').click(); pg.wait_for_selector('.kpis', timeout=8000)
    ok('MFA tasdiqlandi → statistika (mehmonlar, qo\'ng\'iroqlar, xavfsizlik)', 'Mehmon akkauntlar' in text('#onBody') and 'Rad etilgan ega urinishlari' in text('#onBody'))
    shot('11-admin-stats')
    pg.locator('.adm-tabs button', has_text='Xavfsizlik').click(); pg.wait_for_selector('.crow.sess', timeout=8000)
    ok('xavfsizlik: hodisalar, jurnal, sessiyalar', 'ruxsatsiz urinish' in text('#onBody') and 'taqlid' in text('#onBody') and pg.evaluate("document.querySelectorAll('.crow.sess').length")==2)
    pg.locator('.crow.sess .btn.danger-btn').first.click(); pg.wait_for_selector('.on-dialog', timeout=4000); pg.locator('.on-dialog .btn.danger-btn').click(); pg.wait_for_timeout(600)
    ok('boshqa qurilma sessiyasi bekor qilindi', fake("F.calls.some(c=>c[0]==='admin_session_revoke')"))
    shot('12-admin-security')
    pg.locator('.adm-tabs button', has_text='Tizim').click(); pg.wait_for_selector('.crow.bk', timeout=8000); pg.wait_for_timeout(900)
    ok('tizim: realtime kanal sinovi ishladi', 'ishlayapti' in text('#onBody'), text('#onBody')[:120])
    ok('tizim: TURN formasi va zaxiralar', vis('#onBody input[type=password]') and pg.evaluate("document.querySelectorAll('.crow.bk').length")>=1)
    pg.locator('#onBody .btn.gold', has_text='Hozir zaxira').click(); pg.wait_for_timeout(700)
    ok('zaxira olindi', fake("F.calls.some(c=>c[0]==='admin_backup_create')") and pg.evaluate("document.querySelectorAll('.crow.bk').length")>=2)
    shot('13-admin-system')
    fake("(F.aal='aal1', 1)")   # MFA eskirdi (server mfa_required qaytaradi)
    pg.locator('.adm-tabs button', has_text='O‘yinchilar').click(); pg.wait_for_timeout(1200)
    ok('server MFA rad etsa — kod qayta so\'raladi', 'TASDIQLASH' in text('#onBody') and vis('.mfa-code'))
    click('#onBack'); pg.wait_for_timeout(300)

# 6) tillar: yangi matnlar xom kalitsiz
for lang in ('en', 'ru'):
    pg.evaluate(f"window.__game.save.data.settings.lang='{lang}'; window.__setLang && window.__setLang('{lang}')")
pg.wait_for_timeout(300)
raw=pg.evaluate("[...document.querySelectorAll('#online *')].map(e=>e.childNodes).flatMap(n=>[...n]).filter(n=>n.nodeType===3).map(n=>n.textContent).filter(t=>/\\b(fr|nf|call|pf|lg|lnk|gst)[A-Z][A-Za-z]+\\b/.test(t))")
ok('xom matn kalitlari yo\'q', not raw, raw[:5])

# CSP: alohida kontekstda (chetlab o'tilmagan) — o'yin yuklanadi, chat ochiladi, suhbat va profil ko'riladi
c2=b.new_context(viewport={'width':W,'height':H}, has_touch=True, is_mobile=True, user_agent=UA); q=c2.new_page(); qlogs=[]
q.on('console', lambda m: qlogs.append(m.text[:200]) if m.type=='error' else None); q.on('pageerror', lambda e: qlogs.append('PAGEERR '+str(e)[:300]))
q.route('**/vendor/supabase/supabase.mjs', lambda r: r.fulfill(status=200, headers={'content-type':'text/javascript; charset=utf-8'}, body=FAKE))
q.route('https://wpznsfenrbgmjkhanazr.supabase.co/**', route_supa)
q.add_init_script("window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI))")
q.goto(BASE+'?debug')
def until(js, t=60):
    end=time.time()+t
    while time.time()<end:
        if q.evaluate(js): return True
        time.sleep(0.3)
    return False
until("!!(window.__game&&window.__game.state==='menu'&&window.__game.onlineUI)", 120)
q.locator('#btnChat').click(); q.wait_for_selector('.on-form,.on-tabs', timeout=15000)
q.locator('.on-form input').fill('Csp_Test'); q.locator('.opt[data-k="18p"]').click(); q.locator('.on-form .btn.play').click(); q.wait_for_selector('.on-tabs', timeout=10000)
q.locator('.crow', has_text='Ali').first.click(); q.wait_for_selector('.conv .msg', timeout=8000); q.wait_for_timeout(800)
csp=q.evaluate("window.__csp")
ok('CSP yoqilgan holda: o\'yin, chat va suhbat ishlaydi, buzilish yo\'q', len(csp)==0 and q.evaluate("document.querySelectorAll('.conv .msg').length")>=3, csp)
ok('CSP: meta teg mavjud', q.evaluate("!!document.querySelector('meta[http-equiv=Content-Security-Policy]')"))
ok('CSP kontekstida konsol xatosi yo\'q', not [l for l in qlogs if 'Failed to load resource' not in l], qlogs[:3])
# CSP: o'yinning o'zi (yugurish, modellar, ovozlar, viloyatlar) ham buzilishsiz ishlaydi
q.goto(BASE+'?debug'); until("!!(window.__game&&window.__game.state==='menu')", 120)
q.locator('#btnPlay').click(); time.sleep(12)
st=q.evaluate("window.__game.state"); csp2=q.evaluate("window.__csp")
ok('CSP yoqilgan holda o\'yin yuguradi (holat: play), buzilish yo\'q', st in ('play','over','dead','revive') and not csp2, (st, csp2[:5]))
c2.close()
bad=[l for l in logs if 'PAGEERR' in l or ('error' in l and 'net::' not in l and 'Failed to load resource' not in l)]
ok('konsolda xato yo\'q', not bad, bad[:4])
ok('ekranlarda "null/undefined" matni yo\'q', not junk, junk)
print({'pass': sum(1 for r in results if r[1]), 'fail': [r[0] for r in results if not r[1]]})
b.close(); p.stop()
