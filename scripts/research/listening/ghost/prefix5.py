"""Lossless compression of the signed 4-bit input matrices.
The eight-byte canonical prefix header is counted for every matrix.
No decoder tables or trained statistics outside the saved model.
"""
from pathlib import Path
import numpy as np
from heapq import heapify,heappop,heappush
from duet import mix
from panels import read,store,sha,home
import sys

def order(lengths):
    assert len(lengths)==16 and min(lengths)>=1 and max(lengths)<=15
    codes=[None]*16
    bits=code=0
    for i in sorted(range(16),key=lambda j:(lengths[j],j)):
        n=lengths[i]
        code<<=int(n-bits)
        assert 0<=code<2**int(n)
        codes[i]=(code,int(n))
        code+=1
        bits=int(n)
    assert code==1<<bits
    return codes

def compress(v,n):
    assert len(v)==(n+1)//2
    x=np.frombuffer(v,'u1')
    y=np.column_stack([x&15,x>>4]).ravel()[:n].tolist()
    count=np.bincount(y,minlength=16)
    q=[(max(1,int(c)),(i,)) for i,c in enumerate(count)]
    heapify(q)
    sizes=[0]*16
    while len(q)>1:
        a,left=heappop(q);b,right=heappop(q)
        for i in left+right:sizes[i]+=1
        heappush(q,(a+b,left+right))
    codes=order(sizes)
    stream=bytearray([sizes[j]|(sizes[j+1]<<4) for j in range(0,16,2)])
    x=d=0
    for k in y:
        val,w=codes[k]
        x=(x<<w)|val
        d+=w
        while d>=8:
            d-=8
            stream.append(x>>d)
            x&=(1<<d)-1
    if d:stream.append(x<<(8-d))
    assert unpack(stream,n)==v
    return bytes(stream)

def unpack(src,n):
    lengths=[(src[i//2]>>(4*(i&1)))&15 for i in range(16)]
    codes={c:i for i,c in enumerate(order(lengths))}
    nbyte=8
    u=v=t=j=0
    out=[]
    while len(out)<n:
        if j==0:
            t=src[nbyte]
            nbyte+=1
            j=8
        j-=1
        u=(u<<1)|((t>>j)&1)
        v+=1
        if (u,v) in codes:
            out.append(codes[u,v])
            u=v=0
        assert v<=max(lengths)
    assert nbyte==len(src) and not(t&((1<<j)-1))
    if n%2:out.append(0)
    return bytes([out[i]+16*out[i+1] for i in range(0,len(out),2)])

def encode(m):
    body=mix(m)
    ma=bytes.fromhex(m['weights'])
    assert body.endswith(ma) and 'equalize' in m
    n=m['width']*len(m['columns'])
    k=(n+1)//2
    q=compress(ma[:k],n)
    return body[:-len(ma)]+q+ma[k:]
def test(root):
    rng=np.random.default_rng(5913)
    for n in (1,2,7,128,255,6234,65535):
        for size in (1,2,4,8,16):
            p=rng.integers(0,size,n,dtype=np.uint8)
            if n%2:p=np.r_[p,np.uint8(0)]
            v=(p[::2]+p[1::2]*16).tobytes()
            compress(v,n)
    for k in ['singleSource','activeNoise','pairedRate','widerAir']:
        data=read(root/(k+'-smooth.json'))
        print(k,len(mix(data)),len(encode(data)),len(mix(data))-len(encode(data)))
if __name__=='__main__':test(Path(sys.argv[1]))
