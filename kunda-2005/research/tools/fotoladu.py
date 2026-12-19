"""Fetch full-resolution regions of Maa- ja Ruumiamet Fotoladu oblique photos (deep-zoom tiles).
Usage: python fotoladu.py FILE_STEM CAMERA_DIR out.jpg [x0 y0 x1 y1] [--level-down N]
CAMERA_DIR is the second part of the index 'dir', e.g. nex7, a7r, a7r2, a7r3, a7r4.
Coordinates are full-resolution pixels. Without a box the whole frame is fetched at level-down 2."""
import sys, math, io, requests
from PIL import Image
SIZES={'a7r':(7360,4912),'nex7':(6000,4000),'a7r2':(7952,5304),'a7r3':(7952,5304),'a7r4':(9504,6336)}
B='https://fotoladu.maaruum.ee/'
def fetch(stem,cam,box=None,down=0):
    W,H=SIZES[cam]; zmax=math.ceil(math.log2(max(W,H))); z=zmax-down; s=2**down
    w,h=math.ceil(W/s),math.ceil(H/s)
    x0,y0,x1,y1=[int(v/s) for v in (box or (0,0,W,H))]
    out=Image.new('RGB',(x1-x0,y1-y0)); ses=requests.Session(); ses.headers['Referer']=B
    for tx in range(x0//256,(x1-1)//256+1):
        for ty in range(y0//256,(y1-1)//256+1):
            r=ses.get(f'{B}read_tiles.php?{stem}/{z}/{tx}_{ty}.jpg',timeout=60)
            if r.status_code!=200 or not r.content: raise SystemExit(f'tile {z}/{tx}_{ty} {r.status_code}')
            out.paste(Image.open(io.BytesIO(r.content)),(tx*256-x0,ty*256-y0))
    return out
if __name__=='__main__':
    a=sys.argv[1:]; down=0
    if '--level-down' in a: i=a.index('--level-down'); down=int(a[i+1]); del a[i:i+2]
    box=tuple(map(int,a[3:7])) if len(a)>=7 else None
    if box is None and down==0: down=2
    fetch(a[0],a[1],box,down).save(a[2],quality=92)
