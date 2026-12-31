/** Markdown tables from the saved results, so no number is typed by hand.
 * usage: tables.mjs scores.json ablation.json bench.json */
import {readFileSync as file} from 'node:fs'
const [scores,ablation,bench]=process.argv.slice(2).map(f=>JSON.parse(file(f,'utf8'))),names=['kick','snare','cymbal'],P=scores.panels,main=scores.arms[2]
const row=a=>'| '+a.join(' | ')+' |',head=a=>row(a)+'\n'+row(a.map((_,i)=>i?'---:':'---')),n=v=>v===null||v===undefined?'–':(+v).toFixed(2),label={t6:'T6',loose:'T6, looser cutoffs',[main]:'**T7**'}
const title={mdb:'MDB Drums, 23 songs',historical:'Historical control, 256 clips',neurofunk:'Neurofunk N15–N16',egmd:'E-GMD mixtures, 6 unseen kits','egmd-empty':'Drumless mixtures'}
const show=['t6','loose',main]
for(const w of ['±50 ms','±25 ms']){
 console.log(`\n### Pooled, ${w}\n\n`+head(['Panel','Detector','Precision','Recall','F1','95% interval','Class mean','Song mean','False positives','Drumless calls']))
 for(const [p,o] of Object.entries(P))for(const a of show){const q=o[w][a];console.log(row([title[p],label[a],n(q.pooled.precision),n(q.pooled.recall),p==='egmd-empty'?'–':n(q.pooled.f1),p==='egmd-empty'||!q.ci95?'–':q.ci95.map(n).join(' to '),p==='egmd-empty'?'–':n(q.classMean),p==='egmd-empty'?'–':n(q.songMean),q.pooled.falsePositives,q.drumless.clips?`${q.drumless.calls} in ${q.drumless.clips}`:'–']))}
 console.log(`\n### Paired difference, T7 minus T6, ${w}\n\n`+head(['Panel','All','Kick','Snare','Cymbal']))
 for(const [p,o] of Object.entries(P))if(p!=='egmd-empty'){const q=o['paired '+w][main+' - t6'],f=x=>`${(x.pooled??x.difference)>0?'+':''}${n(x.pooled??x.difference)} (${x.ci95.map(n).join(' to ')})`;console.log(row([title[p],f(q),...names.map(k=>f(q.classes[k]))]))}
}
console.log('\n### Per instrument, ±50 ms\n\n'+head(['Panel','Detector',...names.flatMap(k=>[k+' P',k+' R',k+' F1',k+' FP'])]))
for(const [p,o] of Object.entries(P))if(p!=='egmd-empty')for(const a of show){const q=o['±50 ms'][a];console.log(row([title[p],label[a],...names.flatMap(k=>[n(q[k].precision),n(q[k].recall),n(q[k].f1),q[k].falsePositives])]))}
console.log('\n### Quiet snares and full overlaps, ±50 ms\n\n'+head(['Panel','Detector','Quiet snares found','Kick, snare and cymbal all found']))
for(const [p,o] of Object.entries(P))for(const a of show){const q=o['±50 ms'][a];if(q.ghostSnare.of||q.triple.of)console.log(row([title[p],label[a],`${q.ghostSnare.recovered} / ${q.ghostSnare.of}`,`${q.triple.recovered} / ${q.triple.of}`]))}
console.log('\n### Frozen ablations on the blind panels, F1 at ±50 ms\n\n'+head(['Arm','MDB','Control','Neurofunk','E-GMD','Control drumless calls']))
for(const a of scores.arms)console.log(row([label[a]??a,n(P.mdb['±50 ms'][a].pooled.f1),n(P.historical['±50 ms'][a].pooled.f1),n(P.neurofunk['±50 ms'][a].pooled.f1),n(P.egmd['±50 ms'][a].pooled.f1),P.historical['±50 ms'][a].drumless.calls]))
console.log('\n### Development\n\n'+head(['Arm','Weights','Step','Bytes','Training steps','Score','Mixtures','Neurofunk','Control','Control drumless calls']))
for(const [a,q] of Object.entries(ablation).sort((x,y)=>y[1].score-x[1].score))console.log(row([a,q.weights??'–',q.step??'–',q.bytes??'10000',q.steps??'–',n(q.score),n(q.mix),n(q.neuro),n(q.hist),q.fp_hist]))
if(bench){console.log(`\n### Cost for a ${bench.seconds} s stereo song\n\n`+head(['Detector','Node, first run','Node, warm','Peak memory added','Chromium, warm']));for(const a of ['t6','t7'])console.log(row([a.toUpperCase(),n(bench.node[a].cold/1000)+' s',n(bench.node[a].warm/1000)+' s',n(bench.node[a].peakAddedMB)+' MB',n(bench.browser[a].warm/1000)+' s']))}
