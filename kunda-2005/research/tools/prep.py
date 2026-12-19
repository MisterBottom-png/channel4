"""Gather the standard non-visual inputs for one building ID and print a compact digest.
Usage: python research/tools/prep.py ID [sheet_dir]
Writes records/ID/evidence/ehr.json and any annual reports found. Makes a viewing sheet of the three aerials."""
import sys,json,re,os,subprocess,statistics as st,collections,urllib.parse,requests
from PIL import Image
k=sys.argv[1];out=sys.argv[2] if len(sys.argv)>2 else '.'
R=f'records/{k}';os.makedirs(R+'/evidence',exist_ok=True)
b=json.load(open(R+'/inputs/brief.json'));br=b['building_record'];h=b.get('height_record') or {}
print('BRIEF',{x:br.get(x) for x in ['locator','kind','e','n','long_m','short_m','area_m2','axis_deg','epk_year','match_iou','ehr','etak','name_now','first_use','levels_now','use_now']})
print('HEIGHT',{x:h.get(x) for x in ['ground_2009_m','object_z95_m','object_h95_m','lod_ground_m','lod_top_m','lod_height_m','edge_relief_m','returns_2009']})
print('NEAR',[(n.get('id'),n.get('locator'),n.get('gap_m') or n.get('distance_m')) for n in (b.get('nearby_candidates') or [])][:12])
print('FRAMES',json.load(open(R+'/inputs/frames.json')).get('bbox_EPSG3301_W_S_E_N'))
ehr=br.get('ehr')
if ehr:
    try:
        d=requests.get(f'https://livekluster.ehr.ee/api/building/v2/buildingData?ehr_code={ehr}',timeout=40).json()['ehitis']
        json.dump(d,open(R+'/evidence/ehr.json','w'),ensure_ascii=False)
        a=d['ehitiseAndmed'];p=d.get('ehitisePohiandmed') or {}
        print('EHR',a.get('nimetus'),'|',a.get('esmaneKasutus'),'|',a.get('kaosIdTxt'),'|',a.get('seisundTxt'),'|',a.get('taisaadress'))
        print('EHR main',{x:v for x,v in p.items() if v not in (None,'','0') and x in ['maxKorrusteArv','mahtBruto','tubadeArv','koetavPind','ehitisalunePind','suletud_netopind','lift','korgus','pikkus','laius','sygavus']})
        for g in (d.get('ehitiseKujud') or {}).get('ruumikuju',[])[:2]:print('EHR poly',g.get('pindala'),g['geometry']['coordinates'][0][:10])
        print('EHR tech',[(t['klNimetus'],t['nimetus']) for t in (d.get('ehitiseTehnilisedNaitajad') or {}).get('tehnilineNaitaja',[])])
    except Exception as e:print('EHR failed',e)
try:
    w=json.load(open(R+'/inputs/wall_profile_2019.json'))['profiles'];by=collections.defaultdict(list)
    for q in w:by[q[0]].append(q)
    for e,ps in by.items():
        o=[]
        for i,lab in [(6,'1m'),(8,'2m'),(16,'6m')]:
            v=[q[i] for q in ps if q[i] is not None];o.append((lab,len(v),round(st.median(v),2) if v else None))
        print('WALL edge',e,len(ps),'out',(ps[0][4],ps[0][5]),o)
except Exception as e:print('WALL none',e)
loc=br.get('locator') or ''
m=re.match(r'(.+?) tn (\S+)',loc)
if m:
    try:
        r=requests.get('https://ariregister.rik.ee/est/api/autocomplete?q='+urllib.parse.quote(f'Kunda linn, {loc}'),timeout=30).json()
        for c in r.get('data',[]):
            print('ASSOC',c['reg_code'],c['name'],c.get('historical_names'))
            pg=requests.get(f"https://ariregister.rik.ee/est/company/{c['reg_code']}",timeout=40).text
            ids=sorted(set(re.findall(r'/file/(\d+)"',pg)))
            for i in ids:
                f=f"{R}/evidence/ar-{c['reg_code']}-{i}.pdf"
                if not os.path.exists(f):
                    x=requests.get(f"https://ariregister.rik.ee/est/company/{c['reg_code']}/file/{i}",timeout=60).content
                    if x[:4]!=b'%PDF':continue
                    open(f,'wb').write(x)
                t=subprocess.run(['pdftotext','-layout',f,'-'],capture_output=True,text=True).stdout
                y=re.search(r'aruandeaasta algus: *\d\d\.\d\d\.(\d{4})',t)
                i0=t.find('egevusaruanne',300);seg=t[i0:i0+2600] if i0>0 else ''
                seg=re.split(r'Raamatupidamise aastaaruanne\s*\n\s*Bilanss',seg)[0]
                hits=[l.strip() for l in seg.splitlines() if re.search(r'renov|remon|vaheta|soojust|fassaad|katus|rõdu|akn|uks|parkla|asfalt|värvi|vuuk|trepp|varikatus|paigald|ehit|mänguväljak|haljast|piirde',l,re.I)]
                print('  AR',y.group(1) if y else '?',i,' || '.join(hits)[:900])
    except Exception as e:print('ASSOC failed',e)
a=Image.open(R+'/inputs/aerial-2005.png').convert('RGB');kx=max(1,1700//a.width)
a.resize((a.width*kx,a.height*kx),Image.LANCZOS).save(f'{out}/{k}-a05.png')
try:
    e=Image.open(R+'/inputs/aerial-1993-2000.png').convert('RGB');l=Image.open(R+'/inputs/aerial-2009.png').convert('RGB')
    kk=max(1,850//e.width);s=Image.new('RGB',(e.width*kk*2+10,e.height*kk),'white')
    s.paste(e.resize((e.width*kk,e.height*kk),Image.LANCZOS),(0,0));s.paste(l.resize((e.width*kk,e.height*kk),Image.LANCZOS),(e.width*kk+10,0));s.save(f'{out}/{k}-el.png')
except Exception as ex:print('comparison crops missing',ex)
print('SHEETS',a.size,kx)
