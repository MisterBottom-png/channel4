from materials import *
sill=52.02; pitch=2.84
entries=[-27.36,-6.08,6.08,27.36]
wall=6.17
stone='dedbd2'
red='b68471'
def fb(s,x,y,t,w,h,depth,color,mat='Solid',omit='',scale=0):
 box(x,y,t*s,w,h,depth,color,mat,('b' if s==1 else 'f')+omit,scale)
def decal(s,x,y,t,w,h,color,mat='Solid',uvs=uv):
 a=x-s*w/2;b=x+s*w/2;l=y-h/2;u=y+h/2
 quad((a,l,t*s),(b,l,t*s),(b,u,t*s),(a,u,t*s),color,mat,uvs)
def glass(s,x,y,t,w,h,style,bright=1):
 frame=pick(['ddd9cb','e4e3db','ccc4ad','f0ece1','e9e9df','dfdacf','d1cebd','d9d4c6']) if style!='old' else pick(['847363','8c8175','74685b','b2a695','6d5f54','ab9a81','766e65','a7a093'])
 tone=pick(['536671','6c8088','535d61','616f70','536a7b','728184','354858','5e7685','48545c','536776','444f56','737e7f'])
 decal(s,x,y,t-.012,w+.035,h+.03,'333434')
 fb(s,x,y,t,w,h,.018,frame,'Solid','tlrd')
 if style=='triple':sections=[.27,.46,.27]
 elif style=='balcony':sections=[.61,.39]
 elif style=='narrow': sections=[.60,.40]
 elif style=='small':sections=[.5,.5]
 elif style=='old': sections=pick([[.235,.765],[.21,.79],[.742,.258],[.68,.32],[.225,.55,.225]])
 else:sections=pick([[.33,.34,.33],[.30,.42,.28],[.28,.72],[.64,.36]])
 a=x-w/2+.033
 for r in sections:
  wid=(w-.066)*r;xx=a+wid/2;a+=wid
  v=rand(.88,1.12)*bright
  if random.random()<.17: v*=1.33
  decal(s,xx,y,t+.012,wid-.05,h-.105,tint(tone,v*.825),'Glass')
  if random.random()<.27:
   frac=rand(.12,.7);decal(s,xx,y+(h-.11)*(1-frac)*.5,t+.014,wid-.055,(h-.11)*frac,tint(pick(['b8b2a1','a39d92','909792','d6ceae']),rand(.66,1.05)*bright),'Glass')
  if style=='old' and random.random()<.085:
   fb(s,xx,y+h*.23,t+.028,wid-.025,.04,.026,frame,'Solid','lr')
  if a<x+w/2-.06: fb(s,a,y,t+.015,.052,h-.026,.037,frame,'Solid','td')
def window(s,x,y,w,h,style):
 # Concrete reveals and sloping metal flashing
 glass(s,x,y,5.977,w,h,style)
 for side in (-1,1):
  fb(s,x+side*(w/2+.013),y,6.06,.04,h+.012,.214,'c4baaa','Aggregate','td')
 fb(s,x,y+h/2-.007,6.049,w+.014,.032,.222,'b6ac99','Aggregate','tlr')
 fb(s,x,y-h/2+.012,6.119,w+.105,.038,.36,pick(['9d9b8e','a8aaa4','bdb9ac']),'Metal','d')
def balcony(s,x,y,lev):
 # Slab and lined recess
 w=2.46
 fb(s,x,y-.065,5.80,w+.10,.153,1.65,'c8c0af','Aggregate')
 fb(s,x,y+1.33,4.846,w,2.77,.065,'97877a','Plaster')
 doorx=x+(.658 if x<0 else -.658)
 glass(s,doorx,y+1.151,4.9,.815,2.25,'small',.80)
 glass(s,x-(.46 if x<0 else -.46),y+1.64,4.91,1.205,1.31,'narrow',.89)
 # Different balcony fronts and enclosures are based on the January 2005 elevation and the pre-repair views in February 2007.
 k=round(x/3.04)
 tones={
 -12:['8f6954','8e7463','a49783','a55e45','a58d79'],
 -7:['352a25','918575','613f30','ac6042','9c7353'],
 -6:['8b502f','83786a','87785f','8c8972','454634'],
  6:['413229','766657','857567','766855','817467'],
  7:['433329','796b5e','877562','64402e','766b5c'],
 12:['312827','814829','3e3938','86736a','81543c']}
 base=tones[k][lev] if s>0 else pick(['796556','73685b','58382c','927968','725a49'])
 dark='423932'
 openbay=s>0 and (k,lev) in {(6,2),(-6,2),(6,3)}
 if not openbay:
  fb(s,x,y+.50,6.51,2.50,.981,.05,'453931','Plank')
 count=23
 for j in range(count):
  if openbay and (k!=6 or lev==2 or j>12):continue
  if (k,lev) in [(-12,3),(7,2),(-6,1),(6,3)] and j in [7,8]:continue
  xx=x+(j-.5*(count-1))*2.49/count
  h=rand(.995,1.045); tone=tint(base,rand(.78,1.21))
  fb(s,xx,y+h/2+.011,6.563,2.49/count-.005,h,.059,tone,'Plank','d')
 for q in [-1,1]:
  fb(s,x+q*1.226,y+.515,6.338,.065,1.02,.475,base,'Plank')
  fb(s,x+q*1.182,y+.524,6.488,.047,1.045,.042,dark,'Metal')
 for b in [.16,.60,1.054]:
  fb(s,x,y+b,6.518,w+.049,.043,.049,dark,'Metal')
 if openbay:
  for j in range(6):fb(s,x+(j-2.5)*.45,y+.522,6.483,.039,1.05,.046,dark,'Metal')
 if s>0 and (k,lev) in {(-6,0),(-7,0),(7,0),(12,1),(12,2),(12,3)}:
  frame='483328' if k!=12 or lev!=1 else '674329'
  sills='65523f'
  for j in range(5):
   xx=x+(j-2)*.478
   decal(s,xx,y+1.878,6.416,.464,1.72,pick(['708180','8b9691','546665','868e89','637373','526365']),'Glass')
  for j in range(6):
   fb(s,x+(j-2.5)*.478,y+1.878,6.45,.058,1.769,.082,frame,'Plank')
  for a in [1.046,2.248,2.733]:
   fb(s,x,y+a,6.45,2.449,.061,.084,frame,'Plank')
  fb(s,x,y+1.042,6.48,2.456,.03,.20,sills,'Metal')
def building():
 setg('Structure')
 box(0,57.95,0,76.05,15.64,9.54,'958675','Aggregate','dt',5)
 box(0,49.57,0,76.12,2.17,12.06,'d6c5b7','Plinth','td',3)
 for s in (-1,1):
  # Basement and street-facing vents
  for k in range(-12,13):
   x=3.04*k
   fb(s,x,49.88,6.051,3.027,1.46,.06,tint('cdb8ab',rand(.9,1.05)),'Plinth','dt')
   if s<0 and abs(k) in [0,1,4,6,8,10,12]:
    yy=49.99;fb(s,x,yy,6.102,1.34,.66,.11,'392f2c','Aggregate')
    glass(s,x,yy,6.169,1.24,.594,'old',.43)
    fb(s,x,yy-.304,6.16,1.33,.046,.183,'b9b1a3','Metal')
   elif k%3==0:decal(s,x,50.28,6.098,.19,.16,'372e29')
   # A long run of basement lights at the west end in 204_0478. Mullions estimated.
   if s<0 and k in [-12,-11,-10]:
    fb(s,x,50.026,6.227,3.036,1.149,.021,'413b34','Metal')
    for j in range(3):
     xx=x+(j-1)*1.01
     fb(s,xx,50.026,6.246,.958,1.075,.022,'847666','Metal')
     decal(s,xx,50.026,6.264,.89,.988,['52534e','5a5c58','454748'][(j+k)%3],'Glass')
    fb(s,x,49.46,6.233,3.038,.052,.134,'96908a','AgedConcrete')
  for k in range(-12,13):
   x=3.04*k
   isentry=abs(k) in [2,9]
   islog=(s==1 and abs(k) in [6,7,12]) or (s==-1 and isentry)
   if islog:
    setg('Loggias_S' if s==1 else 'Landings_N')
    for q in [-1,1]:
     fb(s,x+q*1.38,58.37,5.46,.278,15.55,1.434,tint(stone,.97),'Plaster','dt',2.97)
    levs=5 if s>0 else 4
    first=51.106 if s>0 else 53.627
    for j in range(levs):balcony(s,x,first+j*pitch,j)
    if s>0:fb(s,x,50.825,5.463,2.51,.476,1.405,stone,'Plaster')
    fb(s,x,65.595,5.472,2.499,1.075,1.435,'cecabe','Plaster')
    if s==-1:fb(s,x,53.409,5.47,2.58,.29,1.399,stone,'Plaster')
    setg('Structure')
    continue
   fb(s,x,58.36,5.290,3.04,15.44,1.248,'938675','Aggregate','tdlr',3.04)
   for j in range(5):
    setg('Panel_bands')
    base=sill+j*pitch; low=base-1.397 if j>0 else 50.619
    hi=base-.017
    tone=tint('e1ded4',rand(.96,1.04))
    w={0:1.415,1:1.53,2:1.425,3:1.39,4:2.075,5:1.48,6:1.55,7:1.57,8:1.40,9:1.96,10:1.335,11:2.01,12:1.46}[abs(k)]
    if not(j==0 and s==1 and isentry):
     fb(s,x,(hi+low)/2,6.037,3.032,hi-low,.27,tone,'Bands'+str((k*3+2*j+int(rand(0,4)))%5),'lr')
     off=.138*(-np.sign(k)) if w<1.6 else 0
     xx=x+off
     for a,b in [(x-1.52,xx-w/2),(xx+w/2,x+1.52)]:
      col=tint(pick(['ca997d','be896e','c99476','d1a385','bd8b77','ca8c6b','c89375']),rand(.91,1.06))
      fb(s,(a+b)/2,base+.706,6.03,b-a-.007,1.41,.262,col,'Oxide','td')
     setg('Windows')
     window(s,xx,base+.70,w,1.415,'old' if random.random()<.74 else ('narrow' if w<1.5 else 'triple' if w>1.8 else 'standard'))
    else:
     fb(s,x,53.445,6.045,3.032,.22,.26,stone,'Plaster')
     for q in [-1,1]:
      fb(s,x+q*1.337,6.0+45.942,6.032,.359,2.71,.27,stone,'Plaster')
    if j==4:fb(s,x,65.456,6.044,3.032,1.308,.26,tint('cdcabe',rand(.91,1.04)),'AgedConcrete','lr')
 setg('Gables')
 for s in [-1,1]:
  box(s*37.97,58.372,0,.419,15.528,12.598,'e3e1d8','Gable','t')
  box(s*38.065,49.70,0,.125,1.83,12.084,'d6baa9','Plinth','t',3.08)
  for q in [-1,1]:
   box(s*37.891,58.365,q*6.18,.625,15.5,.269,'dad7ca','Gable','td')
  for line in [-3.04,.0,3.04]:box(s*38.182,58.37,line,.013,15.44,.016,'948d82')
  for j in range(5):box(s*38.183,53.536+j*pitch,0,.013,.024,12.59,'a59f94')
  decal(1,s*37.909,53.09,6.327,.412,.153,'ffffff','Plaque')
 setg('Roof')
 for s in [-1,1]:
  z=5.91
  quad((-38.18,65.848,0),(-38.18,66.042,z*s),(38.18,66.042,z*s),(38.18,65.848,0),'727575','Felt',((0,0),(0,1.2),(15.3,1.2),(15.3,0))) if s>0 else quad((38.18,65.848,0),(38.18,66.042,z*s),(-38.18,66.042,z*s),(-38.18,65.848,0),'727575','Felt',((0,0),(0,1.2),(15.3,1.2),(15.3,0)))
  box(0,66.07,6.03*s,76.57,.289,.46,'808079','Aggregate','d',3)
  box(0,66.23,6.116*s,76.74,.07,.566,'98958b','Metal','d',2)
  box(s*38.125,66.08,0,.39,.30,12.5,'817e77','Aggregate')
  box(s*38.143,66.23,0,.518,.07,12.8,'979589','Metal')
  for z0,z1 in [(0,5.87),(0,-5.87)]:
   x=19.4*s
   box(x,66.037,(z0+z1)/2,.85,.155,5.88,'8c8883','Felt',scale=4)
 vents=[]
 for s in [-1,1]:
  vents.extend([(s*36.62,-.82,1.64,.81),(s*30,-2.8,1.72,.87),(s*30,2,1.72,.85),(s*30,3.94,1.72,.86),(s*26.6,-2.38,1.13,1.07),(s*21,-2.34,1.63,1.67),(s*18.34,-.87,1.65,.84),(s*15.25,1.52,1.59,.78),(s*8.62,2.75,1.62,.8),(s*8.62,-2.75,1.62,.8)])
 vents.extend([(-3.3,2.3,1.62,1.66),(-.32,-2.3,1.64,1.66)])
 for x,z,w,d in vents:
  ht=rand(66.29,66.395) if abs(abs(x)-26.6)>.7 else 66.246
  box(x,66.012,z,w+.27,.14,d+.28,'58534f','Felt','d')
  box(x,66.10,z,w-.071,.30,d-.071,'beb09d','Aggregate','d')
  box(x,ht-.084,z,w-.03,.136,d-.03,'373632','Metal','d')
  box(x,ht-.022,z,w+.085,.06,d+.085,'b2aca3','Metal','d')
  for j in [-1,0,1]:
   for k in [-1,1]:box(x+j*w*.396,ht-.095,z+k*(d/2-.032),.056,.122,.056,'8c867e')
 (work/'vents.json').write_text(json.dumps(vents))
