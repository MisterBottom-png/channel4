"""Generate registered raster and site data with no resampling of the archive scan.
Run as python gis.py /path/to/T314-1018-00065.tif. Use the NARA TIFF in sources-full.csv.
"""
import csv,json,sys,hashlib
import numpy as np
from pathlib import Path
import rasterio as rio
from affine import Affine
from pyproj import Transformer
base=Path(__file__).parent
def read(n):
 with (base/n).open(encoding='utf-8-sig') as f:return list(csv.DictReader(f))
a=read('data/matrix65.csv')
s=read('data/sites65.csv')
m=np.array([[float(r[k]) for k in ('east','north','homogeneous')]for r in a])
out=base/'gis';out.mkdir(exist_ok=True)
g=out/'relative';g.mkdir(exist_ok=True)
path=Path(sys.argv[1])
assert hashlib.sha256(path.read_bytes()).hexdigest()==read('sources-full.csv')[-1]['sha256']
M=Affine(*m.T[:2].ravel())
with rio.open(path) as src:
 z=src.read(1);H,W=z.shape
# Cell edges in original TIFF -> pixel centres in the oriented 3030 px JPEG -> L-EST97.
grid=M*Affine(0,-3030/H,3029.5,2796/W,0,-.5)
fn=out/'Planpause-a-1944.tif'
with rio.open(fn,'w',driver='GTiff',width=W,height=H,count=1,dtype=z.dtype,crs='EPSG:3301',
              transform=grid,compress='deflate',tiled=True,predictor=2) as dst:
 dst.write(z,1)
 dst.update_tags(SOURCE='NARA 317603052, object 65 / T314-1018, 5 May 1944. Unresampled',ACCURACY='Kunda and Toolse only, 12 GCPs, LOO RMS 59 m. No shelter positions in legend.')
inv=Transformer.from_crs(3301,4326,always_xy=True)
pts=[];dem=np.load(base/'data'/'Kunda-grid.npz')
radius={r['id']+'_'+r['year']:float(r['r_max_m']) for r in read('data/reach.csv') if r['sigma_m']=='0.3' and r['threshold_m']=='0.2' and r['adjacency']=='8'}
with rio.open(fn)as src:
 assert np.array_equal(src.read(1),z)
 for i,(r,ref) in enumerate(zip(read('data/centres.csv'),s)):
  k=r['id'];assert k==ref['id']
  x,y=float(r['easting']),float(r['northing']);u,v=~src.transform*(x,y)
  assert abs(3030-v*3030/H-.5-float(ref['ax']))<.006
  assert abs(u*2796/W-.5-float(ref['ay']))<.006
  lon,lat=inv.transform(x,y)
  assert abs(lon-float(r['longitude']))<1e-5 and abs(lat-float(r['latitude']))<1e-5
  p={'id':k,'source':'Maa- ja Ruumiamet, 2019 / 2021','origin':'unknown','road_est_m':round(float(ref['a_road'])/10)*10,'R19_m':radius[k+'_2019'],'R21_m':radius[k+'_2021']}
  pts.append(dict(type='Feature',geometry=dict(type='Point',coordinates=[lon,lat]),properties=p))
  t=Affine(.1,0,x-14.05,0,-.1,y+14.05)
  with rio.open(g/(k+'.tif'),'w',driver='GTiff',width=281,height=281,count=2,dtype='float32',crs='EPSG:3301',transform=t,compress='deflate',predictor=3)as dst:
   for j,yr in enumerate(('2019','2021'),1):
    dst.write(dem[yr][i].astype('float32'),j)
    dst.set_band_description(j,'Detrended ground height (m), '+yr)
  with rio.open(g/(k+'.tif'))as dst:assert np.allclose(dst.xy(140,140),(x,y),rtol=0,atol=.00001)
(out/'pits.geojson').write_text(json.dumps(dict(type='FeatureCollection',features=pts),indent=2))
print('GeoTIFF matches original pixels, verified 16 coordinates and centred rasters')
