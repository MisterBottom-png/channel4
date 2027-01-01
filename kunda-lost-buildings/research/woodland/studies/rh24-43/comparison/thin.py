"""Which mapped Kunda depressions still give a signal at the Finnish mean density?
Uses a fixed seed, 30 independent subsamples of the same acquisition, not independent surveys.
"""
from spacing import D,north,slots,write,np
import relief_pair as pair
from PIL import Image
from pathlib import Path
from tempfile import TemporaryDirectory
import sys,contextlib,io

def run(folder):
    site=(640460,6598320)
    p=np.vstack(list(pair.window(folder/'598640_2021_madal.laz',*site)))
    rate=46103/1404497
    rng=np.random.default_rng(430106)
    points=north|slots
    samples=[]
    with TemporaryDirectory()as d:
        pair.D=Path(d)
        for i in range(30):
            # Include a buffer in the thinning, same as the full raster calculation.
            q=p[rng.choice(len(p),int(len(p)*rate),replace=False)]
            with contextlib.redirect_stdout(io.StringIO()):
                row=pair.make('sample',site,'EPSG:3301',q)
            a=np.asarray(Image.open(Path(d)/'sample.tif'))
            samples.append([i+1,row[5]]+[a[int(site[1]+160-v.imag),int(v.real-site[0]+160)] for v in points.values()])
    write('thinning.csv',[['trial','per_sqm',*points]]+samples)
    vals=np.array(samples)[:,2:]
    for key,v in [('N',vals[:,:9]),('L',vals[:,9:])]:
        print(key,'cells, nodata, negative, <= -20cm, min / median / max (cm)',v.size,
              (v==-32768).sum(),((v<0)&(v!=-32768)).sum(),((v<=-20)&(v!=-32768)).sum(),
              np.percentile(v[v!=-32768],[0,50,100]))

if __name__=='__main__':run(Path(sys.argv[1]))
