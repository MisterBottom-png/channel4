"""Numerical plots from the measured heights. All image backgrounds below are scalar fields."""
from check import *
from PIL import Image
vis=root.parent/'relief'
vis.mkdir(exist_ok=True)
def rgb(field):
    stops=[-1.6,-.90,-.46,-.20,-.10,0,.15,.4,.7]
    colors=np.array([[8,31,62],[10,71,112],[10,123,150],[93,178,180],[173,213,201],[246,242,219],[232,202,145],[187,108,58],[112,52,32]])
    return np.dstack([np.interp(field,stops,c) for c in colors.T])
def export():
    for yr in surfaces.files:
        for i,k in enumerate(ids):
            g=surfaces[yr][i]
            z=ndi.gaussian_filter(g,3)
            dy,dx=np.gradient(z,.1)
            plot=rgb(z)+np.clip(34*(dy-dx),-34,34)[:,:,None]
            Image.fromarray(np.uint8(np.clip(plot,0,255))).save(vis/(k+'-'+yr+'.png'))
    for yr,z in np.load(root/'C-area.npz').items():
        a=ndi.gaussian_filter(z,1.)
        v=a-ndi.gaussian_filter(a,10.)
        dy,dx=np.gradient(a,.25)
        t=np.clip(161+345*v+85*(dy-dx),0,255)/255.
        plot=np.dstack([t*b+(1.-t)*u for u,b in zip([12,36,49],[255,251,230])])
        Image.fromarray(np.uint8(plot)).save(vis/('wide-'+yr+'.png'))
if __name__=='__main__':export()
