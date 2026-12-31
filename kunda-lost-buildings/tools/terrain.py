"""Screen one-metre L-EST97 bare earth for compact relief anomalies."""
from pathlib import Path
import json
import sys
import cv2
import numpy as np
from relief import load, BBOX

WEST, SOUTH, EAST, NORTH = BBOX
ROOT = Path(__file__).resolve().parents[1]


def screen(folder):
    z = load(folder, '_dtm_1m.tif')
    np.save(folder/'ground.npy',z)
    mask = (~np.isfinite(z) | (z < 1)).astype('uint8')
    z[mask>0] = 0
    mask = cv2.dilate(mask, np.ones((35,35),np.uint8))
    # Exclude buildings with known register geometry, even if subsequently lost.
    for q in json.loads((ROOT/'data/ehr_kunda.json').read_text())['queries']:
        for row in q['data']:
            g = (row.get('geometry') or {}).get('geometry')
            if not g or row['buildingType']['code']!='H':
                continue
            if g['type']=='Polygon':
                pts = (np.array(g['coordinates'][0])-[WEST,NORTH])*[1,-1]
                cv2.fillPoly(mask,[np.int32(pts)],1)
            elif g['type']=='Point':
                x,y = g['coordinates'][:2]
                cv2.circle(mask,(round(x-WEST),round(NORTH-y)),5,1,-1)
    for p in json.loads((ROOT/'site/data/places.json').read_text()):
        if 'e' in p and not p.get('terrain'):
            cv2.circle(mask,(round(p['e']-WEST),round(NORTH-p['nn'])),12,1,-1)
    low = cv2.GaussianBlur(z,(0,0),7)
    residual = cv2.GaussianBlur(z,(0,0),0.7)-low
    np.save(folder/'residual.npy',residual)
    found=[]
    for sign in (-1,1):
        for level in (.18,.45,.95):
            contours,_ = cv2.findContours((sign*residual>level).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
            for c in contours:
                area=cv2.contourArea(c)
                if not 22<=area<=950:
                    continue
                (cx,cy),(w,h),angle=cv2.minAreaRect(c)
                x,y=round(cx),round(cy)
                if min(w,h)<4 or max(w,h)>min(w,h)*3.3 or min(x,y,6000-x,6200-y)<32:
                    continue
                rect=area/(w*h)
                if rect<.61 or mask[y-4:y+5,x-4:x+5].any():
                    continue
                mid=sign*np.median(residual[y-1:y+2,x-1:x+2])
                if mid<level+.06:
                    continue
                # Check that the signal falls back towards the local surface in all directions.
                theta=np.arange(0,2*np.pi,np.pi/8)
                rad=np.hypot(w,h)*.6+3
                xx=np.rint(x+rad*np.cos(theta)).astype(int)
                yy=np.rint(y+rad*np.sin(theta)).astype(int)
                rim=sign*residual[yy,xx]
                contrast=mid-np.median(rim)
                if contrast<.32 or (rim>mid*.6).sum()>3:
                    continue
                score=rect**4*min(1.3,contrast)**.45*min(area/100,1)**.2
                found.append(dict(x=x,y=y,sign=sign,score=round(float(score),5),
                                  rect=round(rect,2),level=level,area=area,
                                  contour=cv2.approxPolyDP(c,1,True)[:,0,:].tolist()))
    chosen=[]
    for r in sorted(found,key=lambda r:-r['score']):
        x,y=r['x'],r['y']
        if mask[y,x]:continue
        chosen.append(r)
        cv2.circle(mask,(x,y),22,1,-1)
    (folder/'candidates.json').write_text(json.dumps(chosen))
    print(len(chosen),'candidates')



def colour_relief(folder):
    """Blue hollows, ivory local ground, rust rises. Midpoint = 0 m."""
    r=np.load(folder/'residual.npy')
    z=np.load(folder/'ground.npy')
    invalid=~np.isfinite(z)
    palette=np.array([[20,51,93],[45,141,174],[237,237,221],[209,126,56],[107,45,24]])
    scale=np.array([-1,-.28,0,.28,1])
    table=np.array([np.interp(np.linspace(-1,1,511),scale,ch) for ch in palette.T]).T.astype('uint8')
    img=table[np.rint(255+np.clip(r,-1,1)*255).astype(int)]
    img[cv2.dilate(invalid.astype('uint8'),np.ones((29,29),np.uint8))>0]=[165,170,170]
    cv2.imwrite(str(folder/'local.png'),img[:,:,::-1])


if __name__=='__main__':
    folder = Path(sys.argv[1])
    screen(folder)
    colour_relief(folder)
