/** Candidate arcs between two internal changes, independent of tempo or
 * meter. The feature sequence always uses seconds. Leave out the point
 * pair itself when evaluating the salience of an interval length. */
import {field} from './cycles-trial.ts'
import {clamp,smooth} from '../../../src/math.ts'

const radius=272
type Node=ReturnType<typeof field>['point'][number]
export type Kind='near'|'strength'|'analog'|'same'|'path'|'snap'|'coherent'|'partial'|'large'
type Arc={index:number;pair:number;agreement:number}

function features(x:Float32Array,rate:number,n:number){
  // Normalize subframe pitch profiles. A held sonority on its own
  // has low information. Compare the changes inside it as well.
  const width=15
  const body=new Float32Array(n*width)
  for(let i=0;i<n;i++){
    const a=Math.round(i*rate*.25),b=Math.min(x.length/12,Math.round((i+1)*rate*.25))
    const row=i*width
    for(let j=a;j<b;j++){
      let total=0,sq=0
      for(let k=0;k<12;k++){const v=x[12*j+k];total+=v;sq+=v*v}
      const q=1/Math.sqrt(sq+.0000001)
      let rough=0
      for(let k=0;k<12;k++){
        body[row+k]+=x[12*j+k]*q
        if(j)rough+=((x[12*j+k]-x[12*j+k-12])*q)**2
      }
      body[row+12]+=total*q/3
      body[row+13]+=Math.sqrt(Math.min(1,rough))
    }
    const w=1/Math.max(1,b-a)
    let m=0,len=0
    for(let k=0;k<14;k++){body[row+k]*=w;if(k<12)m+=body[row+k]/12}
    for(let k=0;k<12;k++)len+=(body[row+k]-=m)**2
    const scale=1/Math.sqrt(.07+len)
    for(let k=0;k<12;k++)body[row+k]*=scale
    body[row+14]=Math.sqrt(len)
  }
  function comparison(a:number,b:number){
    const from=Math.max(0,Math.min(20,a, b)),until=Math.max(0,Math.min(20,n-a,n-b))
    let l=0,r=0
    for(let j=-from;j<until;j++){
      const m=(a+j)*width,z=(b+j)*width
      let d=0
      for(let k=0;k<12;k++)d+=body[m+k]*body[z+k]
      const v=Math.abs(body[m+12]-body[z+12])+Math.abs(body[m+13]-body[z+13])+Math.abs(body[m+14]-body[z+14])
      const sim=smooth(.03,.94,d)*(.6+.4*Math.exp(-2*v))
      if(j>=0)r+=sim
      else l+=sim
    }
    return [l/Math.max(12,from),r/Math.max(12,until)]
  }
  return comparison
}
function compatible(x:Node,y:Node,p:Float32Array){
  const d=x.i-y.i
  if(d>=32)return true
  if(d<9)return false
  let low=1
  for(let j=y.i+1;j<x.i;j++)low=Math.min(low,p[j])
  return low<.2+.22*d/32&&Math.min(x.x,y.x)>.93-.17*d/32
}
export function graph(p:Float32Array,roles:Float32Array,x:Float32Array,rate:number){
  const {point}=field(p,roles)
  const nodes=point.filter(q=>q.x>.27)
  const comparison=features(x,rate,p.length)
  const prior=new Float32Array(radius+6)
  let sum=0
  for(const [i,t] of nodes.entries())for(let j=i-1;j>=0;j--){
    const u=nodes[j],d=t.phase-u.phase
    if(d>radius)break
    if(d<13)continue
    const vote=t.w*u.w
    sum+=vote
    const s=.68+.007*d
    for(let k=Math.floor(d-3*s);k<=Math.ceil(d+3*s)&&k<prior.length;k++)
      prior[k]+=vote*Math.exp(-.5*((k-d)/s)**2)
  }
  const average=sum*4/(radius-13)
  let high=0
  for(let i=0;i<prior.length;i++){
    prior[i]=Math.max(0,prior[i]-average*Math.max(.2,1-i/p.length))
    high=Math.max(high,prior[i])
  }
  const scored=nodes.map((q,i)=>{
    const edges:Arc[]=[]
    let before=0,after=0,flow=0,analog=0,area=0,ct=0,reset=0,sub=0
    let shift=0,stakes=0
    for(let j=i;j>=0;j--)if(q.phase-nodes[j].phase>radius+1){before=j+1;break}
    for(let j=before;j<nodes.length;j++){
      const v=nodes[j],d=Math.abs(q.phase-v.phase)
      if(d>radius+1)break
      if(i===j)continue
      const k=Math.round(d)
      if(d<48&&d>8){area+=v.w;ct++}
      const similar=clamp((prior[k]-q.w*v.w)/(high+.25))
      const [l,r]=v.w>.04&&d>=15?comparison(q.i,v.i):[0,0]
      const same=Math.min(l,r)
      const match=Math.max(l,r)
      const contrast=Math.abs(l-r)
      const m=(.32+.68*Math.sqrt(v.w))
      const structural=contrast*smooth(.28,.65,match)
      flow=Math.max(flow,same*m)
      reset=Math.max(reset,structural*m)
      analog=Math.max(analog,(smooth(.32,.68,match)*.33+structural)*v.w)
      if(j<i){
        if(!compatible(q,v,p))continue
        const hyp=Math.sqrt(v.w*q.w)
        const agreement=similar*(.3+.7*hyp)
        edges.push({index:j,pair:agreement,agreement:structural*(.5+.5*hyp)})
      }
      const weight=v.w*similar**1.5
      if(j>i)after=Math.max(after,weight)
      if(d>=15&&v.w>.05){
        let e=0,mass=0
        for(let z=Math.max(1,k-2);z<=k+2;z++){
          const own=q.w*v.w*Math.exp(-.5*((z-d)/(.68+.007*d))**2)
          const strength=Math.max(0,prior[z]-own)
          const w=(strength/(high+.1))**2*Math.exp(-.4*(z-d)**2)
          e+=w*(z-d);mass+=w
        }
        shift+=weight*(j<i?1:-1)*e
        stakes+=weight*mass
      }
    }
    let base=0
    for(let j=Math.max(0,q.i-18);j<=Math.min(q.i+18,p.length-1);j++)if(Math.abs(j-q.i)>4){
      base+=p[j];sub++
    }
    const level=q.x+.16*(q.role-.42)+.48*(q.recurring-.28)
    return {i:q.i,phase:q.phase,before,edges,level,shift:shift/(.35+stakes),
      local:.13-base/Math.max(1,sub),crowded:clamp(.42-area*.23,-1,.42),
      flow,reset,analog,after,role:q.role,strict:q.x,weight:q.weight,n:ct}
  })
  return scored
}
export type Graph=ReturnType<typeof graph>

/** Prefix maxima are used once a point has no admissible local arc.
 * In particular, after a very long silence the prefix carries no cost
 * and cannot import the spacing of a previous passage. */
export function solveG(nodes:Graph,variant:Kind,cutoff:number,coef:number){
 const n=nodes.length
 const value=new Float64Array(n),best=new Int32Array(n+1).fill(-1)
 const prior=new Int32Array(n)
 for(let i=0;i<n;i++){
   const a=nodes[i]
   let score=a.level-cutoff
   const stable=smooth(.28,.64,a.flow)*(1-smooth(.11,.47,a.reset))*(1-smooth(.2,.65,a.role))
   if(variant==='same')score-=coef*stable
   if(variant==='near')score+=coef*a.crowded
   if(variant==='analog')score+=coef*(a.analog-.20)
   if(variant==='strength')score+=coef*a.local
   if(variant==='coherent')score+=coef*(.46*(a.analog-.20)-.34*stable)
   if(variant==='partial')score+=coef*((a.role-.4)*.26+a.weight)
   if(variant==='large')score+=coef*(.24*(a.analog-.20)-.55*stable+.32*a.crowded)
   let j=best[a.before]
   let highest=j<0?0:value[j]
   for(const e of a.edges){
     if(value[e.index]<=0)continue
     let bonus=0
     if(variant==='path')bonus=coef*(e.pair-.16)
     if(variant==='coherent'||variant==='large')bonus=coef*(e.pair+.44*e.agreement-.19)
     if(variant==='partial')bonus=coef*(e.agreement-.08)
     const util=value[e.index]+bonus
     if(util>highest){j=e.index;highest=util}
   }
   value[i]=score+highest
   prior[i]=j
   const b=best[i]
   best[i+1]=value[i]>(b<0?0:value[b])?i:b
 }
 const result:number[]=[]
 for(let j=best[n];j>=0;j=prior[j]){
   const q=nodes[j]
   result.push(.25*(q.phase+(variant==='snap'?coef*q.shift:0)))
 }
 return result.reverse()
}
