"""Сопоставление редакций по уже измеренным выемкам, без новой подгонки."""
from oj import *
def main():
    stats={r['id']:r for r in dt('ground-limits')}
    fits=dt('fits')
    rows=[]
    for k in names:
        z=stats[k]
        v1,v2,d1,d2=[float(z[f])for f in ['volume_cut_min','volume_cut_max','depth_min','depth_max']]
        row={'id':k,'group':group(k),'cut_min_m3':v1,'cut_max_m3':v2,'depth_min_m':d1,'depth_max_m':d2}
        # Здесь 2,35 и 2,70 — проектные отметки пола относительно земли, без приямков.
        # Вычитание показывает требуемую разность уровней, а не измеренный слой засыпки.
        for t,level in (('DE33',2.35),('DE55',2.70)):
            row[t+'_delta_min_m']=level-d2
            row[t+'_delta_max_m']=level-d1
        for t,ref in (('DE41a',5),('DE55',50)):
            row[t+'_ratio_min']=v1/ref
            row[t+'_ratio_max']=v2/ref
        for code in ['D55','D54','D75']:
            subset=[r for r in fits if r['id']==k and r['template']==code and float(r['inset'])==0]
            assert len(subset)==2
            row[code+'_depth_span_m']=max(float(r['above_floor_m'])for r in subset)
            for cond in ['deep20','deep40','within20']:
                row[code+'_'+cond]=int(all(int(r[cond])for r in subset))
        rows.append(row)
    out('editions.csv',rows)
    for gr in ('N','L','A–F','G'):
        s=[r for r in rows if r['group']==gr]
        print(gr,len(s),sum(r['cut_min_m3']for r in s),sum(r['cut_max_m3']for r in s),
              [r['id']for r in s if r['DE41a_ratio_min']<=1<=r['DE41a_ratio_max']])
if __name__=='__main__':main()
