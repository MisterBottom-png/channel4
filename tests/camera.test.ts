import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { PerspectiveCamera, Vector3 } from 'three'
import { placeBeacon } from '../src/visual/beacon.ts'
import { frameLane, surfLens } from '../src/visual/camera.ts'

const layouts=[.37,412/851,.65,.95,1.3,1.44,16/9,2,2.4,3.55]

function fixture(ratio:number,turn=0,drift=0,flight=0,reduced=false,lead=.235) {
  const lens=surfLens(ratio,turn,drift,flight,reduced)
  const {degrees,yaw,pitch,tangent}=lens
  const height=Math.max(22.5*1.038,29.3/ratio)+3.25*flight
  const lane=frameLane(height*ratio,height,yaw,pitch,tangent,lead,6.35+9*flight)
  const eye=new PerspectiveCamera(degrees,ratio,.23,4500)
  eye.rotation.set(-pitch,-yaw,0,'YXZ')
  eye.position.set(0,0,height/(2*tangent)).applyQuaternion(eye.quaternion)
  eye.position.x+=lane.offset
  eye.position.y+=lane.cameraY
  eye.updateMatrixWorld(true)
  function project(x:number,y=lane.cameraY) {
    return .5+.5*new Vector3(x,y,0).project(eye).x
  }
  return {eye,lens,lane,height,project}
}

test('Projection keeps the board and showroom anchored through turns and flights',()=>{
  for(const ratio of layouts)for(const d of [-1,0,1])for(const lead of [-.13,.14,.235,.256]){
    const {lane,height,project,lens}=fixture(ratio,.058*d,d,Math.abs(d),false,lead)
    assert.ok(Math.abs(project(0)-(.5-lead))<1e-6)
    assert.ok(lane.left<0&&lane.right>0&&Number.isFinite(lane.right))
    assert.ok(project(lane.left,-.25*height)<1e-6)
    assert.ok(project(lane.right,-.25*height)>1-1e-6)
    assert.ok(lens.yaw+Math.atan(ratio*lens.tangent)<1.3)
  }
})

test('Surface view is closer while showing more of the course on phone and desktop',()=>{
  // Measure the level line through the focus plane against the 3.0 camera.
  for(const [ratio,lead,oldEye,oldAhead] of [[16/9,.229,23.6,37.1],[412/851,.246,64.4,20.3]]){
    const {eye,project}=fixture(ratio,0,0,0,false,lead)
    assert.ok(Math.hypot(eye.position.x,eye.position.z)<.87*oldEye)
    assert.ok(project(1.43*oldAhead)<1)
    assert.ok(project(1.65*oldAhead)>1)
  }
})

test('Reduced motion removes changes in lens from the current, takeoff and song accents',()=>{
  for(const ratio of layouts){
    assert.deepEqual(surfLens(ratio,-.056,-.72,0,true),surfLens(ratio,.058,1.08,1,true))
  }
})

test('The crest marker keeps its size and clears the helmet through a late release',()=>{
  for(const [w,h,unit] of [[392,850,21],[1440,900,40],[844,390,19],[568,320,16],[320,568,17]]){
    const head=w*.26
    for(const high of [.32,.45,.56]){
      const headY=high*h
      const far=placeBeacon(w,h,w*.85,h*.6,head,headY,unit)
      assert.ok(far.stem>.9&&far.y<h*.6)
      assert.equal(far.x,w*.85)
      assert.equal(placeBeacon(w,h,w+60,h*.6,head,headY,unit).alpha,0)
      for(let offset=2;offset>=-4;offset-=.1){
        const p=placeBeacon(w,h,head+unit*offset,headY+unit*2.7,head,headY,unit)
        assert.equal(p.radius,far.radius)
        assert.equal(p.alpha,1)
        assert.ok(p.x-p.radius>=0&&p.x+p.radius<w&&p.y-p.radius>=0)
        assert.ok(Math.hypot(p.x-head,p.y-headY)>p.radius+1.17*unit,`${w}x${h} ${high} ${offset}`)
        if(Math.abs(p.x-head)<=p.radius+1.6*unit)assert.equal(p.stem,0)
      }
    }
  }
})
