from forest import *
import json
from shapely.geometry import Point,shape,LineString
from shapely.ops import nearest_points
roads=json.loads((inv/'data'/'paths.geojson').read_text())['features']
def deg(x,y):return np.degrees(np.arctan2(x,y))%360
def vec(az):return np.array([np.sin(np.deg2rad(az)),np.cos(np.deg2rad(az))])
def diff(x,y):return abs((x-y+180)%360-180)
def analyze():
 out=[]
 for r in readcsv(inv/'results'/'bank-main.csv'):
  k=r['id'];year=r['year']
  az=float(r['azimuth']); x,y=sites[k];c=[640000+x,6590000+y];pos=Point(c)
  ray=LineString([c,c+175*vec(az)])
  for road in roads:
   va=road['properties']
   geo=shape(road['geometry'])
   dist=geo.distance(pos)
   if dist>175:continue
   near=nearest_points(pos,geo)[1]
   a=deg(near.x-pos.x,near.y-pos.y)
   xs=ray.intersection(geo)
   reach=xs.distance(pos) if not xs.is_empty else -1
   amb=va['tyyp_tekst']; cat=va['teekate_tekst']
   out.append([year,k,az,va['etak_id'],amb,cat,va['laius'],va['nimetus'],round(dist,2),round(a,2),round(diff(az,a),2),round(reach,2)])
 with open('tracks.csv','w') as f:
  w=csv.writer(f);w.writerow('year id low idtrack type surface width name near_dist near_az angular_dist ray_intersection'.split());w.writerows(out)
 return out
if __name__=="__main__":
 data=analyze()
 for k in ['F','N5','N9','N7','N8']:
  rows=sorted([r for r in data if r[1]==k and r[0]=='2021'],key=lambda x:x[8])
  for r in rows:
   if r[8]<85 or r[-1]>0:print(*r[1:])
