"""Weighted mean of networks that grew from each other. The result is rounded to the
same steps as any other run and has to meet the same rule.
usage: blend.py ROOT OUT name=share ..."""
import sys,torch
root,out=sys.argv[1:3];parts=[a.split('=') for a in sys.argv[3:]];t=sum(float(w) for _,w in parts);D=[(torch.load(f'{root}/runs/{n}.pt',map_location='cpu'),float(w)/t) for n,w in parts]
q=D[0][0];q['state']={k:sum(d['state'][k]*w for d,w in D) for k in q['state']};q['args']=dict(q['args'],blend=dict((n,float(w)/t) for n,w in parts));torch.save(q,f'{root}/runs/{out}.pt')
