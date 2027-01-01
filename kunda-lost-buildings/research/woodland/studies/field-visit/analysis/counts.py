import numpy as np,csv,itertools
r=list(csv.DictReader(open('comparison.csv')))
def count(codes,threshold,op=lambda x:True):
 q=[x for x in r if x['group'] in codes and op(x)]
 arr=np.array([[(float(x['h'])==h and float(x['s'])==a) for x in q] for h,a in itertools.product([.4,.5,.6],[.7,.8,.9])])
 n=np.array([int(x['n'])==1 for x in q])
 return len(q)//9,arr@n.astype(int) if q else []
for labels in [['A2022','N2022'],['A2018','N2018'],['Skogby'],['Soviet'],['Hirvasvuohppi'],['EE military'],['EE potatoes'],['Sikonummi'],['Jarvekula']]:
 print(labels,count(labels,None),count(labels,None,lambda x:float(x['area'])>15 and float(x['low'])>.5))
for x in r:
 if x['group'] not in ['N2018','N2022','A2018','A2022'] or x['id'] not in ['F','N5','N9','N7','N8'] or x['h']!='0.5' or x['s']!='0.8':continue
 print(x['group'],x['id'],x['n'],x['az'],x['width'],x['area'],round(float(x['low']),2))
