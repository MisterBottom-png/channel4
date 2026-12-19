"""Prepare a survey square for viewing: python gprep.py GID OUTDIR
Writes GID-a05.png (2005 at 4x), GID-el.png (earlier | 2009), prints members, clip and px-to-map rule."""
import sys, json
from PIL import Image
g,S=sys.argv[1],sys.argv[2].rstrip('/')+'/'
R=f'records/{g}/inputs/'
b=json.load(open(R+'brief.json')); s=b['survey_square']
print('bbox',s['bbox'],'area',round(s.get('area_m2',0)))
print('members',s['members']); print('touching',s['touching']); print('point_leads',s['point_leads'],'symbols',b.get('map_symbol_leads'),'discoveries',[d.get('id') for d in b.get('discoveries_nearby',[])])
c=s['clip']
for ring in ([c['coordinates'][0]] if c['type']=='Polygon' else [q[0] for q in c['coordinates']]):
    print('clip',[[round(x),round(y)] for x,y in ring])
import os
for x in (json.load(open(R+'touching_shapes.json')) if os.path.exists(R+'touching_shapes.json') else []):
    print(' ',x['id'],x.get('kind'),'|',x.get('addr_now'),'|',x.get('name_now'),'|',x.get('first_use'),x.get('long_m'),'x',x.get('short_m'),'@',round(x['e']),round(x['n']),'ehr',x.get('ehr'))
a=Image.open(R+'aerial-2005.png').convert('RGB')
W=s['bbox'][0]-(a.width/2-200)/2; N=s['bbox'][3]+(a.height/2-200)/2
print(f'4x image: E = {W} + px/8, N = {N} - py/8')
a.resize((a.width*4,a.height*4),Image.LANCZOS).save(S+g+'-a05.png')
e=Image.open(R+'aerial-1993-2000.png').convert('RGB'); l=Image.open(R+'aerial-2009.png').convert('RGB')
z=Image.new('RGB',(1640,816),'white'); z.paste(e.resize((816,816),Image.LANCZOS),(0,0)); z.paste(l.resize((816,816),Image.LANCZOS),(824,0)); z.save(S+g+'-el.png')
