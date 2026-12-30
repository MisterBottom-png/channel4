"""Paired models with equalized input channels. No other change."""
import sys
from pathlib import Path
from duet import pilot
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[5:],sys.argv[3],int(sys.argv[4]),quant='smooth')
