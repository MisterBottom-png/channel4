import { clamp, lerp, smooth } from '../math.ts'
import { blur } from './curves.ts'
import { CANDIDATES as K, type Peaks } from './peaks.ts'
import { direction, type Line } from './voices.ts'

/** Joint direction evidence from pitched candidates and the percussive
 * control path. Do not equate the number of peaks with polyphony. */
function partial(a:number,b:number){
  const n=2**(Math.abs(a-b)/12)
  return n<8&&Math.abs(n-Math.round(n))<.021*n
}

export function registerVote(p:Peaks,lead:Line,legacy:Float32Array){
  const n=p.tone.length
  const competition=new Float32Array(n),motion=competition.slice()
  const main=competition.slice(),confidence=competition.slice()
  const salient=competition.slice(),poly=competition.slice(),alternate=competition.slice()
  for(let i=0;i<n;i++){
    const k=K*i,v=p.support[k],x=p.pitch[k]
    if(!v)continue
    main[i]=x;confidence[i]=p.tone[i]
    let independent=0,y=0,z=0,mass=0,all=0,rival=0
    for(let j=k;j<k+K&&p.support[j];j++){
      const d=p.pitch[j],relative=p.support[j]/v
      const harmonic=partial(d,x)
      const power=p.magnitude[j]**2
      all+=power
      if(!harmonic){
        independent=Math.max(independent,relative)
        mass+=power
        rival=Math.max(rival,p.magnitude[j]/p.magnitude[k])
      }
      const w=relative**3*(harmonic&&d>x?.14:1)*2**((Math.min(83,d)-72)/12)
      y+=w*d;z+=w
    }
    salient[i]=y/z
    poly[i]=mass/Math.max(1e-10,all)
    alternate[i]=clamp(rival)
    competition[i]=independent
    if(i>4&&i+5<n&&lead.pitch[i]&&lead.pitch[i-5]&&lead.pitch[i+5]){
      const a=lead.pitch[i]-lead.pitch[i-5],b=lead.pitch[i+5]-lead.pitch[i]
      motion[i]=smooth(.14,.47,Math.abs(a+b))*(1-smooth(.22,.91,Math.abs(a-b)))
    }
  }
  const multiple=blur(competition,13),moving=blur(motion,5)
  const stable=direction(main,confidence),prominent=direction(salient,confidence)
  const blend=(v:number,other:Float32Array)=>lead.direction.map((x,i)=>{
    const choose=smooth(v-.14,v+.11,multiple[i])
    return lerp(other[i],x,Math.max(choose,moving[i]))
  })
  const join=(x:Float32Array,y:Float32Array,r:number)=>x.map((v,i)=>lerp(v,y[i],r))
  const secondary=blur(alternate,12),spread=blur(poly,12)
  const switchOn=(x:Float32Array,v:number,w:number)=>lead.direction.map((value,i)=>lerp(stable[i],value,
    Math.max(moving[i],smooth(v,w,x[i]))))
  return {solo:blend(.80,stable),clear:blend(.91,stable),
    flexible:switchOn(spread,.19,.34),balanced:switchOn(spread,.15,.37),
    duo:switchOn(secondary,.5,.68),
    pair:switchOn(secondary,.41,.62),equal:switchOn(secondary,.57,.72),
    chord:switchOn(spread,.12,.27),dense:switchOn(spread,.24,.46),
    stable,prominent,quiet:blend(.60,legacy),thick:blend(.70,legacy),bright:blend(.60,prominent),
    regular:join(lead.direction,legacy,.32),voice:blend(.69,join(legacy,prominent,.38)),
    paths:blend(.69,join(legacy,stable,.38))}
}
