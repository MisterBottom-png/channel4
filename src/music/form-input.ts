/** A 4 Hz, transposition-invariant novelty and repetition representation.
 * No recording identifiers, chords, time signature or absolute position. */
export const STRIDE=.25
const scales=[1,3,6,12,24,48,96]
const diagonals=[7,16,32,58]
export const WIDTH=scales.length*3+diagonals.length*5
export function describe(samples:Float32Array,rate:number){
  const n=Math.max(1,Math.ceil(samples.length/(rate*12*STRIDE)))
  const data=new Float32Array(n*12)
  const sums=new Float64Array((n+1)*12)
  const features=new Float32Array(n*WIDTH)
  for(let i=0;i<n;i++){
    const a=Math.round(i*STRIDE*rate),b=Math.min(samples.length/12,Math.round((i+1)*STRIDE*rate))
    const row=i*12
    let mean=0,mag=0
    for(let j=a;j<b;j++){
      for(let k=0;k<12;k++){
        data[row+k]+=samples[j*12+k]
        mean+=samples[j*12+k]/12
      }
    }
    for(let k=0;k<12;k++){
      data[row+k]-=mean
      mag+=data[row+k]**2
    }
    const scale=1/Math.sqrt(mag+1e-8)
    for(let k=0;k<12;k++){
      data[row+k]*=scale
      sums[row+12+k]=sums[row+k]+data[row+k]
    }
  }
  // Multiscale checkerboard response, tonal concentration on either side,
  // and cosine distance between sides. No feature distinguishes left and
  // right, so reversing a complete song is a valid augmentation.
  for(let i=0;i<n;i++){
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
  for(let lag=18;lag<Math.min(n-9,672);lag++){
    const end=n-lag
    for(let i=0;i<end;i++){
      let dot=0
      const a=i*12,b=a+lag*12
      for(let k=0;k<12;k++)dot+=data[a+k]*data[b+k]
      row[i]=dot
    }
    for(let i=0;i<end;i++){
      const left=i?row[i-1]:0,right=i+1<end?row[i+1]:0
      sumsDiag[i+1]=sumsDiag[i]+.67*row[i]+.33*Math.max(row[i],left,right)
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
  return features
}
