import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const pack=JSON.parse($('#assets').textContent);$('#assets').remove();
const view=$('#view'), steps=pack.steps, profiles=pack.profiles;
let scene,cam,ren,controls,model,sun,cloud,hemi,east=true,wide=false,focus=true,mode='solid',key='swing',side=1,idx=3,usable=false;
const V=(...a)=>new T.Vector3(...a);
const b64=s=>{let d=atob(s),a=new Uint8Array(d.length);for(let i=0;i<d.length;i++)a[i]=d.charCodeAt(i);return a.buffer};
function on(b,v){b.classList.toggle('on',v);b.setAttribute('aria-pressed',String(v))}
function show(q){$(q).showModal();$(q).scrollTop=0}
for(let el of all('dialog')){el.querySelector('.bar button').onclick=()=>el.close();el.addEventListener('click',e=>{if(e.target===el){let r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()}})}
$('#infoB').onclick=()=>show('#info');
let stills=[
 ['match','Photo angle','Looking west along the side facing Mäe 16. The camera approximates the position of the photographer in January 2005.'],
 ['frame','East frame','The curved steel hoops and rails are visible in the January photograph, in front of the eastern entrance.'],
 ['westframe','West frame','The February 2007 view and later laser readings help locate the other frame. Its placement in June 2005 is approximate.'],
 ['entrance','Front steps','Eastern courtyard entrance. The January close-up shows three riser faces. Snow covers the foot of the stairs.'],
 ['court','Courtyard','The balcony fronts vary in colour, wear and glazing. The association renovated the balconies in 2007.'],
 ['low','West end','Weathered, pale end wall before the 2012 insulation work.'],
 ['street','Road','The lower side before the rear parking strip was paved in autumn 2005.'],
 ['back','Rear steps','West end of the road side. Seven estimated risers bridge a drop of about 1.1 metres.'],
 ['site','Site','116 × 56 metres with no vertical exaggeration. The drawing ends before the opposite building.'],
 ['swingHero','Swing frame','The rear lawn. The bare, two-ended steel frame follows the three October 2005 photos and the later measurements.'],
 ['swingWide','Rear lawn','The swing frame stands on grass beyond the gravel parking strip, near the eastern part of Mäe 20.'],
 ['oct','Photo angle · rear','The parked cars are hidden here. The distant blocks are simplified context for the October camera match.']];
function showImage(j){let [s,t,d]=stills[j];$('#still').src='data:image/jpeg;base64,'+pack.images[s];$('#still').alt=t;$('#stilltext').textContent=d;all('#gbuttons button').forEach((el,k)=>on(el,k===j))}
stills.forEach((s,j)=>{let b=document.createElement('button');b.textContent=s[1];b.onclick=()=>showImage(j);$('#gbuttons').appendChild(b)});
$('#galleryB').onclick=()=>{showImage({swing:wide?10:9,court:0,entry:side==1?3:7,road:6,rugs:east?1:2,land:8,roof:8}[key]||0);show('#gallery')};
const paintSplit=()=>{let t=$('#divider').value+'%';$('#clip').style.clipPath='inset(0 0 0 '+t+')';$('#divLine').style.left=t};
$('#divider').oninput=paintSplit;
function comparison(id='snap'){
 let isFrame=id==='swingTab',map=id==='map',close=id==='door',west=id==='westTab';
 const url='data:image/jpeg;base64,';
 const one=$('#photo1'),two=$('#plate2');
 let a=isFrame?pack.poles['477']:west?pack.westphoto:close?pack.closeup:map?pack.ortho:pack.january;
 let b=isFrame?'oct':west?'western':close?'close':'match';
 one.src=url+a;two.src=map?(pack.top?url+pack.top:plate()):url+pack.images[b];
 one.alt=map?'2005 orthophoto by Maa- ja Ruumiamet':'KÜ Kunda Mäe 20 · '+(isFrame?'Rear lawn 3 October 2005':west?'West end 15 February 2007':'Courtyard 31 January 2005');
 two.alt=map?'Top view of the reconstruction':'June reconstruction, approximate camera match';
 $('#cLabel').textContent=isFrame?'3 October 2005':west?'15 February 2007':map?'2005 aerial':'31 January 2005';
 for(let [tab,el] of Object.entries({swingTab:'aboutSwing',snap:'aboutPhoto',westTab:'aboutWest',door:'aboutDoor',map:'aboutMap'})){$('#'+el).hidden=tab!==id;on($('#'+tab),tab===id)}
 $('#plates').style.maxWidth=close?'min(100%,42vh)':map?'100%':'min(100%,89vh)';
 $('#divider').style.maxWidth=$('#plates').style.maxWidth;
 $('#plates').classList.toggle('detail',isFrame&&focus);$('#compareZoom').hidden=!isFrame;
 $('#compareZoom').textContent=focus?'Full scene':'Zoom to frame';
 $('#divider').value=isFrame?(focus?54:79):50;paintSplit()
}
for(let id of ['swingTab','snap','westTab','door','map'])$('#'+id).onclick=()=>comparison(id);
$('#compareZoom').onclick=()=>{focus=!focus;comparison('swingTab')};
$('#compareB').onclick=()=>{comparison(key==='swing'||key==='road'?'swingTab':key==='entry'&&side>0&&idx===3?'door':key==='rugs'&&!east?'westTab':key==='land'?'map':'snap');show('#compare')};
function photo(id){
 let v={473:['The frame is at the far left, next to the leaning tree.','1% 7%'],476:['One pale leg catches the light on the right, beyond the gravel.','92% 18%'],477:['Two A-shaped supports and the top bar stand to the right of the leaning tree.','92% 23%']}[id];
 $('#reference').src='data:image/jpeg;base64,'+pack.poles[id];$('#reference').alt='KÜ Kunda Mäe 20 · photograph 204_0'+id;
 $('#reference').style.transformOrigin=v[1];$('#sourceCaption').textContent=v[0];
 $('#sourceLink').href=$('[data-shot="'+id+'"]').dataset.url;$('#sourceLink').textContent='Original 204_0'+id+' ↗';
 all('[data-shot]').forEach(x=>on(x,+x.dataset.shot===id));
}
for(let el of all('[data-shot]'))el.onclick=()=>photo(+el.dataset.shot);
function originals(){photo(477);show('#archive')}
$('#photoB').onclick=originals;
$('#showOriginals').onclick=()=>{$('#compare').close();originals()};
$('#srcZoom').onclick=()=>{let state=$('#sourceBox').classList.toggle('detail');$('#srcZoom').textContent=state?'Full scene':'Zoom to frame'};
$('#archiveCompare').onclick=()=>{$('#archive').close();comparison('swingTab');show('#compare')};
function swipe(e){let r=$('#plates').getBoundingClientRect();$('#divider').value=Math.min(100,Math.max(0,100*(e.clientX-r.left)/r.width));paintSplit()}
$('#plates').onpointerdown=e=>{e.preventDefault();$('#plates').setPointerCapture(e.pointerId);swipe(e)};
$('#plates').onpointermove=e=>{if($('#plates').hasPointerCapture(e.pointerId))swipe(e)};
function plate(){
 let a=mode;let k=key;key='roof';change('solid');light();
 const c=new T.OrthographicCamera(-58,58,28,-28,.1,220);c.up.set(0,0,-1);c.position.set(0,100,-5);c.lookAt(0,0,-5);
 const size=ren.getSize(new T.Vector2()),ratio=ren.getPixelRatio();ren.setPixelRatio(1);ren.setSize(1740,840,false);ren.render(scene,c);
 const out=ren.domElement.toDataURL('image/jpeg',.92);ren.setPixelRatio(ratio);ren.setSize(size.x,size.y,false);key=k;change(a);light();draw();return out
}
function stepInfo(){
 let d=steps[idx+(side<0?4:0)];return side>0&&$('#ramp').checked?{...d,model_risers:4}:d
}
function stepplot(){
 const d=stepInfo(),n=d.model_risers,top=d.landing_elevation_m,foot=d.foot_elevation_m,delta=top-foot;
 const x=a=>50+(a-6.1)*136, y=h=>223-(h-49.0)*111, t=Math.abs(d.top_edge_z_m);
 let s='<svg viewBox="0 0 580 265" role="img" aria-label="Model section from wall to foot of steps"><g font-size="12" font-family="system-ui" fill="#536763">';
 for(let e of [49,49.5,50,50.5])s+='<text x="7" y="'+(y(e)+4)+'">'+e.toFixed(1)+'</text><path d="M47 '+y(e)+'H557" stroke="#d4d8cf"/>';
 for(let a of [6.5,7,7.5,8,8.5,9,9.5])s+='<text x="'+x(a)+'" y="243" text-anchor="middle">'+(a-6.17).toFixed(2)+'</text>';
 let line='M'+x(6.17)+' '+y(top)+'H'+x(t);
 for(let i=1;i<=n;i++){line+='V'+y(top-delta*i/n);if(i<n)line+='H'+x(t+i*d.tread_depth_m)}
 line+='H'+x(9.80);
 s+='<path d="'+line+'V223H'+x(6.17)+'Z" fill="#d2e6df"/><path d="'+line+'" stroke="#144f49" fill="none" stroke-width="2.8"/>';
 let diff=[];
 if(side<0)for(let yy of [2019,2021])for(let [z,h] of profiles[yy+'_'+(idx+1)]){
  s+='<circle cx="'+x(z)+'" cy="'+y(h)+'" r="2.35" fill="'+(yy===2019?'#cc682e':'#2474a2')+'" opacity=".74"/>';
  diff.push(Math.abs(h-top+Math.min(n,Math.max(0,Math.ceil((z-t)/d.tread_depth_m)))*delta/n))
 }
 s+='<text x="291" y="262" text-anchor="middle">Distance out from the wall (m)</text><text x="52" y="25">Elevation (m)</text></g></svg>';
 diff.sort((a,b)=>a-b);
 $('#chart').innerHTML='<h2>'+(side>0?'Courtyard':'Road')+' entrance '+(idx+1)+'</h2><p>From the landing to the path, the model drops <b>'+Math.round(delta*100)+' cm</b> in <b>'+n+' risers</b> of about '+(delta*100/n).toFixed(1)+' cm each.</p>'+s+'<p class="hint"><b style="color:#165e56">━ Model</b>'+(side<0?' &nbsp; <b style="color:#b65424">● 2019</b> &nbsp; <b style="color:#2474a2">● 2021</b>':'')+'</p><div class="keyline"><span>Landing</span><strong>'+top.toFixed(2)+' m</strong></div><div class="keyline"><span>Foot of stairs</span><strong>'+foot.toFixed(2)+' m</strong></div><div class="keyline"><span>Model width</span><strong>'+d.stair_width_m.toFixed(2)+' m</strong></div>'+(side<0?'<p>'+diff.length+' later laser points within 53 cm of the stair centreline. The median vertical difference from this fitted profile is about '+Math.round(diff[Math.floor(diff.length/2)]*100)+' cm. The points help estimate the slope but cannot resolve every tread.</p>':'<p>The January 2005 close-up shows three faces at the eastern entrance. Snow conceals the foot. The model assumes a similar landing level on both sides. Toggle “4 risers” to test a lower rise per step.</p>')+'<div class="note">The number and size of the original 2005 steps are unverified. These dimensions are for visual reconstruction.</div>';
 show('#profile')
}
$('#plotB').onclick=stepplot;
function desc(){
 let d=stepInfo(),a={
  swing:[wide?'The rear lawn':'Rear swing frame',wide?'Beyond the parking strip, towards the east end.':'About 2.8 m across · 2.4 m high · Seen in October 2005.'],
  court:['Facing Mäe 16','Courtyard in June 2005 · Compare with the January photo.'],
  rugs:[east?'East rug-beating frame':'West rug-beating frame',east?'Visible in the January photo. Position estimated from two views.':'Approximate position from the 2007 view and later scans.'],
  road:['Road side','Lower ground exposes the basement windows.'],
  land:['Surrounding terrain','116 × 56 m · True vertical scale. The ground falls away to the northeast.'],
  roof:['Low-slope roof','22 rooftop features placed from survey data. Their construction is approximate.'],
  entry:[(side>0?'Courtyard':'Road')+' entrance '+(idx+1),d.model_risers+' estimated risers · '+Math.round((d.landing_elevation_m-d.foot_elevation_m)*100)+' cm total rise'+(side>0?' · Photo-based':' · Laser profile')]
 }[key];
 if(mode==='scan'){a[1]=key==='entry'&&side>0?'This side was largely hidden from the scanner.':'Sampled laser points from later surveys.'}
 if(mode==='both'){a[1]=key==='entry'&&side>0?'Sparse returns here. This side relies on photos.':'Later survey points over the reconstructed surface.'}
 if(key==='swing'&&mode!=='solid')a[1]='27 later laser returns near the frame · 16 in 2019, 11 in 2021.';
 $('#cap').textContent=a[0];$('#desc').textContent=a[1];
}
function draw(){
 if(!usable)return;
 let e=cam.position.clone().sub(controls.target);
 let theta=(Math.atan2(e.x,e.z)+.244)*180/Math.PI;
 $('#needle').setAttribute('transform','rotate('+theta+')');
 $('#north').setAttribute('x',21.5*Math.sin(theta*Math.PI/180));$('#north').setAttribute('y',3.9-21.5*Math.cos(theta*Math.PI/180));
 ren.render(scene,cam)
}
let scheduled=0;
function ask(){if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;draw()})}
function light(){
 const close=key==='entry'||(key==='swing'&&!wide),back=key==='road'||key==='swing'||(close&&side<0);
 const t=close&&key==='swing'?V(21.72,1.05,-27.57):close?V(stepInfo().bay_centre_x_m,2,side*6.4):V(0,4,-3);
 sun.target.position.copy(t);sun.target.updateMatrixWorld();
 sun.position.copy(t).add(back?V(-49,39,-31):V(-38,56,39));
 const span=close?14:64;let c=sun.shadow.camera;
 Object.assign(c,{left:-span,right:span,top:span,bottom:-span,near:.2,far:184});c.updateProjectionMatrix();sun.shadow.normalBias=close?.013:.049;sun.shadow.bias=close?-.000064:-.000135;
 sun.shadow.needsUpdate=true;ren.shadowMap.needsUpdate=true;
}
function change(m){
 mode=m;desc();all('[data-layer]').forEach(b=>on(b,m===b.dataset.layer));
 view.classList.toggle('dark',m==='scan');$('#scanKey').hidden=m==='solid';
 if(!usable)return;
 model.visible=m!=='scan';cloud.visible=m!=='solid';
 for(let p of cloud.children){
  if(p.userData.swing){p.visible=key==='swing'||key==='road'||m==='scan';p.material.size=key==='swing'?(wide?5:7):3;continue}
  p.visible=!(key==='swing'&&!wide&&m==='both');p.material.size=m==='scan'?2.15:2.7;p.material.opacity=m==='scan'?.91:.94}
 for(let o of model.children){if(['Planting','Cars','Cars_rear','Street_furniture','Meadow'].includes(o.name))o.visible=(m==='solid'&&key!=='land')||(key==='land'&&o.name==='Meadow'&&m==='solid');if(o.name==='Cut_earth')o.visible=m!=='scan'}
 for(let o of model.children){
  if(o.name.startsWith('Four_'))o.visible=$('#ramp').checked;
  if(o.name.startsWith('South_'))o.visible=!$('#ramp').checked;
  if(o.name==='Drying_lines')o.visible=$('#lines').checked;
 }
 light();ask()
}
function adjust(move=true){
 if(!usable)return;
 let w=view.clientWidth,h=view.clientHeight;if(!w||!h)return;
 cam.aspect=w/h;cam.fov=39;cam.updateProjectionMatrix();
 ren.setSize(w,h,false);
 if(move)cameraPose();else ask()
}
function cameraPose(){
 const d=stepInfo(),u=d.bay_centre_x_m,sgn=u<0?-1:1,at=cam.aspect,portrait=at<1.04;
 let views={
 swing:wide?(portrait?[[41,12,-42],[20,4.2,-17],.9]:[[41.55,9.3,-43.64],[15.96,4.1,-13.6],1.54]):[[27.54,1.32,-30.64],[21.72,1.12,-27.55],1.02],
 court:portrait?[[58,12.7,30],[15.4,7.3,1.2],.80]:[[50,11.8,53],[7.2,7.4,0],1.61],
 rugs:east?[[36.44,2.18,20.96],[30.29,2.615,12.76],1.13]:[[-30.97,2.20,22.2],[-24.68,2.56,14.74],1.13],
 road:portrait?[[69,18,-34],[12.6,6,-1],1.12]:[[53,17,-58],[8,6.7,0],1.74],
 entry:side>0?[[u+sgn*3.1,2.39,14.66],[u,2.42,7.21],1.03]:[[u+sgn*4.33,2.10,-16.46],[u-sgn*.27,2.11,-7.42],1.05],
 land:portrait?[[51,86,-106],[0,2,-5],1.35]:[[80,57,-99],[2,1.3,-4],1.72],
 roof:portrait?[[-60,83,20],[0,10,0],1.08]:[[-11,84,28],[0,13,0],1.74]};
 let [p,t,r]=views[key];
 controls.target.set(...t);let stretch=Math.max(1,r/at);
 if(key==='swing'&&!wide){
  stretch=1;
  if(at<1.1){p=[27.66,1.55,-30.77];t=[21.72,1.29,-27.5];controls.target.set(...t)}
  cam.fov=Math.max(36,2*Math.atan(5.1/(13.42*at))*180/Math.PI);cam.updateProjectionMatrix()
 }
 if(key==='entry'&&at<1.04){
  stretch=1;
  if(side>0){t=[u,2.4,7.3];p=[u+sgn*(idx===3?-1.57:1.55),2.40,14.54];controls.target.set(...t);cam.fov=Math.max(39,2*Math.atan(4.52/(14.7*at))*180/Math.PI)}
  else{t=[u-.511*sgn,2.35,-7.77];p=[u+sgn*3.18,2.4,-15.58];controls.target.set(...t);cam.fov=Math.max(39,2*Math.atan(4.8/(16*at))*180/Math.PI)}
 }
 if(key==='rugs'&&at<1.04){
  const u=east?31.52:-25.28,z=east?15.29:18.115;
  t=[u,2.12,z];p=[u+(east?5.4:-6.85),2.64,z+(east?6.48:4.64)];
  controls.target.set(...t);stretch=1;cam.fov=Math.max(39,2*Math.atan(5.47/(16.6*at))*180/Math.PI)
 }
 cam.position.copy(V(...p).sub(controls.target).multiplyScalar(stretch).add(controls.target));
 cam.near=.045;cam.far=800;cam.updateProjectionMatrix();controls.maxDistance=495;controls.update();light();draw()
}
function preset(k){
 key=k;$('#swingbar').hidden=k!=='swing';on($('#near'),!wide);on($('#far'),wide);$('#entry').hidden=k!=='entry';$('#rampWrap').hidden=side<0;$('#rugbar').hidden=k!=='rugs';on($('#east'),east);on($('#west'),!east);all('[data-view]').forEach(b=>on(b,b.dataset.view===k));all('[data-side]').forEach(b=>on(b,+b.dataset.side===side));all('[data-index]').forEach(b=>on(b,+b.dataset.index===idx));change(mode);adjust(true)
}
for(let el of all('[data-view]'))el.onclick=()=>preset(el.dataset.view);
for(let el of all('[data-layer]'))el.onclick=()=>change(el.dataset.layer);
for(let el of all('[data-side]'))el.onclick=()=>{side=+el.dataset.side;preset('entry')};
for(let el of all('[data-index]'))el.onclick=()=>{idx=+el.dataset.index;preset('entry')};
$('#near').onclick=()=>{wide=false;preset('swing')};$('#far').onclick=()=>{wide=true;preset('swing')};
$('#ramp').onchange=$('#lines').onchange=()=>change(mode);
$('#east').onclick=()=>{east=true;preset('rugs')};$('#west').onclick=()=>{east=false;preset('rugs')};
function zoom(s){if(!usable)return;cam.position.sub(controls.target).multiplyScalar(s).add(controls.target);controls.update();ask()}
$('#plus').onclick=()=>zoom(.75);$('#minus').onclick=()=>zoom(1.33);$('#reset').onclick=()=>preset(key);
async function boot(){
 ren=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 view.prepend(ren.domElement);ren.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
 ren.outputColorSpace=T.SRGBColorSpace;ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.shadowMap.autoUpdate=false;
 scene=new T.Scene();cam=new T.PerspectiveCamera(39,1,.045,800);controls=new OrbitControls(cam,ren.domElement);
 controls.enableDamping=false;controls.minDistance=.72;controls.maxPolarAngle=Math.PI*.512;controls.minPolarAngle=.007;controls.screenSpacePanning=true;controls.zoomSpeed=1;controls.addEventListener('change',ask);
 hemi=new T.HemisphereLight(0xfffcf4,0xe2dbcf,1.91);scene.add(hemi);
 sun=new T.DirectionalLight(0xfff5dd,2.03);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun,sun.target);
 const raw=b64(pack.mesh);
 const body=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 let gltf=await new GLTFLoader().parseAsync(body,'');model=gltf.scene;scene.add(model);

 model.traverse(o=>{if(!o.isMesh)return;o.castShadow=!['Grass','Ground','Fine'].includes(o.material.name);o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());});
 cloud=new T.Group();
 for(let yr of [2019,2021]){
  let v=new Int16Array(b64(pack['las'+yr])),xyz=new Float32Array(v.length);
  for(let i=0;i<v.length;i++)xyz[i]=v[i]*.002;
  let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(xyz,3));
  let p=new T.Points(g,new T.PointsMaterial({color:yr===2019?0xffa143:0x50e8fa,size:2.1,transparent:true,opacity:.93,sizeAttenuation:false,depthWrite:false,depthTest:true}));
  p.renderOrder=10;cloud.add(p)
  const sub=new T.BufferGeometry();sub.setAttribute('position',new T.Float32BufferAttribute(pack.swingPoints[yr].flat(),3));
  const dots=new T.Points(sub,new T.PointsMaterial({color:yr===2019?0xff912e:0x42dffe,size:7,transparent:true,opacity:1,sizeAttenuation:false,depthTest:false,depthWrite:false}));
  dots.userData.swing=true;dots.renderOrder=20;cloud.add(dots)
 }
 scene.add(cloud);usable=true;window.addEventListener('resize',()=>adjust(true));preset(key);$('#load').remove();
 window.ready=true;
 if(location.hash==='#capture'){
  window.plate=plate;window.visibleParts=()=>model.children.filter(o=>o.visible).map(o=>o.name);
  window.shot=(a,t,back,fov)=>{
   if(!scene.background){const c=document.createElement('canvas');c.width=2;c.height=512;let ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512);g.addColorStop(0,'#a6c5dc');g.addColorStop(.51,'#e1e9e9');g.addColorStop(1,'#e5e6db');ctx.fillStyle=g;ctx.fillRect(0,0,2,512);scene.background=new T.CanvasTexture(c);scene.background.colorSpace=T.SRGBColorSpace}
   cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(...a);controls.target.set(...t);cam.lookAt(controls.target);if(key!==(back?'road':'court')){key=back?'road':'court';light()}ren.render(scene,cam);return ren.domElement.toDataURL('image/jpeg',.935).split(',')[1]};
 }
}
boot().catch(err=>{
 console.error(err);window.bootError=String(err);$('#load').innerHTML='<h2>Rendered views</h2><p style="padding:0 24px;text-align:center">This browser could not load 3D.<br>Open the downloaded HTML in Chrome or Safari.</p><button class="on">Browse rendered views</button>';
 $('#load button').onclick=$('#galleryB').onclick;
 $('#map').disabled=!pack.top;
});
