import { tempoSummary } from '../music/timing.ts'
import type { Chart } from '../analysis.ts'
import { mean, average } from '../music/curves.ts'
import { clamp, lerp, randomStream, smooth } from '../math.ts'

/** Geometry, sky and light are all generated from the same score. Values in
 * the swatches are display colours. No artist, title, filename, or library
 * index participates in the generator. */
export type Coast='arches'|'garden'|'caldera'|'glacier'|'city'|'sails'|'reef'
type Swatch=[string,string,string,string,string,string,string]
export const biomes:Record<Coast,{swatch:Swatch,night:number,sun:number,cloud:number,names:string[],places:string[]}>={
  // upper sky, middle sky, horizon, key light, crest, deep water, accent
  arches:{swatch:['#090e38','#6d3699','#ff5868','#ff983d','#21edfe','#041646','#ff6397'],
    night:.07,sun:.083,cloud:.51,names:['Solar','Amber','Coral','Helios'],places:['Strait','Isles','Narrows','Archway']},
  garden:{swatch:['#353886','#e472b4','#ffc08a','#ffca68','#4becec','#21144b','#ff7bbf'],
    night:.02,sun:.07,cloud:.75,names:['Rose','Bloom','Nectar','Opal'],places:['Gardens','Cove','Lagoon','Atoll']},
  caldera:{swatch:['#120d29','#802044','#f44733','#ff702c','#ffa353','#1c103c','#ff4931'],
    night:.19,sun:.096,cloud:.69,names:['Ember','Ash','Saffron','Cinder'],places:['Rift','Caldera','Furnace','Reaches']},
  glacier:{swatch:['#080b38','#1356a4','#56f2d4','#84ffeb','#47ffe4','#01153b','#92aaff'],
    night:.69,sun:.051,cloud:.35,names:['Aurora','Polar','Silver','Frost'],places:['Fjords','Drift','Sound','Passage']},
  city:{swatch:['#100836','#5315a4','#ff49b9','#fc73e9','#48e7ff','#180943','#dd55ff'],
    night:.46,sun:.065,cloud:.37,names:['Prism','Ion','Arc','Violet'],places:['Gate','District','Spire','Port']},
  sails:{swatch:['#102c65','#2184ae','#ffac54','#ffbb49','#45fdca','#071f45','#ffd957'],
    night:.02,sun:.073,cloud:.64,names:['Gale','Copper','Sunlit','Gold'],places:['Harbor','Cape','Channel','Heights']},
  reef:{swatch:['#070c34','#2e3897','#6581f4','#9ac8ff','#62efda','#060932','#c984ff'],
    night:.89,sun:.045,cloud:.52,names:['Lunar','Pearl','Indigo','Tidal'],places:['Reef','Pools','Haven','Shallows']},
}
export const coasts=Object.keys(biomes) as Coast[]

function signature(c:Chart){
  const high=mean(c.sparkle),low=mean(c.bass),volume=mean(c.energy)
  const edge=mean(c.roughness),light=mean(c.centroid)
  // Preserve the established coast identity when a better local lead
  // estimate disagrees with the original long-term spectral signature.
  const voice=c.listening?.signatureVoice??mean(c.voicing),pulse=mean(c.onset)
  const summary=tempoSummary(c)
  const rhythm=clamp(.65*smooth(.06,.232,pulse)+.35*smooth(.1,.48,mean(c.flux)))
  const speed=lerp(rhythm,smooth(79,180,summary.bpm),summary.fraction)
  const balance=clamp(.5+(low-high)*1.31)
  const sharpness=clamp(.61*edge+.39*light)
  const heat=clamp(.37*speed+.29*rhythm+.34*volume)
  return {high,low,volume,edge,light,voice,pulse,speed,rhythm,balance,sharpness,heat}
}
export type Spectrum=ReturnType<typeof signature>

/** Different spectra favour different silhouettes. Nearby profiles can
 * mingle in one archipelago, including a change of habitat between verses. */
function rank(s:Spectrum,seed:number){
  const rand=randomStream(seed^0xdaa66d2b)
  const {voice,volume,edge,speed,light,balance,rhythm,heat}=s
  const forms:Record<Coast,number>={
    arches:.65+.12*rhythm+.16*(1-Math.abs(speed-.53)*2)-.08*edge,
    garden:.45+.32*(1-speed)+.27*(1-volume)+.15*voice-.19*rhythm,
    caldera:.07+.43*speed+.33*edge+.26*heat+.17*rhythm,
    glacier:.14+.61*balance+.24*(1-light)+.16*heat,
    city:.14+.7*edge+.25*light+.19*rhythm,
    sails:.1+.36*voice+.42*volume+.24*(1-speed)+.12*light-.17*edge,
    reef:.19+.61*(1-volume)+.3*(1-rhythm)+.15*(1-voice),
  }
  for(const key of coasts)forms[key]+=rand()*.082
  return [...coasts].sort((a,b)=>forms[b]-forms[a])
}
function make(c:Chart) {
  const s=signature(c)
  // Avalanche related envelope seeds before splitting into independent
  // streams. Moving an island should never reshuffle the orbital system.
  let seed=c.scenerySeed??(c.seed^Math.floor(113*c.duration))
  seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
  seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
  seed=(seed^(seed>>>16))>>>0
  const rand=randomStream(seed^0xa7109e4b)
  const order=rank(s,seed)
  const coast=order[0]
  const theme=biomes[coast]
  const pick=<T>(a:T[])=>a[Math.floor(rand()*a.length)]
  const name=pick(theme.names)+' '+pick(theme.places)
  const shape=clamp(.41*s.sharpness+.39*s.rhythm+.2*rand())
  const tilt=(.15+.51*rand())*(rand()>.5?-1:1)
  const style=rand()
  const rings=coast==='arches'||coast==='city'||style>.58
  const eclipse=coast==='caldera'||(style<.12&&theme.night>.24)
  const aurora=clamp((coast==='glacier'?.91:coast==='city'?.41:coast==='reef'?.7:.06)+.12*rand())
  const left=coast==='glacier'||coast==='city'||coast==='reef'||style<.036
  const orbit={
    tilt, rings, eclipse, aurora, side:left?-1:1,
    phase:rand()*Math.PI*2,
    yaw:.244+.196*rand(),height:coast==='city'?.038+.033*rand():.091+.104*rand(),
    scale:(.053+rand()*.057)*(coast==='reef'?1.69:coast==='garden'?.76:coast==='city'?1.51:coast==='caldera'?.64:1),
    satellites:Math.floor(rand()*2.49),
    sunYaw:(left?.073:.201)+.242*rand(),sunHeight:(coast==='glacier'?.002:.032)+.047*rand(),
    sunRadius:theme.sun*(.93+.26*rand()),
    twin:coast==='sails'||(style>.78&&!eclipse),
  }
  const ridge={
    rough:shape,
    scale:lerp(.56,1.14,clamp(.55*rand()+.32*s.heat+.29*s.low)),
    tilt:.25*(rand()-.5)+(coast==='caldera'?.28:0),
    ridges:14+Math.round(15*s.rhythm+9*rand()),
    terrace:coast==='sails'?.76:coast==='city'?.53:.18*rand(),
  }
  // A returning section brings its own coastline back. Establish one
  // second palette for the whole recording, then mix towards it according
  // to the music, without changing worlds at every boundary.
  const second=order[1]
  type Theme={id:number,base:number,colour:number,visits:number}
  const themes=new Map<string,Theme>()
  const visits:Theme[]=[]
  const story=c.listening?.story
  const passages=c.sections.map((p,i)=>{
    const melodic=average(c.contour,p.start,p.end)
    const tension=average(c.tension,p.start,p.end)
    const rise=average(c.release,p.start,p.end)
    const bright=clamp(.5+.75*(p.energy-s.volume)+.33*(p.sparkle-s.high)+.21*melodic)
    const variation=clamp(.53*(p.sparkle-s.high)+.52*(p.bass-s.low)+.27*melodic+.31*rise,-.5,.5)
    // A recognizable earlier sequence can return with a different
    // energy contour and section letter. Keep its silhouette, then
    // illuminate it according to the new orchestration. Never infer
    // a repeat from a proposed role such as “chorus” alone.
    const context=story?.sections[i]
    const earlier=context?.prior
    let themeId:Theme|undefined
    if(earlier!==undefined&&context&&Math.abs(context.start-p.start)<.05&&earlier<p.start-2){
      let lo=0,hi=i
      while(lo+1<hi){
        const mid=(lo+hi)>>1
        if(c.sections[mid].start<=earlier+.06)lo=mid
        else hi=mid
      }
      const other=c.sections[lo]
      if(other&&earlier>=other.start-.06&&earlier<other.end+.06)themeId=visits[lo]
    }
    themeId??=themes.get(p.label)
    if(!themeId){
      themeId={id:themes.size,base:clamp(.17+.37*p.novelty+variation,.05,.79),colour:melodic,visits:0}
      themes.set(p.label,themeId)
    }
    visits.push(themeId)
    const motif=themeId.id,visit=themeId.visits++
    const blend=clamp(themeId.base+.23*variation+.26*(bright-.5),.03,.82)
    const shade=clamp(theme.night+.51*(.5-bright)+.16*(tension-.38)-.23*rise)
    return {start:p.start,end:p.end,bright,habitat:second,blend,shade,motif,visit,
      level:clamp(.49+.38*melodic+.6*(p.bass-s.low)+.31*variation),
      tint:clamp(.23*themeId.colour+.31*melodic+.31*variation,-.4,.4),launch:p.launch}
  })
  return {seed,name,coast,order,signature:s,shape,ridge,orbit,passages,cloud:theme.cloud+.12*(rand()-.5),
    shear:.92*(rand()-.5),hue:(rand()-.5)*.24}
}

export type World=ReturnType<typeof make>
const cache=new WeakMap<Chart,World>()
export function worldFor(c:Chart){
  let w=cache.get(c)
  if(!w){w=make(c);cache.set(c,w)}
  return w
}
