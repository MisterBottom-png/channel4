import sys, os, json
sys.path.insert(0, '/home/user/channel4/kunda-lost-buildings/tools')
from wms import fetch
BBOX = (640500, 6595500, 646500, 6601700)
JOBS = [
 # service, layer, res, ext
 ("ajalooline","kk1940",1.0,"png"),
 ("ajalooline","nltopo_c63_10T",1.0,"png"),
 ("ajalooline","nltopo_o42_10T",1.0,"png"),
 ("ajalooline","lehman",1.0,"png"),
 ("ajalooline","pohi_mvr",1.0,"png"),
 ("ajalooline","yheverstakaart",2.0,"jpg"),
 ("ajalooline","kaheverstakaart",3.0,"jpg"),
 ("ajalooline","ew_25T",2.0,"jpg"),
 ("ajalooline","ew_50T",2.0,"jpg"),
 ("ajalooline","nltopo_vanem_25T",2.0,"jpg"),
 ("ajalooline","nltopo_keskmine_25T",2.0,"jpg"),
 ("ajalooline","nltopo_uuem_25T",2.0,"jpg"),
 ("ajalooline","nltopo_c63_25T_vanem",2.0,"jpg"),
 ("ajalooline","nltopo_c63_25T_uuem",2.0,"jpg"),
 ("ajalooline","nltopo_vanem_50T",4.0,"jpg"),
 ("ajalooline","nltopo_keskmine_50T",4.0,"jpg"),
 ("ajalooline","nltopo_uuem_50T",4.0,"jpg"),
 ("ajalooline","Halduspiir_raster",4.0,"jpg"),
 ("ajalooline","of1993-2000_10k",1.0,"jpg"),
 ("ajalooline","of1994-2000_2k",1.0,"jpg"),
 ("ajalooline","of2002",1.0,"jpg"),
 ("ajalooline","of2005",1.0,"jpg"),
 ("ajalooline","of2009aero",1.0,"jpg"),
 ("ajalooline","of2013aero",1.0,"jpg"),
 ("ajalooline","of2018aero",1.0,"jpg"),
 ("ajalooline","of2021aero",1.0,"jpg"),
 ("ajalooline","of2025aero",1.0,"jpg"),
 ("ajalooline","reljeef2012",1.0,"jpg"),
 ("ajalooline","reljeef2015",1.0,"jpg"),
 ("ajalooline","reljeef2018",1.0,"jpg"),
 ("ajalooline","reljeef2020",1.0,"jpg"),
 ("ajalooline","nDSM_2014",1.0,"png"),
 ("ajalooline","nDSM_2020",1.0,"png"),
 ("alus","pohi_vr2",1.0,"png"),
]
meta = {"bbox": BBOX, "layers": {}}
for service, layer, res, ext in JOBS:
    out = f"{layer}.{ext}"
    if os.path.exists(out):
        print("have", out, flush=True); meta["layers"][layer] = {"res": res, "file": out}; continue
    try:
        img = fetch(service, layer, BBOX, res, fmt="png" if ext == "png" else "jpeg")
        img.save(out, quality=92)
        meta["layers"][layer] = {"res": res, "file": out}
        print("ok", out, img.size, flush=True)
    except Exception as e:
        print("FAIL", layer, e, flush=True)
json.dump(meta, open("meta.json", "w"), indent=1)
