/** Consolidate the single post-freeze decision without searching tests. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {panels} from '../triple/transfer6.mjs'
import {held} from '../ghost/nomination.mjs'
import {lock,spec,out,frozen,windows,labels,pct,num,pp,fraction,sum,csv,zip,rows} from './tables.mjs'
const archived=k=>JSON.parse(gunzipSync(file(join(out,'scores',k+'.json.gz'))))
const tests=archived('transfer'),kits=archived('fresh'),veto=frozen('veto-score')
const browser=process.argv.includes('--browser')?archived('browser'):null
const dev=frozen(spec.tag+'-analysis').models[spec.selected],orig=frozen('prior-dev-results')
const devel=archived('development')
const [before,after]=devel.controls
assert.equal(lock,tests.lock)
assert.equal(lock,kits.lock)
assert.equal(devel.current,spec.digest)
assert.equal(dev.digest,spec.digest)
assert.equal(dev.bytes,spec.bytes)
assert.equal(held().spec.bytes,8568)
assert.deepEqual(new Set(Object.keys(tests.scores)),new Set(panels))
const numbers={},trials=Object.values(tests.scores)
const pair=(k,w=50)=>['base','test'].map(v=>tests.scores[k].methods[v][w])
const [b,t]=pair('kit-reserve'),[d0,d]=pair('diagnostic'),[h0,h]=pair('hidden')
const [hby0,hby]=['base','test'].map(v=>frozen('judge-hidden').models[v].out[50].by['mode/triple'])
const primary=tests.scores['kit-reserve'].book[50]
const bounds=primary.contrast.intervals
assert.deepEqual(bounds,kits.stats[50].all.intervals)
const lines=[['category','metric','base','test','target','status']]
const add=(cat,label,u,v,goal,ok)=>lines.push([cat,label,u,v,goal,ok?'Pass':'Fail'])
const floor=(cat,label,base,trial,threshold)=>add(cat,label,pct(base),pct(trial),'≥'+pct(threshold),trial>=threshold)
const cap=(cat,label,base,trial,threshold)=>add(cat,label,base,trial,'≤'+threshold,trial<=threshold)
const counts=(cat,label,a,b,n,target)=>add(cat,label,fraction(a,n),fraction(b,n),'≥'+fraction(target,n),b>=target)
const cat='Development'
floor(cat,'Original mean class F1',before.q.original,after.q.original,.93)
floor(cat,'Harder mean class F1',before.q.broad,after.q.broad,.90)
floor(cat,'Development kit F1',before.q.kit.f,after.q.kit.f,.85)
floor(cat,'Kit snare precision',before.q.snare.p,after.q.snare.p,.7938)
floor(cat,'Kit snare recall',before.q.snare.r,after.q.snare.r,.75)
floor(cat,'Dense F1',before.q.dense.f,after.q.dense.f,.6603)
floor(cat,'Dense recall',before.q.dense.r,after.q.dense.r,.40)
cap(cat,'Dense false calls',before.q.dense.extra,after.q.dense.extra,81)
counts(cat,'Quiet snares',before.q.ghost,after.q.ghost,684,74)
cap(cat,'Quiet panel · drumless',before.q.mix.empty,after.q.mix.empty,29)
cap(cat,'Quiet panel · active',before.q.mix.extra-before.q.mix.empty,after.q.mix.extra-after.q.mix.empty,159)
cap(cat,'False kicks near bass',before.bass,after.bass,20)
const hits=(s,k)=>sum(Object.values(s),v=>v.details[50].body.per[k].hits)
const u=hits(orig.sets,0),v=hits(dev.sets,0)
add(cat,'Kick matches',u,v,'≥'+u,v>=u)
add(cat,'Cutoff combinations',fraction(27,27),fraction(dev.registered,27),'27/27',dev.registered===27)
for(const w of windows){
   let total=0,passed=0
   for(const [key,r] of Object.entries(dev.traced)){
      const z=orig.sets[key].details[w].body
      for(const [k,e] of z.missing.byClass.entries()){
         total+=2
         passed+=+(r[w].withoutDrums[k]<=e)
         passed+=+(r[w].withDrums[k]<=z.per[k].extra-e)
      }
   }
   add(cat,'Class and panel FP limits ±'+w+' ms',total,passed,total+' / '+total,total===passed)
}
const old='Historical 540',more='Historical 1,080'
const errors=(name,a,c,limits)=>{
   const [x,y]=limits
   cap(name,name+' · drumless FP',a.body.missing.count,c.body.missing.count,x)
   cap(name,name+' · active FP',a.body.total.extra-a.body.missing.count,c.body.total.extra-c.body.missing.count,y)
}
floor(old,'540 · F1',d0.body.total.f1,d.body.total.f1,.6562)
counts(old,'540 · cymbals',d0.body.per[2].hits,d.body.per[2].hits,127,56)
errors(old,d0,d,[16,70])
floor(more,'1,080 · snare recall',h0.body.per[1].recall,h.body.per[1].recall,.6395)
counts(more,'1,080 · triple snares',hby0.tp[1],hby.tp[1],72,55)
errors(more,h0,h,[7,102])
for(const [k,n] of [['net','Piano FP'],['quartet','Quartet FP'],['all','75 recordings · FP']]){
 const g=veto.groups[k]
 cap('Recordings',n,g.base,g.test,g.limit)
}
for(const [key,name] of [['minimum','Weakest triple recall'],['complete','Complete triples']]){
 const c=bounds[key]
 add('Unseen kits',name+' · lower 95% bound','0 pp',pp(c.bounds[0]),'>0 pp',c.bounds[0]>0)
}
add('Unseen kits','All three pass removal',b.triple.causal,t.triple.causal,'≥'+b.triple.causal,t.triple.causal>=b.triple.causal)
for(const [k,text] of [['drs','DRS'],['muldjord','Muldjord']]){
 const c=b.kits[k],e=t.kits[k]
 for(const [i,l] of labels.entries()){
    counts('Unseen kits',text+' triple '+l.toLowerCase(),c.matched[i],e.matched[i],192,c.matched[i])
    cap('Unseen kits',text+' false '+l.toLowerCase()+' on removal',c.hallucination[i],e.hallucination[i],c.hallucination[i])
 }
}
for(const [label,value] of kits.checks.slice(-2))add('Unseen kits',label,'0 of 6 worse',value,'0 of 6 worse',value==='0 of 6 worse')
cap('Export','Full serialized bytes',8568,spec.bytes,10000)
add('Export','Independent implementation cutoff disagreements','—',dev.flips,'0',dev.flips===0)
add('Export','Independent refit','—',spec.refit?'Identical':'Changed','Identical',spec.refit)
add('Export','Deliberately damaged exports','—',spec.bad+' rejected','All 40 rejected',spec.bad===40)
if(browser){
 assert.equal(browser.lock,lock)
 assert.equal(browser.model,spec.digest)
 add('Offline','Browser HTTP requests','—',browser.totalRequests,'0',browser.totalRequests===0)
 add('Offline','Browser event replays','—',browser.measured+' matched','96 matched',browser.measured===96)
}
csv('targets',lines)
numbers.checked=lines.slice(1).length
numbers.failed=lines.slice(1).filter(t=>t[5]==='Fail')
numbers.decision='Keep the frozen 8,568-byte detector.'
numbers.tests=sum(trials,t=>t.methods.base[50].body.trials)
numbers.labels=sum(trials,t=>t.methods.base[50].body.total.reference)
numbers.predictions=sum(trials,t=>t.delta.count)
numbers.flips=labels.map((_,k)=>sum(trials,t=>t.delta.flips[k]))
numbers.hours=sum(trials,t=>t.methods.base[50].body.seconds)/3600
assert.equal(numbers.tests,6684);assert.equal(numbers.labels,36741)
assert.deepEqual(numbers.flips,[4,2,0])
assert.equal(numbers.predictions,1131495)
assert.equal(spec.digest,tests.model)
const page=rows()
page.text('# Sundrift · Should we change the drum detector?')
page.text('**Keep the 8,568-byte detector.** The 10,000-byte experiment found six more complete triples on two unseen drum kits. Its weakest drum class gained three hits, with a confidence interval that still includes zero. It also made more false calls on both historical panels with drums. No change was made to the playable branch, game model or Cloudflare site for this experiment.')
page.text('[All development results](SCORES.md) · [Test scores](scores/TESTS.md) · [Unseen kits](scores/FRESH.md) · [Drumless veto](scores/VETO.md) · [Quiet hits](scores/TRACE.md) · [All experiments](scores/EXPERIMENTS.md) · [Other music analysis](scores/MUSIC.md)')
page.text('The [frozen decision](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599) predates any predictions on these test panels. Inference saw only the current mixed buffer and fixed parameters. The control reproduced the archived forecasts on all ten historical and replication panels. The two new recording sessions were used once. No alternative setting was tried after seeing their results.')
page.text('[Offline viewer and all CSV files](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/Sundrift-Results.zip) · [Table guide](scores/README.md) · [Rebuild the model and verify the evidence](../../scripts/research/listening/triple-report/README.md)')
page.text('## Two unseen kits')
const core=[
 ['Matched hits',b.body.total.hits,t.body.total.hits],['False alarms',b.body.total.extra,t.body.total.extra],
 ...['precision','recall','f1'].map(k=>[k==='f1'?'F1':k[0].toUpperCase()+k.slice(1),pct(b.body.total[k]),pct(t.body.total[k])]),
 ...['minimum','kick','snare','cymbal','complete','same','causal'].map((k,i)=>[
  ['Lowest triple recall','Kick','Snare','Cymbal','Complete triples','Same timestamp','All three pass removal'][i],fraction(bounds[k].base,384),fraction(bounds[k].test,384)])]
page.table(['Measure at ±50 ms','Frozen','Experiment'],core)
const range=a=>a.map(c=>num(c*100)).join(' to ')+' pp'
page.text('Out of 6,984 labels on 3,072 clips, the experiment gained 20 true hits and lost none at ±50 ms. It removed two false kicks and two false snares and introduced no new false calls. The paired F1 change was '+pp(t.body.total.f1-b.body.total.f1)+' with a 95% interval of '+range(primary.paired.delta)+'. Complete recovery increased by '+pp(bounds.complete.delta)+' with an interval of '+range(bounds.complete.bounds)+'. The lowest-class improvement had an interval of '+range(bounds.minimum.bounds)+'. These bounds condition on two recording sessions. They do not estimate the accuracy of this detector on arbitrary music.')
page.text('The 5,000 resamples preserve the eight versions of a background together. Triple intervals also preserve each kit’s share. Complete recovery needs all three reference matches, while same timestamp requires a single 5 ms output tick. Removal checks withhold credit if the detector already fired in a matched pair without the target strike.')
page.text('## What blocked the change')
page.table(['Measure','Frozen','Experiment','Goal'],numbers.failed.map(t=>t.slice(1,5)))
page.text('The 1,080 panel kept 62/72 triple kicks, 32/72 snares and 53/72 cymbals. It had 17 complete triples and six at one timestamp. These values did not change. At ±50 ms, the proposals covered all 72 groups. Every one of the 40 missed snares had a score below cutoff. On the 540 panel, 102 of 127 cymbals failed at that same step. The 540 and 1,080 are historical checks, never selection sets.')
page.text('The 684 quiet snare contacts stayed at 74 detections. Of 610 misses, 579 were below the cutoff, 27 had no proposal and four were suppressed. A repeat gained one out of 1,406, and the separate earlier reserve kits lost one of 1,429. On the wire recordings, real soft hits increased from 388 to 389 of 1,092. Snare alarms near kicks increased from 248 to 249 of 802. Aggregate gains did not remove these weaknesses.')
page.text('The [75 drumless recordings](scores/VETO.md) passed their historical vetoes, with 90 → 89 false calls across 354.09 minutes. Q10 lost one false kick. No other performance changed in count. The short string panel separately stayed at 217 false calls with two introduced and two removed.')
page.text('## Coverage and precision')
page.text('The development panels have 5,032 clips and 21,719 hits. The 11 test panels have 6,684 clips, 36,741 labelled events and '+num(numbers.hours)+' hours. These are counts of controlled mixtures, including multiple variants per background. The independent veto recordings are separate. A single combined percentage would give the larger sets more weight, so results stay separated by panel.')
page.text('The control occupies 6,358 binary bytes. The correction adds 1,076 binary bytes including both networks, routing, scales and metadata. The complete JSON file grew from 8,568 to exactly 10,000 bytes. Both selected networks and the full export were independently refitted and rebuilt byte for byte. All 40 deliberate damage cases were rejected.')
page.text('The exported JavaScript probabilities reproduced all 565,821 development threshold decisions from the independent numerical implementation. Quantization itself moved one development score across cutoff. On the 11 test panels, six of 1,131,495 scores crossed it between the float and exported corrections, four kicks and two snares. The fresh-kit float correction matched 4,778 hits to the export’s 4,776. Only exported results are used for the decision.')
if(browser){
 page.text('## Browser performance')
 page.text('Offline Chromium '+browser.browser+' completed '+browser.measured+' detector passes with no HTTP requests. All event hashes agreed within a model across browser modes, including the fallback. Phone dimensions and artificial slowdown are software proxies. Physical handset performance remains unmeasured. [Time, CPU, peak memory and bytes](scores/BROWSER.md)')
}else page.text('[Browser timing and memory checks](scores/BROWSER.md) are running. They do not change the frozen decision.')
page.text('## Every recorded requirement')
page.text('Here the original and harder development tests use the mean of the three class F1 values. Other panels use one score over all their detections. The 27 registered threshold perturbations passed. A separate stricter diagnostic would preserve the entire nominal margin for only 2/27 combinations. Both are tabulated in [the cutoff file](scores/cutoffs.csv). These requirements overlap and must be considered separately.')
page.table(['Group','Measure','Frozen','Experiment','Goal','Outcome'],lines.slice(1))
page.text('[Download targets](scores/targets.csv) · [All per-clip changes](scores/transfer-clips.csv) · [Test panel rates](scores/transfer-panels.csv) · [Research and sources](TRIPLE.md) · [Methods](../../scripts/research/listening/triple/PROTOCOL.md)')
page.write('TRANSFER')
zip('decision',{lock,export:spec.digest,numbers,targets:lines})
console.log(JSON.stringify(numbers))
