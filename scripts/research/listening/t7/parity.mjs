/** Front-end parity: NumPy training view against the shipped lens. usage: parity.mjs FEAT PYTHON [whole|song|mean] */
import {readFileSync as file,openSync,readSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {fileURLToPath as local} from 'node:url'
import {bands,planes,WHOLE,REACH} from './lens.ts'
const [feat,python,how='mean']=process.argv.slice(2),meta=JSON.parse(file(feat+'/mix-dev-0-0.json','utf8'));let at=0,worst=0,sum=0,count=0
for(const m of meta.slice(0,4)){
 const b=Buffer.alloc(m.samples*2),fd=openSync(feat+'/mix-dev-0-0.i16');readSync(fd,b,0,b.length,at*2);at+=m.samples
 const v=new Int16Array(b.buffer,b.byteOffset,m.samples),x=Float32Array.from(v,q=>q/32767),it=bands(x,x);let r;do r=it.next();while(!r.done)
 const p=planes(r.value.n,r.value.mag,{whole:0,song:WHOLE,mean:REACH}[how]).x
 const raw=run(python,['-I','-c',`import sys,numpy as np;sys.path.insert(0,sys.argv[1]);import lens
x=np.fromfile(sys.argv[2],'<i2',${m.samples},offset=${(at-m.samples)*2}).astype('f4')/32767
sys.stdout.buffer.write(lens.planes(lens.bands(x),sys.argv[3]).astype('<f4').tobytes())`,local(new URL('train',import.meta.url)),feat+'/mix-dev-0-0.i16',how],{maxBuffer:1e9})
 const q=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),flat=p instanceof Float32Array?p:Float32Array.from(p.flat(2))
 if(q.length!==flat.length)throw Error(`shape ${q.length} ${flat.length}`)
 for(let i=0;i<q.length;i++){const d=Math.abs(q[i]-flat[i]);worst=Math.max(worst,d);sum+=d;count++}
}
console.log({worst,mean:sum/count,count})
