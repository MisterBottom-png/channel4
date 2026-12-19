"""Generate a read-only research starting point for one Kunda candidate.
Usage: python prepare_building.py H0409 --out cases/H0409
The full supplied ID, spatial provenance and unknown values are preserved.
"""
from pathlib import Path
import math, json, csv, argparse, struct
from collections import Counter, defaultdict
HERE=Path(__file__).resolve().parent
def read(p):return json.loads(Path(p).read_text(encoding="utf-8-sig"))
def rows(p):
 p=Path(p)
 with p.open(encoding="utf-8-sig") as f:
  if p.suffix=='.jsonl':return [json.loads(k) for k in f if k.strip()]
  if p.suffix=='.csv':return list(csv.DictReader(f))
  return json.load(f)
def records(p):
 d={}
 for r in rows(p):
  assert r['id'] not in d,r['id']
  d[r['id']]=r
 return d
def byid(p):
 d=defaultdict(list)
 for r in rows(p):d[r['id']].append(r)
 return d
def put(out,v):out.write_text(json.dumps(v,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
def extent(r,margin):
 xy=r["geometry_3301"]["coordinates"][0];xs,ys=zip(*xy)
 return [math.floor(min(xs)-margin),math.floor(min(ys)-margin),math.ceil(max(xs)+margin),math.ceil(max(ys)+margin)]
class Index:
 def __init__(self,path):
  self.path=Path(path);db=self.path/'database';rel=self.path/'relief'
  self.b=records(db/'buildings.jsonl');self.h=records(rel/'height-register.jsonl')
  self.tables={k:byid(db/name if i==0 else rel/name) for i,k,name in [(0,'overlap_candidates','overlaps.json'),(0,'notes','place-notes.json'),(0,'additional_review','additional-review.json'),(1,'ground_edge_support','ground-edges-2009.jsonl'),(1,'raised_edge_leads','raised-edge-leads.csv'),(1,'later_roof_faces','upper-faces.jsonl'),(1,'part_notes','feature-notes.jsonl')]}
  self.timeline=rows(db/'timeline.json')
  self.tiles=rows(self.path/'maps/tiles.json'); self.grid=read(rel/'spatial.json')['grid']
  self.terrain=(rel/self.grid['path']).read_bytes()
  assert len(self.terrain)==self.grid['width']*self.grid['height']*4
 def packet(self,k):
  r=self.b[k];h=self.h[k];action=r['action'];notes=[]
  if k.startswith('L'):notes.append('Later candidate. Check independent evidence of presence before placing anything in June 2005.')
  if action!='massing':notes.append('Resolve the original action before authoring geometry. Preserve exclusions, construction stages and review flags.')
  if r['match_iou'] is None or r['match_iou']<.60:notes.append('Review footprint identity and splits before using later data.')
  if r.get('first_use') and r['first_use']>2005:notes.append('Later first-use year. Check for replacement, rebuilding or registration lag.')
  if h['height_for_preview_m'] is None:notes.append('No preview height. Investigate instead of assigning the height of a nearby structure.')
  rings=r['geometry_3301']['coordinates']
  local=[[[round(e-643000,4),round(6598500-n,4)] for e,n in ring] for ring in rings]
  return dict(id=k,target='2005-06',status='unreviewed',upstream_action=action,automatic_placement=False,checks=notes,
    town_frame='EPSG:3301 in metres. X=E-643000, Y=absolute elevation, Z=6598500-N. Check winding after conversion.',
    town_xz_closed_rings=local,building_record=r,height_record=h,
    timeline=[t for t in self.timeline if k in t.get('anchors',[])],
    evidence={key:v.get(k,[]) for key,v in self.tables.items()},
    research_needed={v:None for v in ['presence_in_june','physical_system','roof_and_parapet','floor_spacing','floor_datum','front','rear','end_1','end_2','entrances','raised_parts','window_joinery','balconies','finish','yard_objects','access','landscape','known_changes','validation_views']},
    observations=[],inferred_model_choices=[],conflicts=[],unresolved=[])
 def cutout(self,coords,folder):
  from PIL import Image
  W,S,E,N=coords;res=.5;im=Image.new('RGB',(int((E-W)/res),int((N-S)/res)),(215,217,211));sources=[]
  for t in self.tiles:
   l,b,r,u=t['bbox_3301'];a=max(W,l);c=max(S,b);d=min(E,r);f=min(N,u)
   if a>=d or c>=f:continue
   assert t['pixel_m']==res
   with Image.open(self.path/'maps'/(t['id']+'.jpg')) as x:
    tile=x.crop(tuple(int(i/res) for i in [a-l,u-f,d-l,u-c]))
    im.paste(tile,(int((a-W)/res),int((N-f)/res)));sources.append(t['id'])
  im.save(folder/'aerial-2005.png')
  (folder/'aerial-2005.pgw').write_text(f'0.5\n0\n0\n-0.5\n{W+.25}\n{N-.25}\n')
  return dict(year=2005,credit='Maa- ja Ruumiamet, 2005 orthophotography, of2005',tiles=sources,bbox_EPSG3301_W_S_E_N=coords,pixel_m=.5,uncovered='grey')
 def ground(self,coords,folder):
  west,south,east,north=coords
  g=self.grid;W,H=g['width'],g['height'];x,y=g['first_center_E_N'];d=g['cell_m']
  count=0
  with (folder/'context-ground.csv').open('w',newline='') as f:
   writer=csv.writer(f);writer.writerow(['E_3301','N_3301','z_2009_m','sample_year','spacing_m'])
   for j in range(max(0,math.ceil((y-north)/d)),min(H,1+math.floor((y-south)/d))):
    for i in range(max(0,math.ceil((west-x)/d)),min(W,1+math.floor((east-x)/d))):
     z=struct.unpack_from('<f',self.terrain,(j*W+i)*4)[0]
     if z==g['nodata'] or not math.isfinite(z):continue
     writer.writerow([x+i*d,y-j*d,round(z,3),2009,d]);count+=1
  return count
 def project(self,k,folder,margin=32,aerial=True):
  p=self.packet(k);folder=Path(folder);folder.mkdir(parents=True,exist_ok=True)
  if list(folder.iterdir()):raise SystemExit('Output directory is not empty. Use a fresh directory to protect earlier observations.')
  bbox=extent(self.b[k],margin)
  if aerial:p['aerial_crop']=self.cutout(bbox,folder)
  p['site_context']={'grid_valid_samples':self.ground(bbox,folder),'spacing_m':5,'date':2009,'use':'Slope and setting only. Missing cells omitted. No tread or threshold measurements.'}
  put(folder/'candidate.json',p)
  with (folder/'evidence.csv').open('w',newline='',encoding='utf-8') as f:
   csv.writer(f).writerow(['id','element','side_or_station','attribute','source_id','source_link','source_date','observation','inference','model_value','unit','confidence','meaning_for_June_2005','conflict_or_next_check'])
  print(k,self.b[k]['locator'],p['upstream_action'],'->',folder)
 def validate(self):
  assert set(self.b)==set(self.h)
  counts=Counter()
  for k,r in self.b.items():
   p=self.packet(k);assert p['id']==k==p['height_record']['id']
   assert not p['automatic_placement'] and not any(p['research_needed'].values())
   for ring in p['town_xz_closed_rings']:
    assert len(ring)>=4 and ring[0]==ring[-1],k
   json.dumps(p,allow_nan=False)
   counts[p['upstream_action']]+=1
  print(len(self.b),'unique candidates checked',dict(counts))
if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('id',nargs='?');cli.add_argument('--data',type=Path,default=HERE/'town');cli.add_argument('--out',type=Path);cli.add_argument('--margin',type=int,default=32)
 cli.add_argument('--no-aerial',action='store_true');cli.add_argument('--check',action='store_true');cli.add_argument('--find')
 args=cli.parse_args();idx=Index(args.data)
 if args.check:idx.validate()
 if args.find:
  for k,r in idx.b.items():
   if args.find.casefold() in str(r['locator']).casefold():print(k,r['locator'],r['action'])
 if args.id:
  if args.id not in idx.b:cli.error('Use a full ID from this edition. Search with --find.')
  if args.margin<0:cli.error('Margin must be nonnegative.')
  idx.project(args.id,args.out or Path('cases')/args.id,args.margin,not args.no_aerial)
 if not (args.check or args.find or args.id):cli.print_help()
