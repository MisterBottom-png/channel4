"""Publish aggregates from sealed experiments. Never copy feature arrays,
waveform examples, filenames from music, or private trial manifests."""
from pathlib import Path
import sys,shutil,gzip,json,csv
from lab50 import read,LOCK,sha
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from report import load,write
from legacy_report import report as legacy

def publish(root,dest,group,tag,stem):
    input=root/'fifty'
    results=load(root/(stem+'-summary.json.gz'))
    draft=read(input/tag/'index.json')
    assert draft['baseline']==LOCK
    assert set(draft['models'])==set(results['registry'])
    data=[]
    for name,q in results['registry'].items():
        v=results['variants'][name]
        model=draft['models'][name]
        assert model['digest']==q['digest'] and model['bytes']==q['bytes']<=50000
        assert v['maximum']<1e-8 and v['logits']==188607*len(model['active'])
        info={}
        for u,c in enumerate(v['sensitivity']):
            for value,total in c.items():info[value+['_low','_nominal','_high'][u]]=total
        data.append(dict(method=name,file_bytes=q['bytes'],packed_bytes=q['packed'],columns=q['ncols'],
          max_macs_per_proposal=q['macs'],typed_matrix_bytes=q['params'],digest=q['digest'],
          logits=v['logits'],max_logit_error=v['maximum'],changed_clips=v['changed'],**info))
    write(dest/(stem+'-parity.csv'),data)
    legacy(root,dest,stem)
    for name in ['operating','sensitivity','precision']:
        p=input/(group+'-'+name+'.csv')
        with p.open() as handle:
            rows=list(csv.DictReader(handle))
            assert rows and all(not row.get('path','').startswith('/') for row in rows)
        src=p.read_bytes()
        if name=='sensitivity':
            (dest/(stem+'-sensitivity.csv.gz')).write_bytes(gzip.compress(src,mtime=0,compresslevel=6))
        else:
            shutil.copyfile(p,dest/(stem+'-'+name+'.csv'))
    # The uncompressed digests identify every evaluated decoder. Only
    # a locked candidate needs to be packaged as a separate model.
    return data

if __name__=='__main__':
    data=publish(Path(sys.argv[1]),Path(sys.argv[2]),*sys.argv[3:])
    print('verified',len(data),'payloads, largest error',max(r['max_logit_error'] for r in data))
