"""Download the single drum and instrument sounds that the repo already pins.
Every file is checked against its git blob id. Nothing here is committed.
usage: python fetch.py DATA [all|blind]"""
import hashlib,json,sys,urllib.parse,urllib.request,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
here=Path(__file__).resolve().parent
L=here.parents[1]/'scripts/research/listening'
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def manifests():
    out={}
    out['percussion']=json.loads((L/'percussion/banks.json').read_text())
    out['quiet']=json.loads((L/'quiet/sources.json').read_text())
    m=json.loads((L/'quiet/excitation.json').read_text());out['material']={'vcsl':m}
    out['ghost']=json.loads((L/'ghost/contacts.json').read_text())
    out['triple']=json.loads((L/'triple/sources.json').read_text())
    return out
def main(data,which):
    blobs=data/'blobs';blobs.mkdir(parents=True,exist_ok=True)
    jobs={}
    for group,banks in manifests().items():
        for name,b in banks.items():
            if 'repo' not in b:continue
            if which=='blind' and not(group=='triple' and b['fold']=='blind'):continue
            base=f"https://raw.githubusercontent.com/{b['repo']}/{b['revision']}/"
            if b.get('licenseGit') and not b['notice'].startswith('http'):jobs[b['licenseGit']]=base+urllib.parse.quote(b['notice'])
            for t in b['items']:jobs[t['blob']]=base+urllib.parse.quote(t['path'])
    def get(job):
        k,u=job;p=blobs/k
        if p.exists():return 0
        for i in range(6):
            try:
                b=urllib.request.urlopen(u,timeout=60).read()
                assert git(b)==k,u
                p.write_bytes(b);return len(b)
            except AssertionError:raise
            except Exception as e:
                err=e;time.sleep(1+i*2)
        print('FAILED',u,err,flush=True);return -1
    with ThreadPoolExecutor(24) as ex:r=list(ex.map(get,jobs.items()))
    print(len(jobs),'files',sum(x for x in r if x>0)/1e6,'MB new',sum(x<0 for x in r),'failed')
if __name__=='__main__':main(Path(sys.argv[1]),sys.argv[2] if len(sys.argv)>2 else 'all')
