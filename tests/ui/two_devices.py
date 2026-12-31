# Ikki "qurilma" sinovi: bitta brauzerda ikki sahifa (A — mehmon Bek, B — Ali). Soxta server sahifalar orasida realtime
# hodisalarini (xabar, o'qildi, taxallus, qo'ng'iroq, signal) BroadcastChannel orqali uzatadi. Qo'ng'iroq — HAQIQIY WebRTC
# (Chrome'ning soxta mikrofoni bilan): ulanish, ovoz oqimi, taymer, tugatish.
import os, sys, re, time
HERE=os.path.dirname(os.path.abspath(__file__))
CHROME=os.environ.get('CHROME', '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
BASE=os.environ.get('BASE', 'http://localhost:8080/')
from playwright.sync_api import sync_playwright
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-sync','--no-first-run',
      '--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--disable-features=WebRtcHideLocalIpsWithMdns']
UA='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
FAKE=open(os.path.join(HERE, 'fake-supabase.mjs')).read()
OUT=os.path.join(os.environ.get('OUT_DIR', '/tmp'), 'tr-2dev')
results=[]
def ok(name, cond, extra=''):
    results.append((name, bool(cond), extra)); print(('OK   ' if cond else 'FAIL ')+name+(' — '+str(extra) if extra and not cond else ''), flush=True)
p=sync_playwright().start(); b=p.chromium.launch(executable_path=CHROME, args=ARGS)
ctx=b.new_context(viewport={'width':412,'height':892}, has_touch=True, is_mobile=True, user_agent=UA, bypass_csp=True)
ctx.grant_permissions(['microphone'])
ctx.add_init_script("window.__fakeAdmin=false")
logs={'A':[], 'B':[]}
def route_supa(r):
    u=r.request.url
    if '/auth/v1/settings' in u: r.fulfill(status=200, headers={'content-type':'application/json','access-control-allow-origin':'*'}, body='{"external":{"google":true}}')
    else: r.fulfill(status=204, headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'}, body='')
ctx.route('**/vendor/supabase/supabase.mjs', lambda r: r.fulfill(status=200, headers={'content-type':'text/javascript; charset=utf-8'}, body=FAKE))
ctx.route('https://wpznsfenrbgmjkhanazr.supabase.co/**', route_supa)
def page(tag, q):
    pg=ctx.new_page()
    pg.on('console', lambda m: logs[tag].append(m.type+': '+m.text[:300]) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs[tag].append('PAGEERR '+str(e)[:400]))
    pg.goto(BASE+q)
    pg.wait_for_function("window.__game&&window.__game.state==='menu'&&window.__game.onlineUI", timeout=120000); pg.evaluate('window.__manual=1')
    return pg
A=page('A','?debug'); B=page('B','?debug&as=ali')
def t(pg, sel): return pg.evaluate("(s)=>document.querySelector(s)?.textContent||''", sel)
def vis(pg, sel): return pg.evaluate("(s)=>{const e=document.querySelector(s); if(!e) return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0}", sel)
def until(pg, js, sec=10):
    end=time.time()+sec
    while time.time()<end:
        try:
            if pg.evaluate(js): return True
        except Exception: pass
        time.sleep(0.2)
    return False

# A: mehmon sifatida kiradi va taxallus tanlaydi; B: Ali (Google)
A.locator('#btnChat').click(); A.wait_for_selector('.on-form', timeout=15000)
A.fill('.on-form input', 'Bek_2026'); A.locator('.opt[data-k="18p"]').click(); A.locator('.on-form .btn.play').click(); A.wait_for_selector('.on-tabs', timeout=10000)
B.locator('#btnChat').click(); B.wait_for_selector('.on-tabs', timeout=15000)
ok('ikki qurilma: A (mehmon) va B (Ali) kirdi', A.evaluate("window.__game.onlineUI.o.guest") and not B.evaluate("window.__game.onlineUI.o.guest"))
A.locator('.crow:has(:text-is("Ali"))').first.click(); A.wait_for_selector('.conv .msg', timeout=8000)
B.locator('.crow:has(:text-is("Yuguruvchi0420"))').first.click(); B.wait_for_selector('.conv .msg', timeout=8000)

# 1) realtime xabar A → B va B → A
n0=B.evaluate("document.querySelectorAll('.conv .msg').length")
A.fill('.cv-input', 'Salom Ali! Bu ikki qurilma sinovi'); A.locator('.cv-send:not([hidden])').first.click()
got=until(B, "[...document.querySelectorAll('.conv .msg')].some(m=>m.textContent.includes('ikki qurilma sinovi'))", 6)
ok('A yuborgan xabar B ekranida darhol paydo bo\'ldi', got)
B.fill('.cv-input', 'Va alaykum assalom, keldi!'); B.locator('.cv-send:not([hidden])').first.click()
ok('B javobi A ekranida darhol paydo bo\'ldi', until(A, "[...document.querySelectorAll('.conv .msg')].some(m=>m.textContent.includes('keldi!'))", 6))
# 2) o'qildi belgisi: B suhbatni ko'rib turibdi → A dagi xabar "o'qildi"
ok('A xabari B o\'qigani bilan "o\'qildi" belgisini oldi', until(A, "(()=>{const m=[...document.querySelectorAll('.conv .msg.mine, .conv .msg.own, .conv .msg')].filter(x=>x.classList.contains('mine')&&x.textContent.includes('ikki qurilma sinovi')).pop();return !!m&&!!m.querySelector('.st.read')})()", 8))
A.fill('.cv-input', 'Ikkinchi xabar, javobsiz'); A.locator('.cv-send:not([hidden])').first.click()
ok('B faqat ko\'rib turibdi (javob yo\'q) → A da "o\'qildi"', until(A, "(()=>{const m=[...document.querySelectorAll('.conv .msg.mine')].filter(x=>x.textContent.includes('javobsiz')).pop();return !!m&&!!m.querySelector('.st.read')})()", 6))
A.screenshot(path=OUT+'-A-chat.png'); B.screenshot(path=OUT+'-B-chat.png')

# 3) taxallus o'zgarishi boshqa qurilmaga yetadi
A.locator('#onBack').click(); A.locator('.on-tabs button').nth(2).click(); A.wait_for_selector('.pcard', timeout=5000)
A.locator('.pcard .btn.round.sm').last.click(); A.wait_for_selector('.on-dialog input', timeout=4000)
A.fill('.on-dialog input', 'Ali'); A.wait_for_timeout(900)
ok('band taxallus jonli tekshiruvda ko\'rsatildi', 'band' in t(A,'.on-dialog .phint.chk'), t(A,'.on-dialog .phint.chk'))
A.fill('.on-dialog input', 'Bek_Yangi'); A.wait_for_timeout(900)
ok('bo\'sh taxallus: ✓', 'ok' in A.evaluate("document.querySelector('.on-dialog .phint.chk')?.className||''"))
A.locator('.on-dialog .btn.gold').click(); A.wait_for_timeout(600)
ok('A taxallusi o\'zgardi', 'Bek_Yangi' in t(A,'.pcard'))
ok('B suhbatida yangi taxallus ko\'rindi (sahifani yangilamasdan)', until(B, "document.querySelector('#onTitle')?.textContent.includes('Bek_Yangi')||[...document.querySelectorAll('.conv-head, .on-head, header, #onTitle')].some(e=>e.textContent.includes('Bek_Yangi'))", 6), t(B,'#onTitle'))
A.locator('.on-tabs button').nth(0).click(); A.wait_for_timeout(300)
A.locator('.crow:has(:text-is("Ali"))').first.click(); A.wait_for_selector('.conv .msg', timeout=8000)

# 4) HAQIQIY WebRTC ovozli qo'ng'iroq A → B
A.locator('#onAct .call').click()
ok('A: jiringlamoqda', until(A, "document.querySelector('.call-ov')?.textContent.includes('Jiringlamoqda')", 8), t(A,'.call-ov'))
ok('B: kiruvchi qo\'ng\'iroq oynasi (Bek_Yangi)', until(B, "!!document.querySelector('.call-ov .cl-b.yes')", 8) and 'Bek_Yangi' in t(B,'.call-ov'), t(B,'.call-ov'))
B.screenshot(path=OUT+'-B-ring.png')
B.locator('.call-ov .cl-b.yes').click()
conn=until(A, "window.__game.onlineUI.calls.call?.pc?.connectionState==='connected'", 25) and until(B, "window.__game.onlineUI.calls.call?.pc?.connectionState==='connected'", 10)
ok('WebRTC ulanishi o\'rnatildi (ikkala tomonda connected)', conn, (A.evaluate("window.__game.onlineUI.calls.call?.pc?.connectionState"), B.evaluate("window.__game.onlineUI.calls.call?.pc?.connectionState")))
ok('ovoz oqimi: har ikki tomonda suhbatdosh audio izi bor', until(A, "(()=>{const a=document.querySelector('audio');return !!a&&!!a.srcObject&&a.srcObject.getAudioTracks().length>0})()", 6)
   and until(B, "(()=>{const a=document.querySelector('audio');return !!a&&!!a.srcObject&&a.srcObject.getAudioTracks().length>0})()", 6))
time.sleep(2.5)
ok('taymer ishlayapti (0:02+)', A.evaluate("(document.querySelector('.cl-time')?.textContent||'')>='0:02'") and B.evaluate("!!document.querySelector('.cl-time')"), (t(A,'.cl-time'), t(B,'.cl-time')))
stats=A.evaluate("""async()=>{const pc=window.__game.onlineUI.calls.call.pc; let inb=0,out=0; (await pc.getStats()).forEach(r=>{if(r.type==='inbound-rtp'&&r.kind==='audio')inb+=r.bytesReceived||0; if(r.type==='outbound-rtp'&&r.kind==='audio')out+=r.bytesSent||0}); return [inb,out]}""")
ok('audio paketlari ikki tomonga oqmoqda (bayt > 0)', stats[0]>0 and stats[1]>0, stats)
A.screenshot(path=OUT+'-A-call.png'); B.screenshot(path=OUT+'-B-call.png')
# ovozni o'chirish
A.locator('.call-ov .cl-b', has_text='Ovozni').first.click(); A.wait_for_timeout(300)
ok('ovozni o\'chirish: mikrofon izi o\'chdi', A.evaluate("window.__game.onlineUI.calls.call.stream.getAudioTracks().every(t=>!t.enabled)"))
# tugatish
A.locator('.call-ov .cl-b.no').click()
ok('A tugatdi: ikkala oynada qo\'ng\'iroq yopildi', until(A, "!document.querySelector('.call-ov')", 5) and until(B, "!document.querySelector('.call-ov')", 8))
ok('mikrofon bo\'shatildi (ikkala tomonda)', A.evaluate("!window.__game.onlineUI.calls.call") and B.evaluate("!window.__game.onlineUI.calls.call"))

for tag,pg in (('A',A),('B',B)):
    bad=[l for l in logs[tag] if 'Failed to load resource' not in l]
    ok(f'{tag}: konsolda xato yo\'q', not bad, bad[:4])
print({'pass': sum(1 for r in results if r[1]), 'fail': [r[0] for r in results if not r[1]]})
b.close(); p.stop()
