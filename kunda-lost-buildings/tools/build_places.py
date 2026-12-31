"""Build the static catalogue from the checked-in research. Run with pyproj installed."""
import json
import re
from pathlib import Path
from math import dist
from geo import to_lest, to_wgs

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text())


# Keys use zero-based research file indices. Grid readings and condition updates
# come from research/map_reading.md. Leave ambiguous identifications separate.
pins = {
    'cement-11': (643735,6598475,'standing'), 'cement-23': (643585,6598538,'standing'),
    'cement-24': (643727,6598310,'standing'), 'cement-25': (643745,6598554,'standing'),
    'cement-32': (643665,6598500,None), 'cement-33': (643610,6598568,'standing'),
    'cement-34': (643500,6599330,None), 'manor-26': (642821,6597845,None),
    'civic-8': (643545,6598610,'gone'), 'civic-18': (643612,6598828,'standing'),
    'civic-26': (643800,6598425,'gone'), 'civic-29': (643819,6598580,'standing'),
    'civic-56': (643661,6598250,'gone'), 'civic-59': (643920,6598364,'standing'),
    'civic-61': (643532,6598152,'gone'), 'civic-62': (643500,6598160,'gone'),
    'civic-63': (644030,6598320,None), 'civic-66': (643963,6598440,None),
    'civic-76': (643570,6598700,'gone'), 'railport-21': (643763,6599624,None),
    'railport-25': (643594,6600101,'standing'), 'railport-29': (643753,6599596,None),
    'railport-36': (643371,6598511,'standing'), 'railport-37': (643470,6598545,'gone'),
    'registers-145': (643615,6598445,'trace'), 'registers-162': (643608,6598354,None),
    'registers-175': (643060,6598514,None), 'registers-176': (643060,6598514,None)
}
# Alternate accounts of the same site, including register entries for demolitions.
related = {
    'registers-59': ['manor-0','manor-1','manor-2','manor-3','manor-4','manor-5','manor-8'],
    'registers-196': ['manor-41'], 'manor-26': ['registers-208'], 'civic-66': ['registers-204'],
    'manor-9': ['registers-85','warfire-3'], 'railport-36': ['civic-47','registers-139'],
    'railport-37': ['warfire-0'], 'railport-25': ['registers-202','cement-30'],
    'railport-11': ['registers-102'], 'civic-25': ['cement-14'], 'civic-26': ['cement-26'],
    'civic-18': ['cement-52'], 'civic-67': ['cement-54'], 'civic-29': ['cement-49'],
    'civic-1': ['registers-201'], 'civic-54': ['registers-200'], 'civic-3': ['registers-13'],
    'registers-38': ['cement-1'], 'registers-42': ['cement-12'], 'registers-22': ['cement-5'],
    'registers-25': ['cement-3'], 'registers-52': ['cement-4'], 'registers-145': ['cement-19'],
    'registers-21': ['cement-51'], 'cement-27': ['registers-35']
}
for recent, register in [(0,143),(1,144),(2,168),(3,154),(4,153),(6,171),(7,172),(8,173),
                         (9,189),(11,187),(16,190),(20,166),(21,156),(22,158),(25,163),
                         (26,164),(28,150),(29,186),(30,184),(31,185),(32,183),(33,178)]:
    related[f'recent-{recent}'] = [f'registers-{register}']
related['recent-11'] += ['registers-60','cement-56']
secondary = {id for ids in related.values() for id in ids}
records = {f'{file.stem}-{i}': row for file in sorted((ROOT/'research').glob('*.json'))
           if file.stem != 'photos' for i,row in enumerate(json.loads(file.read_text()))}
places = []
reading = {'c':'Kunda project · Map readings from historical maps, air photos and registers'}


def point(key, e, north, **fields):
    n = north
    if not (640500 <= e <= 646500 and 6595500 <= n <= 6601700):
        return
    p = dict(id=key, e=round(e,2), nn=round(n,2), ll=[round(v,7) for v in to_wgs(e,n)], **fields)
    places.append(p)
    return p


def year(value):
    match = re.match(r'^(?:c\. ?)?(1[2-9]\d\d|20[012]\d)s?\b', value or '')
    return int(match[1]) if match else None


status = {'standing':'standing','standing-altered':'standing','abandoned':'derelict',
          'ruin':'ruin','demolished':'gone','burned':'gone','blown-up':'gone',
          'bombed':'gone','built-over':'gone'}
for key, row in records.items():
    if key in secondary or not (row['coords'] or key in pins):
        continue
    e,n,condition = pins[key] if key in pins else (*to_lest(*row['coords']),None)
    group = [row] + [records[k] for k in related.get(key,[])]
    src = [dict(c=x['cite'],u=x['url'],q=x.get('quote'),l=x.get('lang'))
           for r in group for x in r['sources']]
    ph = [dict(c=x['caption'],h=x['holder'],y=x['date'],u=x['url'])
          for r in group for x in r['photos']]
    if key in pins:
        src.insert(0,reading)
    kind = {'church':'civic','school':'civic','archaeology':'early'}.get(row['kind'],row['kind'])
    p = point(key,e,n,n=row['name_en'],et=row['name_et'],aliases=row['other_names'],
              k=kind,s=condition or status.get(row['fate'],'unknown'),
              how='register' if key.startswith('registers-') else 'written',
              d='protected' if 'status: protected;' in (row['notes'] or '') else 'written',
              acc='area' if key in pins else 'source', position=None if key in pins else row['coords_source'],
              w=row['what'],h=row['end_how'],r=row['remains_today'],loc=row['location_text'],
              ft=row['built'],tt=row['end'],f=year(row['built']),t=year(row['end']),
              src=src,ph=ph,notes=row['notes'],
              accounts=[dict(name=r['name_et'],text=r['what'],end=r['end_how']) for r in group[1:]])
    if p and p['f'] is None and p['ft'] in ('unknown',None,''):
        for r in group[1:]:
            if year(r['built']):
                p.update(ft=r['built'], f=year(r['built']))
                break

# Documented activity at a site may predate its surviving buildings.
for p in places:
    key = p['id']
    if key in ('registers-196','registers-59'):
        p['observed'] = 1241 if key == 'registers-196' else 1494
        p['acc'] = 'area'
        p['position'] = 'The marker identifies the present-day area. The medieval location is uncertain.'
    if p['s'] == 'standing':
        p['t'] = None
    if key == 'railport-37':
        p.update(tt='6 September 1938 · burned', t=1938)
    if key == 'civic-1':
        p['observed'] = 1928
    if key == 'civic-56':
        p['observed'] = 1883
    if key in ('civic-56','civic-61','civic-62'):
        p['t'] = 1996
    if key.startswith('recent-'):
        dates = re.findall(r'\b(?:19|20)\d{2}\b', (p['tt'] or '').split('(')[0])
        if dates and p['s'] in ('gone','ruin','trace'):
            p['t'] = int(dates[-1])

# Attach outlines only to nearby matching records. An omitted ETAK feature
# or an unreviewed 1978 map symbol is not evidence of demolition.
def nearby(c, states, radius):
    return min((p for p in places if p['s'] in states and not p.get('poly')
                and dist(c,(p['e'],p['nn'])) <= radius),
               key=lambda p: dist(c,(p['e'],p['nn'])),default=None)


for feature in read('data/registers_etak_ruins.geojson')['features']:
    a = feature['properties']
    kind = a['etak_type_en']
    if not a['status'].startswith('in ETAK') or kind not in ('foundation','ruin','cellar'):
        continue
    poly = [[round(v,2) for v in to_lest(lat,lon)] for lon,lat in feature['geometry']['coordinates'][0]]
    c = to_lest(*a['centre'])
    ref = dict(c=f"ETAK · {kind} {a['etak_id']}",u='https://gsavalik.envir.ee/geoserver/etak_tuletis/ows')
    p = nearby(c,['ruin','trace'],6)
    if p:
        p.update(poly=poly)
        p['src'].append(ref)
    else:
        point('etak-'+str(a['etak_id']),*c,n=f"{kind.title()} · {a['address'] or a['name'] or a['etak_id']}",
              k='other',s={'foundation':'trace','ruin':'ruin'}.get(kind,'unknown'),
              how='statemap',d='none',acc='exact',poly=poly,src=[ref],see=['relief','photo2025'])

for a in read('data/lidar_confirmed.json'):
    ref = dict(c=f"Land Board · laser scans {a['last_seen']} and {a['first_gone']} · footprint {a['id']}")
    p = nearby(a['c'],['gone','trace'],8)
    if p:
        p.update(poly=a['poly'])
        p['src'].append(ref)
    else:
        point('scan-'+str(a['id']),*a['c'],n=f"Lost structure · {a['area']:.0f} m²",
              loc=f"Near {a['near_addr']} ({a['near_d']} m)", k='other',s='gone',
              how='scan',d='none',acc='exact',poly=a['poly'],src=[ref],
              t=int(a['first_gone'])-1,tt=f"Between the {a['last_seen']} and {a['first_gone']} scans",
              observed=int(a['last_seen']),see=['photo1996','relief','photo2025'])

checked = {1702,1744,1049,890,910,938,1047,1033,1019,1065,528,544,517,502,565,1207,358,
           1410,1480,1310,1966,1729,2750,2770,1341,1878,1902,1522}
for a in read('data/map1978_candidates.json'):
    i = a['i']
    if i not in checked:
        continue
    state = 'unknown' if i in (1341,1878,1902,1522) else 'ruin' if i==938 else 'gone'
    point(f'map-{i}',*a['c'],n=f"1978 footprint {i} · {a['area']} m²",poly=a['poly'],
          s=state,k='other',how='map',d='none',acc='area',src=[reading],
          w='Identified on the 1978 map and the 1996 aerial photograph. The outline follows the map symbol.',
          observed=1978,t=2008 if i in (1480,1310) else None,tt='By 2009' if i in (1480,1310) else '',
          see=['map1978','photo1996','photo2025'])

assert len({p['id'] for p in places}) == len(places)
out = ROOT/'site/data/places.json'
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(places,ensure_ascii=False,indent=2)+'\n')
print(len(places),'mapped records')
