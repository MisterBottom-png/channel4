import {seal,unseal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {random} from './controls.mjs'
const [src,dest]=process.argv.slice(2)
const {rows,code}=unseal(src)
const results={}
for(const row of rows){
 const g=random(Number(row.id.split('-')[0])*713+32)
 const dt=.42+g()*.147
 const start=.72+.5*g(),late=start+48*dt
 const actual=row.links.filter(l=>l.support>=.58)
 const hits=actual.filter(l=>Math.abs((l.start-l.prior)-(late-start))<dt*1.6&&l.start>=late-1.6&&l.start<=late+9)
 const stats=results[row.variant]??={}
 const m=stats[row.set]??={n:0,hits:0,links:0,correctShift:0}
 m.n++
 m.hits+=Number(hits.length!==0)
 m.links+=actual.length
 m.correctShift+=Number(hits.some(l=>l.shift===(row.set==='revoice'?5:0)))
}
for(const [v,a] of Object.entries(results))console.log(v,Object.entries(a).map(([k,r])=>k+' '+r.hits+'/'+r.n+' '+r.correctShift+'s '+r.links+'l').join(' ; '))
seal(dest,{results,code,predictions:sha(file(src))})
