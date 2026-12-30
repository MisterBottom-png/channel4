/** Hard counterexamples with no true snare. Every change is chargeable.
 * The stereo pairs, waveform repetitions and nuisance positions vary.
 */
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {random} from '../../controls.mjs'
import {sha} from '../../inputs.mjs'
import {analyse,revise,fingerprint} from '../signal.mjs'
import {sources} from './fixtures.mjs'
import {propose} from './experiment.ts'

function negative(stock,index,kind){
  const rng=random(129947*Math.imul(701,index+29))
  const pick=a=>{assert(a.length>0);return a[Math.floor(a.length*rng())]}
  const choose=(k,c)=>pick(stock.rows.filter(q=>q.kind===k&&q.fold==='train'&&
       (!c||q.category===c)&&q.kind!=='snare'))
  const kick=choose('kick',index%2?'dirtiest':'dirty')
  const metal=choose('cymbals')
  const hammer=choose(pick(['mallet','piano','pizzicato']))
  const bass=choose('bass')
  const n=48000*8,left=new Float32Array(n),right=new Float32Array(n)
  let attacks=0
  function add(row,t,g,pan,rate=1){
    assert(row.fold==='train'&&row.kind!=='snare')
    const start=Math.round(t*48000)
    attacks++
    for(let i=0;i+start<n&&rate*i+1<row.x.length;i++){
      const x=rate*i,a=Math.floor(x)
      const v=g*(row.x[a]+(x-a)*(row.x[a+1]-row.x[a]))
      left[i+start]+=v*(1-pan);right[i+start]+=v*(1+pan)
    }
  }
  for(let t=.28;t<7.62;t+=.16+.49*rng()){
    const level=.14+.31*rng()
    const speed=index%3===0?1+.008*(rng()-.5):1
    switch(kind){
      case 'wire':
        add(kick,t,level,.06,speed)
        if(rng()<.36)add(metal,t+.016*rng(),level*.47,-.25)
        break
      case 'tails':
        add(metal,t-.08-.14*rng(),level,.17)
        add(kick,t,level,.03,speed)
        if(rng()<.46)add(hammer,t+.005,level*.29,-.23)
        break
      case 'pitched':
        add(hammer,t,.72*level,-.18,speed)
        if(rng()<.65)add(bass,t-.012+.025*rng(),level,.16)
        break
      case 'mixed':
        add(kick,t,level,.04,speed)
        if(rng()<.61)add(hammer,t-.008+.016*rng(),level*.72,.16)
        if(rng()<.57)add(bass,t-.044+.069*rng(),level*.51,-.22)
        break
      default:throw Error(kind)
    }
  }
  const drive=index%2?1.6:.74
  for(let j=0;j<n;j++){
    const hiss=.0006*(rng()-.5)
    left[j]=.74*Math.tanh((left[j]+hiss)*drive)
    right[j]=.74*Math.tanh((right[j]+hiss)*drive)
  }
  return {left,right,attacks}
}

const [lab,dest,n='4']=process.argv.slice(2)
const stock=sources(lab)
const controls=[]
const count=e=>e.filter(h=>h.kind==='strike').length
const rescore=x=>analyse(x).signal
const empty=analyse(new Float32Array(48000))
assert.deepEqual(propose(empty.signal,rescore),[])
for(const kind of ['wire','tails','mixed','pitched']){
  let status={kind,n:0,attacks:0,t6:0,wave:0,test:0,rescored:0}
  for(let index=0;index<Number(n);index++){
    const {left,right,attacks}=negative(stock,index,kind)
    const state=analyse(left,right)
    const before=[left,right,state.signal.scores].map(sha)
    const wave=propose(state.signal),test=propose(state.signal,x=>{status.rescored++;return rescore(x)})
    assert.deepEqual(before,[left,right,state.signal.scores].map(sha))
    const t6=count(state.hits)
    const a=count(revise(state,wave)),b=count(revise(state,test))
    assert(a>=t6&&b>=t6)
    status.n++;status.attacks+=attacks;status.t6+=t6;status.wave+=a;status.test+=b
  }
  controls.push(status)
  console.log(status)
}
const code=Object.fromEntries(['negative.mjs','fixtures.mjs','experiment.ts','../signal.mjs'].map(k=>[k,sha(readFileSync(new URL(k,import.meta.url)))]))
writeFileSync(dest,JSON.stringify({fingerprint,code,controls,peakKiB:process.resourceUsage().maxRSS})+'\n',{flag:'wx',mode:0o600})
