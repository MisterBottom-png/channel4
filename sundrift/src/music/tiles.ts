/** 48 kHz front end for the playback buffer's first and last channels.
 * The output used for inference has no padding or gain normalization.
 * The optional 48 kHz allocation is omitted with a verified cache or
 * when a guide will not be available. All offsets are absolute samples. */
import { clamp, lerp } from '../math.ts'
import { mono12k } from './input.ts'

export const BLOCK=12000
const HALO=24
export const DETAIL_HZ=200
const HOP=48000/DETAIL_HZ
export interface Air {
  /** Root energy in the high band and ratio of side energy. The support
   * of sample i is [i*240 - 120, i*240 + 120), with zero edge padding. */
  edge:Float32Array; width:Float32Array
}
export interface PreparedPCM {
  pcm:Float32Array
  air:Air
  guide?:Float32Array
}

function channelWeight(l:Float32Array,r:Float32Array,i:number,end:number){
  let ll=0,rr=0,lr=0
  // Sampling one residue class modulo 5 can miss *every* inverted
  // impulse. Count all samples, including the final partial block.
  for(let j=i;j<end;j++){
    const a=l[j],b=r[j]
    ll+=a*a;rr+=b*b;lr+=a*b
  }
  if(ll+rr<1e-14)return {weight:.5,silent:true}
  if(Math.min(ll,rr)<1e-8*Math.max(ll,rr))return {weight:ll>rr?1:0,silent:false}
  const correlation=lr/Math.sqrt(ll*rr+1e-22)
  const amount=clamp((-correlation-.57)*3.1)
  const side=rr>ll*4?-1:1
  return {weight:.5+side*.5*amount,silent:false}
}
function detail(l:Float32Array,r:Float32Array,i:number,b:number,air:Air){
  // The linear-phase third difference attenuates bass and the middle
  // register. Measure *channel energy* before any destructive sum. The
  // one-and-a-half sample centre is rounded once, not once per tile.
  const power=(x:number)=>x*x
  for(let t=i;t<b;t+=HOP){
    const from=Math.max(2,t-HOP/2),to=Math.min(l.length-1,t+HOP/2)
    let e=0,side=0,total=0
    for(let j=from;j<to;j++){
      const a=l[j],d=r[j]
      const h=l[j+1]-l[j-2]+3*(l[j-1]-a)
      const g=r===l?h:r[j+1]-r[j-2]+3*(r[j-1]-d)
      e+=h*h+g*g
      if(l!==r){
        side+=power(a-d)
        total+=a*a+d*d
      }
    }
    const at=t/HOP
    air.edge[at]=Math.sqrt(e/(128*HOP))||0
    air.width[at]=side/(2*total+1e-12)||0
  }
}

/** Yield at deterministic quarter-second boundaries. The same iterator
 * serves the non-worker, worker and sealed waveform tests. A small halo
 * allows exact agreement with a single full-song symmetric FIR pass. */
export function* inputTiles(left:Float32Array,right=left,keepGuide=false,tileBlocks=8):Generator<number,PreparedPCM>{
  const n=left.length
  if(n<4||n!==right.length||!Number.isInteger(tileBlocks)||tileBlocks<1||tileBlocks>64)throw Error('Invalid analysis input')
  const guide=keepGuide?new Float32Array(n):undefined
  const output=new Float32Array(Math.floor(n/4))
  const air:Air={edge:new Float32Array(Math.ceil(n/HOP)),width:new Float32Array(Math.ceil(n/HOP))}
  const tile=BLOCK*tileBlocks
  // At most a tile, two halos and a single lookahead mixing block.
  const window=guide??new Float32Array(tile+BLOCK+HALO*2)
  let written=0,last=.5,silent=true
  for(let i=0;i<n;i+=tile){
    const end=Math.min(n,i+tile)
    const lo=Math.max(0,i-HALO),hi=Math.min(n,end+HALO)
    const offset=guide?0:lo
    if(!guide&&i)window.copyWithin(0,lo-Math.max(0,i-tile-HALO),written-Math.max(0,i-tile-HALO))
    while(written<hi){
      const j=written,k=Math.min(n,j+BLOCK)
      detail(left,right,j,k,air)
      if(left===right)window.set(left.subarray(j,k),j-offset)
      else{
        const q=channelWeight(left,right,j,k)
        for(let u=j;u<k;u++){
          const w=silent||last===q.weight?q.weight:lerp(last,q.weight,clamp((u-j)/960))
          const x=lerp(right[u],left[u],w)
          window[u-offset]=Number.isFinite(x)?x:0
        }
        last=q.weight;silent=q.silent
      }
      written=k
    }
    const pcm=mono12k(window.subarray(lo-offset,hi-offset))
    output.set(pcm.subarray((i-lo)/4,Math.floor((end-lo)/4)),i/4)
    yield end/n
  }
  return {pcm:output,air,guide}
}
export function collectInput(left:Float32Array,right=left,keepGuide=false,tileBlocks=8){
  const tiles=inputTiles(left,right,keepGuide,tileBlocks)
  for(;;){
    const step=tiles.next()
    if(step.done)return step.value
  }
}
