"""Measure terrain contrasts at reviewed sites, using only class 2 LAZ points."""
from pathlib import Path
import json
import sys
import laspy
import numpy as np
from relief import load

ROOT = Path(__file__).resolve().parents[1]


def inspect(folder):
    reviews = json.loads((ROOT/'research/terrain_review.json').read_text())
    centres = np.array([[p[0]+.5, p[1]-.5] for p in reviews])
    observations = [[] for _ in reviews]
    for file in sorted(folder.glob('*.laz')):
        if not file.name.endswith(('_2012_tava.laz','_2018_tava.laz','_2022_tava.laz','_2024_mets.laz')):
            continue
        with laspy.open(file) as reader:
            valid = np.all((centres-reader.header.mins[:2]>=18) &
                           (reader.header.maxs[:2]-centres>=18),axis=1)
            if not valid.any():
                continue
            las = reader.read()
        ground = np.asarray(las.classification)==2
        x,y,z = [np.asarray(axis)[ground] for axis in (las.x,las.y,las.z)]
        print(file.name,len(z),flush=True)
        for i in np.flatnonzero(valid):
            cx,cy = centres[i]
            squared = (x-cx)**2+(y-cy)**2
            inner = squared<=9
            outer = (squared>=144)&(squared<=324)
            if inner.sum()<4 or outer.sum()<30:
                continue
            observations[i].append(dict(file=file.name,core=int(inner.sum()),ring=int(outer.sum()),
                delta=round(float(np.median(z[inner])-np.median(z[outer])),2)))
    # At sheet edges, assemble the complete 36 m window before taking medians.
    for i,(cx,cy) in enumerate(centres):
        squares = {f"{int(y//1000)%1000:03d}{int(x//1000):03d}"
                   for y in (cy-18,cy+18) for x in (cx-18,cx+18)}
        if len(squares)==1:
            continue
        for flight in ('2012_tava','2018_tava','2022_tava','2024_mets'):
            files = [folder/f'{s}_{flight}.laz' for s in sorted(squares)]
            if not all(f.exists() for f in files):
                continue
            core,ring = [],[]
            for file in files:
                las = laspy.read(file)
                g = np.asarray(las.classification)==2
                x,y,z = [np.asarray(axis)[g] for axis in (las.x,las.y,las.z)]
                squared = (x-cx)**2+(y-cy)**2
                core.extend(z[squared<=9])
                ring.extend(z[(squared>=144)&(squared<=324)])
            if len(core)>=4 and len(ring)>=30:
                observations[i].append(dict(file=files[0].name,other=files[1].name,
                    core=len(core),ring=len(ring),delta=round(float(np.median(core)-np.median(ring)),2)))
    return observations


def export(folder):
    candidates = {(640500+r['x'],6601700-r['y']):r for r in
                  json.loads((folder/'candidates.json').read_text())}
    reviews = json.loads((ROOT/'research/terrain_review.json').read_text())
    current = np.load(folder/'ground.npy',mmap_mode='r')
    earlier = load(folder,'_dem_1m_2017-2020.tif')
    flights = inspect(folder)
    yy,xx = np.mgrid[-18:19,-18:19]
    rad = np.hypot(xx,yy)
    out = []
    for (e,n,kind,name,notes,*manual),samples in zip(reviews,flights,strict=True):
        x,y = e-640500,6601700-n
        def contrast(grid):
            a = grid[y-18:y+19,x-18:x+19]
            return round(float(np.median(a[rad<=3])-np.median(a[(rad>=12)&(rad<=18)])),2)
        if manual:
            poly = manual[0]
        else:
            poly = [[640500.5+u,6601699.5-v] for u,v in candidates[e,n]['contour']]
        out.append(dict(e=e+.5,n=n-.5,poly=poly,kind=kind,name=name,notes=notes,
                        dtm=contrast(current),early=contrast(earlier),flights=samples))
    (ROOT/'data/terrain.json').write_text(json.dumps(out,ensure_ascii=False,indent=2,allow_nan=False)+'\n')


if __name__=='__main__':
    export(Path(sys.argv[1]))
