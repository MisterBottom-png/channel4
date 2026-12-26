"""Download today's map data for the Kunda area from the Estonian state map (ETAK).
Usage: python3 fetch_etak.py OUT_DIR
Source: Estonian Land and Spatial Development Board (Maa- ja Ruumiamet), open data."""
import json, os, sys, urllib.request, urllib.parse, time
BASE = 'https://gsavalik.envir.ee/geoserver/etak/ows'
AREA = (626000, 6582000, 661000, 6607000)   # e0, n0, e1, n1 in EPSG:3301
LAYERS = ['e_501_tee_j', 'e_201_meri_a', 'e_202_seisuveekogu_a', 'e_203_vooluveekogu_a', 'e_203_vooluveekogu_j',
          'e_303_haritav_maa_a', 'e_304_lage_a', 'e_305_puittaimestik_a', 'e_306_margala_a', 'e_307_turbavali_a',
          'e_302_ou_a', 'e_301_muu_kolvik_a', 'e_401_hoone_ka', 'e_502_roobastee_j', 'e_503_siht_j']
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
e0, n0, e1, n1 = AREA
for layer in LAYERS:
    path = os.path.join(out, layer + '.json')
    if os.path.exists(path): continue
    feats, start, seen = [], 0, set()
    while True:
        q = dict(service='WFS', version='2.0.0', request='GetFeature', typeNames='etak:' + layer, srsName='EPSG:3301',
                 outputFormat='application/json', sortBy='etak_id', count=5000, startIndex=start,
                 bbox=f'{n0},{e0},{n1},{e1},urn:ogc:def:crs:EPSG::3301')
        for attempt in range(3):
            try:
                with urllib.request.urlopen(BASE + '?' + urllib.parse.urlencode(q), timeout=170) as r: d = json.load(r)
                break
            except Exception as ex:
                print(layer, start, 'retry', ex); time.sleep(5)
        else: sys.exit('failed ' + layer)
        got = d['features']
        for f in got:
            if f['id'] in seen: continue
            seen.add(f['id']); feats.append({'g': f['geometry'], 'p': {k: v for k, v in f['properties'].items() if k in ('tyyp', 'tyyp_tekst', 'nimetus', 'karto_nimi', 'ads_nimetus', 'teekate_tekst', 'laius', 'nimi', 'korruselisus', 'tee', 'a_tasand', 'l_tasand', 'telje_staatus_tekst')}})
        start += len(got)
        if len(got) < 5000: break
    json.dump(feats, open(path, 'w'))
    kinds = {}
    for f in feats: k = f['p'].get('tyyp_tekst'); kinds[k] = kinds.get(k, 0) + 1
    print(layer, len(feats), 'of', d.get('numberMatched'), round(os.path.getsize(path) / 1e6, 1), 'MB', kinds, flush=True)
