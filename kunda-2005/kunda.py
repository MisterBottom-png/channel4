"""Kunda research ledger. This program organises evidence. Codex does the research."""
from pathlib import Path
import math, json, csv, re, sys, os, hashlib, argparse, tempfile, shutil
from collections import Counter
import mobile
mobile.unpack()
ROOT=Path(__file__).resolve().parent
D=ROOT/'data'; T=ROOT/'reference/town'; R=ROOT/'records'; W=ROOT/'work-log'; A=ROOT/'generated'
for folder in [R,W,A]:folder.mkdir(exist_ok=True)
def load(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def lines(p):return [json.loads(v) for v in Path(p).read_text(encoding='utf-8-sig').splitlines() if v]
def save(p,txt):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.NamedTemporaryFile('w',dir=p.parent,delete=False,encoding='utf-8',newline='') as f:f.write(txt)
 os.replace(f.name,p)
def put(p,x):save(p,json.dumps(x,ensure_ascii=False,indent=2,allow_nan=False)+'\n')
def stop(msg):raise SystemExit(msg)
def keyed(rows):return {r['id']:r for r in rows}
B=keyed(lines(T/'database/buildings.jsonl')); H=keyed(lines(T/'relief/height-register.jsonl'))
M=load(D/'links.json'); C=load(D/'cells.json'); ORIG=load(D/'order.json')
F={}
for f in ['land','lines','symbols','labels','circular-tops']:
 for row in lines(D/'context'/(f+'.jsonl')):
  row['layer']=f; F[row['id']]=row
N=load(W/'discoveries.json') if (W/'discoveries.json').exists() else {}
M.update(N)
order=ORIG.copy()
for k,x in N.items():
 parent=x['parent'];order.insert(order.index(parent)+1,k)
def validate_key(k):
 if k not in M and k not in C:stop('Unrecognised ID. Search using python kunda.py find "Mäe tn 16"')
def recordfile(k):return R/k/'record.json'
def label(k):return M[k]['where'] if k in M else '200 m survey square'
def group(k):return M[k]['zone'] if k in M else 'Boundary sweep'
def bbox(k):return (M if k in M else C)[k]['bbox']
def location(k):
 x,y,u,v=bbox(k);return round((x+u)/2,1),round((y+v)/2,1)
def nearest(k,neighbour):
 e,n=location(k);x,y=location(neighbour)
 return round(math.degrees(math.atan2(x-e,y-n))%360,1)
def hard(f):return f['layer']=='circular-tops' or f['layer']=='symbols' and f.get('kirjeldus') in ('korsten','trafo','kelder','raadiomast','kapitaalne torn','torn hoonel','ilmajaam','tsistern','kerge torn','muu pisiobjekt','mälestusmärk','tuletõrje vesi')
def scope(k):
 if k in C:return ['NW_quadrant','NE_quadrant','SW_quadrant','SE_quadrant','boundary_and_neighbours','canopy_shadows_occlusions','disappeared_or_unlisted','paths_water_ground_and_open_space','shared_objects_and_landscape']
 return ['identity_and_use','june_existence_and_condition','renovation_timeline','plan_parts_dimensions_orientation','construction_and_materials','basement_plinth_raised_voids','storeys_datum_floor_pitch','roof_heights_form_and_equipment','street_or_primary_face','opposite_face','left_return','right_return','additional_faces_and_wings','window_and_door_schedule','balconies_galleries_canopies','entrances_thresholds_steps_rails','finish_colours_seams_wear','businesses_text_ads_signs','technical_features_utilities','ground_slope_drains_retaining_edges','route_to_street_and_next_junction','surfaces_paths_kerbs_parking','lighting_wires_road_furniture','fences_gates_boundaries','yards_sheds_garages_service_spaces','play_sport_rug_frames_benches_bins','trees_hedges_lawns_worn_paths','neighbours_sightlines_shared_objects','vehicles_activity_season','type_specific_details','visual_validation']
def routes(k):
 if k in C:return ['unmarked_2005','earlier_later_comparison','map_and_neighbour_check']
 return ['unmarked_2005','earlier_later_comparison','map_and_neighbour_check','period_images_ET','period_images_RU','archives_press_video','construction_and_changes','height_and_ground','street_and_adjacent_views']
def blank(k):
 common={'id':k,'target':'2005-06','summary':'','decision':'','decision_sources':[],'reason':'','linked_ids':[],'conflicts':[],'follow_up':[],'searches':{a:[] for a in routes(k)},'sources':{},'findings':{a:dict(state='',detail='',refs=[],values={}) for a in scope(k)},'objects':[],'shared_object_refs':[],'parts':[],'validation':[]}
 if k in C:common['symbol_review']={n:dict(result='',refs=[]) for n in C[k]['point_leads']}
 else:common['model_limit']=''
 return common
def frame(k,margin=None):
 l,b,r,t=bbox(k)
 pad=margin if margin is not None else (24 if k in C else 70)
 return [math.floor(l-pad),math.floor(b-pad),math.ceil(r+pad),math.ceil(t+pad)]
def axis(k,box):
 if k in C:return [(j,0) for j in C[k]['touching']]
 return M[k]['neighbours']
def queries(k):
 if k in C:return ['Find roof shapes first. Compare with the plan in a second pass. Inspect each quadrant, including partially covered edges.']
 r=M[k];b=B.get(k,{})
 short=r['where'].replace(' tn ',' ').replace(' tee ',' tee ')
 addr=short.split(' // ')[0]
 out=[f'"Kunda" "{addr}" 2005 foto',f'"Kunda" "{r["where"]}" remont renoveerimine ühistu',f'Kunda {addr} õu hoov mänguväljak 2003 2004 2006 2007',f'Кунда "{addr}" старые фотографии 2005 двор',f'Кунда {addr} улица ремонт дома фото видео']
 if r['neighbours']:out.append(f'Kunda "{label(r["neighbours"][0][0])}" vaade 2005')
 if b.get('name_now'):out.append(f'Kunda "{b["name_now"]}" ajalugu')
 if b.get('ehr'):out.append(f'"{b["ehr"]}" Kunda ehitusprojekt energiaaudit')
 if 'works' in r['zone'] or 'mill' in r['zone']:out+=['Kunda tehas ehitus 2005 korsten tootmishoone','Кунда цементный завод строительство 2005']
 if 'garage' in r['zone']:out+=['Kunda garaažid garaažiühistu foto','Кунда гаражи кооператив 2005']
 if 'Harbour' in r['zone']:out+=['Kunda sadam 2005 kai ladu fotod','Кунда порт причал 2005']
 return out
def local(k):
 from reference.prepare_building import Index
 if k in B:
  res=Index(T).packet(k)
  res['later_technical']=load(D/'context/EHR-technical.json').get(str(B[k]['ehr']))
  res['later_lod2']=load(D/'context/later-lod2.json').get(k)
  res['wall_profile_2019']=next((json.loads(s) for s in (D/'relief/wall-profiles-2019.jsonl').open(encoding='utf-8') if ('"'+k+'"') in s),None)
 else:res={'id':k,'target':'2005-06','automatic_placement':False}
 if k in M:
  res['context_index']=M[k]
  res['map_features_60m']=[dict(F[f],distance_m=d) for f,d in M[k]['context']]
  res['nearby_candidates']=[dict(id=q,locator=label(q),bearing_from_bbox_centres_deg=nearest(k,q),distance_m=d,action=M[q]['action']) for q,d in M[k]['neighbours']]
  res['framing']='60 m from outline is an index only. Inspect the complete yard, adjoining streets and every connected approach.'
 else:
  res['survey_square']=C[k];res['map_symbol_leads']=[F[f] for f in C[k]['point_leads']]
  res['touching_shapes']=[B[j] for j in C[k]['touching']]
 res['discoveries_nearby']=[x for q,x in N.items() if q!=k and (x['cell']==(M[k]['cell'] if k in M else k) or math.dist(location(k),location(q))<110)]
 res['suggested_queries_only']=queries(k)
 return res
def crops(k,folder,bb):
 from PIL import Image,ImageDraw,ImageFont
 from reference.prepare_building import Index
 l,b,r,t=bb;folder.mkdir(parents=True,exist_ok=True)
 idx=Index(T)
 info=idx.cutout(bb,folder)
 info['context_grid_count_2009']=idx.ground(bb,folder)
 info['review_box_EPSG3301']=bb
 info['source_comparisons']='data/dates/comparison.json'
 mobile.compare(folder,bb)
 put(folder/'frames.json',info)
 # Annotation is a separate data visualisation. Never write into archival crops.
 im=Image.open(folder/'aerial-2005.png').convert('RGB')
 sc=max(1,min(4,int(1300/max(im.size))))
 vis=im.resize((im.width*sc,im.height*sc),Image.Resampling.NEAREST);draw=ImageDraw.Draw(vis)
 try:font=ImageFont.load_default(size=13)
 except TypeError:font=ImageFont.load_default()
 def point(p):return ((p[0]-l)*2*sc,(t-p[1])*2*sc)
 def plot(geo,colour,w):
  if geo['type']=='Polygon':
   for rr in geo['coordinates']:draw.line([point(p) for p in rr],fill=colour,width=w)
  if geo['type']=='MultiPolygon':
   for a in geo['coordinates']:plot(dict(type='Polygon',coordinates=a),colour,w)
  if geo['type']=='GeometryCollection':
   for a in geo['geometries']:plot(a,colour,w)
 for q in list(M):
  x,y,a,h=bbox(q)
  if x>r or y>t or a<l or h<b or q==k:continue
  if q in B:plot(B[q]['geometry_3301'],'#fdde96' if q.startswith('H') else '#ff9ae3',1)
  else:draw.ellipse([point((x-2,y+2)),point((x+2,y-2))],outline='#E282FF',width=2)
  if max(a-x,h-y)>8 or q in N:draw.text(point(location(q)),q,fill='white',stroke_fill='#132330',stroke_width=2,font=font,anchor='mm')
 if k in C:
  plot(C[k]['clip'],'#65ffda',3)
  for key in C[k]['point_leads']:draw.text(point(F[key]['geometry_3301']['coordinates']),key,font=font,fill='#ffb474',stroke_fill='#132330',stroke_width=2)
 elif k in B:plot(B[k]['geometry_3301'],'#57ffe1',3)
 else:
  u,v=point(location(k));draw.ellipse((u-9,v-9,u+9,v+9),outline='#57ffe1',width=3)
 draw.text((10,8),k+'   /   N up   /   2005   /   Maa- ja Ruumiamet',font=font,stroke_fill='#132330',stroke_width=2,fill='white')
 vis.save(folder/'index.png')
def open_case(k,margin=None):
 validate_key(k)
 if margin is not None and not 5<=margin<=600:stop('Use a context margin from 5 to 600 m for this view.')
 folder=R/k;folder.mkdir(exist_ok=True)
 if not recordfile(k).exists():put(recordfile(k),blank(k))
 if margin is not None and not (folder/'inputs/index.png').exists():open_case(k)
 dest=folder/('inputs' if margin is None else 'context-'+str(margin)+'m')
 if not dest.exists() or not (dest/'index.png').exists():
  dest.mkdir(exist_ok=True);data=local(k)
  for key in ['wall_profile_2019','later_lod2','map_features_60m','touching_shapes','evidence']:
   if not data.get(key):continue
   if key=='map_features_60m':data['nearby_classes']=dict(Counter(f.get('kirjeldus',f.get('feature')) for f in data[key]))
   if key=='evidence':
    for name in ['notes','part_notes','additional_review','raised_edge_leads']:data[name]=data[key].get(name,[])
   filename=key+'.json';put(dest/filename,data[key]);data[key]=filename
  put(dest/'brief.json',data)
  crops(k,dest,frame(k,margin))
 elif not all((dest/(s+'.png')).exists() and (dest/(s+'.pgw')).exists() for s in ['aerial-1993-2000','aerial-2009']):
  mobile.compare(dest,load(dest/'frames.json')['review_box_EPSG3301'])
 print(k,label(k),'→',folder.relative_to(ROOT))
 print('Open inputs/aerial-2005.png first. Check both comparison years before filing. Review index.png last. Read inputs/brief.json and work in record.json.')
 if margin is not None:print('Additional view:',dest.relative_to(ROOT))
 if k in M:print('Hints:',', '.join(M[k]['checks']) or 'Check all sides independently.')
def new(parent,e,n,title,why):
 from shapely.geometry import shape,Point
 validate_key(parent)
 point=Point(e,n)
 if not shape(load(T/'database/boundary-3301.json')).covers(point):stop('Choose a point inside the 2005 boundary. Record external context as an object.')
 if len(why.strip())<10 or not title.strip():stop('Supply a location label and a specific reason.')
 k='N%04d'%(max([int(v[1:]) for v in N]+[0])+1)
 cells=[i for i in C if shape(C[i]['clip']).covers(point)]
 if not cells:stop('No intersecting square.')
 def close(Z):
  return sorted([(i,round(g.distance(point),2)) for i,b in Z.items() if (g:=shape(b['geometry_3301'])).distance(point)<=60],key=lambda x:x[1])
 neighbours=close(B)
 neighbours+=sorted([(i,round(math.dist((e,n),location(i)),2)) for i in N if math.dist((e,n),location(i))<=60],key=lambda x:x[1])
 if any(q.startswith('N') and d<.05 for q,d in neighbours):stop('Check the existing discovery at this location first.')
 N[k]=dict(id=k,parent=parent,cell=cells[0],where=title,why=why,zone=M[neighbours[0][0]]['zone'] if neighbours else 'New lead',kind='Unresolved lead',action='check',bbox=[e,n,e,n],same_locator=[],neighbours=neighbours,context=close(F),checks=['New discovery. Resolve against existing IDs. Trace its actual 2005 extent. Distances are from a point.'])
 put(W/'discoveries.json',N);save(ROOT/'briefs'/(k+'.md'),f'# {k} · {title}\n\nDiscovery from {parent} at {e} E, {n} N. {why}\n\nCheck duplicates and trace the boundary before use. Follow AGENTS.md.\n');print(k,title,'added to the queue. Link it from the parent.')
 return k
def digest(v):
 return hashlib.sha256(json.dumps(v,ensure_ascii=False,allow_nan=False,sort_keys=True).encode()).hexdigest()
def textok(s):
 return isinstance(s,str) and len(s.strip())>=4 and s.casefold().strip() not in ('unknown','todo','tbd','none','n/a','pending','missing','unsure','not known','placeholder','not visible','not applicable')
def refsok(a,s):return isinstance(a,list) and bool(a) and all(type(b)==str and b in s for b in a)
def actual_path(k,s):
 try:
  local=(ROOT/s).resolve()
  return local.is_relative_to(ROOT) and local.is_file()
 except (OSError,ValueError,TypeError):return False
def support(k,path):
 return isinstance(path,str) and (bool(re.match('https?://[^/ ]+',path)) or actual_path(k,path))
def problems(k,r):
 errors=[]
 def test(ok,msg):
  if not ok:errors.append(msg)
 def okrow(d,names):return isinstance(d,dict) and all(textok(d.get(k)) for k in names.split())
 test(r.get('id')==k and r.get('target')=='2005-06','Check ID and time.')
 test(okrow(r,'summary reason'),'Write a site-specific conclusion and reason.')
 state=r.get('decision')
 test(state in (['surveyed','limited'] if k in C else ['present','partial','trace','excluded','duplicate','uncertain']),'Make a valid decision.')
 linked=r.get('linked_ids',[])
 test(isinstance(linked,list) and all(i!=k and i in M for i in linked),'Check linked IDs.')
 if state=='duplicate':test(bool(linked),'A duplicate needs a canonical ID.')
 if state=='excluded':test(any(sid not in ['A05','EARLY','LATE'] for sid in r.get('decision_sources',[])),'Exclusion needs corroborating evidence, not just missing imagery.')
 for key in ['parts','objects','validation','follow_up','conflicts','linked_ids','shared_object_refs']:
  test(isinstance(r.get(key),list),'List required for '+key)
 test(all(isinstance(q,str) and re.fullmatch('O-[A-Za-z0-9_-]+',q) for q in r.get('shared_object_refs',[])),'Check the format of shared object IDs.')
 for j in ('conflicts','follow_up'):
  test(all(textok(u) for u in r.get(j,[])),'Give concrete notes for '+j)
 for n in N:
  if N[n]['parent']==k:test(n in linked,'Link discovery '+n)
 if k in M:
  limit=r.get('model_limit')
  test(limit in ('omit','trace','volume','partial_detail','detail_candidate'),'Set model_limit.')
  if state in ['duplicate','excluded']:test(limit=='omit','Omit duplicates and exclusions.')
  if state in ['uncertain','trace']:test(limit in ['omit','trace'],'Avoid modelling unresolved extent.')
 s=r.get('sources',{})
 test(isinstance(s,dict) and len(s)>=3,'Resolve the three historical image sources and additional evidence.')
 for key,v in s.items():
  test(okrow(v,'date pinpoint observation june_use') and support(k,v.get('location')) and v.get('kind') in ['aerial','photo','video','plan','map','register','scan','document','oral_history','other'],f'Source {key} needs a link or file, kind, date, pinpoint, observation and June use.')
  if v.get('target_supported') is True:test(textok(v.get('basis')),'Explain exact-month dating or documented continuity for '+key)
  if v.get('kind') in ('aerial','photo','video','map','plan'):test(textok(v.get('visual_check')),f'Inspect visual source {key} and identify the site using landmarks.')
 for sid,name in [('A05','aerial-2005.png'),('EARLY','aerial-1993-2000.png'),('LATE','aerial-2009.png')]:
  a=s.get(sid,{})
  test(a.get('kind')=='aerial' and a.get('location')==f'records/{k}/inputs/{name}',f'Inspect and log {sid} from the site folder.')
 test(refsok(r.get('decision_sources'),s) and 'A05' in r.get('decision_sources',[]),'Link the decision to evidence including A05.')
 searches=r.get('searches',{})
 for key in routes(k):
  q=searches.get(key,[])
  test(isinstance(q,list) and q,'Missing research route '+key)
  for a in q:
   test(okrow(a,'where query outcome') and isinstance(a.get('refs'),list) and all(v in s for v in a['refs']),'Research log incomplete for '+key)
   if key in ['period_images_ET','period_images_RU','archives_press_video','construction_and_changes','street_and_adjacent_views']:
    test(isinstance(a.get('where'),str) and a['where'].startswith(('https://','http://')),'Record the actual web source or search URL for '+key)
 if k in M:
  for route in ['unmarked_2005','earlier_later_comparison','map_and_neighbour_check']:
   if not any(t.get('refs') for t in searches.get(route,[])):errors.append('Reference the local evidence for '+route)
 if k in M:test(any(v.get('kind') in ['map','register','scan','document','plan'] for v in s.values()),'Use an independent map, record, scan or plan as well as the aerials.')
 extra=0; gaps=False; notes=[]
 for key in scope(k):
  a=r.get('findings',{}).get(key,{})
  if not isinstance(a,dict):errors.append('Malformed finding '+key);continue
  typ=a.get('state')
  test(typ in ['observed','measured_later','inferred','unknown','not_applicable'] and textok(a.get('detail')),f'Address {key} with evidence or a specific explanation.')
  test(isinstance(a.get('values'),dict),f'Store named values for {key} as an object.')
  test(refsok(a.get('refs'),s),f'Cite what you inspected for {key}.')
  if typ in ['unknown','not_applicable']:test(not a.get('values'),f'No invented dimensions in {key}.')
  if typ in ['unknown','inferred','measured_later']:gaps=True
  if typ in ['observed','inferred','measured_later']:extra+=1
  if typ=='observed':
   test(any(s.get(u,{}).get('target_supported') is True for u in a.get('refs',[])),'Direct June observation needs dated support for '+key)
  if textok(a.get('detail')):notes.append(a['detail'].strip().casefold())
 test(len(set(notes))==len(notes),'Repeated text across findings. Explain each subject separately.')
 test(extra>0,'An empty investigation cannot pass.')
 if gaps or state in ['limited','uncertain']:test(r.get('follow_up'),'Record unresolved items and what would settle them.')
 for key in ('objects','parts'):
  for part in r.get(key,[]):
   test(okrow(part,'name position description status') and refsok(part.get('refs'),s) and isinstance(part.get('values'),dict),f'Each {key} entry needs name, position, description, status, refs and values.')
   if key=='objects':
    test(re.fullmatch('O-[A-Za-z0-9_-]+',str(part.get('id',''))),'Give object a stable O-... ID.')
    test(isinstance(part.get('also_seen_from'),list) and all(n in M and n!=k for n in part['also_seen_from']),'Check the other sites for object '+str(part.get('id')))
 if k in C:
  for f in C[k]['point_leads']:
   u=r.get('symbol_review',{}).get(f,{})
   test(textok(u.get('result')) and refsok(u.get('refs'),s),'Check marked item '+f)
 if k in M and state in ('present','partial'):
  test(r.get('parts'),'A present building needs its own parts schedule.')
 if k in M and r.get('model_limit') in ('partial_detail','detail_candidate'):
  visual=[v for v in s.values() if v.get('kind') in ('photo','video','plan') and textok(v.get('visual_check'))]
  test(bool(visual),'Detailed work needs an inspected elevation image, plan or video.')
  if r.get('model_limit')=='detail_candidate':
   test(len({v['location'] for v in visual})>=2 and any(str(v.get('date',''))[:4] in ['2003','2004','2005','2006','2007'] for v in visual),'For a detailed proposal, require independent views and period coverage.')
   for key in ['street_or_primary_face','opposite_face','left_return','right_return','entrances_thresholds_steps_rails','roof_heights_form_and_equipment','ground_slope_drains_retaining_edges']:
    test(r.get('findings',{}).get(key,{}).get('state') not in ('unknown',None,''),'Downgrade incomplete detail for '+key)
 test(len(r.get('validation',[]))>=1,'Record an independent visual or spatial comparison.')
 for v in r.get('validation',[]):
  test(okrow(v,'test result limitation') and refsok(v.get('refs'),s) and len(set(v['refs']))>=2,'Validation needs a test, result, limitation and at least two sources.')
 return errors
def checked(k,r):
 try:return problems(k,r)
 except (AttributeError,KeyError,TypeError,ValueError) as e:return ['Incorrect field shape. '+str(e)]
def ledger():
 states={};rs={};review={};copies={};issues=[]
 for k in order:
  f=recordfile(k);stamp=W/'submitted'/(k+'.json');hold=W/'parked'/(k+'.json')
  if not f.exists():
   states[k]='open'
   if stamp.exists():issues.append('Missing submitted record '+k)
   continue
  try:
   r=load(f);token=digest(r);rs[k]=r;states[k]='started'
   if hold.exists() and load(hold)['hash']==token:states[k]='parked'
   elif stamp.exists():
    if token==load(stamp)['hash']:
     errors=checked(k,r)
     if errors:states[k]='recheck';issues.append(k+' '+errors[0])
     else:
      states[k]='filed';review[k]=r['decision']
      h=digest(r['findings'])
      if h in copies:issues.append(f'{k} duplicates all findings for {copies[h]}')
      copies[h]=k
    else:states[k]='recheck'
  except Exception as e:states[k]='recheck';issues.append(f'{k} {e}')
 for k,d in review.items():
  if d=='duplicate':
   if not any(review.get(j) in ['present','partial','trace'] for j in rs[k]['linked_ids']):issues.append(k+' needs a resolved physical record for the duplicate.')
  if d=='excluded' and any(v.get('decision')=='duplicate' and k in v.get('linked_ids',[]) for v in rs.values() if isinstance(v,dict)):issues.append(k+' is an excluded target of a duplicate.')
 canonical={}
 for k in review:
  for obj in rs[k]['objects']:
   key=obj['id']
   if key in canonical:issues.append(key+' has two owners. Resolve '+k+' and '+canonical[key])
   else:canonical[key]=k
   for other in obj['also_seen_from']:
    if other in review and key not in rs[other].get('shared_object_refs',[]):issues.append(f'{other} must cross-reference {key} from {k}.')
 for k in review:
  for key in rs[k].get('shared_object_refs',[]):
   if key not in canonical or k not in next(q for q in rs[canonical[key]]['objects'] if q['id']==key)['also_seen_from']:issues.append(k+' needs a reciprocal object link to '+str(key))
 return states,rs,review,issues
def report(k,r):
 s=[f'# {k} · {label(k)}',r['summary'],'## June 2005',r['decision']+' · '+r.get('model_limit','area review'),r['reason']+' ['+', '.join(r['decision_sources'])+']','Related IDs  '+', '.join(r['linked_ids'])]
 for title,keys in [('Findings',r['findings']),('Map symbols',r.get('symbol_review',{}))]:
  if not keys:continue
  s.append('## '+title)
  for name,row in keys.items():
   s.append('### '+name.replace('_',' ').capitalize()+'  ·  '+row.get('state',''))
   s.append((row.get('detail') or row.get('result'))+' ['+', '.join(row['refs'])+']')
   if row.get('values'):s.append('~~~json\n'+json.dumps(row['values'],ensure_ascii=False,indent=2)+'\n~~~')
 for name in ['parts','objects','shared_object_refs','validation','conflicts','follow_up']:
  if not r.get(name):continue
  s.append('## '+name.replace('_',' ').capitalize())
  for a in r[name]:
   if isinstance(a,str):s.append('- '+a)
   else:
    if 'name' in a:s.append('### '+a['name'])
    s.append('\n'.join('- **'+u.replace('_',' ')+'**  '+(v if isinstance(v,str) else json.dumps(v,ensure_ascii=False)) for u,v in a.items() if u!='name'))
 s.append('## Sources')
 for num,a in r['sources'].items():
  s.append('### '+num+' · '+a['date'])
  s.append(a['location']+'  \n'+a['pinpoint']+'  \n'+a['observation']+'  \n'+a.get('visual_check','')+'  \n'+a['june_use'])
 s.append('## Search log')
 for key,rows in r['searches'].items():
  s.append('### '+key.replace('_',' '))
  for row in rows:s.append(row['where']+'  \n'+row['query']+'  \n'+row['outcome'])
 save(R/k/'report.md','\n\n'.join(s)+'\n')
def tableout(file,header,rows):
 import io
 stream=io.StringIO();w=csv.writer(stream);w.writerow(header);w.writerows(rows);save(file,stream.getvalue())
def nextjob(states):
 return next((k for stage in [('started','recheck'),('open',)] for k in order if states[k] in stage),None)
def refresh(final=False,build_map=True):
 states,rs,review,issues=ledger();todo=nextjob(states)
 result=dict(target='2005-06',next=todo,structure_states=dict(Counter(states[k] for k in M)),area_states=dict(Counter(states[k] for k in C)),structure_decisions=dict(Counter(v for k,v in review.items() if k in M)),area_decisions=dict(Counter(v for k,v in review.items() if k in C)),registered_discoveries=len(N),issues=issues)
 tableout(A/'queue.csv',['order','id','locator','zone','cell','upstream_action','state','decision','model_limit','brief','record'],[[i,k,label(k),group(k),M[k]['cell'] if k in M else k,M[k]['action'] if k in M else 'sweep',states[k],review.get(k,''),rs[k].get('model_limit','') if k in review else '',f'briefs/{k}.md',f'records/{k}/record.json'] for i,k in enumerate(order,1)])
 tableout(A/'open-questions.csv',['id','topic','note'],[[k,'parked',load(W/'parked'/(k+'.json'))['reason']] for k,v in states.items() if v=='parked']+[[k,tag,note] for k in review for tag in ['follow_up','conflicts'] for note in rs[k][tag]])
 save(A/'filed.jsonl',''.join(json.dumps(rs[k],ensure_ascii=False)+'\n' for k in review))
 put(A/'objects.json',[dict(o,owner=k) for k in review for o in rs[k]['objects']])
 put(A/'status.json',result)
 if build_map and (ROOT/'tools/map_template.html').exists():
  from tools.navigator import render,build_basemap
  if not (ROOT/'tools/tiles.json').is_file():build_basemap()
  render(A,M,C,B,H,states,review,order)
 print(json.dumps(result,ensure_ascii=False,indent=2)[:1550])
 if final:
  if len(review)<len(order) or issues:stop('Incomplete inventory. Resolve outstanding reviews and issues before claiming coverage.')
  print('All ledger entries filed. Check remaining unknowns, source quality and geometry independently.')
 return result
def main():
 cli=argparse.ArgumentParser(description=__doc__);subs=cli.add_subparsers(dest='cmd',required=True)
 for name in ['next','status','audit','refresh']:subs.add_parser(name)
 for name in ['open','check','finish','park','add','retry']:
  q=subs.add_parser(name);q.add_argument('id',type=str.upper)
  if name=='open':q.add_argument('--margin',type=int)
  if name=='park':q.add_argument('reason')
  if name=='add':
   q.add_argument('e',type=float);q.add_argument('n',type=float);q.add_argument('label');q.add_argument('why')
 q=subs.add_parser('find');q.add_argument('query')
 args=cli.parse_args();cmd=args.cmd
 if cmd=='find':
  for k in order:
   if args.query.casefold() in (' '.join([k,label(k),group(k)])).casefold():print(k,label(k),group(k))
  return
 if cmd in ['audit','refresh','status']:return refresh(cmd=='audit',cmd!='status')
 if cmd=='next':
  states=ledger()[0];k=nextjob(states)
  if k:open_case(k)
  else:refresh();print('Review parked items and conflicts. Run audit before finishing.')
  return
 k=args.id;validate_key(k)
 if cmd=='open':open_case(k,args.margin);return
 if cmd=='add':
  nid=new(k,args.e,args.n,args.label,args.why)
  print('Run python kunda.py refresh to update totals and the map.');return
 if not recordfile(k).exists():stop('Open the case first.')
 r=load(recordfile(k))
 hold=W/'parked'/(k+'.json')
 if cmd=='park':
  if len(args.reason.strip())<20:stop('Document the actual obstacle and a concrete next search.')
  put(hold,dict(hash=digest(r),reason=args.reason));refresh();return
 if cmd=='retry':
  if hold.exists():hold.unlink()
  open_case(k);return
 errors=checked(k,r)
 if errors:stop('\n'.join(errors[:12])+'\n'+f'{len(errors)} checks still open.')
 if cmd=='check':print('Record structure passed. Check historical claims separately.');return
 if cmd=='finish':
  for stamp in (W/'submitted').glob('*.json'):
   if stamp.stem!=k and load(stamp).get('findings')==digest(r['findings']):stop('Same findings as '+stamp.stem+'. Research separately.')
  report(k,r)
  put(W/'submitted'/(k+'.json'),{'hash':digest(r),'findings':digest(r['findings'])})
  if hold.exists():hold.unlink()
  refresh()
if __name__=='__main__':main()
