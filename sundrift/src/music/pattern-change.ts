/** Difference of onset periodicities before and after a cut. This compares
 * a field of time lags, with no best tempo and no metrical subdivision.
 * Normalize the pulse train separately at each side. Low periodicity is
 * intentionally uninformative. All intervals are measured in seconds. */
import { smooth,clamp } from '../math.ts'

/** Independently centered 4.4 s windows. Only O(duration) storage.
 * 50 Hz autocorrelation profiles at interval lags 120 ms to 1.18 s.
 * Output centers at zero and every .2 s, irrespective of tracking mode. */
export function* patternSteps(onset:Float32Array){
  const n=Math.ceil(onset.length/2)
  const y=new Float32Array(n)
  const sum=new Float64Array(n+1),power=sum.slice()
  for(let i=0;i<n;i++){
    const v=(onset[2*i]+(onset[2*i+1]??0))*.5
    y[i]=v*v
    sum[i+1]=sum[i]+y[i]
    power[i+1]=power[i]+y[i]**2
  }
  const span=220,count=Math.ceil(n/10)
  const curve=new Float32Array(count)
  if(n<2*span)return curve
  const dot=new Float64Array(n+1)
  const left=new Float32Array(count),right=left.slice(),overlap=left.slice()
  const topL=left.slice(),topR=left.slice()
  for(let lag=6;lag<=59;lag++){
    if(lag%5===0)yield lag/60
    const width=span-lag
    for(let i=0;i<n-lag;i++)dot[i+1]=dot[i]+y[i]*y[i+lag]
    function similarity(i:number){
      const a=sum[i+width]-sum[i]
      const b=sum[i+span]-sum[i+lag]
      const c=power[i+width]-power[i]-a*a/width
      const d=power[i+span]-power[i+lag]-b*b/width
      const cov=dot[i+width]-dot[i]-a*b/width
      const e=cov/(.0006+Math.sqrt(Math.max(0,c*d)))
      return Math.max(0,e-.04)
    }
    for(let j=span/10;j*10+span<=n;j++){
      const i=j*10
      const a=similarity(i-span),b=similarity(i)
      left[j]+=a*a
      right[j]+=b*b
      overlap[j]+=a*b
      if(a>topL[j])topL[j]=a
      if(b>topR[j])topR[j]=b
    }
  }
  for(let j=0;j<count;j++){
    const support=smooth(.12,.28,Math.min(topL[j],topR[j]))*smooth(.42,.70,Math.max(topL[j],topR[j]))
    const delta=1-clamp(overlap[j]/Math.sqrt(.0001+left[j]*right[j]))
    curve[j]=support*delta*clamp((topL[j]+topR[j])*.67)
  }
  return curve
}
