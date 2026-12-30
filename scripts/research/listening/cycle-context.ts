/** Measure a change in periodicity without assuming a pulse, bar length,
 * meter or key. An unchanged ostinato has a steady lag spectrum even when
 * every attack is a local peak. Compare the *shapes* on either side first.
 * All comparisons are within a recording. 16 Hz fixed input here, 4 Hz out.
 * Never pass a candidate beat, role or annotation to these descriptors. */
export const CYCLE=27
const tick=16
const params=[[96,44],[272,92]] as const

export function* cycleSteps(raw:Float32Array,hz:number){
  const frames=raw.length/12
  const size=Math.max(1,Math.ceil(frames/(.25*hz)))
  const n=4*size
  const chroma=new Float32Array(12*n)
  const flux=new Float32Array(n)
  const clarity=new Float32Array(n)
  const extra=new Float32Array(size*CYCLE)
  const pick=(j:number)=>Math.max(0,Math.min(frames-1,j))
  for(let i=0;i<n;i++){
    if(i%1024===0)yield .1*i/n
    // Linear resampling after a short triangular low pass. Raw scale
    // has no meaning across analyzers, so only use relative contrast.
    const u=i*hz/tick,r=Math.max(1,.052*hz),a=Math.floor(u-r),b=Math.ceil(u+r)
    const m=i*12
    let l=0,s=0
    for(let k=a;k<=b;k++){
      const weight=1-Math.abs(k-u)/r
      if(weight<=0)continue
      const start=pick(k)*12
      for(let j=0;j<12;j++)chroma[m+j]+=weight*(raw[start+j]||0)
    }
    for(let j=m;j<m+12;j++)l+=chroma[j]
    for(let j=m;j<m+12;j++)s+=(chroma[j]-=l/12)**2
    const scale=1/Math.sqrt(s+.004*l*l+1e-14)
    for(let j=m;j<m+12;j++)chroma[j]*=scale
    clarity[i]=Math.sqrt(s)*scale
    const left=Math.max(0,i-2)*12
    let v=0
    for(let j=0;j<12;j++)v+=(chroma[m+j]-chroma[left+j])**2
    flux[i]=Math.sqrt(v)
  }
  let mean=0,sigma=0
  for(const z of flux){mean+=z;sigma+=z*z}
  mean/=n;sigma=1/Math.sqrt(Math.max(0,sigma/n-mean**2)+1e-5)
  for(let i=0;i<n;i++)flux[i]=Math.max(-3,Math.min(4,(flux[i]-mean)*sigma))
  for(let a=0;a<size;a++){
    const i=4*a,o=CYCLE*a
    let diff=0,level=0,shift=0
    const l=12*Math.max(0,i-3),r=12*Math.min(n-1,i+3)
    const m=12*i
    for(let k=0;k<12;k++){
      const delta=chroma[r+k]-chroma[l+k]
      diff+=delta*delta
      // Oriented tonal displacement, invariant under rotation of the key.
      const h=(k+7)%12
      shift+=chroma[l+k]*chroma[r+h]-chroma[r+k]*chroma[l+h]
      level+=chroma[m+k]*chroma[m+h]
    }
    extra[o]=Math.sqrt(diff)
    extra[o+1]=shift
    extra[o+2]=level
    extra[o+3]=clarity[i]
    for(let j=-1;j<3;j++)extra[o+5+j]=flux[Math.max(0,i+j)]
    extra[o+8]=(clarity[i+2]-clarity[Math.max(0,i-2)])
  }
  // Running correlations give a cost linear in duration with a fixed set
  // of lags. Each side compares only pairs contained in its own window.
  const sums=new Float64Array(n+1),harm=sums.slice()
  const z=new Float64Array(n+1)
  for(let i=0;i<n;i++)z[i+1]=z[i]+flux[i]*flux[i]
  for(let lag=3;lag<=Math.min(92,n);lag++){
    if(lag%Math.max(1,Math.floor(16000/n))===0)yield .1+.81*lag/92
    for(let i=0;i<n-lag;i++){
      sums[i+1]=sums[i]+flux[i]*flux[i+lag]
      let m=0
      for(let j=12*i;j<12*i+12;j++)m+=chroma[j]*chroma[j+lag*12]
      harm[i+1]=harm[i]+m
    }
    for(let h=0;h<2;h++){
      const [span,radius]=params[h]
      if(lag>radius)continue
      const bias=9+9*h,d=span-lag
      for(let i=0;i<n;i+=4){
        const a=Math.max(0,i-span),b=i-lag,c=i,e=Math.min(n,i+span)-lag
        if(b<=a||e<=c)continue
        const norm=Math.min(e-c,b-a)/d
        const u=(sums[b]-sums[a])/Math.sqrt((1+z[b]-z[a])*(1+z[i]-z[a+lag]))
        const v=(sums[e]-sums[c])/Math.sqrt((1+z[e]-z[c])*(1+z[e+lag]-z[i+lag]))
        const f=(harm[b]-harm[a])/(b-a),g=(harm[e]-harm[c])/(e-c)
        const o=i/4*CYCLE+bias
        const beat=norm*(v-u),tone=norm*(g-f)
        extra[o]+=beat*beat
        extra[o+1]+=tone*tone
        extra[o+2]+=beat*tone
        extra[o+3]+=beat*(u+v)
        extra[o+4]+=tone*(f+g)
        extra[o+5]=Math.max(extra[o+5],Math.abs(beat))
        extra[o+6]=Math.max(extra[o+6],Math.abs(tone))
        extra[o+7]=Math.max(extra[o+7],Math.min(u,v)*norm)
        extra[o+8]=Math.max(extra[o+8],Math.min(f,g)*norm)
      }
    }
  }
  for(let k=0;k<CYCLE;k++){
    let sum=0,sq=0
    for(let i=k;i<extra.length;i+=CYCLE){sum+=extra[i];sq+=extra[i]**2}
    const m=sum/size,scale=1/Math.sqrt(Math.max(0,sq/size-m*m)+1e-6)
    for(let i=k;i<extra.length;i+=CYCLE)extra[i]=Math.max(-7,Math.min(7,(extra[i]-m)*scale))
  }
  return extra
}
export function attach(a:Float32Array,b:Float32Array){
  const rows=b.length/CYCLE,dims=a.length/rows
  const out=new Float32Array(a.length+b.length)
  for(let i=0;i<rows;i++){
    out.set(a.subarray(i*dims,(i+1)*dims),i*(dims+CYCLE))
    out.set(b.subarray(i*CYCLE,(i+1)*CYCLE),i*(dims+CYCLE)+dims)
  }
  return out
}
