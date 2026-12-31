/** Reader for the complete T7 file. Every learned value, threshold,
 * separation and normalization setting is inside the file. The layout is
 * written by train/export.py. Any changed byte stops the load. */
import {sha256} from '@noble/hashes/sha2.js'
import {run,stage,type Pass} from '../../../../src/music/pass.ts'
import {bands,planes,BANDS,PLANES,FLOOR} from './lens.ts'
export const LIMIT=10000
const ensure=(q:boolean)=>{if(!q)throw Error('Invalid T7 model')}
const LIM=15,TOP=2**24,BOT=2**16
/** Carry-less adaptive range decoder. One fixed prior per group. */
function reader(data:Uint8Array){
 let low=0,range=0xffffffff,code=0,at=0
 const next=()=>data[at++]??0
 for(let i=0;i<4;i++)code=(code*256+next())>>>0
 return {get used(){return at},group(n:number){
  const c=Array.from({length:2*LIM+1},(_,k)=>Math.max(1,Math.floor(32*.6**Math.abs(k-LIM)))),out=new Int8Array(n)
  let total=c.reduce((a,b)=>a+b)
  for(let i=0;i<n;i++){
   const r=Math.floor(range/total),f=Math.min(total-1,Math.floor(((code-low)>>>0)/r))
   let k=0,sum=0
   while(sum+c[k]<=f)sum+=c[k++]
   low=(low+r*sum)>>>0;range=r*c[k]
   for(;;){
    if(((low^((low+range)>>>0))>>>0)>=TOP){if(range>=BOT)break;range=(-low>>>0)&(BOT-1)}
    code=(code*256+next())>>>0;low=(low<<8)>>>0;range=(range*256)>>>0
   }
   c[k]+=24;total+=24
   if(total>8192){total=0;for(let j=0;j<c.length;j++)total+=c[j]=(c[j]+1)>>1}
   out[i]=k-LIM
  }
  return out
 }}
}
export type Model=ReturnType<typeof open>
/** A larger limit exists only for ablation files, never for the candidate. */
export function open(file:Uint8Array,limit=LIMIT){
 ensure(file.length>40&&file.length<=limit)
 const body=file.subarray(0,-8),mark=sha256(body)
 ensure(file.subarray(-8).every((v,i)=>v===mark[i])&&body[0]===84&&body[1]===55&&body[2]===1)
 const [np,c0,c1,c2,h,g,nb,floor,reach]=body.subarray(3,12)
 ensure(np===PLANES&&nb===BANDS&&2**-floor===FLOOR)
 ensure([c0,c1,c2,h].every(v=>v>0&&v<=64)&&[c0,c1,c2].every(v=>v%4===0)&&g<=64)
 const v=new DataView(body.buffer,body.byteOffset,body.length)
 const cuts=[12,13,14].map(i=>v.getInt8(i)/32),apart=Array.from(body.subarray(15,18)),slope=body[18]/256,gap=body[19]
 ensure(apart.every(a=>a>0&&a<=40)&&gap<=40)
 const wide=c2*(nb>>3),K=3
 // [rows, columns, steps] in file order. GRU gates share one step each.
 const shape:[number,number,number][]=[[c0,np*9,c0],[c1,c0*9,c1],[c2,c1*9,c2],[h,wide,h]]
 if(g)for(let d=0;d<2;d++)for(const n of [h,g])for(let q=0;q<3;q++)shape.push([g,n,1])
 shape.push([K,h+2*g,K])
 let at=20
 const steps=shape.map(([,,n])=>Array.from(body.subarray(at,at+=n),k=>2**(-k/16)))
 const sizes=g?[c0,c1,c2,h,3*g,3*g,K]:[c0,c1,c2,h,K]
 const scale=Array.from(body.subarray(at,at+=sizes.length),k=>2**(-(k-64)/16))
 const bias=sizes.map((n,j)=>{const b=Float64Array.from({length:n},(_,i)=>v.getInt8(at+i)*scale[j]);at+=n;return b})
 ensure(at<body.length)
 const code=reader(body.subarray(at)),w:Float64Array[]=[]
 for(let i=0;i<shape.length;){
  // The three gate blocks of one matrix share a coding context.
  const n=g&&i>=4&&i<16?3:1,q=code.group(shape.slice(i,i+n).reduce((a,[r,c])=>a+r*c,0));let p=0
  for(let j=0;j<n;j++,i++){const [r,c,s]=shape[i];w.push(Float64Array.from({length:r*c},(_,k)=>q[p+k]*steps[i][s>1?Math.floor(k/c):0]));p+=r*c}
 }
 ensure(code.used>=body.length-at&&code.used<=body.length-at+8)
 /** 3x3 convolution, rectifier and pairwise band maximum. Input and output
  * are [time][band][channel]. Work is spent on nonzero inputs only. */
 function conv(b:number,i:number,o:number,m:Float64Array,off:Float64Array){
  const half=b>>1,acc=new Float64Array((b+2)*o),k=new Float64Array(9*i*o)
  // Input band f reaches output bands f-1, f, f+1 with kernel columns 2, 1, 0.
  // One run of 3 x o values per time offset and input channel.
  for(let u=0;u<o;u++)for(let j=0;j<i;j++)for(let q=0;q<9;q++)k[((Math.floor(q/3)*i+j)*3+2-q%3)*o+u]=m[(u*i+j)*9+q]
  const span=3*o
  return (x:Float32Array,n:number)=>{
  const y=new Float32Array(n*half*o)
  for(let t=0;t<n;t++){
   for(let f=0;f<b+2;f++)acc.set(off,f*o)
   for(let d=0;d<3;d++){
    const s=t+d-1
    if(s<0||s>=n)continue
    for(let f=0;f<b;f++)for(let j=0;j<i;j++){
     const a=x[(s*b+f)*i+j]
     if(a===0)continue
     const from=(d*i+j)*span,to=f*o
     for(let u=0;u<span;u+=4){
      acc[to+u]+=a*k[from+u];acc[to+u+1]+=a*k[from+u+1]
      acc[to+u+2]+=a*k[from+u+2];acc[to+u+3]+=a*k[from+u+3]
     }
    }
   }
   for(let f=0;f<half;f++)for(let u=0;u<o;u++){const p=(2*f+1)*o+u;y[(t*half+f)*o+u]=Math.max(0,acc[p],acc[p+o])}
  }
  return y
  }
 }
 const BLOCK=256,HALO=3
 function gru(x:Float32Array,n:number,out:Float32Array,width:number,to:number,m:Float64Array[],b:Float64Array,back:boolean){
  const s=new Float64Array(g),r=new Float64Array(g),z=new Float64Array(g),sig=(v:number)=>1/(1+Math.exp(-v))
  const next=new Float64Array(g)
  for(let j=0;j<n;j++){
   const t=back?n-1-j:j,at=t*h
   for(let u=0;u<g;u++){
    let a=b[u],c=b[g+u]
    for(let i=0;i<h;i++){const q=x[at+i];a+=q*m[0][u*h+i];c+=q*m[1][u*h+i]}
    for(let i=0;i<g;i++){a+=s[i]*m[3][u*g+i];c+=s[i]*m[4][u*g+i]}
    r[u]=sig(a);z[u]=sig(c)
   }
   for(let u=0;u<g;u++){
    let a=b[2*g+u],c=0
    for(let i=0;i<h;i++)a+=x[at+i]*m[2][u*h+i]
    for(let i=0;i<g;i++)c+=s[i]*m[5][u*g+i]
    next[u]=(1-z[u])*Math.tanh(a+r[u]*c)+z[u]*s[u]
   }
   s.set(next);out.set(next,t*width+to)
  }
 }
 /** Class logits every 10 ms, [time][class]. */
 function* logits(n:number,lens:Float32Array):Pass<Float32Array>{
  // Three convolutions see three frames to either side, so short blocks with
  // that overlap give the same numbers as one pass over the song.
  const one=conv(nb,np,c0,w[0],bias[0]),two=conv(nb>>1,c0,c1,w[1],bias[1]),three=conv(nb>>2,c1,c2,w[2],bias[2])
  const last=nb>>3,width=h+2*g,d=new Float32Array(n*h),y=new Float32Array(n*width),out=new Float32Array(n*K)
  for(let a=0;a<n;a+=BLOCK){
   yield .9*a/n
   const lo=Math.max(0,a-HALO),end=Math.min(n,a+BLOCK),m=Math.min(n,end+HALO)-lo,q=new Float32Array(m*nb*np)
   // Planes arrive as [time][plane][band].
   for(let t=0;t<m;t++)for(let p=0;p<np;p++)for(let f=0;f<nb;f++)q[(t*nb+f)*np+p]=lens[((lo+t)*np+p)*nb+f]
   const x=three(two(one(q,m),m),m)
   for(let t=a;t<end;t++)for(let u=0;u<h;u++){
    let v=bias[3][u]
    // The dense layer reads channels first, then bands.
    for(let c=0;c<c2;c++)for(let f=0;f<last;f++)v+=x[((t-lo)*last+f)*c2+c]*w[3][u*wide+c*last+f]
    y[t*width+u]=d[t*h+u]=Math.tanh(v)
   }
  }
  yield .9
  if(g){
   gru(d,n,y,width,h,w.slice(4,10),bias[4],false);yield .95
   gru(d,n,y,width,h+g,w.slice(10,16),bias[5],true)
  }
  const m=w[w.length-1],b=bias[bias.length-1]
  for(let t=0;t<n;t++)for(let k=0;k<K;k++){
   let a=b[k]
   for(let i=0;i<width;i++)a+=y[t*width+i]*m[k*width+i]
   out[t*K+k]=a
  }
  return out
 }
 function* steps_(left:Float32Array,right=left):Pass<Float32Array>{
  const s=yield* stage(bands(left,right) as Pass<{n:number;mag:Float32Array}>,0,.4),p=planes(s.n,s.mag,reach*2)
  return yield* stage(logits(p.n,p.x),.4,1)
 }
 return {bytes:file.length,reach:reach*2,cuts,apart,slope,gap,weights:w.reduce((a,b)=>a+b.length,0),logits,listen:steps_,hear:(l:Float32Array,r=l)=>run(steps_(l,r))}
}
/** Every given candidate at its own frame, plus 10 ms frames farther than
 * gap from all of them. Index -1 marks an added frame. */
export function clock(frames:number[],n:number,gap:number){
 const out:{frame:number;index:number}[]=[]
 let j=0
 for(let t=0;t<n;t++){
  const own=2*t
  while(j<frames.length&&frames[j]<own)out.push({frame:frames[j],index:j++})
  if(gap&&(!j||own-frames[j-1]>gap)&&(j===frames.length||frames[j]-own>gap))out.push({frame:own,index:-1})
 }
 while(j<frames.length)out.push({frame:frames[j],index:j++})
 return out
}
/** One decision per unchanged candidate and class. A candidate takes the
 * strongest activation within 15 ms, reduced by its distance. Strongest
 * first, and nothing closer than the class separation is kept. */
export function choose(act:Float32Array,frames:ArrayLike<number>,k:number,cut:number,apart:number,slope:number,K=3){
 const n=act.length/K,m=frames.length,s=new Float64Array(m).fill(-1e9)
 for(let i=0;i<m;i++){
  const c=frames[i]
  for(let t=Math.max(0,(c-3)>>1);t<n&&2*t-c<=3;t++){
   const d=Math.abs(2*t-c)
   if(d<=3)s[i]=Math.max(s[i],act[t*K+k]-slope*d)
  }
 }
 const keep=new Uint8Array(m)
 for(const i of Array.from({length:m},(_,i)=>i).sort((a,b)=>s[b]-s[a]||a-b)){
  if(s[i]<cut)break
  let free=true
  for(let j=i-1;free&&j>=0&&frames[i]-frames[j]<apart;j--)free=!keep[j]
  for(let j=i+1;free&&j<m&&frames[j]-frames[i]<apart;j++)free=!keep[j]
  if(free)keep[i]=1
 }
 return {keep,score:s}
}
