"""Disentangle acquisition of the ordinary attack detector from recovery.
Vary exposure to overlapping contacts under the same general loss."""
from pathlib import Path
import sys
import learn
from transfer5 import core
# Train on a longer, less skewed schedule. Keep the final weakness-aware
# adjustment separate so it can be removed in a controlled comparison.
steady={**core,'columns':'body+tone','epochs':48,'batch':2390,'sample':315000,
    'first':1.26,'broad':3.5,'width':[30],'weak':1.1,'ghost':1.45,'low':1.25,
    'other':1.32,'nearest':1.18,'mining':.47,'distill':.235,'prior':'crispBody2',
    'wire':.085,'contrast':.33,'stress':.18,'exchange':.27,'density':1.,'dropout':.102}
overlap={**steady,'exchange':.45,'repeat':.16,'nearest':1.6,'other':1.84,
    'mining':.78,'duo':1.32,'wire':.19,'contrast':.68,'seed':123579}
focus={**steady,'wire':.195,'contrast':.34,'stress':.32,'other':1.55,
   'low':1.21,'weak':1.7,'ghost':2.17,'exchange':.48,'seed':42518}
choices={
 'rest':steady,
 'restNoise':{**steady,'columns':'body+noise','width':[29]},
 'restAir':{**steady,'columns':'body+air'},
 'restSingle':{**steady,'exchange':0},
 'coincident':overlap,
 'coincidentAir':{**overlap,'columns':'body+air'},
 'coincidentNoise':{**overlap,'columns':'body+noise','width':[29]},
 'coincidentSoft':{**overlap,'pair':.008},
 'active':focus,
 'activeAir':{**focus,'columns':'body+air'},
 'activeNoise':{**focus,'columns':'body+noise','width':[29]},
 'activeFocal':{**focus,'loss':'focal','distill':.071,'mining':.33}
}
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:learn.run(root,cache,key,choices[key])
