/** Retain anonymous group codes, duration and nominal bar count only.
 * No recording URL is read or resolved by any JSIR script. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
const [src,dest]=process.argv.slice(2)
const data=file(src)
const blob=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
assert.equal(blob,'df16b586f242a1f7b824a49a0984ced0294d3da0')
const info=JSON.parse(data)
const rows=info.map(({yt_id:id,standard,artist,num_bars:n,audio_length:length})=>({
 id,standard:info.findIndex(q=>q.standard===standard)+1,artist:info.findIndex(q=>q.artist===artist)+1,n,length
}))
save(dest,JSON.stringify(rows)+'\n',{flag:'wx',mode:0o600})
