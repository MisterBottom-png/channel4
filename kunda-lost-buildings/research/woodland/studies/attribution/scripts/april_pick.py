"""Попытка повторить автоматический отбор совпадений, точные опоры заморожены в april-ties.csv.
При использовании других версий OpenCV возможны отличия. Напрямую с WMS для 153 и 156 нет устойчивого решения."""
from april import *
import cv2 as cv
cv.setNumThreads(1)
def getimg(k):
    return np.asarray(raster(k).crop(boxes[k]))
def match(a,b,zoom):
    s=cv.SIFT_create(nfeatures=13000,contrastThreshold=.013)
    ka,da=s.detectAndCompute(a,None)
    bb=cv.resize(b,None,fx=zoom,fy=zoom,interpolation=cv.INTER_CUBIC)
    kb,db=s.detectAndCompute(bb,None)
    m=cv.FlannBasedMatcher(dict(algorithm=1,trees=6),dict(checks=99))
    g=m.knnMatch(da,db,k=2)
    pts=np.array([list(ka[u.queryIdx].pt)+list((np.array(kb[u.trainIdx].pt)+.5)/zoom-.5)+[u.distance] for u,v in g if u.distance<.82*v.distance])
    mat,st=cv.estimateAffine2D(pts[:,:2].copy(),pts[:,2:4].copy(),ransacReprojThreshold=6.9,maxIters=10000,confidence=.999)
    assert mat is not None
    return pts[st.ravel()>0]
frames={}
def find(v):
    if not frames:
        t=cv.imread(str(image('ref')),0)
        a=getimg(75)
        for k in [153,156,75]:
            b=getimg(k)
            mr=match(t,b,1.42)
            frames[k]=mr if k==75 else match(a,b,1.18)
    return frames[v]
