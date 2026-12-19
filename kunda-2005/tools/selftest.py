"""Integrity and workflow smoke tests, all example changes stay in a temporary directory."""
import sys,tempfile,contextlib,io,os
from pathlib import Path
src=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(src))
import kunda as x
from shapely.geometry import shape
from shapely import union_all
def check_all():
 stats=x.load(x.D/'coverage.json')
 assert len(x.B)==1201 and len(x.C)==315 and len(x.F)==7046
 assert set(x.B)==set(x.H)
 assert set(x.ORIG)==set(x.B)|set(x.C) and len(x.ORIG)==1516
 assert all((src/'briefs'/(j+'.md')).exists() for j in x.ORIG)
 assert sorted(i for c in x.C.values() for i in c['members'])==sorted(x.B)
 assert all(all(i in x.F and d<=60 for i,d in x.M[j]['context']) for j in x.B)
 A=shape(x.load(x.T/'database/boundary-3301.json'));U=union_all([shape(c['clip']) for c in x.C.values()])
 assert A.symmetric_difference(U).area<.001
 assert len(A.geoms)==stats['parts']==3
 assert all((src/'data/photos'/o['local_file']).is_file() for o in x.load(src/'data/photos/catalogue.json') if o['local_file'])
 assert len(x.scope('H0001'))==31 and len(x.routes('H0001'))==9
 assert all(x.checked(k,x.blank(k)) for k in x.ORIG)
 print('All starting IDs, context links, briefs, photographs and boundary fragments checked. Empty records rejected.')
def test():
 # This is an isolated mechanical test. Test material must never enter the historical evidence.
 with tempfile.TemporaryDirectory() as tmp:
  x.ROOT=Path(tmp);x.R=x.ROOT/'records';x.W=x.ROOT/'work-log';x.A=x.ROOT/'generated'
  for d in [x.R,x.W,x.A]:d.mkdir()
  x.N={};x.M={k:v for k,v in x.M.items() if k in x.B};x.order=x.ORIG.copy()
  assert x.nextjob(x.ledger()[0])=='H0409'
  def cmd(*a):
   sys.argv=['kunda.py']+list(a)
   with contextlib.redirect_stdout(io.StringIO()):x.main()
  def reject(*a):
   try:cmd(*a)
   except SystemExit:return
   raise AssertionError(a)
  reject('audit');k='H0409';cmd('next')
  f=x.recordfile(k);r=x.load(f)
  assert f.exists() and x.checked(k,r)
  reject('finish',k)
  r['summary']='Temporary test of partial preservation'
  x.put(f,r);cmd('next');assert x.load(f)==r
  original=(f.parent/'inputs/aerial-2005.png').read_bytes()
  cmd('open',k,'--margin','120')
  assert original==(f.parent/'inputs/aerial-2005.png').read_bytes() and (f.parent/'context-120m/index.png').exists()
  cmd('park',k,'Test of a blocked archive. Check another index.')
  assert x.nextjob(x.ledger()[0])=='H0364'
  cmd('retry',k);assert x.nextjob(x.ledger()[0])==k
  # Prove the format can pass, then deliberately invalidate the test submission.
  r.update(decision='uncertain',decision_sources=['A05','MAP'],reason='Temporary format test',model_limit='omit',follow_up=['Temporary test source'])
  for sid,p in [('A05','2005'),('EARLY','1993-2000'),('LATE','2009'),('MAP','2005')]:
   r['sources'][sid]=dict(location=f'records/{k}/inputs/aerial-{p}.png',kind='aerial' if sid!='MAP' else 'map',date=p,pinpoint='TEST ONLY',observation='TEST ONLY',visual_check='TEST ONLY',june_use='TEST ONLY')
  for key in r['searches']:r['searches'][key]=[dict(where='https://example.invalid/',query='TEST QUERY '+key,outcome='TEST ONLY',refs=['A05'])]
  for i,key in enumerate(r['findings']):r['findings'][key].update(state='unknown' if i else 'inferred',detail='TEST ONLY '+key,refs=['A05'])
  r['validation']=[dict(test='Only an example',result='No historical claim',limitation='Test record only',refs=['A05','MAP'])]
  x.put(f,r);cmd('check',k);cmd('finish',k)
  assert x.ledger()[0][k]=='filed' and (f.parent/'report.md').exists()
  del r['searches']['period_images_RU'];x.put(f,r);assert x.ledger()[0][k]=='recheck';reject('finish',k)
  cmd('open','G0314')
  cmd('open','L0175')
  reject('add','G0314','0','0','TEST','Outside the town.')
  cmd('add','G0314','641748.3','6598840.2','TEST','Test discovery to check workflow.')
  assert 'N0001' in x.load(x.W/'discoveries.json')
  x.M.update(x.N);x.order.append('N0001')
  cmd('open','N0001')
  assert x.recordfile('N0001').exists()
  assert any('Link discovery' in a for a in x.checked('G0314',x.load(x.recordfile('G0314'))))
  reject('audit')
 print('Resume, park, retry, wider extent, filing, reopening, missing sources, new buildings, area and final audit tests passed.')
if __name__=='__main__':check_all();test()
