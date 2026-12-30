"""One fixed three-way operating slope per architecture, never per file.
A conventional equal mixture, weighting one or the other for everything,
or specializing the snare vs the bass and metallic attacks.
"""
from pathlib import Path
import sys
from duet import pilot,options
from family import params,general,strike
from narrow import common,light

ratios={'equal':[.5]*3,'lead':[.7]*3,'tail':[.3]*3,'mid':[.35,.7,.35],'outer':[.65,.3,.65]}
series={**options,
 'liveA':('restNoise','singleSource'),
 'liveB':('restAir','singleSource'),
 'liveC':('coincidentAir','singleSource'),
 'liveD':('rest','widerNoise'),
 'liveE':('rest','widerAir'),
 'liveF':('coincident','widerAir'),
 'liveG':('active','widerAir'),
 'liveH':('activeNoise','singleSource'),
 'liveI':('activeAir','singleSource'),
 'liveJ':('activeNoise','renewed'),
 'liveK':('activeFocal','singleSource'),
 'liveL':('coincidentSoft','singleSource'),
 'liveM':('restSingle','widerAir'),
 'liveN':('restNoise','renewed'),
 'liveO':('coincidentNoise','renewed')}
catalog={k+w:v for k,v in series.items() for w in ratios}
weights={k+w:t for k in series for w,t in ratios.items()}

base=[general[1],general[2],general[5],common[2],common[3],general[6],common[4]]
quiet=[strike[1],light[2],light[0],light[3],light[5],
    (1.55,.42,.71,2.45,.16,.13,.25),
    (.78,.29,.80,3.,0.,.14,.28)]
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[6:],sys.argv[3],int(sys.argv[4]),catalog,params(base,quiet),weights,sys.argv[5])
