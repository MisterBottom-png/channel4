import os,json,subprocess,sys
from pathlib import Path
root,output=(Path(t).resolve() for t in sys.argv[1:3])
os.chdir(root/'edit')
def title(t,x,y,size,c='ffffff',font='outfit',cond=None):
 s=f"drawtext=fontfile={font}.ttf:text='{t}':x={x}:y={y}:fontsize={size}:fontcolor=0x{c}"
 if cond:s+=":enable='"+cond+"'"
 return s
def box(x,y,w,h,c):return f"drawbox=x={x}:y={y}:w={w}:h={h}:color=0x{c}:t=fill"
def make(i,name,tag,color):
 base=json.loads(Path('../'+name+'/timing.json').read_text())
 data=json.loads(Path('../'+name+'/inputs.json').read_text())
 start=base['from'];dur=base['duration']
 commands=data['inputs']+[dict(at=start+dur,hold=False)]
 bars=[]
 for l,r in zip(commands,commands[1:]):
  a=max(0,l['at']-start);b=min(dur,r['at']-start)
  if l['hold'] and a<b: bars.append((a,b))
 layout=["scale=1280:720:out_range=tv,format=yuv420p,setsar=1,pad=1280:824:0:104:0x0e1127"]
 layout.extend([title(tag,34,32,39,color,'saira'),title(str(len(bars))+' presses',226,38,28),box(526,44,716,16,'363958')])
 for sec in range(10):
  x=526+round(716*sec/dur)
  layout.append(box(x,36,2,32,'535574'))
 for a,b in bars:
  layout.append(box(526+round(716*a/dur),44,max(4,round(716*(b-a)/dur)),16,color))
 # Count every button edge in the ribbon, including taps shorter than a frame.
 # Read the caption directly from the captured simulation state.
 assert len(data['telemetry'])==270 and base['from']==10 and dur==9 and base['fps']==30
 visible=[v['hold'] for v in data['telemetry']]
 edges=[n for n,(prev,now) in enumerate(zip([False]+visible,visible+[False])) if now!=prev]
 exp='+'.join(f'between(n,{a},{b-1})' for a,b in zip(edges[::2],edges[1::2])) or '0'
 layout.extend([title('GLIDE',407,40,25,'abb2d6',cond=f'not({exp})'),title('DIVE',418,40,25,color,cond=exp)])
 layout.append("drawtext=fontfile=outfit.ttf:text=' ':x=526+716*t/9:y=35:fontsize=14:box=1:boxborderw=2:boxcolor=white:boxw=4:boxh=35")
 return f'[{i}:v]'+','.join(layout)+f'[s{i}]'
v=';'.join([make(0,'earlier','BEFORE','ffa7cb'),make(1,'surf-0','AFTER','77f6ed')])
v+=';[s0][s1]vstack=2,pad=1280:1744:0:96:0x191934,'+title('SUNDRIFT',34,25,48,'ffce83','saira')+','+title('Afterglow',345,34,32)+','+title('Recorded dive inputs   /   10 – 19 s','w-tw-36',36,27,'d9dafa')+'[out]'
cmd=['ffmpeg','-hide_banner','-v','error','-y','-filter_complex_threads','2']
for name in ['earlier','surf-0']:cmd+=['-threads','2','-framerate','30','-i','../'+name+'/frame%05d.jpg']
cmd+=['-f','f32le','-ar','48000','-ac','2','-i','../surf-0/sound.f32','-filter_complex',v,'-map','[out]','-map','2:a','-af','afade=t=in:st=0:d=0.07,afade=t=out:st=8.78:d=0.2','-c:v','libx264','-threads','3','-crf','18','-preset','fast','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-t','9','-movflags','+faststart',str(output)]
subprocess.run(cmd,check=True)
