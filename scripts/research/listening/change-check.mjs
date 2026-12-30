import {observations} from './ride-input.mjs'
import {changes,local} from '../../../src/music/changes.ts'
import {structure} from '../../../src/music/structure.ts'
import {quantile} from './metrics.mjs'
import {seal} from './inputs.mjs'
const [root,dest,...filter]=process.argv.slice(2)
const reports=[]
for(const {expressive:f,c,p,m,timing,listening,id,set} of observations(root,filter)){
 const d=changes(f,p,m,timing,listening.layers,listening.rests)
 const {sections}=structure(f,c,p,m,false,timing)
 const keys=['texture','rhythm','activity','pitch','harmonic','novelty','line','current','drive','arrival','quiet','ramp','gain']
 const all=Object.fromEntries(keys.map(k=>[k,[.1,.5,.9,.98].map(q=>quantile(d[k],q))]))
 const launches=sections.filter(s=>s.launch).map(({start:t})=>[t,...['texture','rhythm','activity','arrival','gain','drive','current','line'].map(k=>local(d[k],t))])
 const possible=Array.from(d.arrival,(v,i)=>v>.57&&v>=(d.arrival[i-1]??0)&&v>(d.arrival[i+1]??0)?i/5:-1).filter(t=>t>=0)
 const pool=['bar','pulse','time'].map(k=>d.pools.filter(a=>a.clock===k).length)
 console.log(id,sections.length,pool,'arrival',possible.map(t=>t.toFixed(1)).join(','),'lifts',launches.map(a=>a.slice(0,6).map(x=>x.toFixed(2)).join(' ')).join(' | '))
 reports.push({id,set,all,launches,possible,pool})
}
seal(dest,reports)
