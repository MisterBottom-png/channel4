import sys, json
sys.path.insert(0, '/home/user/channel4/kunda-lost-buildings/tools')
from wms import fetch
BBOX = (640500, 6595500, 646500, 6601700)
jobs = [("ajalooline", l, 1.0, "jpg") for l in
        ["of2025asulad", "of2022aero", "of2021asulad", "of2019asulad", "of2014asulad", "of2012aero", "of2016mets", "of2020aero", "of2024mets", "of2008aero"]]
jobs += [("ajalooline", "pk_vr2009", 1.0, "png"), ("ajalooline", "pk_trykk", 2.0, "jpg"), ("fotokaart", "EESTIFOTO", 1.0, "jpg")]
for svc, layer, res, ext in jobs:
    try:
        im = fetch(svc, layer, BBOX, res, "png" if ext == "png" else "jpeg")
        out = "maps/%s.%s" % (layer, ext)
        if ext == "jpg":
            im.convert("RGB").save(out, quality=90)
        else:
            im.save(out)
        print("ok", layer, im.size, flush=True)
    except Exception as e:
        print("FAIL", layer, repr(e)[:200], flush=True)
