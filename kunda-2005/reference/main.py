from swing import *
out.mkdir(exist_ok=True)
building();stairs();ground();site_details();tuft();extras();courtyard();swing()
save(work/'full.glb')
save(out/'Mae20-Rear-2005.glb',exclusions=['Four_1','Four_2','Four_3','Four_4','Drying_lines'])
