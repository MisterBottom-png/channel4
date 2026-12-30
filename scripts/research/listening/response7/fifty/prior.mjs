/** Score only the previous training and development features under T6.
 * This producer never reads held-out sources, templates, or any labels. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,mkdirSync,writeFileSync as write,existsSync} from 'node:fs'
import {sha,seal,unseal} from '../../inputs.mjs'
import {BOTTOM} from '../../triple/low-pitch.ts'
import {local} from '../../triple/bands.ts'
import {batch,training,development} from '../../triple/feed.mjs'
import {t6,fingerprint} from '../signal.mjs'
const source=()=>sha(file(new URL(import.meta.url)))
export function run(root,cache,out,keys){
   const code=source()
   mkdirSync(out,{mode:0o700,recursive:true})
   for(const key of keys){
      assert(development.includes(key)||training.includes(key))
      const dst=join(out,key)
      if(existsSync(dst+'.json')){
         const q=unseal(dst+'.json')
         assert.equal(q.fingerprint,fingerprint)
         assert.equal(q.code,code)
         assert.equal(sha(file(dst+'.f64')),q.scores)
         assert.equal(sha(file(dst+'.f32')),q.local)
         continue
      }
      const start=performance.now()
      const b=batch(root,cache,key)
      const prior=unseal(join(root,key+'-low.json'))
      const buf=file(join(cache,key+'.low'))
      assert.equal(prior.source,b.source)
      assert.equal(sha(buf),prior.digest)
      for(const [k,d] of Object.entries(prior.code))assert.equal(sha(file(new URL('../../triple/'+k,import.meta.url))),d)
      const low=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
      assert.equal(low.length,BOTTOM*b.count)
      const scores=new Float64Array(b.count*3)
      const context=new Float32Array(b.count*19)
      let n=0
      for(const {list,row,read} of b.cases()){
         assert.equal(n,row.offset*3)
         let pos=row.offset
         const view=(frame,f,at)=>{
            assert.equal(frame,list[pos-row.offset].frame)
            f.set(low.subarray(pos*BOTTOM,++pos*BOTTOM),at)
         }
         t6.infer(list,row.duration,read,s=>{scores.set(s,n);n+=3},view)
         assert.equal(pos,row.offset+row.n)
         const u=local(list,scores.subarray(3*row.offset,n))
         for(let j=0;j<list.length;j++){
            const start=(row.offset+j)*19
            u(j,context.subarray(start,start+19))
         }
      }
      assert.equal(n,scores.length)
      assert(scores.every(x=>Number.isFinite(x)&&x>=0&&x<=1))
      assert(context.every(x=>Number.isFinite(x)&&Math.abs(x)<=1))
      if(development.includes(key)){
         const saved=file(join(cache,'resultFinal-allOverlaps-'+key+'.tsobs'))
         assert.equal(sha(scores),sha(saved))
      }
      assert.equal(source(),code)
      for(const [ext,data] of [['.f64',scores],['.f32',context]])write(dst+ext,data,{flag:'wx',mode:0o600})
      const record={name:key,fold:b.fold,n:b.count,source:b.source,code,fingerprint,local:sha(context),scores:sha(scores)}
      seal(dst+'.json',record)
      console.log(key,b.count,record.scores.slice(0,12),Math.round(performance.now()-start))
   }
}
if(import.meta.main){
   const [root,cache,out,...keys]=process.argv.slice(2)
   run(root,cache,out,keys.length?keys:[...development,...training])
}
