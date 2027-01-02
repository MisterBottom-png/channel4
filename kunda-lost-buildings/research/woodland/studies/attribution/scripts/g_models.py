"""Чувствительность геометрического объёма G. Ни один чертёж не привязан к нему.
L длина по верху при одном прямом спуске. b ширина по низу, k приращение
полуширины на метр высоты. Сечение при глубине h: b*h+k*h*h.
"""
from oj import *
def models():
    rows=[]
    for b0,k in [(5,.1),(5,0),(4,.1),(3,.1)]:
        for h in (1.8,2):
            for l in (15,18):
                for run in (0,5.8,8,12):
                    # Для стенки с постоянным углом здесь ширина дна постоянна и на съезде.
                    # Отдельная верхняя оценка — сохранить ширину по верху и на съезде.
                    a=b0*h+k*h*h
                    v=(l-run)*a+run*(b0*h/2+k*h*h/3)
                    w=(l-run)*a+run*((b0+2*k*h)*h/2-k*h*h/3)
                    assert 0<v<=w+.00001 and w<=l*a+.00001
                    rows.append([b0,k,h,l,run,h/run if run else '',l-run,a,v,w])
    out('G-models.csv',rows,'b_m side_factor depth_m length_m ramp_m grade base_m section_m2 V_keep_bottom_m3 V_keep_top_m3')
if __name__=='__main__':models()
