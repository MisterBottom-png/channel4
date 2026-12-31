/** Exported file against the training network on real development audio.
 * usage: parity-net.mjs MODEL FEAT PYTHON ROOT RUN */
import {readFileSync as file} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {fileURLToPath as local} from 'node:url'
import {load} from './detector.ts'
import {choose} from './net.ts'
const [model,feat,python,root,name]=process.argv.slice(2),bytes=new Uint8Array(file(model)),t7=load(bytes)
let worst=0,events=0,same=true,time=0,seconds=0
const wave=new Int16Array(new Uint8Array(file(feat+'/mix-dev-0-1.i16')).buffer),meta=JSON.parse(file(feat+'/mix-dev-0-1.json','utf8'));let at=0
for(const m of meta.slice(0,5)){
 const v=wave.subarray(at,at+m.samples),x=Float32Array.from(v,q=>q/32767),from=at;at+=m.samples
 const raw=run(python,['-I','-c',`import sys,numpy as np;sys.path.insert(0,sys.argv[1]);import lens,torch;from choose import restore;from events import pick
torch.set_num_threads(1)
x=np.fromfile(sys.argv[2],'<i2',${m.samples},offset=${from*2}).astype('f4')/32767
net,A=restore(sys.argv[3],sys.argv[4])
with torch.no_grad():sys.stdout.buffer.write(net(torch.from_numpy(lens.planes(lens.bands(x),A.get('pack','pack')[5:] or 'mean'))[None])[0].numpy().astype('<f4').tobytes())`,local(new URL('train',import.meta.url)),feat+'/mix-dev-0-1.i16',root,name],{maxBuffer:1e9})
 const q=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))
 const t0=performance.now(),a=t7.hear(x);time+=performance.now()-t0;seconds+=m.samples/48000
 if(q.length!==a.length)throw Error('shape')
 for(let i=0;i<q.length;i++)worst=Math.max(worst,Math.abs(q[i]-a[i]))
 const e=t7.detect(x),e2=t7.detect(x);events+=e.length;same&&=JSON.stringify(e)===JSON.stringify(e2)
}
// Every single damaged byte must be refused.
let refused=0
for(let i=0;i<bytes.length;i++){const b=bytes.slice();b[i]^=1<<(i%8);try{load(b)}catch{refused++}}
console.log({bytes:bytes.length,weights:t7.weights,cuts:t7.cuts,worstLogit:worst,events,repeatable:same,realtime:+(seconds*1000/time).toFixed(1),refused:`${refused}/${bytes.length}`})
