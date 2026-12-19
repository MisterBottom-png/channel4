"""Reproducible spatial joins. Shapely 2.x is only needed to rebuild this index."""
import json, csv, math, sys
from pathlib import Path
from collections import Counter, defaultdict
from shapely import STRtree, union_all
from shapely.geometry import shape, mapping, box
root=Path(__file__).resolve().parents[1]
db=root/'reference/town/database'
X=root/'data/context'
def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def rows(p):return [json.loads(z) for z in p.read_text(encoding='utf-8-sig').splitlines() if z]
def dump(f,o):
 (root/'data'/f).write_text(json.dumps(o,separators=(',',':'),ensure_ascii=False,allow_nan=False),encoding='utf-8')
B=rows(db/'buildings.jsonl')
A=shape(load(db/'boundary-3301.json'))
b=[shape(e['geometry_3301']) for e in B]
assert len(B)==1201 and len({r['id'] for r in B})==len(B)
assert A.is_valid and all(s.is_valid and A.intersects(s) for s in b)
trees=STRtree(b)
ct=defaultdict(list)
for e in B:ct[e['locator']].append(e['id'])
features=[]
for f in ['land','lines','symbols','labels','circular-tops']:
 for item in rows(X/(f+'.jsonl')):
  item['layer']=f
  features.append(item)
fx=[shape(x['geometry_3301']) for x in features]
assert len(set(e['id'] for e in features))==len(features)
T=STRtree(fx)
leads={'korsten','trafo','kelder','raadiomast','kapitaalne torn','torn hoonel','ilmajaam','tsistern','kerge torn','muu pisiobjekt','mälestusmärk','tuletõrje vesi'}
def hard(e):return e['layer']=='circular-tops' or e['layer']=='symbols' and e['kirjeldus'] in leads
def key(i,j):return f'G{i:02}{j:02}'
def own(p):return key(math.floor((p.x-641000)/200),math.floor((6601800-p.y)/200))
def feature(d):return str(d.get('kirjeldus') or d.get('feature'))
cells={}
for i in range(27):
 for j in range(27):
  e=641000+i*200;n=6601800-j*200
  coords=(e,n-200,e+200,n)
  clip=A.intersection(box(*coords))
  if clip.area<1e-8:continue
  touching=sorted(B[k]['id'] for k in trees.query(clip,predicate='intersects'))
  symbols=sorted(features[k]['id'] for k in T.query(clip,predicate='intersects') if hard(features[k]) and own(fx[k])==key(i,j))
  cells[key(i,j)]={'id':key(i,j),'bbox':coords,'area_m2':round(clip.area,4),'clip':mapping(clip),'members':[],'touching':touching,'point_leads':symbols}
assert abs(sum(o['area_m2'] for o in cells.values())-A.area)<.05
height={x['id']:x for x in rows(root/'reference/town/relief/height-register.jsonl')}
out=[]
for k,(r,g) in enumerate(zip(B,b)):
 pid=r['id'];pk=own(g.intersection(A).representative_point());cells[pk]['members'].append(pid)
 nbs=sorted(((B[j]['id'],round(g.distance(b[j]),2)) for j in trees.query(g,predicate='dwithin',distance=60.) if k!=j),key=lambda u:(u[1],u[0]))
 near=sorted(((features[j]['id'],round(g.distance(fx[j]),2)) for j in T.query(g,predicate='dwithin',distance=60.)),key=lambda u:(u[1],u[0]))
 h=height[pid]
 hints=[]
 for s,fl in [(r['source']!='MAP','later comparison'),(len(ct[r['locator']])>1,'shared locator'),(r['aerial05']!='form','ambiguous aerial'),(r['boundary_inside_pct']<100,'straddles boundary'),(h['offsets_to_check_2019'],'raised edge to inspect'),(h['height_for_preview_m']==None,'height unresolved'),(r['match_iou']==None or r['match_iou']<.60,'check identity'),(r['first_use'] and r['first_use']>2005,'check predecessor'),(pid=='H0364','existing Mäe 20 work to audit')]:
  if s:hints.append(fl)
 out.append(dict(id=pid,cell=pk,where=r['locator'],zone=r['zone'],kind=r['kind'],action=r['action'],bbox=g.bounds,same_locator=[v for v in ct[r['locator']] if v!=pid],neighbours=nbs,context=near,checks=hints))
M={r['id']:r for r in out}
assert all(x['id'] in cells[x['cell']]['touching'] for x in out)
all_ids=[k for c in cells.values() for k in c['members']]
assert len(all_ids)==len(set(all_ids))==len(B)
assert set(k for c in cells.values() for k in c['point_leads'])=={r['id'] for r,g in zip(features,fx) if hard(r) and A.intersects(g)}
def distpoint(obj):
 a,b,c,d=obj['bbox']
 return ((a+c)/2,(b+d)/2)
def distance(x,y):
 return math.dist(distpoint(x),distpoint(y))
ordered=[]
unvisited=set(cells)
curr=M['H0409']
while unvisited:
 id=min(unvisited,key=lambda q:(distance(curr,cells[q]),q))
 curr=cells[id];unvisited.remove(id);ordered.append(id)
 curr['members'].sort(key=lambda q:(0 if q=='H0409' else 1 if q=='H0364' else 2,distance(M[q],M['H0409']),q))
jobs=[]
for c in ordered: jobs+=cells[c]['members']+[c]
jobs=['H0409','H0364']+[k for k in jobs if k not in ('H0409','H0364')]
dump('cells.json',{k:cells[k] for k in ordered})
dump('links.json',M)
dump('order.json',jobs)
stats=dict(goal='June 2005',boundary_area_m2=round(A.area,2),parts=len(A.geoms),n_cells=len(cells),no_mapped_shape=sum(not c['touching'] for c in cells.values()),historic_shapes=sum(i.startswith('H') for i in M),later_shapes=sum(i.startswith('L') for i in M),locators=len(ct),shared_locators=sum(len(s)>1 for s in ct.values()),structures_sharing_locator=sum(len(s) for s in ct.values() if len(s)>1),zone_totals=dict(Counter(r['zone'] for r in out)),nearby_context_links=sum(len(r['context']) for r in out),context_records=len(features),point_leads=sum(len(c['point_leads']) for c in cells.values()),by_layer=dict(Counter(r['layer'] for r in features)))
dump('coverage.json',stats)
print(stats)
print('start',jobs[:14],M['H0409']['cell'],M['H0364']['cell'])
