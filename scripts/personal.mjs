/** Package a preflighted local song in a separate, offline-only copy.
 * A private file never enters dist, the public catalog, or a Vite module.
 * Usage: node scripts/personal.mjs file.mp3 --chart.json --bench.json ../personal.html */
import { basename,join,relative,resolve,extname } from 'node:path'
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { strict as assert } from 'node:assert'
import { build } from 'vite'
import { standalone } from './standalone.mjs'
import { digest } from './benchmark-bundle.mjs'

const [input,path,scores,dest]=process.argv.slice(2)
if(!dest)throw Error('Provide MP3, exported chart, benchmark JSON and a private destination outside the app.')
assert.ok(relative(process.cwd(),resolve(dest)).startsWith('..'))
assert.equal(extname(dest),'.html')
assert.equal(extname(input).toLowerCase(),'.mp3')
const report=JSON.parse(readFileSync(scores)).data
const chart=JSON.parse(readFileSync(path))
const bytes=readFileSync(input)
const name=basename(input,extname(input))
const song=report.tracks[name]
assert.equal(song.audioSha256,digest(bytes))
assert.equal(song.duration,chart.duration)
assert.ok(!report.baseline && chart.plan?.checked?.misses===0)
assert.deepEqual(song.crests,chart.plan.peaks.filter(x=>x.start>=0&&x.start<chart.duration).map(x=>x.start))
const data=JSON.stringify({name,chart,track:bytes.toString('base64')}).replaceAll('<','\\u003c')
const outDir=mkdtempSync(join(tmpdir(),'sundrift-local-'))
try{
  const loadPersonal=readFileSync('scripts/personal-entry.txt','utf8')
  await build({logLevel:'error',plugins:[{
    name:'personal-copy',enforce:'pre',transform(code,id){
      if(!id.endsWith('/src/main.ts'))return null
      const mark='  changeTrack(selectedIndex)\n  await studio.prepare'
      if(!code.includes(mark))throw Error('Cannot find library initialization')
      return "import { decodeAudio } from './music/mp3.ts'\n"+code.replace(mark,()=>loadPersonal+'\n  await studio.prepare')
    }
  }],build:{outDir,emptyOutDir:true}})
  await standalone(outDir)
  const html=readFileSync(join(outDir,'play.html'),'utf8').replace('</body>',()=>
    '<script type="application/json" id="private-soundtrack">'+data+'</script></body>')
  assert.ok(html.includes('id="private-soundtrack"'))
  writeFileSync(dest,html)
  console.log('Private copy saved outside the public directory.')
}finally{rmSync(outDir,{force:true,recursive:true})}
