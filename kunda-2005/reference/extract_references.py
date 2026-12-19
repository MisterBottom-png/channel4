from pathlib import Path
import base64,re,json,sys
data=Path(sys.argv[1] if len(sys.argv)>1 else 'out/Mae20-June2005.html').read_text()
pack=json.loads(re.search(r'<script id="assets" type="application/json">(.*?)</script>',data,re.S).group(1))
p=Path('history/data');p.mkdir(exist_ok=True,parents=True)
for key,f in [('january','161_6119.JPG'),('closeup','161_6121.JPG'),('westphoto','289_8979.JPG')]:
 if not (p/f).exists():(p/f).write_bytes(base64.b64decode(pack[key]))

out=Path('analysis')
out.mkdir(exist_ok=True)
for k,b in pack['poles'].items():
 target=out/('204_0'+str(k)+'.jpg')
 if not target.exists(): target.write_bytes(base64.b64decode(b))
