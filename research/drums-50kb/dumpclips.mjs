/** Save the clips of one mixtures.mjs set as one 48 kHz 16-bit file plus labels,
 * so Python can read them. usage: node dumpclips.mjs DATA SET OUT */
import {join} from 'node:path'
import {openSync,writeSync,closeSync,writeFileSync,mkdirSync} from 'node:fs'
const {mixtures}=await import(new URL('../../scripts/research/listening/triple/mixtures.mjs',import.meta.url).href)
const [data,set,out]=process.argv.slice(2);mkdirSync(join(out,'..'),{recursive:true})
const m=mixtures(join(data,'study/triple'),set,set==='kit-reserve'),fd=openSync(out+'.i16','w'),rows=[]
let offset=0
for(const {x,seed,tag} of m.cases()){
   const v=new Int16Array(x.length);for(let i=0;i<v.length;i++)v[i]=Math.round(Math.max(-1,Math.min(1,x[i]))*32767)
   writeSync(fd,v);rows.push({offset,n:v.length,seed,tag});offset+=v.length
}
closeSync(fd);writeFileSync(out+'.json',JSON.stringify(rows));console.log(set,rows.length,'clips',(offset/48000/60).toFixed(1),'min')
