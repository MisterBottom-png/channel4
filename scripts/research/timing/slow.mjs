/** A slow-pulse diagnostic independent of both external models and labels.
 * Run with a path to any compatible Sundrift checkout, or without arguments. */
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const load=name=>import(pathToFileURL(resolve(process.argv[2]||'.',name)).href)
const {impulseSequence}=await load('tests/helpers.ts')
const {preflight}=await load('src/prepare.ts')
const {hitWindow}=await load('src/physics.ts')
for(const bpm of [30,33,36,40,44,48,52,54,60,78,120,155,204]){
  for(const extra of [false,true]){
    const c=impulseSequence(bpm,45,extra)
    const score=preflight(c).plan.checked
    console.log(bpm,extra?'layer':'plain',c.bpm,c.tempo.length,c.pulseConfidence.toFixed(2),
      score.landings,score.misses,+(100*2*hitWindow(60/bpm)*bpm/60).toFixed(2))
  }
}
