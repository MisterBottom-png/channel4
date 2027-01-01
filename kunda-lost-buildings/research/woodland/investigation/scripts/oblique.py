"""Reproject a ground-only relief into an oblique view. Original image from Fotoladu.
Data was extracted 1 January 2027, license attribution in the plate. Approximate
ground-plane projective match. No inference is made on heights from a single view.
"""
from examples import *
import cv2 as cv
import sys
rec=readf('centres.csv')[:7]
world=np.float64([(a['easting'],a['northing']) for a in rec])
src=np.load(D/'oblique-fit.npz')
def project(q,H):
 p=(q-src['xy'])@H[:,:2].T+H[:,2]
 return p[...,:2]/p[...,2:]
def checks():
 # For each pit remove the nearby matches and refit the rest, purely as a stability test.
 xy,pix=src['support'],src['pix']
 cover=np.hypot(*(xy[:,None,:]-world).transpose(2,0,1))
 H=src['H']
 rows=[]
 for j,a in enumerate(world):
  fit=(cover[:,j]>=40)
  r,_=cv.findHomography((xy-src['xy'])[fit],pix[fit],method=0)
  pt=project(a,H)
  test=project(a,r)
  loc=cover[:,j]<40
  ds=np.linalg.norm(project(xy[loc],r)-pix[loc],axis=1)
  rows.append([rec[j]['id'],*np.round(pt,2),np.count_nonzero(loc),round(np.linalg.norm(test-pt),3),
           *(np.round(np.percentile(ds,[50,90]),2) if len(ds)>0 else ['',''])])
 csvout('oblique.csv','pit x y n_within_40m shift_px held50_px held90_px'.split(),rows)
 return rows
def build():
 wh=(1192,1995)
 im=Image.new('RGB',wh,paper)
 d=ImageDraw.Draw(im)
 d.rectangle((0,0,wh[0],148),fill=navy)
 text(d,30,22,'KUNDA    /    TOOLSE RIVER                                     SOUTHERN GROUP',24,'#98e2ca',True)
 text(d,28,69,'The clearing in May 2014',56,'white',True)
 left=26
 x0,y0=572,662
 W,H=570,363
 ap=Image.open(D/'144061.jpg')
 crop=ap.crop((x0,y0,x0+W,y0+H)).resize((W*2,H*2),Image.Resampling.LANCZOS)
 v,u=np.mgrid[0:H*2,0:W*2]
 p=np.linalg.inv(src['H'])
 xy=np.stack((x0+(u-.5)/2,y0+(v-.5)/2),axis=-1)@p[:,:2].T+p[:,2]
 w=xy[:,:,:2]/xy[:,:,2:]+src['xy']
 sx,sy=(w-[640200,6598500]).transpose(2,0,1)*np.array([3,-3])[:,None,None]-.5
 a=np.asarray(Image.open(D.parent/'field/assets/2021.webp'))
 b=cv.remap(a,np.float32(sx),np.float32(sy),interpolation=cv.INTER_CUBIC,borderMode=cv.BORDER_CONSTANT,borderValue=(207,218,206))
 pts=(project(world,src['H'])-[x0,y0])*2+.5
 north=project(world[1]+[0,10],src['H'])-project(world[1],src['H'])
 north/=np.linalg.norm(north)
 for row,scene in enumerate([crop,Image.fromarray(b)]):
  y=220+row*(H*2+78)
  im.paste(scene,(left,y))
  text(d,28,y-48,['16 May 2014     /     Oblique photograph','22 April 2021     /     Laser relief aligned to the photo'][row],33,navy,True)
  for i,q in enumerate(pts):
   x0,y1=q+[left,y]
   r=[34,35,34,32,31,34,39][i]
   off=[[0,59],[29,55],[58,1],[0,-60],[52,33],[0,-61],[-60,-7]][i]
   xc,yc=x0+off[0],y1+off[1]
   col='#ffffa7' if row==0 else '#ffe08a'
   d.ellipse((x0-r,y1-r,x0+r,y1+r),outline=navy,width=4)
   d.ellipse((x0-r,y1-r,x0+r,y1+r),outline=col,width=2)
   d.ellipse((xc-21,yc-21,xc+21,yc+21),fill=navy,outline=col,width=2)
   text(d,xc,yc-1,'ABCDEFG'[i],27,'white',True,'mm')
  C=np.array([left+62,y+65])
  tangent=np.array([-north[1],north[0]])
  d.ellipse((*C-49,*C+49),fill=navy,outline=paper,width=1)
  d.polygon([tuple(t) for t in (C+north*39,C-north*2-tangent*13,C+north*7,C-north*2+tangent*13)],fill='#ace7da')
  text(d,*(C-north*19),'N',24,paper,True,'mm')
 for j,s in enumerate(['Dark marks line up with A–E. F is less clear. Trees cover G.',
                        'Circles mark the projected centres. The photo cannot date construction.',
                        'I aligned the photo to 2014 map imagery using 383 matched points.']):
  text(d,28,1775+45*j,s,28,teal if j==0 else navy,j==0)
 d.line((27,1912,1162,1912),fill='#95b8ad',width=2)
 text(d,29,1934,'Maa- ja Ruumiamet  /  Fotoladu 144061  /  ALS 597640  /  Extracted 1 Jan 2027',24,teal,True)
 im.save('figures/Kunda-2014-clearing.jpg',quality=96)
if __name__=="__main__":
 print(checks());build()
