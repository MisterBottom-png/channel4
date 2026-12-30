/** Frozen-activation peak experiments. Research only. The deployed
 * specialization has no search loop, label access or conditional tuning. */
const unit=(x:number)=>Math.max(0,Math.min(1,x))
const clip=(x:number)=>Math.max(-1,Math.min(1,x))
const logit=(p:number)=>Math.log((1e-5+p)/(1.00001-p))
interface Features {
 p:Float32Array
 peaks:{i:number;x:number;local:number;global:number;prominence:number;shoulder:number;role:number;ridge:number;sharp:number;mid:number}[]
}
export function geometry(p:Float32Array,roles?:Float32Array):Features {
 const peaks:Features['peaks']=[]
 const n=p.length
 const sorted=p.slice().sort(),q=(v:number)=>sorted[Math.min(n-1,Math.floor(n*v))]
 const center=q(.5),high=q(.95)
 const global=clip((.16-center)*1.5+(.7-high)*1.1)
 const fn=(i:number,j:number)=>{
  const left=new Float32Array(7),right=left.slice()
  if(!roles)return 0
  j=Math.min(j,i,n-i)
  if(j<2)return 0
  for(let k=0;k<j;k++)for(let r=0;r<7;r++){
    left[r]+=roles[(i-1-k)*7+r]/j
    right[r]+=roles[(i+k)*7+r]/j
  }
  let f=0
  for(let r=0;r<7;r++)f+=Math.abs(left[r]-right[r])
  return f*.5
 }
 for(let i=10;i<=n-10;i++){
  const x=p[i]
  if(x<p[i-1]||x<=p[i+1]||x<.14)continue
  let before=x,after=x,sum=0,count=0,strength=0,past=0,future=0
  for(let k=1;k<=60;k++){
    if(k<=20){before=Math.min(before,p[i-k]??before);after=Math.min(after,p[i+k]??after)}
    if(k<=4)strength+=((p[i-k]??0)+(p[i+k]??0))/8
    if(k<6)continue
    for(const j of [i-k,i+k])if(j>=0&&j<n){
      sum+=p[j];count++
      if(k<29&&j<i)past=Math.max(past,p[j])
      if(k<29&&j>i)future=Math.max(future,p[j])
    }
  }
  const prominence=x-Math.max(before,after)
  const local=sum/Math.max(1,count),ridge=x-strength
  const shoulder=x-Math.max(past,future)
  const role=.55*fn(i,14)+.45*fn(i,32)
  const a=logit(p[i-1]),b=logit(x),c=logit(p[i+1])
  const mid=i+.5*clip((c-a)/Math.max(1e-6,2*b-c-a))
  const sharp=clip(.5*(2*b-c-a))
  peaks.push({i,x,local,global,prominence,shoulder,role,ridge,sharp,mid})
 }
 return {p,peaks}
}
export const trials=['fixed','global','local','strength','shoulder','prominence','ridge','role','compound','separate','interval','sequence','all','refine']
export function trial({p,peaks}:Features,opt:string,threshold:number,seconds:number){
 const min=Math.round(seconds*4)
 const paths=opt==='sequence'||opt==='all'
 const adaptive=opt==='interval'||opt==='all'||opt==='separate'
 const shift=opt==='refine'
 const candidates=[]
 for(const v of peaks){
  const {x,local,global,role,prominence,shoulder,ridge}=v
  let score=x
  switch(opt){
    case 'global':score+=.16*global;break
    case 'local':score+=.7*(.2-local);break
    case 'strength':score+=.38*(x-local-.65);break
    case 'shoulder':score+=.16*(shoulder-.37);break
    case 'prominence':score+=.32*(prominence-.72);break
    case 'ridge':score+=.46*(ridge-.41);break
    case 'role':score+=.31*(role-.42);break
    case 'interval':case 'compound':case 'all':case 'refine':
      score+=.20*(role-.44)+.26*(.19-local)+.16*(prominence-.74)+.05*global;break
  }
  if(score>=threshold)candidates.push({score,i:v.i,mid:v.mid})
 }
 const separate=(i:number,j:number)=>{
  if(Math.abs(j-i)>=min)return true
  if(!adaptive||Math.abs(j-i)<9)return false
  let valley=1
  for(let k=Math.min(i,j)+1;k<Math.max(i,j);k++)valley=Math.min(valley,p[k])
  const d=Math.min(1,Math.abs(j-i)/min)
  return valley<.20+d*.22&&Math.min(p[i],p[j])>.93-.17*d
 }
 if(!paths){
  const keep:number[]=[],at:number[]=[]
  for(const {i,mid} of candidates.sort((a,b)=>b.score-a.score)){
    if(keep.every(j=>separate(i,j))){keep.push(i);at.push(shift?mid:i)}
  }
  return at.sort((a,b)=>a-b).map(i=>i*.25)
 }
 // Maximum weight compatible subset, including close doublets. Each
 // predecessor has its own cost. Ignore weak near-duplicates.
 const cost=new Float64Array(candidates.length+1),prev=new Int32Array(cost.length)
 let best=0
 for(let k=1;k<cost.length;k++){
  const c=candidates[k-1],reward=c.score-threshold+.025
  cost[k]=reward
  for(let j=k-1;j>0;j--){
    const r=candidates[j-1],dist=(c.i-r.i)/min
    if(!separate(c.i,r.i))continue
    const value=cost[j]+reward-.20*Math.max(0,1.25-dist)**2
    if(value>cost[k]){cost[k]=value;prev[k]=j}
  }
  if(cost[k]>cost[best])best=k
 }
 const result=[]
 while(best){result.push(candidates[best-1].i*.25);best=prev[best]}
 return result.reverse()
}
