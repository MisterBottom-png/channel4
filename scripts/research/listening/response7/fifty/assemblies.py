"""Compare unions of previously calibrated decisions, without combining logits."""
from pathlib import Path
import sys
from compose import make

groups=['starter','specials','sharing','extras','temporal','one-sided']
kick,snare,cymbal='kick50-tail','separate1:reject','separate2'
rejection=['unified:reject','unified:reject',None]
def controls():
    return dict(independent=([kick,snare,cymbal],0),
                gentle=([kick,'tailRivals',cymbal],0),
                withoutSnare=([kick,None,cymbal],0),
                onlyReject=(rejection,0))
if __name__=='__main__':
    folder=Path(sys.argv[1])
    make(folder,'assembly',groups,controls())
