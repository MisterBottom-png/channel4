/** Timing and negative controls. Pure numerical envelopes. No musical recordings.
 * The generator makes a signal and a separate truth object. The prediction
 * entrypoint receives only PCM. All time starts after retained sample zero. */
export function random(seed){
  let x=seed|0
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}
}
export const tagNames=['pause','rephase','newTempo','shortGap','reverb','rubato','slow','quiet','swing','fill','crescendo','change','lost','loudOffbeat','polymeter','pickup',
  'noise','single','drone','silent','nearSilent','clipped','hatChange','latency','3/4','6/8','5/4','7/8','9/8','11/8','12/8','3+2+2']
export function control(seed,kind,rate=48000){
  const rng=random(seed*197+19),onset=.047+.36*rng()
  const seconds=38+4*rng(),x=new Float32Array(Math.round(seconds*rate))
  const level=.36+.44*rng(),bpm=99+Math.floor(36*rng()),p=60/bpm
  const gap=new Map([['pause',5.81],['rephase',7.05],['shortGap',1.8],['newTempo',6.73],['reverb',5.1],['quiet',6.93],['pickup',5.33]]).get(kind)??0
  const split=seconds*(.35+.095*rng()),from=kind==='pickup'?0:split,to=from+gap
  const trueBeats=[],bars=[],frees=[],grouped=[],rests=[]
  const carrier=126+155*rng()
  function tap(t,a=1,hz=carrier,decay=58){
    const first=Math.round(t*rate)
    for(let i=0;i<Math.min(rate*7/decay,x.length-first);i++){
      const u=i/rate
      x[i+first]+=a*level*Math.exp(-decay*u)*Math.sin(2*Math.PI*hz*u)
    }
  }
  const negative=['noise','single','drone','silent','nearSilent'].includes(kind)
  if(negative){
    if(kind==='single')tap(10.27)
    for(let i=0;i<x.length;i++){
      const time=i/rate
      if(kind==='noise')x[i]=(rng()-.5)*.003
      if(kind==='nearSilent')x[i]=(rng()-.5)*1e-7
      if(kind==='drone')x[i]=.15*Math.sin(2*Math.PI*carrier*time)
    }
    frees.push([0,seconds])
  }else{
    if(gap)rests.push([from,to])
    const parts=kind==='3+2+2'?[3,2,2]:kind==='7/8'?[2,2,3]:kind==='11/8'?[2,2,2,2,3]:kind==='5/4'?[2,3]:
      kind==='3/4'?[3]:kind.endsWith('/8')?Array(Number(kind.split('/')[0])/3).fill(3):[2,2]
    const group=parts.reduce((s,n)=>s+n,0),sub=parts.map((_,k)=>parts.slice(0,k).reduce((s,n)=>s+n,0))
    let period=kind==='slow'?1.42+.41*rng():kind.endsWith('/8')||kind==='3+2+2'?p/2:kind==='hatChange'?60/174:p
    let phase=kind==='latency'?2:0
    for(let t=onset,i=0;t<seconds;i++){
      if(t>=from&&t<to){
        if(kind==='rephase'||kind==='newTempo'||kind==='pickup'||kind==='quiet'){
          t=to+.06+.12*rng()
          phase=0
          if(kind==='newTempo')period*=.72
        }else {t+=period;phase=(phase+1)%group;continue}
      }
      if(kind==='change'&&t>=split)period=p/2
      if(kind==='rubato')period=p*(1+.28*Math.sin(t*.38))
      const weight=kind==='crescendo'?.14+.85*t/seconds:kind==='quiet'&&t>=to?.16:1
      const a=phase===0?1:group>4&&sub.includes(phase)?.62:.38
      if(kind!=='lost'||i%9!==4)tap(t,a*weight,carrier,kind==='reverb'?5.8:53)
      if(kind==='swing')tap(t+period*.665,.23,1450,91)
      if(kind==='fill'&&i%13===7)for(let k=1;k<=4;k++)tap(t+k*.029,.26,226+98*k,138)
      if(kind==='loudOffbeat'&&i%3===1)tap(t+period*.5,1.14,94,30)
      if(kind==='polymeter'&&i%3===0)tap(t,.88,1310,119)
      if(kind==='hatChange')for(let k=1;k<(t<split?2:4);k++)tap(t+period*k/(t<split?2:4),.15,7750,176)
      if(kind==='latency')tap(t+.053,.1,382,72)
      trueBeats.push(t)
      if(phase===0){bars.push(t);grouped.push(parts)}
      phase=(phase+1)%group
      t+=period
    }
    if(kind==='clipped')for(let i=0;i<x.length;i++)x[i]=Math.max(-.27,Math.min(.27,x[i]))
    if(kind==='quiet'||kind==='reverb')for(let i=0;i<x.length;i++)x[i]+=(rng()-.5)*.0004
    for(const [a,b] of rests)if(b-a>1.3)frees.push([a+.46,b-.46])
  }
  const trim=a=>a.filter(t=>t<seconds)
  return {x,ref:{seed,kind,duration:seconds,beats:trim(trueBeats),bars:trim(bars),rests,frees,parts:grouped[0]??null,negative}}
}
export function suite(split){
  const keys=split==='reserve'?[2003,2035]:split==='dev'?[113]:split==='validate'?[601]:null
  if(!keys)throw Error('dev, validate or reserve')
  return keys.flatMap(k=>tagNames.map((name,i)=>[k+i,name]))
}
