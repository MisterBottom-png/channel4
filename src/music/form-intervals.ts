/** Connect structural peaks on their own quarter-second clock.
 * A local change of role or a recurring gap elsewhere can support a peak.
 * The two peaks under consideration never get credit for repeating their
 * own gap. Sequence matching distinguishes an uninterrupted harmonic loop
 * from a repeat that newly starts or ends. No beat count or grid snapping. */
import {clamp,smooth} from '../math.ts'
import {localize,roleContrast} from './form-peaks.ts'

const radius=272
interface Node {i:number;phase:number;x:number;role:number;w:number;level:number}

function* profile(x:Float32Array,rate:number,n:number){
  // Normalize subframe pitch profiles. A held sonority on its own
  // has low information. Compare the changes inside it as well.
  const width=15
  const body=new Float32Array(n*width)
  for(let i=0;i<n;i++){
    if(!(i%256))yield .10+.29*i/n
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

/** Only an interval repeated by other pairs is good spacing evidence.
 * Preserve close, sharply separated peaks in the candidate set. */
function* intervals(p:Float32Array,roles:Float32Array){
  const n=p.length,points:Node[]=[]
  if(roles.length!==7*n)throw Error('Missing function activations')
  const period=new Float32Array(199)
  let pairs=0
  for(let i=10;i<=n-10;i++){
    if(i%256===0)yield .046*i/n
    if(p[i]<.20||p[i-1]>p[i]||p[i+1]>=p[i])continue
    let strongest=0
    for(let k=i-5;k<=i+5;k++)strongest=Math.max(strongest,p[k])
    const level=Math.max(0,(p[i]-.24)/.76)
    const role=roleContrast(roles,n,i)
    const phase=localize(p,i)*4
    const weight=level**2*Math.exp(-16*(strongest-p[i]))
    for(let j=points.length-1;j>=0;j--){
      const distance=phase-points[j].phase
      if(distance>202)break
      if(distance<18)continue
      const w=weight*points[j].w
      pairs+=w
      const t=Math.round(distance)
      for(let d=Math.max(18,t-4);d<=Math.min(t+4,period.length-1);d++)
        period[d]+=w*Math.exp(-.32*(distance-d)**2)
    }
    points.push({i,phase,x:p[i],w:weight,role,level:0})
  }
  const average=pairs*3.13/(period.length-18)
  let top=0
  for(let d=0;d<period.length;d++){
    period[d]=Math.max(0,period[d]-average*Math.max(.2,1-d/n))
    top=Math.max(top,period[d])
  }
  for(const [j,q] of points.entries()){
    if(!(j%256))yield .046+.052*j/points.length
    let recurring=0
    for(let k=Math.max(0,j-32);k<=Math.min(points.length-1,j+32);k++){
      const b=points[k],d=Math.round(Math.abs(b.phase-q.phase))
      if(d<18||d>=period.length)continue
      const other=Math.max(0,period[d]-b.w*q.w)
      recurring=Math.max(recurring,clamp(other/(top+.25))*b.w)
    }
    q.level=q.x+.16*(q.role-.42)+.48*(recurring-.28)
  }
  return points.filter(q=>q.x>.27)
}

/** Optimize a compatible path, including a no-change option. Prefix
 * maxima handle long, undecided passages without requiring an edge.
 * Storage grows with time, never with the square of the song length. */
export function* intervalSteps(p:Float32Array,roles:Float32Array,x:Float32Array,rate:number,
  cutoff:number,amount=.08,method:'coherent'|'analog'='coherent'){
  const points=yield* intervals(p,roles)
  const n=points.length
  if(!n)return []
  const compare=yield* profile(x,rate,p.length)
  const bonus=method==='coherent'
  const prior=new Float32Array(radius+6)
  let sum=0,high=0
  if(bonus){
    for(const [i,t] of points.entries()){
      if(i%128===0)yield .4+.08*i/n
      for(let j=i-1;j>=0;j--){
        const u=points[j],d=t.phase-u.phase
        if(d>radius)break
        if(d<13)continue
        const vote=t.w*u.w
        sum+=vote
        const s=.68+.007*d
        for(let k=Math.floor(d-3*s);k<=Math.ceil(d+3*s)&&k<prior.length;k++)
          prior[k]+=vote*Math.exp(-.5*((k-d)/s)**2)
      }
    }
    const average=sum*4/(radius-13)
    for(let k=0;k<prior.length;k++){
      prior[k]=Math.max(0,prior[k]-average*Math.max(.2,1-k/p.length))
      high=Math.max(high,prior[k])
    }
  }
  const value=new Float64Array(n),best=new Int32Array(n+1).fill(-1)
  const previous=new Int32Array(n)
  let from=0
  for(let i=0;i<n;i++){
    if(i%16===0)yield .48+.52*i/n
    const q=points[i]
    while(q.phase-points[from].phase>radius+1)from++
    let prev=best[from]
    let highest=prev<0?0:value[prev]
    let flow=0,reset=0,analog=0
    for(let j=from;j<n;j++){
      if(i===j)continue
      const v=points[j],d=Math.abs(q.phase-v.phase)
      if(d>radius+1)break
      let structural=0
      if(v.w>.04&&d>=15){
        const [l,r]=compare(q.i,v.i)
        const match=Math.max(l,r)
        structural=Math.abs(l-r)*smooth(.28,.65,match)
        const m=.32+.68*Math.sqrt(v.w)
        flow=Math.max(flow,Math.min(l,r)*m)
        reset=Math.max(reset,structural*m)
        analog=Math.max(analog,(smooth(.32,.68,match)*.33+structural)*v.w)
      }
      if(j>=i||value[j]<=0||!compatible(q,v,p))continue
      let util=value[j]
      if(bonus){
        const hyp=Math.sqrt(v.w*q.w)
        const similar=clamp((prior[Math.round(d)]-q.w*v.w)/(high+.25))
        const support=similar*(.3+.7*hyp)
        const agreement=structural*(.5+.5*hyp)
        util+=amount*(support+.44*agreement-.19)
      }
      if(util>highest){prev=j;highest=util}
    }
    const stable=smooth(.28,.64,flow)*(1-smooth(.11,.47,reset))*(1-smooth(.20,.65,q.role))
    const score=q.level-cutoff+amount*(bonus?.46*(analog-.20)-.34*stable:analog-.20)
    value[i]=score+highest
    previous[i]=prev
    const b=best[i]
    best[i+1]=value[i]>(b<0?0:value[b])?i:b
  }
  const boundaries:number[]=[]
  for(let j=best[n];j>=0;j=previous[j])boundaries.push(.25*points[j].phase)
  return boundaries.reverse()
}
