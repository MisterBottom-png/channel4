import {decide,observations} from './rival.ts'
import {study} from './study.mjs'
export const suite={
   files:['paired-run.mjs','paired.ts','rival.ts','matched.ts'],
   methods:['upperDirect','upperSubtract','upperIterate','agreed','onlySnare','onlyCymbal'],
   views(signal){
      const o=observations(signal,false,true)
      const apply=rows=>decide(signal,rows,'near').filter(x=>x.k!==0)
      const upperDirect=apply(o.direct)
      const upperSubtract=apply(o.residual)
      const upperIterate=apply(o.iterative)
      const matches=x=>upperDirect.some(v=>v.k===x.k&&Math.abs(signal.frames[x.i]-signal.frames[v.i])<=1)
      return {upperDirect,upperSubtract,upperIterate,agreed:upperIterate.filter(matches),
       onlySnare:upperIterate.filter(x=>x.k===1),onlyCymbal:upperIterate.filter(x=>x.k===2)}
   }
}
if(import.meta.main)study(...process.argv.slice(2),suite)
