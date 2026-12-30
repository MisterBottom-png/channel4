"""Carry-less adaptive range coder for small signed integers. Every group
starts from the same fixed two-sided prior, so no table is stored."""
LIM=15;TOP=1<<24;BOT=1<<16;M=0xffffffff
class Model:
    def __init__(s):s.c=[max(1,int(32*.6**abs(k-LIM))) for k in range(2*LIM+1)];s.t=sum(s.c)
    def bump(s,k):
        s.c[k]+=24;s.t+=24
        if s.t>8192:s.c=[(v+1)>>1 for v in s.c];s.t=sum(s.c)
def encode(groups):
    low,rng,out=0,M,bytearray()
    for g in groups:
        m=Model()
        for v in g:
            k=int(v)+LIM;r=rng//m.t;low=(low+r*sum(m.c[:k]))&M;rng=r*m.c[k]
            while True:
                if (low^((low+rng)&M))>=TOP:
                    if rng>=BOT:break
                    rng=(-low)&(BOT-1)
                out.append(low>>24);low=(low<<8)&M;rng=(rng<<8)&M
            m.bump(k)
    for _ in range(4):out.append(low>>24);low=(low<<8)&M
    while out and out[-1]==0:out.pop()  # the reader supplies trailing zeros
    return bytes(out)
def decode(data,sizes):
    data=bytes(data)+bytes(8);low,rng,code,p=0,M,int.from_bytes(data[:4],'big'),4;out=[]
    for n in sizes:
        m=Model();g=[]
        for _ in range(n):
            r=rng//m.t;f=min(m.t-1,((code-low)&M)//r);k=c=0
            while c+m.c[k]<=f:c+=m.c[k];k+=1
            low=(low+r*c)&M;rng=r*m.c[k]
            while True:
                if (low^((low+rng)&M))>=TOP:
                    if rng>=BOT:break
                    rng=(-low)&(BOT-1)
                code=((code<<8)|(data[p] if p<len(data) else 0))&M;p+=1;low=(low<<8)&M;rng=(rng<<8)&M
            m.bump(k);g.append(k-LIM)
        out.append(g)
    return out
