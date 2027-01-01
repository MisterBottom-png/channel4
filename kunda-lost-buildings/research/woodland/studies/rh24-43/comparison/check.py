"""Small reproducibility checks against the delivered tables and relief rasters."""
from spacing import read, fin, sample, slots, north
from shapes import D, np
from PIL import Image
import rasterio, csv

layouts=read('layouts.csv')
for name,n,err in [('N',126,11.52),('A-F',15,20.10),('L',126,20.56),('N+L',3060,9.08)]:
    group=[r for r in layouts if r['group']==name and r['model']=='square64']
    assert len(group)==n
    assert min(float(r['rms_vertex_m'])for r in group)==err
    assert len({tuple(sorted(r['order'].split())) for r in group})==n
    for row in group:
        pts=[(north|slots).get(k) for k in row['order'].split()]
        if None not in pts:
            assert np.allclose(abs(np.array(pts)-np.roll(pts,-1)),[float(x) for x in row['side_lengths_m'].split()],atol=.051)
for name,epsg in [('Koverhar42',3067),('OjakulaN',3301)]:
    with rasterio.open(D/(name+'.tif'))as raster:
        assert raster.crs.to_epsg()==epsg and raster.shape==(320,320)
        assert tuple(raster.res)==(1,1)
a=sample('Koverhar42',fin,287809,6644987,'Koverhar42.tif')
b=sample('N+L',north|slots,640460,6598320,'OjakulaN.tif')
assert sum(r[6]<0 for r in a)==21 and sum(r[7]<0 for r in a)==22
assert np.allclose([np.median([r[5]for r in g])for g in [a,b]],[12.815,25.555])
with open(D/'spacing.csv') as f:
    assert list(csv.reader(f))[1:41]==[[str(x) for x in r]for r in a+b]
assert len(read('thinning.csv'))==30
for prefix,n in [('N',270),('L',250)]:
    vals=[int(v)for r in read('thinning.csv')for k,v in r.items()if k.startswith(prefix)]
    assert len(vals)==270 and -32768 not in vals and sum(v<=-20 for v in vals)==n
assert int(read('random_check.csv')[0]['as_close_or_closer'])==8696
for y in ['2019','2021']:
    group=[r for r in read('slot-banks.csv')if r['year']==y and r['id'].startswith('L')]
    assert len(group)==9 and sum(float(r['deltaRoad'])<=40 for r in group)==8
    if y=='2021': assert sum(float(r['width'])<4 for r in group)==8
assert Image.open(D/'Kunda-Koverhar.jpg').size==(1600,1930)
print('Checked combinations, map marks, spacing, thinning controls and low banks.')
