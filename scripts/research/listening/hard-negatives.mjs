/** Additional within-training-fold augmentation after finding piano
 * false alarms. Independent decays have no pitch sequence or metrical
 * design. All events and classes of the positive mixture are unchanged. */
import {random} from './controls.mjs'
import {generate,seeds,kinds} from './bursts.mjs'
import {collectInput} from '../../../src/music/tiles.ts'
import {transientInputs} from '../../../src/music/transients.ts'
import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [dest,mode]=process.argv.slice(2)
const wide=mode==='--wide'
function partials(x,seed) {
 const rng=random(seed*34891+(wide?477:120))
 const room=new Float32Array(x.length)
 const sum=new Float32Array(x.length)
 const wet=.08+.21*rng()
 for(let t=.11;t<x.length/48000;t+=.066+rng()*.25){
  const hz=wide?31*2**(rng()*5.4):46*2**(rng()*4.6)
  const start=Math.round(t*48000)
  const decay=wide?1.2+rng()**2*14:2+rng()*8
  const gain=.032+.19*rng(),attack=(.001+rng()**2*.035)*48000
  const stretch=rng()*(wide?.0004:.002)
  const damp=wide?.37+1.25*rng():.96,limit=wide?.42+.7*rng():1
  const count=3+Math.floor(10*rng())
  for(let n=1;n<=count;n++){
   const f=n*hz*Math.sqrt(1+n*n*stretch)
   if(f>18000*limit)break
   const size=Math.min(x.length-start,Math.ceil(48000*6/(decay+.85*n)))
   const loss=Math.exp(-(decay+.85*n)/48000)
   const phase=2*Math.PI*rng(),delta=2*Math.PI*f/48000
   const level=gain*(.49+.51*rng())/n**damp
   const a=loss*Math.cos(delta),b=loss*Math.sin(delta)
   let r=Math.cos(phase)*level,q=Math.sin(phase)*level
   for(let j=0;j<size;j++){
     sum[start+j]+=q*Math.min(1,j/attack)
     const next=r*a-q*b
     q=r*b+q*a;r=next
   }
  }
  for(let j=0;j<800&&j+start<x.length;j++)sum[start+j]+=(rng()-.5)*gain*(wide?.012:.082)*(1-j/800)**2
 }
 for(let i=0;i<x.length;i++){
   room[i]=sum[i]+wet*((room[i-1229]||0)+(room[i-1697]||0))
   x[i]=Math.max(-1,Math.min(1,x[i]+room[i]))
 }
}
const rows=[]
for(const seed of seeds('train')){
 const {x,events}=generate(seed,'train')
 const alone=wide?seed%4!==0:seed%3===0
 if(alone){x.fill(0);events.length=0}
 partials(x,seed)
 const {pcm,air}=collectInput(x)
 const extract=air=>transientInputs(pcm,12000,air).map(({frame,values})=>[...values,...kinds.map(k=>+events.some(e=>e.kind===k&&Math.abs(e.t-frame/200)<.023))])
 rows.push({seed,wide:extract(air),basic:extract()})
 console.log(seed,rows.at(-1).wide.length)
}
seal(dest,{fold:'train',mode:mode??null,source:sha(file('scripts/research/listening/hard-negatives.mjs')),rows})
