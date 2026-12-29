import { adjustment, earliest, latest, step } from './output-clock.ts'
import { button, byId, hideDialog, icon, savePref, showDialog } from './interface.ts'
import type { Sound } from './sound.ts'

export const syncLabel=(v:number)=>v===0?'Auto':Math.abs(v)+' ms '+(v>0?'later':'earlier')

/** A local listening test. Nothing is recorded. Keep the candidate setting
 * separate from the active game clock until the player chooses Save. */
export function syncPanel(sound:Sound,reduced:boolean) {
  showDialog('sync','Audio sync',
    '<p class="sync-lead">Play the ticks. The sun should light up as you hear each one.</p>'+
    '<div id="sync-view" aria-hidden="true">'+
      '<svg viewBox="0 0 400 130" preserveAspectRatio="none">'+
        '<path fill="#292450" d="M0 25 43 57 53 53 80 68 101 62 119 74 145 77H257L275 69 297 73 343 46 356 55 400 23V98H0Z"/>'+
        '<path fill="#141638" d="M0 39 34 68 50 66 64 76 81 70 103 79H295L337 69 346 71 366 60 372 63 400 34V98H0Z"/>'+
        '<path fill="#090f2b" d="M0 75 54 80 120 79H283L322 82 390 71 400 73V130H0Z"/>'+
        '<path stroke="#b481ca" stroke-width="1" opacity=".6" d="M104 80H296 M150 86H253 M166 92H217 M200 97H243 M153 103H204 M172 108H220 M190 118H259"/>'+
        '<path fill="none" stroke="#7999d8" opacity=".25" d="M0 105Q60 90 132 108T280 109T420 92 M0 110Q60 95 132 113T280 114T420 97 M0 115Q60 100 132 118T280 119T420 102"/>'+
        '<path stroke="#fff" stroke-width="2.2" stroke-linecap="round" d="M70 18h.1 M144 37h.1 M311 26h.1 M249 18h.1 M117 27h.1 M298 48h.1"/>'+
      '</svg>'+
      '<div class="sync-orbit"><i></i><i></i><b></b></div></div>'+
    '<button id="sync-test" class="secondary" type="button">'+icon('play')+'Play ticks</button>'+
    '<p class="sync-copy" id="sync-status" role="status">If you hear the tick after the light, move the picture later. If you hear it first, move it earlier.</p>'+
    '<div class="sync-line"><label for="sync-range">Picture timing</label><output id="sync-value" for="sync-range"></output></div>'+
    '<input aria-describedby="sync-status" id="sync-range" type="range" min="'+earliest+'" max="'+latest+'" step="'+step+'">'+
    '<div class="sync-actions"><button type="button" id="sync-less">−5 ms</button>'+
      '<button type="button" id="sync-zero">Reset to auto</button>'+
      '<button type="button" id="sync-more">+5 ms</button></div>'+
    '<button id="sync-save" type="button" class="primary">'+icon('check')+'Save timing</button>')
  const controller=new AbortController()
  const listen=button('sync-test'),view=byId('sync-view')
  const orbit=view.querySelector<HTMLElement>('.sync-orbit')!
  const readout=byId('sync-value'),range=byId<HTMLInputElement>('sync-range')
  const status=byId('sync-status'),guide=status.textContent
  const less=button('sync-less'),more=button('sync-more')
  let ms=sound.syncMs,ticks:ReturnType<Sound['testClicks']>|undefined
  let pending=0,frame=0,last=-1
  const set=(v:number)=>{
    ms=adjustment(v)
    range.value=String(ms)
    range.setAttribute('aria-valuetext',syncLabel(ms))
    readout.textContent=syncLabel(ms)
    less.disabled=ms===earliest
    more.disabled=ms===latest
  }
  function stop(){
    ++pending
    cancelAnimationFrame(frame)
    ticks?.stop()
    ticks=undefined
    last=-1
    view.classList.remove('running','lit')
    view.removeAttribute('data-tick')
    orbit.style.removeProperty('--distance')
    listen.innerHTML=icon('play')+'Play ticks'
    listen.disabled=false
  }
  function draw(){
    if(!ticks)return
    const {index,phase,active,done}=ticks.read(ms)
    if(done){stop();return}
    if(active && last!==index){
      view.dataset.tick=String(index)
      last=index
    }
    view.classList.toggle('lit',active && phase<.115)
    if(!reduced)orbit.style.setProperty('--distance',(Math.abs(Math.sin(Math.PI*phase))*47).toFixed(2)+'%')
    frame=requestAnimationFrame(draw)
  }
  listen.onclick=async()=>{
    if(ticks){stop();return}
    const token=++pending
    listen.disabled=true
    listen.textContent='Starting…'
    try {
      await sound.ready()
      if(token!==pending||controller.signal.aborted)return
      if(document.hidden){stop();return}
      ticks=sound.testClicks()
      listen.disabled=false
      listen.innerHTML=icon('pause')+'Stop ticks'
      status.textContent=guide
      view.classList.add('running')
      draw()
    } catch {
      if(token!==pending)return
      stop()
      status.textContent='Couldn’t start the sound. Check your audio output and try again.'
    }
  }
  range.oninput=()=>set(range.valueAsNumber)
  less.onclick=()=>set(ms-step)
  more.onclick=()=>set(ms+step)
  button('sync-zero').onclick=()=>set(0)
  button('sync-save').onclick=()=>{
    sound.syncMs=ms
    savePref('syncMs',String(ms))
    hideDialog()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal:controller.signal})
  window.addEventListener('pagehide',stop,{signal:controller.signal})
  byId('dialog').addEventListener('dismiss',()=>{controller.abort();stop()},{once:true})
  set(ms)
}
