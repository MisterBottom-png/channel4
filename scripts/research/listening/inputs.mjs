/** Shared adapters for the already prepared Web Audio PCM. This file never opens labels. */
import {readFileSync as file,readdirSync as ls,writeFileSync as save} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
export const bytes=p=>new Uint8Array(file(p)).buffer
export const sha=b=>createHash('sha256').update(b).digest('hex')
export const moduleAt=(root,name)=>import(pathToFileURL(resolve(root,name)).href)
export const project=root=>['assets','tests/fixtures','tests/recordings','tests/holdout'].flatMap(dir=>ls(join(root,dir)).filter(x=>x.endsWith('.mp3')).sort().map(f=>({id:f.slice(0,-4),file:join(root,dir,f),set:dir.split('/').pop()})))
export async function samples(root,dir,{id,file:source}){
  const {timingTag,keptFrames}=await moduleAt(root,'src/music/mp3.ts')
  const pcm=new Float32Array(bytes(join(dir,id+'.f32')))
  const tag=source?timingTag(file(source)):undefined
  const {skip,count}=keptFrames(tag,pcm.length/2,48000)??{skip:0,count:pcm.length/2}
  const a=new Float32Array(count),b=new Float32Array(count)
  for(let i=0;i<count;i++){a[i]=pcm[2*(i+skip)];b[i]=pcm[2*(i+skip)+1]}
  return {a,b,count,skip,pcmSHA256:sha(pcm)}
}
export function netFiles(root,fp32){
  const bin=name=>bytes(join(root,'engine',name))
  const weights=fp32?bytes(fp32):new Uint8Array(Buffer.concat(['a','b'].map(p=>file(join(root,'engine','small0-'+p+'.bin'))))).buffer
  return {weights,wasm:bin('beat.wasm'),filter:bin('filter.bin')}
}
export function seal(path,data){
  const raw=JSON.stringify(data)+'\n'
  save(path,raw,{flag:'wx',mode:0o600})
  save(path+'.seal',sha(raw)+'\n',{flag:'wx',mode:0o600})
}
export function unseal(path){
  const raw=file(path)
  if(sha(raw)!==file(path+'.seal','utf8').trim())throw Error('Prediction integrity check failed')
  return JSON.parse(raw)
}
