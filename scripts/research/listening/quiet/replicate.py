"""Reproduce the training and selection experiments, never the holdouts.

Use a separate workspace for replay. It needs the previous percussion lab
as a sibling, the validation/training features and their registered origins,
plus an audit of the old head. No references from a reserve set are read.
Examples in REPRODUCE.md. No network access or shell evaluation.
"""
from pathlib import Path
import sys, os, json, shlex, argparse, subprocess, hashlib, re

here=Path(__file__).resolve().parent
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def safe(path):
    if sha(path)!=Path(str(path)+'.seal').read_text().strip():raise ValueError(path.name)
    return json.loads(path.read_bytes())

def entry(key,net):
    # Runtime measurements are logged separately. All fit outputs are
    # deterministic, including floating checkpoints and input digests.
    mode=net.get('profile')
    if mode and mode!='phase-residual-v1':raise ValueError(mode)
    deps=[]
    if 'config' in net:
        task=[key]
        for k,v in net['config'].items():
            if v is False:continue
            task.append('--'+k)
            if v is not True:task.append(str(v))
        return ('phasefit' if mode else 'group',shlex.join(task),[])
    if 'parent' in net:deps.append(net['parent'])
    if 'backbone' in net:deps.append(net['backbone'])
    for k,module in [('command','second'),('rehearsal','rehearse'),('refinement','residual'),
                     ('exchange','exchange'),('classroom','classroom'),('graft','graft'),
                     ('contest','contest'),('contrast','phasepair' if mode else 'distinguish')]:
        if k not in net:continue
        if k=='classroom':deps+=list(net['teachers'])
        return module,net[k],list(dict.fromkeys(deps))
    raise ValueError(f'No recipe for {key}')

def register(root):
    # Read development-only results produced by the versioned trainer.
    data=dict(format=1,groups={},frontiers={},sources={})
    keys=set()
    for path in sorted(root.glob('q4*-dev.json')):
        name=path.name[:-9]
        assert re.fullmatch('q4[A-Za-z0-9]+',name)
        source=safe(path)
        ids=list(dict.fromkeys(k.split('-')[0] for k in source['models']))
        rows={}
        runner=None
        for key in ids:
            raw=root/(key+'-net.json')
            net=safe(raw)
            assert all(sha(here/k)==v for k,v in net['code'].items())
            what,cmd,needs=entry(key,net)
            assert runner is None or runner==what
            runner=what
            if key in keys:raise ValueError(key)
            keys.add(key)
            rows[key]=dict(cmd=cmd,needs=needs,sha256=sha(raw))
            for k,v in source['models'].items():
                if k.split('-')[0]==key:assert v['source']==sha(raw)
        data['groups'][name]=dict(runner=runner,rows=rows,sha256=sha(path))
    for path in sorted(root.glob('front-*.json')):
        m=safe(path)
        name=path.stem
        assert re.fullmatch('front-[A-Za-z0-9-]+',name)
        ids=list(dict.fromkeys(k.split('-')[0] for k in m['models']))
        assert set(ids)<=keys
        mode='phase' if 'profile' in m else 'standard'
        scales=list(dict.fromkeys(k.split('-')[-1].removesuffix('strict') for k in m['models'] if k.endswith('strict')))
        data['frontiers'][name]=dict(keys=ids,mode=mode,resolution=m['resolution'],
           scaling=','.join(scales),curves=any('grid' in t for t in m['models'].values()),sha256=sha(path))
    for f in here.glob('*.py'):
        if f.stem!='replicate':data['sources'][f.name]=sha(f)
    return data

def replicate(book,root,cache,mode,names,panels):
    for k,v in book['sources'].items():
        if sha(here/k)!=v:raise ValueError('Different source '+k)
    rows={key:row for g in book['groups'].values() for key,row in g['rows'].items()}
    assert len(rows)==sum(len(g['rows']) for g in book['groups'].values())
    def run(script,*args):
        cmd=[sys.executable,str(here/(script+'.py')),str(root),str(cache),*args]
        if mode=='verify':return
        print(shlex.join(cmd),flush=True)
        if mode=='fit':subprocess.run(cmd,check=True,env=dict(os.environ,OPENBLAS_NUM_THREADS='1',
             MKL_NUM_THREADS='1',OMP_NUM_THREADS='1',PYTHONDONTWRITEBYTECODE='1'))
    def check(f,d):
        if mode=='plan':return
        assert safe(f)
        if sha(f)!=d:raise ValueError('Non-identical '+f.name)
    def needed(key):
        if key in want:return
        want.add(key)
        for k in rows[key]['needs']:needed(k)
    want=set()
    full=not names and not panels
    for name in (rows if full else names):needed(name)
    for name in (book['frontiers'] if full else panels):
        for key in book['frontiers'][name]['keys']:needed(key)
    done=set()
    while want-done:
        before=len(done)
        for name,g in book['groups'].items():
            ids=[key for key in g['rows'] if key in want and key not in done]
            if not ids or any(set(rows[k]['needs'])-done for k in ids):continue
            args=[rows[k]['cmd'] for k in ids]
            op=g['runner']
            if op in ['phasefit','phasepair']:run('shift',op[5:],name,*args)
            elif op in ['group','second','residual','rehearse','exchange','classroom','graft','contest','distinguish']:
                run(op,name,*args)
            else:raise ValueError(op)
            for k in ids:
                check(root/(k+'-net.json'),rows[k]['sha256'])
                done.add(k)
            if len(ids)==len(g['rows']):check(root/(name+'-dev.json'),g['sha256'])
        if before==len(done):raise ValueError('Unresolved fit dependencies')
    for name in (book['frontiers'] if full else panels):
        g=book['frontiers'][name]
        if g['mode']=='phase':run('shift','table',name,*g['keys'])
        else:
            args=['--resolution',str(g['resolution']),'--scaling',g['scaling']]
            if g['curves']:args.append('--curves')
            run('frontier',name,*g['keys'],*args)
        check(root/(name+'.json'),g['sha256'])
    print(mode,len(done),'deterministic fits',len(book['frontiers']) if full else len(panels),'selection tables')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('mode',choices=['register','plan','verify','fit'])
    p.add_argument('root',type=Path)
    p.add_argument('cache',type=Path)
    p.add_argument('--book',type=Path,default=here/'fits.json')
    p.add_argument('--only',nargs='*',default=[])
    p.add_argument('--table',nargs='*',default=[])
    a=p.parse_args()
    if a.mode=='register':
        book=register(a.root)
        with a.book.open('x') as out:json.dump(book,out,indent=2);out.write('\n')
        print('Saved',len(book['groups']),'blocks',len(book['frontiers']),'comparisons')
    else:
        recipe=json.loads(a.book.read_bytes())
        assert recipe['format']==1
        replicate(recipe,a.root,a.cache,a.mode,a.only,a.table)
