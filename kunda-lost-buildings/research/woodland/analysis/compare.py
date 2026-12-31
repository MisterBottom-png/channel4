import numpy as np
from scipy.ndimage import label,gaussian_filter as gf,map_coordinates
from functools import lru_cache
@lru_cache(None)
def get(i,scale=4):
 h=np.load('gr%d.npy'%i)
 if np.isnan(h).any():
  from scipy.ndimage import distance_transform_edt
  h=h[tuple(distance_transform_edt(np.isnan(h),return_distances=False,return_indices=True))]
 return gf(h,1)-gf(h,scale*2)
def describe(i,x,y,scale=4):
 r=get(i,scale)
 a,b=300-round(y*2),300+round(x*2)
 m,n=np.unravel_index(np.nanargmin(r[a-4:a+5,b-4:b+5]),(9,9));a+=m-4;b+=n-4
 q=r[a-24:a+24,b-24:b+24]
 l,_=label(q<r[a,b]*.35);v,u=np.where(l==l[24,24]);ratio=np.sqrt(np.linalg.eigvalsh(np.cov(u,v)+np.eye(2)*.08));elong=ratio[1]/ratio[0]
 az=np.arange(72)*np.pi/36;rr=np.arange(1,7,.25)[:,None]
 crest=map_coordinates(q,[v.mean()-2*rr*np.cos(az),u.mean()+2*rr*np.sin(az)],order=1).max(0)
 return [(b-300)*.5,(300-a)*.5,len(v)*.25,-r[a,b],elong,np.median(crest)],q
def sample(i,pt,scale):
 f,h=describe(i,*pt,scale)
 l,_=label(h<-.35*f[3]);a,b=np.where(l==l[24,24]);az=np.arange(72)*np.pi/36;rr=np.arange(.25,8,.5)[:,None]
 r=map_coordinates(h,[a.mean()-2*rr*np.cos(az),b.mean()+2*rr*np.sin(az)],order=1)
 return f,r
def scores(a,b):
 w=(np.arange(len(a))+.5)[:,None]
 a=a-np.average(a,weights=np.broadcast_to(w,a.shape));b=b-np.average(b,weights=np.broadcast_to(w,b.shape))
 a=a*np.sqrt(w);b=b*np.sqrt(w)
 c=np.fft.irfft(np.sum(np.fft.rfft(a)*np.fft.rfft(b).conj(),axis=0)).max()
 return c/np.linalg.norm(a)/np.linalg.norm(b), np.sqrt(max(0,(np.sum(a*a)+np.sum(b*b)-2*c)/w.sum()/72))
groups={20: [(35, 88), (10, 68), (-55, 55), (50, 48), (-38, 32), (-40, -59), (11, -106)], 21: [(0.5, 0), (-9, -5.5), (4, -7.5), (-13.5, -8.5), (-0.5, -10), (-17.5, -11), (-23.5, -13), (-4.5, -13), (-9, -15.5), (-13.5, -18), (-18, -20.5), (-32, -27.5), (-36.5, -30), (-41.5, -32.5), (-46, -35), (-57, -40), (-63, -43.5), (-70, -47.5), (-75.5, -51), (-80.5, -52.5), (-84.5, -55), (-88, -56.5)], 6: [(-36, -3), (-31, 1), (-26, 4), (-20, 11), (-14, 15), (-8, 21), (-2, 25), (4, 31), (-25, -13), (-19, -10), (-13, -5), (0, 6), (8, 12), (15, 20)], 15: [(-23.5, 5), (7, 3), (0.5, 0.5), (-12.5, 0), (4, -3.5), (2.5, -16), (7.5, -16.5), (6, -24.5), (11, -24.5), (0.5, -25), (-4, -27)], 13: [(4, 16), (16, 19)], 1: [(16, 14), (24, 31)], 7: [(5, 34), (33, 31)], 8: [(11, 3), (24, 20)]}
groups[15]=[(-23.5,5),(7,3),(.5,.5),(-12.5,0),(4,-3.5),(2.5,-16),(7.5,-16.5),(6,-24.5),(11,-24.5),(.5,-25),(-4,-27)]
ids=[20,21,6,15,13,1,7,8]
names=['Kunda','Erastvere','Kinksi','Sesniki','Järveküla','Pikasilla','Võika','Kõlgumäe']
def run(scale):
 sets={}
 for i in ids:
  sets[i]=[sample(i,p,scale) for p in groups[i]]
 for i in ids:
  vals=sets[i];mat=np.array([[scores(a[1],b[1]) for b in vals] for a in sets[20][:6]])
  np.save('score%d-%d'%(scale,i),mat)
  print(scale,i,len(vals),np.median([v[0][2:] for v in vals[:6 if i==20 else None]],0).round(2),np.median(mat,(0,1)).round(3),np.median(mat[:,:,0],1).round(2))
 return sets
if __name__=='__main__':
 for scale in [4,3,5]:run(scale)
