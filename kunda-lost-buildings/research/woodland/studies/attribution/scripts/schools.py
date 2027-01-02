"""Два здания в Кунда и отметки в трёх документах. L-EST97, м."""
from port import school,oldmarks,symbol,apply,check_model,norm
from oj import *
old=np.array([643920.,6598309.88])
marks={str(i):p for i,k,p in oldmarks() if k=='7./532'}
marks['643']=apply(check_model(643)[0],symbol)
if __name__=='__main__':
    data=[(k,xy[k])for k in names]+[(i,marks[i]) for i in ('202','87','643')]
    out('schools.csv',[[k,*p,norm(p-school),norm(p-old)]for k,p in data],'id_или_кадр E_m N_m Rahvamaja_2_m Joe_2_m')
    for s in [school,old]:
        for group in (N,L,S,['G']):
            r=norm(np.array([xy[k]for k in group])-s)
            print(group[0],round(r.min()),round(r.max()))
