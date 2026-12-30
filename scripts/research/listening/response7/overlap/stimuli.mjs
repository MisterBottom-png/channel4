/** Training-only laboratory controls. One independent, unmetered scene,
 * one intervention time, eight alternative mixes. No instruments, tags
 * or alternative renditions are visible to the detector. */
import {strict as assert} from 'node:assert'
import {instruments} from '../../percussion/mixes.mjs'
import {excitation} from '../../percussion/nuisances.mjs'
import {random} from '../../controls.mjs'

const hz=48000,step=240
export const modes=['repeat','varied','takes']
export function training(folder){
  const {bank}=instruments(folder,'train')
  return ['rusty','unruly'].map(name=>[0,1,2].map(k=>{
     const set=bank.filter(t=>t.name===name&&t.kind===k)
     assert(set.length>=12&&new Set(set.map(v=>v.id)).size===set.length)
     return set.map(v=>v.x)
  }))
}

function shape(x,rate,air){
   const y=new Float32Array(Math.min(Math.floor((x.length-1)/rate),38000))
   let peak=0,power=0,maximum=0,a=0
   for(let j=0;j<y.length;j++){
      const t=j*rate,i=Math.floor(t)
      const v=x[i]+(t-i)*(x[i+1]-x[i])
      a+=.36*(v-a)
      const out=y[j]=a+air*(v-a)
      peak=Math.max(peak,Math.abs(out))
      power+=out*out
      if(j%step===step-1){maximum=Math.max(maximum,power);power=0}
   }
   assert(peak>0&&maximum>0)
   // Match the existing single-excitation onset convention, independent
   // of the detector and subsequent gain, interference or other hits.
   let anchor=-1
   power=0
   for(let j=0;j<y.length;j++){
      y[j]/=peak
      power+=y[j]*y[j]
      if(j%step===step-1){
         if(anchor<0&&power>=.075**2*maximum/(peak*peak))anchor=j+1-step
         power=0
      }
   }
   assert(anchor>=0)
   return {y,anchor}
}

export function scene(kits,j,mode,voices=null){
   assert(modes.includes(mode)||mode==='empty')
   const rng=random(Math.imul(390701+j,287389)),range=(a,b)=>a+(b-a)*rng()
   function shuffled(a){
      const t=a.slice()
      for(let k=t.length-1;k>0;k--){
         const i=Math.floor((k+1)*rng())
         ;[t[k],t[i]]=[t[i],t[k]]
      }
      return t
   }
   const pool=kits[j%2].map(shuffled),next=[0,0,0]
   // Random timing and independent spectral variations within one kit.
   // All three conditions consume the same random draws.
   const rate=[0,1,2].map(()=>2**range(-.10,.10))
   const colour=[0,1,2].map(()=>2**range(-.58,.58))
   function strike(k){
      const take=next[k]++,source=voices?voices[k]:pool[k][mode==='takes'?take:0]
      const speed=2**range(-.036,.036),air=2**range(-.35,.35)
      const baseSpeed=voices?1:rate[k],baseColour=voices?1:colour[k]
      if(mode==='repeat')return shape(source,baseSpeed,baseColour)
      return shape(source,baseSpeed*speed,baseColour*air)
   }
   const wash=(j>>1)%2===1, drive=(j>>2)%2===1?1.6:0
   const spread=(j>>3)%2===1
   const layout=shuffled([1,1,1,1,2,2,2,2,4,4,4,4,3,5,6])
   const events=[]
   let t=.18
   const timing=layout.map(()=>Math.round((t+=range(.225,.432))*hz))
   const center=step*Math.round((t+range(.66,.95))*hz/step)
   const n=center+Math.round(.85*hz)
   const bed=new Float32Array(n)
   const add=({y,anchor},time,level,dest)=>{
      for(let i=0,u=time-anchor;i<y.length&&u<n;i++,u++)if(u>=0)dest[u]+=level*y[i]
   }
   const noise=10**range(-5,-3)
   for(let i=0;i<n;i++)bed[i]=(rng()-.5)*noise
   function nuisance(i,at,level){
      const k=[5,3,6,8,7][i%5]
      const x=excitation(k,821401+107*j+i,'train')
      add(shape(x,1,1),at,level,bed)
   }
   for(const [i,mask] of layout.entries()){
      const at=timing[i]
      for(let k=0;k<3;k++)if(mask&(1<<k)){
         const x=strike(k),level=range(.25,.68)
         if(mode!=='empty'){
            add(x,at,level,bed)
            events.push([k,at/hz])
         }else nuisance(3*i+k,at,level)
      }
      if(i%4===0)nuisance(50+i,at+Math.round(range(-.07,.04)*hz),.14)
   }
   const prior=center-Math.round(range(.155,.31)*hz)
   const last=strike(2)
   if(wash&&mode!=='empty'){
      add(last,prior,.59,bed)
      events.push([2,prior/hz])
   }
   nuisance(71+j%5,center+Math.round(range(-.033,.018)*hz),range(.03,.24))
   const added=[]
   const parts=[0,1,2].map(k=>{
      const u=new Float32Array(n)
      const jitter=Math.round(range(-.014,.014)*hz)
      const at=center+(spread?jitter:0)
      const level=k===0?range(.30,.70):k===1?range(.08,.51):range(.064,.30)
      add(strike(k),at,level,u)
      added.push(at/hz)
      return u
   })
   if(mode==='takes')assert(next.every((v,k)=>v<=pool[k].length))
   // One peak bound across all eight subsets. Nonlinear processing and
   // recording gain remain unchanged even when a source is removed.
   let peak=0
   for(let i=0;i<n;i++){
      const a=parts[0][i],b=parts[1][i],c=parts[2][i]
      peak=Math.max(peak,bed[i]+Math.max(a,0)+Math.max(b,0)+Math.max(c,0),
                    -bed[i]-Math.min(a,0)-Math.min(b,0)-Math.min(c,0))
   }
   const gain=.8/(drive?Math.tanh(peak*drive):peak)
   return {mode,wash,spread,drive,added,render(mask){
      assert(mode!=='empty'||mask===0)
      const x=bed.slice(),truth=events.slice()
      for(const k of [0,1,2])if(mask&(1<<k)){
         for(let j=0;j<n;j++)x[j]+=parts[k][j]
         truth.push([k,added[k]])
      }
      for(let i=0;i<n;i++)x[i]=gain*(drive?Math.tanh(drive*x[i]):x[i])
      return {x,truth:truth.sort((a,b)=>a[1]-b[1])}
   }}
}
