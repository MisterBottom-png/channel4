import json, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS=None
S='/tmp/claude-0/s/683972018912/scratchpad/'
BB=(640500,6595500,646500,6601700)
LE0,LE1,LN0,LN1=641000,646000,6596000,6602000
cand=json.load(open(S+'work/g78_cand.json'))
tops={y:np.load(S+'work/lidar/bld_%d.npz'%y)['top'] for y in (2009,2012,2018,2024)}
for o in cand:
    cx,cy=o['c']
    for y,top in tops.items():
        xs=[p[0] for p in o['poly']]; ys=[p[1] for p in o['poly']]
        x0,x1,y0,y1=int(min(xs)),int(max(xs))+1,int(min(ys)),int(max(ys))+1
        if x0<LE0 or x1>=LE1 or y0<LN0 or y1>=LN1: o['t%d'%y]=None; continue
        msk=np.zeros((y1-y0+1,x1-x0+1),np.uint8)
        cv2.fillPoly(msk,[np.array([[x-x0,y1-yy] for x,yy in o['poly']],np.int32)],1)
        sub=top[LN1-y1-1:LN1-y1-1+msk.shape[0], x0-LE0:x0-LE0+msk.shape[1]]
        o['t%d'%y]=round(float((sub[msk>0]>2.5).mean()),2) if msk.sum() else None
json.dump(cand,open(S+'work/g78_cand.json','w'))
layers=[('nltopo_c63_10T.png','78'),('of1994-2000_2k.jpg','96'),('photo2025.jpg','25')]
ims=[Image.open(S+'maps/'+f).convert('RGB') for f,_ in layers]
font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",11)
R=42; sc=1.45; cw=int(2*R*sc); cols=4; rows=11; per=cols*rows
cand.sort(key=lambda o:(-o['c'][1]//400, o['c'][0]))
for s in range(0,len(cand),per):
    sheet=Image.new('RGB',(cols*(3*cw+10),rows*(cw+16)),(255,255,255))
    d=ImageDraw.Draw(sheet)
    for k,o in enumerate(cand[s:s+per]):
        cx,cy=o['c']; col,row=k%cols,k//cols
        for li,im in enumerate(ims):
            box=(cx-R-BB[0], BB[3]-(cy+R), cx+R-BB[0], BB[3]-(cy-R))
            c=im.crop(box).resize((cw,cw),Image.LANCZOS)
            dc=ImageDraw.Draw(c)
            pts=[((x-(cx-R))*sc,((cy+R)-y)*sc) for x,y in o['poly']]
            dc.line(pts+[pts[0]],fill=(255,0,0),width=1)
            sheet.paste(c,(col*(3*cw+10)+li*cw,row*(cw+16)+14))
        t=lambda v:'-' if v is None else str(int(round(v*10)))
        d.text((col*(3*cw+10)+2,row*(cw+16)),"#%d %dm2 %d/%d  L09:%s 12:%s 18:%s 24:%s"%(o['i'],o['area'],cx,cy,t(o['t2009']),t(o['t2012']),t(o['t2018']),t(o['t2024'])),fill=(0,0,0),font=font)
    fn=S+'views/g78_%d.jpg'%(s//per); sheet.save(fn,quality=85); print(fn,sheet.size)
