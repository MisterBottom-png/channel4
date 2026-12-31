import numpy as np,csv
def m(X):return np.array([[a,-b,1,0] for a,b in X]+[[b,a,0,1] for a,b in X])
with open('Kunda-photo-alignment.csv','w') as f:
 w=csv.writer(f);w.writerow(['frame','archive_id','image_orientation','role','easting_EST97','northing_EST97','raw_pixel_x_from_left','raw_pixel_y_from_top','page1_crop_x','page1_crop_y','local_pixels_per_metre','distance_to_two_point_estimate_m','source'])
 for name,id,xy,scale,origin,offset,patch in [
 ('T-8147',214613,[[214,154],[596,229],[309,416]],1,[3030,175],[3030,175],[514,255]),
 ('C464-632',227887,[[241,458],[451,498],[299,607]],2300/620,[3900,3600],[4930,5250],[410,322]),
 ('KP468-26',181975,[[232,392],[399,423],[278,510]],2150/620,[3600,3900],[4370,5130],[448,350])]:
  x=np.array([[234,335],[478,386],[292,517]])
  y=np.array(xy)*scale+origin
  P=[np.linalg.lstsq(m(x[:i]),y[:i].T.flatten(),rcond=None)[0] for i in [2,3]]
  est=[m([[400,417]])@p for p in P];s=np.linalg.norm(P[0][:2])
  for k,(role,pix,pt) in enumerate(zip(['house','track junction','lower road (sensitivity test only)','estimated G from two points','estimated G from three points','visual dark area'],[*y,*est,np.array(patch)+offset],[*x,[400,417],[400,417],None])):
   d=round(np.linalg.norm(pix-est[0])/s,1) if k>=3 else ''
   w.writerow([name,id,'rotate stored image 90 degrees clockwise' if id==181975 else 'as stored',role,*([640500.5+pt[0],6598079.5-pt[1]] if pt is not None else ['','']),*np.round(pix,1),*np.round(pix-offset,1),round(s,3),d,'https://fotoladu.maaruum.ee/download_arhiiv.php?id='+str(id)])
