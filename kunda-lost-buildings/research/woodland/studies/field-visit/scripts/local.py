"""Compare modern relief of the inland sites to features in the coastal battery area.
This does not classify an individual mark in the coastal complex as a gun position.
"""
from compare import *
from scipy.ndimage import binary_fill_holes, generate_binary_structure
import cv2 as cv
def group(k):return k[0] if k[0] in 'RNLTG' else 'A'
def boxaspect(a):
 yy,xx=np.where(a)
 if not len(xx):return [np.nan]*6
 rect=cv.minAreaRect(np.float32(np.c_[xx,yy]))
 width,length=(np.sort(rect[1])+1)*.5
 return length,width,length/width,len(xx)*.25/(length*width),(xx.mean()-48)/2,(48-yy.mean())/2
def collect(arr,k,buff):
 z=arr[k];idx=48
 rad=int(buff*2)
 yy,xx=np.mgrid[-48:49,-48:49]
 zone=np.maximum(abs(xx),abs(yy))<=rad
 pick=np.where(zone,z,np.inf).argmin()
 row,col=np.unravel_index(pick,z.shape)
 depth=-z[row,col]
 peak=z[zone].max()
 lab,n=label(z<-.35*depth)
 status=lab[row,col]>0
 mask=binary_fill_holes(lab==lab[row,col]) if status else np.zeros_like(z,bool)
 # Several components may occupy the same space or meet the edge of the patch.
 cnt=np.bincount(lab[np.hypot(xx,yy)<34].ravel())[1:]
 close=np.count_nonzero(cnt>=12)
 L,W,ratio,fill,dx,dy=boxaspect(mask)
 h=z[row-24:row+24,col-24:col+24]
 v,metrics=profile(h)
 return np.array([.5*(col-idx),-.5*(row-idx),depth,*metrics[1:],mask.sum()*.25,L,W,ratio,fill,close,dx,dy]),v
def prep0():
 data=array('local-reference.npz')
 entries=readf('local-reference.csv')
 ids=[k['id']+'_'+k['year'] for k in entries]
 arr=relief(np.stack([data[k] for k in ids]))
 return dict(zip(ids,arr)),entries
def main():
 arr,entries=prep0()
 summary=[];export=[]
 for y in [2022,2018]:
  ys=[v['id'] for v in entries if v['year']==str(y)]
  keys=np.array([group(k) for k in ys])
  for buff in [0,2,4,6]:
   result=[collect(arr,k+'_'+str(y),buff) for k in ys]
   metrics,prof=map(np.stack,zip(*result))
   sc=pairs(prof,prof)
   for i,k in enumerate(ys):
    export.append([k,y,buff,*np.round(metrics[i],3),*[round(np.median(sc[i,(keys==o)&(np.arange(len(keys))!=i),0]),4) if (keys==o).sum()>1 or k!='G' else '' for o in 'ANGLRT']])
   for g in 'ANGLRT':
    a=keys==g
    within=np.triu(np.outer(a,a),1)
    summary.append([g,y,buff,int(a.sum()),int(metrics[a,6].sum()),*np.nanmedian(metrics[a][:,[2,7,8,9,10,11,12]],0).round(3),*[round(np.median(sc[:,:,0][within] if g==g2 else sc[a,:,0][:,keys==g2]),4) if g!=g2 or a.sum()>1 else '' for g2 in 'ANGLRT']])
 header=['group','year','search_m','count','resolved','low','area','length','width','aspect','fill','n_lows']+['r'+g for g in 'ANGLRT']
 csvout('local-study.csv',header,summary)
 csvout('local-shapes.csv',['id','year','search_m','dx','dy','low','area24','bank','edge24','resolved','area','length','width','aspect','fill','n_lows','centroid_e','centroid_n',*header[12:]],export)
if __name__=="__main__":main()
