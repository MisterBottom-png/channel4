"""Paired comparisons of short/full-band evidence with matched training settings."""
from pathlib import Path
import sys
import learn
foundation=dict(width=[28],epochs=33,batch=1920,lr=.0056,dropout=.091,seed=610338,
    first=1.35,broad=4.,low=1.3,weak=1.6,ghost=3.8,nearest=1.45,other=1.5,mining=.63,
    positive=1.18,wire=.16,stress=.19,contrast=.34,distill=.32,prior='crispBody2',sample=141312)
ordinary={**foundation,'columns':'body'}
trials={
 'classControl':{**foundation,'columns':'classic'},
 'compact':ordinary,
 'fullNoise':{**ordinary,'columns':'body+noise'},
 'highBands':{**ordinary,'columns':'body+air'},
 'transTime':{**ordinary,'columns':'body+time'},
 'contrastEdge':{**ordinary,'columns':'body+edge'},
 'fullShape':{**ordinary,'columns':'short+shape'},
 'fullWidth':{**ordinary,'columns':'bare+all','width':[26]},
 'fast':{**ordinary,'columns':'body+tiny','width':[16]},
 'micro':{**ordinary,'columns':'slim+tone','width':[17]},
 'spectrum':{**ordinary,'columns':'broad+tone'},
}
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:learn.run(root,cache,key,trials[key])
