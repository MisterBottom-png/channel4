/** Compare a human clip label with the pulse grouping measured from a
 * different human timing annotation and from three activation decoders.
 * No recording, time shift, or reclassification of the ground truth. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
const hashes={
  test:'ce32b3f10210ed12c076f1c9c22ab7627dead7955a265ea25590ab783024226a',
  train:'281cd57ed88cd8ab6cb8988d33cfd8ed12d391545d063146b3705c9fdb937f19',
  val:'f80545dfa9f386800b96b5caef3d662feb369a3356b87c37dcd46af3b2fad804'
}
export function tables(root){
  const clips=[],ids=new Map()
  for(const [name,sha]of Object.entries(hashes)){
    const raw=file(join(root,'meter',name+'.csv'))
    assert.equal(digest(raw),sha)
    const [header,...body]=String(raw).trim().split(/\r?\n/)
    assert.equal(header,'filename,label,meter,alt_meter')
    for(const line of body){
      const [path,label,level]=line.split(',')
      if(!/^\/(GTZAN|FMA)\//.test(path))continue
      const meter=Number(level)
      assert.equal(label,{3:'three',4:'four',5:'five',7:'seven'}[meter])
      if(path.startsWith('/GTZAN/')){
        const [,genre,num]=path.match(/^\/GTZAN\/([a-z]+)\.(\d{5})\.wav$/)
        clips.push({key:'gtzan_'+genre+'_'+num,meter})
      }else{
        const id=Number(path.match(/^\/FMA\/(\d+)\.wav$/)[1])
        if(ids.has(id))assert.equal(ids.get(id),meter)
        ids.set(id,meter)
      }
    }
  }
  assert.equal(clips.length,911)
  assert.equal(new Set(clips.map(t=>t.key)).size,911)
  assert.equal(ids.size,849)
  return {clips,ids,hashes}
}
const add=(a,k)=>a[k]=(a[k]||0)+1
function changes(s){
  const q=new Set()
  for(let i=1;i<s.bar.length;i++)q.add(s.beat.filter(t=>t>=s.bar[i-1]-.001&&t<s.bar[i]-.001).length)
  return q.size>1
}
function count(rows,k){
  const classes=[3,4,5,7]
  const byLabel=Object.fromEntries(classes.map(n=>[n,{count:0,correct:0,family:0,mixed:0,choices:{}}]))
  let correct=0,family=0,mixed=0,abstain=0
  for(const r of rows){
    const j=byLabel[r.meter],v=r.calls[k]
    j.count++
    add(j.choices,v??'none')
    if(v===r.meter){j.correct++;correct++}
    if(v===r.meter||r.meter===3&&v===6||r.meter===4&&v===2){j.family++;family++}
    if(k!=='four'&&changes(r.data[k])){j.mixed++;mixed++}
    if(v==null)abstain++
  }
  for(const b of Object.values(byLabel))b.recall=b.correct/b.count
  const balanced=Object.values(byLabel).reduce((a,b)=>a+b.recall,0)/classes.length
  return {n:rows.length,correct,rate:correct/rows.length,family,mixed,abstain,balanced,byLabel}
}
export function crossCheck(root,tracks,cycle,run,results,dest){
  // The GTZAN decoder, matches and all primary results must be unchanged.
  assert.deepEqual(results,JSON.parse(file('reports/activations.json')))
  const {clips}=tables(root)
  const methods=['truth','four','original','minimal','model']
  const rows=[]
  let missing=0,incomplete=0
  for(const {key,meter}of clips){
    const data=tracks.find(t=>t.name===key)
    if(!data){missing++;continue}
    if(data.truth.bar.length<2){incomplete++;continue}
    const calls=Object.fromEntries(methods.map(k=>[k,k==='four'?4:cycle(data[k])]))
    rows.push({meter,data,calls})
  }
  assert.equal(rows.length+missing+incomplete,911)
  const table=Object.fromEntries(methods.map(k=>[k,count(rows,k)]))
  const subsets={}
  for(const name of ['agree','differ']){
    const group=rows.filter(s=>(s.calls.truth===s.meter)===(name==='agree'))
    const details=run(group.map(r=>r.data))
    const {beat,bar}=details.model
    const concordant=group.filter(r=>r.calls.truth===r.calls.model).length
    const rated=group.filter(r=>r.meter===r.calls.model).length
    subsets[name]={count:group.length,concordant,rated,beat,bar}
  }
  const stamps={protocol:digest(file('scripts/research/meter/PROTOCOL.md')),
    original:digest(file('reports/activations.json')),reference:hashes}
  const out={stamps,total:clips.length,missing,incomplete,table,subsets}
  console.log('Meter2800 and GTZAN Rhythm',out.total,missing,incomplete)
  for(const [k,v]of Object.entries(table))console.log(k,v.correct,v.family,v.mixed,v.abstain,v.balanced)
  for(const [k,v]of Object.entries(subsets))console.log(k,v.count,v.concordant,v.rated,v.beat.f1,v.bar.f1)
  save(dest,JSON.stringify(out,null,2)+'\n')
}
