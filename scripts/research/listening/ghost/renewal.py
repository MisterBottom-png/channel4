"""One residual observation per proposal. All inputs are part of the
unchanged two-view computation. A new attack can be much smaller than
the previous residual decay. Prefer synchronous, broadband *increases*
over a stationary noise bed. Do not assume a time relationship to any hit.
"""
import numpy as np
from numba import njit
from scipy.special import expit
from panels import B,Session,train,validation,read,store,sha,home
from special5 import design
from joint5 import combine_features
from duet import combine
from learn import stamp
from pathlib import Path
import sys
C=76
edges=(0,2,5,8,13)

@njit(cache=True)
def contour(patch,x):
    n=len(patch)
    context=np.empty((n,C),dtype=np.float64)
    profile=np.zeros((n,13),dtype=np.float64)
    volume=np.empty(n,dtype=np.float64)
    for i in range(n):
        mag=patch[i,0]
        noise=patch[i,1]
        flux=patch[i,2]
        amp=1.e-14
        for b in range(13):
            e=0.
            for j in range(6):e+=float(mag[j,b])
            amp+=e*e
        eps=np.sqrt(amp)*.00014+1.e-8
        scale=1.e-14
        loud=1.e-14
        for j in range(4):
            start=edges[j]
            end=edges[j+1]
            at=10*j
            body=0.;ring=0.;later=0.;width=0.;sweep=0.
            harm=0.;wash=0.;patchiness=0.;time=0.;strength=0.
            plus=0.;diffuse=0.;rest=0.;rise=0.;core=0.;top=0.
            for b in range(start,end):
                # Estimate the envelope the preceding sound would have
                # at the onset. Do not extrapolate a rapid *increase*.
                a=mag[0,b]*.52+.48*mag[1,b]
                t=mag[1,b]*.63+.37*mag[2,b]
                g=t*max(.52,min(1.,(t+eps)/(a+eps)))
                mid=.62*mag[3,b]+.38*mag[4,b]
                r=.45*mag[5,b]+.55*mag[6,b]
                w=.63*noise[3,b]+.37*noise[4,b]
                bed=.64*noise[1,b]+.36*noise[2,b]
                high=.36*flux[2,b]+.46*flux[3,b]+.18*flux[4,b]
                low=.38*flux[0,b]+.62*flux[1,b]
                f=.7*flux[5,b]+.3*flux[6,b]
                bump=max(0.,mid-g)
                crest=max(0.,high-low)
                wire=max(0.,w-bed)
                new=.36*bump+.24*wire+.40*crest
                body+=mid;ring+=g;later+=r;width+=w;wash+=bed
                sweep+=crest;harm+=f;rest+=low;core+=high
                plus+=bump;diffuse+=wire
                rise+=max(0.,mag[3,b]*1.-mag[2,b])
                top+=max(0.,mag[4,b]*1.-mag[3,b])
                # Comparing weak hits to loud contacts through their
                # raw residual spectrum alone favors the loudest bands.
                norm=new/(eps+.29*mid+.33*t+.38*r)
                patchiness+=norm
                strength+=norm*norm
                profile[i,b]=np.sqrt(norm)
                scale+=norm
                loud+=mid*mid
            e=eps*(end-start)
            context[i,at]=plus/(body+ring+e)
            context[i,at+1]=diffuse/(width+wash+e)
            context[i,at+2]=sweep/(core+rest+e)
            context[i,at+3]=body/(body+later+e)
            context[i,at+4]=width/(body+e)
            context[i,at+5]=core/(core+harm+e)
            context[i,at+6]=rise/(body+ring+e)
            context[i,at+7]=top/(body+ring+e)
            context[i,at+8]=np.sqrt(strength/(end-start))
            context[i,at+9]=patchiness/np.sqrt((strength+1.e-12)*(end-start))
        volume[i]=np.sqrt(loud)
        profile[i]/=np.sqrt(scale)
        for j in range(2):
            q=137+(j+1)*34
            context[i,40+j*4]=x[i,q+20]
            context[i,41+j*4]=x[i,q+25]
            context[i,42+j*4]=x[i,q+28]
            context[i,43+j*4]=x[i,q+31]
        context[i,48]=x[i,40];context[i,49]=x[i,0]
        context[i,50]=x[i,12];context[i,51]=x[i,30]
    return context,profile,volume

@njit(cache=True)
def landscape(out,body,volume,frames,bounds,z,diff,p):
    for L,R in bounds:
        for i in range(L,R):
            for k in range(3):
                out[i,52+k]=max(-1.,min(1.,z[i,k]/8.))
                out[i,55+k]=p[i,k]
                out[i,58+k]=diff[i,k]
        for k in range(3):
            mass=np.zeros(R-L,dtype=np.float64)
            # One high-confidence example per acoustic burst.
            prev=-1
            for i in range(L,R):
                other=max(p[i,(k+1)%3],p[i,(k+2)%3])
                w=min(1.,(p[i,k]-.68)/.31,(p[i,k]-other-.10)/.52)
                if w<=0:continue
                if prev>=L and frames[i]-frames[prev]<18:
                    if mass[prev-L]>=w:continue
                    mass[prev-L]=0.
                mass[i-L]=w
                prev=i
            template=np.zeros(13,dtype=np.float64)
            total=0.
            for i in range(L,R):
                w=mass[i-L]
                if w<=0:continue
                total+=w
                for m in range(13):template[m]+=w*body[i,m]
            a=b=L
            local=np.zeros(13,dtype=np.float64)
            for i in range(L,R):
                while frames[i]-frames[a]>140:a+=1
                while b<R and frames[b]-frames[i]<=140:b+=1
                remain=total
                for m in range(13):local[m]=template[m]
                back=0.;ahead=0.;near=0.;tail=0.
                for j in range(a,b):
                    gap=frames[i]-frames[j]
                    d=abs(gap)
                    if d<=50 and mass[j-L]>0.:
                        remain-=mass[j-L]
                        for m in range(13):local[m]-=mass[j-L]*body[j,m]
                    if not d:continue
                    v=p[j,k]
                    near=max(near,v*max(0.,1.-d/9.))
                    outside=max(0.,min(1.,(d-6)/6.,(141.-d)/75.))
                    if gap>0:
                        back=max(back,v*outside)
                        # Relative level in a decaying foreground.
                        q=volume[j]/(volume[i]+volume[j]+1.e-8)
                        tail=max(tail,q*v*min(1.,d/5.)/(1.+d/38.))
                    else:ahead=max(ahead,v*outside)
                match=0.
                if remain>.15:
                    dot=0.;x2=1.e-12
                    for m in range(13):
                        dot+=local[m]*body[i,m]
                        x2+=local[m]*local[m]
                    match=max(-1.,min(1.,3.2*(dot/np.sqrt(x2)-.76)))*min(1.,remain/1.6)
                out[i,61+k]=near
                out[i,64+k]=back
                out[i,67+k]=ahead
                out[i,70+k]=tail
                out[i,73+k]=match

def features(b,z,disagreement):
    v,s,l=contour(np.asarray(b.patch,'f8'),b.x)
    landscape(v,s,l,b.frames,b.bounds,z,disagreement,expit(z))
    assert np.isfinite(v).all()
    return v.astype('<f4')

def family(root,parent):
    src=root/(parent+'.json')
    name=read(src)
    row=name['results']['gate']
    o=read(root/(parent+'-observed.json'))['models']
    assert sha((root/(parent+'-observed.json')).read_bytes())==name['prediction']
    nets,a,data,total=combine(root,o['names'],o['blend'],o['quant'])
    assert all(v==o[k] for k,v in data.items())
    file=root/(o['expert']+'.json')
    assert o['digest']==sha(file.read_bytes())
    return nets,a,read(file),np.asarray(row['rule'],'f8'),o,sha(src.read_bytes())

def state(b,params):
    nets,alpha,head,rule,origin,_=params
    z,cues,x=design(b,nets,alpha)
    slope=combine_features(z,cues,x,head)
    target=z+np.einsum('ijk,kj->ik',slope,rule)
    return z,slope,target,features(b,z,-cues[:,10,:])

def save(root,cache,parent):
    params=family(root,parent)
    tagged=cache/(parent+'-residual.f32')
    data={}
    code=stamp(['renewal.py','joint5.py','horizon.py','conditional.py','special5.py','../quiet/fields.ts','patch.ts','panels.py'])
    with tagged.open('xb') as f:
        for key in train:
            panel=Session(root,cache,key,True)
            z,s,t,v=state(panel,params)
            y=panel.y.astype('f4')
            # Only a single event candidate carries the soft flag.
            columns=[v,t,z,y,panel.one,panel.low,panel.weak,panel.d>.0500001,
                   panel.none,panel.combo,panel.importance]
            mat=np.column_stack(columns).astype('<f4')
            raw=mat.tobytes()
            data[key]=dict(bytes=len(raw),n=len(y),source=panel.digest(),digest=sha(raw))
            assert mat.shape[1]==C+24
            print(key,len(y),int(np.sum(panel.weak)),flush=True)
            f.write(raw)
    assert code==stamp(code)
    with tagged.open('rb') as f:
        from hashlib import file_digest
        value=file_digest(f,'sha256').hexdigest()
    store(root/(parent+'-residual.json'),dict(code=code,sha=value,panels=data,origin=params[-1],cols=C+24))
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:save(root,cache,key)
