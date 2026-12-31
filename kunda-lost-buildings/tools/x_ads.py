"""Geocode Kunda addresses with the public In-ADS gazetteer. python3 ads.py "Jaama tn 18" "Jõe tn 2" ..."""
import sys, json, urllib.parse, subprocess
for a in sys.argv[1:]:
    q=urllib.parse.quote("Kunda linn, "+a if not a.startswith("!") else a[1:])
    url="https://inaadress.maaamet.ee/inaadress/gazetteer?address="+q+"&results=3&features=EHITISHOONE,KATASTRIYKSUS"
    try:
        r=subprocess.run(["curl","-s","-m","20",url],capture_output=True,text=True).stdout
        j=json.loads(r)
        ad=j.get("addresses") or []
        if not ad: print(a,"| none"); continue
        for x in ad[:2]:
            print(a,"|",x.get("ipikkaadress") or x.get("pikkaadress"),"|",x.get("viitepunkt_x"),x.get("viitepunkt_y"),"|",x.get("liikVal"),"|",x.get("primary"))
    except Exception as e:
        print(a,"| ERR",e,r[:200] if 'r' in dir() else '')
