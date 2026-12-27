#!/usr/bin/env python3
"""Shoots the menu pictures with the game's own renderer.

  python3 tools/photos.py roads [id ...]   -> static/roads/<id>.webp
  python3 tools/photos.py cars  [id ...]   -> static/cars/<id>.webp

Needs: pip install playwright pillow, and Chrome (set CHROME to its path if it isn't found).
"""
import base64, functools, http.server, io, json, os, subprocess, sys, tempfile, threading
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent.parent
kind = sys.argv[1] if len(sys.argv) > 1 else 'roads'
wanted = [a for a in sys.argv[2:] if not a.startswith('{')]
change = next((json.loads(a) for a in sys.argv[2:] if a.startswith('{')), {})
draft = os.environ.get('DRAFT')  # DRAFT=out.png: small picture, saved there, to try an angle
W, H = (640, 360) if draft else (1280, 720)
FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
         '--ignore-gpu-blocklist', '--allow-file-access-from-files']

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    subprocess.run(['npx', 'esbuild', 'tools/photos.js', '--bundle', f'--outfile={tmp}/photos.js',
                    '--log-level=warning', '--loader:.woff2=dataurl'], check=True, cwd=HERE)
    Path(tmp, 'index.html').write_text(
        f'<body style="margin:0"><div id="stage" style="width:{W}px;height:{H}px"></div>'
        '<script src="photos.js"></script>')
    Path(tmp, 'models').symlink_to(HERE / 'static/models')
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=tmp))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    chrome = os.environ.get('CHROME', '/usr/bin/google-chrome')
    page = p.chromium.launch(executable_path=chrome, args=FLAGS).new_page(viewport={'width': W, 'height': H})
    page.on('pageerror', lambda e: print('error:', e))
    page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
    page.wait_for_function('window.ready', timeout=60000)
    for id in wanted or page.evaluate('ids')[kind]:
        url = page.evaluate('a => road(...a)', [id, change]) if kind == 'roads' else page.evaluate(
            'id => car(id, 1080, 480)', id)
        im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1])))
        if draft:
            im.convert('RGB').save(draft)
            continue
        out = HERE / 'static' / kind / f'{id}.webp'
        im = im.convert('RGB') if kind == 'roads' else im.resize((360, 160), Image.LANCZOS)
        im.save(out, quality=80, method=6)
        print(out.relative_to(HERE), out.stat().st_size // 1024, 'KB')
