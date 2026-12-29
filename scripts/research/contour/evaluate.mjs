/** A read-only release diagnostic against aligned score data. The reported
 * statistics contain no note sequences or audio features. */
import { readFileSync as file, writeFileSync as save, renameSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { digest } from '../../benchmark-bundle.mjs'
import { sum } from '../../statistics.mjs'
import { features } from '../../../src/music/features.ts'
import { mono12k } from '../../../src/music/input.ts'
const [root,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p))
const sources=['src/music/features.ts','src/music/input.ts','src/math.ts','src/music/curves.ts','scripts/research/contour/PROTOCOL.md','scripts/research/contour/evaluate.mjs','reports/tactus/initial.json']
const hashes=Object.fromEntries(sources.map(p=>[p,digest(file(p))]))
const version=read('reports/game.json').data.pipeline
for(const p of sources.filter(p=>p.startsWith('src/')))assert.equal(hashes[p],version[p],p)
const all=read('reports/tactus/initial.json').transfers
assert.equal(all.length,39)
const cache=dest+'.tmp'
const data=existsSync(cache)?read(cache):{hashes,items:[]}
assert.deepEqual(data.hashes,hashes)
const ratio=(a,b)=>b?a/b:null
const mean=xs=>ratio(sum(xs),xs.length)
const combine=xs=>Object.fromEntries(Object.keys(xs[0]).map(k=>[k,sum(xs,x=>x[k])]))
function render(id){
  const bytes=file(join(root,'pcm',id+'.f32'))
  const a=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
  const l=new Float32Array(a.length/2),r=l.slice()
  for(let i=0;i<l.length;i++){l[i]=a[2*i];r[i]=a[2*i+1]}
  return {f:features(mono12k(l,r),12000),pcm:digest(bytes)}
}
function score(label){
  const {id,annotation,sha256}=label
  assert.equal(sha256,digest(file(join(root,'waves',id+'.wav'))))
  const {f,pcm}=render(id)
  const source=file(join(root,'reference',id+'.csv'))
  assert.equal(digest(source),annotation)
  const n=f.chroma.length/12
  const bits=new Uint16Array(n),top=new Int16Array(n),count=new Uint16Array(n)
  const rows=source.toString().trim().split(/\r?\n/)
  assert.equal(rows.shift().split(',').slice(0,4).join(','),'start_time,end_time,instrument,note')
  for(const row of rows){
    const [start,end,_,note]=row.split(',').map(Number)
    const a=Math.ceil(start/1764),b=Math.min(n,Math.ceil(end/1764))
    assert.ok(Number.isInteger(note)&&a>=0&&start<=end)
    for(let i=a;i<b;i++){
      count[i]++
      bits[i]|=1<<(note%12)
      if(note>top[i])top[i]=note
    }
  }
  const pitch=()=>({frames:0,correct:0,classes:0,rotated:0})
  const dir=()=>({up:0,down:0,upHit:0,downHit:0,answers:0})
  const init=()=>({signal:dir(),rotated:dir(),centroid:dir()})
  const classes={all:pitch(),single:pitch(),multiple:pitch()}
  const contour={all:init(),single:init()}
  const winners=new Uint16Array(n)
  for(let i=0;i<n;i++){
    let max=0
    for(let j=0;j<12;j++)if(f.chroma[i*12+j]>max){max=f.chroma[i*12+j];winners[i]=1<<j}
  }
  const shift=[1,2,3,4].map(v=>Math.round(v*n/5))
  const more=(d,x,up,threshold)=>{
    const hit=Math.abs(x)>=threshold&&x!==0
    d[up?'up':'down']++
    if(hit){
      d.answers++
      if((x>0)===up)d[up?'upHit':'downHit']++
    }
  }
  for(let i=0;i<n;i++){
    if(count[i]){
      const mask=bits[i],card=mask.toString(2).replaceAll('0','').length
      for(const row of [classes.all,count[i]===1?classes.single:classes.multiple]){
        row.frames++
        row.correct+=+(!!(winners[i]&mask))
        row.classes+=card
        for(const s of shift)row.rotated+=+(!!(winners[(i+s)%n]&mask))*.25
      }
    }
    if(i<14||i+14>=n)continue
    let a=0,b=0,ca=0,cb=0,l=0,r=0,single=true
    for(let j=i-14;j<=i+14;j++){
      if(j<=i)ca+=f.centroid[j*4]
      if(j>=i)cb+=f.centroid[j*4]
      if(!count[j])continue
      if(count[j]>1)single=false
      if(j<=i){a+=top[j];l++}
      if(j>=i){b+=top[j];r++}
    }
    if(l<12||r<12||Math.abs(b*l-a*r)<l*r)continue
    const up=b*l>a*r
    for(const group of single?[contour.all,contour.single]:[contour.all]){
      more(group.signal,f.contour[4*i],up,.1)
      for(const s of shift)more(group.rotated,f.contour[4*((i+s)%n)],up,.1)
      more(group.centroid,cb-ca,up,0)
    }
  }
  return {id,pcm,frames:n,classes,contour}
}
for(const label of all){
  if(data.items.some(r=>r.id===label.id))continue
  const row=score(label)
  data.items.push(row)
  save(cache+'.part',JSON.stringify(data))
  renameSync(cache+'.part',cache)
  console.log(label.id,row.frames)
}
function direction(d){
  const total=d.up+d.down,hits=d.upHit+d.downHit
  return {total,hits,coverage:ratio(d.answers,total),recall:ratio(hits,total),answered:ratio(hits,d.answers),
    balanced:d.up&&d.down?(d.upHit/d.up+d.downHit/d.down)/2:null}
}
data.classes={}
for(const id of ['all','single','multiple']){
  const a=combine(data.items.map(r=>r.classes[id]))
  data.classes[id]={...a,accuracy:a.correct/a.frames,chance:a.classes/a.frames/12,control:a.rotated/a.frames}
}
data.contour={}
for(const which of ['all','single']){
  const out=data.contour[which]={}
  for(const k of ['signal','rotated','centroid']){
    const series=data.items.map(r=>r.contour[which][k])
    const list=series.map(x=>direction(x).balanced).filter(Number.isFinite)
    const x=combine(series)
    out[k]={...direction(x),counts:x,macro:mean(list),pieces:list.length}
  }
}
data.note='25 Hz. Rotated contour pools four time shifts. Pitch-class rotations are averaged. Direction of highest active note is a proxy. No time shift fitting or acoustic offset correction.'
save(dest,JSON.stringify(data,null,2)+'\n')
console.table(data.classes)
for(const group of Object.values(data.contour))console.table(group)
