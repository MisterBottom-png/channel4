/** Extra class corrections for SDH5 type 6. Per-file templates exclude
 * ±250 ms around the event being tested. No state persists across songs. */
import type {OnsetInput} from '../../../../src/music/transients.ts'
const unit=(u:number)=>Math.min(1,Math.max(0,u))
export function enhance(list:OnsetInput[],score:Float64Array,raw:Float64Array,split:Float64Array,rules:Float64Array[]){
 const n=list.length
 const fresh=new Float64Array(3*n),totals=new Float64Array(21),current=new Float64Array(21)
 for(let k=0;k<3;k++){
   let prev=-1
   for(let i=0;i<n;i++){
      const other=Math.max(raw[3*i+(k+1)%3],raw[3*i+(k+2)%3])
      const p=raw[3*i+k],w=Math.min(1,(p-.73)/.23,(p-other-.15)/.4)
      if(w<=0)continue
      if(prev>=0&&list[i].frame-list[prev].frame<18){
         if(w<=fresh[3*prev+k])continue
         fresh[3*prev+k]=0
      }
      prev=i
      fresh[3*i+k]=w
   }
   for(let i=0;i<n;i++){
      const w=fresh[3*i+k]
      if(w<=0)continue
      totals[k*7+6]+=w
      for(let m=0;m<6;m++)totals[k*7+m]+=w*list[i].values[6*m+4]
   }
 }
 const rival=new Float64Array(3),local=new Float64Array(3),ring=new Float64Array(3)
 let lo=0,hi=0
 for(let i=0;i<n;i++){
    const {frame,values:x}=list[i]
    while(frame-list[lo].frame>144)lo++
    while(hi<n&&list[hi].frame-frame<=144)hi++
    current.set(totals)
    rival.fill(0);local.fill(0);ring.fill(0)
    let active=0,high=0
    for(let j=lo;j<hi;j++){
       const y=list[j],delay=frame-y.frame,d=Math.abs(delay)
       if(d<=50)for(let k=0;k<3;k++){
          const w=fresh[3*j+k]
          if(w<=0)continue
          for(let m=0;m<6;m++)current[7*k+m]-=w*y.values[6*m+4]
          current[7*k+6]-=w
       }
       if(!d)continue
       const v=Math.min(1,Math.max(0,(d-6)/6),(145-d)/80)
       const close=unit(1-Math.max(0,d-1)/7),tail=unit(Math.min((delay-4)/4,(42-delay)/24))
       for(let k=0;k<3;k++){
          const a=raw[3*j+k]
          rival[k]=Math.max(rival[k],close*a)
          local[k]=Math.max(local[k],v*a)
          ring[k]=Math.max(ring[k],tail*a)
          active=Math.max(active,v*a)
          high=Math.max(high,v*a*y.values[40])
       }
    }
    let rise=0,sharp=0,decay=0
    for(let k=0;k<6;k++){
        rise=Math.max(rise,x[k*6])
        if(k<5){sharp+=x[313+k]*.2;decay+=x[325+k]*.2}
    }
    const refresh=unit((sharp-.43)*3.2)
    const small=unit((.94-rise)*1.6)*unit((.69-x[40])*3.6)
    const contrast=unit((high-x[40]+.04)*2.8),low=unit((decay-.26)*2.3)
    for(let k=0;k<3;k++){
        const a=(k+1)%3,b=(k+2)%3,t=i*3+k,r=rules[k]
        const other=Math.max(raw[i*3+a],raw[i*3+b]),neighbor=Math.max(rival[a],rival[b])
        const outside=unit(1-Math.max(other,.85*neighbor)*2.8)
        const prior=unit(1.4*active),duty=unit(1.43*local[k])
        score[t]+=r[7]*small*prior*outside
        score[t]+=r[8]*(.36+.64*refresh)*contrast*outside*prior
        score[t]-=r[9]*Math.max(0,neighbor-other)*(1-raw[t])+r[10]*split[t]
        score[t]-=r[11]*Math.max(0,other-.22)*unit((other-raw[t]+.22)*1.5)
        score[t]-=r[12]*Math.max(ring[k],Math.max(ring[a],ring[b])*.5)*(1-refresh)*(.45+.55*low)
        const size=current[k*7+6]
        if(size>.10){
           let cosine=0,denom=1e-8
           for(let m=0;m<6;m++){
              const u=current[k*7+m]
              cosine+=u*x[6*m+4];denom+=u*u
           }
           const match=Math.max(-1,Math.min(1,(cosine/Math.sqrt(denom)-.86)*4))
           score[t]+=r[13]*match*unit(size/2)*(.52+.48*duty)
        }
    }
 }
}
