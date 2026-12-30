/** Measure what changes when one new strike is added to an otherwise
 * identical scene. The full reference and full prediction are matched
 * first, so a preceding cymbal cannot also earn a new contact. */
import {strict as assert} from 'node:assert'
import {align} from './capacity.mjs'
import {summary} from '../quiet/measures.mjs'
import {pair} from '../metrics.mjs'

const index=[0,1,2],zero=()=>[0,0,0]
const group=()=>({n:0,correct:0,already:0,rescued:0,invoked:zero(),lost:zero(),extra:zero(),removed:zero()})
export function factorial(tags,calls,tol){
 assert.equal(tags.length,calls.length)
 assert.equal(tags.length%8,0)
 const effects={},rows=[]
 const triple={groups:0,possible:zero(),matched:zero(),clean:zero(),hallucination:zero(),complete:0,same:0,pure:0,causal:0}
 for(let i=0;i<tags.length;i+=8){
    const first=tags[i],added=first.added
    const details=tags.slice(i,i+8).map((tag,j)=>{
       assert.equal(tag.mask,j)
       assert.equal(tag.seed,first.seed)
       assert.equal(tag.digest,first.digest)
       assert.deepEqual(tag.added,added)
       const hits=align(tag.truth,calls[i+j],tol)
       const target=hits.map(({found,ref},k)=>found.get(ref.indexOf(added[k].time)))
       return {hits,target}
    })
    triple.groups++
    const full=details[7],good=full.target.every(t=>t!==undefined)
    const row={found:full.target.map(t=>t==null?0:1),back:zero(),true:zero(),all:+good,
       shared:+(good&&new Set(full.target).size===1),pure:+(good&&full.hits.every(h=>!h.wrong.length))}
    triple.complete+=row.all;triple.same+=row.shared;triple.pure+=row.pure
    for(const k of index){
       const time=added[k].time
       for(let mask=0;mask<8;mask++){
          if(mask&(1<<k))continue
          const a=details[mask],b=details[mask|(1<<k)]
          const active=+(b.target[k]!=null),was=+a.hits[k].wrong.some(t=>Math.abs(t-time)<=tol+1e-7)
          const adds=active*(1-was)
          const jump=index.map(l=>{
             const before=a.hits[l].wrong,after=b.hits[l].wrong
             const retained=pair(before,after,tol).matches.length
             return [after.length-retained,before.length-retained]
          })
          const full=(mask|(1<<k))===7
          if(full){
             triple.possible[k]++
             triple.matched[k]+=active;triple.clean[k]+=adds;triple.hallucination[k]+=was
             row.back[k]=was;row.true[k]=adds
          }
          const names=['all','from-'+mask,'carry-'+first.carry,'kit-'+first.kit,
             'texture-'+first.main,'source-'+added[k].source,first.sync===0?'exact':'spread',full?'pair-to-triple':'other']
          if(k===1)names.push(added[k].weak?'soft':'regular')
          for(const name of names){
             const z=(effects[name]??=index.map(group))[k]
             z.n++;z.correct+=active;z.already+=was;z.rescued+=adds
             for(const l of index){
                if(mask&(1<<l)){
                   z.invoked[l]+=+(a.target[l]==null&&b.target[l]!=null)
                   z.lost[l]+=+(a.target[l]!=null&&b.target[l]==null)
                }
                z.extra[l]+=jump[l][0];z.removed[l]+=jump[l][1]
             }
          }
       }
    }
    triple.causal+=+row.true.every(Boolean)
    rows.push(row)
 }
 return {triple,effects,rows}
}
export function measures(tags,calls){
 const details={}
 for(const d of [50,25]){
    const tol=d/1000
    const {body,confusion,subsets,recalls,turn,trial}=summary(tags,calls,tol)
    const extra=tags[0].added?factorial(tags,calls,tol):undefined
    details[d]={body,confusion,subsets,recalls,turn,trial,extra}
 }
 const a=details[50],b=details[25]
 const counts=index.map(k=>{
    const c=a.body.per[k]
    return [c.reference,c.detected,c.hits,b.body.per[k].hits,a.body.missing.byClass[k]]
 })
 const ghost=[a.recalls.ghost?.matched[1]??0]
 return {counts,ghost,details}
}
