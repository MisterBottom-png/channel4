from terrain import *
def local(p):
 y,x=np.mgrid[19:-19.1:-.25,-19:19.1:.25]
 im=LinearNDInterpolator(p[:,:2],p[:,2])(x,y)
 ind=__import__('scipy').ndimage.distance_transform_edt(~np.isfinite(im),return_distances=False,return_indices=True)
 im=im[tuple(ind)]
 return x,y,gf(im,2)-gf(im,16)
def est(q,x,y,h):
 m=x*x+y*y<=(4**2 if q=='U' else 2**2)
 d=-h[m].min();cy,cx=np.unravel_index(np.argmin(np.where(m,h,999)),h.shape)
 ans=[]
 for frac in [0.25,.35,.45,.55,.65]:
  z,_=label(h<-frac*d)
  c=z==z[cy,cx]
  coords=np.stack([x[c],y[c]],1).astype('float32')
  (a,b),(w,l),dr=cv.minAreaRect(coords)
  if l>w:w,l=l,w;dr+=90
  cutkey=c[0,:].any() or c[:,0].any() or c[-1,:].any() or c[:,-1].any()
  ans.append(dict(site=q,frac=frac,low=d,area=c.sum()*.25**2,L=w+.25,W=l+.25,aspect=(w+.25)/(l+.25),az=(90-dr)%180,dx=a,dy=b,edge=int(cutkey)))
 return ans
def main():
 pts=dict(np.load('samples.npz'));pts['U']=np.load('uljaste.npy')
 rows=[];mat={}
 for k in ['N2019','N2021','K5','U','Lauga-2','Jarvekula-1','Sik-3','Sik-1','K1','K4']:
  x,y,h=local(pts[k])
  z=est(k,x,y,h);rows+=z;mat[k]=h.astype('float32')
  print(k,np.round([[t[v]for v in ['L','W','aspect','az','dx','dy']]for t in z[1:4]],2).tolist())
 writeout('stretch.csv',rows)
 np.savez_compressed('local.npz',**mat)
if __name__=='__main__':main()
