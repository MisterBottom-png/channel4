/** Single pre-transfer decision. Covers every local TS, JS and Python
 * source in the study, upstream code reached by local static imports
 * and the protocol. It never includes tests' audio or predictions. */
import {strict as assert} from 'node:assert'
import {join,relative,dirname,resolve} from 'node:path'
import {readFileSync as file,readdirSync as ls,existsSync,writeFileSync as put} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {unseal,seal,sha} from '../../inputs.mjs'
import {fixed} from '../../triple/lock6.mjs'
import {release as decode} from './transfer.ts'
const here=fileURLToPath(new URL('.',import.meta.url))
const output=join(here,'TRANSFER7.json')
const fileModel=join(here,'candidate.json')
const sources=join(here,'sources.json')
const root=resolve(here,'../../../../..')
const hash=path=>sha(file(path))

export function snapshot(){
   const inspected=new Map()
   function visit(path){
      const name=relative(root,path)
      assert(!name.startsWith('..'))
      if(inspected.has(name))return
      inspected.set(name,hash(path))
      if(!/\.(?:mjs|js|ts)$/.test(path))return
      const code=file(path,'utf8')
      for(const match of code.matchAll(/(?:from\s*|import\s*(?:\(\s*)?)['"](\.[^'"]+\.(?:ts|mjs|js|json))['"]/g)){
         const file=resolve(dirname(path),match[1])
         if(existsSync(file))visit(file)
      }
   }
   for(const name of ls(resolve(here,'..'),{recursive:true})){
      if(/\.(?:py|ts|mjs)$/.test(name))visit(resolve(here,'..',name))
   }
   for(const name of ['../reserved-sources.json','../PROTOCOL.md','../EVALUATION.md','../../soundbank.py',
                       '../../timbre_eval.py','../../quiet/stock.py','../../triple/DECISION6.json',
                       '../../triple/candidate.json','../../triple/PROTOCOL.md','TRANSFER.md',
                       '../../../../../reports/listening-3.4/response7/fifty/DECISION.md']){
      visit(resolve(here,name))
   }
   return Object.fromEntries([...inspected.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0))
}
export function locked(){
   const spec=unseal(output),t6=fixed()
   assert.equal(spec.baseline,t6.spec.digest)
   assert.equal(spec.t6,t6.lock)
   assert.equal(spec.role,'evaluation-only')
   assert.equal(spec.code,hash(sources))
   for(const [name,digest] of Object.entries(JSON.parse(file(sources))))assert.equal(hash(join(root,name)),digest,name)
   const digest=hash(fileModel),raw=file(fileModel)
   assert.equal(spec.sha,digest)
   assert.equal(spec.bytes,raw.length)
   const model=JSON.parse(raw),d=decode(model)
   assert.deepEqual(raw,Buffer.from(JSON.stringify(model)+'\n'))
   assert.equal(d.size,spec.bytes)
   assert.equal(d.bytes,spec.packed)
   assert.deepEqual(d.t6.cuts,t6.spec.cuts)
   assert.equal(spec.meta.digest,digest)
   return {spec,model,lock:hash(output),t6:t6.data.wire}
}
function register(path,name,repeat){
   assert(!existsSync(fileModel)&&!existsSync(output)&&!existsSync(sources))
   const t6=fixed()
   const m=unseal(join(path,name+'.json'))
   const b=Buffer.from(JSON.stringify(m)+'\n')
   const meta=unseal(join(path,name+'-meta.json'))
   const d=decode(m)
   assert.equal(meta.digest,sha(b))
   assert.equal(meta.bytes,d.size)
   assert.equal(meta.baseline,t6.spec.digest)
   assert.deepEqual(m,unseal(join(repeat,name+'.json')))
   assert.deepEqual(d.t6.cuts,t6.spec.cuts)
   const files=snapshot()
   put(sources,JSON.stringify(files,null,2)+'\n',{flag:'wx'})
   put(fileModel,b,{flag:'wx'})
   seal(output,{role:'evaluation-only',name,meta,sha:sha(b),bytes:b.length,packed:d.bytes,code:hash(sources),
          baseline:t6.spec.digest,t6:t6.lock,repeat:hash(join(repeat,name+'.json'))})
   const decision=locked()
   console.log(name,d.size,decision.spec.sha,decision.lock,Object.keys(files).length)
}
if(import.meta.main){
   const [mode,...args]=process.argv.slice(2)
   if(mode==='freeze')register(...args)
   else if(mode==='check')console.log(locked().lock)
   else if(mode==='source-check')console.log(Object.keys(snapshot()).length)
   else throw Error('Expected freeze, check or source-check')
}
