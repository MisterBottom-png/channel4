"""Количественная проверка того, не потеряны ли южные ямы только порогами пересечения."""
from area_screen import *
def rules(r,limits):
    d,b,sep,w,ratio=limits
    lo=lambda k:min(float(r[k+'_19']),float(r[k+'_21']))
    hi=lambda k:max(float(r[k+'_19']),float(r[k+'_21']))
    return (hi('edge')==0 and lo('length')>=w and hi('length')<=12 and lo('width')>=1.1 and
            lo('ratio')>=ratio and hi('near95')<sep and lo('fill')>.42 and lo('depth')>=d and
            lo('rim')>=b and lo('rim_share')>=b*1.75)
def main():
    before=dt('area-matches')
    rows=[]
    for h in levels:
        for limits in product([.35,.50,.60],[.0,.12,.20],[.90,1.10],[5.,5.5],[1.8,2.0]):
            v=dict(level=h,depth=limits[0],rim=limits[1],sep=limits[2],length=limits[3],ratio=limits[4])
            for s in 'NS':
                keys=[r['known']or f'стр.{ix}'for ix,r in enumerate(before,2)if
                      r['site']==s and float(r['focus'])<=125 and float(r['level'])==h and rules(r,limits)]
                v[s]=len(keys)
                v[s+'_ids']=' '.join(keys)
                if s=='N':v['of9']=len(set(keys).intersection(L))
            rows.append(v)
    out('area-sensitivity.csv',rows)
if __name__=='__main__':main()
