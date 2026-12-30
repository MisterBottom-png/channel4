import { run } from './pass.ts'

/** A 4 Hz, transposition-invariant novelty and repetition representation.
 * No recording identifiers, chords, time signature or absolute position. */
export const STRIDE=.25
const scales=[1,3,6,12,24,48,96]
const diagonals=[7,16,32,58]
export const WIDTH=scales.length*3+diagonals.length*5
export const EXTRA=28
export function describe(samples:Float32Array,rate:number){
  return run(descriptorSteps(samples,rate,false)).features
}

/** Two descriptors share the one bounded stream of lagged matches. The
 * 41-column branch retains the original sums, order and precision exactly.
 * The 28-column extension tells starts from ends and distinguishes earlier
 * from later matches. Its sums are single precision, as in training. */
export function* descriptorSteps(samples:Float32Array,rate:number,directional:boolean){
  const n=Math.max(1,Math.ceil(samples.length/(rate*12*STRIDE)))
  const data=new Float32Array(n*12)
  const sums=new Float64Array((n+1)*12)
  const features=new Float32Array(n*WIDTH)
  const extra=new Float32Array(directional?n*EXTRA:0)
  const prefix=new Float32Array(directional?(n+1)*12:0)
  for(let i=0;i<n;i++){
    if(i%1024===0)yield .025*i/n
    const a=Math.round(i*STRIDE*rate),b=Math.min(samples.length/12,Math.round((i+1)*STRIDE*rate))
    const row=i*12
    let mean=0,mag=0,power=0
    for(let j=a;j<b;j++){
      for(let k=0;k<12;k++){
        data[row+k]+=samples[j*12+k]
        mean+=samples[j*12+k]/12
      }
    }
    for(let k=0;k<12;k++){
      power+=data[row+k]**2
      data[row+k]-=mean
      mag+=data[row+k]**2
    }
    if(directional)extra[i*EXTRA]=Math.sqrt(mag/(power+1e-8))
    const scale=1/Math.sqrt(mag+1e-8)
    for(let k=0;k<12;k++){
      data[row+k]*=scale
      if(directional)prefix[row+12+k]=prefix[row+k]+data[row+k]
      sums[row+12+k]=sums[row+k]+data[row+k]
    }
  }
  // Multiscale checkerboard response, tonal concentration on either side,
  // and cosine distance between sides. No feature distinguishes left and
  // right, so reversing a complete song is a valid augmentation.
  for(let i=0;i<n;i++){
    if(i%512===0)yield .025+.05*i/n
    if(directional){
      let j=i*EXTRA+1
      for(const d of [4,16,48]){
        const a=i-d,b=i+d
        let x=0,y=0,z=0
        if(a>=0&&b<=n)for(let k=0;k<12;k++){
          const aa=(prefix[12*i+k]-prefix[12*a+k])/d,bb=(prefix[12*b+k]-prefix[12*i+k])/d
          x+=aa*aa
          y+=bb*bb
          z+=aa*bb
        }
        extra[j++]=Math.sqrt(y)-Math.sqrt(x)
        extra[j++]=Math.sqrt(Math.max(0,x+y-2*z))
        extra[j++]=Math.max(x,y)
      }
    }
    let f=i*WIDTH
    for(const w of scales){
      const a=Math.max(0,i-w),b=Math.min(n,i+w)
      const l=Math.max(1,i-a),r=Math.max(1,b-i)
      let ll=0,rr=0,lr=0
      for(let k=0;k<12;k++){
        const left=(sums[i*12+k]-sums[a*12+k])/l
        const right=(sums[b*12+k]-sums[i*12+k])/r
        ll+=left*left;rr+=right*right;lr+=left*right
      }
      const weight=Math.min(l,r)/w
      features[f++]=weight*Math.sqrt(Math.max(0,ll+rr-2*lr))
      features[f++]=weight*Math.abs(Math.sqrt(ll)-Math.sqrt(rr))
      features[f++]=weight*(1-lr/Math.sqrt(ll*rr+1e-8))
    }
  }
  // Stream single lags of the self-similarity matrix. Cost is linear in
  // the song length for a bounded lag. A one-frame tolerance allows slight
  // differences in tempo between matching sections.
  const row=new Float32Array(n),sumsDiag=new Float32Array(n+1)
  const sum=new Float32Array(n+1),limit=Math.min(n-9,672)
  for(let lag=18;lag<limit;lag++){
    if(lag%Math.max(1,Math.floor(6400/n))===0)yield .075+.84*lag/limit
    const end=n-lag
    for(let i=0;i<end;i++){
      let dot=0
      const a=i*12,b=a+lag*12
      for(let k=0;k<12;k++)dot+=data[a+k]*data[b+k]
      row[i]=dot
    }
    for(let i=0;i<end;i++){
      const left=i?row[i-1]:0,right=i+1<end?row[i+1]:0
      const neighbor=Math.max(row[i],left,right)
      sumsDiag[i+1]=sumsDiag[i]+.67*row[i]+.33*neighbor
      if(directional)sum[i+1]=sum[i]+Math.max(0,.52*row[i]+.48*neighbor-.13)**2
    }
    // A repeat is evidence for a new entrance only if it is more
    // persistent AFTER the split than immediately before the split.
    if(directional)for(let s=0;s<3;s++){
      const w=s===0?9:s===1?23:48
      if(lag<w*.87)continue
      const j=10+6*s
      for(let i=0;i<end;i++){
        const a=(sum[i]-sum[Math.max(0,i-w)])/w
        const b=(sum[Math.min(end,i+w)]-sum[i])/w
        const l=i*EXTRA+j,r=(i+lag)*EXTRA+j
        const rising=Math.max(0,b-a)*b,falling=Math.max(0,a-b)*a
        if(extra[l]<rising)extra[l]=rising
        if(extra[l+1]<falling)extra[l+1]=falling
        if(extra[r+2]<rising)extra[r+2]=rising
        if(extra[r+3]<falling)extra[r+3]=falling
        extra[l+4]+=b*b
        extra[r+5]+=b*b
      }
    }
    for(let j=0;j<diagonals.length;j++){
      const w=diagonals[j]
      if(lag<w*.73||end<w*.91)continue
      const start=scales.length*3+5*j
      for(let i=0;i<=end;i++){
        const left=(sumsDiag[i]-sumsDiag[Math.max(0,i-w)])/w
        const right=(sumsDiag[Math.min(end,i+w)]-sumsDiag[i])/w
        const high=Math.max(left,right),low=Math.min(left,right)
        if(high<.16)continue
        const d=high-low,change=d*Math.max(0,high-.18),mass=Math.max(0,high-.44)**2
        for(let v=0;v<2;v++){
          const index=i+v*lag
          if(index>=n)continue
          const f=index*WIDTH+start
          // Strongest continuation, strongest one-sided repeat, amount
          // of repeated context, and evidence for a change at many lags.
          if(features[f]<high)features[f]=high
          if(features[f+1]<low)features[f+1]=low
          if(features[f+2]<change)features[f+2]=change
          features[f+3]+=mass
          features[f+4]+=mass*d
        }
      }
    }
  }
  // Per-song contrast normalization limits sensitivity to the particular
  // chroma extractor or key. Cap extreme outliers in a long quiet recording.
  for(let j=0;j<WIDTH;j++){
    let x=0,x2=0
    for(let i=j;i<features.length;i+=WIDTH){
      const v=features[i]
      x+=v;x2+=v*v
    }
    x/=n
    const scale=1/Math.sqrt(x2/n-x*x+1e-4)
    for(let i=j;i<features.length;i+=WIDTH)features[i]=Math.max(-3,Math.min(4,(features[i]-x)*scale))
  }
  yield .96
  if(directional)for(let j=0;j<EXTRA;j++){
    let a=0,b=0
    for(let i=j;i<extra.length;i+=EXTRA){a+=extra[i];b+=extra[i]**2}
    const m=a/n,w=1/Math.sqrt(b/n-m*m+1e-5)
    for(let i=j;i<extra.length;i+=EXTRA)extra[i]=Math.max(-3,Math.min(4,(extra[i]-m)*w))
  }
  return {features,extra}
}
