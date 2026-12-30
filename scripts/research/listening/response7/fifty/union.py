"""Join pre-existing policy exports to run one additional verification pass.
No parameters are fit or changed in this step.
"""
from pathlib import Path
import sys
from lab50 import read,write,sha,LOCK

def unite(folder,name,sources):
    out=folder/name
    out.mkdir(mode=0o700)
    summary={}
    for source in sources:
        upstream=folder/source
        table=read(upstream/'index.json')
        assert table['baseline']==LOCK
        for tag,v in table['models'].items():
            assert tag not in summary
            for extra in ('','-meta'):
                stem=tag+extra+'.json'
                write(out/stem,read(upstream/stem))
                assert (upstream/stem).read_bytes()==(out/stem).read_bytes()
            summary[tag]=v
    write(out/'index.json',dict(models=summary,baseline=LOCK,code=sha(Path(__file__).read_bytes())))
    print(name,len(summary))
if __name__=='__main__':unite(Path(sys.argv[1]),sys.argv[2],sys.argv[3:])
