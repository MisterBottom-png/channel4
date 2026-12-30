/** Prepare blind frontend observations from an existing, authorized local
 * library. No label loader, recognition checkpoints, or network access.
 * The scratch directory is private. Never distribute the tensors. */
import {readFileSync as file,readdirSync as ls,mkdirSync,writeFileSync as save} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {serialize} from 'node:v8'
import {run} from '../../../src/music/pass.ts'
import {positionedInput} from '../../../src/music/spatial.ts'
import {harmonicField} from '../../../src/music/field.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {features} from '../../../src/music/features.ts'
import {streamSteps} from '../../../src/music/streams.ts'
import {voices} from '../../../src/music/voices.ts'
import {prominence} from '../../../src/music/prominence.ts'
import {colorSteps} from '../../../src/music/color.ts'
import {localHits} from '../../../src/music/hits.ts'
import {transientInputs,classify} from '../../../src/music/transients.ts'
import {seal,sha} from './inputs.mjs'
const [library,dest,mode,limit]=process.argv.slice(2)
const code=Object.fromEntries(['spatial','peaks','features','field','streams','bridges','voices','prominence','color',
   'tiles','hits','transients','hit-model'].map(k=>[k,sha(file('src/music/'+k+'.ts'))]))
const rows=[]
mkdirSync(dest,{recursive:true})
const take=x=>x.filter((_,i)=>!(i%4))
function read(path){
 if(path.endsWith('.wav')){
   // These local diagnostic transfers are mono 44.1 kHz PCM. Resample
   // locally, retaining the zero of the original audio, never the first note.
   let audio
   try{audio=execFileSync('ffmpeg',['-nostdin','-v','error','-i',path,'-ar','48000','-ac','1','-f','f32le','pipe:1'],
      {maxBuffer:768*1024*1024})}catch(e){throw Error('Local conversion failed '+e.code)}
   const a=new Float32Array(audio.buffer,audio.byteOffset,audio.byteLength/4)
   return {a,b:a,raw:sha(file(path))}
 }
 const buf=file(path)
 const x=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
 const a=new Float32Array(x.length/2),b=a.slice()
 for(let i=0;i<a.length;i++){a[i]=x[i*2];b[i]=x[i*2+1]}
 return {a,b,raw:sha(buf)}
}
function test(id,path){
 const {a,b,raw}=read(path)
 const start=performance.now()
 const {pcm,air}=run(positionedInput(a,b))
 const rate=12000,frames=Math.ceil(pcm.length/480)
 const field=harmonicField(frames,rate,air.pan,true),bank=peakBank(frames,rate,2048,field.observe)
 const f=features(pcm,rate,bank),p=bank.finish(),t1=performance.now()
 const {lead,rival,bass}=voices(p)
 const strands=run(streamSteps(field.data,p.tone)),t2=performance.now()
 const primary=prominence(strands,lead,rival)
 const input=run(colorSteps(field.data,p,strands)),t3=performance.now()
 const attacks=transientInputs(pcm,rate,air)
 const heard=localHits(attacks,f.duration),control=classify(attacks,f.duration)
 const data=serialize({frames,input,legacy:[take(f.register)],old:[lead.pitch,bass.pitch,rival.pitch],
   slots:strands.map(x=>x.pitch),confidence:strands.map(x=>x.confidence),
   lead:primary.lead.pitch,direction:primary.lead.direction,prior:lead.direction,
   simple:take(f.contour),active:p.maximum,tones:p.tone,role:primary.role,
   reports:[control,heard].map(events=>['impact','strike','tick'].map(k=>events.filter(e=>e.kind===k).length))})
 const bytes=sha(data)
 save(join(dest,id+'.obs'),data,{mode:0o600,flag:'wx'})
 const end=performance.now()
 rows.push({id,raw,pcm:sha(pcm),bytes,frames,seconds:f.duration,ms:[t1-start,t2-t1,t3-t2,end-t3]})
 console.log(id,frames,Math.round(end-start))
}
const ext=['net','pd','stlouis'].includes(mode)?'.f32':'.wav'
const base=join(library,mode,ext==='.f32'?'pcm':'waves')
for(const x of ls(base).filter(x=>x.endsWith(ext)).sort().slice(0,Number(limit)||undefined)){
 test(x.slice(0,-4),join(base,x))
}
const converter=ext==='.f32'?'Web Audio archived stereo 48 kHz':
 execFileSync('ffmpeg',['-version'],{encoding:'utf8'}).split('\n')[0]
seal(join(dest,'index.json'),{mode,rate:25,rows,code,source:sha(file(new URL(import.meta.url))),converter})
