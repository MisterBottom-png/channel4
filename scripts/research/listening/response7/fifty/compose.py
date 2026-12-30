"""Reassemble fixed actions without re-fitting a cutoff.
Version 1 measures isolated neural policies and legacy controls. Version 2
includes the conditional explanation check for waveform snare additions.
Only complete payloads fitting the total byte cap are admitted.
"""
from pathlib import Path
import base64,json,sys
from lab50 import write,read,sha,LOCK
from wire import emit,prefix

def policies(folder,groups):
    bank={}
    for group in groups:
        q=read(folder/(group+'.json'))
        assert q['baseline']==LOCK
        for r in q['selected']:
            assert r['k'] in range(3) and r['action'] in ('add','reject')
            key=(r['head'],r['k'],r['action'])
            assert key not in bank
            if r['useful']:
                assert not r['risky']
                bank[key]=r
    return bank

def select(bank,triple):
    assert len(triple)==3
    actions=[]
    for k,item in enumerate(triple):
        if not item:continue
        name,*scope=item.split(':')
        assert len(scope)<=1 and (not scope or scope[0] in ('add','reject'))
        chosen=[q for (method,j,mode),q in bank.items() if method==name and j==k
                and (not scope or mode in scope)]
        assert chosen,item
        actions+=chosen
    return actions

def export(folder,dest,tag,actions,version=1,wave=0):
    assert version in [1,2] and (version==2 or wave==0)
    old,meta=emit(folder,actions,wave)
    data=bytearray(base64.b64decode(old['data'],validate=True))
    assert data[:len(prefix)]==prefix and data[len(prefix):len(prefix)+3]==b'T7\x01'
    data[len(prefix)+2]=version
    raw=bytes(data)
    obj=dict(data=base64.b64encode(raw).decode(),digest=sha(raw))
    src=(json.dumps(obj,separators=(',',':'))+'\n').encode()
    assert len(src)==meta['bytes']<=50000 and len(raw)==meta['packed']
    if version==1:assert old==obj and sha(src)==meta['digest']
    info=dict(meta,raw=sha(raw),digest=sha(src),version=version)
    write(dest/(tag+'.json'),obj)
    assert sha((dest/(tag+'.json')).read_bytes())==info['digest']
    write(dest/(tag+'-meta.json'),dict(name=tag,baseline=LOCK,operations=actions,**info))
    print(tag,version,wave,len(actions),info['bytes'],info['digest'][:10])
    return info

def make(folder,name,groups,configurations,version=1):
    b=policies(folder,groups)
    dest=folder/name
    dest.mkdir(mode=0o700)
    summary={}
    for tag,(heads,wave) in configurations.items():
        selected=select(b,heads)
        summary[tag]=export(folder,dest,tag,selected,version,wave)
    write(dest/'index.json',dict(models=summary,baseline=LOCK,code=sha(Path(__file__).read_bytes())))

def refit(original,repeat,template,out,names):
    # Reuse the locked calibration only if the independent neural refits
    # reproduce each byte. No evaluation scores are consulted.
    dest=repeat/out
    dest.mkdir(mode=0o700)
    summary={}
    for name in names:
        z=read(original/template/(name+'-meta.json'))
        assert z['baseline']==LOCK and z['version']==2
        for q in z['operations']:
            filename=q['path']+'.json'
            head=read(repeat/filename)
            prior=read(original/filename)
            assert head['digest']==prior['digest']==q['digest'] and head['data']==prior['data']
        s=export(repeat,dest,name,z['operations'],2,z['mode'])
        assert s['digest']==z['digest'] and s['bytes']==z['bytes']
        summary[name]=s
    write(dest/'index.json',dict(models=summary,baseline=LOCK,code=sha(Path(__file__).read_bytes())))

if __name__=='__main__':
    mode,folder,*args=sys.argv[1:]
    if mode=='controls':
        make(Path(folder),args[0],['starter','specials','sharing'],{
          'separate':(['separate0','separate1','separate2'],0),
          'specialists':(['kick50-paired','snDetail','c50_audio_top'],0),
          'contextual':(['kick50-source','snContext','c50_context'],0)})
    elif mode=='repeat':
        refit(Path(folder),Path(args[0]),args[1],args[2],args[3:])
    else:raise ValueError('Unknown mode')
