/** Re-run a frozen, isolated experimental version under its own benchmark
 * entry point. Shared binaries and package dependencies are read-only.
 * Use absolute input and output paths, or paths relative to the project. */
import { readFileSync as file,writeFileSync,mkdtempSync,mkdirSync,symlinkSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname,join,resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { gunzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
import { digest } from '../benchmark-bundle.mjs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const [variant,...options]=process.argv.slice(2)
const raw=file(join(root,'tests/research-snapshots.gz'))
assert.equal(digest(raw),file(join(root,'tests/research-snapshots.sha256'),'utf8').trim().split(/\s+/)[0])
const snapshots=JSON.parse(gunzipSync(raw))
if(!Object.hasOwn(snapshots,variant))throw new Error('Choose a snapshot from '+Object.keys(snapshots).join(', '))
const sources={...snapshots.initial,...snapshots[variant]}
const files=new Set(['--recording','--corpus','--labels','--chart','--save','--evidence'])
const args=options.map((x,i)=>i>0&&files.has(options[i-1])?resolve(x):x)
assert.ok(!options.includes('--report')&&!options.includes('--baseline'),'Use the current benchmark to build the main report or compare the previous release.')
const dir=mkdtempSync(join(tmpdir(),'sundrift-experiment-'))
try{
  for(const [name,body] of Object.entries(sources)){
    assert(/^(src\/(music\/)?[a-zA-Z0-9._-]+\.(ts|json)|scripts\/(research\/)?[a-zA-Z0-9._-]+\.(ts|mjs)|package\.json|vite\.config\.mjs|tsconfig\.json)$/.test(name))
    const path=join(dir,name)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,body)
  }
  for(const name of ['assets','engine','node_modules','tests'])symlinkSync(join(root,name),join(dir,name),'dir')
  const result=spawnSync(process.execPath,['scripts/benchmark.mjs',...args],{cwd:dir,stdio:'inherit'})
  if(result.error)throw result.error
  process.exitCode=result.status??1
}finally{rmSync(dir,{recursive:true,force:true})}
