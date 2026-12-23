"""Trains the small nets in src/reader.js: 21 points on a hand in; out come five
bends, the directions of the hand, and the angle of each finger at its knuckle.

    python3 tools/reader/fit.py          (needs numpy; about two minutes)

Learns from all films in tools/reader/films (see film.cjs). First it leaves out
two films and says how well it does on those, then it learns from all of them and
writes src/reader-data.js. A film without knuckle angles teaches only the rest.
"""
import os
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import json
from multiprocessing import Pool
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
S = HERE + '/films/'
UP = 4

def features(P,W):
  # P: picture points in pixels (x right, y down, z), W: 3D points. Both without place and size, picture turned upright.
  n=len(P); f=[]
  p=P-P[:,:1]
  size=np.maximum(np.linalg.norm(p[:,[5,9,13,17],:2],axis=2).max(1),1.3*np.linalg.norm(p[:,5,:2]-p[:,17,:2],axis=1))+1e-6
  w=W-W[:,:1]; ws=np.linalg.norm(w[:,[5,9,13,17]],axis=2).mean(1)+1e-9; w=w/ws[:,None,None]
  # upright: turn about the line of sight so the 3D palm points up in the picture
  m=w[:,[5,9,13,17]].mean(1); a=np.arctan2(m[:,0],-m[:,1]); l=np.hypot(m[:,0],m[:,1]); a=np.where(l>.15,a,0)
  ca,sa=np.cos(a),np.sin(a)
  def up(q): x=q[...,0]*ca[:,None]+q[...,1]*sa[:,None]; y=-q[...,0]*sa[:,None]+q[...,1]*ca[:,None]; return np.stack([x,y],-1)
  wu=np.concatenate([up(w),w[...,2:]],-1); pu=np.concatenate([up(p),p[...,2:]],-1)/size[:,None,None]
  # the same 3D points as seen from the palm itself
  y=m/np.linalg.norm(m,axis=1)[:,None]; x=w[:,5]-w[:,17]; x=x-(x*y).sum(1)[:,None]*y; x/=np.linalg.norm(x,axis=1)[:,None]+1e-9; z=np.cross(x,y)
  own=np.stack([(w*v[:,None]).sum(2) for v in (x,y,z)],-1)
  # bends between the parts of each finger
  bones=[]
  for k in range(5):
    ids=[0,1+4*k,2+4*k,3+4*k,4+4*k]
    for q in (w,pu):
      s=np.stack([q[:,ids[i+1]]-q[:,ids[i]] for i in range(4)],1); s/=np.linalg.norm(s,axis=2)[:,:,None]+1e-9
      bones+= [(s[:,i]*s[:,i+1]).sum(1) for i in range(3)]
  return np.concatenate([wu[:,1:].reshape(n,-1),pu[:,1:].reshape(n,-1),own[:,1:].reshape(n,-1),np.stack(bones,1)],1),a
def flip(P,W): P=P*[-1,1,1]; W=W*[-1,1,1]; return P,W
def rows(names):
  P=[];W=[];D=[];K=[];U=[];B=[]
  for n in names:
    for r in json.load(open(S+n+'.json')):
      if not r['points']: continue
      P.append(r['points']);W.append(r['world']);D.append(r['deg']);K.append(r.get('knuckles',[np.nan]*5));U.append(r['up']);B.append(r['back'])
  return np.array(P)*[640,480,640],np.array(W),np.concatenate([D,K],1),np.array(U),np.array(B)
def target(D,U,B,a):
  # bends as a share; directions turned upright like the points (picture y is down, camera y is up)
  t=[np.clip(D[:,0:1]/125,0,1.1),np.clip(D[:,1:5]/235,0,1.1)]
  ca,sa=np.cos(a),np.sin(a)
  for v in (U,B):
    x,y=v[:,0],-v[:,1]; t.append(np.stack([x*ca+y*sa,-x*sa+y*ca,v[:,2]],1))
  # At the knuckle: below 0 is up. A finger goes up far less than down and hardly
  # shows from the front, so up counts four times, or the net would skip it.
  K=D[:,5:]/90; t.append(np.where(K<0,UP*K,K))
  return np.concatenate(t,1)
def net(sizes,rng): return [[rng.normal(0,np.sqrt(2/sizes[i]),(sizes[i],sizes[i+1])),np.zeros(sizes[i+1])] for i in range(len(sizes)-1)]
def run(L,x,keep=False):
  hs=[x]
  for i,(w,b) in enumerate(L):
    x=x@w+b
    if i<len(L)-1: x=np.where(x>0,x,.05*x)
    hs.append(x)
  return hs if keep else x
def train(X,T,sizes,epochs=60,seed=1,decay=2e-3,noise=.05):
  rng=np.random.default_rng(seed); mu,sd=X.mean(0),X.std(0)+1e-3; X=((X-mu)/sd).astype('f4'); T=T.astype('f4'); L=[[a.astype('f4'),b.astype('f4')] for a,b in net([X.shape[1]]+sizes+[T.shape[1]],rng)]
  M=[[np.zeros_like(p) for p in l] for l in L];V=[[np.zeros_like(p) for p in l] for l in L];step=0;n=len(X);bs=256
  weight=np.array([1.3]+[1]*4+[3]*6+[1.2]+[1]*4,'f4')
  for e in range(epochs):
    lr=2e-3*(.5+.5*np.cos(np.pi*e/epochs))+2e-5; o=rng.permutation(n)
    for i in range(0,n-bs+1,bs):
      k=o[i:i+bs]; x=np.clip(X[k]+rng.normal(0,noise,(bs,X.shape[1])).astype('f4'),-6,6); hs=run(L,x,True); g=np.nan_to_num(np.clip(hs[-1]-T[k],-.35,.35))*weight/bs; step+=1
      for j in range(len(L)-1,-1,-1):
        h=hs[j]; gw,gb=h.T@g,g.sum(0); back=g@L[j][0].T
        if j: back*=np.where(h>0,1,.05)
        for q,gr in ((0,gw),(1,gb)):
          M[j][q]=.9*M[j][q]+.1*gr; V[j][q]=.999*V[j][q]+.001*gr*gr
          L[j][q]=L[j][q]-lr*((M[j][q]/(1-.9**step))/(np.sqrt(V[j][q]/(1-.999**step))+1e-8)+(decay*L[j][q] if q==0 else 0))
        g=back
  return mu,sd,L
def predict(m,X): return run(m[2],np.clip((X-m[0])/m[1],-6,6))
def save(models,path):
  import base64
  nets=[]
  for mu,sd,L in models:
    ls=[]
    for w,b in L:
      s=float(np.abs(w).max()); ls.append(dict(**{'from':w.shape[0],'to':w.shape[1]},scale=round(s,6),w=base64.b64encode(np.round(w/s*32767).astype('<i2').tobytes()).decode(),b=[round(float(v),5) for v in b]))
    nets.append(ls)
  mu,sd,_=models[0]
  d=dict(mean=[float('%.4g'%v) for v in mu],spread=[float('%.4g'%v) for v in sd],nets=nets)
  open(path,'w').write('// Made by tools/reader/fit.py. Do not edit.\nexport const DATA = '+json.dumps(d,separators=(',',':'))+';\n')

def both(names):
  """Every picture, and its mirror image."""
  P, W, D, U, B = rows(names)
  X, a = features(P, W)
  Pm, Wm = flip(P, W)
  Xm, am = features(Pm, Wm)
  other = [-1, 1, 1]
  return np.concatenate([X, Xm]), np.concatenate([target(D, U, B, a), target(D, U * other, B * other, am)])

def one(job):
  names, seed = job
  X, T = both(names)
  return train(X, T, [80, 40], epochs=20, noise=.2, decay=.04, seed=seed)

if __name__ == '__main__':
  films = sorted(f[:-5] for f in os.listdir(S) if f.endswith('.json'))
  unseen, seeds = films[-2:], (1, 2, 3)          # by name: films with moving knuckles
  with Pool(3) as pool:
    nets = pool.map(one, [(films[:-2], s) for s in seeds])
    X, T = both(unseen)
    y = sum(predict(m, X) for m in nets) / len(nets)
    print('films it has not seen:', unseen, 'bends off by', np.abs(y[:, :5] - T[:, :5]).mean(0).round(3), 'follows', [round(float(np.corrcoef(y[:, i], T[:, i])[0, 1]), 2) for i in range(5)])
    print('at the knuckle, in degrees (up counted four times), off by', (90 * np.abs(y[:, 11:] - T[:, 11:]).mean(0)).round(1), 'follows', [round(float(np.corrcoef(y[:, i], T[:, i])[0, 1]), 2) for i in range(11, 16)])
    save(pool.map(one, [(films, s) for s in seeds]), HERE + '/../../src/reader-data.js')
