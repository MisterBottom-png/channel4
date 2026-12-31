"""The main test songs: STAR Drums built on MUSDB18 (CC BY-NC-SA, scoring only).
Two range requests for sound, two for notes. The Music Delta songs share their music
with MDB Drums and are left out. usage: fetch.py ROOT OUT"""
import sys,os,re,json
sys.argv,(root,out)=[sys.argv[0],sys.argv[1],'none'],sys.argv[1:3]
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../train'));src=open(os.path.join(sys.path[0],'star_get.py')).read().split("if step=='plan'")[0];exec(src)
os.makedirs(out,exist_ok=True);n=0
for part in('test','validation'):
    for kind,ext in(('audio/mix','.flac'),('annotation','.txt')):
        q=[r for r in rows if r[0].startswith(f'STAR_publication/data/{part}/{kind}/') and r[0].endswith(ext)];a=min(r[4] for r in q);b=max(r[4]+r[2] for r in q)+2048;d=span(a,b);time.sleep(5)
        for r in q:
            f=os.path.basename(r[0])
            if f.startswith('Music_Delta'):continue
            open(f'{out}/{f}','wb').write(cut(d,a,r));n+=1
        print(part,kind,len(q),round((b-a)/1e6),'MB',flush=True)
print(n)
