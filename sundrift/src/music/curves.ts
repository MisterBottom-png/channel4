import { clamp, lerp } from '../math.ts'

/** Envelopes share a 10 ms clock. Musical grids store seconds. */
export const HZ=100

export function sample(curve: Float32Array, time: number) {
  const x = clamp(time * HZ, 0, curve.length - 1)
  const i = Math.floor(x)
  return lerp(curve[i], curve[Math.min(i + 1, curve.length - 1)], x - i)
}

export function average(curve: Float32Array, start: number, end: number) {
  const a = clamp(Math.floor(start * HZ), 0, curve.length - 1)
  const b = clamp(Math.ceil(end * HZ), a + 1, curve.length)
  let sum = 0
  for (let i = a; i < b; i++) sum += curve[i]
  return sum / (b - a)
}

export function peak(data:Float32Array,time:number,early=.042,late=.066) {
  const lo=Math.max(0,Math.round((time-early)*HZ)),hi=Math.min(data.length-1,Math.round((time+late)*HZ))
  let top=0
  for(let i=lo;i<=hi;i++)top=Math.max(top,data[i])
  return top
}

export function soften(data: Float32Array, attack: number, release: number) {
  let prev = data[0]
  return data.map(value => prev += (value - prev) * (value > prev ? attack : release))
}

/** Centered filter, with linear total cost for any window length. */
export function blur(data:Float32Array,radius:number) {
  const out=new Float32Array(data.length)
  let sum=0,lo=0,hi=0
  for(let i=0;i<out.length;i++){
    while(lo<i-radius)sum-=data[lo++]
    while(hi<Math.min(data.length,i+radius+1))sum+=data[hi++]
    out[i]=sum/Math.max(1,hi-lo)
  }
  return out
}

export function normalize(data: Float32Array, quantile = .975) {
  const sorted = data.slice().sort()
  const ref = Math.max(.00005, sorted[Math.floor((data.length - 1) * quantile)], sorted[sorted.length - 1] * .16)
  return data.map(v => clamp(v / ref))
}
export function percentile(data: ArrayLike<number>,q:number){
  const values=Float32Array.from(data).sort()
  return values[Math.round(clamp(q)*(values.length-1))]||0
}
export function mean(values:ArrayLike<number>){
  let sum=0
  for(let i=0;i<values.length;i++)sum+=values[i]
  return sum/Math.max(1,values.length)
}
export function cosine(a:ArrayLike<number>,b:ArrayLike<number>){
  let dot=0,aa=0,bb=0
  for(let i=0;i<a.length;i++){
    dot+=a[i]*b[i]
    aa+=a[i]*a[i]
    bb+=b[i]*b[i]
  }
  return aa>1e-10&&bb>1e-10?clamp(dot/Math.sqrt(aa*bb),-1,1):aa===bb?1:0
}

export function indexAt(times:Float32Array,time:number) {
  let lo=0,hi=times.length
  while(hi-lo>1){
    const mid=(hi+lo)>>1
    if(time<times[mid]) hi=mid
    else lo=mid
  }
  return lo
}
