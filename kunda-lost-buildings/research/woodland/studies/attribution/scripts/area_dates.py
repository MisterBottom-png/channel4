"""Глубина и повторяемость дополнительных контуров. Старые наблюдения строго в пределах своей области.
Здесь центр определён через поздний рельеф, без использования старых серий."""
from area_screen import *
from early import cmp
def targets():
    labels=[];hits=[]
    for i,r in enumerate(dt('area-matches')):
        if float(r['level'])!=.22 or float(r['edge_19'])+float(r['edge_21']):continue
        if not (int(r['mild'])or r['known'] in names+fix or int(r['core'])or i+2==1020):continue
        if not r['known']and float(r['width_19'])<1.10:continue
        label=r['known']or f'стр.{i+2}'
        p=xyz(r,'E','N')
        hits.append((label,r['site'],p))
        labels.append([label,r['known'],r['site'],*p,r['form'],r['length_19'],r['width_19'],r['depth_19'],r['axis_19'],r['closest'],r['d25']])
    out('area-key.csv',labels,'row id site E N form length width deep angle closest25 dist')
    return hits
def make_templates(hits,site):
    m0=area(site,2019);m1=area(site,2021)
    result=[]
    for key,s,p in hits:
        if s!=site:continue
        grid0=p+np.stack([X,Y],axis=-1)
        fields=[]
        for m in [m0,m1]:
            z=surface(m,grid0,'z')
            if not np.isfinite(z).all():break
            outer=(rad>=9)&(rad<=15)
            b,s,n=plane(np.c_[X[outer],Y[outer],z[outer]],9,15)
            g=ndi.gaussian_filter(field(z,b),.15/step)
            fields.append(g)
        if len(fields)!=2:continue
        g=(fields[0]+fields[1])*.5
        a=domain(g)
        if a.sum()<25:continue
        dep=-np.percentile(g[a],5)
        if a.sum()<25 or dep<.30:continue
        t=ndi.distance_transform_edt(~a)*step<1.5
        fit=g.copy()
        fit[~t]=np.nan
        result.append((key,p,fit,dep,a))
    return result
def run():
    hits=targets()
    rows=[];null=[]
    for site,s0 in zip('NS',['598640','597640']):
        forms=make_templates(hits,site)
        for label in dates[:6]+['2018_tava','2022_tava']:
            a=cloud(s0,label);mask=np.isin(a['c'],[2,8]);p=np.c_[points(a),a['c'][mask]]
            tree=cKDTree(p[:,:2])
            def test(c,g,d):
                pts=p[tree.query_ball_point(c,15.1)].copy()
                pts[:,:2]-=c
                return cmp(pts,g,d)
            for k,c,g,d,b in forms:
                r=test(c,g,d)
                rows.append(dict(row=k,series=label,depth=d,**r))
                if label not in dates[:5]or k in names:continue
                controls=0;npass=0;nmaybe=0;good=0
                for ang in np.arange(0,360,30):
                    for rng in [21,34]:
                        other=c+unit(ang)*rng
                        if (other[0]>=640983 or other[1]>6597983 and site=='S' or
                            other[1]<6597583 and site=='S'):continue
                        v=test(other,g,d)
                        if not v:continue
                        controls+=1;npass+=int(v['pass1']);nmaybe+=int(v['hint']);good+=int(v['sigma']<=.28)
                null.append(dict(row=k,series=label,controls=controls,pass1=npass,hint=nmaybe,smooth=good))
            print(site,label,len(rows),flush=True)
    out('area-old.csv',rows)
    out('area-shift.csv',null)
if __name__=='__main__':run()
