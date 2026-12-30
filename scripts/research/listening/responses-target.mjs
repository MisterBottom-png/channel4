/** Attach targets only after the new blind input table has been sealed. */
import {generate,subset} from './responses.mjs'
import {kinds} from './bursts.mjs'
import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [src,dest]=process.argv.slice(2),data=unseal(src)
if(!['train','validation'].includes(data.split)||data.rows.map(x=>x.seed).join()!==subset(data.split).join())throw Error('Use train and validation inputs only')
const rows=[]
for(const row of data.rows){
 const {x,events}=generate(row.seed,data.split)
 if(sha(x)!==row.digest)throw Error('Signal mismatch')
 const wide=row.wide.map(([frame,...v])=>[...v,...kinds.map(k=>+events.some(e=>e.kind===k&&Math.abs(e.t-frame/200)<.023))])
 rows.push({seed:row.seed,wide})
}
seal(dest,{fold:data.split,source:sha(file(src)),rows})
