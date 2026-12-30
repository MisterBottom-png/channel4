/** Inter-band attack motion. Retain the difference in time profiles
 * instead of converting the loudest contact into a single class. Each
 * row reads the exact same 13-band, 8-time, 3-statistic patch as SDH5. */
import {B,PLANE,PATCH} from '../ghost/patch.ts'
const edges=[0,2,4,7,9,10,11,12,13]
export const COLOUR=64
const bound=(s:number)=>Math.min(1,Math.max(-1,s))
const balance=(a:number,b:number,s:number)=>(a-b)/(a+b+s)
export function colour(){
 const raw=new Float64Array(8*7),whole=new Float64Array(7)
 return function measure(m:Float32Array,f:Float32Array,at=0){
    if(m.length!==PATCH||f.length<at+COLOUR)throw Error('Incorrect spectral extent')
    whole.fill(0)
    // All values are band averages in the magnitude domain. Estimate
    // previous energy, a noise-sensitive contact floor and its renewal.
    for(let k=0;k<8;k++){
       const start=k*7
       let prior=0,early=0,impact=0,recent=0,tail=0,diffuse=0,flux=0
       const a=edges[k],b=edges[k+1]
       for(let j=a;j<b;j++){
          prior+=.36*m[j]+.64*m[B+j]
          early+=m[2*B+j]
          impact+=m[3*B+j]
          recent+=m[4*B+j]
          tail+=.2*m[5*B+j]+.4*m[6*B+j]+.4*m[7*B+j]
          for(let t=0;t<2;t++){
             const u=(t+1)*PLANE+j
             const e=.24*m[u+2*B]+.43*m[u+3*B]+.33*m[u+4*B]
             const prev=.35*m[u]+.65*m[u+B]
             const rise=Math.max(0,e-prev)
             if(t===0)diffuse+=rise
             else flux+=rise
          }
       }
       raw[start]=prior;raw[start+1]=early;raw[start+2]=impact
       raw[start+3]=recent;raw[start+4]=tail;raw[start+5]=diffuse;raw[start+6]=flux
       for(let j=0;j<7;j++){
          raw[start+j]/=b-a
          whole[j]+=raw[start+j]
       }
    }
    const eps=(whole[1]+whole[2]+whole[3])*.00025+1e-8
    for(let k=0;k<8;k++){
       const z=k*7,off=at+k*8
       const a=raw[z],b=raw[z+1],c=raw[z+2],d=raw[z+3],e=raw[z+4]
       const v=.24*b+.43*c+.33*d,bed=.55*a+.45*e
       const w=.24*whole[1]+.43*whole[2]+.33*whole[3]
       const d0=.55*whole[0]+.45*whole[4]
       // Conserve scale. A band much lower than its own surrounding
       // noise and the total attack must not create extreme evidence.
       const rel=(x:number,y:number,l:number,r:number)=>balance(x*r,y*l,(l+r)*eps+eps*eps)
       f[off]=rel(b,d,whole[1],whole[3])
       f[off+1]=rel(c,.5*(b+d),whole[2],.5*(whole[1]+whole[3]))
       f[off+2]=rel(v,e,w,whole[4])
       f[off+3]=rel(v,bed,w,d0)
       f[off+4]=rel(raw[z+5],v,whole[5],w)
       f[off+5]=rel(raw[z+6],v,whole[6],w)
       f[off+6]=bound(Math.log2(1+12*Math.sqrt(Math.max(0,v-bed)/(w+8*eps)))*.65-.95)
       f[off+7]=bound(Math.log2(1+14*Math.sqrt((raw[z+5]+raw[z+6])/(w+8*eps)))*.65-.95)
    }
 }
}
