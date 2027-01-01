"""Первый проход по фотоснимкам. Не читает координат выемок и старых отметок пятен."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps
import gzip,csv,os,requests,hashlib
import cv2 as cv
cv.setNumThreads(1)
A=Path(__file__).resolve().parents[1]
I=Path(os.environ.get('OJ_BASE',A.parents[1]))/'investigation'
W=Path(os.environ.get('OJ_WORK',A/'work'))
folder=W/'photos'
folder.mkdir(exist_ok=True,parents=True)
reg=I/'registration'
# Опоры и матрицы из investigation/scripts/photo_controls.py. Первые две точки задают подобие.
base=np.array([[734.5,1055.5],[978.5,1106.5],[792.5,1229.5]],float)
gcp={214613:[[3244,329],[3626,404],[3339,591]],214644:[[3383,3267],[3753,3340],[3462.5,3519.5]],
     141951:[[4263.5,1444],[4518,1478],[4327,1610]],227887:[[4794,5299],[5573.1,5447.4],[5009.2,5851.8]],
     181975:[[4404.5,5259.4],[4983.6,5366.9],[4564,5668.5]]}
order=[214613,218586,214643,214644,218587,141950,141951,227887,40245,40246,40147,40148,40149,40247,181975]
box0=(135,180,1185,1320) # 640000+x; 6598800-y
pix=.6
def raw(k):
    path=folder/f'raw{k}.jpg'
    info=next(s for s in csv.DictReader(open(I/'documents/sources.csv'))if s['item']==str(k))
    for f in [path,I/'documents'/info['local_copy']]:
        if f.is_file():path=f;break
    else:
        r=requests.get(info['url'],timeout=150);r.raise_for_status()
        path.write_bytes(r.content)
    assert hashlib.sha256(path.read_bytes()).hexdigest()==info['sha256']
    with Image.open(path)as im:return np.asarray(ImageOps.exif_transpose(im).convert('L'))
def proj(H,p):
    z=np.column_stack((p,np.ones(len(p))))@H.T
    return z[:,:2]/z[:,2:]
def matrix(k):
    if k<100000:
        h=np.load(reg/f'hi{k}.npz')['h']
        return h@np.array([[1,0,-200.68359375],[0,1,-300.48828125],[0,0,.9765625]]),None
    if k in gcp:q=np.array(gcp[k])
    elif k==141950:q=proj(np.load(reg/'reg59.npz')['H'],gcp[141951])
    else:q=proj(np.load(reg/f'r214644_{k}.npz')['h'],gcp[214644])
    a,b=base[:2]; u,v=q[:2]
    dx,dy=b-a; w=v-u
    sc=np.linalg.solve([[dx,-dy],[dy,dx]],w)
    m=np.array([[sc[0],-sc[1]],[sc[1],sc[0]]])
    H=np.eye(3);H[:2,:2]=m;H[:2,2]=u-m@a
    return H,q
def rectify(im,H,box=box0,res=pix):
    x,y,x2,y2=box
    w,h=np.round(np.array([x2-x,y2-y])/res).astype(int)
    return cv.warpPerspective(im,H@np.array([[res,0,x],[0,res,y],[0,0,1.]]),(w,h),
            flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP,borderValue=0)
def measure(im,k):
    # Пятна обоих знаков в общей зоне 1,05 × 1,14 км. Отсев чёрной рамки снимка.
    inp=im.astype('f')
    valid=cv.distanceTransform((inp>4).astype('uint8'),cv.DIST_L2,3)>(30/pix)
    valid[:40]=False;valid[-40:]=False;valid[:,:40]=False;valid[:,-40:]=False
    if not valid.any():return
    def blur(a,s):return cv.GaussianBlur(a,(0,0),s/pix)
    for sz in (1.7,4.,8.):
        small=blur(inp,sz)
        dog=small-blur(inp,sz*2.15)
        local=np.sqrt(np.maximum(blur(dog**2,sz*3),0))
        for sign in (-1,1):
            # Ограничение нормировки в однородных полях. Окно для исключения соседних максимумов.
            response=sign*dog/(local+2)
            w=2*int(np.ceil(sz*1.6/pix))+1
            peak=(response==cv.dilate(response,np.ones((w,w),'uint8')))&valid&(response>=1.15)&(dog*sign>=4.)
            y,x=np.nonzero(peak)
            for i,j in zip(y,x):
                yield (k,int(sz*10),sign,round(box0[0]+pix*j,2),round(box0[1]+pix*i,2),round(float(response[i,j]),4),round(float(dog[i,j]),3))
def run():
    path=folder/'photo-marks.csv'
    with open(path,'w',newline='')as f:
        writer=csv.writer(f,lineterminator='\n');writer.writerow('frame scale_dm sign x y strength tone'.split())
        for k in order:
            h,q=matrix(k)
            im=rectify(raw(k),h)
            cv.imwrite(str(folder/f'm{k}.png'),im)
            rows=list(measure(im,k))
            writer.writerows(rows)
            print(k,len(rows),flush=True)
    sig=hashlib.sha256(path.read_bytes()).hexdigest()
    print(sig)
    if sig=='6a1e656f62a27405ff7ce175d50a10cbc66c4a5ad600b5763b6e784aec97b093':
        (A/'tables/photo-marks.csv.gz').write_bytes(gzip.compress(path.read_bytes(),mtime=0))
    else:print('Другая версия OpenCV или декодера, результат оставлен в рабочей папке.')
if __name__=='__main__':run()
