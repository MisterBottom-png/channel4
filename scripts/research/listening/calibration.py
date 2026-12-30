"""Prepare permitted, isolated calibration sounds offline. Do not fetch any
material. Arguments are a local VSCO checkout, a FreePats archive and a
private cache outside the game. Existing converted files are revalidated."""
import sys,re
# Read the single-attack WAVs in memory only. Do not extract paths or run executables.
from pathlib import Path
import ctypes as C, hashlib, subprocess as sp, json, os
def read7(path):
    dll=C.CDLL('libarchive.so.13')
    void=C.c_void_p
    def function(name,result,*args):
        f=getattr(dll,'archive_'+name)
        f.argtypes=args;f.restype=result
        return f
    archive=function('read_new',void)()
    enable=function('read_support_format_7zip',C.c_int,void)
    load=function('read_open_filename',C.c_int,void,C.c_char_p,C.c_size_t)
    head=function('read_next_header',C.c_int,void,C.POINTER(void))
    name=function('entry_pathname',C.c_char_p,void)
    length=function('entry_size',C.c_longlong,void)
    take=function('read_data',C.c_ssize_t,void,void,C.c_size_t)
    free=function('read_free',C.c_int,void)
    if enable(archive)<0 or load(archive,os.fsencode(path),65536)<0:raise OSError('Missing decoder')
    entry=void()
    try:
        while head(archive,C.byref(entry))==0:
            s=name(entry).decode()
            if not s.lower().endswith('.flac'):continue
            n=length(entry)
            if not 0<n<8_000_000:raise ValueError(n)
            buf=C.create_string_buffer(n)
            p=0
            while p<n:
                r=take(archive,C.byref(buf,p),n-p)
                if r<=0:raise OSError((s,r,function('error_string',C.c_char_p,void)(archive)))
                p+=r
            yield s,buf.raw
    finally:
        free(archive)

def sha(b):return hashlib.sha256(b).hexdigest()
def decode(raw,fmt):
    y=sp.run(['ffmpeg','-nostdin','-v','error','-f',fmt,'-i','pipe:0','-ac','1','-ar','12000','-t','3.0',
              '-f','f32le','pipe:1'],input=raw,capture_output=True,check=True)
    if not 1200<len(y.stdout)<=144000:raise ValueError('Invalid control length')
    return y.stdout

def main(source,archive,cache):
    src=Path(__file__).with_name('calibration-sources.json')
    spec=json.loads(src.read_bytes())
    if sha(archive.read_bytes())!=spec['guitarSHA']:raise ValueError('Wrong sample archive')
    notes=cache/'notes'
    notes.mkdir(parents=True,exist_ok=True)
    rows=spec['rows'][:]
    for r in rows:
        dest=notes/(r['hash']+'.bin')
        if not dest.exists():
            raw=(source/r['path']).read_bytes()
            # Match the git blob recorded by the authors.
            if hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()!=r['hash']:
                raise ValueError('Wrong sample revision')
            data=decode(raw,'wav')
            dest.open('xb').write(data)
        if sha(dest.read_bytes())!=r['pcm']:raise ValueError('Wrong sample cache or decoder')
    for j,(s,data) in enumerate(read7(archive)):
        if not re.fullmatch('[A-G]#?[0-9][.]flac',Path(s).name):raise ValueError('Unexpected material '+s)
        buf=decode(data,'flac')
        key=sha(data)
        out=notes/(key+'.bin')
        if not out.exists():out.open('xb').write(buf)
        if sha(out.read_bytes())!=sha(buf):raise ValueError('Damaged recording cache')
        rows.append(dict(label='guitar',fold='validation' if j%5==1 else 'train',path=s,
                         hash=key,size=len(data),bytes=len(buf),pcm=sha(buf)))
    (cache/'calibration.json').open('x').write(json.dumps(dict(manifest=sha(src.read_bytes()),rate=12000,rows=rows))+'\n')
    print(len(rows),'verified. Validation:',sum(r['fold']=='validation' for r in rows))
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
