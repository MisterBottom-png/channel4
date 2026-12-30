"""Configuration registry for frozen development comparisons."""
from pathlib import Path
import sys
import learn

# The same parents, source partitions and operating point selection.
control=dict(init='crispBody2',epochs=8,batch=2464,lr=.00165,dropout=.058,
    low=1.16,nearest=1.25,ghost=2.4,other=1.35,mining=0.,stress=.21,wire=.26,sample=174000)
dual={**control,'mining':.84,'other':1.68,'seed':556091,'ghost':3.7,'weak':1.3}
trials={
    'withoutWire':{**control,'wire':0},
    'wireBed':{**control,'velocity':'none'},
    'rescaled':{**control,'velocity':'scaled'},
    'genuine':{**control,'velocity':'soft'},
    'paired':control,
    'errorReplay':{**control,'mining':.84},
    'targetWeak':dual,
    'challenge':{**dual,'pair':.014},
    'rateAware':{**dual,'rate':.045,'ramp':.25,'focus':3.5},
    'pairedRate':{**dual,'pair':.014,'rate':.045,'ramp':.25,'focus':3.5},
}
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:learn.run(root,cache,key,trials[key])
