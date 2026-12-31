"""Second, independent scorer. Reads reference times straight from the MDB text files
and matches with SciPy's bipartite matching instead of ../metrics.mjs.
usage: rescore.py EVENTS.json.gz MDB_ANNOTATIONS SCORES.json"""
import gzip,json,sys,numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import maximum_bipartite_matching as match
rows=[r for r in json.load(gzip.open(sys.argv[1])) if r['set']=='mdb'];want=json.load(open(sys.argv[3]))['panels']['mdb'];MAP={'KD':0,'SD':1,'HH':2,'CY':2};bad=0
for tol in (.05,.025):
    for arm in ('t6','loose','t7'):
        c=np.zeros((3,3),int)
        for r in rows:
            ref=[[],[],[]]
            for l in open(f"{sys.argv[2]}/class/{r['clip']}_class.txt"):
                t,k=l.split()
                if k in MAP:ref[MAP[k]].append(float(t))
            for k in range(3):
                a,b=np.array(ref[k]),np.array(r['est'][arm][k]);hit=0
                if len(a) and len(b):hit=int((match(csr_matrix(np.abs(a[:,None]-b)<=tol+1e-9),perm_type='column')>=0).sum())
                c[k]+=(hit,len(b),len(a))
        f=lambda q:round(200*q[0]/(q[1]+q[2]),2);w=want[f'±{tol*1000:g} ms'][arm];got=[f(c.sum(0))]+[f(q) for q in c];old=[w['pooled']['f1'],w['kick']['f1'],w['snare']['f1'],w['cymbal']['f1']]
        bad+=max(abs(x-y) for x,y in zip(got,old))>.011;print(f'±{tol*1000:g}',arm,'second scorer',got,'first',old)
sys.exit(int(bad))
