// The page's side of the beat pad. Blood keeps the music, draws the controls and makes the sound.
// This script does what a browser only lets JavaScript do: taps, the mic, the speakers and files.
{
  const $ = id => document.getElementById(id)
  const parts = ['transport', 'pads', 'pattern', 'sound', 'loops'].map($)
  const drawn = parts.map(() => '')
  const text = new TextDecoder(), bytes = s => new TextEncoder().encode(s)
  const OP = { hit: 1, live: 2, play: 4, rec: 5, bars: 8, select: 14, arm: 18, tape: 22, tapeEnd: 23, lag: 26, tapeDrop: 27, lamp: 28 }
  const KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4']
  const LOWER = new Set([OP.hit, OP.play, OP.rec, OP.arm, OP.tape, 9])

  let wasm, rig, ctx, node, starting, waiting = []
  let mic, micTimer, state = new Int32Array(12).fill(0), taping = -1
  state[2] = -1

  // ---- drawing

  function draw(skip) {
    parts.forEach((el, i) => {
      if (el === skip) return
      const html = text.decode(rig.make(i))
      if (html === drawn[i]) return
      const was = el.contains(document.activeElement) ? document.activeElement : null
      const find = was && (was.id ? '#' + was.id : ['data-pad', 'data-step', 'data-c', 'data-do'].filter(k => was.hasAttribute(k)).map(k => `[${k}="${was.getAttribute(k)}"]`)[0])
      const at = was ? [...el.querySelectorAll('button')].indexOf(was) : -1
      el.innerHTML = drawn[i] = html
      if (was) (find && el.querySelector(find) || el.querySelectorAll('button')[at])?.focus({ preventScroll: true })
    })
    lamps()
  }

  // What moves with the music, without redrawing anything.
  function lamps() {
    const [tick, playing] = state
    const n = document.querySelector('.lanes')?.style.getPropertyValue('--bars') * 384 || 384
    const line = $('line')
    if (line) {
      line.hidden = !playing || tick < 0
      line.style.setProperty('--p', tick / n)
    }
    const step = playing && tick >= 0 ? Math.floor(tick / 24) : -1
    for (const b of document.querySelectorAll('[data-step]')) b.toggleAttribute('data-now', +b.dataset.step === step)
    for (const b of document.querySelectorAll('[data-pad]')) {
      const live = taping === +b.dataset.pad && !b.classList.contains('note')
      if (b.hasAttribute('data-live') === live) continue
      b.toggleAttribute('data-live', live)
      if (live) b.firstChild.textContent = 'Recording. Tap to stop'
      else drawn[1] = ''
    }
    const take = $('take')
    if (take) take.style.width = state[7] / 10 + '%'
    $('count').textContent = playing && tick < 0 ? Math.ceil(-tick / 96) : ''
    $('meter').style.transform = `scaleX(${Math.min(1, (mic ? state[4] : state[5]) / 1000)})`
    $('meter').dataset.mic = !!mic
  }

  function flash(i) {
    const b = document.querySelector(`[data-pad="${i}"]`)
    if (!b) return
    b.getAnimations().forEach(a => a.cancel())
    b.animate([{ background: '#fff6d6', transform: 'scale(.97)' }, {}], { duration: 220, easing: 'ease-out' })
  }

  let hush
  function say(s) {
    $('say').textContent = s
    clearTimeout(hush)
    if (s) hush = setTimeout(() => $('say').textContent = '', 9000)
  }

  // ---- ops: first to the page's own engine, then to the one that makes the sound

  function send(m) {
    if (node) node.send(m)
    else if (m.op && LOWER.has(m.op[0])) waiting.push(m)
  }
  function op(...o) {
    if (o[0] === OP.bars && [...state.subarray(8)].includes(2)) return say('Let the loop finish first, then change the length.')
    rig.op(...o)
    send({ op: o })
    if (o[0] !== OP.hit) save()
  }

  // ---- sound out

  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return starting }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch {}
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })
    ctx.resume()
    return starting = connect().catch(e => { console.error(e); say('The sound could not start: ' + e.message) })
  }

  async function connect() {
    let made
    if (ctx.audioWorklet) {
      const code = await (await fetch('rig.js')).text()
      const urls = ['rig.js', URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))]
      for (const u of urls) {
        try { await ctx.audioWorklet.addModule(u); made = true; break } catch (e) { console.warn('audio thread:', e) }
      }
    }
    const project = rig.make(100)
    if (made) {
      const w = new AudioWorkletNode(ctx, 'blood-pad', {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2],
        channelCount: 1, channelCountMode: 'explicit', processorOptions: { wasm, project },
      })
      w.port.onmessage = e => heard(e.data)
      w.send = m => w.port.postMessage(m)
      node = w
    } else {
      // Without an audio thread the engine runs on the page, with a bigger buffer.
      const { instance } = await WebAssembly.instantiate(wasm)
      const p = new Player(instance, ctx.sampleRate, project, m => setTimeout(heard, 0, m))
      const s = ctx.createScriptProcessor(1024, 1, 2)
      s.onaudioprocess = e => p.block(mic ? e.inputBuffer.getChannelData(0) : null, e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1))
      s.send = m => p.hear(m)
      node = s
    }
    node.connect(ctx.destination)
    lag()
    waiting.forEach(node.send)
    waiting = []
  }

  function heard(m) {
    if (m.status) {
      const was = state
      state = m.status
      taping = state[2]
      for (let i = 0; i < 16; i++) if (state[6] >> i & 1) flash(i)
      let changed = false
      for (let i = 0; i < 4; i++) if (was[8 + i] !== state[8 + i]) { rig.op(OP.lamp, i, state[8 + i]); changed = true }
      changed ? draw() : lamps()
      if (was[2] >= 0 && state[2] < 0) draw()
    }
    if (m.live) { op(OP.live, ...m.live); draw() }
    if (m.tape) {
      taping = -1
      // The last moment holds the tap that ended the recording.
      const keep = Math.max(0, m.tape.data.length - Math.round(ctx.sampleRate * .07))
      const ok = add({ pad: m.tape.pad, rate: ctx.sampleRate, data: m.tape.data.slice(0, keep), name: bytes('') })
      say(ok ? 'Got it. Tap the pad to play it.' : 'I heard nothing. Check your mic and try again.')
      rest()
    }
    if (m.loop) { rig.loop(m.loop); draw(); save(); say('Loop recorded.'); rest() }
    if (m.dead) {
      console.error('engine stopped', m.dead)
      ctx.close(); ctx = node = null; closeMic()
      rig.op(OP.play, 0)
      state = new Int32Array(12); state[2] = taping = -1
      draw()
      say('The sound engine stopped. Your work is safe. Tap a pad to start it again.')
    }
  }

  function add(sample) {
    if (!rig.sample(sample)) { draw(); return false }
    send({ sample })
    op(OP.select, sample.pad)
    draw()
    return true
  }

  // ---- sound in

  async function openMic() {
    clearTimeout(micTimer)
    if (mic) return true
    await flush() // giving permission can reload the page
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotAllowedError')
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record' } catch {}
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      })
      await start()
      if (!node) { stream.getTracks().forEach(t => t.stop()); return false }
      const source = ctx.createMediaStreamSource(stream)
      source.connect(node)
      mic = { stream, source }
      lag()
      return true
    } catch (e) {
      say(e.name === 'NotFoundError' ? 'No mic found. You can use a sound file instead.'
        : e.name === 'NotAllowedError' ? 'The mic is blocked here. Allow it, or open this page in your normal browser. You can also use a sound file.'
        : 'The mic would not start: ' + (e.message || e.name))
      return false
    }
  }
  function closeMic() {
    if (!mic) return
    mic.source.disconnect()
    mic.stream.getTracks().forEach(t => t.stop())
    mic = null
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch {}
    lamps()
  }
  // Keep the mic open a little while, so the next recording starts at once.
  function rest() { clearTimeout(micTimer); micTimer = setTimeout(closeMic, 20000) }

  // How late the player hears the beat, and how late their voice comes back.
  function lag() {
    if (!node) return
    const out = ctx.outputLatency || ctx.baseLatency || 0
    const back = mic?.stream.getAudioTracks()[0]?.getSettings?.().latency || .01
    const own = +$('shift').value / 1000
    send({ op: [OP.lag, Math.round(out * ctx.sampleRate), Math.max(0, Math.round((out + back + own) * ctx.sampleRate)), 0] })
  }

  let opening = false
  async function tape(pad) {
    if (taping >= 0) return send({ op: [OP.tapeEnd] })
    if (opening) return
    if (state.subarray(8).some(s => s === 1 || s === 2)) return say('A loop is recording. Let it finish first.')
    opening = true
    op(OP.select, pad)
    draw()
    if (await openMic()) { taping = pad; send({ op: [OP.tape, pad] }); say('Recording. Tap the pad again to stop.'); lamps() }
    opening = false
  }
  async function takeLoop(i) {
    if (opening || taping >= 0) return
    opening = true
    if (await openMic()) {
      lag()
      op(OP.arm, i)
      if (!state[1]) op(OP.play, 2)
      draw()
    }
    opening = false
  }

  async function useFile(file, pad) {
    try {
      start()
      const sound = await ctx.decodeAudioData(await file.arrayBuffer())
      const n = Math.min(sound.length, sound.sampleRate * 30), data = new Float32Array(n)
      for (let c = 0; c < sound.numberOfChannels; c++) {
        const d = sound.getChannelData(c)
        for (let i = 0; i < n; i++) data[i] += d[i] / sound.numberOfChannels
      }
      await starting
      const name = bytes(file.name.replace(/\.[^.]*$/, '').slice(0, 24))
      const ok = add({ pad, rate: sound.sampleRate, data, name })
      say(!ok ? 'That file is silent.' : sound.length > n ? 'Loaded the first 30 seconds.' : 'Loaded.')
    } catch { say('That file could not be read as sound. Try an MP3 or WAV.') }
  }

  // ---- files and memory

  const store = new Promise(done => {
    try {
      const r = indexedDB.open('blood-beat-pad', 1)
      r.onupgradeneeded = () => r.result.createObjectStore('kept')
      r.onsuccess = () => done(r.result)
      r.onerror = () => done(null)
    } catch { done(null) }
  })
  let saver, dirty = false
  function save() { dirty = true; clearTimeout(saver); saver = setTimeout(flush, 1500) }
  async function flush() {
    if (!dirty) return
    dirty = false
    clearTimeout(saver)
    const project = rig.make(100), db = await store
    if (!db) return
    await new Promise(done => {
      try {
        const t = db.transaction('kept', 'readwrite')
        t.objectStore('kept').put(project, 'project')
        t.oncomplete = done
        t.onerror = t.onabort = () => { say('This browser is out of room, so your latest changes are not kept. Save the project as a file.'); done() }
      } catch { done() }
    })
  }
  async function kept() {
    const db = await store
    if (!db) return null
    return new Promise(done => {
      try {
        const q = db.transaction('kept').objectStore('kept').get('project')
        q.onsuccess = () => done(q.result)
        q.onerror = () => done(null)
      } catch { done(null) }
    })
  }

  async function hand(name, data, type) {
    const blob = new Blob([data], { type })
    if (window.claude?.use) {
      const d = await window.claude.use('downloads')
      if (!d) return say('This view does not allow saving files.')
      try { await d.save({ filename: name, data: blob }); say('Saved.') } catch (e) { say('Not saved. ' + (e?.message ?? '')) }
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  }

  function swap(load) {
    if (state[1] || rig.make(0)) op(OP.play, 0)
    if (!load()) return false
    if (node) node.send({ project: rig.make(100), rate: ctx.sampleRate })
    draw()
    lag()
    save()
    return true
  }

  // ---- hands

  function strike(b) {
    const [pad, note] = b.dataset.hit.split(',').map(Number)
    start()
    if (!b.classList.contains('note')) op(OP.select, pad)
    op(OP.hit, pad, note)
    if (b.classList.contains('note')) flash(b.dataset.pad)
    draw()
  }
  function press(b) {
    if (taping >= 0) return tape(taping)
    if (b.hasAttribute('data-empty')) tape(+b.dataset.pad)
    else strike(b)
  }

  $('pads').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-pad]')
    if (b && e.button === 0) { start(); press(b) }
  })
  $('pads').addEventListener('contextmenu', e => e.preventDefault())
  // Some browsers only unlock sound when the finger lifts.
  addEventListener('pointerup', () => { if (ctx && ctx.state !== 'running') ctx.resume() })

  document.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.pad) { if (e.detail === 0) press(b); return }
    if (b.dataset.do) return things[b.dataset.do]?.(b)
    if (!b.dataset.c) return
    const o = b.dataset.c.split(',').map(Number)
    if (o[0] === OP.play || o[0] === OP.rec) start()
    op(...o)
    if (o[0] === OP.rec && o[1] && !state[1]) op(OP.play, 2) // count in
    draw()
  })

  let sure
  const things = {
    mic: () => { start(); tape(chosen()) },
    file: () => { $('pick').value = ''; $('pick').click() },
    loop: b => { start(); takeLoop(+b.dataset.i) },
    wav: async () => {
      const passes = +$('passes').value
      say('Making your track…')
      await new Promise(r => setTimeout(r, 50))
      const w = rig.make(200, passes)
      await hand('beat.wav', w, 'audio/wav')
    },
    project: () => hand('beat.bloodpad', rig.make(100), 'application/octet-stream'),
    open: () => { $('pick-project').value = ''; $('pick-project').click() },
    beat: b => again(b, 1),
    blank: b => again(b, 2),
  }
  function again(b, starter) {
    if (sure !== b) {
      sure = b
      const label = b.textContent
      b.textContent = 'Sure? This erases your work'
      setTimeout(() => { b.textContent = label; if (sure === b) sure = null }, 4000)
      return
    }
    sure = null
    swap(() => { rig.x.bp_close(rig.h); rig.open(48000, starter); return true })
    say('New project.')
  }
  const chosen = () => +(document.querySelector('.pad[aria-current]')?.dataset.pad ?? document.querySelector('.note')?.dataset.hit.split(',')[0] ?? 0)

  $('pick').onchange = e => e.target.files[0] && useFile(e.target.files[0], chosen())
  $('pick-project').onchange = async e => {
    const f = e.target.files[0]
    if (!f) return
    const d = new Uint8Array(await f.arrayBuffer())
    say(swap(() => rig.load(48000, d)) ? 'Opened.' : 'That is not a beat pad project, or it is damaged.')
  }

  document.addEventListener('input', e => {
    const r = e.target
    if (!r.dataset?.r) return
    r.previousElementSibling.textContent = r.value + r.dataset.u
    op(...r.dataset.r.split(',').map(Number), +r.value)
    if (r.id === 'k-from') $('cut-a').setAttribute('width', r.value)
    if (r.id === 'k-to') { $('cut-b').setAttribute('x', r.value); $('cut-b').setAttribute('width', 1000 - r.value) }
  })
  document.addEventListener('change', e => {
    const r = e.target
    if (r.id === 'name') {
      const n = bytes(r.value.trim() || 'Sound')
      rig.name(n); send({ name: n }); save(); draw()
    }
    if (r.dataset?.r) {
      draw()
      if (r.id.startsWith('k-') && !state[1]) { start(); op(OP.hit, chosen(), 0) } // let them hear the change
    }
    if (r.id === 'shift') { try { localStorage.setItem('shift', r.value) } catch {}; lag() }
  })
  $('shift').addEventListener('input', () => $('shift-out').textContent = $('shift').value + ' ms')

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if (e.target.matches('input:not([type=range]),select')) return
    if (e.code === 'Space') {
      if (e.target.matches('button:focus-visible')) return
      e.preventDefault()
      document.querySelector('.play').click()
      return
    }
    const i = KEYS.indexOf(e.code)
    const b = i >= 0 && document.querySelector(`[data-pad="${i}"]`)
    if (b) { e.preventDefault(); start(); press(b) }
  })
  addEventListener('keyup', e => { if (e.code === 'Space' && e.target.matches('button:not(:focus-visible)')) e.preventDefault() })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    flush()
    if (taping < 0 && !state.subarray(8).some(s => s === 1 || s === 2)) closeMic()
  })
  addEventListener('pagehide', flush)

  // ---- begin

  ;(async () => {
    try {
      const got = await fetch('pad.wasm')
      if (!got.ok) throw Error('pad.wasm: ' + got.status)
      wasm = await got.arrayBuffer()
      rig = new Rig((await WebAssembly.instantiate(wasm)).instance)
      const old = await kept()
      if (!(old && rig.load(48000, old))) rig.open(48000, 1)
      try { $('shift').value = localStorage.getItem('shift') ?? 0; $('shift-out').textContent = $('shift').value + ' ms' } catch {}
      draw()
    } catch (e) {
      console.error(e)
      say('The beat pad could not load: ' + e.message)
    }
  })()
}
