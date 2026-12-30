/** Public release utilities. Validate the decision and record full numerators.
 * All percentages are fractions of the recorded denominators before rounding.
 * No recording names, feature matrices or input signals go into any report.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {sha,unseal} from '../inputs.mjs'
import {fixed} from '../triple/lock6.mjs'

export const [root,out]=process.argv.slice(2)
export const {spec,lock}=fixed()
export const dir=join(out,'scores')
mkdirSync(dir,{recursive:true})
export const take=k=>unseal(join(root,k+'.json'))
export const hash=k=>sha(file(join(root,k+'.json')))
export function frozen(k){
  if (Object.hasOwn(spec.checks,k))assert.equal(hash(k),spec.checks[k])
  const v=take(k)
  assert.equal(v.lock,Object.hasOwn(spec.checks,k)?spec.lock:lock)
  return v
}
export const pct=(q,dec=2)=>Number.isFinite(q)?(q*100).toFixed(dec)+'%':'—'
export const num=(q,dec=2)=>Number.isFinite(q)?q.toFixed(dec):'—'
export const fraction=(a,b)=>b?a+'/'+b+' · '+pct(a/b):'—'
export const plus=x=>x>0?'+'+x:String(x)
export const pp=x=>Number.isFinite(x)?plus(Number((x*100).toFixed(2)))+' pp':'—'
export const sum=(arr,key=x=>x)=>arr.reduce((s,t)=>s+key(t),0)
export const labels=['Kick','Snare','Cymbal']
export const flat=[0,1,2],windows=[50,25]
export const rows=()=>({body:[],text(s){this.body.push(s,'')},table(t,data){
  const line=v=>'| '+v.join(' | ')+' |'
  this.body.push(line(t),line(t.map((_,j)=>j?'---:':'---')))
  for(const row of data){assert.equal(row.length,t.length);this.body.push(line(row))}
  this.body.push('')
},write(name){const str=this.body.join('\n')
  assert(!/NaN|undefined|Infinity|\bnull\b/.test(str),name)
  assert(!str.includes('/workspace/'))
  save(join(out,name+'.md'),str)
}})
export const zip=(name,x)=>{
   const s=JSON.stringify(x)+'\n'
   assert(!/\/workspace\/|codex-remote-attachments|file:\/\//.test(s))
   save(join(dir,name+'.json.gz'),gzipSync(s,{level:9}))
}
export function csv(name,values){
  const m=values[0].length
  assert(new Set(values[0]).size===m,name+' duplicate header')
  const token=x=>{
    if (typeof x==='number')assert(Number.isFinite(x),name)
    assert(x!==undefined,name+' undefined value')
    const s=String(x??'')
    assert(!/NaN|Infinity|undefined|\/workspace\/|file:\/\/|^\s*[=@]/.test(s),name+' invalid value')
    return /[,"\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
  }
  assert(values.every(r=>r.length===m),name+' wrong width')
  const s=values.map(r=>r.map(token).join(',')).join('\n')+'\n'
  save(join(dir,name+'.csv'),s)
  console.log(name,values.length-1,sha(s))
}
export function metrics(hits,calls,ref){
  const f=ref?2*hits/(calls+ref):null
  return {hits,calls,ref,fp:calls-hits,miss:ref-hits,p:calls?hits/calls:null,r:ref?hits/ref:null,f}
}
export const lines=m=>[m.ref,m.calls,m.hits,m.miss,m.fp,pct(m.p),pct(m.r),pct(m.f)]
export const columns=['ref','detected','tp','miss','fp','precision_pct','recall_pct','f1_pct']
export const pooled=(a,k=3)=>{
   const v=a.map(q=>k===3?q.body.total:q.body.per[k])
   return metrics(sum(v,t=>t.hits),sum(v,t=>t.detected),sum(v,t=>t.reference))
}
export function both(sets,tol){
  const r=Object.values(sets).map(q=>(q.out??q.details)[tol])
  return {r,total:pooled(r),per:flat.map(k=>pooled(r,k))}
}
export function triples(values){
  assert(values.length)
  return Object.fromEntries(Object.keys(values[0]).map(k=>[k,Array.isArray(values[0][k])?
     flat.map(j=>sum(values,r=>r[k][j])):sum(values,r=>r[k])]))
}
export const addHeader=['n','k','k_pct','s','s_pct','c','c_pct','min_pct','all','all_pct','same','same_pct','all_controlled','all_controlled_pct',
   'no_extras','no_extras_pct',...['clean','absent_fp'].flatMap(a=>['k','s','c'].flatMap(k=>[a+'_'+k,a+'_'+k+'_pct']))]
export function additions(t){
  const n=t.groups,counts=k=>[k,pct(k/n)]
  return [n,...t.matched.flatMap(counts),pct(Math.min(...t.matched)/n),...['complete','same','causal','pure'].flatMap(k=>counts(t[k])),...t.clean.flatMap(counts),...t.hallucination.flatMap(counts)]
}
export function rates(a,b){return [pct(a),pct(b),pp(b-a)]}
