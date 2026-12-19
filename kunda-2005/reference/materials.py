from geom import *
# Procedural surfaces only. Photographs serve as visual and dimensional references.
def aged():
 n=512
 y,x=np.mgrid[0:1:512j,0:1:512j]
 for t in range(5):
  base=229+noise(n,n,5,4)*4+noise(n,n,65,56)*4+noise(n,n,212,156)*4+noise(n,n,n)*6
  streak=np.zeros((n,n))
  for j in range(pick([1,1,2,2,3,4,5])):
   r=rand(.03,.971);v=rand(.009,.032);long=rand(.34,1.08)
   taper=1-y*.67+noise(n,n,15,12)*.15
   q=np.exp(-((x-r+noise(n,n,7,9)*.002)/(v*np.maximum(taper,.08)))**2)
   streak+=q*rand(32,134)*np.clip(2-y/long*2,0,1)*np.maximum(0,(1+noise(n,n,56)*.24))
  streak+=np.maximum(0,.68+noise(n,n,26,6)*.6+noise(n,n,145,35)*.3)*(35*np.exp(-y*8)+22*np.exp((y-1)*15))
  ar=base[:,:,None]*[1,1,.996]-streak[:,:,None]*[1,.935,1.022]
  texture('Bands'+str(t),ar,89)
 for nm in ['Oxide','Plinth','Gable','AgedConcrete','Plank']:
  v=noise(n,n,4,4)*8+noise(n,n,13)*6+noise(n,n,50)*6+noise(n,n,178)*6+noise(n,n,n)*10
  a=224+v
  if nm=='Plank':
   a=207+v*1.1+noise(n,n,24,3)*18+noise(n,n,77,5)*11+noise(n,n,145,2)*4
   a-=18*np.exp(-y*11)+46*np.exp((y-1)*11)
   a-=np.maximum(0,noise(n,n,8,6)-.4)*20
  elif nm=='Plinth':
   a=201+v*1.09+noise(n,n,22,3)*6
   a-=np.maximum(0,.68+noise(n,n,54,9)*.56)*(56*np.exp(-(y-.42)**2/.019))
   a+=15*np.tanh(1.35*noise(n,n,18,8)+noise(n,n,46,16))
  elif nm=='Gable':
   a=235+v*.65
   a-=np.maximum(0,.83+noise(n,n,94,12)*.53+noise(n,n,22,12)*.45)*(67*np.exp(-y*6.7)+18*np.exp((y-1)*25))
   a-=np.maximum(0,.92+noise(n,n,66,21)*.62+noise(n,n,8,8)*.72)*np.exp(-(y-.277)**2/.003)*28
  elif nm=='AgedConcrete':
   a=208+v*1.41+noise(n,n,61,6)*8-np.clip(noise(n,n,12,16),0,1)*32
   a-=np.maximum(0,.7+noise(n,n,38,5)*.51)*(65*np.exp(-y*9)+27*np.exp((y-1)*8))
  elif nm=='Oxide':
   a=225+v*1.2
   a-=np.maximum(0,.6+noise(n,n,47,5)*.55+noise(n,n,12,5)*.74)*(66*np.exp(-y*5)+49*np.exp((y-1)*10))
  ar=a[:,:,None]*[1,1,.99]
  if nm=='Plinth':
   ar*=np.where((y+.05*noise(n,n,8))[:,:,None]>.727,[.78,.78,.76],[1,.93,.91])
  texture(nm,ar,89)
 # The small dark plaque in the 2005 courtyard view
 im=Image.new('RGB',(480,140),'#132732')
 f=ImageFont.truetype(os.getenv('MAE20_FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'),85)
 ImageDraw.Draw(im).text((240,66),'MÄE 20',anchor='mm',font=f,fill='white')
 texture('Plaque',im,97)
aged()
