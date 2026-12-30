"""Read the CC0 FreePats isolated drum sounds from memory.
Never execute or write any file named by a member of the archive."""
import ctypes as C, os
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
            if not s.lower().endswith('.wav'):continue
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

if __name__ == '__main__':
    import sys
    for name,raw in read7(sys.argv[1]):
        print(name,len(raw))
