from geom import *
from scipy.ndimage import gaussian_filter1d as bl1,label
import math
def rays(k,year,width=.8,sigma=2,cross=True,step=1.0):
 g=extract(k,year,sigma);*_,cx,cy,_=floor(k,4040-year if cross else year)
 a,b,_=planes[k]
 r=np.arange(0,9.001,.1)[:,None]
 az=np.deg2rad(np.arange(360))[None,:]
 arr=[]
 for sd in np.linspace(-width/2,width/2,9):
  x=cx+r*np.sin(az)+sd*np.cos(az);y=cy+r*np.cos(az)-sd*np.sin(az)
  arr.append(map_coordinates(g,[(14-y)*10,(14+x)*10],order=1,mode='nearest'))
 pr=np.median(arr,axis=0)
 raw=pr+r*(a*np.sin(az)+b*np.cos(az))
 n=round(step*10)
 h=np.max(pr,axis=0)
 maxs=np.max(raw[n:]-raw[:-n],axis=0)
 angle=np.degrees(np.arctan(maxs/(.1*n)))
 avr=raw[0]
 return h,angle,pr,raw
def arcs(test):
 t=np.array(test).astype(int);v=np.diff(np.r_[t[-1],t])
 s=np.where(v==1)[0];e=np.where(v==-1)[0]
 if len(s)==0:return [] if not t[0] else [(0,359,360)]
 out=[]
 for st in s:
  en=np.min((e-st)%360)
  out.append((int(st),int((st+en-1)%360),int(en)))
 return out
def fmt(ar):return " ".join('%d–%d'%a[:2]for a in ar if a[2]>=5) or "—"
def main():
 rows=[]
 for k in ids:
  for yr in [2019,2021]:
   h,a,pr,raw=rays(k,yr)
   ind=np.argmin(h); ix=np.argmin(a);mid=np.median(a)
   print(k,yr,'minCrest%3d %.02f %2.0f°  easiest%3d %.02f %2.0f°  med %2.0f°'%(ind,h[ind],a[ind],ix,h[ix],a[ix],mid))
   print('     h<.20',fmt(arcs(h<.2)),'h<.30',fmt(arcs(h<.3)),'slope<30',fmt(arcs(a<30)),'slope<35',fmt(arcs(a<35)))
   for i in range(360):rows.append([k,yr,i,round(h[i],4),round(a[i],3)])
 with open('az.csv','w') as f:
  w=csv.writer(f);w.writerow(['id','year','azimuth','max_bank_m','max_1m_slope_deg']);w.writerows(rows)
if __name__=="__main__":main()
