/** The 75 whole recordings without drums, whole-song file only. T6 and the first T7
 * are in ../../../../../reports/listening-3.4/t7/drumless.json.
 * usage: drumless.mjs AUDIO IDS.json OUT shard shards | drumless.mjs OUT SUMMARY.json */
import {readFileSync as file,writeFileSync as save,readdirSync as ls,mkdirSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {join} from 'node:path'
import {checksum} from '../../../../../src/music/integrity.ts'
import {load} from '../strict/detector.ts'
const a=process.argv.slice(2),sum=v=>v.reduce((x,y)=>x+y,0)
if(a.length>2){
 const [audio,list,out,shard,shards]=a,here=new URL('.',import.meta.url),frozen=JSON.parse(file(new URL('frozen.json',here),'utf8')),m=frozen.models.whole,b=new Uint8Array(file(new URL(m.file,here)))
 for(const [f,h] of Object.entries(frozen.code))if(checksum(new Uint8Array(file(new URL(f,here))))!==h)throw Error('Changed source '+f)
 if(checksum(b)!==m.sha256)throw Error('Changed model')
 const t7=load(b),rows=[];mkdirSync(out,{recursive:true})
 for(const [i,j] of Object.entries(JSON.parse(file(list,'utf8'))).flatMap(([group,ids])=>ids.map(id=>({group,id}))).entries()){
  if(i%shards!=shard)continue
  const raw=run('ffmpeg',['-nostdin','-v','error','-i',join(audio,j.id+'.wav'),'-ar','48000','-ac','1','-f','f32le','pipe:1'],{maxBuffer:2**30}),x=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),e=t7.detect(x,x)
  rows.push({...j,seconds:x.length/48000,whole:['impact','strike','tick'].map(n=>e.filter(q=>q.kind===n).length)})
 }
 save(join(out,`part-${shard}.json`),JSON.stringify(rows))
}else{const rows=ls(a[0]).filter(f=>/^part-\d+\.json$/.test(f)).flatMap(f=>JSON.parse(file(join(a[0],f),'utf8'))),o={recordings:rows.length,minutes:+(sum(rows.map(r=>r.seconds))/60).toFixed(2),calls:sum(rows.map(r=>sum(r.whole))),kickSnareCymbal:[0,1,2].map(k=>sum(rows.map(r=>r.whole[k]))),withCalls:rows.filter(r=>sum(r.whole))};save(a[1],JSON.stringify(o,null,1)+'\n');console.log(o)}
