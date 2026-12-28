"""Makes the link-preview pictures (1200 x 630) in site/assets/share/ from the built site.
Run after `npm run build`:  python3 tools/share.py      Needs: pip install playwright pillow
Each picture uses the page's own title and hero render."""
import functools, glob, html, http.server, io, os, re, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST, OUT = ROOT + '/dist', ROOT + '/site/assets/share'
os.makedirs(OUT, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('', 0), functools.partial(Quiet, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()
MARK = '<svg viewBox="6 8 76 62"><path d="M7 12h18v17h17v18H25v21H7V47h18V29H7z"/><path fill-rule="evenodd" d="M39 9h17v26h8a17 17 0 0 1 0 34H39V9Zm17 42v1h8a4 4 0 0 0 0-8h-8v7Z"/></svg>'
ART = {'arcarupa-console': 'h-face', 'privacy': 'h-horizon', 'blog-genetic-counseling-id': 'h-pedigree'}
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1200, 'height': 630})
    for f in sorted(glob.glob(DIST + '/**/index.html', recursive=True)):
        path = os.path.relpath(os.path.dirname(f), DIST); name = 'home' if path == '.' else path.replace('/', '-')
        t = open(f, encoding='utf8').read()
        if 'http-equiv="refresh"' in t or name == 'admin': continue
        h1 = html.unescape(re.sub(r'<[^>]+>', ' ', re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)[1])).strip()
        label = html.unescape(re.search(r'<title>(.*?)</title>', t)[1]).split(' | ')[0]
        if name == 'home': label = 'Intelligence for living systems'
        cover = re.search(r'class="cov" src="(?:\.\./)*([^"]+)"', t)
        m = re.search(r'class="pic".*?(h-[a-z]+)\.webp', t, re.S)
        art = '/assets/%s.webp' % (ART.get(name) or (m[1] if m else 'h-molecule'))
        if cover: art = '/' + cover[1]
        if name == 'arcarupa-console': h1, label = 'Acquisition console', 'ARCARUPA Nusantara'
        if name == 'p-geno': h1 = 'Draw the family history'
        if h1 == label: label = ''
        size = 92 if len(h1) < 34 else 72 if len(h1) < 60 else 56
        e = html.escape
        g.goto(f'http://localhost:{srv.server_port}/404.html')
        g.set_content(f'''<base href="http://localhost:{srv.server_port}/"><style>@font-face{{font-family:G;src:url(/assets/google-sans-flex.woff2);font-weight:1 1000}}
*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;overflow:hidden;background:#f1f3f3;color:#0c1113;font-family:G;position:relative}}
img{{position:absolute;right:0;top:0;width:900px;height:630px;object-fit:cover;object-position:78% 50%}}i{{position:absolute;inset:0;background:linear-gradient(90deg,#f1f3f3 26%,rgb(241 243 243/.88) 46%,transparent 74%)}}
div{{position:absolute;inset:60px 64px;display:flex;flex-direction:column;justify-content:space-between}}b{{display:flex;gap:14px;align-items:center;font-size:36px;font-weight:540;letter-spacing:-.04em}}svg{{width:46px;height:38px;overflow:visible}}
h1{{font-size:{size}px;font-weight:430;letter-spacing:-.05em;line-height:1;max-width:{700 if size > 60 else 640}px;text-wrap:balance}}p{{font-size:30px;color:#38444a;letter-spacing:-.01em;margin-bottom:20px}}</style>
<img src="{art}"><i></i><div><b>{MARK}terminalbio</b><section>{f"<p>{e(label)}</p>" if label else ""}<h1>{e(h1)}</h1></section></div>''')
        g.evaluate('document.fonts.ready'); g.wait_for_load_state('networkidle'); g.wait_for_timeout(120)
        Image.open(io.BytesIO(g.screenshot())).convert('RGB').save(f'{OUT}/{name}.jpg', quality=84, optimize=True, progressive=True)
    b.close()
print(len(os.listdir(OUT)), 'pictures')
