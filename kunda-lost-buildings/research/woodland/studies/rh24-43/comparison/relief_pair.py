"""Recompute the equal-scale Koverhar and Kunda crops from class 2 returns.
python relief_pair.py /path/to/LAZ-directory
"""
import sys,csv,hashlib
import numpy as np
from pathlib import Path
from scipy import ndimage as ndi
import laspy
import rasterio
from rasterio.transform import from_origin
D=Path(__file__).resolve().parent

def window(path,x,y):
    with laspy.open(path)as src:
        for a in src.chunk_iterator(600000):
            e,n=map(np.asarray,(a.x,a.y))
            t=(np.asarray(a.classification)==2)&(abs(e-x)<180)&(abs(n-y)<180)
            if t.any():yield np.c_[e[t],n[t],np.asarray(a.z)[t]]

def make(name,xy,crs,p):
    x,y=xy
    r=180
    i=np.floor(xy[1]+r-p[:,1]).astype(int)
    j=np.floor(p[:,0]+r-xy[0]).astype(int)
    ok=(i>=0)&(i<360)&(j>=0)&(j<360)
    c=np.zeros((360,360));s=c.copy()
    np.add.at(c,(i[ok],j[ok]),1)
    np.add.at(s,(i[ok],j[ok]),p[ok,2])
    z=s/np.maximum(c,1);valid=(c>0).astype(float)
    def mean(sig):return ndi.gaussian_filter(z,sig)/np.maximum(ndi.gaussian_filter(valid,sig),1e-10)
    rel=mean(1.15)-mean(5)
    missing=ndi.distance_transform_edt(~valid.astype(bool))>3
    a=np.rint(rel*100).astype('int16')
    a[missing]=-32768
    with rasterio.open(D/(name+'.tif'),'w',driver='GTiff',width=320,height=320,count=1,dtype='int16',
                       compress='deflate',crs=crs,nodata=-32768,transform=from_origin(x-160,y+160,1,1)) as out:
        out.write(a[20:-20,20:-20],1)
        out.set_band_description(1, 'Local relief, cm. Gaussian means at 1.15 m minus 5 m')
    den=c[20:-20,20:-20]
    print(name,den.mean(),int(den.sum()),'missing %',missing[20:-20,20:-20].mean()*100)
    return [name,x,y,crs,int(den.sum()),round(den.mean(),4),int(missing[20:-20,20:-20].sum())]

def main(folder):
    samples=[['name','easting','northing','crs','ground_points','per_sqm','missing_cells']]
    for name,xy,crs,files in [('Koverhar42',(287809,6644987),'EPSG:3067',['K3443A3.laz','K3443A4.laz']),('OjakulaN',(640460,6598320),'EPSG:3301',['598640_2021_madal.laz'])]:
        xyz=np.vstack([q for f in files for q in window(folder/f,*xy)])
        samples.append(make(name,xy,crs,xyz))
    with open(D/'density.csv','w',newline='')as f:csv.writer(f,lineterminator='\n').writerows(samples)
if __name__=='__main__':main(Path(sys.argv[1]))
