/** Read saved event times and write every registered number.
 * usage: score.mjs BLINDDIR OUT.json */
import {readFileSync as file,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {pair} from '../metrics.mjs'
const [dir,out]=process.argv.slice(2),parts=ls(dir).filter(f=>/^blind-\d+\.json$/.test(f)).map(f=>JSON.parse(file(dir+'/'+f,'utf8')))
if(new Set(parts.map(p=>p.frozen)).size!==1)throw Error('Mixed freezes')
const rows=parts.flatMap(p=>p.rows).sort((a,b)=>a.set<b.set?-1:a.set>b.set?1:a.clip<b.clip?-1:1),arms=Object.keys(rows[0].est),names=['kick','snare','cymbal']
const panels={mdb:['mdb'],historical:['first-reserve','broad-reserve','noise-reserve','first-validation','broad-validation','noise-validation'],neurofunk:['neuro'],egmd:['egmd'],'egmd-empty':['egmd-empty']}
/** matched, detected, reference */
function counts(row,arm,tol){return [0,1,2].map(k=>{
 const ref=row.truth[k],est=row.est[arm][k],m=pair(ref,est,tol).matches;let n=est.length
 if(row.soft?.[k].length){const hit=new Set(m.map(q=>q.j)),rest=est.filter((_,j)=>!hit.has(j));n-=pair(row.soft[k],rest,tol).matches.length}
 return [m.length,n,ref.length]})}
const f=c=>c[1]+c[2]?200*c[0]/(c[1]+c[2]):null,add=(a,b)=>a.map((v,i)=>v+b[i]),sum=a=>a.reduce(add,[0,0,0])
const rnd=v=>v===null?null:+v.toFixed(2),stats=c=>({precision:c[1]?rnd(100*c[0]/c[1]):null,recall:c[2]?rnd(100*c[0]/c[2]):null,f1:rnd(f(c)),matched:c[0],detected:c[1],reference:c[2],falsePositives:c[1]-c[0]})
function random(seed){let a=seed>>>0;return ()=>{a=a+0x6d2b79f5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/2**32}}
const result={frozen:parts[0].frozen,arms,panels:{}}
for(const [panel,sets] of Object.entries(panels)){
 const list=rows.filter(r=>sets.includes(r.set));if(!list.length)continue
 const o=result.panels[panel]={clips:list.length,seconds:rnd(list.reduce((s,r)=>s+r.seconds,0)),groups:new Set(list.map(r=>r.group)).size}
 for(const tol of [.05,.025]){
  const table=Object.fromEntries(arms.map(a=>[a,list.map(r=>counts(r,a,tol))])),q=o['±'+tol*1000+' ms']={}
  for(const a of arms){
   const per=[0,1,2].map(k=>sum(table[a].map(c=>c[k]))),all=sum(per),songs=table[a].map(c=>f(sum(c))).filter(v=>v!==null)
   const empty=list.map((r,i)=>r.truth.every(t=>!t.length)?i:-1).filter(i=>i>=0)
   q[a]={pooled:stats(all),classMean:rnd(per.map(f).filter(v=>v!==null).reduce((x,y)=>x+y,0)/per.filter(c=>f(c)!==null).length),songMean:rnd(songs.reduce((x,y)=>x+y,0)/songs.length),...Object.fromEntries(names.map((n,k)=>[n,stats(per[k])])),
    drumless:{clips:empty.length,calls:empty.reduce((s,i)=>s+sum(table[a][i])[1],0)}}
   const g=[0,0];let t=[0,0];for(const r of list){g[0]+=pair(r.ghost,r.est[a][1],tol).matches.length;g[1]+=r.ghost.length
    // A full overlap is kick, snare and cymbal within 30 ms of the snare.
    for(const s of r.truth[1]){const near=(x,d)=>x.some(v=>Math.abs(v-s)<=d);if(near(r.truth[0],.03)&&near(r.truth[2],.03)){t[1]++;if([0,1,2].every(k=>near(r.est[a][k],tol)))t[0]++}}}
   q[a].ghostSnare={recovered:g[0],of:g[1]};q[a].triple={recovered:t[0],of:t[1]}
  }
  // Paired bootstrap over independent groups, 10,000 draws.
  const groups=[...new Set(list.map(r=>r.group))],by=groups.map(g=>list.flatMap((r,i)=>r.group===g?[i]:[])),paired={},draw=random(7007),B=10000
  const cell=Object.fromEntries(arms.map(a=>[a,by.map(ix=>[0,1,2].map(k=>sum(ix.map(i=>table[a][i][k]))))])),keep=Object.fromEntries(arms.map(a=>[a,{all:[],class:[[],[],[]]}]))
  for(let b=0;b<B;b++){
   const pick=groups.map(()=>Math.floor(draw()*groups.length))
   for(const a of arms){const c=[[0,0,0],[0,0,0],[0,0,0]];for(const g of pick)for(let k=0;k<3;k++)for(let u=0;u<3;u++)c[k][u]+=cell[a][g][k][u];keep[a].all.push(f(sum(c)));c.forEach((v,k)=>keep[a].class[k].push(f(v)))}
  }
  const ci=v=>{const s=v.filter(x=>Number.isFinite(x)).sort((x,y)=>x-y);return s.length?[rnd(s[Math.floor(.025*s.length)]),rnd(s[Math.min(s.length-1,Math.floor(.975*s.length))])]:null}
  for(const a of arms){q[a].ci95=ci(keep[a].all);for(const base of ['t6','loose'])if(a!==base&&a!=='loose')paired[`${a} - ${base}`]={pooled:rnd(q[a].pooled.f1-q[base].pooled.f1),ci95:ci(keep[a].all.map((v,i)=>v-keep[base].all[i])),classes:Object.fromEntries(names.map((n,k)=>[n,{difference:rnd((q[a][n].f1??0)-(q[base][n].f1??0)),ci95:ci(keep[a].class[k].map((v,i)=>v-keep[base].class[k][i]))}]))}}
  o['paired ±'+tol*1000+' ms']=paired
 }
}
save(out,JSON.stringify(result,null,1)+'\n')
for(const [p,o] of Object.entries(result.panels))for(const a of arms){const q=o['±50 ms'][a],z=o['±25 ms'][a];console.log(p.padEnd(11),a.padEnd(12),'F1',q.pooled.f1,q.ci95,'P',q.pooled.precision,'R',q.pooled.recall,'class',names.map(n=>q[n].f1).join('/'),'mean',q.classMean,'±25',z.pooled.f1,'empty',q.drumless.calls,'ghost',q.ghostSnare.recovered+'/'+q.ghostSnare.of,'triple',q.triple.recovered+'/'+q.triple.of)}
