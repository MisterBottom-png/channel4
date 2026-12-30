/** Coherence of neighboring passages. Only the near diagonals of the
 * self-similarity matrix are needed. Columns can represent trusted bars,
 * other pulses or intervals in seconds. No metrical period is assumed. */
import { clamp } from '../math.ts'

/** Unit magnitudes within cells remove the effect of uniform gain. */
export function harmonyBlocks(x:Float32Array,hz:number,spans:readonly {start:number;end:number}[]){
  const rows=new Float32Array(spans.length*12)
  const count=x.length/12
  for(const [i,{start,end}] of spans.entries()){
    const a=clamp(Math.round(start*hz),0,count),b=clamp(Math.round(end*hz),a,count)
    let avg=0
    for(let j=a;j<b;j++){
      let total=0
      for(let k=0;k<12;k++)total+=x[j*12+k]
      if(total<=1e-8)continue
      for(let k=0;k<12;k++)rows[i*12+k]+=x[j*12+k]/total
      avg+=1/12
    }
    let mag=0
    for(let j=i*12;j<i*12+12;j++)mag+=(rows[j]-=avg)**2
    const scale=1/Math.sqrt(mag+1e-5)
    for(let j=i*12;j<i*12+12;j++)rows[j]*=scale
  }
  return rows
}
export function regularUnits(duration:number,span=1){
  return Array.from({length:Math.ceil(duration/span)},(_,i)=>({start:i*span,end:Math.min(duration,(i+1)*span)}))
}
/** Upper triangle only. The prefix for lag d ends at position i. */
export function blocks(n:number,similarity:(i:number,j:number)=>number,band=7){
  const limit=Math.min(Math.max(0,n-1),band)
  const sum=Array.from({length:limit},()=>new Float64Array(n+1))
  for(let d=1;d<=limit;d++){
    const row=sum[d-1]
    for(let i=d;i<n;i++)row[i+1]=row[i]+similarity(i-d,i)
  }
  function within(a:number,b:number){
    let u=0
    for(let d=1;d<=Math.min(limit,b-a-1);d++){
      const row=sum[d-1]
      u+=row[b]-row[a+d]
    }
    return u
  }
  const pairs=(width:number)=>{
    const d=Math.min(limit,width-1)
    return d*width-d*(d+1)/2
  }
  // Multiscale comparison using the actual number of pairs available in
  // each neighborhood. In particular a partial bar cannot create evidence.
  function contrast(i:number,r:number){
    const len=Math.min(i,n-i,r)
    if(len<2||!limit)return 0
    const count=pairs(len)
    const inner=within(i-len,i)+within(i,i+len)
    const outer=within(i-len,i+len)-inner
    return (inner/(2*count)-outer/(pairs(len*2)-2*count))*(len/r)
  }
  const novelty=new Float32Array(n)
  for(let i=1;i<n;i++)novelty[i]=.31*contrast(i,3)+.45*contrast(i,7)+.24*contrast(i,16)
  function segment(cost=0,min=2,max=64){
    // Correlation block matching. Sum off-diagonal correlations in a
    // block and divide by length. No favored count of beats or bars.
    if(n<2*min||!limit)return []
    const score=new Float64Array(n+1).fill(-Infinity),prev=new Int32Array(n+1)
    score[0]=0
    for(let end=min;end<=n;end++){
      for(let j=Math.max(0,end-max);j<=end-min;j++){
        const s=score[j]+2*within(j,end)/(end-j)-(j?cost:0)
        if(s>score[end]){score[end]=s;prev[end]=j}
      }
    }
    const result:number[]=[]
    for(let j=prev[n];j>0;j=prev[j])result.push(j)
    return result.reverse()
  }
  return {novelty,segment,within,contrast}
}
export function harmonicSimilarity(x:Float32Array,i:number,j:number){
  let s=0
  for(let k=0;k<12;k++)s+=x[12*i+k]*x[12*j+k]
  return clamp(s,0,1)
}
