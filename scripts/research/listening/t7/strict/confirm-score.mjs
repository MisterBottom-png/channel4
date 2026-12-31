/** Apply the CONFIRM.md rule. usage: confirm-score.mjs DIR OUT.json */
import {readFileSync as file,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {pair} from '../../metrics.mjs'
const [dir,out]=process.argv.slice(2),rows=ls(dir).filter(f=>/^strict-\d+\.json$/.test(f)).flatMap(f=>JSON.parse(file(dir+'/'+f,'utf8')).rows).sort((a,b)=>a.clip<b.clip?-1:1),arms=['t6','strict','retrained'],names=['kick','snare','cymbal']
const one=(r,a,tol)=>[0,1,2].map(k=>{const m=pair(r.truth[k],r.est[a][k],tol).matches;let n=r.est[a][k].length;if(r.soft[k].length){const hit=new Set(m.map(q=>q.j));n-=pair(r.soft[k],r.est[a][k].filter((_,j)=>!hit.has(j)),tol).matches.length}return [m.length,n,r.truth[k].length]})
const add=(a,b)=>a.map((v,i)=>v+b[i]),sum=l=>l.reduce(add,[0,0,0]),F=c=>200*c[0]/(c[1]+c[2]),rnd=v=>+v.toFixed(2),row=c=>({found:c[0],falseHits:c[1]-c[0],wanted:c[2],precision:rnd(100*c[0]/c[1]),recall:rnd(100*c[0]/c[2]),f1:rnd(F(c))}),result={sets:{}}
function random(a){return ()=>{a=a+0x6d2b79f5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/2**32}}
for(const s of ['slakh','control-new']){
 const list=rows.filter(r=>r.set===s),o=result.sets[s]={clips:list.length,minutes:rnd(list.reduce((q,r)=>q+r.seconds,0)/60)}
 for(const tol of [.05,.025]){const q=o['±'+tol*1000+' ms']={},flat={}
  for(const a of arms){const T=list.map(r=>one(r,a,tol));flat[a]=T.map(sum);q[a]={all:row(sum(flat[a])),...Object.fromEntries(names.map((n,k)=>[n,row(sum(T.map(c=>c[k])))])),drumlessCalls:list.reduce((x,r,i)=>x+(r.truth.every(t=>!t.length)?flat[a][i][1]:0),0)}}
  const draw=random(7007),d=[];for(let b=0;b<10000;b++){const c={strict:[0,0,0],retrained:[0,0,0]};for(let i=0;i<list.length;i++){const j=Math.floor(draw()*list.length);for(const a in c)for(let u=0;u<3;u++)c[a][u]+=flat[a][j][u]}d.push(F(c.retrained)-F(c.strict))}
  d.sort((a,b)=>a-b);q['retrained - strict']={f1:rnd(q.retrained.all.f1-q.strict.all.f1),ci95:[rnd(d[250]),rnd(d[9749])],betterSongs:list.filter((_,i)=>F(flat.retrained[i])>F(flat.strict[i])).length}
 }
}
const a=result.sets.slakh['±50 ms'],c=result.sets['control-new']['±50 ms'].retrained
result.rule={falseHitsNotAboveStrict:a.retrained.all.falseHits<=a.strict.all.falseHits,falseHitsBelowT6:a.retrained.all.falseHits<a.t6.all.falseHits,f1Higher:a['retrained - strict'].ci95[0]>0,controlF1:c.all.f1>=90,controlDrumless:c.drumlessCalls<=10}
result.recommendation=Object.values(result.rule).every(Boolean)?'retrained':'strict'
save(out,JSON.stringify(result,null,1)+'\n')
for(const [s,o] of Object.entries(result.sets)){console.log('\n'+s,o.clips,'clips',o.minutes,'min');for(const n of arms){const q=o['±50 ms'][n];console.log('  '+n.padEnd(10),`false ${q.all.falseHits} (${names.map(k=>q[k].falseHits).join('/')}) found ${q.all.found}/${q.all.wanted} P ${q.all.precision} R ${q.all.recall} F1 ${q.all.f1} (${names.map(k=>q[k].f1).join('/')}) ±25 ${o['±25 ms'][n].all.f1} drumless ${q.drumlessCalls}`)};console.log('  ',o['±50 ms']['retrained - strict'])}
console.log(result.rule,result.recommendation)
