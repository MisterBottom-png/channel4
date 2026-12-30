import { verifyEngine,credits as analysisCredits } from './verify-engine.mjs'
// Bundle the production entry, local fonts, artwork and audio into a file://-safe game.
import { readFile, writeFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const mime = { '.wasm':'application/wasm', '.bin':'application/octet-stream', '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2'
}
export async function standalone(root) {
verifyEngine()
let html = await readFile(path.join(root, 'index.html'), 'utf8')
for (const [tag, file] of html.matchAll(/<script[^>]+src="([^"]+)"[^>]*><\/script>/g)) {
  const script = await readFile(path.join(root, file), 'utf8')
  html = html.replace(tag, () => '<script type="module">' + script.replaceAll(/<\/script/gi,'<\\/script') + '</script>')
}
for (const [tag, file] of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g)) {
  const css = await readFile(path.join(root, file), 'utf8')
  html = html.replace(tag, () => '<style>' + css + '</style>')
}
const uris = new Map()
for(const file of await readdir(path.join(root,'assets'))) {
  const format=mime[path.extname(file)]
  if(!format)continue
  const data=await readFile(path.join(root,'assets',file))
  uris.set(file,'data:'+format+';base64,'+data.toString('base64'))
}
const sources=Array.from(uris.keys()).map(v=>v.replaceAll('.', '[.]')).join('|')
const matcher=new RegExp('(?:[.]/)?(?:assets/)?('+sources+')','g')
html=html.replace(matcher,(_,file)=>uris.get(file))
for (const name of uris.keys()) if(html.includes(name)) throw new Error('Unbundled '+name)
const notices = (await Promise.all(['three','@noble/hashes','@fontsource/saira','@fontsource-variable/outfit'].map(async name=>
  name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')))).join('\n\n')
const modelLicense=await readFile('engine/Beat-This-LICENSE.txt','utf8')
const credits='<!--\n'+analysisCredits+'\n'+notices+'\nBeat This!\n'+modelLicense+'\n-->\n</html>'
html=html.replace('</html>',()=>credits)
const front=path.join(root,'index.html')
const site=await readFile(front,'utf8')
await writeFile(front,site.replace('</html>',()=>credits))
await writeFile(path.join(root, 'play.html'), html)
console.log('Standalone game written to '+path.join(root,'play.html')+' (' + (Buffer.byteLength(html) / (1024*1024)).toFixed(2) + ' MB)')
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await standalone(path.resolve('dist'))
