/** Inspect the two independently timed trials for the same recording. */
function outputDetails(data){
  if(!data)return
  $('syncCheck').hidden=false
  table('clockSummary',['Browser','Clock','Runs','Crests','Median','Absolute p95','Within 70 ms'],data.rows.map(x=>
    [words(x.engine),x.name==='auto'?'Automatic':sign(x.setting)+' ms',pair(x.verified,x.trials),pair(x.observed.measured,x.scheduled),
    sign(x.observed.median)+' ms',num(x.observed.p95,2)+' ms',pair(x.observed.onTime,x.observed.measured)]))
  const engines=Object.keys(data.samples)
  options('outputEngine',engines.map(x=>[x,words(x)]))
  options('outputSong',data.samples[engines[0]][2].map(x=>[x.key,title(x.key)]))
  function inspect(){
    const engine=$('outputEngine').value,key=$('outputSong').value
    const [automatic,adjusted]=data.samples[engine].slice(2).map(set=>set.find(x=>x.key===key))
    const z=data.evidence.find(x=>x.engine===engine)
    const result=x=>x.full?'Complete':'Incomplete audio markers'
    $('clockSample').textContent=words(engine)+' · '+z.pairs+' clicks · '+sign(z.setting)+' ms adjustment. '+
      'Automatic — '+result(automatic)+'. Adjusted — '+result(adjusted)+'.'
    const error=(row,i)=>row.full?sign(row.errors[i])+' ms':'Unpaired'
    table('clockCrests',['Crest','Song time','Automatic','Adjusted'],automatic.times.map((t,i)=>[
      i+1,clock(t),error(automatic,i),error(adjusted,i)]))
  }
  $('outputEngine').onchange=$('outputSong').onchange=inspect
  inspect()
}
