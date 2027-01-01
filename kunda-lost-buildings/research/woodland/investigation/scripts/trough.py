"""Cross-sections at G. Field manual: J. Ümarik 1957, p. 96, fig. 8.
A sloping trench is entered at the mean of the top and bottom widths.
Modern proxies for lost shoulders and floors have no assumed identity.
"""
from measure import *
def span(p,t,lev):
 j=p.argmin()
 if p[j]>lev:return np.nan
 ii=np.flatnonzero(p[:j]>=lev);jj=np.flatnonzero(p[j:]>=lev)
 if not ii.size or not jj.size:return np.nan
 i=ii[-1];k=jj[0]+j
 lo=np.interp(lev,[p[i+1],p[i]],[t[i+1],t[i]])
 hi=np.interp(lev,[p[k-1],p[k]],[t[k-1],t[k]])
 return hi-lo
def samples(g,k,axis,along,cross,shift=0):
 a=np.deg2rad(axis);s=along;t=cross
 x=np.sin(a)*s+np.cos(a)*t
 y=np.cos(a)*s-np.sin(a)*t
 return map_coordinates(g,[(14-y)*10,(14+x)*10],order=1,mode='nearest')
def make():
 data=array('Kunda-grid.npz')
 out=[];profiles=[];summ=[]
 for year in [2019,2021]:
  k='G';g=gf(data[str(year)][KEYS.index(k)],2)
  _,_,_,ang,*_=footprint(g)
  a=np.arange(-12,12.001,.05);b=np.arange(-7.,7.001,.025)
  # Width across the hollow at 0.5 m intervals, north (negative) to south.
  for s in np.arange(-8.,8.001,.5):
   p=np.median(samples(g,k,ang,np.arange(-.3,.301,.05)[:,None]+s,b[None,:]),axis=0)
   floor=np.percentile(p[abs(b)<2],5)
   for top in [0,-.10,-.20,-.30]:
    for base in [.10,.20,.30]:
     wt=span(p,b,top)
     wb=span(p,b,floor+base)
     out.append([year,s,*np.round([ang,floor,top,base,wt,wb,(wt+wb)*.5],4)])
   if s in [-6,-4,-2,0,2,4,6]:
    for t,h in zip(b,p):profiles.append([year,'cross',s,round(t,3),round(h,4)])
  v=np.median(samples(g,k,ang,a[None,:],np.arange(-.45,.46,.05)[:,None]),axis=0)
  for t,h in zip(a,v):profiles.append([year,'long',0,round(t,3),round(h,4)])
  for i0 in [0,-.2,-.4,-.8,-1.,-1.25,-1.5,-1.6]:
   print(year,'floor length at',i0,round(span(v,a,i0),2))
  for i in [-9,-7,-5,-3,-1,1,3,5,7,9]:
   print(year,'long',i,np.round(v[np.argmin(abs(a-i))],2),end='  ')
  print('')
 arr=np.array(out)
 for y in [2019,2021]:
  for top in [0,-.10,-.20,-.30]:
   for base in [.10,.20,.30]:
    # First 6 m, 10 m and 14 m around the annotated centre. Not the ends.
    for m in [3,5,7]:
     sel=(arr[:,0]==y)&(arr[:,4]==top)&(arr[:,5]==base)&(abs(arr[:,1])<=m)
     h=arr[sel];a=h[:,8];valid=np.isfinite(a)
     summ.append([y,2*m,top,base,len(h),valid.sum(),*np.round(np.nanmedian(h[:,[6,7,8]],0),3),*np.round(np.nanpercentile(a,[10,90]),3),sum((a>=2.6)&(a<=3.4))])
     if top==-.2 and base==.2:print(summ[-1])
 csvout('trough-widths.csv','year along_m azimuth floor_z top_z base_height top_width floor_width mean_width'.split(),out)
 csvout('trough-tests.csv','year section_length top_z base_height total measurable upper50 lower50 mean50 mean10 mean90 n_in_table'.split(),summ)
 csvout('trough-profiles.csv','year axis along_m distance_m height_m'.split(),profiles)
if __name__=="__main__":make()
