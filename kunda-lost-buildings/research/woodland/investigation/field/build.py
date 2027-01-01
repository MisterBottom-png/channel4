"""Rebuild the offline browser file from the study tables and local map assets."""
from pathlib import Path
import base64, json, csv, re, sys, math
p=Path(__file__).resolve().parent
def read(n):
 return list(csv.DictReader(open(p.parent/n,encoding='utf8')))
def web(k):
 return 'data:image/webp;base64,'+base64.b64encode((p/'assets'/(k+'.webp')).read_bytes()).decode()
places=read('data/centres.csv')
def selected(n,t):
 return {r['id']:r for r in read(n) if r['year']=='2021' and (not t or r['threshold']=='0.2')}
xy=selected('results/sections.csv',True)
az=selected('results/bank-main.csv',False)
defs=json.loads((p/'words.json').read_text())
pins={}
for r in places:
 k=r['id']
 def fl(c):return round(float(xy[k][c]),1)
 pins[k]={'xy':[round(float(r['northing'])-6597600,2),round(float(r['easting'])-640200,2)],'coords':format(float(r['latitude']),'.6f')+', '+format(float(r['longitude']),'.6f'),'image':web(k),'cut':[fl('cut_L'),fl('cut_W'),fl('depth')],'bed':[fl('bottom_L'),fl('bottom_W')],'angle':int(az[k]['azimuth']) if k in az else None,'desc':defs[k]}
cuts=[{'xy':[round(float(r['north'])-6597600,2),round(float(r['east'])-640200,2)],'id':r['feature'],'size':round(float(r['length_m']),1),'angle':float(r['bearing_deg'])} for r in read('data/slender.csv') if r['scan']=='2021']
source=(p/'atlas.html').read_text()
lib=(p/'leaflet.js').read_text().split('//# sourceMappingURL=')[0]
css=re.sub(r'url\(images/[^)]+\)','none',(p/'leaflet.css').read_text())
replace={'VENDOR_CSS':css,'VENDOR_JS':lib,'LICENSE':(p/'LICENSE').read_text(),'CSS':(p/'field.css').read_text(),'SCRIPT':(p/'field.js').read_text(),'SITES':json.dumps(pins,ensure_ascii=False),'CUTS':json.dumps(cuts),'BOUNDARY':(p/'assets/boundary.json').read_text(),'LAYERS':json.dumps({str(y):web(str(y)) for y in (2021,2019,2025,2014,2013,1970,1948,1931,1897)})}
for k,v in replace.items():source=source.replace('@@'+k+'@@',v)
assert '@@' not in source
dest=Path(sys.argv[1]) if len(sys.argv)>1 else p/'Kunda-field-atlas.html'
dest.write_text(source)
print(dest,dest.stat().st_size)
