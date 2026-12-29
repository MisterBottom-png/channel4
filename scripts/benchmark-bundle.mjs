import {build} from 'vite'
import {readFileSync as file,mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
export function digest(data){return createHash('sha256').update(data).digest('hex')}
const previous=()=>JSON.parse(gunzipSync(file('tests/baseline.json.gz')))
export function frozen(){
  const baseline=previous()
  const records=file('tests/pipeline.sha256','utf8').trim().split('\n')
  for(const line of records){
    const [sum,path]=line.trim().split(/\s+/)
    if(!/^src\/(music\/)?[a-zA-Z.-]+\.ts$/.test(path)||digest(baseline[path])!==sum)throw Error('Invalid baseline '+path)
  }
  if(Object.keys(baseline).length!==records.length)throw Error('Invalid baseline file count')
  return baseline
}
/** Use a temporary, hash-checked copy of the preceding production code to
 * run exactly the same measurement harness. Never rewrite the game tree. */
export async function bundle(baseline=false,ablation=false,entry='scripts/benchmark-entry.ts'){
  if(!/^scripts\/(?:[a-z-]+\/)*[a-z-]+\.ts$/.test(entry))throw Error('Use an entry in scripts/')
  let dir
  try{
    if(baseline){
      const src=frozen()
      dir=mkdtempSync(join(tmpdir(),'sundrift-release-'))
      for(const [name,body] of Object.entries({...src,[entry]:file(entry,'utf8')})){
        const path=join(dir,name)
        mkdirSync(dirname(path),{recursive:true})
        writeFileSync(path,body)
      }
      entry=join(dir,entry)
    }
    // Research ablations alone may substitute an independently trained
    // network. The regular benchmark has no substitutions.
    const resolve=ablation?{alias:[{find:'./music/inference.ts',replacement:join(process.cwd(),'scripts/research/evidence.ts')}]}:undefined
    const result=await build({logLevel:'error',resolve,build:{write:false,lib:{entry,formats:['es']}}})
    return (Array.isArray(result)?result:[result]).flatMap(b=>b.output).find(x=>x.isEntry).code
  }finally{if(dir)rmSync(dir,{recursive:true,force:true})}
}
