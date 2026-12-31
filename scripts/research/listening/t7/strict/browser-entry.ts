/** Shared by Node and Chromium so that both execute the same source. */
import {checksum} from '../../../../../src/music/integrity.ts'
import {load} from './detector.ts'
export {program} from '../bench-entry.ts'
const text=new TextEncoder()
export function trial(model:Uint8Array,l:Float32Array,r:Float32Array){
 const start=performance.now(),d=load(model),ev=d.detect(l,r),ms=performance.now()-start,a=d.hear(l,r)
 return {ms,events:ev.length,decisions:checksum(text.encode(JSON.stringify(ev.map(e=>[e.kind,e.peak])))),display:ev.flatMap(e=>[e.start,e.end,e.strength,e.evidence,e.spread]),logits:checksum(new Uint8Array(a.buffer,a.byteOffset,a.byteLength))}
}
