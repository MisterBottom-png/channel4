"""One-way training and transport reproducibility. Never reads the
75-recording veto, historical holdout or any unseen-kit observations.
The original registries and parameters are not output destinations.
"""
from pathlib import Path
import numpy as np
from importlib.util import spec_from_file_location,module_from_spec
import sys
import learn,cycles,width,transfer5,groom,equalize
from panels import read,store,sha,home,Session,validation
from balance5 import catalog,weights
from duet import combine
from learn import stamp

def repeat(root,cache,out,parents,experts,conditional):
    import special5,calfit
    # Compute in a fresh directory. An existing output never gets replaced.
    out.mkdir(exist_ok=False)
    members=list(dict.fromkeys(k for p in parents for k in catalog[p]))
    configs={**cycles.trials,**width.trials,**transfer5.options,**groom.choices}
    report={}
    def exact(stem):
        path=stem+'.json'
        a=root/path;b=out/path
        read(a);read(b)
        assert a.read_bytes()==b.read_bytes(),stem
        report[stem]=dict(identical=True,digest=sha(a.read_bytes()))
        print('identical',stem,report[stem]['digest'],flush=True)
    for name in members:
        assert learn.merged(configs[name])==read(root/(name+'-model.json'))['config']
        learn.run(root,cache,name,configs[name],dest=out)
        exact(name+'-model')
    # Subsequent stages may now read the original training files since
    # the complete inputs to compression were proven byte-identical.
    equalize.fit(root,cache,members,'smooth',out)
    for name in members:exact(name+'-smooth')
    if experts:
        special5.train_all(root,cache,parents,experts,out)
        for name in parents:
            for tag in experts:exact(name+'-'+tag+'-special')
    if conditional:
        calfit.learn(root,cache,parents,'risk1',out)
        for p in parents:
            stem='risk1-'+p+'-cal'
            a=root/(stem+'.json');b=out/(stem+'.json')
            x=read(a);y=read(b)
            # Original evaluator didn't normalize JSON tuples to arrays
            # when checking a *later* prediction. No fit change. Assert
            # the full equations, input hashes and fitted parameters.
            old=x.pop('code');new=y.pop('code')
            assert {k for k in old if old[k]!=new[k]}<={'calfit.py'}
            assert x==y
            score=dict(first=sha(a.read_bytes()),replay=sha(b.read_bytes()),parameters=True,
                       sameFile=a.read_bytes()==b.read_bytes(),code=[old,new])
            report[stem]=score
            print('identical calibration',stem,flush=True)
    store(out/'equal.json',report)

def repeat_guard(root,cache,out):
    import pitch5
    rows=list(pitch5.presets)
    pitch5.fit_all(root,cache,rows,out)
    result={}
    for k in rows:
        path=k+'-pitch.json'
        a=root/path;b=out/path
        read(a);read(b)
        assert a.read_bytes()==b.read_bytes()
        result[k]=sha(b.read_bytes())
        print('identical',path,result[k],flush=True)
    store(out/'equal-pitch.json',result)

def bridge(root,cache,out,run,key):
    from screen import evaluate
    from ensemble import operate
    from special5 import design
    from horizon import augmented
    from recheck5 import recheck
    from joint5 import combine_features
    from margin import probe
    from family import tie
    from equalize import logits
    name,model,point=key.split(':')[:3]
    assert point=='gate'
    data=read(root/(run+'.json'))['choices'][key]
    policy=read(root/(data['experiment']+'.json'))
    seen=read(root/(data['experiment']+'-observed.json'))
    replay=read(out/'equal.json')
    origin=seen['models']
    assert origin['quant']=='smooth'
    for k in origin['names']:
        assert replay[k+'-smooth']['identical'] and replay[k+'-model']['identical']
    if 'expert' in origin:assert replay[origin['expert']]['identical']
    if 'pitch' in origin:assert read(out/'equal-pitch.json')[origin['pitch']]==origin['guard']
    assert stamp(seen['code'])==seen['code']
    m=out/(run+'-'+model+('-packed' if 'packed' in data else ''))
    m.mkdir(exist_ok=False)
    for k in origin['names']:
        for ext in ('-smooth.json','-model.json'):
            for end in ('','.seal'):
                p=k+ext+end
                (m/p).symlink_to((out/p).resolve(),target_is_directory=False)
    if 'expert' in origin:
        for ext in ('.json','.json.seal'):
            p=origin['expert']+ext
            (m/p).symlink_to((out/p).resolve(),target_is_directory=False)
    if 'pitch' in origin:
        for ext in ('.json','.json.seal'):
            p=origin['pitch']+'-pitch'+ext
            (m/p).symlink_to((out/p).resolve(),target_is_directory=False)
    nets,alpha,proof,total=combine(m,origin['names'],origin['blend'],origin['quant'])
    assert all(proof[k]==origin[k] for k in proof)
    banks=[Session(root,cache,k) for k in validation]
    states=[]
    choices=np.array(seen['coefficients'],dtype='f8')
    span=choices.shape[2]
    for b in banks:
        if span in (11,18,20):
            head=read(m/(origin['expert']+'.json'))
            z,c,x=design(b,nets,alpha)
            q=(recheck if span==11 else combine_features)(z,c,x,head)
            if span==20:
                from careful import keys
                from pitch5 import guard
                q=keys(q,guard(b,read(m/(origin['pitch']+'-pitch.json'))))
            states.append((z,q))
        else:
            l,r=[logits(b,k) for k in nets]
            z=alpha*l+(1-alpha)*r
            states.append((z,tie(b,z) if span==7 else augmented(b,z,l,r)))
    if 'profiles' in policy:
        probe(m,banks,states,choices,policy['profiles'],name,model,origin,policy['estimate'])
    elif span!=7:
        evaluate(m,banks,states,choices,name,model,origin,seen['steps'],data['bytes'])
    else:
        operate(m,banks,[z for z,_ in states],choices,name,model,origin,seen['steps'],data['bytes'])
    for ext in ('.json','-observed.json'):
        p=data['experiment']+ext
        assert (root/p).read_bytes()==(m/p).read_bytes()
    source=spec_from_file_location('wire_writer',home/'duet-code.py')
    writer=module_from_spec(source)
    source.loader.exec_module(writer)
    actual=writer.make(m,name,model,point,'packed' in data)[0]
    assert actual==data
    print('serialized bytes verified',data['bytes'],data['digest'])
    store(m/'transport.json',dict(run=run,key=key,wire=data['digest'],size=data['bytes'],
        output=sha((root/(run+'.json')).read_bytes()),pairs=sha((out/'equal.json').read_bytes()),
        script=sha(Path(__file__).read_bytes())))

if __name__=='__main__':
    root,cache,out=map(Path,sys.argv[1:4])
    if sys.argv[4]=='learn':
        repeat(root,cache,out,sys.argv[7:],sys.argv[5].split(',') if sys.argv[5]!='none' else [],sys.argv[6]=='cal')
    elif sys.argv[4]=='pitch':
        repeat_guard(root,cache,out)
    else:
        assert sys.argv[4]=='wire'
        for key in sys.argv[6:]:bridge(root,cache,out,sys.argv[5],key)
