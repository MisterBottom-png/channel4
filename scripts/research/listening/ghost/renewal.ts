/** Fixed full-band proposal and same-file support. The candidate itself
 * and its neighbors are absent from its timbre estimate. Memory is
 * per-proposal, never a second copy of the recording or spectrogram. */
import type {OnsetInput} from '../../../../src/music/transients.ts'
import {PLANE} from './patch.ts'
const C=76,B=13,h=11
const edges=[0,2,5,8,13]
const clamp=(v:number)=>Math.min(1,Math.max(-1,v))
function check(v:boolean){
 if(!v)throw Error('Invalid residual detector')
}
export function decoder(src:Uint8Array,from:number){
 let pos=from
 function linear(m:number,n:number){
    const read=new DataView(src.buffer,src.byteOffset,src.byteLength)
    check(pos+m*n+n*8<=src.length)
    const w=Float64Array.from({length:m*n},()=>read.getInt8(pos++))
    for(let i=0;i<n;i++){
       const s=read.getFloat32(pos,true);pos+=4
       check(s>0&&s<100)
       for(let j=i;j<w.length;j+=n)w[j]*=s
    }
    const b=Float64Array.from({length:n},()=>{
       const v=read.getFloat32(pos,true);pos+=4
       check(Number.isFinite(v)&&Math.abs(v)<10000)
       return v
    })
    return (out:Float64Array,input:Float32Array|Float64Array,offset:number)=>{
       out.set(b)
       for(let j=0;j<m;j++)for(let k=0;k<n;k++)out[k]+=input[offset+j]*w[j*n+k]
    }
 }
 const mode=src[pos++]
 check(mode<=5)
 const layer=linear(C,h),next=linear(h,3)
 check(pos+16<=src.length)
 const params=new DataView(src.buffer,src.byteOffset+pos,16)
 pos+=16
 const [skip,...gain]=Array.from({length:4},(_,j)=>params.getFloat32(4*j,true))
 check(skip>=0&&skip<=1&&gain.every(v=>v>=0&&v<=1.25))
 function begin(list:OnsetInput[]){
    const feature=new Float32Array(C*list.length)
    const shape=new Float64Array(B*list.length)
    const amplitude=new Float64Array(list.length)
    function add(i:number,raw:Float32Array){
        const start=i*C
        let amp=1e-14
        for(let b=0;b<B;b++){
           let e=0
           for(let j=0;j<6;j++)e+=raw[j*B+b]
           amp+=e*e
        }
        const eps=Math.sqrt(amp)*.00014+1e-8
        let scale=1e-14,loud=1e-14
        for(let j=0;j<4;j++){
           const stop=edges[j+1],at=start+10*j
           let body=0,ring=0,later=0,width=0,sweep=0,harm=0,wash=0,patchiness=0,strength=0
           let plus=0,diffuse=0,rest=0,rise=0,core=0,top=0
           for(let b=edges[j];b<stop;b++){
               const a=raw[b]*.52+.48*raw[B+b]
               const t=raw[B+b]*.63+.37*raw[2*B+b]
               const g=t*Math.max(.52,Math.min(1,(t+eps)/(a+eps)))
               const mid=.62*raw[3*B+b]+.38*raw[4*B+b]
               const r=.45*raw[5*B+b]+.55*raw[6*B+b]
               const n=b+PLANE,z=n+PLANE
               const w=.63*raw[n+3*B]+.37*raw[n+4*B]
               const bed=.64*raw[n+B]+.36*raw[n+2*B]
               const high=.36*raw[z+2*B]+.46*raw[z+3*B]+.18*raw[z+4*B]
               const low=.38*raw[z]+.62*raw[z+B]
               const f=.7*raw[z+5*B]+.3*raw[z+6*B]
               const bump=Math.max(0,mid-g),crest=Math.max(0,high-low),wire=Math.max(0,w-bed)
               body+=mid;ring+=g;later+=r;width+=w;wash+=bed
               sweep+=crest;harm+=f;rest+=low;core+=high
               plus+=bump;diffuse+=wire
               rise+=Math.max(0,raw[3*B+b]-raw[2*B+b])
               top+=Math.max(0,raw[4*B+b]-raw[3*B+b])
               const norm=(.36*bump+.24*wire+.40*crest)/(eps+.29*mid+.33*t+.38*r)
               patchiness+=norm;strength+=norm*norm
               shape[i*B+b]=Math.sqrt(norm)
               scale+=norm;loud+=mid*mid
           }
           const count=stop-edges[j],e=count*eps
           feature[at]=plus/(body+ring+e)
           feature[at+1]=diffuse/(width+wash+e)
           feature[at+2]=sweep/(core+rest+e)
           feature[at+3]=body/(body+later+e)
           feature[at+4]=width/(body+e)
           feature[at+5]=core/(core+harm+e)
           feature[at+6]=rise/(body+ring+e)
           feature[at+7]=top/(body+ring+e)
           feature[at+8]=Math.sqrt(strength/count)
           feature[at+9]=patchiness/Math.sqrt((strength+1e-12)*count)
        }
        amplitude[i]=Math.sqrt(loud)
        for(let b=0;b<B;b++)shape[i*B+b]/=Math.sqrt(scale)
        const x=list[i].values
        for(let j=0;j<2;j++){
           const q=137+(j+1)*34,a=start+40+4*j
           feature[a]=x[q+20];feature[a+1]=x[q+25];feature[a+2]=x[q+28];feature[a+3]=x[q+31]
        }
        feature[start+48]=x[40];feature[start+49]=x[0];feature[start+50]=x[12];feature[start+51]=x[30]
    }
    function record(y:Float64Array,p:Float64Array,diff:Float64Array){
       for(let i=0;i<list.length;i++)for(let k=0;k<3;k++){
          feature[i*C+52+k]=clamp(y[i*3+k]/8)
          feature[i*C+55+k]=p[i*3+k]
          feature[i*C+58+k]=diff[i*3+k]
       }
    }
    function apply(y:Float64Array,p:Float64Array){
       const mass=new Float64Array(list.length),local=new Float64Array(B),template=new Float64Array(B)
       for(let k=0;k<3;k++){
          mass.fill(0);template.fill(0)
          let prev=-1
          for(let i=0;i<list.length;i++){
             const other=Math.max(p[i*3+(k+1)%3],p[i*3+(k+2)%3])
             const w=Math.min(1,(p[i*3+k]-.68)/.31,(p[i*3+k]-other-.10)/.52)
             if(w<=0)continue
             if(prev>=0&&list[i].frame-list[prev].frame<18){
                 if(mass[prev]>=w)continue
                 mass[prev]=0
             }
             mass[i]=w;prev=i
          }
          let total=0
          for(let i=0;i<list.length;i++){
             const w=mass[i]
             if(w<=0)continue
             total+=w
             for(let m=0;m<B;m++)template[m]+=w*shape[i*B+m]
          }
          let a=0,b=0
          for(let i=0;i<list.length;i++){
             const f=list[i].frame
             while(f-list[a].frame>140)a++
             while(b<list.length&&list[b].frame-f<=140)b++
             let remain=total
             local.set(template)
             let back=0,ahead=0,near=0,tail=0
             for(let j=a;j<b;j++){
                const gap=f-list[j].frame,d=Math.abs(gap)
                if(d<=50&&mass[j]>0){
                   remain-=mass[j]
                   for(let m=0;m<B;m++)local[m]-=mass[j]*shape[j*B+m]
                }
                if(!d)continue
                const v=p[j*3+k]
                near=Math.max(near,v*Math.max(0,1-d/9))
                const outside=Math.max(0,Math.min(1,(d-6)/6,(141-d)/75))
                if(gap>0){
                   back=Math.max(back,v*outside)
                   const q=amplitude[j]/(amplitude[i]+amplitude[j]+1e-8)
                   tail=Math.max(tail,q*v*Math.min(1,d/5)/(1+d/38))
                }else ahead=Math.max(ahead,v*outside)
             }
             let match=0
             if(remain>.15){
                let dot=0,x2=1e-12
                for(let m=0;m<B;m++){
                   dot+=local[m]*shape[i*B+m]
                   x2+=local[m]*local[m]
                }
                match=clamp(3.2*(dot/Math.sqrt(x2)-.76))*Math.min(1,remain/1.6)
             }
             const r=i*C+k
             feature[r+61]=near;feature[r+64]=back;feature[r+67]=ahead
             feature[r+70]=tail;feature[r+73]=match
          }
       }
       const hidden=new Float64Array(h),out=new Float64Array(3)
       for(let i=0;i<list.length;i++){
          const r=i*C
          if(mode===1)feature.fill(0,r,r+52)
          if(mode===2)feature.fill(0,r+61,r+C)
          if(mode===3)feature.fill(0,r,r+40)
          if(mode===4)feature.fill(0,r+73,r+C)
          if(mode===5)feature.fill(0,r+52,r+61)
          layer(hidden,feature,r)
          for(let j=0;j<h;j++)hidden[j]=Math.tanh(hidden[j])
          next(out,hidden,0)
          for(let k=0;k<3;k++){
             const t=3*i+k
             y[t]+=gain[k]*Math.max(-4,Math.min(4,out[k]+(skip-1)*y[t]))
          }
       }
    }
    return {add,record,apply}
 }
 return {pos,begin}
}
