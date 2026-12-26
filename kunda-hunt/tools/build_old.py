"""Cut the pre-war map (1:50 000, 1935-39 and 1:25 000, 1923-35) into tiles the page can load.
Usage: python3 build_old.py CACHE_DIR PUBLIC_DIR
Level a: 16 m a pixel, b: 4 m, both 1:50 000. Level c: 2 m, 1:25 000, only around Kunda."""
import io, os, sys, json, math, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
CACHE, PUB = sys.argv[1], sys.argv[2]
E0, N0, E1, N1 = 626000, 6582000, 661000, 6607000
T = 1024
LEVELS = {'a': ('ew_50T', 16, (E0, N0, E1, N1), 60), 'b': ('ew_50T', 4, (E0, N0, E1, N1), 50), 'c': ('ew_25T', 2, (636400, 6595000, 649000, 6605000), 50)}
WMS = 'https://kaart.maaamet.ee/wms/ajalooline'
CH = 2048; PAD = 40   # every request is a little taller, so that the stamp at the bottom falls outside; the page itself credits the source

def grab(layer, res, x, y):
    """one CH x CH chunk whose top left corner is x, y"""
    p = os.path.join(CACHE, f'{layer}_{res}_{x}_{y}.png')
    if not os.path.exists(p):
        q = dict(service='WMS', version='1.1.1', request='GetMap', styles='', srs='EPSG:3301', format='image/png', layers=layer,
                 width=CH, height=CH + PAD, bbox=f'{x},{y-(CH+PAD)*res},{x+CH*res},{y}')
        for k in range(3):
            try:
                b = urllib.request.urlopen(WMS + '?' + urllib.parse.urlencode(q), timeout=90).read(); Image.open(io.BytesIO(b)).load(); break
            except Exception as ex: err = ex
        else: raise SystemExit(f'{layer} {x} {y}: {err}')
        open(p, 'wb').write(b)
    return Image.open(p).convert('RGB').crop((0, 0, CH, CH))

os.makedirs(CACHE, exist_ok=True); meta = {}; total = 0
for z, (layer, res, (e0, n0, e1, n1), q) in LEVELS.items():
    W, H = math.ceil((e1-e0)/res), math.ceil((n1-n0)/res); nx, ny = math.ceil(W/T), math.ceil(H/T)
    jobs = [(i, j) for j in range(math.ceil(ny*T/CH)) for i in range(math.ceil(nx*T/CH))]
    big = Image.new('RGB', (nx*T, ny*T), '#efe6d0')
    with ThreadPoolExecutor(4) as ex:
        for (i, j), im in zip(jobs, ex.map(lambda a: grab(layer, res, e0+a[0]*CH*res, n1-a[1]*CH*res), jobs)): big.paste(im, (i*CH, j*CH))
    d = os.path.join(PUB, 'old', z); os.makedirs(d, exist_ok=True); have = []
    for j in range(ny):
        for i in range(nx):
            t = big.crop((i*T, j*T, i*T+T, j*T+T)); ex = t.convert('L').getextrema()
            if ex[0] > 250: continue
            f = os.path.join(d, f'{i}_{j}.webp'); t.save(f, 'WEBP', quality=q, method=6); total += os.path.getsize(f); have.append(f'{i}_{j}')
    big.resize((big.width*900//big.width, big.height*900//big.width)).save(os.path.join(CACHE, f'look_{z}.png'))
    meta[z] = dict(res=res, e=e0, n=n1, t=T, have=have); print(z, layer, big.size, len(have), 'tiles', round(total/1e6, 2), 'MB so far', flush=True)
json.dump(meta, open(os.path.join(PUB, 'old', 'tiles.json'), 'w'), separators=(',', ':'))
