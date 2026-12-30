/** Multi-pitch stress tests. These are independent frequency sweeps and
 * AM/FM transients, not a reconstruction or a composition. Counterbalance
 * direction and randomize root, rate, register, phase, gain and pan. */
import {random} from './controls.mjs'

const types=['turn','opposite','trio','four','tremolo','vibrato','unison','harmonics','stereo','rest']
export function* ensembleCases(split){
  if(split!=='dev'&&split!=='reserve')throw Error('Explicit fold required')
  const start=split==='dev'?113:2003,total=split==='dev'?12:32
  for(let seed=start;seed<start+total;seed++)for(const type of types)
    for(const sign of [-1,1])yield {seed,type,sign}
}
const pitch=f=>69+12*Math.log2(f/440)
const ramp=(t,r=.047)=>Math.max(0,Math.min(1,t/r))
export function ensemble({type,seed,sign}){
  const g=random(16807*seed+8671*types.indexOf(type)+36517)
  const n=type==='four'?4:type==='trio'?3:2
  const rate=48000,mid=3.5+g()*.7,length=Math.round(rate*(mid+3.45+g()))
  const center=265+135*g(),labels=[]
  const left=new Float32Array(length),right=left.slice()
  const speed=19+g()*15,other=17+g()*15,quiet=g(),side=g()>.5?1:-1
  const width=.18+.55*g(),dt=.16+.55*g()
  const freq=[center,center,center*.59,center*1.52],grad=[speed,-other,5+g()*10,-5-g()*10]
  const gain=.12+.05*g()
  for(let s=0;s<n;s++){
    const r=random(65537*seed+607*types.indexOf(type)+367*s+1031)
    const phase=r()*6.28,rateAM=3+5*r(),amountAM=.4+.53*r()
    const rateFM=4+3*r(),amountFM=.012+.015*r()
    const pan=(type==='stereo'?.42+.35*r():type==='trio'||type==='four'?width:0)*side*(s%2?1:-1)
    const slope=sign*grad[s],root=freq[s],level=gain*(s===0?1:s===1?.58+.72*quiet:.51+.59*r())
    const offset=s===0?0:s===1?.67+.55*r():.1+.77*r()
    const delay=type==='stereo'?0:offset
    const a=type==='stereo'?[1,.7,.30,.15,.07,.07,.046,.023]:
      [1,.17+.69*r(),.09+.64*r(),.12+.4*r(),.045+.32*r(),.02+.26*r(),.05+.19*r(),.03+.09*r()]
    if(type==='harmonics'&&s===0){a[0]=0;a[1]=.9;a[2]=.75;a[3]=.56;a[4]=.44}
    if(type==='turn'||type==='opposite'){a[1]=s?.89:.085;a[2]=s?.1:.87}
    let angle=r()*6.28
    for(let i=0;i<length;i++){
      const t=i/rate,d=t-mid
      const x=type==='turn'?-Math.abs(d):type==='unison'?Math.sign(d)*Math.max(0,Math.abs(d)-dt):d
      const fm=type==='vibrato'?amountFM*Math.sin(Math.PI*2*rateFM*t+phase):0
      const f=(root+slope*x)*(1+fm)
      const am=type==='tremolo'?1-amountAM*.5*(1+Math.cos(Math.PI*2*rateAM*t+phase)):1
      const on=ramp(t-delay)*(type==='rest'&&s===0?ramp(Math.abs(d)-dt):1)
      if(i%1920===0)(labels[i/1920]??=[]).push(on?pitch(f):0)
      // Recurrence keeps long controls affordable without aliases below 6 kHz.
      const mul=2*Math.cos(angle)
      let y=Math.sin(angle),last=0,v=0
      for(let j=0;j<a.length;j++){
        v+=y*a[j]
        const b=mul*y-last;last=y;y=b
      }
      angle+=Math.PI*2*f/rate
      const signal=v*on*am*level
      left[i]+=signal*(1-pan);right[i]+=signal*(1+pan)
    }
  }
  for(let i=0;i<length;i++){left[i]+=.00014*(g()-.5);right[i]+=.00014*(g()-.5)}
  return {left,right,labels,mid}
}
