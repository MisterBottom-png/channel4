import {patches} from '../drums/ghost/patch.ts'
/** Coarse left/right balance for retaining two close pitched lines.
 * This is a separate observation of the original playback buffer. The
 * phase-safe guide and the score's original sample clock stay untouched.
 * One signed byte per band, 2.5 kB/s. No phase or stereo audio retained. */
import { TAU } from '../math.ts'
import { stage } from './pass.ts'
import { inputTiles, type Air } from './tiles.ts'

const LENGTH=512,BINS=200,HOP=3840
const step=6000/LENGTH
const ramp=new Float32Array(LENGTH)
const order=new Uint16Array(LENGTH)
const cs=ramp.slice(),sn=cs.slice()
for(let i=0;i<LENGTH;i++){
  order[i]=(order[i>>1]>>1)|((i&1)<<8)
  ramp[i]=.5-.5*Math.cos(TAU*i/(LENGTH-1))
  cs[i]=Math.cos(TAU*i/LENGTH)
  sn[i]=-Math.sin(TAU*i/LENGTH)
}

export interface SpatialAir extends Air { pan?:Int8Array; broad?:Float32Array }

export function* stereoBalance(left:Float32Array,right:Float32Array){
  const n=left.length
  if(n!==right.length)throw Error('Mismatched stereo input')
  if(left===right)return
  const frames=Math.ceil(n/HOP)
  const pan=new Int8Array(frames*BINS)
  const re=new Float32Array(LENGTH),im=re.slice()
  // Pack the two real channels into one complex transform. Energy
  // difference is polarity independent. Use a short symmetric low-pass
  // at 8:1 before the balance estimate, never for a pitch observation.
  for(let f=0;f<frames;f++){
    if((f&15)===0)yield f/frames
    for(let i=0,p=f*HOP-4*LENGTH;i<LENGTH;i++,p+=8){
      let l=0,r=0
      if(p>=0&&p+8<=n){
        for(let j=p;j<p+8;j++){l+=left[j];r+=right[j]}
      }else if(p<n)for(let j=Math.max(p,0);j<Math.min(p+8,n);j++){l+=left[j];r+=right[j]}
      re[order[i]]=l*ramp[i];im[order[i]]=r*ramp[i]
    }
    for(let size=2;size<=LENGTH;size*=2){
      const half=size/2,inc=LENGTH/size
      for(let base=0;base<LENGTH;base+=size){
        for(let i=base,j=base+half,w=0;i<base+half;i++,j++,w+=inc){
          const x=re[j]*cs[w]-im[j]*sn[w],y=im[j]*cs[w]+re[j]*sn[w]
          re[j]=re[i]-x;im[j]=im[i]-y
          re[i]+=x;im[i]+=y
        }
      }
    }
    for(let j=2;j<BINS;j++){
      const a=re[j],b=im[j],c=re[LENGTH-j],d=im[LENGTH-j]
      const ll=(a+c)**2+(b-d)**2,rr=(a-c)**2+(b+d)**2
      pan[f*BINS+j]=Math.round(127*(rr-ll)/(rr+ll+1e-10))
    }
  }
  return pan
}

export function spatialPosition(x:Int8Array|undefined,frame:number,hz:number){
  if(!x)return 0
  const k=Math.round(hz/step)
  if(k<2||k>=BINS)return 0
  const a=(frame>>1)*BINS+k
  if(a>=x.length)return 0
  return ((frame&1)&&a+BINS<x.length?(x[a]+x[a+BINS])*.5:x[a])/127
}

export function* positionedInput(left:Float32Array,right=left,keepGuide=false,tileBlocks=8){
  const input=yield* stage(inputTiles(left,right,keepGuide,tileBlocks),0,.35)
  const air:SpatialAir=input.air
  // A true single channel or dual mono needs no stereo table.
  let varying=false
  if(left!==right)for(let k=0;k<air.width.length;k++)if(air.width[k]>.0001){varying=true;break}
  if(varying)air.pan=yield* stage(stereoBalance(left,right),.35,.43)
  air.broad=yield* stage(patches(left,right).collect(),.43,1)
  return {...input,air}
}
