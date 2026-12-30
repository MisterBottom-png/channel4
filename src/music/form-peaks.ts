/** Boundaries are acoustic hypotheses. Even neighboring high-confidence
 * turns can be separate sections, without creating another playable wave.
 * Times are expressed on the model's own frame axis. No grid snapping. */
import { STRIDE } from './form-input.ts'
export function roleContrast(values:Float32Array|undefined,n:number,i:number){
  if(!values)return .42
  const gap=(span:number)=>{
    const d=Math.min(span,i,n-i)
    if(d<2)return 0
    const a=new Float32Array(7),b=a.slice()
    for(let k=0;k<d;k++)for(let r=0;r<7;r++){
      a[r]+=values[(i-1-k)*7+r]/d
      b[r]+=values[(i+k)*7+r]/d
    }
    let change=0
    for(let r=0;r<7;r++)change+=Math.abs(a[r]-b[r])
    return change*.5
  }
  return .55*gap(14)+.45*gap(32)
}
export function localize(p:Float32Array,i:number){
  // A three-point quadratic on the unsaturated logits. Never leave
  // the current maximum's half-frame on either side.
  const log=(x:number)=>Math.log((1e-5+x)/(1.00001-x))
  const a=log(p[i-1]),b=log(p[i]),c=log(p[i+1])
  return (i+.5*Math.max(-1,Math.min(1,(c-a)/Math.max(1e-6,2*b-c-a))))*STRIDE
}
export function recoverBorders(p:Float32Array,roles?:Float32Array,threshold=.725){
  const n=p.length
  if(roles&&roles.length!==n*7)throw Error('Mismatched form context')
  const candidates:{i:number;quality:number}[]=[]
  for(let i=10;i<=n-10;i++){
    if(p[i]<threshold-.16||p[i]<p[i-1]||p[i]<=p[i+1])continue
    const quality=p[i]+.16*(roleContrast(roles,n,i)-.42)
    if(quality>=threshold)candidates.push({i,quality})
  }
  const picked=new Uint8Array(n)
  function separate(i:number,j:number){
    const d=Math.abs(i-j)
    if(d<9)return false
    // A close pair must have two confident tops and a deep enough
    // minimum between them. One smeared transition gets one vote.
    let low=1
    for(let k=Math.min(i,j)+1;k<Math.max(i,j);k++)low=Math.min(low,p[k])
    return low<.2+.22*d/32&&Math.min(p[i],p[j])>.93-.17*d/32
  }
  const out:number[]=[]
  for(const {i} of candidates.sort((a,b)=>b.quality-a.quality)){
    let allow=true
    for(let j=Math.max(0,i-31);j<Math.min(n,i+32);j++)
      if(picked[j]&&!separate(i,j)){allow=false;break}
    if(!allow)continue
    picked[i]=1
    out.push(localize(p,i))
  }
  return out.sort((a,b)=>a-b)
}
