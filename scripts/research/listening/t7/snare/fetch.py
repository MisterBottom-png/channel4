"""The new test songs of SNARE.md: songs and notes, scoring only. No detector is read.
usage: fetch.py ROOT OUT COUNT"""
import sys,os,re,json,random,collections
sys.argv,(root,out,count)=[sys.argv[0],sys.argv[1],'none'],(sys.argv[1],sys.argv[2],int(sys.argv[3]))
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../train'));src=open(os.path.join(sys.path[0],'star_get.py')).read().split("if step=='plan'")[0];exec(src)
info={}
for q in re.split(r'\n(?=\d+\.mp3)',open(D+'/doc/licenses_audio_files_from_mtg_jamendo.txt',encoding='utf8').read()):
    m=re.match(r'(\d+)\.mp3\s*\n(.*) by (.*?) from Jamendo: (\S+)\s*\n.*?(https?://creativecommons\.org/licenses/([a-z-]+)/\S*)',q,re.S)
    if m:info[m[1]]=dict(title=m[2],artist=m[3],page=m[4],licence=m[5],kind=m[6])
used={v['artist'].strip().lower() for v in info.values() if v['kind']=='by'};pool=[]
for r in rows:
    m=re.match(re.escape(P)+r'audio/mix/(\d+)_mix_(.+)\.flac$',r[0])
    if m and m[2] in TEST and m[1] in info and info[m[1]]['kind'] in('by-nc','by-nc-sa','by-sa') and info[m[1]]['artist'].strip().lower() not in used:pool.append(dict(id=m[1],kit=m[2],row=r,**info[m[1]]))
pool.sort(key=lambda k:int(k['id']));random.Random(20270101).shuffle(pool);seen=set();kits=collections.Counter();take=[]
for k in pool:
    a=k['artist'].strip().lower()
    if a in seen or kits[k['kit']]>=-(-count//len(TEST)):continue
    seen.add(a);kits[k['kit']]+=1;take.append(k)
take=take[:count];print(len(pool),'possible',len(take),'taken',dict(kits),round(sum(k['row'][2] for k in take)/1e6),'MB',flush=True)
os.makedirs(out,exist_ok=True);json.dump(take,open(out+'/plan.json','w'))
for i,k in enumerate(take):
    p=f'{out}/{k["id"]}_mix_{k["kit"]}';r=k['row'];
    if not os.path.exists(D+f'/ann/{k["id"]}_mix_{k["kit"]}.txt'):print('no notes',k['id']);continue
    if not os.path.exists(p+'.flac'):b=span(r[4],r[4]+r[2]+2048);open(p+'.flac','wb').write(cut(b,r[4],r));time.sleep(2)
    open(p+'.txt','w').write(open(D+f'/ann/{k["id"]}_mix_{k["kit"]}.txt').read())
    if i%10==9:print(i+1,flush=True)
print('done')
