# Belgilarni doira ichiga moslash jadvali: har bir <symbol> Chrome'da chiziladi, shaffof bo'lmagan piksellar bo'yicha
# eng kichik o'rab oluvchi doira (markaz va radius, belgining o'z 24 birligida) topiladi va js/ui/iconfit.js ga yoziladi.
# Shu jadval bilan dumaloq tugmalardagi belgi markazga qo'yiladi va doirani bir xil nisbatda to'ldiradi (qalqon, magnit, ...).
# Belgi o'zgarsa qayta ishga tushiriladi:  python3 tools/iconfit.py   (talab: playwright, Pillow, numpy, Google Chrome)
import io, os, re, random, math, json
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
# belgilar to'plami: <svg width="0" height="0" ...> ... </svg> (ichida <symbol> lar va gradientlar)
m = re.search(r'<svg width="0" height="0"[^>]*>', html)
sprite = m and re.match(r'[\s\S]*?</svg>(?![\s\S]*?</symbol>)', html[m.start():])
if m:
    end = html.index('</svg>', html.rindex('</symbol>')) + 6; sprite = re.match(r'[\s\S]*', html[m.start():end])
assert sprite, 'belgilar to‘plami (sprite) topilmadi'
ids = re.findall(r'<symbol id="(i-[A-Za-z]+)"', sprite.group(0))
SKIP = {'i-flag-uz', 'i-flag-en', 'i-flag-ru'}
N = 480

def mec(pts):
    """Eng kichik o'rab oluvchi doira (Welzl, iterativ)"""
    pts = pts[:]; random.Random(7).shuffle(pts)
    def circ2(a, b): cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; return (cx, cy, math.dist(a, (cx, cy)))
    def circ3(a, b, c):
        ax, ay = a; bx, by = b; cx, cy = c; d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
        if abs(d) < 1e-12: return None
        ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d
        uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d
        return (ux, uy, math.dist(a, (ux, uy)))
    inside = lambda c, p: c and math.dist(p, (c[0], c[1])) <= c[2] + 1e-9
    c = None
    for i, p in enumerate(pts):
        if inside(c, p): continue
        c = (p[0], p[1], 0)
        for j in range(i):
            q = pts[j]
            if inside(c, q): continue
            c = circ2(p, q)
            for k in range(j):
                r = pts[k]
                if inside(c, r): continue
                c = circ3(p, q, r) or c
    return c

def hull(points):
    """Qavariq qobiq (Andrew) — doira faqat chetki nuqtalardan hisoblanadi"""
    pts = sorted(set(points))
    if len(pts) < 3: return pts
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

out = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': N + 40, 'height': N + 40})
    pg.set_content(f'<html><body style="margin:0;background:transparent">{sprite.group(0)}<svg id="v" width="{N}" height="{N}" viewBox="0 0 24 24" style="display:block;overflow:visible"><use id="u" width="24" height="24"/></svg></body></html>')
    for sid in ids:
        if sid in SKIP: continue
        vb = pg.evaluate("(id)=>document.getElementById(id).getAttribute('viewBox')", sid)
        if vb and vb.split() != ['0', '0', '24', '24']: continue                 # faqat 24 birlikli belgilar
        pg.evaluate("(id)=>document.getElementById('u').setAttribute('href','#'+id)", sid)
        png = pg.locator('#v').screenshot(omit_background=True)
        a = np.array(Image.open(io.BytesIO(png)).convert('RGBA'))[:, :, 3]
        ys, xs = np.nonzero(a > 24)
        if not len(xs): continue
        k = 24 / a.shape[1]
        pts = [((x + 0.5) * k, (y + 0.5) * k) for x, y in zip(xs.tolist(), ys.tolist())]
        h = hull(pts); mx, my, _ = mec(h)
        # markaz: o'rab oluvchi eng kichik doira markazi, lekin belgi chegarasi markazidan ko'pi bilan 8% uzoqlashadi
        # (masalan "<" o'qi optik jihatdan markazda qolishi uchun); radius — shu markazdan eng uzoq nuqtagacha
        x0, x1, y0, y1 = (xs.min()) * k, (xs.max() + 1) * k, (ys.min()) * k, (ys.max() + 1) * k
        bx, by, lim = (x0 + x1) / 2, (y0 + y1) / 2, 0.08 * max(x1 - x0, y1 - y0)
        cx, cy = bx + max(-lim, min(lim, mx - bx)), by + max(-lim, min(lim, my - by))
        r = max(math.dist(p, (cx, cy)) for p in h)
        out[sid[2:]] = [round(cx, 2), round(cy, 2), round(r + k / 2, 2)]
    b.close()

body = ',\n'.join(f"  {k}: [{v[0]}, {v[1]}, {v[2]}]" for k, v in sorted(out.items()))
open(os.path.join(ROOT, 'js', 'ui', 'iconfit.js'), 'w', encoding='utf-8').write(f"""// AVTOMATIK YARATILGAN (tools/iconfit.py): har bir belgining o'rab oluvchi doirasi — [markaz x, markaz y, radius], 24 birlikda.
// Dumaloq tugmalarda belgi shu doira bo'yicha markazga qo'yiladi va bir xil nisbatda to'ldiradi (qalqon, magnit, orqaga ...).
export const ICON_FIT = {{
{body},
}};

/**
 * Belgini doiraga moslaydi: tashqi <svg> ko'rinish oynasi belgining o'rab oluvchi doirasiga teng bo'ladi
 * (belgi markazda, doira diametri = svg o'lchami). Jadvalda yo'q belgi o'zgarmaydi.
 */
export function fitIcon(svg) {{
  const use = svg?.querySelector?.('use'), id = use?.getAttribute('href')?.replace(/^#i-/, ''), f = id && ICON_FIT[id];
  if (!f) return svg;
  const [cx, cy, r] = f;
  svg.setAttribute('viewBox', `${{(cx - r).toFixed(2)}} ${{(cy - r).toFixed(2)}} ${{(2 * r).toFixed(2)}} ${{(2 * r).toFixed(2)}}`);
  use.setAttribute('width', '24'); use.setAttribute('height', '24');
  return svg;
}}
""")
print(f'{len(out)} ta belgi yozildi: js/ui/iconfit.js')
