"""Small helpers for writing record.json files. Import from a per-record script."""
import json, urllib.parse
def load(i): return json.load(open(f'records/{i}/record.json'))
def save(i,r): json.dump(r,open(f'records/{i}/record.json','w'),ensure_ascii=False,indent=2)
def ddg(s): return 'https://html.duckduckgo.com/html/?q='+urllib.parse.quote(s)
def F(st,d,refs,v=None): return {"state":st,"detail":d,"refs":refs,"values":v or {}}
def P(i,n,pos,d,st,refs,v=None,c="medium"): return {"id":i,"name":n,"position":pos,"description":d,"status":st,"refs":refs,"values":v or {},"confidence":c}
def O(i,n,pos,d,st,refs,seen=None,c="medium"): return {"id":i,"name":n,"position":pos,"description":d,"status":st,"refs":refs,"values":{},"confidence":c,"also_seen_from":seen or []}
CR="Maa- ja Ruumiamet"
def aerial(i,which,obs,check,use,sup=False,pin=None):
    m={'A05':('2005','Year of the national orthophoto layer. Full leaf and high sun indicate late spring or summer. Capture day not determined.','aerial-2005.png','0.5 m orthophoto crop viewed at 4×'),
       'EARLY':('1993–2000','Date range of the composite layer.','aerial-1993-2000.png','Composite at 1 m'),
       'LATE':('2009','Year of the mosaic layer.','aerial-2009.png','2009 mosaic at 1 m')}[which]
    return {"kind":"aerial","date":m[0],"basis":m[1],"location":f"records/{i}/inputs/{m[2]}","pinpoint":pin or m[3],"credit":CR+", historical orthophotography","visual_check":check,"observation":obs,"june_use":use,"target_supported":sup}
def mapsrc(i,obs,check): return {"kind":"map","date":"2006","basis":"Production year of the basic map sheet given in the brief.","location":f"records/{i}/inputs/index.png","pinpoint":f"Teal outline {i} in the centre of the index image","credit":CR+", Eesti põhikaart","visual_check":check,"observation":obs,"june_use":"Independent outline from a map dated one year after the target.","target_supported":False}
def ehr(i,code,obs): return {"kind":"register","date":"retrieved 2026-12-19","basis":"Live building register record. Field dates are later than 2005 except first use.","location":f"records/{i}/evidence/ehr.json","original_url":f"https://livekluster.ehr.ee/ui/ehr/v1/building/{code}","pinpoint":f"EHR code {code}, API https://livekluster.ehr.ee/api/building/v2/buildingData?ehr_code={code}","credit":"Ehitisregister, "+CR,"observation":obs,"june_use":"Identity, first use and construction type. Technical fields describe the later register state.","target_supported":False}
def foto(i,fid,date,fname,pin,check,obs,use): return {"kind":"photo","date":date,"basis":"Capture date in the Fotoladu file name and index.","location":f"records/{i}/evidence/{fname}","original_url":f"https://fotoladu.maaruum.ee/?foto={fid}","pinpoint":pin,"credit":f"{CR}, kaldaerofoto {fid}","visual_check":check,"observation":obs,"june_use":use,"target_supported":False}
def other(i,date,basis,f,pin,credit,obs,use): return {"kind":"other","date":date,"basis":basis,"location":f"records/{i}/inputs/{f}","pinpoint":pin,"credit":credit,"observation":obs,"june_use":use,"target_supported":False}
def als(i,obs): return other(i,"2009","Survey year in the height record of the brief.","brief.json","height_record",CR+", 2009 laser scanning, project height record",obs,"Nearest height survey to 2005.")
def lod(i,etak,obs): return other(i,"2019 survey, model updated 2021","Dates stated in the file.","later_lod2.json",f"ETAK {etak} faces",CR+", 3D building model from 2019 low-altitude laser scanning",obs,"Later measurement of the shell.")
def wall(i,obs): return other(i,"2019","Survey year stated in the project relief files.","wall_profile_2019.json","stations on each outline edge, levels 1 to 6 m outward",CR+", 2019 laser scanning, processed in the project relief pack",obs,"Later ground levels.")
BLOCKED=[{"where":"https://web.archive.org/web/2016/http://kundamae20.ee/","query":"Archived kundamae20.ee galleries, for background views of this site","outcome":"Connection reset by the network proxy, as on every attempt in this session. Not searched.","refs":[]},{"where":"https://dea.digar.ee/","query":"Newspaper archive reachability","outcome":"HTTP 403 from this session. Newspaper search not carried out.","refs":[]}]
