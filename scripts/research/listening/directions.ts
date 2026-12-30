/** Diagnostic expansion of the 4 Hz detector. A repeated accompaniment
 * need not mark a boundary. Compare the direction and persistence of a
 * particular match with competing neighbors in the same recording. */
export const EXTRA=28
export function directions(chroma:Float32Array,rate:number){
  const n=Math.max(1,Math.ceil(chroma.length/(rate*12*.25)))
  const data=new Float32Array(n*12),sums=new Float32Array((n+1)*12)
  const out=new Float32Array(n*EXTRA)
  for(let i=0;i<n;i++){
    const a=Math.round(i*rate*.25),b=Math.min(chroma.length/12,Math.round((i+1)*rate*.25))
    let norm=0,mag=0,power=0
    const base=12*i
    for(let j=a;j<b;j++)for(let k=0;k<12;k++){
      const v=chroma[j*12+k]
      data[base+k]+=v
      norm+=v/12
    }
    for(let k=base;k<base+12;k++){
      power+=data[k]**2
      data[k]-=norm
      mag+=data[k]**2
    }
    out[i*EXTRA]=Math.sqrt(mag/(power+1e-8))
    const v=1/Math.sqrt(mag+1e-8)
    for(let k=base;k<base+12;k++){
      data[k]*=v
      sums[k+12]=sums[k]+data[k]
    }
  }
  for(let i=0;i<n;i++){
    let j=i*EXTRA+1
    for(const d of [4,16,48]){
      const a=i-d,b=i+d
      let x=0,y=0,z=0
      if(a>=0&&b<=n)for(let k=0;k<12;k++){
        const aa=(sums[12*i+k]-sums[12*a+k])/d,bb=(sums[12*b+k]-sums[12*i+k])/d
        x+=aa*aa
        y+=bb*bb
        z+=aa*bb
      }
      out[j++]=Math.sqrt(y)-Math.sqrt(x)
      out[j++]=Math.sqrt(Math.max(0,x+y-2*z))
      out[j++]=Math.max(x,y)
    }
  }
  const dot=new Float32Array(n),sum=new Float32Array(n+1)
  for(let lag=18;lag<Math.min(n-9,672);lag++){
    const count=n-lag
    for(let i=0;i<count;i++){
      let m=0
      for(let k=12*i;k<12*i+12;k++)m+=data[k]*data[k+12*lag]
      dot[i]=m
    }
    for(let i=0;i<count;i++){
      const neighbor=Math.max(dot[i],i?dot[i-1]:0,i+1<count?dot[i+1]:0)
      sum[i+1]=sum[i]+Math.max(0,.52*dot[i]+.48*neighbor-.13)**2
    }
    for(let s=0;s<3;s++){
      const w=s===0?9:s===1?23:48
      if(lag<w*.87)continue
      const j=10+6*s
      for(let i=0;i<count;i++){
        const a=(sum[i]-sum[Math.max(0,i-w)])/w
        const b=(sum[Math.min(count,i+w)]-sum[i])/w
        const l=i*EXTRA+j,r=(i+lag)*EXTRA+j
        // Use the *same* match to compare the two sides. Frequent
        // chords in both passages must not invent a reprise.
        const rising=Math.max(0,b-a)*b,falling=Math.max(0,a-b)*a
        if(out[l]<rising)out[l]=rising
        if(out[l+1]<falling)out[l+1]=falling
        if(out[r+2]<rising)out[r+2]=rising
        if(out[r+3]<falling)out[r+3]=falling
        out[l+4]+=b*b
        out[r+5]+=b*b
      }
    }
  }
  for(let j=0;j<EXTRA;j++){
    let a=0,b=0
    for(let i=j;i<out.length;i+=EXTRA){a+=out[i];b+=out[i]**2}
    const m=a/n,w=1/Math.sqrt(b/n-m*m+1e-5)
    for(let i=j;i<out.length;i+=EXTRA)out[i]=Math.max(-3,Math.min(4,(out[i]-m)*w))
  }
  return out
}
