"""The new detector: a small network over front.py frames, and its saved file.
File: raw bytes, no compression. Header, then every weight table as INT8 with one 16-bit float scale per output row,
then biases as 16-bit floats. Batch norms are folded in before saving. `load` rebuilds the network from the file alone."""
import json,struct,sys
import numpy as np,torch,torch.nn as nn,torch.nn.functional as F
B=72
class Sep(nn.Module):
    """Depth-wise dilated step in time, then a mix over channels, with a skip."""
    def __init__(s,d,p,f,dil,drop):
        super().__init__();s.p,s.f,s.dil=p,f,dil;s.dw=nn.Conv1d(d,d,p+f+1,dilation=dil,groups=d,bias=False);s.bn=nn.BatchNorm1d(d);s.pw=nn.Conv1d(d,d,1);s.drop=nn.Dropout(drop)
    def forward(s,x):return x+s.drop(s.pw(F.relu(s.bn(s.dw(F.pad(x,(s.p*s.dil,s.f*s.dil)))))))
class Net(nn.Module):
    """cfg: conv [[channels, width in bands, step in bands], ...], d, and either gru [units, ...] or tcn [[past, future, dilation], ...]"""
    def __init__(s,cfg):
        super().__init__();s.cfg=cfg;a=2;b=B;L=[];drop=cfg.get('drop',.1)
        for c,k,p in cfg['conv']:
            q=(k-1)//2 if p==1 else (k-p+1)//2;L+=[nn.Conv2d(a,c,(3,k),(1,p),padding=(1,q),bias=False),nn.BatchNorm2d(c),nn.ReLU()];a=c;b=(b+2*q-k)//p+1
        s.inp=nn.BatchNorm1d(2*B,affine=False);s.conv=nn.Sequential(*L);s.proj=nn.Linear(a*b,cfg['d'],bias=False);s.pbn=nn.BatchNorm1d(cfg['d']);s.drop=nn.Dropout(drop);d=cfg['d']
        s.gru=nn.ModuleList();s.tcn=nn.ModuleList()
        for u in cfg.get('gru',[]):s.gru.append(nn.GRU(d,u,batch_first=True,bidirectional=True));d=2*u
        for p,f,q in cfg.get('tcn',[]):s.tcn.append(Sep(d,p,f,q,drop))
        s.out=nn.Linear(d,3);nn.init.constant_(s.out.bias,-2.5)
    def forward(s,x):
        """x (n,2,T,72) scaled 0..1 -> logits (n,T,3)"""
        n,_,T,_=x.shape;x=s.inp(x.permute(0,1,3,2).reshape(n,2*B,T)).reshape(n,2,B,T).permute(0,1,3,2)
        x=s.conv(x);x=x.permute(0,2,1,3).reshape(n*T,-1);x=s.drop(F.relu(s.pbn(s.proj(x)))).reshape(n,T,-1)
        for g in s.gru:x=s.drop(g(x)[0])
        if len(s.tcn):
            x=x.transpose(1,2)
            for t in s.tcn:x=t(x)
            x=F.relu(x.transpose(1,2)) if not len(s.gru) else x.transpose(1,2)
        return s.out(x)
def fold(net):
    """Copy of the network state with batch norms folded into the weights. The input norm stays as 2x144 numbers."""
    st={k:v.detach().clone().float() for k,v in net.state_dict().items()};o=[];n=net
    o.append(('f',torch.stack([n.inp.running_mean,1/torch.sqrt(n.inp.running_var+1e-5)])))
    def bn(b):v=1/torch.sqrt(b.running_var+b.eps);return b.weight*v,b.bias-b.running_mean*b.weight*v
    m=list(n.conv)
    for i,l in enumerate(m):
        if isinstance(l,nn.Conv2d):g,c=bn(m[i+1]);o+=[('w',l.weight*g.view(-1,1,1,1)),('f',c)]
    g,c=bn(n.pbn);o+=[('w',n.proj.weight*g.view(-1,1)),('f',c)]
    for r in n.gru:
        for d in ('','_reverse'):
            u=r.hidden_size
            # each gate of each unit is a row with its own scale
            o+=[('w',getattr(r,'weight_ih_l0'+d)),('w',getattr(r,'weight_hh_l0'+d)),('f',getattr(r,'bias_ih_l0'+d)+getattr(r,'bias_hh_l0'+d))]
    for t in n.tcn:g,c=bn(t.bn);o+=[('w',t.dw.weight*g.view(-1,1,1)),('f',c),('w',t.pw.weight),('f',t.pw.bias)]
    o+=[('w',n.out.weight),('f',n.out.bias)]
    return [(k,v.detach().float()) for k,v in o]
def quant(w):
    x=w.reshape(len(w),-1);s=(x.abs().amax(1)/127).clamp(min=1e-8);s=torch.tensor(np.float32(np.float16(s.numpy())).copy()).clamp(min=6e-8);return torch.round(x/s[:,None]).clamp(-127,127).to(torch.int8),s
def save(net,path,cut=(.5,.5,.5),extra=None):
    cfg={k:v for k,v in net.cfg.items() if k!='drop'};h=json.dumps(dict(c=cfg,**(extra or {})),separators=(',',':')).encode()
    b=b'DRM1'+struct.pack('<H',len(h))+h+np.array(cut,'<f2').tobytes()
    for k,v in fold(net):
        if k=='f':b+=v.numpy().astype('<f2').tobytes()
        else:q,s=quant(v);b+=s.numpy().astype('<f2').tobytes()+q.numpy().tobytes()
    if path:open(path,'wb').write(b)
    return b
class Bias(nn.Module):
    """Stands where a folded batch norm was: only adds the bias."""
    def __init__(s,b,shape):super().__init__();s.b=nn.Parameter(b.reshape(shape),requires_grad=False)
    def forward(s,x):return x+s.b
class Scale(nn.Module):
    def __init__(s,m,g):super().__init__();s.m=nn.Parameter(m,requires_grad=False);s.g=nn.Parameter(g,requires_grad=False)
    def forward(s,x):return (x-s.m[None,:,None])*s.g[None,:,None]
def load(b):
    """bytes or path -> (network in eval mode, cutoffs, header)"""
    if not isinstance(b,(bytes,bytearray)):b=open(b,'rb').read()
    assert b[:4]==b'DRM1';n=struct.unpack('<H',b[4:6])[0];h=json.loads(b[6:6+n]);i=[6+n]
    def f(*sh):k=int(np.prod(sh));x=np.frombuffer(b,'<f2',k,i[0]).astype('f4');i[0]+=2*k;return torch.tensor(x).reshape(sh)
    def w(sh):
        s=f(sh[0]);k=int(np.prod(sh));q=np.frombuffer(b,'i1',k,i[0]).astype('f4');i[0]+=k;return (torch.tensor(q).reshape(sh[0],-1)*s[:,None]).reshape(tuple(sh))
    cut=f(3).tolist();net=Net(h['c']);net.eval()
    with torch.no_grad():
        x=f(2,2*B);net.inp=Scale(x[0],x[1]);m=list(net.conv)
        for j,l in enumerate(m):
            if isinstance(l,nn.Conv2d):l.weight.copy_(w(l.weight.shape));m[j+1]=Bias(f(l.weight.shape[0]),(1,-1,1,1))
        net.conv=nn.Sequential(*m);net.proj.weight.copy_(w(net.proj.weight.shape));net.pbn=Bias(f(net.proj.weight.shape[0]),(1,-1))
        for r in net.gru:
            for d in ('','_reverse'):
                for k in ('weight_ih_l0','weight_hh_l0'):p=getattr(r,k+d);p.copy_(w(p.shape))
                p=getattr(r,'bias_ih_l0'+d);p.copy_(f(p.shape[0]));getattr(r,'bias_hh_l0'+d).zero_()
        for t in net.tcn:t.dw.weight.copy_(w(t.dw.weight.shape));t.bn=Bias(f(t.dw.weight.shape[0]),(1,-1,1));t.pw.weight.copy_(w(t.pw.weight.shape));t.pw.bias.copy_(f(t.pw.weight.shape[0]))
        net.out.weight.copy_(w(net.out.weight.shape));net.out.bias.copy_(f(3))
    assert i[0]==len(b),(i[0],len(b));return net,cut,h
def size(cfg):return len(save(Net(cfg),None))
T0=dict(past03=[[2,2,1],[3,3,2],[3,3,4],[1,1,8]],past06=[[2,2,1],[3,3,2],[6,3,4],[3,1,8]],past10=[[2,2,1],[3,3,2],[6,3,4],[8,1,8]])
CONV=[[24,5,3],[24,3,1],[32,4,2]]
CFG=dict(
 gru50=dict(conv=CONV,d=44,gru=[44]),
 gru50b=dict(conv=CONV,d=32,gru=[28,28]),
 tcn50=dict(conv=[[24,5,3],[24,3,1],[28,4,2]],d=64,tcn=T0['past10']),
 tcn50w=dict(conv=[[20,5,3],[20,3,1],[24,4,2]],d=72,tcn=T0['past10']),
)
if __name__=='__main__':
    import time;torch.set_num_threads(1)
    for k,c in CFG.items():
        n=Net(c);b=save(n,None);m,_,_=load(b);n.eval();x=torch.rand(2,2,300,B)
        with torch.no_grad():e=(n(x)-m(x)).abs().max().item()
        n.train();o=torch.optim.AdamW(n.parameters());x=torch.rand(48,2,300,B);t=[]
        for bf in (False,True):
            a=time.time()
            for _ in range(4):
                with torch.autocast('cpu',torch.bfloat16,enabled=bf):y=n(x)
                y.float().square().mean().backward();o.step();o.zero_grad()
            t.append((time.time()-a)/4)
        print(k,'bytes',len(b),'largest logit change',round(e,4),'s/step float',round(t[0],2),'bf16',round(t[1],2))
