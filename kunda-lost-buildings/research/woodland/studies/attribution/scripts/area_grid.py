"""Одинаково полученные поверхности по обе стороны дороги. Здесь окна шире, чем у отдельных ям."""
from pit_g import idw
from ground import *

ds=.2
origin={'N':np.array([640460,6598310]),'S':np.array([640840,6597805])}
def area(site,y):
    fp=C/f'strip4-{site}{y}.npz'
    if not fp.exists():
        a=points(cloud(clusters[int(site=='N')],f'{y}_madal'),(2,))
        o=origin[site]
        d=204 if site=='N' else 157
        cc=np.arange(-5*d,5*d+1)*ds
        xx,yy=cc+o[0],cc+o[1]
        z=np.empty((len(yy),len(xx)),'f');nearest=z.copy()
        tree=cKDTree(a[:,:2])
        for i in range(0,len(yy),56):
            sl=slice(i,i+56)
            arr=np.stack(np.meshgrid(xx,yy[sl]),axis=-1)
            z[sl],nearest[sl]=idw(a,arr,tree)
        np.savez(fp,z=z,near=nearest,e=xx,n=yy,step=ds)
    return dict(np.load(fp))
def smooth(m,sigma=.15):
    return m|{'h':ndi.gaussian_filter(m['z'],sigma/ds)}
def surface(f,p,key='h'):
    a=p.reshape(-1,2)
    dx=(a[:,0]-f['e'][0])/ds;dy=(a[:,1]-f['n'][0])/ds
    return ndi.map_coordinates(f[key],[dy,dx],order=1,mode='constant',cval=np.nan).reshape(p.shape[:-1])
def pathpar(k,y,typ='полоса'):
    return next(s for s in dt('rim-detail') if s['id']==k and int(s['year'])==y and s['path']==typ)
if __name__=='__main__':
    for site in 'NS':
        for y in years:
            f=area(site,y)
            print(site,y,f['z'].shape,np.quantile(f['near'],[.5,.95,.99,1]),flush=True)
