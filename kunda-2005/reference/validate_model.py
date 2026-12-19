"""Specific invariants for the Mäe 20 reference release. Separate test for changed designs."""
import csv,struct,json,math,hashlib
from pathlib import Path
w=Path('work')
b=Path('out/Mae20-Rear-2005.glb').read_bytes()
magic,version,size,n,kind=struct.unpack_from('<4sIII4s',b)
assert magic==b'glTF' and version==2 and size==len(b) and kind==b'JSON'
g=json.loads(b[20:20+n])
nodes={node['name']:node for node in g['nodes']}
required={'Structure','Roof','Terrain','Swing_frame','Rug_frame_W','Rug_frame_E'}|{side+'_'+str(i) for side in ['North','South'] for i in range(1,5)}
assert not (required-nodes.keys()) and not any(k.startswith(('Four_','Drying_lines','Later_ramp')) for k in nodes)
rec=json.loads(Path('model.json').read_text())
swing=json.loads((w/'swing.json').read_text())
assert not swing['seat_in_mesh']
a,bm=swing['beam_endpoints_x_absoluteY_z_m']
assert abs(math.dist(a,bm)-swing['span_between_legs_m'])<1e-6
assert abs(swing['average_beam_height_above_ground_m']-2.377)<.002
assert len(rec['building']['roof_features'])==22
st=json.loads((w/'steps.json').read_text())
assert len(st)==8
for i,it in enumerate(st):
 assert it['model_risers']==(3 if i<4 else 7)
 assert abs(it['model_rise_m']*it['model_risers']+it['foot_elevation_m']-it['landing_elevation_m'])<.001
 assert abs(abs(it['bottom_edge_z_m']-it['top_edge_z_m'])-it['tread_depth_m']*(it['model_risers']-1))<.001
r=list(csv.DictReader(open('analysis/swing-returns.csv')))
assert sum(f['survey']=='2019' for f in r)==16 and len(r)==27
assert len(list(csv.DictReader(open('data/balconies.csv'))))==30
print('Mäe 20 reference checks passed.',len(nodes),'nodes.')
print('Bytes identical to original release:',hashlib.sha256(b).hexdigest()==rec['sha256_glb'])
