"""List every source item by fold and assert the separation rules.
usage: manifest.py ROOT OUT.json"""
import sys,json,glob,hashlib,os,collections
root,out=sys.argv[1:3];sha=lambda p:hashlib.sha256(open(p,'rb').read()).hexdigest()
R=dict(licences={'E-GMD v1.0.0':'CC BY 4.0','GuitarSet':'CC BY 4.0','VocalSet':'CC BY 4.0','OpenMIC-2018':'CC BY 4.0','Big Rusty Drums, Unruly Drums, Gogodze Phu Vol II':'CC0 1.0','Sundrift Neurofunk':'project owner, original material','code-only scenes':'project code'},folds={})
E={};N={}
for fold in ('train','dev','blind'):
    rows=[json.load(open(f)) for f in sorted(glob.glob(f'{root}/data/egmd/{fold}/*.json'))];E[fold]=rows;neg=json.load(open(f'{root}/data/neg-{fold}.json'));N[fold]=neg
    by=collections.defaultdict(list)
    for r in neg:by[r[0]].append(r[1])
    R['folds'][fold]=dict(egmd=dict(publisher_split=sorted({r['split'] for r in rows}),kits=sorted({r['kit_name'] for r in rows}),hours=round(sum(float(r['duration']) for r in rows)/3600,2),performances=sorted(r['id']+' | '+r['kit_name'] for r in rows)),backing={k:sorted(v) for k,v in by.items()})
ids=lambda f:{r['id'] for r in E[f]};kits=lambda f:{r['kit_name'] for r in E[f]};items=lambda f:{(r[0],r[1]) for r in N[f]}
for a,b in (('train','dev'),('train','blind'),('dev','blind')):
    assert not ids(a)&ids(b) and not kits(a)&kits(b) and not items(a)&items(b),(a,b)
player=lambda f:{r[1].split('_')[0] for r in N[f] if r[0]=='guitar'}
R['guitar_players']={f:sorted(player(f)) for f in N};R['checks']='performance, kit and backing item sets are disjoint between folds'
R['neurofunk']=dict(archive_sha256=sha(root+'/data/neuro/neurofunk.zip'),train=[f'N{i:02d}' for i in range(1,13)],dev=['N13','N14'],blind=['N15','N16'],unused=['U01','U02','U03'])
R['code_only']={f:sum(len(json.load(open(p))) for p in glob.glob(f'{root}/data/probes/probes-{f}-*.json')) for f in ('train','dev')}
json.dump(R,open(out,'w'),indent=1);print({f:(len(ids(f)),len(kits(f)),len(items(f)),sorted(player(f))) for f in N})
