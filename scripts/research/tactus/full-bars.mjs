/** Extra post hoc diagnostic. A predicted 4/4 can sometimes mean four
 * eighth notes of a written 4/4. Use the same one-to-one pairing as the
 * main study, but check complete measures separately from their labels. */
import { readFileSync as file, writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { digest } from '../../benchmark-bundle.mjs'
import { pair } from '../../score.mjs'
const [truth,dest,...paths]=process.argv.slice(2)
const hash=digest(file(truth))
assert.equal(hash,'2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002')
const refs=JSON.parse(file(truth)), result={hash,tolerance:.07,systems:{}}
for(let n=0;n<paths.length;n++){
  const {data}=JSON.parse(file(paths[n]))
  const each=[]
  for(const [id,ref] of Object.entries(refs)){
    if(!ref.meter)continue
    const row=data.tracks[id]
    const beats=new Map(pair(ref.beats,row.beats,.07).matches.map(x=>[x.reference,row.beats.indexOf(x.detected)]))
    const bars=new Map(pair(ref.bars,row.downbeats,.07).matches.map(x=>[x.reference,row.downbeats.indexOf(x.detected)]))
    let complete=0,grid=0,edges=0,signature=0,aligned=0
    for(let i=1;i<ref.bars.length;i++){
      const a=ref.bars[i-1],b=ref.bars[i]
      const pulses=ref.beats.filter(x=>x>=a-.001&&x<=b+.001)
      if(pulses.length!==ref.pulses+1||Math.abs(pulses[0]-a)>.001||Math.abs(pulses.at(-1)-b)>.001)continue
      complete++
      const goodPulses=beats.has(a)&&pulses.every((x,j)=>beats.get(x)===beats.get(a)+j)
      const goodBar=bars.has(a)&&bars.get(b)===bars.get(a)+1
      grid+=Number(goodPulses)
      edges+=Number(goodBar)
      aligned+=Number(goodPulses&&goodBar)
      signature+=Number(goodPulses&&goodBar&&row.bars[bars.get(a)]?.[2]===ref.meter)
    }
    each.push({id,key:ref.key,complete,grid,edges,aligned,signature})
  }
  const totals=Object.fromEntries(['complete','grid','edges','aligned','signature'].map(k=>[k,each.reduce((s,a)=>s+a[k],0)]))
  const version=['previous','initial','subdivision','release','piecewise'][n]
  result.systems[version]={totals,each}
  console.log(version,totals)
}
save(dest,JSON.stringify(result,null,2)+'\n')

