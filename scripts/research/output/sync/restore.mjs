/** Restore the complete measurement version of this project in a new directory.
 * The current source tree and all supplied data remain untouched. */
import { readFileSync as file,writeFileSync as save,mkdirSync } from 'node:fs'
import { dirname,join,resolve,relative,isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
import { digest } from '../../../benchmark-bundle.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..')
assert.equal(process.argv.length,3,'Provide a new destination outside this project.')
const out=resolve(process.argv[2])
const rel=relative(root,out)
assert.ok(rel==='..'||rel.startsWith('../')||rel.startsWith('..\\')||isAbsolute(rel),'Choose a separate directory.')
const raw=file(join(root,'tests/measurement.gz'))
assert.equal(digest(raw),file(join(root,'tests/measurement.sha256'),'utf8').trim().split(/\s+/)[0])
const data=JSON.parse(gunzipSync(raw))
const list=Object.entries(data.files)
assert.equal(list.length,data.count)
// The original manifest identifies files that used to be unchanged by
// their digest. Supply their older bytes separately so that the original
// archive and all published checksums can stay immutable.
const extra=JSON.parse(gunzipSync(file(join(root,'scripts/research/output/sync/original-files.gz'))))
Object.assign(extra,JSON.parse(gunzipSync(file(join(root,'scripts/research/output/sync/legacy-3.gz')))))
Object.assign(extra,JSON.parse(gunzipSync(file(join(root,'scripts/research/output/sync/legacy-34.gz')))))
const load=([name,item])=>{
  assert.ok(!isAbsolute(name)&&!name.split(/[\\/]/).some(s=>s==='.'||s==='..'||s===''))
  // Historical Blender rigs and board meshes can differ in newer releases.
  // Check decoded bytes with the original digest just like unchanged files.
  const contents=Object.hasOwn(extra,name)?Buffer.from(extra[name],'base64'):
    item.base64!==undefined?Buffer.from(item.base64,'base64'):
    item.text===undefined?file(join(root,name)):Buffer.from(item.text,'utf8')
  assert.equal(digest(contents),item.sha256,name)
  return contents
}
// Check all inputs before creating the first file. Refuse an existing destination.
for(const row of list)load(row)
mkdirSync(out)
for(const row of list){
  const [name,item]=row
  const path=join(out,name)
  mkdirSync(dirname(path),{recursive:true})
  save(path,load(row),{mode:item.executable?0o755:0o644,flag:'wx'})
}
for(const [name,sha]of Object.entries(JSON.parse(file(join(out,'reports/game.json'))).data.pipeline))
  assert.equal(digest(file(join(out,name))),sha,name)
console.log('Restored',list.length,'verified measurement files to',out)
