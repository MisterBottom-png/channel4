from extras import *
def rugframe(x,z,length,height,key):
 setg(key)
 y=ht(x,z)-.014
 def pipe(a,b,r=.028,c='b98d47'):
  tube(np.array([x,y,z])+a,np.array([x,y,z])+b,r,c,10,mat='Metal',cap=False)
 # bent near-parallel steel supports, two bays per frame. Darker joins and old yellow paint.
 w=.169
 for n,u in enumerate([-length/2,0,length/2]):
  for sign in (-1,1):
   a=np.array([u,-.091,.337*sign])
   b=np.array([u,height-w,w*sign])
   for v,p,col in [(0,.15,'745843'),(.15,.43,'a87a3b'),(.43,.64,'ad8548'),(.64,.675,'7d6142'),(.675,.913,'b48748'),(.913,1,'b28c52')]:
    pipe(a+(b-a)*v,a+(b-a)*p,.029,col)
   base=ht(x+u,z+.337*sign)
   tube([x+u,base-.054,z+.337*sign],[x+u,base+.051,z+.337*sign],.09,'999281',8,mat='Aggregate')
  for j in range(12):
   t=j*pi/12;U=t+pi/12
   pipe([u,height-w+w*sin(t),w*cos(t)],[u,height-w+w*sin(U),w*cos(U)],.0295,'b58946' if j not in [6,9] else '977648')
 for sign in [-1,1]:
  for off in [height-.122,height*.553]:
   x0=-length/2-.024
   zz=sign*(.169+.162*(1-off/height))
   for j in range(12):
    a=x0+j*(length+.048)/12;b=x0+(j+1)*(length+.048)/12
    pipe([a,off,zz],[b,off,zz],.027,pick(['785838','836744','92734c','8c6b3f','9f7640','ab854b','b29357']))
def courtyard():
 rugframe(-25.28,18.115,4.07,2.185,'Rug_frame_W')
 rugframe(31.52,15.29,4.04,1.94,'Rug_frame_E')
 setg('Drying_lines')
 # Linear arrays observed in later ALS. Optional comparison only.
 for x in [-8.11,-5.12,-2.05,1.15,4.15,7.19]:
  a=ht(x,15.15);b=ht(x,19.87);h=(a+b)/2+1.66
  for z,y in [(15.19,a),(19.87,b)]:tube([x,y-.06,z],[x,h,z],.024,'7b8477',6)
  tube([x,h,15.19],[x,h,19.87],.021,'7b8477',6)
 for z in [15.59,16.41,17.22,18.08,18.85,19.54]:tube([-8.1,51.477,z],[7.2,51.477,z],.006,'5d6056',5,cap=False)
 setg('Concrete_planters')
 for x,z in [(29.1,20.45),(36.55,21.32)]:
  y=ht(x,z)
  box(x,y+.195,z,1.1,.48,.64,'bab19f','AgedConcrete')
  box(x,y+.439,z,.913,.017,.472,'4c4129','Aggregate')
  for j in range(13):
   a=x+rand(-.38,.38);b=z+rand(-.16,.16)
   tube([a,y+.43,b],[a+rand(-.09,.09),y+rand(.49,.74),b+.03],.014,'60702d',5,rend=.035,cap=False)
 setg('Overhead_lines')
 for k in range(3):
  a=np.array([37.63,65.94,5.9-k*.16]);b=np.array([6.7,57.96,22.87-k*.16])
  for j in range(14):
   u=j/14;v=(j+1)/14
   tube(a+u*(b-a)-[0,1.16*sin(pi*u),0],a+v*(b-a)-[0,1.16*sin(pi*v),0],.009,'403f3c',5,cap=False)
 # Approximate supporting pole at the cut plane of the site.
 tube([6.7,ht(6.7,22.72)-.06,22.72],[6.7,58.17,22.72],.096,'88847a',10,rend=.069)
 box(6.7,57.96,22.71,.075,.075,.63,'504d40','Metal')
