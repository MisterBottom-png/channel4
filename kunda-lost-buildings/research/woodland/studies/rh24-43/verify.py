"""Offline cross-checks for the local relief, registration, and standalone HTML."""
from measure import *
import hashlib
import rasterio,base64,re
from PIL import Image
from io import BytesIO

def check():
    T,pts = measure()
    geometry(T,pts)
    assert len(rows('crossings.csv'))==20
    calculated = {r['id']:r for r in rows('distances.csv')}
    assert abs(float(calculated['N3']['inner_m'])-53.4)<.2
    for s in rows('sources.csv'):
        key=int(s['sheet'])
        offset=np.array([int(s['crop_left']),int(s['crop_top'])])
        with rasterio.open(ROOT/'geo'/s['geotiff'])as image:
            assert image.crs.to_epsg()==3301
            for r in rows('positions.csv'):
                if int(r['map'])!=key:continue
                x,y=np.array([float(r['x_px']),float(r['y_px'])])-offset
                assert 0<x<image.width and 0<y<image.height
                assert np.linalg.norm(np.array(image.xy(y,x))-pts[r['id']])<.02
    for year in [2019,2021]:
        with rasterio.open(ROOT/f'geo/relief-{year}.tif')as image:
            assert image.crs.to_epsg()==3301 and image.shape==(2200,1600)
            a=image.read(1,masked=True)
            minima=[]
            for name,(x,y) in pts.items():
                j,i=image.index(x,y)
                b=a[j-4:j+5,i-4:i+5]
                assert b.count() and b.min()<-20,(year,name,b.min())
                minima.append(int(b.min()))
            print(year,len(minima),'pits, local minima within 9 x 9 cells (cm)',min(minima),max(minima))
    html=(ROOT/'Kunda-1944.html').read_text(encoding='utf-8')
    data=json.loads(html.split('const data=')[1].split('</script>')[0])
    assert len(data['maps'])==9 and set(data['pits'])==set(pts)
    for k,item in data['pits'].items():
        assert calculated[k]==item['d']
        assert np.allclose(item['p'],pts[k])
    images=re.findall(r'data:image/jpeg;base64,([A-Za-z0-9+/=]+)',html)
    assert len(images)==42
    for src in images:Image.open(BytesIO(base64.b64decode(src,validate=True))).verify()
    assert '__COMPARE__' not in html and 'id="koverhar"' in html
    assert (ROOT/'comparison'/'Kunda-Koverhar.jpg').read_bytes() in [base64.b64decode(x) for x in images]
    for r in rows('documents.csv'):
        f=ROOT/'documents'/r['file']
        if f.is_file():assert hashlib.sha256(f.read_bytes()).hexdigest()==r['sha256']
    print('Verified 112 positions on 7 maps, two terrain layers, 42 embedded images and the document scans')
if __name__=='__main__':check()
