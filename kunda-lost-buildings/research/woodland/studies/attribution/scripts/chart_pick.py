"""Для повторения чернового отбора связующих точек. Крупные ориентиры заданы на уменьшенных превью (.44 и .29).
Сравнивайте полученные b*_fast.csv с таблицей chart-ties. Выбор зависит от библиотеки и сборки."""
from oj import *
import cv2 as cv
from chart import image
cv.setNumThreads(1)
def ar(im):
 return cv.createCLAHE(clipLimit=2.8,tileGridSize=(16,16)).apply(im)
def desc(im,mult=1,n=24000):
 u=cv.resize(im,None,fx=mult,fy=mult,interpolation=cv.INTER_AREA if mult<1 else cv.INTER_LINEAR) if mult!=1 else im
 k,d=cv.SIFT_create(nfeatures=n,contrastThreshold=.02,nOctaveLayers=4).detectAndCompute(ar(u),None)
 return (np.array([a.pt for a in k])+.5)/mult-.5,d
anchors={
 636:[[94,422,53,508],[316,416,281,507],[226,364,182,462],[428,516,395,638],[422,296,392,378],[86,519,35,612],[397,629,356,764],[234,462,192,564],[212,157,166,211],[197,88,165,123],[320,150,290,201],[417,192,387,258]],
 642:[[94,422,126,495],[316,416,348,491],[226,364,253,445],[428,516,458,620],[422,296,455,361],[86,519,105,601],[397,629,420,743],[234,462,255,548],[212,157,236,190],[197,88,237,101],[320,150,359,182],[417,192,449,235]],
 643:[[638,394,210,402],[743,388,326,402],[633,281,209,272],[644,502,210,533],[754,500,329,533],[747,280,324,273],[844,61,438,13],[792,384,362,396],[585,343,145,329],[531,503,92,533]]}
def fit(b):return np.linalg.lstsq(np.c_[b[:,:2],np.ones(len(b))],b[:,2:4],rcond=None)[0]
def apply(m,x):return x@m[:2]+m[2]
def ties(n):
 cv.setRNGSeed(33)
 ref=cv.imread(str(image('ref')),0)
 m=cv.imread(str(image(n)),0)
 anc=np.array(anchors[n])/[.44,.44,.29,.29]
 # предварительное преобразование по нескольким сеткам и перекрёсткам
 M=fit(anc)
 print(n,M,np.linalg.norm(anc[:,2:]-apply(M,anc[:,:2]),axis=1).round(1))
 z=cv.warpAffine(m,M.T,(2000,2000),flags=cv.WARP_INVERSE_MAP|cv.INTER_LINEAR)
 k,d=desc(ref)
 v,dd=desc(z)
 nn=cv.FlannBasedMatcher(dict(algorithm=1,trees=8),dict(checks=86)).knnMatch(dd,d,k=2)
 good=[x for x,y in nn if x.distance<.95*y.distance and np.linalg.norm(v[x.queryIdx]-k[x.trainIdx])<22]
 x,y=np.array([k[p.trainIdx]for p in good]),np.array([v[p.queryIdx]for p in good])
 print('rough',len(x))
 # независимая подгонка левой и правой частей в месте физического склеивания листов
 a=np.c_[x,apply(M,y),[p.distance for p in good]]
 a=a[(a[:,1]>250)&(a[:,1]<1460)]
 a=a[a[:,0]<1155]if n!=643 else a[a[:,0]>1220]
 mm,ij=cv.estimateAffine2D(a[:,:2].copy(),a[:,2:4].copy(),ransacReprojThreshold=8,maxIters=20000)
 b=a[ij.ravel()>0]
 kee=[]
 for t in b[b[:,-1].argsort()]:
  if not any(np.linalg.norm(t[:2]-q[:2])<36 for q in kee):kee.append(t)
 b=np.array(kee)
 mm=fit(b)
 print(len(b),mm.round(3),apply(mm,(xy['N3']-[632000,6606000])/[8,-8]),np.percentile(np.linalg.norm(b[:,2:4]-apply(mm,b[:,:2]),axis=1),[25,50,90]))
 np.savetxt(C/f'b{n}_fast.csv',b,delimiter=',',fmt='%.3f')
