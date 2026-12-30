/** Training and validation only. Never feed sealed reserve labels to fit. */
import {generate,kinds} from './bursts.mjs'
import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [src,dest]=process.argv.slice(2),data=unseal(src)
if(!['train','validation'].includes(data.split))throw Error('Use training or validation inputs only')
const rows=[]
for(const row of data.rows){
 const {x,events}=generate(row.seed,data.split)
 if(sha(x)!==row.digest)throw Error('Signal mismatch')
 const target=name=>row[name].map(([frame,...v])=>[...v,...kinds.map(k=>+events.some(e=>e.kind===k&&Math.abs(e.t-frame/200)<.023))])
 rows.push({seed:row.seed,wide:target('wide'),basic:target('basic')})
}
seal(dest,{fold:data.split,source:sha(file(src)),rows})
