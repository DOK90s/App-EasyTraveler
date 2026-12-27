"""Build the isolated, synthetic-data beta in an empty dist directory."""
import sys, shutil, pathlib, json
out=pathlib.Path(sys.argv[1])
assert out.name=='dist' and not any(out.iterdir())
for folder in ['vendor','ocr-vendor','SECURE_COLLAB']:
    shutil.copytree(folder,out/folder)
for pattern in ['*.html','*.js','*.mjs','*.css','*.webmanifest','*.png']:
    for path in pathlib.Path('.').glob(pattern):
        shutil.copy(path,out)
for name in ['beta.js','public-services.js']:
    shutil.copy('tests/'+name,out)
def replace(name,a,b):
    f=out/name
    source=f.read_text()
    assert a in source
    f.write_text(source.replace(a,b))
replace('index.html','<title>EasyTraveler</title>',"""<title>EasyTraveler Beta</title>
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="connect-src 'self' blob: data: https://geocoding-api.open-meteo.com https://api.open-meteo.com https://it.wikipedia.org https://overpass-api.de https://router.project-osrm.org https://huggingface.co https://*.huggingface.co https://*.hf.co">
<script src="./public-services.js"></script><script src="./beta.js"></script>""")
replace('manifest.webmanifest','"EasyTraveler"','"EasyTraveler Beta"')
replace('sw.js','const ASSETS=[','const ASSETS=["./beta.js","./public-services.js",')
assets=json.loads((out/'sw.js').read_text().split('const ASSETS=')[1].split(';')[0])
assert all((out/asset).exists() for asset in assets)
