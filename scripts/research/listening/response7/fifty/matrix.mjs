/** Dev-only replay aid, outside inference. One row per T6 candidate.
 * No PCM and no annotations, only the explicitly selected columns. Check
 * frames, field summaries, scores, signal and call digests before reuse.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync as file,writeFileSync as put} from 'node:fs'
import {sha,seal,unseal} from '../../inputs.mjs'
import {fields} from '../../quiet/fields.ts'
import {patches} from '../../ghost/patch.ts'
import {lowPitch} from '../../triple/low-pitch.ts'
import {collectInput} from '../../../../../src/music/tiles.ts'
import {sourceBank,design,scene} from '../scenes.mjs'
import {cachePath,openPacket,compress} from '../cache.mjs'
import {fingerprint,t6} from '../signal.mjs'
import {archive} from './observation.ts'
import {check} from '../screen.mjs'
const stamp=()=>check(['cache.mjs','scenes.mjs','fifty/matrix.mjs','fifty/observation.ts'])
export function spec(root,models,out){
   const code=stamp()
   const selected=new Set([...Array.from({length:19},(_,i)=>361+i),...Array.from({length:315},(_,i)=>681+i)])
   assert(models.length>0)
   const digests={}
   for(const name of models){
      const o=unseal(join(root,name+'.json'))
      assert.equal(o.baseline,fingerprint)
      assert.equal(sha(Buffer.from(o.data,'base64')),o.digest)
      digests[name]=o.digest
      for(const j of o.columns)selected.add(j)
   }
   const columns=[...selected].sort((a,b)=>a-b)
   const row={columns,digests,code,fingerprint,fold:'validation'}
   mkdirSync(out,{mode:0o700,recursive:true})
   seal(join(out,'layout.json'),row)
   console.log(columns.length,'columns')
}
export function layout(out){
   const v=unseal(join(out,'layout.json'))
   assert.deepEqual(v.code,stamp())
   assert.equal(v.fingerprint,fingerprint)
   assert.equal(v.fold,'validation')
   return {columns:v.columns,signature:sha(file(join(out,'layout.json')))}
}
export function take(out,id,setup){
   const dst=join(out,'set-'+id)
   const info=unseal(dst+'.json')
   assert.equal(info.id,id)
   assert.equal(info.signature,setup.signature)
   const b=file(dst+'.f32')
   assert.equal(sha(b),info.digest)
   assert.equal(b.length,4*setup.columns.length*info.n)
   const matrix=new Float32Array(b.buffer,b.byteOffset,b.length/4)
   let pos=0
   function next(a){
      const offset=pos
      pos+=a.signal.frames.length*setup.columns.length
      assert(pos<=matrix.length)
      return {...a,reader(){
         const f=new Float32Array(996)
         return i=>{
            const start=i*setup.columns.length+offset
            for(let j=0;j<setup.columns.length;j++)f[setup.columns[j]]=matrix[start+j]
            return f
         }
      }}
   }
   return {next,finish:()=>assert.equal(pos,matrix.length)}
}
export function generate(lab,root,out,begin,end){
   assert(+begin>=0&&+end<=192&&+begin<+end)
   const setup=layout(out),stock=sourceBank(lab,'validation')
   const {columns,signature}=setup
   for(let id=+begin;id<+end;id++){
      const dst=join(out,'set-'+id)
      if(existsSync(dst+'.json.seal')){take(out,id,setup);continue}
      const start=performance.now(),used=process.cpuUsage()
      const d=design('validation',id)
      const {b,files}=openPacket(cachePath(root,d))
      assert.deepEqual(b.d,d)
      const s=scene(stock,d)
      const matrix=new Float32Array(columns.length*b.row.proposals)
      let at=0
      for(const [mask,o] of files.entries()){
         const {x}=s.render(mask)
         assert.equal(sha(x),o.digest)
         const {pcm,air}=collectInput(x)
         const list=fields(pcm,12000,air)
         const a=archive(t6,columns,list,pcm.length/12000,()=>patches(x),lowPitch(pcm))
         const m=compress(a)
         for(const name of ['check','events','n'])assert.equal(m[name],o[name])
         const row=a.reader()
         for(let i=0;i<list.length;i++){
            const f=row(i)
            for(const column of columns)matrix[at++]=f[column]
         }
      }
      assert.equal(at,matrix.length)
      assert(matrix.every(Number.isFinite))
      const q=process.cpuUsage(used)
      const meta={id,signature,n:b.row.proposals,digest:sha(matrix),cpu:(q.user+q.system)/1e3,ms:performance.now()-start}
      put(dst+'.f32',matrix,{flag:'wx',mode:0o600})
      seal(dst+'.json',meta)
      console.log(id,meta.n,Math.round(meta.cpu),Math.round(meta.ms))
   }
   assert.deepEqual(setup,layout(out))
}
if(import.meta.main){
   const [key,...args]=process.argv.slice(2)
   if(key==='spec')spec(args[0],args.slice(2),args[1])
   else if(key==='generate')generate(...args)
   else throw Error('Expected spec or generate')
}
