import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {run} from '../src/music/pass.ts'
import {peakBank} from '../src/music/peaks.ts'
import {features} from '../src/music/features.ts'
import {direction,voices} from '../src/music/voices.ts'
import {harmonicField,noteFrequency,noteNumber,OPTIONS} from '../src/music/field.ts'
import {prominence} from '../src/music/prominence.ts'
import {positionedInput,spatialPosition} from '../src/music/spatial.ts'
import {collectInput} from '../src/music/tiles.ts'
import {streamSteps} from '../src/music/streams.ts'
import {COLOR,colorSteps} from '../src/music/color.ts'

function observed(frames:number,scene:(f:number)=>number[]) {
  const x=harmonicField(frames,12000,undefined,true).data
  for(let f=0;f<frames;f++){
    const values=scene(f)
    for(const [j,hz] of values.entries())if(hz){
      const key=f*OPTIONS+(f%2?j:values.length-j-1)
      x.frequency[key]=hz;x.strength[key]=1;x.energy[key]=225
      x.spectrum[8*key]=227
      x.spectrum[8*key+1]=[65,208,87,74][j]
      x.spectrum[8*key+2]=[200,45,138,88][j]
    }
  }
  return x
}
const at=(f:number,hz:number,lines:{pitch:Float32Array}[])=>
  lines.findIndex(l=>Math.abs(hz-noteFrequency(l.pitch[f]))<.5)

test('Tracklets retain direction, true reversals, rests and unrelated voices',()=>{
  const length=227
  for(const kind of ['cross','reverse','unison','absent']){
    const scene=(f:number)=>{
      const x=f-115
      const d=kind==='reverse'?-Math.abs(x):kind==='unison'?Math.sign(x)*Math.max(0,Math.abs(x)-8):x
      return [kind==='absent'&&Math.abs(x)<17?0:345+d,345-.73*d,150+f*.08,708-f*.17]
    }
    const field=observed(length,scene)
    const result=run(streamSteps(field,new Float32Array(length).fill(1)))
    for(let i=0;i<4;i++){
      // Observe all frames outside a fixed 0.96 s merge/rest margin.
      // Integer coincidences can mask a source. Missing proposals count
      // against coverage. No proposal may come back as the wrong part.
      const stats=[0,0,0,0]
      let total=0,before=0,after=0
      for(let j=0;j<length;j++){
        if(Math.abs(j-115)<24)continue
        total++
        const hit=at(j,scene(j)[i],result)
        if(hit>=0){
          stats[hit]++
          if(j<115)before++
          else after++
        }
      }
      assert.equal(stats.filter(Boolean).length,1)
      assert.ok(before>40&&after>40&&Math.max(...stats)/total>=.75,kind+' line '+i+' '+stats)
    }
    for(let f=0;f<length;f++){
      const active=result.filter(l=>l.pitch[f])
      const ids=active.map(l=>l.sample[f])
      assert.equal(new Set(ids).size,ids.length)
      for(const row of active)assert.ok(Math.abs(noteNumber(field.frequency[f*OPTIONS+row.sample[f]])-row.pitch[f])<1e-4)
      if(kind==='absent'&&Math.abs(f-115)<17)assert.ok(active.length<=3)
    }
  }
})
test('Stereo evidence tracks independent balance without changing the guide or the playback buffer',()=>{
  const size=48000*2+37
  const l=Float32Array.from({length:size},(_,i)=>.3*Math.sin(i*Math.PI*2*405/48000))
  const r=l.map((_,i)=>.3*Math.sin(i*Math.PI*2*749/48000))
  const prior=l.slice(),base=collectInput(l,r,true,3)
  const out=run(positionedInput(l,r,true,1))
  assert.deepEqual(out.guide,base.guide)
  assert.deepEqual(out.pcm,base.pcm)
  assert.deepEqual(l,prior)
  assert.ok(spatialPosition(out.air.pan,19,405)<-.9)
  assert.ok(spatialPosition(out.air.pan,20,749)>.9)
  assert.equal(run(positionedInput(l)).air.pan,undefined)
  assert.equal(run(positionedInput(l,l.slice())).air.pan,undefined)
})
test('Unresolved motion can leave the predominant part unknown and cannot synthesize a missing frame',()=>{
  const n=214,x=observed(n,f=>f>102&&f<112?[]:[292+f*.82,461-f*.77])
  const tone=new Float32Array(n).fill(1)
  const lines=run(streamSteps(x,tone))
  const one=lines.map(l=>({...l,direction:direction(l.pitch,l.presence)}))
  const {role,lead,moved}=prominence(lines,one[0],one[1])
  assert.equal(role[52],-1)
  assert.equal(lead.pitch[108],0);assert.equal(role[108],-1)
  assert.equal(moved.some(Boolean),false)
})
test('Unsmoothed bank, centered log mel and harmonic recovery leave all previous pitch observations intact',()=>{
  const n=75,signal=Float32Array.from({length:480*n},(_,i)=>{
    const a=2*Math.PI*238*i/12000
    return .2*Math.sin(2*a)+.14*Math.sin(3*a)+.11*Math.sin(5*a)
  })
  const field=harmonicField(n,12000,undefined,true)
  const a=peakBank(n,12000,2048,field.observe),b=peakBank(n,12000)
  features(signal,12000,a);features(signal,12000,b)
  const p=a.finish()
  assert.deepEqual(p,b.finish())
  const lines=run(streamSteps(field.data,p.tone))
  assert.ok(at(28,238,lines)>=0)
  // A stationary stack establishes pitch even if no principal motion exists.
  assert.ok(Math.abs(p.pitch[28*9]-noteNumber(238))<.2)
  assert.equal(voices(p).lead.direction[28],0)
  const packed=run(colorSteps(field.data,p,lines))
  assert.equal(packed.length,n*COLOR)
  assert.ok(packed.some(q=>q<0)&&packed.some(q=>q>0))
  const quieter=harmonicField(n,12000,undefined,true)
  const c=peakBank(n,12000,2048,quieter.observe)
  features(signal.map(q=>q*.08),12000,c);c.finish()
  assert.ok(field.data.mel!.every((q,i)=>Math.abs(q-quieter.data.mel![i])<=1))
})
