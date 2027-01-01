"use strict";
const $=k=>document.getElementById(k);
const all=Object.keys(sites), names={s:'South',n:'North',a:'Both groups'};
const group=k=>k.startsWith('N')?'n':'s';
const keys=g=>all.filter(k=>g==='a'||group(k)===g);
const coords=k=>sites[k].xy;
let area='s',active='A',show=true,short=false,ref=null,chosen='2021',notes={},memory=true;
const box=L.latLngBounds([0,0],[900,800]);
const map=L.map('map',{crs:L.CRS.Simple,minZoom:-2.7,maxZoom:4.7,trackResize:false,zoomSnap:.05,zoomDelta:.75,wheelPxPerZoomLevel:115,zoomControl:false,attributionControl:false,keyboard:true,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false});
let limiting=false;
map.on('moveend',()=>{
 if(!limiting){
  limiting=true;
  map.panInsideBounds(box,{animate:false});
  limiting=false;
 }
});
map.setView([180,655],0);
const initial=L.imageOverlay(layers['2021'],box,{alt:'2021 classified ground relief'}).addTo(map);
const boundary=L.polygon(parcel,{color:'#ad481e',weight:2,fillColor:'#f68841',fillOpacity:.22,interactive:false}).addTo(map);
const labels=L.layerGroup().addTo(map),strips=L.layerGroup().addTo(map);
const layerWords={'1931':'1930–31'};
function layer(){
  chosen=$('layer').value;
  if(ref) {ref.remove();ref=null}
  $('fader').hidden=chosen==='2021';
  $('year').textContent=layerWords[chosen]||chosen;
  $('blend').value=100;
  if(chosen!=='2021')ref=L.imageOverlay(layers[chosen],box,{zIndex:2}).addTo(map);
  legend();
  requestAnimationFrame(()=>{map.invalidateSize();if(map.getZoom()<1.55)fit()});
}
function legend(){
  const south=area!=='n';
  $('key').dataset.mode=south?'s':'n';
  $('mapsay').textContent=south?'Orange marks private land at G. Skip it if access is unclear.':(short?'Blue lines mark nine narrow cuts. Their use is unknown.':'Toggle the nine narrow cuts. Keep clear of the pit edges.');
  if(Number(chosen)<1990) $('mapsay').textContent= south?'Old map alignment is approximate. Orange marks private land at G.':'Old map alignment is approximate. Check tracks against relief.';
}
function draw(){
  labels.clearLayers();strips.clearLayers();
  const scale=map.getZoomScale(map.getZoom(),0);
  const close=scale>3.1,tight=scale<1.8;
  const keysToShow=Object.keys(sites);
  if(show&&scale<.87){
    for(const g of ['s','n']){
      const centre=L.latLngBounds(keys(g).map(coords)).getCenter();
      const html='<div class="cluster '+g+'">'+names[g]+' · '+keys(g).length+'</div>';
      L.marker(centre,{icon:L.divIcon({className:'tag',html,iconSize:[95,36],iconAnchor:[43,18]}),title:'Show '+names[g]}).addTo(labels).on('click',()=>setArea(g));
    }
  } else if(show){
    for(const k of keysToShow){
      const size=tight?28:34,r=size/2;
      const isSel=k===active&&area!=='a';
      const cls='marker '+(k==='G'?'g':group(k))+(isSel?' selected':'')+(tight?' tight':'');
      const angles={A:-8,B:-122,C:178,D:147,E:12,F:-24,G:189,N1:5,N2:188,N3:-130,N4:55,N5:175,N6:156,N7:154,N8:-68,N9:191};
      const dim=map.getSize();
      if(scale<1.8){
        angles.A=-109;angles.B=163;angles.D=125;
        if(scale<1.15){angles.B=163;angles.N8=5;angles.N7=142;angles.N2=-28;}
        if(dim.x<357 && scale<1.15){angles.N8=-12;angles.N7=158;angles.D=122;}
      }
      const angle=angles[k]*Math.PI/180;
      const gap=close?Math.min(83,26+scale*2.9):(tight?23:32);
      const dx=Math.round(Math.cos(angle)*gap),dy=Math.round(Math.sin(angle)*gap);
      const x=r-dx,y=r-dy;
      const vector='<svg width="'+size+'" height="'+size+'" aria-hidden="true"><path d="M'+r+','+r+'L'+x+','+y+'" stroke="#12393d" stroke-width="3"/><path d="M'+r+','+r+'L'+x+','+y+'" stroke="#fffde6" stroke-width="1.4"/><circle cx="'+x+'" cy="'+y+'" r="2" fill="#0c302e" stroke="#fff" stroke-width="1.2"/></svg>';
      const icon=L.divIcon({className:'tag',html:'<div class="'+cls+'">'+vector+k+'</div>',iconSize:[size,size],iconAnchor:[x,y]});
      L.marker(coords(k),{icon,title:k+' · '+sites[k].desc[0],alt:k,zIndexOffset:isSel?500:0}).addTo(labels).on('click',()=>select(k,'map'));
    }
  }
  if(short){
    for(const {xy,size,angle} of slots){
      const a=angle*Math.PI/180;
      const ends=[-1,1].map(t=>[xy[0]+t*size/2*Math.cos(a),xy[1]+t*size/2*Math.sin(a)]);
      for(const [w,c] of [[5,'#fff'],[3,'#334ca0']])L.polyline(ends,{weight:w,color:c,interactive:false}).addTo(strips);
    }
  }
  const len=[.5,1,2,5,10,20,25,50,100,200,250,500].filter(d=>d*scale<=86).pop()||.5;
  $('bar').style.width=(len*scale)+'px';$('metres').textContent=len+' m';
  $('plus').disabled=map.getZoom()>=map.getMaxZoom()-.01;
  $('minus').disabled=map.getZoom()<=map.getMinZoom()+.01;
}
function fit(g=area){
  map.invalidateSize({animate:false,pan:false});
  const dim=map.getSize();
  const t=dim.y<245?53:61,b=dim.y<245?29:41;
  const extent=L.latLngBounds(keys(g).map(coords));
  const c=extent.getCenter(),height=extent.getNorth()-extent.getSouth(),width=extent.getEast()-extent.getWest();
  const spacing=Math.min((dim.x-124)/width,(dim.y-t-b)/height);
  const target=Math.min(2.55,Math.max(g==='a'?-2.65:-.16,Math.floor(Math.log2(spacing)*20)/20));
  const sc=2**target;
  c.lat+=(t-b)/2/sc;
  c.lng+=6/sc;
  map.setView(c,target,{animate:false,reset:true});
  draw();
}
function setArea(g){
  area=g;
  if(g!=='a'&&group(active)!==g)active=keys(g)[0];
  if(area==='s')short=false;
  head();fit();render();
}
function head(){
  document.querySelectorAll('[data-area]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.area===area)));
  $('viewer').dataset.area=area;$('cuts').hidden=area==='s';
  $('cuts').textContent=short?'Hide slots':'Show slots';
  $('cuts').setAttribute('aria-pressed',String(short));
  $('pins').textContent=show?'Hide pins':'Show pins';
  $('pins').setAttribute('aria-pressed',String(show));legend();
}
function select(k,how){
  const was=area;
  active=k;area=group(k);
  if(area==='s')short=false;
  head();render();
  if(how==='pick'||was!==area||map.getZoom()<0.01){
    if(was!==area||map.getZoom()<.01)fit();
    const p=map.latLngToContainerPoint(coords(active)),size=map.getSize();
    if(p.x<31||p.x>size.x-52||p.y<65||p.y>size.y-33||map.getZoom()>1.9)map.panTo(coords(active),{animate:false});
  }
  draw();
  const aside=document.querySelector('aside');
  if(aside.scrollHeight>aside.clientHeight)aside.scrollTop=0;
}
const fmt=val=>val.toFixed(1),dims=v=>fmt(v[0])+' × '+fmt(v[1])+' m';
function render(){
  const d=sites[active];
  const picker=$('picker');picker.replaceChildren();
  for(const k of keys(area)){
    const btn=document.createElement('button');btn.textContent=k;btn.dataset.k=k;
    btn.setAttribute('aria-pressed',String(k===active));
    btn.title=sites[k].desc[0];btn.onclick=()=>select(k,'pick');picker.appendChild(btn);
    if(k===active&&btn.offsetLeft+btn.offsetWidth>picker.clientWidth)requestAnimationFrame(()=>{
      if(btn.parentElement===picker)picker.scrollLeft=btn.getBoundingClientRect().left-picker.getBoundingClientRect().left+picker.scrollLeft-picker.clientWidth/2+btn.offsetWidth/2
    });
  }
  $('loc').textContent=names[group(active)]+'  /  '+(active==='G'?'Private parcel':'Unknown use');
  $('loc').style.color=active==='G'?'var(--rust)':'var(--teal)';
  $('name').textContent=active+' · '+d.desc[0];
  $('question').textContent=d.desc[1];$('why').textContent=d.desc[2];
  $('open').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.coords.replace(' ',''));
  $('coords').textContent=d.coords;
  $('cut').textContent=dims(d.cut);$('depth').textContent=fmt(d.cut[2])+' m';$('bed').textContent=dims(d.bed);
  $('thumb').src=d.image;$('thumb').alt=active+' plotted in 2021 · north up';
  $('copy').textContent='Copy';
  refreshCount();
}
function openDetail(){
  const d=sites[active];
  $('detailtitle').textContent=active+' · April 2021';
  $('bigimg').src=d.image;
  const dir=['N','NE','E','SE','S','SW','W','NW'][Math.round((d.angle||0)/45)%8];
  $('rim').textContent=active==='G'?'The long axis runs approximately east to west. Its proportions differ from all the other hollows.':(active==='N2'?'Two bank lows compete here, north and south. Small changes in slope change the result.':'The lowest part of the bank is roughly '+dir+' of the floor centre ('+d.angle+'° from grid north). It may be a gap, erosion or a later disturbance.');
  $('detail').showModal();
}
const noteKey='Kunda.fieldnotes.v1';
try {notes=JSON.parse(localStorage.getItem(noteKey)||'{}')||{};if(typeof notes!=='object'||Array.isArray(notes))notes={};}catch(e){memory=false}
const has=k=>typeof notes[k]?.text==='string'&&notes[k].text.trim().length>0;
for(const k of all)$('which').add(new Option(k+' · '+sites[k].desc[0],k));
function refreshCount(){
  const count=all.filter(has).length;
  $('count').textContent=count?' ('+count+')':'';
  $('write').textContent=has(active)?'Edit note':'Add note';
  for(const el of $('picker').children)el.classList.toggle('written',has(el.dataset.k));
  $('clip').disabled=$('save').disabled=!count;
}
function showNotes(){
  $('which').value=active;changeNote();$('journal').showModal();
}
function changeNote(){
  const k=$('which').value;
  $('entry').value=notes[k]?.text||'';$('ask').textContent=sites[k].desc[1];
  $('saved').textContent=memory?'Export to keep a separate copy.':'Temporary notes only. Export before closing.';
  $('backup').hidden=true;$('clip').textContent='Copy notes';
}
function record(){
  const k=$('which').value;
  notes[k]={text:$('entry').value,when:new Date().toISOString()};
  try{localStorage.setItem(noteKey,JSON.stringify(notes));memory=true}catch(e){memory=false}
  $('saved').textContent=memory?'Saved in this browser. Export before closing.':'Kept only in this open tab. Export before closing.';
  $('backup').hidden=true;$('clip').textContent='Copy notes';refreshCount();
}
function report(){
  return ['Kunda woodland observations','Approximate centres • WGS 84','Last edits in UTC','',...all.filter(has).map(k=>k+'   '+sites[k].coords+'   '+notes[k].when+'\n'+notes[k].text.trim()+'\n')].join('\n')
}
async function clip(text,el,fail){
  try{await navigator.clipboard.writeText(text);el.textContent='Copied'}catch(e){fail()}
}
$('save').onclick=()=>{
  const text=report(),link=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  link.href=url;link.download='Kunda-field-notes-'+new Date().toISOString().slice(0,10)+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
  $('saved').textContent='If there is no download, use Copy notes.';
};
$('clip').onclick=()=>clip(report(),$('clip'),()=>{$('backup').hidden=false;$('textout').value=report();$('textout').select()});
$('copy').onclick=()=>clip(sites[active].coords,$('copy'),()=>{
 const r=document.createRange(),s=window.getSelection();r.selectNodeContents($('coords'));s.removeAllRanges();s.addRange(r);$('copy').textContent='Selected'
});
$('entry').oninput=record;$('which').onchange=changeNote;
$('notes').onclick=$('write').onclick=showNotes;
$('expand').onclick=openDetail;$('safety').onclick=()=>$('guide').showModal();
document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
document.querySelectorAll('[data-area]').forEach(el=>el.onclick=()=>setArea(el.dataset.area));
$('plus').onclick=()=>map.zoomIn();$('minus').onclick=()=>map.zoomOut();
$('pins').onclick=()=>{show=!show;head();draw()};
$('cuts').onclick=()=>{short=!short;head();draw()};
$('layer').onchange=layer;
$('blend').oninput=()=>{if(ref)ref.setOpacity(Number($('blend').value)/100)};
$('fit').onclick=()=>fit();
$('focus').onclick=()=>{
  area=group(active);head();render();map.setView(coords(active),Math.min(3.55,Math.log2(Math.min(map.getSize().x,map.getSize().y)/31)),{animate:false});
  draw();$('viewer').scrollIntoView({block:'start'})
};
map.on('zoomend',draw);
let timer=0;window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{map.invalidateSize({animate:false});if(map.getZoom()<2.6)fit();else draw()},130)});
setArea('s');
