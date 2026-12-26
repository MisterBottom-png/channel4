"""Download fences, gates, yards and private plots for the Kunda area.
Usage: python3 fetch_fences.py OUT_DIR
Source: Estonian Land and Spatial Development Board (Maa- ja Ruumiamet), open data: state map (ETAK) and land register (kataster)."""
import json, os, sys, urllib.request, urllib.parse, time
from concurrent.futures import ThreadPoolExecutor
AREA = (626000, 6582000, 661000, 6607000)   # e0, n0, e1, n1 in EPSG:3301
LAYERS = {'etak:e_405_piire_j': 'etak_id', 'etak:e_505_liikluskorralduslik_rajatis_j': 'etak_id', 'etak:e_302_ou_a': 'etak_id', 'kataster:ky_kehtiv': 'tunnus'}
KEEP = ('tyyp', 'tyyp_tekst', 'toke_tekst', 'kasutus_tekst', 'puittaimed_tekst', 'omvorm', 'siht1', 'pindala')   # no addresses and no plot numbers: the map does not need them
out = sys.argv[1]; os.makedirs(out, exist_ok=True); e0, n0, e1, n1 = AREA
def get(item):
    layer, key = item; ws, name = layer.split(':'); path = os.path.join(out, name + '.json')
    if os.path.exists(path): return name, 'already there'
    feats, start, seen = [], 0, set()
    while True:
        q = dict(service='WFS', version='2.0.0', request='GetFeature', typeNames=layer, srsName='EPSG:3301', outputFormat='application/json', sortBy=key, count=3000, startIndex=start, bbox=f'{n0},{e0},{n1},{e1},urn:ogc:def:crs:EPSG::3301')
        for attempt in range(3):
            try:
                with urllib.request.urlopen(f'https://gsavalik.envir.ee/geoserver/{ws}/ows?' + urllib.parse.urlencode(q), timeout=80) as r: d = json.load(r)
                break
            except Exception as ex: print(name, start, 'retry', ex, flush=True); time.sleep(4)
        else: return name, 'FAILED'
        for f in d['features']:
            if f['properties'][key] in seen: continue
            seen.add(f['properties'][key]); feats.append({'g': f['geometry'], 'p': {k: v for k, v in f['properties'].items() if k in KEEP}})
        start += len(d['features'])
        if len(d['features']) < 3000: break
    json.dump(feats, open(path, 'w')); kinds = {}
    for f in feats: k = ' / '.join(str(f['p'][x]) for x in ('tyyp_tekst', 'toke_tekst', 'omvorm') if x in f['p']); kinds[k] = kinds.get(k, 0) + 1
    return name, f"{len(feats)} of {d.get('numberMatched')} {round(os.path.getsize(path) / 1e6, 1)} MB {kinds}"
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(get, LAYERS.items()): print(*r, flush=True)
