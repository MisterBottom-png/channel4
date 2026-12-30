import {localWaves,timed,protect} from './synchronous.ts'
import {candidates,decide} from './low-witness.ts'
import {study} from './study.mjs'
const modes=['one','wide','cross','doubled','strict','pitched']
export const suite={
   files:['low-witness.ts','synchronous.ts','synchronous-run.mjs'],
   methods:['original','nearest','short','within',...modes,'combined','strictly','nullCheck'],
   views(s){
      const f=localWaves(s)
      const u=candidates(s)
      const nearest=timed(s,f)
      const v=Object.fromEntries(modes.map(m=>[m,protect(s,decide(s,u,m))]))
      return {original:timed(s,f,'same'),nearest,short:timed(s,f,'short'),within:timed(s,f,'within'),...v,
             combined:protect(s,nearest.concat(v.doubled)),strictly:protect(s,nearest.concat(v.strict)),
             nullCheck:protect(s,nearest.concat(v.pitched))}
   }
}
if(import.meta.main)study(...process.argv.slice(2),suite)
