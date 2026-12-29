import {Studio} from '../../../src/visual/studio.ts'
import {RideWorld} from '../../../src/visual/ride-world.ts'
import {worldFor} from '../../../src/visual/world.ts'
import {rhythm} from '../../../src/analysis.ts'
import {Ride} from '../../../src/physics.ts'

const now=()=>performance.now()
const canvas=document.createElement('canvas')
document.body.appendChild(canvas)
const studio=new Studio(canvas),gpu=studio.renderer,gl=gpu.getContext()
let scene,chart,ride,hold=0,original,fx=[]
gpu.info.autoReset=false
const tagged=new WeakSet()
function resize(w,h){
 studio.width=w;studio.height=h;studio.ratio=w/h
 gpu.setPixelRatio(1);gpu.setSize(w,h,false)
}
function tag(mat,sky=false){
 if(!mat||!mat.isShaderMaterial||mat.transparent||tagged.has(mat))return
 tagged.add(mat)
 // Diagnostic alpha only. RGB, illuminance, depth and all vertex locations stay intact.
 if(!sky)mat.vertexShader='varying float regionID;\n'+mat.vertexShader.replace(/}\s*$/,'regionID=modelMatrix[3].y>3.?192.:modelMatrix[3].z< -175.?96.:144.;\n}')
 mat.fragmentShader=(sky?'':'varying float regionID;\n')+mat.fragmentShader.replace(/}\s*$/,'gl_FragColor.a='+(sky?'48.':'regionID')+'/255.;\n}')
 mat.needsUpdate=true
}
function count(){
 const seen=new Set(),mats=new Set(),buffers=new Set()
 let bytes=0
 scene.scene.traverse(x=>{
   if(x.material)mats.add(x.material)
   if(!x.geometry||seen.has(x.geometry))return
   seen.add(x.geometry)
   for(const a of [x.geometry.index,...Object.values(x.geometry.attributes)])if(a&&!buffers.has(a.array.buffer)){
     bytes+=a.array.buffer.byteLength;buffers.add(a.array.buffer)
   }
 })
 return {geometryMB:bytes/1048576,geometries:seen.size,materials:mats.size,textures:gpu.info.memory.textures,allocated:gpu.info.memory.geometries,heapMB:performance.memory?.usedJSHeapSize/1048576}
}
async function boot(){
 await studio.prepare([0,1,2].map(()=>document.createElement('canvas')))
 scene=new RideWorld(studio)
 const debug=gl.getExtension('WEBGL_debug_renderer_info')
 return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'browser',aa:gl.getContextAttributes().antialias}
}
function start(data){
 chart=data
 for(const [k,v] of Object.entries(chart))if(Array.isArray(v)&&typeof v[0]==='number')chart[k]=new Float32Array(v)
 if(!chart.plan?.checked||chart.plan.checked.misses||!chart.tracking.neural)throw Error('Requires verified production chart')
 // Initialize the actual camera, coast, shaders and rider without timing shader compilation.
 const begin=now()
 ride=new Ride(chart);hold=0;fx=[]
 const render=gpu.render
 gpu.render=()=>{}
 scene.draw(ride,rhythm(chart,0),0,false)
 gpu.render=render
 const world=worldFor(chart)
 const init=now()-begin
 for(const s of scene.scenery.stones)tag(s.mesh.material)
 scene.sky.group.traverse(o=>tag(o.material,true))
 original={}
 for(const k of ['energy','mids','bass','sparkle','spectrum','flux','expression','tension','release','anticipation','contour','onset'])original[k]=chart[k]
 return {init,name:world.name,kind:world.coast,seconds:chart.duration,length:ride.course.worldPosition(chart.duration),passages:world.passages.length,landmarks:scene.scenery.stones.length,checked:chart.plan.checked}
}
function advance(t){
 if(t<ride.time-.00001){ride=new Ride(chart);hold=0;fx=[]}
 const holds=chart.plan.reference.holds
 while(ride.time+1/120<=t+1e-8){
   const stop=Math.min(ride.time+1/60,t)
   while(holds[hold]&&holds[hold].end<=ride.time+1e-7)hold++
   const down=holds[hold]&&holds[hold].start<=ride.time+1e-7
   ride.advance(stop,!!down)
   if(ride.events.length){
     for(const e of ride.events)if(e.at>t-.72)fx.push(e)
     ride.events.length=0
   }
 }
}
function draw(dt=1/60,reduced=false,stimulus=-1,pixels=false){
 let b=rhythm(chart,ride.time)
 if(stimulus>=0){
  for(const name of Object.keys(original))chart[name]=new Float32Array(original[name].length).fill(stimulus)
  for(const name of ['pulse','strong','beatPulse','expression','hit','energy','bass','mids','sparkle','tension','anticipation','release','contour','confidence'])b[name]=stimulus
 }
 gpu.info.reset()
 const before=now()
 scene.draw(ride,b,dt,reduced,stimulus<0?fx:[])
 const submit=now()-before
 fx.length=0
 const pixel=new Uint8Array(4)
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
 const elapsed=now()-before
 const {calls,triangles,points}=gpu.info.render
 if(stimulus>=0)Object.assign(chart,original)
 const w=canvas.width,h=canvas.height
 let data
 if(pixels){
  data=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
 }
 const v=scene.lastView
 return {time:ride.time,x:ride.worldX,y:ride.y,mode:b.mode,energy:b.energy,bass:b.bass,submit,elapsed,calls,triangles,points,w,h,data,view:{yaw:v.yaw,pitch:v.pitch},pos:scene.project(0,ride.y*v.vertical)}
}
function picture(data,w,h,quality=.96){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d',{alpha:false})
 const out=ctx.createImageData(w,h)
 for(let row=0;row<h;row++)out.data.set(data.subarray(row*w*4,(row+1)*w*4),(h-1-row)*w*4)
 for(let p=3;p<out.data.length;p+=4)out.data[p]=255
 ctx.putImageData(out,0,0)
 return c.toDataURL('image/jpeg',quality).split(',')[1]
}
function measure(low,high){
 const luminance=(a,i)=>(.2126*a[i]+.7152*a[i+1]+.0722*a[i+2])/255
 const result={}
 for(const [name,id] of Object.entries({sky:48,mountains:96,islands:144,floating:192})){
   let count=0,x=0,y=0,change=0,only=0,all=0
   for(let p=0;p<low.length;p+=4){
    const l=low[p+3]===id,r=high[p+3]===id
    if(l||r)all++
    if(l!==r)only++
    if(!l||!r)continue
    count++
    const a=luminance(low,p),b=luminance(high,p)
    x+=a;y+=b;change+=Math.abs(a-b)
   }
   result[name]={count,low:x/count,high:y/count,meanDelta:100*(y-x)/x,absoluteDelta:100*change/x,outline:100*only/all}
 }
 return result
}
function sample(t,options={}){
 const {compare=false,save=false,dt=.5,reduced=false,quality=.96}=options
 advance(t)
 const data=draw(dt,reduced,-1,save)
 const report={...data,data:undefined}
 if(save)report.jpeg=picture(data.data,data.w,data.h,quality)
 if(compare){
   const a=draw(0,reduced,0,true),b=draw(0,reduced,1,true)
   report.regions=measure(a.data,b.data)
   if(options.pair){
    report.low=picture(a.data,data.w,data.h);report.high=picture(b.data,data.w,data.h)
   }
 }
 return report
}
Object.assign(window,{probe:{boot,start,resize,advance,draw,count,sample,picture,details:()=>({world:worldFor(chart),stones:scene.scenery.stones.length}),get:()=>({ride,studio,chart,scene,gpu,gl})}})
