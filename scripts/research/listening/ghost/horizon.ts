/** Extra class corrections for SDH5 type 6. Per-file templates exclude
 * ±250 ms around the event being tested. No state persists across songs. */
import type {OnsetInput} from '../../../../src/music/transients.ts'
const unit=(u:number)=>Math.min(1,Math.max(0,u))
export interface Vote{head:Float64Array;gain:Float64Array;value:Float64Array}
export function enhance(list:OnsetInput[],score:Float64Array,raw:Float64Array,split:Float64Array,rules:Float64Array[],extra?:Vote){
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
    while(frame-list[lo].frame>148)lo++
    while(hi<n&&list[hi].frame-frame<=148)hi++
    current.set(totals)
    rival.fill(0);local.fill(0);ring.fill(0)
    let active=0,high=0,proof=0
    for(let j=lo;j<hi;j++){
       const y=list[j],delay=frame-y.frame,d=Math.abs(delay)
       if(d>8){
          const q=Math.min(1,(d-8)/5,(149-d)/60)
          for(let k=0;k<3;k++)proof=Math.max(proof,q*raw[j*3+k])
       }
       if(d>144)continue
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
        if(r.length===14){
        score[t]+=r[7]*small*prior*outside
        score[t]+=r[8]*(.36+.64*refresh)*contrast*outside*prior
        score[t]-=r[9]*Math.max(0,neighbor-other)*(1-raw[t])+r[10]*split[t]
        score[t]-=r[11]*Math.max(0,other-.22)*unit((other-raw[t]+.22)*1.5)
        score[t]-=r[12]*Math.max(ring[k],Math.max(ring[a],ring[b])*.5)*(1-refresh)*(.45+.55*low)
        }
        const size=current[k*7+6]
        let match=0
        if(size>.10){
           let cosine=0,denom=1e-8
           for(let m=0;m<6;m++){
              const u=current[k*7+m]
              cosine+=u*x[6*m+4];denom+=u*u
           }
           const cosineWeight=Math.max(-1,Math.min(1,(cosine/Math.sqrt(denom)-.86)*4))
           match=cosineWeight*unit(size/2)*(.52+.48*duty)
           if(r.length===14)score[t]+=r[13]*match
        }
        if(extra){
           if(k!==1)continue
           // Evaluate evidence only from the same acoustic proposal,
           // its local neighborhood and the current file's supports.
           const w=extra.head,tune=extra.gain,h=extra.value
           const mass=x[40],weight=unit((mass-.39)*4)
           let back=0,after=0
           for(let m=0;m<5;m++){back+=x[307+m];after+=x[325+m]}
           const bed=unit((.895-back/5)*2.2),tail=unit((after/5-.22)*2.8)
           const below=unit((.60-mass)*4)*unit((.62-rise)*3)
           const alone=1-unit(other*3)
           const local=below*alone*unit(1.3*proof)
           const side=unit(2*(other-raw[t]+.18))
           let q=h[i]-w[0]*bed-w[1]*tail-w[2]*other+w[3]*local-w[4]*tail*(1-weight)-w[5]*weight-w[6]*side
           q+=w[7]*small*prior*outside+w[8]*(.36+.64*refresh)*contrast*outside*prior
           q-=w[9]*Math.max(0,neighbor-other)*(1-raw[t])+w[10]*split[t]
           q-=w[11]*Math.max(0,other-.22)*unit((other-raw[t]+.22)*1.5)
           q-=w[12]*Math.max(ring[k],Math.max(ring[a],ring[b])*.5)*(1-refresh)*(.45+.55*low)
           q+=w[13]*match
           const unsure=unit(1.63*(1-raw[t]))
           score[t]+=tune[0]*Math.min(4,Math.max(0,q+.1))*(1-unit(other*2.7))*unsure
           score[t]+=tune[1]*Math.min(3.75,Math.max(0,q+1.6))*unit((small+(.36+.64*refresh)*contrast)*outside*prior)
           score[t]-=tune[2]*Math.min(3.5,Math.max(0,-q-1))*other*unsure
           score[t]+=tune[3]*Math.max(-3,Math.min(3,q))*unsure
        }
    }
 }
}
