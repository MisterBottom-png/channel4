from pathlib import Path
import base64,gzip,json,io,subprocess
from PIL import Image
w=Path('work')
def enc(b):return base64.b64encode(b).decode()
def data(p):return json.loads((w/(p+'.json')).read_text())
def still(p):
 img=Image.open(w/(p+'.png') if (w/(p+'.png')).exists() else Path('renders')/(p+'.jpg')).convert('RGB');img.thumbnail((864,1296) if p=='close' else (1458,972));b=io.BytesIO();img.save(b,quality=88,format='JPEG');return enc(b.getvalue())
subprocess.run(['./node_modules/.bin/esbuild','app.js','--bundle','--minify','--outfile=bundle.js','--legal-comments=inline'],cwd=w,check=True)
pack={a:data(a) for a in ['steps','profiles' if (w/'profiles.json').exists() else 'profile']}
if 'profile' in pack:pack['profiles']=pack.pop('profile')
pack['images']={p:still(p) for p in ['swingHero','swingWide','oct','swingLow','match','close','western','frame','westframe','court','entrance','back','street','site','low'] if (w/(p+'.png')).exists() or (Path('renders')/(p+'.jpg')).exists()}
pack['swing']=data('swing')
pack['poles']={str(i):enc(Path('analysis/204_0'+str(i)+'.jpg').read_bytes()) for i in [473,476,477]}
import csv
rows=list(csv.DictReader(open('analysis/swing-returns.csv')))
pack['swingPoints']={str(y):[[float(r['local_x_m']),float(r['elevation_m'])-49,float(r['local_z_m'])] for r in rows if r['survey']==str(y)] for y in [2019,2021]}
pack['westphoto']=enc(Path('history/data/289_8979.JPG').read_bytes())
pack['closeup']=enc(Path('history/data/161_6121.JPG').read_bytes())
pack['january']=enc(Path('history/data/161_6119.JPG').read_bytes())
pack['ortho']=enc((w/'ortho.jpg').read_bytes())
pack.update({'mesh':enc(gzip.compress((w/'full.glb').read_bytes(),compresslevel=5)),'las2019':enc((w/'las2019.bin').read_bytes()),'las2021':enc((w/'las2021.bin').read_bytes())})
if (w/'top.jpg').exists():pack['top']=enc((w/'top.jpg').read_bytes())
html=(w/'ui.html').read_text().replace('@@ORTHO@@',enc((w/'ortho.jpg').read_bytes())).replace('@@JSON@@',json.dumps(pack,separators=(',',':'))).replace('@@JS@@',(w/'bundle.js').read_text().replace('</script','<\\/script'))
html=html.replace('</body>','<!-- '+(w/'node_modules/three/LICENSE').read_text()+' -->\n</body>')
out=Path('out/Mae20-June2005.html');out.write_text(html);print(out,len(html))
