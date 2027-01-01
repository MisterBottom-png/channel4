"""Measure how correlations and outline filling change with the field of view.
Coastal targets R1 through R5 are those visible at the inventory's Toolse complex.
"""
from local import *
from scipy.ndimage import map_coordinates
targets=['G','R1','R2','R3','R4','R5','R6']+list('ABCDEF')+['N'+str(i) for i in range(1,10)]+['L'+str(i) for i in range(1,10)]
def arc(z,cx,cy,r):
 # 0.5 m bins, 5 degree sample spacing. Only use the inscribed disk.
 rho=np.arange(.25,r,.5)[:,None]*2;ang=np.arange(72)*np.pi/36
 p=map_coordinates(z,[48-2*cy-rho*np.cos(ang),48+2*cx+rho*np.sin(ang)],order=1,mode='nearest')
 return (p-(p*rho).sum()/(rho.sum()*72))*np.sqrt(rho)
def calc(data,y,buff,thr,rad):
 ar=[];rows=[]
 for k in targets:
  z=data[k+'_'+str(y)]
  c=48
  r=round(buff*2)
  i,j=np.unravel_index(z[c-r:c+r+1,c-r:c+r+1].argmin(),(2*r+1,2*r+1))
  i+=c-r;j+=c-r
  lev=-z[i,j]*thr if thr>0 else abs(thr)
  groups,n=label(z<-lev)
  if groups[i,j]>0:
   mask=binary_fill_holes(groups==groups[i,j]);L,W,rat,fill,dx,dy=boxaspect(mask)
   edge=np.any(mask[0]|mask[-1]|mask[:,0]|mask[:,-1])
  else:
   mask=np.zeros(z.shape,bool)
   L=W=rat=fill=np.nan;dx=dy=0;edge=False
  ar.append(arc(z,dx,dy,rad))
  rows.append([y,k,buff,thr,rad,*np.round([lev,L,W,fill,dx,dy,mask.sum()*.25],3),int(edge),int(max(abs(dx),abs(dy))+rad>24.)])
 vec=pairs(np.stack(ar),np.stack(ar))[:,:,0]
 for i,r in enumerate(rows):
  r.extend(np.round([vec[i,0],np.median(vec[i,1:6]),np.median(vec[i,7:13]),np.median(vec[i,13:22]),np.median(vec[i,22:])],5))
 return rows
if __name__=="__main__":
 data,entries=prep0()
 summary=[];out=[]
 for y in [2022,2018]:
  for buff in [2,4,6]:
   for thr in [.2,.35,.5,-.22,-.3]:
    for rad in [4,8,12,16,18]:
     rows=calc(data,y,buff,thr,rad);out+=rows
     s=np.array([r[5:] for r in rows],float)
     if thr==.35 and buff==4:
      print(y,rad,'G vs R,A,N,L',s[0,10:].round(3),'G/R fill',s[0,3],np.median(s[1:6,3]).round(3),'clipped R',int(s[1:6,7:].T[0:2].sum()))
     summary.append([y,buff,thr,rad,int(s[:6,7:9].sum()),*s[0,10:],s[0,3],np.nanmedian(s[1:6,3]),np.nanmax(s[1:6,3])])
 csvout('toolse.csv','year id box_m cutoff radius actual_cut length width fill dx dy area clipped clipped_arc rG rR rA rN rL'.split(),out)
 csvout('toolse-test.csv','year box_m cutoff radius clipped_count rG_R rG_A rG_N rG_L G_fill R_median_fill R_highest_fill'.split(),summary)
