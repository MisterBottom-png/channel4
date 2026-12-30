import {decide,observations} from './rival.ts'
import {study} from './study.mjs'
export const suite={
   files:['rival-run.mjs','rival.ts','matched.ts'],
   methods:['direct','subtract','basic','independent','loose','open','conservative','reference','near','isolated'],
   views(signal){
      const o=observations(signal,true,true)
      const apply=mode=>decide(signal,o.iterative,mode)
      return {direct:decide(signal,o.direct,'conservative'),subtract:decide(signal,o.residual,'conservative'),
         basic:apply('basic'),independent:apply('independent'),loose:apply('loose'),open:apply('open'),
         conservative:apply('conservative'),reference:apply('reference'),near:apply('near'),
         isolated:decide(signal,o.iterative,'conservative',true)}
   }
}
if(import.meta.main)study(...process.argv.slice(2),suite)
