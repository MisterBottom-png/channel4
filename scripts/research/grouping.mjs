/** Retrospective error audit on the same 999 published activation files.
 * No thresholds or preferences are learned here. The timing decoder does
 * not import this module. Grouping and denominators are distinct. */
import { strict as assert } from 'node:assert'
import { pair } from '../score.mjs'
const sum=(a,f)=>a.reduce((n,r)=>n+f(r),0)
function indices(ref,test){
  const matched=pair(ref,test,.07).matches
  // Each mapping is injective under the ordered matching policy. Count
  // only consecutive detections for the whole-interval comparison.
  const numbers=new Map(test.map((x,i)=>[x,i]))
  return new Map(matched.map(x=>[x.reference,numbers.get(x.detected)]))
}
export function grouping(tracks,cycle){
  const rows=tracks.filter(x=>x.truth.bar.length>=2)
  const truth=rows.map(({truth})=>cycle(truth))
  const groups=Array.from(new Set(truth)).sort((a,b)=>a-b)
  const classifiers=['majority','original','minimal','model']
  function classify(name){
    const choices=name==='majority'?truth.map(()=>4):rows.map(x=>cycle(x[name]))
    const each={}
    for(const n of groups){
      const ids=rows.map((_,i)=>i).filter(i=>truth[i]===n)
      const correct=ids.filter(i=>choices[i]===n).length
      const hist={}
      for(const i of ids){
        const picked=choices[i]??'none'
        hist[picked]=(hist[picked]||0)+1
      }
      each[n]={clips:ids.length,correct,rate:correct/ids.length,hist}
    }
    const correct=sum(Object.values(each),x=>x.correct)
    return {n:truth.length,correct,rate:correct/truth.length,
      balanced:sum(Object.values(each),x=>x.rate)/groups.length,each}
  }
  const clips=Object.fromEntries(classifiers.map(k=>[k,classify(k)]))
  const local={}
  for(const name of classifiers.slice(1)){
    const measures=[]
    let mixed=0
    const changes=[]
    for(const {truth:t,[name]:s} of rows){
      const b=indices(t.beat,s.beat),d=indices(t.bar,s.bar)
      const segments=[]
      for(let j=1;j<t.bar.length;j++){
        const a=t.bar[j-1],z=t.bar[j]
        const pulses=t.beat.filter(x=>x>=a&&x<=z)
        assert.equal(pulses[0],a)
        assert.equal(pulses.at(-1),z)
        const n=pulses.length-1
        const adjacent=d.has(a)&&d.get(z)===d.get(a)+1
        const all=b.has(a)&&pulses.every((x,k)=>b.get(x)===b.get(a)+k)
        const complete=all&&adjacent
        const measure={n,adjacent,all,complete}
        segments.push(measure)
        measures.push(measure)
      }
      if(new Set(segments.map(x=>x.n)).size>1)mixed++
      for(let j=1;j<segments.length;j++){
        const l=segments[j-1],r=segments[j]
        if(l.n===r.n)continue
        const edge=t.bar[j]
        changes.push({first:l.n,second:r.n,located:d.has(edge),adjacent:l.adjacent&&r.adjacent,complete:l.complete&&r.complete})
      }
    }
    function count(list){
      const pick=k=>sum(list,x=>+x[k])
      return {total:list.length,adjacent:pick('adjacent'),grid:pick('all'),whole:pick('complete'),rate:pick('complete')/list.length}
    }
    const sizes=Array.from(new Set(measures.map(s=>s.n))).sort((a,b)=>a-b)
    const each=Object.fromEntries(sizes.map(s=>[s,count(measures.filter(r=>r.n===s))]))
    const switches={mixed,total:changes.length,located:sum(changes,x=>+x.located),adjacent:sum(changes,x=>+x.adjacent),whole:sum(changes,x=>+x.complete)}
    local[name]={each,all:count(measures),switches}
  }
  return {clips,local}
}
