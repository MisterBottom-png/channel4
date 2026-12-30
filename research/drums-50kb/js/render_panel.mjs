/** Render every clip of one overlap "book" with the repo's own, unchanged generator
 * (scripts/research/listening/triple/mixtures.mjs) and write the clips plus one manifest.
 *
 * Books: kit-reserve (384 groups, kits drs/muldjord, the published unseen-kit test),
 *        add-dev (192 groups, gogodze), kit-dev (192 groups, wilkinson), add-train (1120 groups, rusty/unruly).
 * Every group is one background rendered 8 times: mask bit 0 = kick added, bit 1 = snare, bit 2 = cymbal.
 *
 * Usage: /opt/node24/bin/node js/render_panel.mjs KEY [OUTDIR] [LAB]
 *   KEY     kit-reserve | add-dev | kit-dev | add-train
 *   OUTDIR  default /home/user/drums-data/clips   (clips go to OUTDIR/KEY/<group 4 digits>_<mask>.f32)
 *   LAB     default /home/user/drums-data/lab/triple (stock folders made by data_tools/build_stock.py)
 * Example: /opt/node24/bin/node js/render_panel.mjs kit-reserve
 *
 * USE NODE 24. The original clips were made with Node 24. Node 22 rounds 2**x differently in the last
 * digit, so about 2% of the clips come out one float step (about 1e-8) different in a few samples.
 * For kit-reserve this script proves the result: it rebuilds the label file that the original run
 * sealed and compares its SHA-256 with the published one (see "identity check" below). With Node 24
 * the two are equal, so the kit-reserve clips are the original ones bit for bit. T6 hits are the same
 * with both Node versions on all four books (checked on all 15,104 clips).
 *
 * Writes /home/user/drums-data/manifests/KEY.json (format: data_tools/MANIFEST.md) and KEY.info.json.
 * Clips are raw float32, mono, 48 kHz ("raw48":1 in the manifest = channel count of such a raw file).
 * Group numbers start at 0 (group g has seed = first seed of the book + g). */
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {mixtures} from '../../../scripts/research/listening/triple/mixtures.mjs'

const [key,outdir='/home/user/drums-data/clips',lab='/home/user/drums-data/lab/triple']=process.argv.slice(2)
const MANIFESTS='/home/user/drums-data/manifests'
const KITS={'kit-reserve':['drs','muldjord'],'add-dev':['gogodze'],'kit-dev':['wilkinson'],'add-train':['rusty','unruly']}
if(!KITS[key]){console.error('Usage: node js/render_panel.mjs KEY [OUTDIR] [LAB]  KEY = '+Object.keys(KITS).join(' | '));process.exit(2)}
// mixtures() calls family 2 'cymbals'; the study uses 'cymbal'. Families 3.. are pitched instruments.
const CLASS=['kick','snare','cymbal','piano','guitar','bass','plucked','synth','mallet','strings']
const sha=b=>createHash('sha256').update(b).digest('hex')
const pad=n=>String(n).padStart(4,'0')

const book=mixtures(lab,key,key==='kit-reserve') // the blind book needs permit=true
const dir=join(outdir,key)
mkdirSync(dir,{recursive:true})
mkdirSync(MANIFESTS,{recursive:true})
const items=[],tags=[] // tags: the generator's own label rows, kept only for the identity check of kit-reserve
let i=0,seconds=0,labels=0,drumless=0
for(const {x,seed,tag} of book.cases()){
   const group=i>>3,mask=i&7
   if(key==='kit-reserve')tags.push(tag)
   assert.equal(tag.mask,mask)
   assert.equal(seed,book.start+group)
   assert(x instanceof Float32Array&&x.every(Number.isFinite))
   const name=pad(group)+'_'+mask,path=join(dir,name+'.f32')
   const bytes=Buffer.from(x.buffer,x.byteOffset,x.byteLength)
   writeFileSync(path,bytes)
   // Every drum in the clip (added strikes and earlier ringing "tail" drums), sorted by time like tag.truth.
   const drums=tag.actors.filter(a=>a.kind<3).sort((a,b)=>a.time-b.time)
   assert.deepEqual(drums.map(a=>[a.kind,a.time]),tag.truth)
   items.push({
      id:key+'/'+name,dataset:key,group:key+'/'+pad(group),kit:tag.kit,
      audio:[{path,gain:1,raw48:1}],start:null,duration:null,length:x.length/48000,
      has_drums:tag.truth.length>0,
      events:drums.map(a=>[a.time,CLASS[a.kind],a.role,null]), // role: 'add' = added strike, 'tail' = earlier drum still ringing
      tags:{mask,carry:tag.carry,sync:tag.sync,main:tag.main,main_name:tag.main==null?null:CLASS[tag.main],seed,group,
         added:tag.added.map(a=>({class:CLASS[a.kind],time:a.time,level:a.level,velocity:a.velocity,weak:a.weak,source:a.source})),
         others:tag.actors.filter(a=>a.kind>=3).map(a=>({class:CLASS[a.kind],time:a.time,level:a.level,role:a.role})),
         gain:tag.gain,distort:tag.distort,wet:tag.wet,sha256:sha(bytes)}
   })
   seconds+=x.length/48000;labels+=tag.truth.length;drumless+=+!tag.truth.length
   if(++i%800===0)console.log(key,i,'clips')
}
assert.equal(i,8*book.n)
writeFileSync(join(MANIFESTS,key+'.json'),JSON.stringify(items)+'\n')

// Identity check (kit-reserve only; the other books have no public hash). The original run sealed its labels as
// JSON.stringify({lock,source,rows:tags})+'\n' (triple/transfer6.mjs). reports/listening-3.4/scores/fresh.json.gz gives
// lock, source ("forecast") and the SHA-256 of that file ("truth"). Every tag holds the SHA-256 of the three added
// strikes of its group and of the group's mask-0 clip, the mix gain and all times and levels. So an equal hash
// means the same samples, the same clips and the same labels as the original, bit for bit.
let identical=null
if(key==='kit-reserve'){
   const pub=JSON.parse(gunzipSync(readFileSync(new URL('../../../reports/listening-3.4/scores/fresh.json.gz',import.meta.url))).toString())
   identical=sha(JSON.stringify({lock:pub.lock,source:pub.forecast,rows:tags})+'\n')===pub.truth
}

// Licence and source note, once per manifest (see MANIFEST.md).
const listen=new URL('../../../scripts/research/listening/',import.meta.url)
const banks={}
for(const file of ['percussion/banks.json','quiet/sources.json','quiet/excitation.json','ghost/contacts.json','triple/sources.json']){
   if(book.fold==='blind'&&file!=='triple/sources.json')continue
   const data=JSON.parse(readFileSync(new URL(file,listen),'utf8'))
   for(const [bank,spec] of Object.entries(data.items?{vcsl:data}:data))if(spec.fold===book.fold)
      (banks[bank]??=[]).push({manifest:file,licence:spec.license,repo:spec.repo,revision:spec.revision})
}
const stock=JSON.parse(readFileSync(join(lab,'stock','inventory.json'),'utf8'))
writeFileSync(join(MANIFESTS,key+'.info.json'),JSON.stringify({
   dataset:key,
   licence:'Mixtures of single samples. Drum kits: '+KITS[key].map(k=>k+' '+banks[k].map(b=>b.licence).join('/')).join(', ')+
      '. All banks of the fold are listed under "banks" with their licence. Local research use; no audio is redistributed.',
   source:'scripts/research/listening/triple/mixtures.mjs book "'+key+'", fold '+book.fold+', seeds '+book.start+'..'+(book.start+book.n-1)+
      ', stock rebuilt from public GitHub blobs by research/drums-50kb/data_tools/{fetch_sfz,build_stock}.py',
   fold:book.fold,first_seed:book.start,groups:book.n,clips:i,seconds,labels,drumless_clips:drumless,
   kits:KITS[key],banks,stock_inventories:book.source,stock_left_out:stock.left_out??null,
   node:process.version, // the original clips were made with Node 24
   identical_to_original:identical, // true = label file SHA-256 equals the published one; null = no public hash for this book
   audio:'raw float32 mono 48 kHz, '+dir+'/<group>_<mask>.f32'},null,1)+'\n')
console.log(key,'done:',i,'clips,',seconds.toFixed(2),'s,',labels,'labels,',drumless,'drumless clips ->',join(MANIFESTS,key+'.json'))
const node24=process.versions.node.split('.')[0]==='24'
if(identical===true)console.log(key+': label file SHA-256 equals the published one -> these clips are the original ones, bit for bit')
if(identical===false){
   console.error('WARNING '+key+': label file SHA-256 differs from the published one, so the clips are NOT bit-identical to the originals'+
      (node24?'. Check the stock (data_tools/build_stock.py) and the library versions.':' (this is Node '+process.version+'). Run again with /opt/node24/bin/node.'))
   process.exitCode=3 // files are written, but tell the caller
}else if(!node24)console.error('WARNING '+key+': rendered with Node '+process.version+
   '. The originals were made with Node 24; a few clips differ by one float step. Run again with /opt/node24/bin/node for identical clips.')
