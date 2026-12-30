"""Read single members of a remote zip with HTTP ranges."""
import io,zipfile,urllib.request,time
class R(io.RawIOBase):
    def __init__(s,url):
        s.url=url;s.pos=0;s.cache={}
        q=urllib.request.Request(url,headers={'Range':'bytes=0-0'})
        s.n=int(urllib.request.urlopen(q,timeout=60).headers['Content-Range'].split('/')[1])
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.pos
    def seek(s,o,w=0):
        s.pos=o if w==0 else s.pos+o if w==1 else s.n+o
        return s.pos
    def get(s,a,b):
        for t in range(6):
            try:
                q=urllib.request.Request(s.url,headers={'Range':f'bytes={a}-{b-1}'})
                return urllib.request.urlopen(q,timeout=120).read()
            except Exception as e:
                time.sleep(2*2**t)
        raise IOError('range failed')
    def readinto(s,b):
        n=min(len(b),s.n-s.pos)
        if n<=0:return 0
        d=s.get(s.pos,s.pos+n);b[:len(d)]=d;s.pos+=len(d);return len(d)
def opened(url,buf=1<<20):return zipfile.ZipFile(io.BufferedReader(R(url),buf))
