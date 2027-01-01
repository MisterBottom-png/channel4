from gaps import *
from compare import make,profile
from alternatives import examples,one
from scipy.ndimage import map_coordinates
def getgroups():
 groups,flags,_=make()
 e,raw=examples()
 a,*_=one(raw,2)
 groups["Hirvasvuohppi"]=a[np.array([r['group']=='Hirvasvuohppi' for r in e])]
 return groups
def summary(t):
 p,st=profile(t)
 d,area,b,_,ok=st
 if not ok:return None
 lab,n=label(t<-.35*d)
 ii,jj=np.where(lab==lab[24,24]);cy,cx=ii.mean(),jj.mean()
 if np.hypot(cx-24,cy-24)>7:return None
 deg=np.arange(360)
 az=np.deg2rad(deg)[None,:]
 radii=np.arange(0,8.05,.125)[:,None]
 ortho=np.arange(-.4,.41,.2)
 runs=[]
 for off in ortho:
  xx=cx+2*(radii*np.sin(az)+off*np.cos(az));yy=cy-2*(radii*np.cos(az)-off*np.sin(az))
  runs.append(map_coordinates(t,[yy,xx],order=1,mode='nearest'))
 pr=np.median(runs,axis=0)
 peak=pr.max(0);slope=(pr[8:]-pr[:-8]).max(0)
 return np.median(peak),np.median(slope),peak,slope,area,d
def metrics(q,h=.5,a=.8):
 ph,sa,pe,sl,ar,d=q
 sector=arcs((pe<ph*h)&(sl<sa*a))
 valid=[p for p in sector if p[-1]>=5]
 dr=wid=0
 if len(valid):
  s,e,wid=max(valid,key=lambda p:p[-1]);dr=(s+(wid-1)/2)%360
 return [ph,sa,ar,d,len(valid),dr,wid]
def run():
 groups=getgroups()
 labs=['A2022','A2018','N2022','N2018','Skogby','Soviet','Finnish','Hirvasvuohppi','EE military','EE potatoes','Sikonummi','Jarvekula','Pikasilla']
 res=[]
 for l in labs:
  count=[]
  for j,t in enumerate(groups[l]):
   key=(list("ABCDEF")[j] if l[:1]=='A' else ("N"+str(j+1) if l[:1]=='N' else '-'))
   q=summary(t)
   if q is None:continue
   for h in [.4,.5,.6]:
    for s in [.7,.8,.9]:
     vals=metrics(q,h,s)
     res.append([l,j,key,h,s,*vals])
     if h==.5 and s==.8:count.append(vals)
  m=np.array(count)
  print(l,len(groups[l]),len(count),np.sum(m[:,4]==1),np.sum(m[:,4]>1),np.round(m[:,5]).astype(int) if l.startswith(('A','N')) else "",flush=True)
 with open('comparison.csv','w') as f:
  w=csv.writer(f);w.writerow(['group','index','id','h','s','height','gradient','area','low','n','az','width']);w.writerows(res)
if __name__=="__main__":run()
