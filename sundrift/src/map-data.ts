/** Deliberately separate the shareable ride report from the in-memory
 * analysis. Never serialize a Track, decoder input, spectral frames,
 * local title, file metadata, private score key or raw model output. */
import { instrumentReport } from './map-instruments.ts'
import { Course } from './course.ts'
import { Tide } from './flow.ts'
import type { Track } from './sound.ts'
import type { Link } from './audit.ts'
import type { RideReview } from './ride-log.ts'
import { worldFor } from './visual/world.ts'
import { routeFor } from './visual/route.ts'
import { journey } from './visual/horizon/journey.ts'

export const MAP_VERSION=5
export function reportTitle(t:Pick<Track,'title'|'local'>){
  return t.local?'Local track':t.title
}

export function mapData(track:Track,links:Link[],player?:RideReview){
  const c=track.chart
  const {duration,plan,sections,phrases,tempo,timing,attacks,cues,downbeats}=c
  const {pulse,rests,story,layers}=c.listening
  const {path,quality,agreement,neural,decisions}=c.tracking
  const {performance,model,proposals,cycles,events}=story
  const tide=new Tide(c)
  const source=worldFor(c)
  const world={...source,route:routeFor(c,new Course(c)),horizon:journey(source),
    units:'Route sections start and end in metres. From, to and site t are seconds. Positive depth extends away from the rider. Horizon stops use seconds. Side is lateral offset per unit depth, turn is in radians and distance is a multiple of 1024 metres.'}
  return {version:MAP_VERSION,title:reportTitle(track),world,
    grid:{times:'Seconds from the first retained decoded sample. Intervals exclude their end.',
      timing:'Only trusted beats affect rhythm grades. In Flow, attacks and expression replace the grid.',
      offsets:'Positive is late. Crest passage and valley release are different measurements.',
      releases:'Input ends the hold. Offset compares input to the moving valley. The judge samples at time, using scoreOffset. Beat offset is null without a related trusted beat.',
      evidence:'Estimated support, not certainty. Role and part names may be unknown. No singer identification.'},
    tide:{intervalSeconds:tide.interval,metersPerSecond:tide.speeds,interpolation:'smoothstep'},
    player:player?{...player,scoring:'Sundrift 3. Peak speed is in m/s. Flight offset is the release relative to the marked crest, in seconds. Landing lists only the extra return bonus.',
      sampling:'Fixed 120 Hz gameplay. Graded offsets are input minus nearest beat in seconds. Free and transition presses have null offsets.'}:undefined,
    reference:plan?.reference?{policy:'Dive at the apex. Release in valleys, or on marked crests, sampled at 60 Hz',
      phase:'0 to 1 down the face, negative on approach',
      pass:'Interpolated time crossing the moving crest, including in the air'}:undefined,
    analysis:{duration,instruments:instrumentReport(layers,duration),beats:c.beats.subarray(0,tempo.length),accent:c.accent.slice(0,tempo.length),
      tempo,bars:c.bars,downbeats,sections,phrases,cues,timing,attacks,plan,tracking:{path,quality,agreement,neural,decisions},
      listening:{rests,pulse:{spans:pulse.spans,asserted:pulse.asserted},model,proposals,cycles,events,
        sections:story.sections,returns:story.links,phrases:performance?.phrases,handovers:performance?.handovers,
        parts:layers.parts.entries.filter(e=>e.confirmed&&e.instrument!=='vocals'),
        transients:layers.transients}},links}
}
export function serializeMap(report:ReturnType<typeof mapData>){
  return JSON.stringify(report,(k,v)=>{
    if(['seed','scenerySeed','filename','fingerprint','audio','audioBuffer','scoreKey'].includes(k))return
    if(v instanceof Float32Array||v instanceof Float64Array)return Array.from(v,x=>+x.toFixed(7))
    if(ArrayBuffer.isView(v)||v instanceof ArrayBuffer)return
    return v
  })
}
