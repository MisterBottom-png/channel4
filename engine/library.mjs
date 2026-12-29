/** Cache logits for the six packaged songs only. Analysis / decisions always
 * run in the current production worker. No tempo, labels or courses cached. */
import {readFileSync as file,writeFileSync as save,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {instantiate,sliceAudio,windows,frameCount,merge} from '../src/music/beat-model.ts'
import {mono48k} from '../src/music/input.ts'
const toBytes=p=>new Uint8Array(file(p)).buffer
const hash=p=>createHash('sha256').update(file(p)).digest('hex')
const weights=new Uint8Array(Buffer.concat(['a','b'].map(n=>file('engine/small0-'+n+'.bin')))).buffer, wasm=toBytes('engine/beat.wasm'),filter=toBytes('engine/filter.bin')
const predict=instantiate({wasm,weights,filter})
const entries=[]
const items=[]
const sources=['engine/beat.wasm','engine/small0-a.bin','engine/small0-b.bin','engine/filter.bin','src/music/mel.ts','src/music/beat-model.ts','src/music/input.ts']
let index=0
for(const f of readdirSync('assets').filter(x=>x.endsWith('.mp3')).sort()){
  const key=f.slice(0,-4), path=join('assets',f)
  const pcm=new Float32Array(toBytes(join(process.argv[2]||'research/pcm',key+'.f32')))
  const a=new Float32Array(pcm.length/2),b=a.slice()
  for(let i=0;i<a.length;i++){a[i]=pcm[2*i];b[i]=pcm[2*i+1]}
  const mono=mono48k(a,b)
  const {length}=frameCount(mono.length)
  const {beat,bar}=merge(length,windows(length).map(t=>predict(sliceAudio(mono,t))))
  if(!beat.every(Number.isFinite)||!bar.every(Number.isFinite))throw Error(key)
  entries.push({name:f,bytes:file(path).length,sha256:hash(path),index,length})
  items.push(Buffer.from(beat.buffer),Buffer.from(bar.buffer))
  index+=length*2
  console.log(key,length)
}
save('engine/library.bin',Buffer.concat(items))
save('engine/library.json',JSON.stringify({entries,
  engine:Object.fromEntries(sources.map(p=>[p,hash(p)])),hash:hash('engine/library.bin')},null,2)+'\n')
