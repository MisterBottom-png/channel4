/** Attach a read-only replay to the existing entry in the target checkout.
 * The same file is used against both revisions. Only @subject is resolved
 * to the measured tree. No alias redirects any of the game's own imports. */
import {build} from 'vite'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync as file} from 'node:fs'
import {sha} from './inputs.mjs'
const entry=fileURLToPath(new URL('./bench-trace.ts',import.meta.url))
export const observer={driver:sha(file(fileURLToPath(import.meta.url))),trace:sha(file(entry))}
export async function overlay(cadence){
 const root=process.cwd()
 const resolveEntry=id=>resolve(root,id)
 const out=await build({root,configFile:false,logLevel:'error',resolve:{alias:[
   {find:'@run',replacement:resolveEntry(cadence?'scripts/research/cadence.ts':'scripts/benchmark-entry.ts')},
   {find:'@subject',replacement:resolveEntry('src')}
 ]},build:{write:false,lib:{entry,formats:['es']}}})
 return (Array.isArray(out)?out:[out]).flatMap(b=>b.output).find(x=>x.isEntry).code
}
