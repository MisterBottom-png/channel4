"""Write a pilot or locked record of named development decisions only."""
import sys,json
from pathlib import Path
from decision import encode
from study import read,store,sha,dev

def export(work,list_path,output):
    root=Path(work)
    selected=json.loads(Path(list_path).read_text())
    legacy=Path(__file__).parent.parent/'NOISE-CHOICE.json'
    control=read(legacy)
    pack={'rules':sha(Path(__file__).with_name('DEVELOPMENT.md').read_bytes()),
          'protocol':sha(Path(__file__).with_name('PROTOCOL.md').read_bytes()),
          'legacy':sha(legacy.read_bytes()),'primary':selected['primary'],
          'bank':sha(Path(__file__).with_name('banks.json').read_bytes()),'methods':{}}
    proof={}
    inputs={}
    for part in dev:
        inputs[part]=[sha((root/(part+ext)).read_bytes()) for ext in ('.json','-truth.json')]
    scripts=['study.py','train.py','decision.py','export.py','head.mjs','forecast.mjs','harden.py','density.mjs','rank.py','nominate.py',
             'classical.mjs','diagnostic.mjs','diagnostic-score.mjs','score.mjs','attacks.mjs','stress.mjs','micro.mjs','micro.ts']
    pack['frontend']={k:sha((Path('src/music')/k).read_bytes()) for k in ('hit-shape.ts','hit-response.ts','transients.ts','integrity.ts','tiles.ts','spatial.ts','input.ts')}
    pack['script']={k:sha(Path(__file__).with_name(k).read_bytes()) for k in scripts}
    for controlName in ['old','signal','initial','twice28i8']:
        pack['methods'][controlName]={'baseline':controlName,'cuts':control['cuts'][controlName]}
    for nick,entry in selected['ablation'].items():
        summary,model,method=entry
        assert nick not in pack['methods']
        ref=root/(summary+'.json')
        info=read(ref)
        assert info['code']==pack['script']['decision.py']
        assert inputs==info['inputs']
        record=info['models'][model]
        s=record['scores'][method]
        key,precision=model.rsplit('-',1)
        file=root/(key+'-trainmodel.json')
        net=read(file)
        assert sha(file.read_bytes())==record['source']
        assert all(pack['script'][k]==v for k,v in net['code'].items())
        block=encode(net,precision)
        assert block['digest']==record['digest']
        pack['methods'][nick]={'cuts':s['cuts'],'curve':s['curve'],'head':block}
        proof[nick]={'score':sha(ref.read_bytes()),'name':model,'branch':method,'train':record['source'],
                     'development':s}
    if selected['primary'] is not None:
        main=selected['primary']
        assert main in proof and proof[main]['development']['passDev']
        assert pack['methods'][main]['head']['hidden']<=28
        assert pack['methods'][main]['head']['precision'] in ('f16','i8')
    pack['inputs']=inputs
    pack['validation']=proof
    store(Path(output),pack)
    print(sha(Path(output).read_bytes()),list(pack['methods']))
if __name__=='__main__':export(*sys.argv[1:])
