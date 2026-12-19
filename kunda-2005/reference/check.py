from pathlib import Path
import numpy as np,json
w=Path('work')
profiles=json.loads((w/'profile.json').read_text())
steps=json.loads((w/'steps.json').read_text())
for count in [6,7,8]:
 errors=[]
 for i,s in enumerate(steps[4:]):
  t=np.vstack([profiles[str(y)+'_'+str(i+1)] for y in [2019,2021]])
  top=s['landing_elevation_m']
  rise=(top-s['foot_elevation_m'])/count
  depth=1.80/(count-1)
  predicted=top-rise*np.clip(np.ceil((t[:,0]-7.39)/depth),0,count)
  errors.extend(np.abs(t[:,1]-predicted))
 print('Risers',count,'readings',len(errors),'median and p90 in metres',np.quantile(errors,[.5,.9]))
