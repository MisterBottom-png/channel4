"""Generate individual search prompts from the spatial evidence. Never creates a submission."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from kunda import *
from collections import defaultdict
def nearby_photo(z):
 if 'garage' in z:return ['P16669','P22367'] if 'Kasemäe' in z else ['P16689','P16759']
 if 'Harbour' in z:return ['P1025','P322','P319']
 if 'Cement' in z:return ['P1030','P1028','P315','P2577','P1031']
 if 'Pulp' in z:return ['P318']
 if 'Kasemäe' in z:return ['P22366','P16670','P16671','P16672']
 if 'School' in z or 'Western' in z:return ['P316','P16665','P16694','P22368','P16668']
 return []
def specialise(k,b,r):
 ans=[]
 z=r['zone'];kind=r['kind']
 if k=='H0364':ans+=['Recheck reference/examples/H0364/evidence.csv and the photos embedded in reference/out/Mae20-June2005.html. Verify the three frames separately. Search for missing dates, entrances and details outside the previous site rectangle.']
 if k=='H0409':ans+=['Look across the shared lawn at H0364. Start with FIRST-SITE.md. Trace both sides of Mäe 16 and the east–west routes around its ends. Use photographs taken from Mäe 20 as reverse views.']
 if r['action']=='construction':ans+=['Separate June works from later completion. Compare foundations, gantries, roofed parts, cranes, spoil, temporary access and the commissioning date of each component.']
 if r['action']=='composite':ans+=['Trace individually dated wings, courtyards, changes in ridge and floor level, connectors and field or yard entrances.']
 if 'garage' in z or 'garaaž' in str(b['use_now']).casefold():ans+=['Resolve individual boxes and rear rows. Check every door, red/green/grey patches, door numbering, vents, thresholds, roof seams, ruts, grass strips and approach lanes. Treat possible colours as questions.']
 if kind in ['Cellar','Foundation','Open shelter','Ruin','Other structure']:ans+=['Identify the actual surviving extent. Check overhead cover, earth banks, opening direction, voids, broken edges and vegetation across the footprint. A mapped polygon alone does not establish a closed volume.']
 if kind=='Ancillary or industrial':ans+=['Resolve use from the built form. Compare the roof, attached lean-tos, wall or post lines, separate side doors, gates, worn paths and relationship to the main plot. Trace smaller independent objects as new IDs.']
 if 'works' in z or 'mill' in z:ans+=['Check plant history at this exact viewpoint. Distinguish open conveyors, stacks, silos, roofed production halls, rail facilities, yards and gaps. Separate active, disused and partly built elements.']
 if 'Harbour' in z:ans+=['Check June shipping and construction records. Compare quays, open work areas, timber, tanks, warehouses, cranes, travel paths and the water edge. Distinguish mobile or temporary objects.']
 if kind=='Residential or public':ans+=['Resolve residential or public use first. Count bays, stairs, loggias, occupied shopfronts and roof additions from multiple sides. Check each plinth against the local grade.']
 if r['same_locator']:ans+=['The locator is shared. Identify this shape by adjoining roofs and access. Search every neighbouring name but assign observations to the visible object.']
 if k.startswith('L'):ans+=['A later shape is an identity question. Look for an older structure here and for overlap with neighbouring H records before deciding what physically stood here.']
 if b.get('first_use') and b['first_use']>2005:ans+=['Establish whether the later first-use date represents a rebuild, a change of identity or a genuinely empty plot in June.']
 return ans
def val(x):return str(x) if x is not None else 'unresolved'
def binfo(k):
 r=M[k];b=B[k];h=H[k]
 p=[f'# {k} · {r["where"]}',f'June 2005  /  {r["zone"]}  /  {r["cell"]}  /  prepared leads only',f'Run `python kunda.py open {k}`. Inspect the clean 2005 image before opening the marked index. Use the complete protocol in AGENTS.md.']
 p+=['## Identify this particular structure',f'Centroid E {b["e"]}, N {b["n"]} m in EPSG 3301. {b["kind"]}. Locator source {b["locator_source"]}. The locator and later register data are search clues. The original task flag is {b["action"]}.',f'Mapped extent {b["long_m"]} × {b["short_m"]} m, enclosing rectangle. Area {b["area_m2"]} m². Plan year {val(b["epk_year"])}. Aerial screening {b["aerial05"]} on {b["tile"]}. Later overlap {val(b["match_iou"])}.']
 if b['ehr_url']:p+=[f'[EHR {b["ehr"]}]({b["ehr_url"]}) · later name {val(b["name_now"])} · reported first use {val(b["first_use"])} · reported levels {val(b["levels_now"])}.']
 p+=[f'2009 site level {val(h["ground_2009_m"])} m. Upper return p95 {val(h["object_z95_m"])} m. Later height preview {val(h["height_for_preview_m"])} m. 2019 profile stations {val(h["profile_stations_2019"])}. Raised-edge leads {val(h["offsets_to_check_2019"])}. These are comparison data. Check support, systematic bias, canopy and the date of alterations.']
 if r['checks']:p+=['Review flags include '+', '.join(r['checks'])+'.']
 if b['note']:p+=['Previous lead to verify — '+b['note']+'  \nSource keys — '+str(b['refs'] or 'see local records')]
 p+=['## Additional checks for this location','\n'.join('- '+x for x in specialise(k,b,r)) or 'Resolve class, history and access individually.']
 if r['same_locator']:p+=['Other records with this locator include '+', '.join(r['same_locator'])+'.']
 p+=['## Adjacent sites and shared ground','The context search starts at 60 m from the outline. Extend it to include complete yards, shared approaches, boundaries, foreground and views from the next street. Distances below are shortest gaps between the source geometries.']
 if r['neighbours']:p+=['\n'.join(f'- {q} · {label(q)} · {d:.1f} m · approximate bearing {nearest(k,q):.0f}° from the centre of the review box' for q,d in r['neighbours'])]
 else:p+=['No other candidate outline within the initial search distance. Widen the search to the access road, visible skyline and nearby activity.']
 by=defaultdict(list)
 for q,d in r['context']:
  v=F[q];f=v.get('kirjeldus',v.get('feature'))
  by[f].append(f'{q} ({d:.1f} m)')
 if by:p+=['## Mapped leads to inspect','These features come from different map years. A nearby label or symbol can describe a larger area. Check the original before placing any object.','\n'.join(f'- {e} — '+', '.join(u) for e,u in by.items())]
 p+=['## Starting searches','These prompts have not been run. Verify old street names, alternate spellings and Russian transliterations. Search the neighbours and the nearest landmark too.','\n'.join('- '+q for q in queries(k))]
 photos=nearby_photo(r['zone'])
 if photos:p+=['Regional photographs worth testing include '+', '.join(photos)+'. See data/photos/catalogue.json for dates and credits. They may not show this individual building.']
 p+=[f'Write the research into records/{k}/record.json and run `python kunda.py check {k}`. Then run `python kunda.py finish {k}` and continue to the next item.']
 return '\n\n'.join(p)+'\n'
def area(k,c):
 p=[f'# {k} · coverage check',f'The square has {c["area_m2"]:.1f} m² inside the historic boundary. Bbox in EPSG 3301 (west, south, east, north) is {c["bbox"]}.',f'Run `python kunda.py open {k}`. Read the clean 2005 image first. Sweep from NW to NE then SW to SE. Describe shadows, tree cover, yards, paths, unexplained hard edges and any small roofs. Contrast the other years. Inspect the marked plan and map symbols last.','Other candidates touching this square — '+(', '.join(c['touching']) or 'none mapped')+'.','Check all clipped fragments, the margin and every shared edge. Use `python kunda.py add` for newly spotted buildings. Exterior context is retained separately from the municipal inventory. Keep concealed patches marked as limited.']
 if c['point_leads']:p+=['## Inspect these symbols separately','\n'.join('- '+i+' · '+F[i].get('kirjeldus',F[i].get('feature')) for i in c['point_leads'])]
 return '\n\n'.join(p)+'\n'
if __name__=='__main__':
 for k in B:save(ROOT/'briefs'/(k+'.md'),binfo(k))
 for k,c in C.items():save(ROOT/'briefs'/(k+'.md'),area(k,c))
 print(len(B),'individual briefs and',len(C),'area sweeps ready.')
