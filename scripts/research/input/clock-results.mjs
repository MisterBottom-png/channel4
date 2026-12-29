/** Package clock observations without interpreting the browser's clock as
 * a measurement of arrival at physical speakers. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
const [dir,out]=process.argv.slice(2)
if(!dir||!out)throw Error('Provide a directory of clock-<engine>.json files and an output path')
const trials=['chromium','firefox','webkit'].map(engine=>{
  const result=JSON.parse(file(resolve(dir,'clock-'+engine+'.json')))
  assert.equal(result.engine,engine)
  assert.deepEqual(result.trials.map(t=>t.hint),['interactive','playback'])
  for(const t of result.trials){
    assert.ok(t.sampleRate>=8000&&t.count>0&&t.count<=225)
    assert.ok(t.gap.valid<=t.count&&t.gap.valid>=0)
    if(t.gap.valid)assert.ok(Number.isFinite(t.gap.median)&&t.gap.median>=0)
    else assert.equal(t.gap.median,null)
    console.log(engine,t.hint,t.gap.valid+'/'+t.count,t.gap.median)
  }
  return result
})
save(out,JSON.stringify({units:'ms',output:'Isolated Linux PulseAudio null sink, stereo, 48 kHz',
  signal:'Silent Web Audio constant source. One run per engine and latency hint. Sample once per poll while currentTime changes.',
  notes:['The application requests interactive latency. The playback run is a control.',
  'base and estimate refer to baseLatency and outputLatency. age is performance.now() minus the stamp time.',
  'gap measures the graph clock minus the extrapolated output clock only for accepted stamps. Zero can reflect clock quantization.',
  'No physical latency or acoustic measurement. Browser scheduling and host load affect the sample counts.'],trials},null,2)+'\n')
