"""Kunda, Mäe 20 • northern lawn. Metres in source XYZ, absolute Y until glTF export."""
from frames import *
BEAM=np.array([[21.84,51.069,-28.965],[21.60,51.069,-26.18]])
def frame_info():
 a,b=BEAM
 span=np.linalg.norm(b-a); along=(b-a)/span;across=np.array([along[2],0.,-along[0]])
 feet=[]
 for top in BEAM:
  for sign in (-1,1):
   p=top+sign*.811*across;p[1]=ht(p[0],p[2])
   feet.append(p)
 return dict(name='Swing_frame',local_xz_midpoint_m=((a+b)/2)[[0,2]].tolist(),
  beam_endpoints_x_absoluteY_z_m=BEAM.tolist(),span_between_legs_m=float(span),
  average_beam_height_above_ground_m=float(np.mean([a[1]-p[1] for p in feet])),
  feet_x_absoluteY_z_m=[f.tolist() for f in feet],
  foot_spread_m=1.622,top_radius_m=.041,leg_radius_m=.033,seat_in_mesh=False,
  status='Bare steel A-frame visible in three 3 October 2005 photos. June presence inferred. Placement and size fitted to 2019 and 2021 returns. Foot spread, colours and fittings interpreted.')
def swing():
 setg('Swing_frame')
 rec=frame_info()
 (work/'swing.json').write_text(json.dumps(rec,indent=2))
 a,b=BEAM;L=np.linalg.norm(b-a);along=(b-a)/L;across=np.array([along[2],0.,-along[0]])
 down=np.array([0.,-1.,0.])
 def pipe(x,y,r,c,n=12):tube(x,y,r,c,n,mat='Metal')
 def shaft(p,q,r,base,pale=False):
  # Narrow remnants of paint and rust. Colour changes are part of the same steel member.
  stops=[0,.054,.084,.093,.173,.314,.319,.561,.654,.872,.883,.975,1]
  scale=[.67,.85,.77,1.02,.92,.75,1.02,1.055,.95,.81,.94,.76]
  for j,(u,v) in enumerate(zip(stops,stops[1:])):
   col=tint(base,scale[j])
   if (j in (0,11) and pale) or (not pale and j==2):col='6c4935'
   pipe(p+(q-p)*u,p+(q-p)*v,r,col)
 for j,top in enumerate(BEAM):
  for i in [0,1]:
   p=np.array(rec['feet_x_absoluteY_z_m'][2*j+i]);q=p+down*.092
   pale=(i==1 and j==1)
   tone='d5d4bd' if pale else ('584539','453b30','594335')[2*j+i]
   shaft(q,top,.033,tone,pale)
   pipe(p+down*.035,p+(top-p)*.052,.0345,'5d4635')
   # Flat triangular gussets inside the head of each trestle
   for k in (-1,1):
    f=top+k*.018*along
    tri=[f+across*.082+down*.214,f-across*.082+down*.214,f]
    face(tri,'564234','Metal')
    face(tri[::-1],'584132','Metal')
  pipe(top-along*.046,top+along*.046,.054,'533e31')
  pipe(top-along*.050,top+along*.050,.022,'352c24')
 pipe(a-along*.057,b+along*.057,.041,'554439',16)
 for top,s in [(a,-1),(b,1)]:
  pipe(top+along*.056*s,top+along*.059*s,.029,'201e19')
 # Small fittings under the beam are visible. Count and profiles are illustrative.
 for h in [.414,1.114,L-1.114,L-.414]:
  q=a+h*along
  pipe(q-along*.043,q+along*.043,.055,'4e392d')
  for side in (-1,1):
   r=q+side*along*.017
   pipe(r+down*.032,r+down*.107,.012,'463429',8)
  pipe(q+down*.103-along*.028,q+down*.103+along*.028,.011,'362c26',8)
