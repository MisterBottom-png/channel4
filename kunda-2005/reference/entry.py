from block import *
def doors(s,x,n):
 t=50.296
 h=2.915 if s==1 else 3.05
 # grey vestibule doors with light panels and transom
 fb(s,x,t+h/2,6.097,2.426,h+.06,.106,'948f81','AgedConcrete')
 fb(s,x,t+h/2,6.157,2.211,h+.022,.057,'393a35','Metal')
 light='939885' if s==1 else '888f83'
 fb(s,x,t+h/2,6.176,2.126,h-.045,.061,light,'Metal')
 for q in (-1,1):
  xx=x+.628*q
  fb(s,xx,t+1.092,6.21,.838,2.114,.049,'646862','Metal')
  fb(s,xx,t+1.092,6.234,.813,2.092,.036,tint(light,1.036),'Metal')
  fb(s,xx,t+.146,6.257,.804,.17,.009,'89918e','Metal')
  for yy in [.34,1.94]:
   fb(s,xx+q*.409,t+yy,6.26,.025,.173,.027,'555550','Metal')
  fb(s,xx,t+(h+2.18)/2,6.22,.84,h-2.256,.058,'575e5c','Metal')
  decal(s,xx,t+(h+2.18)/2,6.251,.786,h-2.317,'36423e' if q==1 else '3f4843','Glass')
  a=x+.314*q
  fb(s,a,t+.981,6.27,.065,.186,.032,'595b56','Metal')
  tube([a,t+1.00,s*6.28],[a,t+1.00,s*6.356],.023,'c8c0ad',8)
  tube([a+q*.122,t+1.00,s*6.346],[a,t+1.00,s*6.346],.019,'c7c1b2',8)
 if s>0:
  fb(s,x,53.42,6.87,2.878,.222,1.567,'c2b9a7','AgedConcrete')
  fb(s,x,53.535,6.868,2.923,.046,1.602,'99958b','Felt')
  fb(s,x,53.389,7.648,2.897,.165,.04,'bcb5a7','AgedConcrete')
  for q in [-1,1]:
   a=x+q*1.324
   fb(s,a,52.651,6.875,.18,1.369,1.499,'c6c1b7','AgedConcrete')
   fb(s,a,51.984,6.875,.22,.069,1.526,'918f84','AgedConcrete')
   fb(s,a,52.659,7.627,.192,1.33,.028,'bbb2a4','AgedConcrete')
 fb(s,x,t-.007,6.257,2.141,.053,.212,'655e56','Metal')
def stair(s,x,n,four=False):
 setg(('Four_' if four else 'South_' if s>0 else 'North_')+str(n+1))
 doors(s,x,n)
 top=50.286 if s<0 else 50.299
 foot=[49.188,49.18,49.185,49.154][n] if s<0 else [49.746,49.761,49.797,49.718][n]
 num=7 if s<0 else (4 if four else 3)
 rise=(top-foot)/num;run=.30 if s<0 else .319
 end=7.39 if s<0 else 7.79
 start=6.039
 width=1.415 if s<0 else 2.314
 offset=-np.sign(x)*.637 if s<0 else 0
 t=x+offset
 b=(start+end)/2;D=end-start
 fb(s,x,(top+foot-.292)/2,b,2.574,top-foot+.191,D-.051,'978e7e','AgedConcrete',scale=1.24)
 fb(s,x,top-.076,b,2.697,.147,D,'c0b9a8','AgedConcrete',scale=1)
 fb(s,x,top-.026,end,2.7,.052,.045,'d5cdbc','AgedConcrete')
 if s>0 and n==0:
  fb(s,x,top+.006,end-.194,2.124,.016,.196,'66544a','Metal')
  for k in range(24):fb(s,x+(k-11.5)*.084,top+.014,end-.194,.009,.009,.184,'857368','Metal','d')
 for j in range(1,num):
  a=top-j*rise;z=end+(j-.5)*run
  fb(s,t,(a+foot-.125)/2,z,width,a-foot+.061,run+.009,tint('aba397',rand(.89,1.05)),'AgedConcrete','dt',.7)
  fb(s,t,a-.037,z+.013,width+.042,.074,run+.039,tint('c5c0b7',rand(.91,1.04)),'AgedConcrete','d',.76)
  fb(s,t,a-.067,z+run*.5+.036,width+.022,.024,.022,'978c7a','AgedConcrete','d')
 endwalk=end+(num-1)*run
 # simple steel railing along actual side of stair
 edge=-np.sign(x)
 a=t+edge*(width/2-.048)
 rail='483b31'
 def bar(x0,y,z,x1,Y,Z,r=.023,col=rail):tube([x0,y,z*s],[x1,Y,Z*s],r,col,7,cap=False)
 for z in [6.353,end-.065]:
  bar(a,top-.008,z,a,top+.878,z)
  fb(s,a,top+.014,z,.103,.043,.1,'55463d','Metal')
 for v in [.283,.873]:
  bar(a,top+v,6.34,a,top+v,end,.024 if v>.8 else .015)
  bar(a,top+v,end,a,foot+v+rise*.7,endwalk+.102,.024 if v>.8 else .014)
 bar(a,foot-.01,endwalk-.075,a,foot+.885+rise*.9,endwalk-.075)
 bar(a,foot+.877+rise*.7,endwalk+.098,a,foot+.68,endwalk+.156,.023)
 return dict(side='north' if s<0 else 'south',number_west_to_east=n+1,bay_centre_x_m=x,stair_centre_x_m=t,top_edge_z_m=s*end,bottom_edge_z_m=s*endwalk,landing_elevation_m=top,foot_elevation_m=foot,model_risers=num,model_rise_m=round(rise,4),tread_depth_m=run,stair_width_m=width,status='reconstruction, exact 2005 geometry unknown')
def stairs():
 r=[stair(s,x,n) for s in [1,-1] for n,x in enumerate(entries)]
 for n,x in enumerate(entries):stair(1,x,n,True)
 (work/'steps.json').write_text(json.dumps(r,indent=2))
