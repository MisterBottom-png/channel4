/** Additional descriptors for competing structure detectors.
 * No recording information, transcription, or time signature needed.
 * Pool pitch-class shape at 4 Hz, keeping faster articulation cues.
 * Rotating every pitch axis by the same amount preserves the outputs. */
const textures=10, dims=12+textures, stride=.25
const scales=[3,9,24,64]
export const DETAIL=8+scales.length*8
export function* detailSteps(x:Float32Array,hz:number){
  const frames=x.length/12,n=Math.max(1,Math.ceil(frames/(stride*hz)))
  const out=new Float32Array(n*DETAIL)
  const profiles=new Float32Array(frames*12),rms=new Float32Array(frames)
  const moment=new Float64Array((n+1)*dims),power=moment.slice()
  const profile=new Float64Array(dims)
  for(let f=0;f<frames;f++){
    if(f%1024===0)yield .17*f/frames
    let norm=0
    for(let k=0;k<12;k++)norm+=x[12*f+k]**2
    rms[f]=Math.sqrt(norm)
    const scale=norm>1e-12?1/rms[f]:0
    for(let k=0;k<12;k++)profiles[12*f+k]=x[12*f+k]*scale
  }
  const short=Math.max(1,Math.round(hz*.09))
  for(let i=0;i<n;i++){
    if(i%128===0)yield .17+.42*i/n
    profile.fill(0)
    const lo=Math.round(i*stride*hz),hi=Math.min(frames,Math.round((i+1)*stride*hz))
    const offset=i*DETAIL
    let total=0,time=0,top=0,second=0,edge=0
    for(let f=lo;f<hi;f++){
      let m=0,sub=0,l1=0,bend=0,subtle=0
      const a=12*f,left=12*Math.max(0,f-short),right=12*Math.min(frames-1,f+short)
      for(let k=0;k<12;k++){
        const v=profiles[a+k]
        l1+=v
        profile[k]+=v
        if(v>m){sub=m;m=v}else if(v>sub)sub=v
        for(let d=1;d<=6;d++)profile[11+d]+=v*profiles[a+(k+d)%12]
        bend+=(profiles[left+k]-profiles[right+k])**2
        if(f)subtle+=(v-profiles[a+k-12])**2
      }
      profile[18]+=l1
      profile[19]+=m-sub
      profile[20]+=Math.sqrt(subtle)
      profile[21]+=Math.sqrt(bend)
      top=Math.max(top,bend)
      second=Math.max(second,subtle)
      const u=f/hz-i*stride
      total+=bend
      time+=bend*u
      edge+=bend*Math.exp(-52*u*u)
    }
    const length=Math.max(1,hi-lo)
    for(let k=0;k<dims;k++){
      const v=profile[k]/length
      moment[(i+1)*dims+k]=moment[i*dims+k]+v
      power[(i+1)*dims+k]=power[i*dims+k]+v*v
    }
    out[offset]=Math.sqrt(top)
    out[offset+1]=Math.sqrt(second)
    out[offset+2]=Math.sqrt(total/length)
    out[offset+3]=time/(total+.005)
    out[offset+4]=edge/length
    out[offset+5]=profile[18]/length
    out[offset+6]=profile[19]/length
    out[offset+7]=profile[20]/length
  }
  for(let i=0;i<n;i++){
    if(i%128===0)yield .59+.34*i/n
    let pos=i*DETAIL+8
    for(const span of scales){
      const a=Math.max(0,i-span),b=Math.min(n,i+span)
      const u=Math.max(1,i-a),v=Math.max(1,b-i),w=Math.min(i-a,b-i)/span
      let level=0,difference=0,variance=0,shift=0,texture=0,rough=0,textureVar=0,flow=0
      for(let k=0;k<dims;k++){
        const l=(moment[i*dims+k]-moment[a*dims+k])/u
        const r=(moment[b*dims+k]-moment[i*dims+k])/v
        const lv=(power[i*dims+k]-power[a*dims+k])/u-l*l
        const rv=(power[b*dims+k]-power[i*dims+k])/v-r*r
        if(k<12){
          level+=(l-r)**2
          difference+=Math.abs(l-r)
          variance+=(lv-rv)**2
          shift+=rv-lv
        }else if(k<18){
          texture+=(l-r)**2
          textureVar+=(lv-rv)**2
        }else{
          rough+=(l-r)**2
          if(k>=20)flow+=r-l
        }
      }
      out[pos++]=w*Math.sqrt(level)
      out[pos++]=w*difference
      out[pos++]=w*Math.sqrt(variance)
      out[pos++]=w*shift
      out[pos++]=w*Math.sqrt(texture)
      out[pos++]=w*Math.sqrt(textureVar)
      out[pos++]=w*Math.sqrt(rough)
      out[pos++]=w*flow
    }
  }
  for(let k=0;k<DETAIL;k++){
    let sum=0,sq=0
    for(let j=k;j<out.length;j+=DETAIL){sum+=out[j];sq+=out[j]**2}
    const m=sum/n,scale=1/Math.sqrt(Math.max(0,sq/n-m*m)+1e-6)
    for(let j=k;j<out.length;j+=DETAIL)out[j]=Math.max(-7,Math.min(7,(out[j]-m)*scale))
  }
  return out
}
