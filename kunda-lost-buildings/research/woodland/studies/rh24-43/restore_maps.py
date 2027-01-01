"""Re-create a GeoTIFF from a locally saved archive source listed in data/sources.csv.
Usage: python restore_maps.py 202 /local/path/to/T314-1018-202.tif /desired/output/folder
This works on any of the seven images, including the Rahvusarhiiv regional JPEG.
"""
import argparse
import hashlib
from pathlib import Path
import numpy as np
from PIL import Image
import rasterio
from affine import Affine
from measure import fit, rows, GRID, DATA
def restore(number,src,out):
    r=next(item for item in rows('sources.csv')if item['sheet']==number)
    if hashlib.sha256(src.read_bytes()).hexdigest()!=r['sha256']:
        raise ValueError('Different source bytes. Check the URL, crop and dimensions before using this registration.')
    p=np.loadtxt(DATA/('ties'+number+'.csv'),delimiter=',',skiprows=1)
    t=GRID@np.linalg.inv(fit(p))
    x,y,w,h=[int(r['crop_'+key])for key in ('left','top','width','height')]
    pixels=np.array(Image.open(src).crop((x,y,x+w,y+h)))
    a=np.moveaxis(pixels,2,0)if pixels.ndim==3 else pixels[None,:,:]
    transform=Affine(*t[:2].ravel())*Affine.translation(x-.5,y-.5)
    out.mkdir(exist_ok=True,parents=True)
    file=out/r['geotiff']
    if file.exists():raise FileExistsError(file)
    with rasterio.open(file,'w',driver='GTiff',width=w,height=h,count=len(a),dtype='uint8',
                       crs='EPSG:3301',compress='deflate',transform=transform)as ds:
        ds.write(a)
        ds.update_tags(catalogue=r['catalogue'],source=r['source'],source_origin_x=x,source_origin_y=y,
           description='Kunda, registered historical fragment. Not BArch RH 24-43/106 or /107.')
if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('sheet')
    cli.add_argument('source',type=Path)
    cli.add_argument('output_folder',type=Path)
    args=cli.parse_args()
    restore(args.sheet,args.source,args.output_folder)
