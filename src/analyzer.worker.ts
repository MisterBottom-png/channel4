import { transfers } from './music/listening.ts'
import { prepare } from './prepare.ts'

self.addEventListener('message', (e: MessageEvent<{pcm:Float32Array, rate:number,evidence:Parameters<typeof prepare>[2]}>) => {
  const chart=prepare(e.data.pcm,e.data.rate,e.data.evidence)
  const transfer=transfers(chart)
  self.postMessage(chart,{transfer})
})
