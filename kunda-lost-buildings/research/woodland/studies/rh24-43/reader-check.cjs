const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert')
const html=fs.readFileSync(__dirname+'/Kunda-1944.html','utf8')
const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(t=>t[1]).join('\n')
const ctx={measureText(){return {width:23}}}
for(const k of ['setTransform','restore','save','beginPath','rect','clip','drawImage','lineTo','moveTo','fill','stroke','strokeText','fillText','fillRect','arc'])ctx[k]=(...a)=>{if(a.some(n=>typeof n==='number'&&!Number.isFinite(n))) throw Error(k)}
const elems={}
const dom={getElementById(i){return elems[i]??={checked:i==='pins',value:i==='slider'?50:'',children:[],textContent:'',getContext(){return ctx},append(e){this.children.push(e)},add(e){this.children.push(e)},getBoundingClientRect(){return {width:348,height:316}}}},createElement(){return {setAttribute(k,v){this[k]=v}}}}
for(const id of html.matchAll(/id="([a-zA-Z0-9]+)"/g)){const x=dom.getElementById(id[1]);x.setAttribute=(k,v)=>x[k]=v}
const context={console,window:{devicePixelRatio:2,addEventListener(){}},document:dom,Option:class{},Image:class{naturalWidth=1440}}
vm.runInNewContext(script,context)
assert.equal(elems.buttons.children.length,16)
assert.equal(elems.left.children.length,9)
assert.equal(elems.right.children.length,9)
for(const name of ['left','right'])for(const i of [32,71,85,87,92,94,202,2019,2021]){
 elems[name].value=String(i);elems[name].onchange()
 for(const b of elems.buttons.children){
  b.onclick()
  assert.equal(elems.selected.textContent,b.textContent)
  assert.ok(!elems.metrics.innerHTML.includes('NaN'))
 }
}
for(const id of ['line','reserve','pins']){elems[id].checked=true;elems[id].oninput()}
for(const m of ['far','group','near','mid','compare']){
 elems[m].onclick()
 for(const v of [0,50,100]){elems.slider.value=v;elems.slider.oninput()}
}
elems.view.onclick({offsetX:100,offsetY:100})
assert.equal(elems.left.value,'85')
assert.equal(elems.right.value,'2021')
console.log('Reader script executed with all 16 pits, 9 layers, scales, traces and slider positions on a mock canvas')
