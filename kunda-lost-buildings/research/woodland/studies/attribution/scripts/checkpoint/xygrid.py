import sys
from PIL import Image,ImageOps, ImageDraw
p=sys.argv[1]; x,y,w,h,t,s=map(int,sys.argv[2:]);a=ImageOps.autocontrast(Image.open(p).convert('L').crop((x,y,x+w,y+h)),cutoff=1).convert('RGB'); a=a.resize((int(w*s/100),int(h*s/100)));d=ImageDraw.Draw(a,'RGBA'); c=(253,25,30,119);g=(0,35,168,250)
for i in range(-x%t,w,t):
 u=i*s/100;d.line([u,0,u,a.height],fill=c);[d.text((u,v),str(i+x),g,anchor='ma',stroke_width=1,stroke_fill='white')for v in [2,a.height-16]]
for j in range(-y%t,h,t):
 v=j*s/100;d.line([0,v,a.width,v],fill=c);[d.text((u,v),str(j+y),g,anchor='lm',stroke_width=1,stroke_fill='white')for u in [2,a.width-35]]
a.save('snap/gridxy.jpg',quality=90)
