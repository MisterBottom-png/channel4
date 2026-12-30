/** Extra instrument experiment on isolated and compound calibration.
 * B is a masked instrument-only block. Pool within a fold. The A data
 * for glottal controls are identical in both experiments. */
import {readFileSync as file,mkdirSync,symlinkSync,writeFileSync as save} from 'node:fs'
import {join,resolve} from 'node:path'
import {seal,unseal,sha} from './inputs.mjs'
import {strict as assert} from 'node:assert'
const [root,out]=process.argv.slice(2)
for(const split of ['train','validation']){
 const target=join(out,'timbre-B-'+split)
 mkdirSync(target,{recursive:true})
 symlinkSync(resolve(root,'timbre-A-'+split),join(out,'timbre-A-'+split),'dir')
 const head=['B','C'].map(k=>{
   const dir=join(root,'timbre-'+k+'-'+split)
   const input=unseal(join(dir,'input.json')),labels=unseal(join(dir,'labels.json'))
   assert.equal(labels.source,sha(file(join(dir,'input.json'))))
   assert.ok(labels.bank&&labels.split===split&&input.split===split&&input.frames===112)
   return {dir,input,labels}
 })
 const rect=(table,key)=>{
   const name=head[0][table][key].name
   const raw=Buffer.concat(head.map(r=>{
     const x=file(join(r.dir,name+'.bin'))
     assert.equal(sha(x),r[table][key].sha)
     return x
   }))
   save(join(target,name+'.bin'),raw,{mode:0o600,flag:'wx'})
   return {name,bytes:raw.byteLength,sha:sha(raw)}
 }
 const meta={code:sha(file(new URL(import.meta.url))),inputs:head.map(s=>s.labels.source),split,frames:112,count:head[0].input.count+head[1].input.count,bank:true,features:184}
 seal(join(target,'input.json'),{...meta,rows:head.flatMap(h=>h.input.rows),data:rect('input','data')})
 seal(join(target,'labels.json'),{...meta,rows:head.flatMap(h=>h.labels.rows),source:sha(file(join(target,'input.json'))),
    labels:rect('labels','labels'),power:rect('labels','power')})
 console.log(split,meta.count)
}
