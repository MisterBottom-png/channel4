"""Write a single-file, read-only snapshot of research progress."""
from pathlib import Path
import json, base64, io, math
BASE=Path(__file__).resolve().parents[1]
def parse(f):return json.loads(Path(f).read_text(encoding='utf-8-sig'))
def build_basemap():
 from PIL import Image
 tile=BASE/'reference/town/maps'
 def webp(im,q):
  b=io.BytesIO();im.save(b,'WEBP',quality=q,method=3)
  return base64.b64encode(b.getvalue()).decode()
 out=[];overview=Image.new('RGB',(1350,1350))
 for t in parse(tile/'tiles.json'):
  with Image.open(tile/(t['id']+'.jpg')) as orig:
   v=orig.resize((1800,1800),Image.Resampling.LANCZOS)
   e,s,x,n=t['bbox_3301'];u=(e-641000);y=6601800-n
   overview.paste(v.resize((450,450),Image.Resampling.LANCZOS),(u//4,y//4))
   out.append([u,y,1800,webp(v,79)])
 out.insert(0,[0,0,5400,webp(overview,77)])
 (BASE/'tools/tiles.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf-8')
def render(A,M,C,B,H,states,review,order):
 features={}
 for s in ['lines','land','labels','symbols','circular-tops']:
  for line in (BASE/'data/context'/(s+'.jsonl')).read_text(encoding='utf-8').splitlines():
   f=json.loads(line);features[f['id']]=f.get('kirjeldus',f.get('feature'))
 from collections import Counter
 data={}
 for k in order:
  if k in C:
   c=C[k];data[k]=dict(title='Survey square '+k,zone='Boundary sweep',kind='Area review',status=states[k],outcome=review.get(k),box=c['bbox'],near=c['touching'],a=round(c['area_m2']),points=c['point_leads'])
   continue
  m=M[k];b=B.get(k,{})
  data[k]=dict(title=m['where'],zone=m['zone'],kind=m['kind'],status=states[k],outcome=review.get(k),box=m['bbox'],geo=b.get('geometry_3301',{}).get('coordinates'),near=[n for n,d in m['neighbours']],same=m['same_locator'],cell=m['cell'],hints=m['checks'],context=dict(Counter(features[p] for p,d in m['context'])),size=[b.get('long_m'),b.get('short_m')],year=b.get('epk_year'),act=m['action'],ev=b.get('aerial05'),edge=H.get(k,{}).get('offsets_to_check_2019'),note=b.get('note') or m.get('why'))
 data0=dict(rows=data,boundary=parse(BASE/'reference/town/database/boundary-3301.json')['coordinates'])
 hf=BASE/'tools/map_template.html'
 html=hf.read_text(encoding='utf-8').replace('@@DATA@@',json.dumps(data0,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')).replace('@@TILES@@',(BASE/'tools/tiles.json').read_text(encoding='utf-8'))
 (A/'Kunda-2005-Research-Map.html').write_text(html,encoding='utf-8')
if __name__=='__main__':build_basemap()
