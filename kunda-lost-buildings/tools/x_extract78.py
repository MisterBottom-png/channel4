import numpy as np, json, cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
BBOX=(640500,6595500,646500,6601700)
im=np.array(Image.open('maps/nltopo_c63_10T.png').convert('RGB')).astype(np.int16)
R,G,B=im[...,0],im[...,1],im[...,2]
ink=((B-R)>35)&(R<170)
ink8=(ink*255).astype(np.uint8)
k7=cv2.getStructuringElement(cv2.MORPH_RECT,(6,6))
k3=cv2.getStructuringElement(cv2.MORPH_RECT,(3,3))
op=cv2.morphologyEx(ink8,cv2.MORPH_OPEN,k7)
rec=cv2.bitwise_and(cv2.dilate(op,k3),ink8)
rec=cv2.morphologyEx(rec,cv2.MORPH_OPEN,k3)
cnts,_=cv2.findContours(rec,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
out=np.zeros_like(rec); feats=[]
for c in cnts:
    a=cv2.contourArea(c)
    if a<45 or a>30000: continue
    hull=cv2.convexHull(c); ha=cv2.contourArea(hull)
    (cx,cy),(w,h),ang=cv2.minAreaRect(c)
    if min(w,h)<5: continue
    sol=a/ha if ha>0 else 0
    rect=a/(w*h) if w*h>0 else 0
    if sol<0.72: continue
    if rect<0.5: continue
    cv2.drawContours(out,[c],-1,255,-1)
    eps=1.2
    ap=cv2.approxPolyDP(c,eps,True)[:,0,:]
    poly=[[float(BBOX[0]+x+0.5), float(BBOX[3]-y-0.5)] for x,y in ap]
    feats.append({"area":float(a),"sol":float(sol),"rect":float(rect),"poly":poly,"c":[float(BBOX[0]+cx),float(BBOX[3]-cy)]})
print('buildings 1978:',len(feats))
cv2.imwrite('work/c63_bld.png',out)
json.dump(feats,open('work/c63_bld.json','w'))
m=np.array(Image.open('maps/nltopo_c63_10T.png').convert('RGB'))
def win(arr,e0,n0,e1,n1): return arr[int(BBOX[3]-n1):int(BBOX[3]-n0), int(e0-BBOX[0]):int(e1-BBOX[0])]
for name,(e0,n0,e1,n1) in {'t1':(643000,6598200,644000,6599000),'t2':(641800,6598200,642800,6599000)}.items():
    a=win(m,e0,n0,e1,n1).copy(); bb=win(out,e0,n0,e1,n1)
    ov=a.copy(); ov[bb>0]=(255,0,0)
    Image.fromarray(np.concatenate([a,ov],axis=1)).save(f'views/c63_extract_{name}.jpg',quality=85)
