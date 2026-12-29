import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { adjustment,outputClock,playbackPlan,PlaybackPosition,syncPulse } from '../src/output-clock.ts'

const clock=(time:number,graph:number,age?:number,gap?:number,delay?:number)=>{
  const stamp=age===undefined?undefined:()=>({performanceTime:time-age,contextTime:graph-(gap??0)*.001})
  return outputClock({currentTime:graph,outputLatency:delay===undefined?undefined:delay*.001,getOutputTimestamp:stamp},time)
}
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)

test('speaker time projects a usable timestamp without subtracting latency twice',()=>{
  close(clock(25000,15,4,58,48),14.946)
  close(clock(25000,15,2,63),14.939)
  close(clock(25000,15,3,121,120),14.882)
  close(clock(25000,15,13,12),15)
})
test('paired identical latency discounts preserve the reported audio position',()=>{
  for(const ms of [8,17,38,43,59,90,116,170,219,373]){
    close(clock(25000,15,ms,ms,ms),15-ms/1000)
    close(clock(25000,15,ms-1,ms,ms),15-ms/1000)
    close(clock(25000,15,ms,ms+19,ms),14.981)
  }
})
test('missing and implausible outputs use only valid reported delays',()=>{
  for(const [age,gap]of [[undefined,undefined],[-5478,3],[735,33],[8,2200],[1,-318],[NaN,NaN]]){
    close(clock(25000,15,age,gap),15)
    close(clock(25000,15,age,gap,72),14.928)
  }
  for(const latency of [0,-15,NaN,Infinity,1500])close(clock(2000,1.8,undefined,undefined,latency),1.8)
  close(clock(2000,.004,undefined,undefined,25),0)
})
test('adjustments are bounded and quantized to control steps',()=>{
  for(const [x,y]of [[4000,400],[-999,-200],[31,30],[-64,-65],[68,70],[NaN,0],[Infinity,0]])assert.equal(adjustment(x),y)
})
test('speaker recalibration never runs the board backwards and mute has no offset',()=>{
  const pos=new PlaybackPosition()
  pos.begin(30,8.5)
  close(pos.advance(8.52,.1),8.5)
  close(pos.advance(8.8,.1),8.7)
  close(pos.advance(8.72,.1),8.7)
  close(pos.advance(9.4,.1),9.3)
  close(pos.advance(9.5,0),9.5)
})
test('both sound and picture finish fully at every available adjustment',()=>{
  for(let n=-200;n<=400;n+=5){
    const shift=n/1000,view=new PlaybackPosition()
    view.begin(10,0)
    close(view.advance(Math.min(0,shift),shift),0)
    close(view.advance(.9+shift,shift),.9)
    close(view.advance(2.9+shift,shift),2.9)
    view.advance(10+Math.min(0,shift)-.002,shift)
    assert.equal(view.complete,false)
    if(shift<0){
      close(view.advance(10+shift,shift),10)
      assert.equal(view.complete,false)
    }
    if(shift>0){
      view.advance(10,shift)
      assert.equal(view.complete,false)
    }
    close(view.advance(10+Math.max(0,shift)+.0001,shift),10)
    assert.equal(view.complete,true)
    view.begin(10,3.8)
    close(view.advance(3.784,Math.max(0,shift)),3.8)
    assert.equal(view.complete,false)
  }
})
test('calibration flashes keep the exact adjustment and period of the test sound',()=>{
  for(const shift of [0,5,-30,90,-200,215,400]){
    for(let i=0;i<24;i++){
      const expected=.75+i+shift/1000
      assert.equal(syncPulse(expected-.00001,shift).index,i-1)
      const now=syncPulse(expected+.00001,shift)
      assert.equal(now.index,i)
      assert.ok(now.active&&!now.done)
      close(now.phase,.00001)
    }
    assert.ok(syncPulse(24.751+shift/1000,shift).done)
  }
})

test('resume preserves the separate audio cursor at every picture offset',()=>{
  for(let n=-200;n<=400;n+=5){
    const shift=n/1000
    for(const queue of [0,.03,.095,.26]){
      const graph=40
      const start=playbackPlan(15,0,0,shift)
      const visible=graph-start.origin-queue-shift
      const cursor=graph-start.origin
      const resumed=playbackPlan(64,visible,cursor,shift)
      close(resumed.at-resumed.origin,cursor)
      close(resumed.at,64.018+queue)
      close(64.018-resumed.origin-shift,visible)
      const pos=new PlaybackPosition()
      pos.begin(30,visible)
      close(pos.advance(64-resumed.origin,shift),visible)
      close(pos.advance(resumed.at+.3-resumed.origin,shift),cursor+.3-shift)
    }
  }
})
