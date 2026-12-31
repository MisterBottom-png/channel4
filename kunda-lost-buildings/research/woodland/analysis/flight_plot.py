import numpy as np
from pyproj import Transformer
from points import pts
from math import *
co=np.array([[1444,1136],[2711,1128],[1442,3638],[2738,3630]])
f=Transformer.from_crs(3301,4326,always_xy=True)
a=np.array([[2053.5,2405],[2102,2335],[2128,2347],[2115,2430]])
for e,n in pts:
 x,y=f.transform(e,n);u=x-26;v=60-y
 p=((1-u)*(1-v)*co[0]+u*(1-v)*co[1]+(1-u)*v*co[2]+u*v*co[3]);print(round(x,6),round(y,6),p.round(2),np.round((p-[1880,2140])*1.8,1))
