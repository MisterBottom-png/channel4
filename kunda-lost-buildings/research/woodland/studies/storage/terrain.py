from traits import *
def morph(g,cx,cy,az=0):
 r=np.arange(.25,8.01,.25)[:,None]
 z=radial(g,r,cx,cy,az+np.arange(0,360,3)[None,:])
 # angle 0 at the selected lowest side; no extra optimisation
 return z
def corr(a,b,mode):
 if mode=='asym':a=a-a.mean(1,keepdims=True);b=b-b.mean(1,keepdims=True)
 w=np.arange(1,a.shape[0]+1)[:,None].astype(float)
 def normalize(t):
  f=(t-(w*t).sum()/(w.sum()*t.shape[1]))*np.sqrt(w)
  return f/np.linalg.norm(f)
 return (normalize(a)*normalize(b)).sum()
def run():
 pts=dict(np.load('samples.npz'));out=[];skips=[];keep={}
 for k in sorted(pts,key=lambda x:x!='N2021'):
  p=pts[k]
  try:g=gf(model(p)[0],2)
  except AssertionError:skips.append(dict(key=k,why='Coverage'));continue
  if (g[rad<2]>=-.2).all():skips.append(dict(key=k,why='Shallow'));continue
  cut=footprint(g)[0]
  if np.max(rad[cut])>9:skips.append(dict(key=k,why='Beyond 9m'));continue
  if cut.sum()<100:skips.append(dict(key=k,why='Below 1m2'));continue
  t=desc(g)
  if np.hypot(t['dx'],t['dy'])>3.5:skips.append(dict(key=k,why='Displaced'));continue
  keep[k]=g.astype('float32')
  a=morph(g,t['dx'],t['dy'],t['az'])
  if k=='N2021':ref=a
  e=(a-ref)**2
  s=np.sqrt(np.average(e.mean(1),weights=np.arange(1,33)))
  out.append(dict(key=k,r=corr(a,ref,'all'),resid=corr(a,ref,'asym'),rms=s,vol=-.01*g[cut].sum(),**t))
 writeout('detailed.csv',out);writeout('skips.csv',skips)
 np.savez_compressed('grid.npz',**keep)
if __name__=='__main__':run()
