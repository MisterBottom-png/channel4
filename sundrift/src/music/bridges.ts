/** Consolidate otherwise ambiguous crossing or reflection decisions.
 * Search from two converging resolved tracklets to diverging ones. The
 * measured observations may swap hands but never appear in two streams.
 * A third unrelated neighbor and a flat/common spectrum are valid cases.
 * The lookahead is bounded, idle frames need no linear algebra. */
import { clamp } from '../math.ts'
import { HARMONICS as H, OPTIONS as K, SOURCES as N, type Field } from './field.ts'
import type { Strand, StreamOptions } from './streams.ts'

const radius=20
type Endpoint=ReturnType<typeof endpoint>
function endpoint(){
  return {h:new Float64Array(H),center:0,slope:0,pan:0,rms:0,first:0,last:0}
}
function fit(a:Endpoint,x:Field,v:Strand,f:number,step:number){
  const n=x.count
  let sum=0,t=0,tt=0,ty=0,w=0,p=0,yy=0
  a.h.fill(0)
  for(let j=0;j<=radius;j++){
    const u=f+j*step
    if(u<0||u>=n||v.sample[u]<0)continue
    const key=u*K+v.sample[u],y=x.frequency[key],z=u-f
    if(!w)a.first=y
    a.last=y
    t+=z;tt+=z*z;ty+=z*y;sum+=y;yy+=y*y;w++
    p+=x.position?.[key]??0
    for(let d=0;d<H;d++)a.h[d]+=x.spectrum[H*key+d]
  }
  if(w<radius*.73)return false
  const b=(ty*w-sum*t)/(tt*w-t*t)
  a.center=(sum-b*t)/w;a.slope=b
  a.rms=Math.sqrt(Math.max(0,yy-a.center*sum-b*ty)/w)
  if(a.rms>Math.max(2.1,.018*a.center)||Math.abs(b)>a.center*.012)return false
  a.pan=p/(w*127)
  let power=0
  for(let d=0;d<H;d++)power+=a.h[d]*a.h[d]
  const scale=1/Math.sqrt(power||1)
  for(let d=0;d<H;d++)a.h[d]*=scale
  return true
}
function mismatch(a:Endpoint,b:Endpoint,opt:StreamOptions){
  let e=0
  if(!opt.plain)for(let j=0;j<H;j++)e+=(a.h[j]-b.h[j])**2
  return e+(opt.mono?0:.45*(a.pan-b.pan)**2)
}
function change(v:Strand,w:Strand,f:number){
  const i=v.sample[f],p=v.pitch[f],a=v.presence[f],b=v.confidence[f]
  v.sample[f]=w.sample[f];v.pitch[f]=w.pitch[f]
  v.presence[f]=w.presence[f];v.confidence[f]=w.confidence[f]
  w.sample[f]=i;w.pitch[f]=p;w.presence[f]=a;w.confidence[f]=b
}

/** Collapse spurious one-frame slot exchanges only at unambiguous edges.
 * Both endpoints must be each other's exclusive neighbors. Retain the
 * joint solution in a crossing or across missing observations. */
function* exclusive(lines:Strand[],n:number){
  const order=lines.slice(),source=lines.slice()
  for(let f=1;f<n;f++){
    if((f&511)===0)yield f/n
    for(let i=0;i<N;i++){
      const a=lines[i].pitch[f-1]
      if(!a||Math.abs(order[i].pitch[f]-a)<.69)continue
      let hit=-1,good=true
      for(let j=0;j<N;j++)if(Math.abs(order[j].pitch[f]-a)<.69){
        if(hit<0)hit=j
        else good=false
      }
      if(!good||hit<0)continue
      const b=order[hit].pitch[f]
      for(let j=0;j<N;j++)if(j!==i&&Math.abs(lines[j].pitch[f-1]-b)<.69)good=false
      if(good&&Math.abs(a-b)<.47){
        const prev=order[i];order[i]=order[hit];order[hit]=prev
      }
    }
    for(let k=0;k<N;k++)if(source[k]!==order[k]){
      const p=source.indexOf(order[k])
      change(lines[k],lines[p],f)
      const temp=source[k];source[k]=source[p];source[p]=temp
    }
    for(let k=0;k<N;k++)source[k]=lines[k]
  }
}

export function* resolveCrossings(lines:Strand[],x:Field,opt:StreamOptions){
  const n=x.count
  for(const p of exclusive(lines,n))yield .1*p
  const source=lines.slice(),order=lines.slice()
  const a=endpoint(),b=endpoint(),c=endpoint(),d=endpoint()
  const done=new Int32Array(N)
  // Re-map the suffix in one pass so a long song with many crossings
  // costs linear time. Scratch buffers are one row per source.
  let start=0
  function commit(end:number){
    for(let j=start;j<end;j++){
      for(let k=0;k<N;k++)if(source[k]!==order[k]){
        const p=source.indexOf(order[k])
        change(lines[k],lines[p],j)
        const temp=source[k];source[k]=source[p];source[p]=temp
      }
      for(let k=0;k<N;k++)source[k]=lines[k]
    }
    start=end
  }
  for(let f=radius;f<n-radius;f++){
    if((f&255)===0){commit(f-radius);yield .1+.9*f/n}
    let left=-1,right=-1
    for(let s=0;s<N&&left<0;s++){
      if(done[s]>f||order[s].sample[f]<0)continue
      const u=order[s].pitch[f]
      for(let r=0;r<N;r++){
        if(s===r||done[r]>f||order[r].sample[f]<0)continue
        const delta=order[r].pitch[f]-u
        if(delta<.82||delta>2.65)continue
        if(!fit(a,x,order[s],f,-1)||!fit(b,x,order[r],f,-1))continue
        const separation=b.center-a.center
        if(separation<Math.max(16,.057*a.center)||separation>Math.max(28,.104*a.center))continue
        const closing=a.slope-b.slope
        if(closing<.3||closing<.12*(a.rms+b.rms))continue
        const intercept=separation/closing
        if(intercept<4||intercept>32)continue
        left=s;right=r;break
      }
    }
    if(left<0)continue
    const dt=(b.center-a.center)/(a.slope-b.slope),meeting=a.center+dt*a.slope
    // Follow at most about three seconds past an ambiguous window.
    const lo=f+Math.floor(1.37*dt),hi=Math.min(n-radius,f+Math.ceil(2.4*dt)+36)
    const threshold=Math.max(15,.059*meeting)
    let best=Infinity,when=0,incoming=-1,outgoing=-1,reflection=false,delay=0
    for(let g=lo;g<hi;g++){
      if(when&&g>when+9)break
      for(let l=0;l<N;l++){
        if(order[l].sample[g]<0||!fit(c,x,order[l],g,1)||Math.abs(c.center-meeting)>1.65*threshold)continue
        for(let r=0;r<N;r++){
          if(l===r||order[r].sample[g]<0||!fit(d,x,order[r],g,1))continue
          const gap=d.center-c.center,spread=d.slope-c.slope
          if(gap<threshold||gap>2.05*threshold||spread<.26||spread<.12*(c.rms+d.rms))continue
          const since=gap/spread,end=c.center-c.slope*since,hidden=g-f-dt-since
          if(hidden<-.56*dt||hidden>39||Math.abs(end-meeting)>Math.max(6,.024*meeting))continue
          const turn=mismatch(a,c,opt)+mismatch(b,d,opt)
          const straight=mismatch(a,d,opt)+mismatch(b,c,opt)
          const reflected=straight>turn+.070
          const lft=reflected?c:d,rgt=reflected?d:c
          const error=Math.abs(a.slope-(reflected?-1:1)*lft.slope)+Math.abs(b.slope-(reflected?-1:1)*rgt.slope)
          if(error>Math.max(.75,.58*(a.slope-b.slope+spread)))continue
          const score=.055*Math.abs(end-meeting)+.035*(c.rms+d.rms)+.23*error+
            Math.min(straight,turn)+.0045*Math.abs(hidden)
          if(score>=best||score>.92)continue
          best=score;when=g;reflection=reflected;delay=Math.max(0,hidden)
          incoming=reflected?l:r;outgoing=reflected?r:l
        }
      }
    }
    if(!when){
      done[left]=done[right]=f+3
      continue
    }
    commit(f+1)
    // Between the endpoints, assign only actual observed maxima. Lower
    // confidence at contact, including a real unison held for many frames.
    const flip=reflection?-1:1
    let lone=0,reliable=0
    for(let j=f+1;j<when;j++){
      const dx=j-f-dt,travel=dx<0?dx:flip*Math.max(0,dx-delay)
      const loHz=meeting+a.slope*travel,hiHz=meeting+b.slope*travel
      const tolerance=Math.max(6,meeting*.029)
      let error=2*tolerance,i1=-1,i2=-1
      for(let k=-1;k<N;k++){
        if(k>=0&&order[k].sample[j]<0)continue
        const first=k<0?tolerance:Math.abs(loHz-x.frequency[j*K+order[k].sample[j]])
        if(first>tolerance)continue
        for(let l=-1;l<N;l++){
          if(l>=0&&(l===k||order[l].sample[j]<0))continue
          const second=l<0?tolerance:Math.abs(hiHz-x.frequency[j*K+order[l].sample[j]])
          const trial=first+second
          if(second<=tolerance&&trial<error){error=trial;i1=k;i2=l}
        }
      }
      // In a sustained single-peak interval, identify a continuing line
      // from both shoulders together. One merged frame alone is weak.
      if((i1<0)!==(i2<0)&&Math.abs(loHz-hiHz)>tolerance*.63){
        const id=i1<0?i2:i1
        const hz=x.frequency[j*K+order[id].sample[j]]
        const delta=Math.abs(hiHz-hz)-Math.abs(loHz-hz)
        lone+=clamp(delta/tolerance,-1,1);reliable++
      }
      if(i1>=0&&i2>=0&&i1!==left){
        change(order[left],order[i1],j)
        if(i2===left)i2=i1
      }
      if(i1>=0&&i2>=0&&i2!==right)change(order[right],order[i2],j)
      const resolved=clamp(Math.abs(loHz-hiHz)/threshold)
      order[left].confidence[j]*=.49+.51*resolved
      order[right].confidence[j]*=.49+.51*resolved
    }
    if(reliable>=2&&Math.abs(lone)>.37*reliable){
      const on=lone>0?left:right,off=lone>0?right:left
      for(let j=f+1;j<when;j++){
        if(order[on].sample[j]>=0||order[off].sample[j]<0)continue
        const actual=x.frequency[j*K+order[off].sample[j]]
        const dx=j-f-dt,travel=dx<0?dx:flip*Math.max(0,dx-delay)
        if(Math.abs(actual-meeting-(on===left?a:b).slope*travel)<Math.max(6,meeting*.03))
          change(order[on],order[off],j)
      }
    }
    commit(when)
    if(incoming!==left){
      const temp=order[left];order[left]=order[incoming];order[incoming]=temp
      if(outgoing===left)outgoing=incoming
    }
    if(outgoing!==right){
      const temp=order[right];order[right]=order[outgoing];order[outgoing]=temp
    }
    f=when
    done[left]=done[right]=f+radius
  }
  commit(n)
}
