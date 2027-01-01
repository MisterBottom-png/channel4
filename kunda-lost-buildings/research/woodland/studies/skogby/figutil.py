from main import *
import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
import matplotlib.ticker as mticker
from matplotlib.patches import Rectangle, FancyArrowPatch,Circle, FancyBboxPatch
from matplotlib.colors import LinearSegmentedColormap,Normalize
from matplotlib import patheffects as pe
from matplotlib.textpath import TextPath
ink='#102f38'; blue='#124e77'; accent='#b73e1a'; teal='#09645c'; muted='#485f62';light='#e0e7e1';bg='#f8f6ee';slate='#3c575f';soft='#efede3'
sea='#095775';sand='#f8f2d9';clay='#a9501d'
cols=[(0,'#093955'),(.29,'#1d7793'),(.48,'#70b5bf'),(.604,'#c7e4dc'),(1.8/2.95,sand),(.68,'#edc792'),(.84,'#c78248'),(1,'#975121')]
cm=LinearSegmentedColormap.from_list('forest',cols,N=512)
colors=['#093955','#247d97','#8cc3cb','#f2efd8','#f6efd4','#dfb57d','#b36932','#864222']
cm=LinearSegmentedColormap.from_list('ground',list(zip([0,.31,.52,.606,.616,.758,.889,1.],colors)),N=512)
def fp(st='Regular'):
 path=Path('/usr/share/fonts/truetype/open-sans/OpenSans-'+st+'.ttf')
 return FontProperties(fname=str(path)) if path.exists() else FontProperties(family='DejaVu Sans',weight='bold' if st=='Bold' else 'normal')
def dec(a,d=1):return ('%.*f'%(d,a)).replace('.',',')
def mktag(s):return str(s).replace('.',',').replace('-','−')
class Figure:
 def __init__(self,w,h,dpi=100):
  self.w,self.h=w,h;self.dpi=dpi
  self.fig=plt.figure(figsize=(w/100,h/100),dpi=dpi,facecolor=bg)
 def ax(self,x,y,w,h,**kwargs):return self.fig.add_axes([x/self.w,1-(y+h)/self.h,w/self.w,h/self.h],**kwargs)
 def text(self,x,y,t,sz=30,col=ink,weight='Regular',align='left',maxwidth=None,**kwargs):
  t0=self.fig.text(x/self.w,1-y/self.h,t,fontproperties=fp(weight),fontsize=.72*sz,color=col,ha=align,va='top',**kwargs)
  if maxwidth is not None:
   wd=t0.get_window_extent(self.fig.canvas.get_renderer()).width*100/self.dpi
   if wd>maxwidth:
    t0.set_fontsize(.72*sz*maxwidth/wd)
    if wd>maxwidth*1.10:print('Adjusted',round(wd),maxwidth,t)
  return t0
 def box(self,x,y,w,h,col,zi=-1):
  self.fig.add_artist(Rectangle((x/self.w,1-(y+h)/self.h),w/self.w,h/self.h,facecolor=col,linewidth=0,zorder=zi,transform=self.fig.transFigure))
 def rule(self,y,x=50,w=None,c='#c8d1c9',h=2):self.box(x,y,self.w-2*x if w==None else w,h,c)
 def save(self,name):
  self.fig.savefig(name,dpi=self.dpi,facecolor=bg,pad_inches=0)
  plt.close(self.fig)
def title(z,tag,heading,sub):
 z.box(0,0,z.w,224,ink);z.text(48,26,tag,25,'#a1ebce','Bold',maxwidth=z.w-90)
 z.text(46,66,heading,67,bg,'Bold',maxwidth=z.w-88)
 z.text(49,156,sub,31,'#eef5ef',maxwidth=z.w-100)
