"""Run a development ablation block, e.g.
python group.py ROOT CACHE data 'mixture --stress 0' 'full'
"""
from pathlib import Path
import shlex,sys
import fit,grade

def batch(root,cache,group,commands):
    keys=[]
    for cmd in commands:
        spec=shlex.split(cmd)
        assert spec[0] not in keys
        a=fit.args([root,cache,*spec])
        fit.schedule(a)
        keys.append(a.label)
    sys.argv=['grade.py',root,cache,group+'-dev',*keys]
    grade.main()

if __name__=='__main__':batch(*sys.argv[1:4],sys.argv[4:])
