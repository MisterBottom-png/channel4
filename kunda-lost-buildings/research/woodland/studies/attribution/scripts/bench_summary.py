"""Краткий срез по группам. Близость к четырём или большему числу классов не есть атрибуция."""
from bench_report import *
def table():
    lines=[];gaps=[]
    for t in cases:
        for j in ['N','L','A–F','G',*more,'воронки','склад после подрыва','Коверхар 42','Скогбю']:
            true=j in ('N','L','A–F','G')
            if true:
                items=[k+'_2021'for k in names if group_(k)==j]
            elif j in ('Коверхар 42','Скогбю'):
                items=[k for k in idx if site(k)==j and (j=='Коверхар 42'or (group_(k)=='землянка'and level(k)=='центр'))]
            else:items=[k for k in idx if group_(k)==j and level(k)in valid]
            ok=[k for k in items if measured(k,t)and k not in slots(t)[1]]
            v=dict(проба=t,тип=j,всего=len(items),изм=len(ok))
            if ok:
                f=lambda k,col:float(meas[k,t][col])
                for col in 'длина ширина вытянутость площадь глубина выемка насыпь дно дно_пологая_часть гребень уклон_выхода адапт_уклон'.split():
                    w=[f(k,col)for k in ok]
                    v[col+'_мед'],v[col+'_мин'],v[col+'_макс']=np.median(w),min(w),max(w)
                v.update(глубже_1м=sum(f(k,'глубина')>1 for k in ok),
                    узкие=sum(f(k,'ширина')<4 and f(k,'вытянутость')>=2 for k in ok))
            lines.append(v)
        q=[r for r in dt('bench-match')if r['проба']==t and r['способ']=='вместе' and r['id'].endswith('_2021')]
        for r in q:gaps.append([r[i]for i in 'проба отбор id ближе расстояние далее отрыв'.split()])
    out('bench-summary.csv',lines)
    out('bench-targets.csv',gaps,'проба отбор id ближе расстояние далее отрыв')
if __name__=='__main__':table()
