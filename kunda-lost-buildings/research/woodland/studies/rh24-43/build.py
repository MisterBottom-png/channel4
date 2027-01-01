"""Build the standalone atlas from the seven georeferenced crops and the two lidar surfaces.
Dependencies: NumPy, Pillow. The adjacent 113-690 study supplies the original relief renders.
"""
import base64
import io
import json
from PIL import Image
from measure import ROOT, MAPS, rows, measure, geometry, project
import numpy as np

def jpg(im):
    stream=io.BytesIO()
    im.save(stream,format='JPEG',quality=93,subsampling=0)
    return 'data:image/jpeg;base64,'+base64.b64encode(stream.getvalue()).decode()

def main():
    T,pts = measure()
    lines,_ = geometry(T,pts)
    byid={r['id']:r for r in rows('distances.csv')}
    sections={(r['year'],r['id']):r for r in rows('sections.csv') if r['threshold']=='0.2'}
    maps={}
    # The display area covers 8640 m x 5760 m. Crops preserve the original raster sample order.
    grid=np.array([[6,0,636980],[0,-6,6601530],[0,0,1]])
    for r in rows('sources.csv'):
        k=int(r['sheet'])
        v=np.linalg.inv(T[k]) @ grid
        v[:2,2]-=[int(r['crop_left']),int(r['crop_top'])]
        im=Image.open(ROOT/'geo'/r['geotiff'])
        xy=project(v,[[0,0],[1440,0],[1440,960],[0,960]])
        assert np.all(xy>=0) and np.all(xy<im.size)
        tile=im.transform((1440,960),Image.Transform.AFFINE,v[:2].ravel(),resample=Image.Resampling.BICUBIC)
        maps[k]=[jpg(tile),r['catalogue']]
    # These are high-resolution local elevation differences, not absolute depths.
    for year in [2019,2021]:
        a=np.array(Image.open(ROOT/'geo'/f'relief-{year}.tif')).astype('int32')
        field=a.astype(float)*.01
        stops=[-1.6,-.90,-.46,-.20,-.10,0,.15,.4,.7]
        colors=np.array([[8,31,62],[10,71,112],[10,123,150],[93,178,180],[173,213,201],[246,242,219],[232,202,145],[187,108,58],[112,52,32]])
        rgb=np.dstack([np.interp(field,stops,c) for c in colors.T])
        rgb[a==-32768]=[211,215,209]
        maps[year]=[jpg(Image.fromarray(rgb.astype('uint8'))),'https://geoportaal.maaruum.ee/est/ruumiandmed/korgusandmed-p114.html']
    pits={}
    for name,p in pts.items():
        field={}
        for year in ['2019','2021']:
            r=sections[year,name]
            img=ROOT.parent/'113-690'/'relief'/f'{name}-{year}.png'
            if not img.exists():
                img=ROOT/'relief'/img.name
            field[year]=[jpg(Image.open(img)),float(r['cut_L']),float(r['cut_W']),float(r['depth'])]
        pits[name]={'p':p.tolist(),'d':byid[name],'z':field}
    payload={'maps':maps,'pits':pits,'lines':{k:v.tolist() for k,v in lines.items()}}
    html=(ROOT/'reader.html.in').read_text(encoding='utf-8')
    comparison=(ROOT/'comparison'/'Kunda-Koverhar.jpg').read_bytes()
    html=html.replace('__COMPARE__','data:image/jpeg;base64,'+base64.b64encode(comparison).decode())
    (ROOT/'Kunda-1944.html').write_text(html.replace('__GEO_DATA__',json.dumps(payload,separators=(',',':'))),encoding='utf-8')

if __name__=='__main__':main()
