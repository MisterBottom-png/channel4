"""Rebuild local relief from the two Maa- ja Ruumiamet dense tiles for each year.
Use Python with laspy[lazrs], numpy, scipy and rasterio. Pass the LAZ directory.
"""
from pathlib import Path
import csv,hashlib,sys
import laspy
import numpy as np
from scipy import ndimage as ndi
import rasterio
from rasterio.transform import from_origin
ROOT=Path(__file__).resolve().parent
X,Y=640200,6598600
W,H=1600,2200
def read_ground(year,folder,log):
    counts=np.zeros(H*W,dtype=np.int32)
    sums=np.zeros(H*W,dtype=np.float64)
    for tile in [597640,598640]:
        f=folder/f'{tile}_{year}_madal.laz'
        n=0
        with laspy.open(f) as reader:
            for a in reader.chunk_iterator(600000):
                ok=np.asarray(a.classification)==2
                x=np.floor((np.asarray(a.x)[ok]-X)*2).astype(int)
                y=np.floor((Y-np.asarray(a.y)[ok])*2).astype(int)
                accept=(x>=0)&(x<W)&(y>=0)&(y<H)
                ind=(y[accept]*W+x[accept])
                np.add.at(counts,ind,1)
                np.add.at(sums,ind,np.asarray(a.z)[ok][accept])
                n+=len(ind)
            nall=reader.header.point_count
        with f.open('rb') as stream:
            digest=hashlib.sha256()
            for chunk in iter(lambda:stream.read(1<<20),b''):digest.update(chunk)
        print(f.name,n,flush=True)
        log.append([f.name,nall,n,digest.hexdigest()])
    return counts.reshape(H,W),sums.reshape(H,W)
def make(year,folder,log):
    c,s=read_ground(year,folder,log)
    has=c>0
    z=s/np.maximum(c,1)
    def mean(sigma):
        return ndi.gaussian_filter(z,sigma)/np.maximum(ndi.gaussian_filter(has.astype(float),sigma),1e-10)
    r=mean(1.2)-mean(10.)
    missing=ndi.distance_transform_edt(~has)>3
    grid=np.round(100*r).astype('int16')
    grid[missing]=-32768
    path=ROOT/'geo'/f'relief-{year}.tif'
    with rasterio.open(path,'w',driver='GTiff',width=W,height=H,count=1,dtype='int16',
                       compress='deflate',crs='EPSG:3301',nodata=-32768,
                       transform=from_origin(X,Y,.5,.5)) as dst:
        dst.write(grid,1)
        dst.set_band_description(1, 'Local relief, cm. Gaussian means at 0.6 m minus 5 m')
        dst.update_tags(credit=f'Maa- ja Ruumiamet {year}, classified ground, 597640 and 598640')
if __name__=='__main__':
    log=[['tile','all_returns','class_2_in_window','sha256']]
    for year in [2019,2021]:make(year,Path(sys.argv[1]),log)
    with (ROOT/'data/laser.csv').open('w',newline='') as f:csv.writer(f,lineterminator='\n').writerows(log)
