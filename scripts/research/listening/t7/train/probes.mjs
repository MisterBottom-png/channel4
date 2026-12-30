/** Unlimited *training-range* seeds for the parametric families.
 * The published generators only accept their registered seeds. Copy each
 * source, drop only that membership check, and draw new seeds from 9e5 up.
 * Wider "held" ranges remain exclusive to the reserve panels.
 * usage: probes.mjs OUT shard shards fold(train|dev) */
import {readFileSync as file,writeFileSync as save,mkdirSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {partials} from '../../percussion/partials.mjs'
const [out,shard,shards,fold='train',scale='1']=process.argv.slice(2),here=join(dirname(fileURLToPath(import.meta.url)),'../..')
const tmp=join(out,'src-'+shard);mkdirSync(tmp,{recursive:true})
function open(name,check){
 let s=file(join(here,name),'utf8')
 assert(s.includes(check));s=s.replace(check,'')
 s=s.replace(/from '\.\/(controls|bursts|responses)\.mjs'/g,(_,n)=>`from '${pathToFileURL(join(here,n+'.mjs')).href}'`)
 save(join(tmp,name),s);return import(pathToFileURL(join(tmp,name)).href)
}
const bursts=await import(pathToFileURL(join(here,'bursts.mjs')).href)
const broad=await open('responses.mjs',"if(!subset(split).includes(seed))throw Error('Incorrect fold')")
const noise=await open('nuisance.mjs',"if(!seeds(split).includes(seed))throw Error('Incorrect split')")
// Development repeats the published validation ranges with new seeds.
const split=fold==='train'?'train':'validation',base=fold==='train'?900000:700000,amount=(fold==='train'?1:.2)*scale
const plan=[]
for(const [name,n] of [['first',900],['broad',900],['noise',640],['rung',560]])for(let i=0;i<n*amount;i++)plan.push([name,base+100000*(['first','broad','noise','rung'].indexOf(name))/10+i])
const rows=[],parts=[];let at=0
for(const [i,[name,seed]] of plan.entries()){
 if(i%shards!=shard)continue
 const r=name==='first'?bursts.generate(seed,split):name==='broad'?broad.generate(seed,split):name==='noise'?noise.make(seed,split):seed%2?bursts.generate(seed,split):broad.generate(seed,split)
 const x=r.x
 if(name==='rung'){if(seed%5===0){x.fill(0);r.events.length=0};partials(x,seed,!!(seed%3))}
 const y=Int16Array.from(x,v=>Math.round(32000*Math.max(-1,Math.min(1,v/1.5))))
 rows.push({set:name,seed,at,n:y.length,truth:r.events.map(e=>[bursts.kinds.indexOf(e.kind),e.t])})
 parts.push(Buffer.from(y.buffer));at+=y.length
}
save(join(out,`probes-${fold}-${shard}.i16`),Buffer.concat(parts))
save(join(out,`probes-${fold}-${shard}.json`),JSON.stringify(rows))
