"""Serialize one trained arm into the complete T7 file.
0  'T7' format(1) planes c0 c1 c2 h g bands floor reach/2 (0 whole recording, 255 per band)
12 thresholds 3 x int8/32 logit, separation 3 x 5 ms, slope/256, gap x 5 ms
20 weight steps, bias steps, int8 biases, entropy-coded weights
-8 first eight bytes of SHA-256 over everything before them
usage: export.py ROOT RUN OUT t0,t1,t2"""
import sys,os,hashlib,struct,numpy as np,torch
sys.path.insert(0,os.path.dirname(__file__))
import coder
from net import Net,step,bscale,LIM
from events import SEP,SLOPE,GAP
import lens
def layers(net):
    """(weight, step size, per-unit?) tensors in file order, then biases."""
    W=[(m.weight,m.bits,False) for m in (net.c1,net.c2,net.c3,net.fc)];B=[m.bias for m in (net.c1,net.c2,net.c3,net.fc)]
    if net.g is not None:
        for d in 'fr':
            for n in 'wu':W+=[(q,net.g.bits,True) for q in getattr(net.g,n+d).chunk(3)]
            B.append(getattr(net.g,'b'+d))
    return W+[(net.out.weight,net.out.bits,False)],B+[net.out.bias]
code=lambda s:int(round(-16*float(np.log2(s))))
def pack(net,thr,level='mean',sep=SEP,slope=SLOPE,gap=GAP):
    W,B=layers(net);c=net.cfg;steps=bytearray();G=[];biases=bytearray();bs=bytearray()
    for w,q,shared in W:
        s=step(w,q,list(range(w.dim())) if shared else list(range(1,w.dim())));k=torch.clamp(torch.round(w/s),-LIM,LIM);steps+=bytes(code(v) for v in s.flatten().tolist());G.append(k.flatten().int().tolist())
    for b in B:
        s=bscale(b);bs.append(code(float(s))+64);biases+=np.clip(np.round((b/s).detach().numpy()),-127,127).astype('i1').tobytes()
    # The gate blocks of one direction share a coding context.
    if net.g is not None:
        head,g,tail=G[:4],G[4:16],G[16:];G=head+[sum(g[i:i+3],[]) for i in range(0,12,3)]+tail
    head=b'T7'+bytes([1,c['planes'],*c['c'],c['h'],c['g'],lens.BANDS,int(-np.log2(lens.FLOOR)),lens.MODES[level]//2])+struct.pack('3b',*[int(round(t*32)) for t in thr])+bytes(int(round(v*200)) for v in sep)+bytes([int(round(slope*256)),gap])
    body=head+bytes(steps)+bytes(bs)+bytes(biases)+coder.encode(G)
    assert coder.decode(coder.encode(G),[len(g) for g in G])==G
    out=body+hashlib.sha256(body).digest()[:8];return out,dict(total=len(out),header=len(head),steps=len(steps),biases=len(bs)+len(biases),weights=len(body)-len(head)-len(steps)-len(bs)-len(biases),digest=8,count=sum(map(len,G)))
if __name__=='__main__':
    from choose import restore
    root,name,out,thr=sys.argv[1:5];net,A=restore(root,name)
    with torch.no_grad():data,info=pack(net,[float(t) for t in thr.split(',')],A['pack'][5:] or 'mean' if 'pack' in A else 'mean')
    open(out,'wb').write(data);print(info,hashlib.sha256(data).hexdigest())
