"""Kit and accompaniment transfer. Identity-matched scheduled training,
two different sources, all restricted to the learning folds."""
from pathlib import Path
import sys
import learn
from width import foundation

core={**foundation,'columns':'body+tone','epochs':39,'seed':221908,'weak':2.2,'ghost':2.6,
   'other':1.68,'nearest':1.6,'positive':1.,'distill':.21,'sample':182272,'stress':.20,'wire':.17}
options={
    'singleSource':core,
    'renewed':{**core,'repeat':.66},
    'additional':{**core,'exchange':.66},
    'multiple':{**core,'exchange':.44,'repeat':.22},
    'widerNoise':{**core,'columns':'body+noise','exchange':.46},
    'widerAir':{**core,'columns':'body+air','exchange':.46},
    'widerShift':{**core,'columns':'broad+tone','exchange':.46},
    'widerMix':{**core,'columns':'body+tone','exchange':.46,'rate':.04,'ramp':.72,'focus':4.},
    'widerPlain':{**core,'columns':'body+tone','exchange':.46,'distill':0.,'mining':0.},
    'widerFocal':{**core,'columns':'body+tone','exchange':.46,'loss':'focal','distill':.095,'mining':.3},
}
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:learn.run(root,cache,key,options[key])
