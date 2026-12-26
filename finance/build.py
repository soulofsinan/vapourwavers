from pathlib import Path
import json, base64
f={'/index.html':('text/html; charset=utf-8','index.html'),'/app.js':('application/javascript; charset=utf-8','app.js'),'/style.css':('text/css; charset=utf-8','style.css'),'/icon.svg':('image/svg+xml','icon.svg'),'/manifest.webmanifest':('application/manifest+json','manifest.webmanifest')}
a={k:[mime,Path(path).read_text()] for k,(mime,path) in f.items()}
for n in (180,192,512):
    a[f'/icon-{n}.png']=['image/png',base64.b64encode(Path(f'icon-{n}.png').read_bytes()).decode(),'base64']
s=[x.strip() for x in Path('schema.sql').read_text().split(';') if x.strip()]
Path('worker.mjs').write_text(Path('worker.template.mjs').read_text().replace('__ASSETS__',json.dumps(a,ensure_ascii=False)).replace('__SCHEMA__',json.dumps(s,ensure_ascii=False)))
