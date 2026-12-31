"""STAR Drums (Zenodo 15690078): real songs whose drum part was replayed from exact
notes. Training and development use only MTG-Jamendo tracks under plain CC BY.
Whole kits are kept apart, and artists do not cross from training to development.
The MUSDB18-based songs are for the final test only and never read here.
The songs without drums of all plain CC BY tracks, except those by development
artists, are also fetched. Their drum notes are then played on other real kits.
usage: star_get.py ROOT plan | annotations | fetch | nodrums"""
import sys,os,re,json,time,zlib,struct,urllib.request
root,step=sys.argv[1:3];D=root+'/fresh/star';PART=32212254720;P='STAR_publication/data/training/mtg-jamendo/'
TEST={'ar_60s_early_kit_full','ar_60s_late_kit_full','ar_70s_open_kit_full','ar_70s_tight_kit_full','ar_80s_black_kit_full','ar_80s_chrome_kit_full','ar_vintage_ebony_kit_full','ar_vintage_ivory_kit_full'}
DEV={'ar_50s_spring_kit_full','in_da_house_kit_full'}
def span(a,b):
    out=b''
    while a<b:
        i=a//PART;e=min(b,(i+1)*PART);u=f'https://zenodo.org/records/15690078/files/STAR_Drums_full.zip.part-a{"abcdef"[i]}?download=1'
        for t in range(6):
            try:
                q=urllib.request.urlopen(urllib.request.Request(u,headers={'Range':f'bytes={a-i*PART}-{e-1-i*PART}'}),timeout=600);d=q.read();assert q.status==206 and len(d)==e-a;break
            except Exception:
                if t==5:raise
                time.sleep(20*2**t)
        out+=d;a=e
    return out
def cut(b,base,r):
    p=r[4]-base;assert b[p:p+4]==b'PK\x03\x04';nl,xl=struct.unpack('<HH',b[p+26:p+30]);d=b[p+30+nl+xl:p+30+nl+xl+r[2]];return zlib.decompress(d,-15) if r[1]==8 else d
rows=json.load(open(D+'/index.json'))
if step=='plan':
    lic=open(D+'/doc/licenses_audio_files_from_mtg_jamendo.txt',encoding='utf8').read();info={}
    for q in re.split(r'\n(?=\d+\.mp3)',lic):
        m=re.match(r'(\d+)\.mp3\s*\n(.*) by (.*?) from Jamendo: (\S+)\s*\n.*?(https?://creativecommons\.org/licenses/by/[\d.]+\S*)',q,re.S)
        if m:info[m[1]]=dict(title=m[2],artist=m[3],page=m[4],licence=m[5])
    out=[]
    for r in rows:
        m=re.match(re.escape(P)+r'audio/mix/(\d+)_mix_(.+)\.flac$',r[0])
        if m and m[1] in info:out.append(dict(id=m[1],kit=m[2],row=r,**info[m[1]]))
    import collections;many=collections.Counter(o['artist'] for o in out);dev={o['artist'] for o in out if o['kit'] in DEV and many[o['artist']]<=17};keep=[]
    for o in out:
        f=('dev' if o['artist'] in dev else 'busy-artist') if o['kit'] in DEV else 'test-kit' if o['kit'] in TEST else 'same-artist' if o['artist'] in dev else 'train'
        if f in('dev','train'):keep.append(dict(o,fold=f))
    away={o['artist'] for o in keep if o['fold']=='dev'};stem={r[0].split('/')[-1].split('_')[0]:r for r in rows if r[0].startswith(P+'audio/non_drum/') and r[3]}
    json.dump([dict(o,row=stem[o['id']]) for o in out if o['artist'] not in away and o['id'] in stem],open(D+'/nodrums.json','w'))
    json.dump(keep,open(D+'/plan.json','w'));print(many.most_common(6));print(len(info),'CC BY,',len(out),'with a mix,',collections.Counter(k['fold'] for k in keep),collections.Counter(k['kit'] for k in keep),round(sum(k['row'][2] for k in keep)/1e9,2),'GB')
elif step=='annotations':
    q=[r for r in rows if r[0].startswith(P+'annotation/') and r[3]];a=min(r[4] for r in q);b=max(r[4]+r[2] for r in q)+4096;print(round((b-a)/1e6,1),'MB');d=span(a,b);os.makedirs(D+'/ann',exist_ok=True)
    for r in q:open(D+'/ann/'+os.path.basename(r[0]),'wb').write(cut(d,a,r))
    print(len(q))
elif step in('fetch','nodrums'):
    to='mix' if step=='fetch' else 'nodrums';os.makedirs(D+'/'+to,exist_ok=True);keep=json.load(open(D+('/plan.json' if step=='fetch' else '/nodrums.json')))
    for i,k in enumerate(keep):
        p=f'{D}/{to}/{k["id"]}.flac';r=k['row']
        if os.path.exists(p):continue
        t=time.time();d=cut(span(r[4],r[4]+r[2]+1024),r[4],r);open(p+'.part','wb').write(d);os.rename(p+'.part',p);time.sleep(max(0,2.5-time.time()+t))
        if i%40==39:print(i+1,'of',len(keep),flush=True)
    print('done')
