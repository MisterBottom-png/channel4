"""List small pale roof-like blobs in the 4x 2005 crop made by gprep.py for a survey square.
Usage: python blobs.py GID SCRATCH E0 N0   (E0, N0 from gprep's georeference line: E = E0 + px/8, N = N0 - py/8)
Writes SCRATCH/GID-blobs.json (E, N, area_m2, width_m, height_m; axis-aligned box) and SCRATCH/GID-det.png with numbered boxes.
A blob list is only an index for looking: every item must be checked by eye in the native imagery before it is recorded."""
import sys, json
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage as ndi
gid,S,E0,N0=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4])
a=Image.open(f'{S}/{gid}-a05.png').convert('RGB'); A=np.asarray(a).astype(float)
mask=(A.mean(2)>150)&((A.max(2)-A.min(2))<60)
mask=ndi.binary_opening(mask,iterations=2)
lab,n=ndi.label(mask); rows=[]
for i,sl in enumerate(ndi.find_objects(lab),1):
    m=lab[sl]==i; area=m.sum()/64.0
    if area<3 or area>120: continue
    ys,xs=np.nonzero(m); cx=sl[1].start+xs.mean(); cy=sl[0].start+ys.mean()
    E=E0+cx/8; N=N0-cy/8
    rows.append((round(E,1),round(N,1),round(area,1),round((sl[1].stop-sl[1].start)/8,1),round((sl[0].stop-sl[0].start)/8,1)))
rows.sort(key=lambda r:(-r[1],r[0])); json.dump(rows,open(f'{S}/{gid}-blobs.json','w'))
d=ImageDraw.Draw(a)
for k,(E,N,ar,w,h) in enumerate(rows):
    x=(E-E0)*8; y=(N0-N)*8
    d.rectangle((x-w*4-2,y-h*4-2,x+w*4+2,y+h*4+2),outline='red'); d.text((x+w*4+3,y-6),str(k),fill='yellow')
a.save(f'{S}/{gid}-det.png')
for k,r in enumerate(rows): print(k,*r)
