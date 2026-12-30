/** Exercise the real blinded harness. This is a scripted browser check,
 * not a person. Never place its synthetic answers in a user result. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
export async function playStudy(p,click,shown,shot){
 await click('#ride')
 await shown('#pair-practice')
 await shot('practice')
 assert.doesNotMatch(await p.locator('#content').textContent(),/candidate|3\.3|control strategy|new version/i)
 await click('#pair-practice')
 const log=[]
 for(let i=0;i<6;i++){
   await shown('#pair-start')
   const current=await p.locator('#modal-heading').textContent()
   log.push(current)
   assert.match(current,/Course [AB]/)
   console.log(i,current)
   await click('#pair-start')
   if(i<2){
     await p.waitForFunction(count=>window.cold.sourceStarts.filter(a=>a[0]>5).length>=count,i+1)
     await p.waitForFunction(next=>document.querySelector('#overlay:not([hidden]) #pair-start')&&document.querySelector('.study-label')?.textContent.startsWith(next),i===0?'Practice · 2 of 2':'Ride 1 of 4')
   }else{
     await shown('#pair-doubt')
     if(i===2)await p.locator('#pair-doubt').fill('1')
     await click('#pair-next')
   }
 }
 assert.deepEqual(log,['Course B','Course A','Course A','Course B','Course B','Course A'])
 for(let i=0;i<5;i++){
   await shown('#pair-3')
   assert.ok((await p.locator('.study-label').textContent()).includes((i+1)+' of 5'))
   if(i===0)await shot('feedback')
   await click('#pair-3')
 }
 await shown('#pair-save')
 await shot('pair-summary')
 const [download]=await Promise.all([p.waitForEvent('download'),click('#pair-save')])
 const raw=file(await download.path(),'utf8')
 const saved=JSON.parse(raw)
 assert.ok(!raw.match(/Unseen probe|\.wav|file:|SUNDRIFT\.1|pcm|fingerprint/i))
 assert.equal(saved.practice,2)
 assert.equal(saved.trials.length,4)
 assert.deepEqual(saved.trials.map(t=>t.letter),['A','B','B','A'])
 assert.deepEqual(saved.trials.map(t=>t.unfair),[1,null,null,null])
 assert.equal(saved.profile,'hybrid')
 assert.deepEqual(Object.values(saved.assignment).sort(),['candidate','control'])
 assert.deepEqual(Object.values(saved.feedback),Array(5).fill('Unsure'))
 assert.equal(saved.gain.A.improvement,saved.trials[3].score-saved.trials[0].score)
 await download.delete()
 await click('#pair-done')
 await shown('#start')
 const info=await p.evaluate(()=>window.cold)
 assert.equal(info.charts.length,2)
 assert.ok(info.charts.every(r=>r.neural&&r.misses===0))
 assert.equal(info.sourceStarts.filter(a=>a[0]>5).length,6)
 assert.equal(await p.evaluate(()=>Object.keys(localStorage).length),0)
 return {log,verified:true,artificialAnswers:true}
}
