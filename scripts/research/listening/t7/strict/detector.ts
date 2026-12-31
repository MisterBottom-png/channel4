/** T7 strict. As ../detector.ts, with one more rule: no hit in the last 40 to
 * 50 ms of a recording. A sound cut off there makes a click, and no audio
 * follows that could show whether a drum was hit.
 * T6's own candidate clock, a new listener for the class decision.
 * The candidate search holds no learned value. Every T6 candidate keeps its
 * exact time, and new times appear only where T6 proposes nothing nearby.
 * Returns the same event records as the shipped detector. */
import {collectInput} from '../../../../../src/music/tiles.ts'
import {transientSteps,type Transient,type Footprint} from '../../../../../src/music/transients.ts'
import {run,stage,type Pass} from '../../../../../src/music/pass.ts'
import {clamp} from '../../../../../src/math.ts'
import {open,choose,clock} from '../net.ts'
const names:Footprint[]=['impact','strike','tick']
/** Candidate steps of 5 ms closed at the end. */
export const TAIL=10
export function load(file:Uint8Array,limit?:number){
 const model=open(file,limit)
 function* steps(left:Float32Array,right=left):Pass<Transient[]>{
  const {pcm,air}=collectInput(left,right),duration=pcm.length/12000
  const list=yield* stage(transientSteps(pcm,12000,air),0,.4)
  const act=yield* stage(model.listen(left,right),.4,.98)
  const times=clock(list.map(c=>c.frame),act.length/3,model.gap).filter(c=>c.frame<=2*act.length/3-TAIL),frames=times.map(c=>c.frame),out:Transient[]=[]
  for(let k=0;k<3;k++){
   const {keep,score}=choose(act,frames,k,model.cuts[k],model.apart[k],model.slope)
   for(let i=0;i<frames.length;i++){
    const t=frames[i]/200
    if(!keep[i]||t>=duration)continue
    const v=list[times[i].index]?.values,j=[0,12,30][k],evidence=1/(1+Math.exp(-score[i]))
    const strength=!v?evidence:clamp(Math.max(v[j],k===1?v[18]:k===2?v[24]:v[6]*.54))
    const decay=!v?.03:Math.max(0,v[j+3])*.116+Math.max(0,v[j+2])*.049
    out.push({kind:names[k],start:Math.max(0,t-.005),peak:t,end:Math.min(duration,t+.02+decay),strength,evidence,spread:.01+.013*(1-evidence)+.005*(1-strength)})
   }
  }
  return out.sort((a,b)=>a.peak-b.peak)
 }
 return {...model,steps,detect:(l:Float32Array,r=l)=>run(steps(l,r))}
}
