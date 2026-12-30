/** Fit on training-group labels only. Damped full-batch Newton updates,
 * L2 prior on weights. Fold perturbations use independent edge jitter. */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {random} from './controls.mjs'
import {bytes,sha,seal,unseal} from './inputs.mjs'
import {fingerprint,contrasts} from '../../../src/music/association.ts'
const [root,folds,dest]=process.argv.slice(2)
const seed=254371,rng=random(seed)
const train=unseal(join(folds,'train-ref.json'))
const hz=44100/2048,rows=[],latents=[]
for(const r of train){
 const profile=new Float32Array(bytes(join(root,'compact',r.hash+'.f32')))
 assert.equal(sha(profile),r.hash)
 const seconds=profile.length/(12*hz)
 const pieces=r.pieces.filter(s=>s.letter&&(s.end??seconds)-s.start>=3.05)
 for(const amp of [0,.45,1.14]){
  const jitter=()=>amp*(rng()-.5)*2
  const prints=pieces.map(p=>fingerprint({profile,hz,duration:seconds},{start:Math.max(0,p.start+jitter()),end:Math.min(seconds,(p.end??seconds)+jitter()),origin:'section'}))
  for(let i=0;i<prints.length;i++)for(let j=Math.max(0,i-24);j<i;j++){
    const {data,coverage}=contrasts(prints[j],prints[i])
    if(coverage<.45)continue
    rows.push(Float64Array.of(...data,1))
    latents.push(Number(pieces[i].letter[0].toUpperCase()===pieces[j].letter[0].toUpperCase()))
  }
 }
}
const n=rows.length,k=rows[0].length
const w=new Float64Array(k),g=new Float64Array(k),h=new Float64Array(k*k)
const regularizer=3
function solve(){
 for(let i=0;i<k;i++){
  const diag=h[i*k+i]
  assert.ok(diag>1e-8)
  for(let j=i;j<k;j++)h[i*k+j]/=diag
  g[i]/=diag
  for(let z=0;z<k;z++){
   if(z===i)continue
   const beta=h[z*k+i]
   for(let j=i;j<k;j++)h[z*k+j]-=beta*h[i*k+j]
   g[z]-=beta*g[i]
  }
 }
 for(let i=0;i<k;i++)w[i]-=g[i]
}
function update(){
 h.fill(0);g.fill(0)
 for(let i=0;i<k-1;i++){
   h[i*k+i]=regularizer
   g[i]=regularizer*w[i]
 }
 let loss=0
 for(let r=0;r<n;r++){
   const x=rows[r],y=latents[r]
   let z=0
   for(let j=0;j<k;j++)z+=w[j]*x[j]
   const p=1/(1+Math.exp(-z)),v=p*(1-p)
   loss+=Math.log1p(Math.exp(y?-z:z))
   for(let j=0;j<k;j++){
     g[j]+=(p-y)*x[j]
     const a=v*x[j]
     for(let l=0;l<=j;l++)h[j*k+l]+=a*x[l]
   }
 }
 for(let i=0;i<k;i++)for(let j=0;j<i;j++)h[j*k+i]=h[i*k+j]
 solve()
 return loss/n
}
const loss=Array.from({length:10},update)
const weights=Float32Array.from(w)
assert.ok(weights.every(Number.isFinite))
const data={version:1,weights:Array.from(weights),digest:sha(weights),recordings:train.length,seed,loss,n,regularizer,
 positives:latents.reduce((a,b)=>a+b),group:sha(file(join(folds,'train-ref.json'))),
 source:sha(file('src/music/association.ts')),training:sha(file('scripts/research/listening/fit-family.mjs'))}
seal(dest,data)
console.log(data.n,data.positives,data.loss.at(-1),data.digest)
