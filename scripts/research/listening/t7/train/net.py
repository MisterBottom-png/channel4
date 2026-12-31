"""T7 network, quantization-aware. The integer weights, scales and biases
below are exactly what export.py writes and net.ts reads."""
import torch,torch.nn as nn,torch.nn.functional as F
class Q(torch.autograd.Function):
    @staticmethod
    def forward(c,w,s,lim):return torch.clamp(torch.round(w/s),-lim,lim)*s
    @staticmethod
    def backward(c,g):return g,None,None
LIM=15
def step(w,q,d):
    """Step is q times the mean absolute weight. Larger q, fewer coded bits.
    Weights are entropy coded, so precision and parameter count trade freely."""
    s=(w.detach().abs().mean(d,keepdim=True)*q).clamp(2.**-15,1.)
    return 2**(torch.round(torch.log2(s)*16)/16)
def fake(w,q,shared=False):
    if not q:return w
    d=list(range(w.dim())) if shared else list(range(1,w.dim()))
    return Q.apply(w,step(w,q,d),LIM)
def bscale(b):return 2**(torch.ceil(torch.log2(b.detach().abs().max().clamp_min(2.**-8)/127)*16)/16)
def fbias(b,q):return Q.apply(b,bscale(b),127) if q else b
class QConv(nn.Conv2d):
    bits=0
    def forward(s,x):return s._conv_forward(x,fake(s.weight,s.bits),fbias(s.bias,s.bits))
class QLinear(nn.Linear):
    bits=0
    def forward(s,x):return F.linear(x,fake(s.weight,s.bits),fbias(s.bias,s.bits))
class Gru(nn.Module):
    """Bidirectional GRU with the standard gates, reset applied after the
    recurrent product. Each direction is one signed matrix 3h x (i+h+1)."""
    bits=0
    def __init__(s,i,h):
        super().__init__();s.h=h
        for d in 'fr':
            w=torch.empty(3*h,i);nn.init.xavier_uniform_(w);u=torch.cat([nn.init.orthogonal_(torch.empty(h,h)) for _ in range(3)]);b=torch.zeros(3*h);b[h:2*h]=1.
            s.register_parameter('w'+d,nn.Parameter(w));s.register_parameter('u'+d,nn.Parameter(u));s.register_parameter('b'+d,nn.Parameter(b))
    def forward(s,x):
        p=[]
        for d in 'fr':
            w,u,b=(getattr(s,n+d) for n in 'wub');p+=[torch.cat([fake(q,s.bits,True) for q in w.chunk(3)]),torch.cat([fake(q,s.bits,True) for q in u.chunk(3)]),fbias(b,s.bits),torch.zeros_like(b)]
        return torch._VF.gru(x,x.new_zeros(2,x.shape[0],s.h),p,True,1,0.,s.training,True,True)[0]
class Net(nn.Module):
    def __init__(s,c=(8,14,16),h=20,g=14,outs=3,planes=2,bits=0,bands=40):
        super().__init__();s.cfg=dict(c=list(c),h=h,g=g,outs=outs,planes=planes);s.c1=QConv(planes,c[0],3,padding=1);s.c2=QConv(c[0],c[1],3,padding=1);s.c3=QConv(c[1],c[2],3,padding=1)
        s.fc=QLinear(c[2]*(bands//8),h);s.g=Gru(h,g) if g else None;s.out=QLinear(h+2*g,outs)
        nn.init.constant_(s.out.bias,-3.);s.bits(bits)
    def bits(s,b,out=None):
        for m in (s.c1,s.c2,s.c3,s.fc,s.g):
            if m is not None:m.bits=b
        s.out.bits=out if out is not None else (min(b,.25) if b else 0)
    def body(s,x):
        # x: batch, time, planes, bands
        x=x.transpose(1,2);x=F.max_pool2d(F.relu(s.c1(x)),(1,2));x=F.max_pool2d(F.relu(s.c2(x)),(1,2));x=F.max_pool2d(F.relu(s.c3(x)),(1,2))
        x=torch.tanh(s.fc(x.transpose(1,2).flatten(2)))
        return x if s.g is None else torch.cat([x,s.g(x)],-1)
    def forward(s,x):return s.out(s.body(x))
    def count(s):
        n=0;tot={}
        for k,m in (('c1',s.c1),('c2',s.c2),('c3',s.c3),('fc',s.fc),('g',s.g),('out',s.out)):
            if m is None:continue
            w=m.weight.numel() if hasattr(m,'weight') else 2*(m.wf.numel()+m.uf.numel());tot[k]=w
        return tot,sum(tot.values())
