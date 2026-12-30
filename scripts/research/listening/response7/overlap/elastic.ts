/** Optional affine lag search on local evidence only. The original PCM,
 * proposal time and sound presented to a player are never changed. */
const span=2880,center=1440,pad=960,range=840
const sample=(x:Float32Array,f:number)=>{
   const i=Math.floor(f)
   return x[i]+(x[i+1]-x[i])*(f-i)
}

/** Search a 10 ms informative region first, then verify over 60 ms.
 * The two passes keep a bounded number of alignment hypotheses. */
export function affine(x:Float32Array,y:Float32Array){
   let best=0,from=0
   for(let j=0;j<span-480;j+=120){
      let power=0
      for(let u=j;u<j+480;u+=2)power+=x[u]*x[u]
      if(power>best){best=power;from=j}
   }
   if(best<1e-12)return null
   const indices=new Int32Array(24),weight=new Float32Array(24),where=new Int32Array(24)
   for(let j=0;j<24;j++){
      const start=from+20*j
      let i=start
      for(let u=start+2;u<start+20;u+=2)if(Math.abs(x[u])>Math.abs(x[i]))i=u
      indices[j]=i;weight[j]=x[i]
   }
   let score=0,at=0,rate=0
   for(let shift=-6;shift<=6;shift++){
      const tilt=shift/128
      for(let j=0;j<24;j++)where[j]=Math.round(indices[j]+(indices[j]-center)*tilt)
      let value=0,d=pad
      for(let off=pad-range;off<=pad+range;off++){
         let sum=0
         for(let j=0;j<24;j++)sum+=weight[j]*y[off+where[j]]
         if(sum>value){value=sum;d=off}
      }
      for(let sub=-4;sub<=4;sub++){
         const delta=sub/1024,offset=d-(from+240-center)*delta
         for(let p=-1;p<=1;p++){
            let xy=0,yy=0
            for(let j=0;j<span;j+=16){
               const v=sample(y,j+p+offset+(j-center)*(tilt+delta))
               xy+=x[j]*v;yy+=v*v
            }
            const q=xy/Math.sqrt(yy+1e-12)
            if(q>score){score=q;at=offset+p;rate=tilt+delta}
         }
      }
   }
   if(!score)return null
   let ratio=rate,position=at
   score=0
   for(let shift=-3;shift<=3;shift++)for(let d=-3;d<=3;d++){
      const candidate=rate+shift/4096,offset=at+.25*d
      let xy=0,yy=0
      for(let j=0;j<span;j+=6){
         const v=sample(y,j+offset+(j-center)*candidate)
         xy+=x[j]*v;yy+=v*v
      }
      const q=xy/Math.sqrt(yy+1e-12)
      if(q>score){score=q;position=offset;ratio=candidate}
   }
   if(Math.abs(position-pad)>range||Math.abs(ratio)>.052)return null
   const atSample=Math.round(position),out=new Float32Array(span)
   for(let j=0;j<span;j++){
      const f=center+(j-center+atSample-position)/(1+ratio)
      if(f>=0&&f<span-1)out[j]=sample(x,f)
   }
   return {samples:out,at:atSample}
}
