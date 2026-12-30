/** Private training-fold interventions. Unmetered, isolated contacts only.
 * Never pass a fixture object, identifier or another rendition to propose().
 * No waveform, patch or motif leaves memory.
 */
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {unseal,sha} from '../../inputs.mjs'
import {random} from '../../controls.mjs'
const fs=48000
export function sources(lab){
  const rows=[]
  const digests={}
  for(const name of ['ghost','percussion','quiet']){
    const root=join(lab,name,'stock')
    const manifest=join(root,'inventory.json')
    const info=unseal(manifest)
    digests[name]=sha(readFileSync(manifest))
    for(const entry of info.rows){
      if(entry.fold!=='train')continue
      if(!['kick','snare','cymbals','piano','bass','pizzicato','bowed','mallet'].includes(entry.kind))continue
      if(name==='percussion'&&entry.kind==='snare')continue
      const raw=readFileSync(join(root,entry.key+'.f32'))
      assert.equal(sha(raw),entry.key)
      const x=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
      assert.equal(entry.fold,'train')
      rows.push({...entry,x,stock:name})
    }
  }
  return {rows,digests}
}
// Match the existing single-excitation clock. Compute the onset after
// acoustic shaping and before summation. A weak recording is recorded
// at low velocity, independent of the later gain scaling.
function place(buffer,x,t,level,speed,tilt){
  const n=Math.min(Math.floor((x.length-1)/speed),48000)
  const vals=new Float32Array(n)
  let peak=0,avg=0,power=0,maxBlock=0
  for(let i=0;i<n;i++){
    const v=i*speed,j=Math.floor(v)
    const a=x[j]+(v-j)*(x[j+1]-x[j])
    avg+=.18*(a-avg)
    const y=vals[i]=(avg+tilt*(a-avg))*Math.min(1,(n-i)/540)
    peak=Math.max(peak,Math.abs(y))
    power+=y*y
    if(i%240===239){maxBlock=Math.max(maxBlock,power);power=0}
  }
  assert.ok(maxBlock>0&&peak>0)
  let onset=-1
  power=0
  for(let i=0;i<n;i++){
    power+=vals[i]*vals[i]
    if(i%240===239){
      if(power>=.075**2*maxBlock){onset=i-239;break}
      power=0
    }
  }
  assert.ok(onset>=0)
  const at=Math.round(t*fs)
  const start=at-onset
  const scale=level/peak
  for(let i=Math.max(0,-start);i<n&&i+start<buffer.length;i++)buffer[i+start]+=vals[i]*scale
  return at/fs
}
export function scene(stock,index){
  const {rows}=stock
  const rng=random(Math.imul(819181,index+1)^34211843)
  const range=(a,b)=>a+rng()*(b-a)
  const pick=a=>{assert(a.length>0);return a[Math.floor(a.length*rng())]}
  const choose=(kind,test=()=>true)=>rows.filter(r=>r.kind===kind&&test(r))
  const source=['clean','dirty','dirtiest','standard'][index%4]
  const group=Math.floor(index/4)
  const kit=source==='standard'?'rusty':'unruly'
  const category=kit==='rusty'?'rusty':group%2?'s14':'s13'
  const basic=group%3===0?'stable':group%3===1?'alternate':'drift'
  const overhead=group%4===2
  const sn=choose('snare',r=>r.bank===kit&&r.category===category&&(overhead?r.mic!=='top':r.mic==='top'))
  const quiet=sn.filter(r=>r.velocity==='low')
  const loud=sn.filter(r=>r.velocity==='high')
  const kicks=choose('kick',r=>r.bank===kit&&(kit==='rusty'?r.stock==='percussion':
                    r.category===source&&r.mic===(overhead?'oh':'in')))
  const metal=choose('cymbals',r=>r.bank===kit)
  const soft=pick(quiet),hard=pick(loud),kick=pick(kicks),cym=pick(metal)
  const room={wet:range(.018,.19),early:Math.round(range(.003,.026)*fs),late:Math.round(range(.054,.114)*fs)}
  const tone=range(.73,1.31),rate=range(.958,1.049)
  const overdrive=group%2?range(.40,1.36):0
  const early=group%2===0
  // Each performance contains clean examples, masked interventions and
  // deliberate distractors. Unclocked, continuously varying spacings.
  const labels=[]
  const tests=[]
  const roles=[
    'hit','hit','hit','hit','anchor','anchor','anchor','anchor','metal','metal','metal',
    'kick','kick','joint','joint','wash','wash','cymbal','cymbal','resonance','resonance',
    'piano','bass','mallet','otherKick','otherCymbal','decay'
  ]
  for(let i=roles.length-1;i>0;i--){
    const j=Math.floor((i+1)*rng())
    ;[roles[i],roles[j]]=[roles[j],roles[i]]
  }
  let now=.05
  const times=roles.map(()=>now+=range(.295,.585))
  const size=Math.round((now+.52)*fs)
  const bed=new Float32Array(size),plus=new Float32Array(size)
  const noise=range(.00004,.00075)
  for(let i=0;i<size;i++)bed[i]=noise*(rng()-.5)
  const add=(sample,k,t,amplitude,extra=false)=>{
    assert.equal(sample.fold,'train')
    const drift=basic==='drift'&&k<3
    const pitch=rate*(drift?range(.996,1.004):1)
    const color=tone*(drift?range(.90,1.13):1)
    const time=place(extra?plus:bed,sample.x,t,amplitude,pitch,color)
    if(!extra&&k<3)labels.push([k,time])
    return time
  }
  const interfere=(kind,t,amp)=>add(pick(choose(kind)),3,t,amp)
  if(group%3!==0){
    for(let t=range(.06,.32);t<now;t+=range(.44,1.48)){
      interfere(pick(['piano','bass','pizzicato','bowed']),t,range(.032,.15))
    }
  }
  for(const [j,role] of roles.entries()){
    const t=times[j],a=range(.25,.65)
    const base=basic==='alternate'&&rng()<.28?pick(kicks):kick
    const c=basic==='alternate'&&rng()<.26?pick(metal):cym
    switch(role){
      case 'hit':
        // Include anchors with and without a repeated soft articulation.
        add(early&&rng()<.56?soft:hard,1,t,a)
        break
      case 'anchor':add(kick,0,t,a);break
      case 'metal':add(cym,2,t,a);break
      case 'piano':case 'bass':case 'mallet':
        add(kick,0,t,a)
        interfere(role,t+range(-.009,.013),a*range(.21,.56))
        break
      case 'otherKick':add(pick(kicks.filter(r=>r.key!==kick.key)),0,t,a);break
      case 'otherCymbal':add(pick(metal.filter(r=>r.key!==cym.key)),2,t,a);break
      case 'decay':
        add(hard,1,t-.129,a);add(cym,2,t-.158,.36);add(kick,0,t,a)
        break
      default:{
        if(role==='resonance')add(hard,1,t-range(.104,.164),a*.92)
        if(role==='wash')add(cym,2,t-range(.121,.174),a*.83)
        if(role!=='cymbal')add(base,0,t,a)
        if(role==='joint'||role==='cymbal')add(c,2,t+range(-.006,.006),a*range(.45,1.1))
        const target=basic==='alternate'?pick(quiet):soft
        assert.equal(target.velocity,'low')
        const time=add(target,1,t+(rng()<.4?0:range(-.013,.014)),a*2**range(-3.43,-1.34),true)
        tests.push({time,role})
      }
    }
  }
  assert.equal(tests.length,10)
  for(const x of [bed,plus]){
    for(let i=size-1;i>=room.early;i--)x[i]+=room.wet*(x[i-room.early]-.63*(x[i-room.late]??0))
  }
  const curve=x=>overdrive?Math.tanh(x*overdrive):x
  let peak=0
  for(let j=0;j<size;j++)peak=Math.max(peak,Math.abs(curve(bed[j])),Math.abs(curve(bed[j]+plus[j])))
  const gain=.86/peak
  for(let j=0;j<size;j++){
    plus[j]=gain*curve(bed[j]+plus[j]);bed[j]=gain*curve(bed[j])
  }
  return {index,source,kit,basic,overhead,early,tests,labels,absent:bed,present:plus}
}
