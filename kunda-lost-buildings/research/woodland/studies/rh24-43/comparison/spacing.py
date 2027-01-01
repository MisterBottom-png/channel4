"""Read survey symbols against the printed grid of Lagerstedt 2016, map 6.
Use the embedded 1754 by 2480 image (pdfimages -png -f 103 -l 103).
Coordinates are approximate observations of symbols, not field GPS points.
"""
from shapes import read, write, p, D, np
from PIL import Image
from scipy.optimize import least_squares

# Orange Kuoppa dots read visually, from north to south. Pixel origin top left.
markers = np.array([
 (1256,943),(1312,965),(1267,975),(1288,988),(1215,1007),(1206,1017),
 (1234,1026),(1264,1033),(1175,1044),(1260,1055),(1257,1067),
 (1260,1079),(1182,1082),(1243,1088),(1194,1092),(1224,1098),
 (1216,1106),(1244,1110),(1289,1126),(1252,1140),(1278,1141),(1352,1188)])
f_points = (markers-[841,1049])*[500/738,-500/738]+[287500,6645000]
fin = {f'F{i+1:02}':complex(*xy) for i,xy in enumerate(f_points)}
north = {k:v for k,v in p.items() if k.startswith('N')}
slots = {r['id']:complex(float(r['east']),float(r['north'])) for r in read('slot-sites.csv')
         if r['year']=='2021' and r['id'].startswith('L')}
def sample(group,points,x,y,file):
    # Most negative value in 5 m radius used for a registration check only.
    a=np.asarray(Image.open(D/file))
    Y,X=np.mgrid[:320,:320]
    X=x-159.5+X
    Y=y+159.5-Y
    data=[]
    for k,v in points.items():
        dist,name=min((abs(v-u),j)for j,u in points.items()if k!=j)
        m=(X-v.real)**2+(Y-v.imag)**2<=25
        z=a[m & (a!=-32768)].min()
        i=int(y+160-v.imag)
        j=int(v.real-x+160)
        data.append([group,k,round(v.real,2),round(v.imag,2),name,round(dist,2),a[i,j],z])
    print(group,len(data),'spacing median (m)',np.median([r[5]for r in data]),
          'negative local contrast at pin / within 5m', sum(r[6]<0 for r in data),sum(r[7]<0 for r in data))
    return data

def rings():
    keys=[k for k in north if k!='N6']
    a=np.array([north[k]for k in keys])
    def error(q):
        z=abs(a-complex(*q))
        return z-z.mean()
    c=north['N6']
    best=least_squares(error,[c.real,c.imag]).x
    rows=[['centre','easting','northing','id','radius_m','azimuth_deg','clockwise_gap_deg']]
    for name,q in [('N6',c),('fit',complex(*best))]:
        az=np.degrees(np.angle(1j/(a-q)))%360
        i=np.argsort(az)
        steps=np.diff(np.r_[az[i],az[i][0]+360])
        r=abs(a-q)
        print(name,q,'mean radius, SD, max gap', np.round([r.mean(),r.std(),max(steps)],1))
        for j,g in zip(i,steps):
            rows.append([name,round(q.real,2),round(q.imag,2),keys[j],round(r[j],2),round(az[j],2),round(g,2)])
    write('rings.csv',rows)

def main():
    rows=[['group','id','easting_m','northing_m','nearest_id','distance_m','local_contrast_cm','minimum_in_5m_cm']]
    rows+=sample('Koverhar42',fin,287809,6644987,'Koverhar42.tif')
    for name,ids in [('N+L',north|slots),('N',north)]:
        rows+=sample(name,ids,640460,6598320,'OjakulaN.tif')
    write('spacing.csv',rows)
    rings()

if __name__=='__main__':main()
