"""A scale check against the actual Toolse battery area in the 2022 survey."""
from local import *
from examples import text,render,Image,ImageDraw,navy,teal,orange,paper
def make_figure():
 w,h=1370,1720
 page=Image.new('RGB',(w,h),paper);d=ImageDraw.Draw(page)
 d.rectangle((0,0,w,168),fill=navy)
 text(d,41,26,'KUNDA    /    LONG CUT G                                  TOOLSE   •   2018 AND 2022',26,'#98e2ca',True)
 text(d,38,78,'How much does the view change the match?',49,'white',True)
 text(d,40,205,'The coastal battery has five distinct positions. Each has side recesses.',32)
 text(d,40,251,'The cut at G is straighter. Every square shows 40 m, north up.',32)
 data,_=prep0()
 rr={r['id']:r for r in csv.DictReader(open(OUT/'toolse.csv')) if r['year']=='2022' and r['box_m']=='4' and r['cutoff']=='0.35' and r['radius']=='8'}
 for j,k in enumerate(['G','R1','R2','R3','R4','R5']):
  a=rr[k];x=40+436*(j%3);y=319+495*(j//3)
  text(d,x,y,('G    /    Kunda' if j==0 else k+'   /   Toolse'),29,teal if j==0 else navy,True)
  z=data[k+'_2022']
  v=render(z[8:88,8:88]).resize((410,410),Image.Resampling.BICUBIC)
  page.paste(v,(x,y+43));oy=y+43
  # The 16 m diameter disk is the usual search window for shape.
  px=x+207.56+10.25*float(a['dx']);py=oy+207.56-10.25*float(a['dy'])
  for az in range(0,360,12):
   d.arc((px-82,py-82,px+82,py+82),az,az+6,fill=navy,width=2)
  d.rectangle((x+10,oy+378,x+128,oy+399),fill=paper);d.rectangle((x+18,oy+386,x+120,oy+391),fill=navy)
  txt=f"Outline fills {100*float(a['fill']):.0f}% of its rectangle"
  text(d,x+1,y+460,txt,21,teal if j==0 else navy,True)
 d.line((40,1321,1326,1321),fill='#bfcac6',width=2)
 text(d,40,1351,'When the diameter doubles from 16 to 32 m',33,teal,True)
 for j,line in enumerate(['In 2022 the median shape correlation to G falls from 0.78 to 0.63.',
  'In 2018 it falls from 0.76 to 0.58. These scores cannot identify a use.',
  'Dashed rings show 16 m. Blue is low, brown high. Each bar spans 10 m.',
  'The percentages use a contour at 35% of filtered depth. At a deeper',
  'contour, isolated recesses can also look rectangular.']):
  text(d,41,1411+j*41,line,29)
 text(d,40,1654,'Maa- ja Ruumiamet  /  2022 laser relief     •     ESAP LV-0220  /  positions at Rohnamägi',24,teal,True)
 page.save('figures/Kunda-G-and-Toolse.jpg',quality=94)
if __name__=="__main__":make_figure()
