/** False hits, found hits and F1 for every set. onOther: false hits that fall on
 * another drum (tom, conga, shaker and so on), where the set notes those.
 * usage: score.mjs DIR OUT.json */
import {readFileSync as file,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {pair} from '../../metrics.mjs'
const [dir,out]=process.argv.slice(2),parts=ls(dir).filter(f=>/^snare-\d+\.json$/.test(f)).map(f=>JSON.parse(file(dir+'/'+f,'utf8')))
if(new Set(parts.map(p=>p.frozen)).size!==1)throw Error('Mixed freezes')
const rows=parts.flatMap(p=>p.rows).sort((a,b)=>a.set<b.set?-1:a.set>b.set?1:a.clip<b.clip?-1:1),arms=Object.keys(rows[0].est),names=['kick','snare','cymbal'],sets=['songs-new','songs-new-kit','songs-known-kit','slakh-new-kit','control-new','mdb','neuro','control-old','egmd','egmd-empty','idmt','slakh-60'].filter(s=>rows.some(r=>r.set===s))
// found, called, wanted. A call on an ignored note counts as neither.
const one=(r,a,tol)=>[0,1,2].map(k=>{const m=pair(r.truth[k],r.est[a][k],tol).matches;let n=r.est[a][k].length;if(r.soft[k].length){const hit=new Set(m.map(q=>q.j));n-=pair(r.soft[k],r.est[a][k].filter((_,j)=>!hit.has(j)),tol).matches.length}return [m.length,n,r.truth[k].length]})
const add=(a,b)=>a.map((v,i)=>v+b[i]),sum=l=>l.reduce(add,[0,0,0]),rnd=v=>Number.isFinite(v)?+v.toFixed(2):null,F=c=>200*c[0]/(c[1]+c[2])
const row=c=>({found:c[0],falseHits:c[1]-c[0],wanted:c[2],precision:rnd(100*c[0]/c[1]),recall:rnd(100*c[0]/c[2]),f1:rnd(F(c))})
function random(a){return ()=>{a=a+0x6d2b79f5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/2**32}}
const result={frozen:parts[0].frozen,arms,sets:{}}
for(const s of sets){
 const list=rows.filter(r=>r.set===s),o=result.sets[s]={clips:list.length,minutes:rnd(list.reduce((q,r)=>q+r.seconds,0)/60)}
 for(const tol of [.05,.025]){
  const T=Object.fromEntries(arms.map(a=>[a,list.map(r=>one(r,a,tol))])),q=o['±'+tol*1000+' ms']={}
  for(const a of arms){const per=[0,1,2].map(k=>sum(T[a].map(c=>c[k])));q[a]={all:row(sum(per)),...Object.fromEntries(names.map((n,k)=>[n,row(per[k])])),onOther:list.reduce((x,r,i)=>{if(!r.other)return x;for(let k=0;k<3;k++){const m=pair(r.truth[k],r.est[a][k],tol).matches,hit=new Set(m.map(q=>q.j));let left=r.est[a][k].filter((_,j)=>!hit.has(j));if(r.soft[k].length){const g=new Set(pair(r.soft[k],left,tol).matches.map(q=>q.j));left=left.filter((_,j)=>!g.has(j))}x+=left.filter(t=>r.other.some(o=>Math.abs(o-t)<=tol)).length}return x},0),drumlessCalls:list.reduce((x,r,i)=>x+(r.truth.every(t=>!t.length)?sum(T[a][i])[1]:0),0)}}
  // Paired resampling of whole clips, 10,000 draws, against T6 and the first T7.
  const draw=random(7007),flat=Object.fromEntries(arms.map(a=>[a,T[a].map(sum)])),keep={};for(const a of arms)keep[a]=[]
  for(let b=0;b<10000;b++){const c=Object.fromEntries(arms.map(a=>[a,[0,0,0]]));for(let i=0;i<list.length;i++){const j=Math.floor(draw()*list.length);for(const a of arms)for(let u=0;u<3;u++)c[a][u]+=flat[a][j][u]}for(const a of arms)keep[a].push([F(c[a]),c[a][1]-c[a][0]])}
  const ci=v=>{const x=v.filter(Number.isFinite).sort((p,q)=>p-q);return x.length?[rnd(x[Math.floor(.025*x.length)]),rnd(x[Math.floor(.975*x.length)])]:null}
  o['paired ±'+tol*1000+' ms']=Object.fromEntries(arms.flatMap(a=>['t6','strict'].filter(b=>b!==a&&a!=='t6').map(b=>[`${a} - ${b}`,{f1:rnd(q[a].all.f1-q[b].all.f1),f1CI95:ci(keep[a].map((v,i)=>v[0]-keep[b][i][0])),falseHits:q[a].all.falseHits-q[b].all.falseHits,falseHitsCI95:ci(keep[a].map((v,i)=>v[1]-keep[b][i][1]))}])))
  if(tol===.05&&flat.strict)o.betterF1ThanStrict=Object.fromEntries(arms.slice(1).map(a=>[a,list.filter((_,i)=>F(flat[a][i])>F(flat.strict[i])).length]))
 }
}
save(out,JSON.stringify(result,null,1)+'\n')
for(const [s,o] of Object.entries(result.sets)){console.log(`\n${s}  ${o.clips} clips, ${o.minutes} min`);for(const a of arms){const q=o['±50 ms'][a];console.log('  '+a.padEnd(14),`false ${String(q.all.falseHits).padStart(5)} (${names.map(n=>q[n].falseHits).join('/')})  found ${q.all.found}/${q.all.wanted}  P ${q.all.precision} R ${q.all.recall} F1 ${q.all.f1} (${names.map(n=>q[n].f1).join('/')})  ±25 ${o['±25 ms'][a].all.f1}  on other drums ${q.onOther}  drumless ${q.drumlessCalls}`)}}
