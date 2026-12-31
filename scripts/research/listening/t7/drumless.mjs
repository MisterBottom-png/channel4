/** The project's standing release check on whole recordings without drums.
 * Every call is an error. Only T6 and the frozen primary are run.
 * usage: drumless.mjs AUDIO IDS.json OUT shard shards | drumless.mjs OUT SUMMARY.json */
import {readFileSync as file,writeFileSync as save,readdirSync as ls,existsSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {join} from 'node:path'
import {checksum} from '../../../../src/music/integrity.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {fields} from '../quiet/fields.ts'
import {patches} from '../ghost/patch.ts'
import {lowPitch} from '../triple/low-pitch.ts'
import {load as loadT6} from '../triple/correction.ts'
import {load as loadT7} from './detector.ts'
const names=['impact','strike','tick'],a=process.argv.slice(2)
if(a.length>2){
 const [audio,list,out,shard,shards]=a,here=new URL('.',import.meta.url),frozen=JSON.parse(file(new URL('frozen.json',here),'utf8'))
 for(const [f,h] of Object.entries(frozen.code))if(checksum(new Uint8Array(file(new URL(f,here))))!==h)throw Error('Changed source '+f)
 const m=frozen.models[frozen.primary],b=new Uint8Array(file(new URL(m.file,here)));if(checksum(b)!==m.sha256)throw Error('Changed model')
 const t7=loadT7(b),t6=loadT6(JSON.parse(file(new URL('../triple/candidate.json',here),'utf8')))
 const jobs=Object.entries(JSON.parse(file(list,'utf8'))).flatMap(([group,ids])=>ids.map(id=>({group,id})))
 for(const [i,j] of jobs.entries()){
  const to=join(out,j.group+'-'+j.id+'.json');if(i%shards!=shard||existsSync(to))continue
  // The same conversion as the earlier studies: 48 kHz mono from ffmpeg.
  const raw=run('ffmpeg',['-nostdin','-v','error','-i',join(audio,j.id+'.wav'),'-ar','48000','-ac','1','-f','f32le','pipe:1'],{maxBuffer:2**30}),x=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))
  const {pcm,air}=collectInput(x,x),e6=t6.infer(fields(pcm,12000,air),pcm.length/12000,()=>patches(x,x),undefined,lowPitch(pcm)),e7=t7.detect(x,x),count=e=>names.map(n=>e.filter(q=>q.kind===n).length)
  save(to,JSON.stringify({...j,seconds:x.length/48000,t6:count(e6),t7:count(e7)}))
 }
}else{
 const [dir,out]=a,rows=ls(dir).filter(f=>/^(P|Q|PS)-\d+\.json$/.test(f)).map(f=>JSON.parse(file(join(dir,f),'utf8'))),sum=v=>v.reduce((x,y)=>x+y,0),caps={P:196,Q:118,PS:null,all:314}
 const table=Object.fromEntries(['P','Q','PS','all'].map(g=>{const q=rows.filter(r=>g==='all'||r.group===g),of=k=>({calls:sum(q.map(r=>sum(r[k]))),kick:sum(q.map(r=>r[k][0])),snare:sum(q.map(r=>r[k][1])),cymbal:sum(q.map(r=>r[k][2]))})
  return [g,{recordings:q.length,minutes:+(sum(q.map(r=>r.seconds))/60).toFixed(2),t6:of('t6'),t7:of('t7'),cap:caps[g],fewer:q.filter(r=>sum(r.t7)<sum(r.t6)).length,same:q.filter(r=>sum(r.t7)===sum(r.t6)).length,more:q.filter(r=>sum(r.t7)>sum(r.t6)).length}]}))
 save(out,JSON.stringify({table,rows},null,1)+'\n');console.log(JSON.stringify(table,null,1))
}
