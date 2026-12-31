// The page's side of the beat pad. Blood keeps the music, draws the controls and makes the sound.
// This script does what a browser only lets JavaScript do: taps, the mic, the speakers and files.
{
  const $ = id => document.getElementById(id)
  const parts = ['transport', 'pads', 'strip', 'beat', 'loops', 'sound', 'feel', 'vox', 'knobs', 'lcd'].map($)
  const drawn = parts.map(() => '')
  const text = new TextDecoder(), bytes = s => new TextEncoder().encode(s)
  const OP = { hit: 1, live: 2, play: 4, rec: 5, bars: 8, select: 14, arm: 18, tape: 22, tapeEnd: 23, lag: 26, tapeDrop: 27, lamp: 28, press: 30, wipe: 31, vox: 35, letGo: 36, repeat: 37, fx: 38, keep: 39, chop: 42, try: 44, fix: 45, finish: 46, refix: 47 }
  const KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4']
  const LOWER = new Set([OP.hit, OP.play, OP.rec, OP.arm, OP.tape, OP.letGo, OP.repeat, OP.try, 9])

  let wasm, rig, ctx, node, starting, waiting = []
  let mic, micTimer, state = new Int32Array(16)
  let played = 0 // hits recorded into the beat since it started
  let rec = null // the pad recording under way: { pad, held, at }
  const feel = new Feel((key, force) => {
    const pad = key >> 8, note = key % 256 - 64
    if (node) return node.send({ op: [OP.press, pad, force, note] })
    // The sound is still starting: correct the tap that is waiting for it.
    const hit = waiting.findLast(m => m.op[0] === OP.hit && m.op[1] === pad && m.op[2] === note)
    if (hit) hit.op[3] = force
  })
  state[2] = -1

  // ---- drawing

  function draw(skip) {
    parts.forEach((el, i) => {
      if (el === skip) return
      const html = text.decode(rig.make(i))
      if (html === drawn[i]) return
      if (i === 1 && el.children.length) { drawn[i] = html; return patch(el, html) }
      const was = el.contains(document.activeElement) ? document.activeElement : null
      const find = was && (was.id ? '#' + was.id : ['data-pad', 'data-step', 'data-c', 'data-do'].filter(k => was.hasAttribute(k)).map(k => `[${k}="${was.getAttribute(k)}"]`)[0])
      const at = was ? [...el.querySelectorAll('button')].indexOf(was) : -1
      el.innerHTML = drawn[i] = html
      if (was) (find && el.querySelector(find) || el.querySelectorAll('button')[at])?.focus({ preventScroll: true })
    })
    lamps()
  }

  // Change the pads without replacing them: a phone can lose a finger whose button disappears.
  const sheetOf = document.createElement('template')
  function patch(el, html) {
    sheetOf.innerHTML = html
    ;[...sheetOf.content.children].forEach((want, i) => {
      const b = el.children[i]
      for (const a of [...b.attributes]) if (!want.hasAttribute(a.name)) b.removeAttribute(a.name)
      for (const a of want.attributes) if (b.getAttribute(a.name) !== a.value) b.setAttribute(a.name, a.value)
      for (const j of [0, 1]) if (b.children[j].textContent !== want.children[j].textContent) b.children[j].textContent = want.children[j].textContent
    })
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
      b.toggleAttribute('data-live', rec?.pad === +b.dataset.pad && !b.classList.contains('note'))
    }
    const take = document.querySelector('.tile[data-state="2"],.tile[data-state="5"]')
    if (take) take.style.setProperty('--at', state[7] / 10 + '%')
    const lit = step < 0 ? -1 : step % 16
    document.querySelectorAll('.run i').forEach((b, i) => b.toggleAttribute('data-now', i === lit))
    for (const b of document.querySelectorAll('[data-pat]')) b.toggleAttribute('data-wait', !!playing && b.ariaPressed === 'true' && +b.dataset.pat !== state[12])
    $('count').textContent = playing && tick < 0 ? Math.ceil(-tick / 96) : ''
    const hearing = mic && (rec || looping())
    $('meter').style.transform = `scaleX(${Math.min(1, (hearing ? state[4] : state[5]) / 1000)})`
    $('meter').dataset.mic = !!hearing
  }

  function flash(i) {
    const b = document.querySelector(`[data-pad="${i}"]`)
    if (!b) return
    b.getAnimations().forEach(a => a.cancel())
    b.animate([{ background: '#ff4433', boxShadow: '0 0 26px #ff3322', transform: 'translateY(2px)' }, {}], { duration: 220, easing: 'ease-out' })
  }

  let hush
  // A short message, with a button when there is something to do about it.
  function say(s, label, act) {
    if (s && !$('menu').hidden) sheet() // it covers the screen on a phone
    $('say').firstChild.textContent = s
    $('say').dataset.on = !!s
    const b = $('act')
    b.hidden = !label
    b.textContent = label ?? ''
    b.onclick = () => { say(''); act() }
    clearTimeout(hush)
    if (s && !rec) hush = setTimeout(say, label === 'Show me' ? 60000 : 7000, '')
  }

  // ---- ops: first to the page's own engine, then to the one that makes the sound

  function send(m) {
    if (node) node.send(m)
    else if (m.op && LOWER.has(m.op[0])) waiting.push(m)
  }
  // What fingers do at this moment goes only to the engine that sounds. It is not part of the project.
  const live = (...o) => send({ op: o })
  function op(...o) {
    if (o[0] === OP.bars && [...state.subarray(8, 12)].some(x => x === 2 || x === 5)) return say('Let the loop finish first, then change the length.')
    rig.op(...o)
    send({ op: o })
    save()
  }

  // Listen for the notes in new recordings, so auto-tune and choir can use them.
  function listen() {
    setTimeout(() => {
      const all = rig.listen()
      for (const marks of all) send({ marks })
      if (all.length) { draw(); save() }
    }, 30)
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
    if (made) {
      const project = rig.make(100)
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
      const project = rig.make(100)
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
      const was = state, busy = looping()
      state = m.status
      if (busy && !looping() && !rec) rest() // also when a take was cancelled
      for (let i = 0; i < 16; i++) if (state[6] >> i & 1) flash(i)
      let changed = false
      for (let i = 0; i < 4; i++) if (was[8 + i] !== state[8 + i]) { rig.op(OP.lamp, i, state[8 + i]); changed = true }
      changed ? draw() : lamps()
    }
    if (m.live) {
      const [tick, what, cycle] = m.live
      feel.settled(what & 65535).then(force => { op(OP.live, tick, what + force * 65536, cycle); played++; draw() })
    }
    // It missed something that was done before the sound started: give it everything again.
    if (m.lost) send({ sync: rig.make(100), rate: 48000 })
    if (m.tape) {
      rec = null
      // The last moment holds the tap that ended the recording.
      const keep = Math.max(0, m.tape.data.length - (m.tape.whole ? 0 : Math.round(ctx.sampleRate * .07)))
      const ok = add({ pad: m.tape.pad, rate: ctx.sampleRate, data: m.tape.data.slice(0, keep), name: bytes('') })
      if (ok) did('taped')
      ok ? say(m.tape.whole ? 'Kept. Tap the pad to play it.' : 'Got it. Tap the pad to play it.', 'Undo', undo) : m.tape.whole ? say('Play something first, then keep it here.') : say('I heard nothing. Get closer to the mic and try again.')
      rest()
    }
    if (m.loop) { rig.loop({ ...m.loop, rate: ctx.sampleRate }); draw(); save(); listen(); say('Loop recorded.', 'Undo', undo); rest() }
    if (m.dead) {
      console.error('engine stopped', m.dead)
      ctx.close(); ctx = node = null; closeMic()
      rig.op(OP.play, 0)
      state = new Int32Array(16); state[2] = -1; rec = null
      draw()
      say('The sound engine stopped. Your work is safe. Tap a pad to start it again.')
    }
  }

  function add(sample) {
    if (!rig.sample(sample)) { draw(); return false }
    send({ sample })
    op(OP.select, sample.pad)
    draw()
    listen()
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
      stream.getAudioTracks()[0].onended = () => { if (mic?.stream !== stream) return; endTape(); closeMic(); say('The mic was disconnected.') }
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
  const looping = () => state.subarray(8, 12).some(s => s === 1 || s === 2 || s === 5)
  function tape(pad, held) {
    rec = { pad, held, at: performance.now() }
    send({ op: [OP.tape, pad] })
    held ? say('Recording. Let go to stop.') : say('Recording…', 'Stop', endTape)
    lamps()
  }
  function endTape() { if (rec) send({ op: [OP.tapeEnd] }) }
  function dropTape() { send({ op: [OP.tapeDrop] }); rec = null; say(''); lamps(); rest() }

  // Record with a button: it runs until stopped.
  async function tapeFree(pad) {
    if (rec) return endTape()
    if (opening) return
    if (looping()) return say('A loop is recording. Let it finish first.')
    opening = true
    if (await openMic()) tape(pad, false)
    opening = false
  }

  // Record by holding a pad: it runs while the finger is down. A quick tap only chooses the pad.
  const HOLD = 220
  let holding = null
  async function hold(pad, id) {
    if (rec || opening) return
    if (looping()) return say('A loop is recording. Let it finish first.')
    const h = holding = { pad, id }
    if (mic) return tape(pad, true)
    await new Promise(r => setTimeout(r, HOLD))
    if (holding !== h) return
    opening = true
    const ok = await openMic()
    opening = false
    if (!ok) return
    if (holding === h) tape(pad, true)
    else { say('The mic is ready. Hold a pad and make a sound.'); rest() }
  }
  function letGo(id) {
    if (holding?.id !== id) return
    holding = null
    if (!rec?.held) return
    performance.now() - rec.at < HOLD ? dropTape() : endTape()
  }

  async function takeLoop(i) {
    if (opening || rec) return
    opening = true
    if (await openMic()) {
      lag()
      op(OP.arm, i)
      if (!state[1]) op(OP.play, 2)
      draw()
      say('Get ready…')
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
    op(OP.play, 0)
    if (!load()) return false
    // Whatever was being recorded belonged to the old project.
    rec = holding = null
    fingers.clear()
    for (const id of [...held.keys()]) fxOff(id)
    if (mic) rest()
    if (node) node.send({ project: rig.make(100), rate: ctx.sampleRate })
    draw()
    lag()
    save()
    listen()
    return true
  }

  // ---- hands

  const fingers = new Map() // pointer id -> the pad and note it is on
  const undo = () => { op(11); draw() }

  function strike(b, e) {
    const [pad, note] = b.dataset.hit.split(',').map(Number)
    start()
    const key = pad * 256 + note + 64 // the same number the engine gives a live hit
    const force = e ? feel.tap(key, e) : 100
    if (!e) feel.taps.delete(key)
    if (!b.classList.contains('note')) op(OP.select, pad)
    live(OP.hit, pad, note, force)
    did('hit')
    if (b.classList.contains('note')) flash(b.dataset.pad)
    draw()
    return key
  }
  function press(b, e, id) {
    if (rec) return rec.held || endTape()
    if (!b.hasAttribute('data-empty')) { lift(id); return fingers.set(id, strike(b, e)) }
    op(OP.select, +b.dataset.pad)
    draw()
    hold(+b.dataset.pad, id)
  }

  function lift(id) {
    const key = fingers.get(id)
    if (key === undefined) return
    fingers.delete(id)
    if (![...fingers.values()].includes(key)) live(OP.letGo, key >> 8, key % 256 - 64)
  }

  // Effects work while their key is down. Sliding the finger up makes them stronger.
  const held = new Map() // pointer id or key -> { b, y }
  // Keep hearing from a mouse that leaves the window, or its release would be missed.
  const grab = (b, e) => { try { b.setPointerCapture(e.pointerId) } catch {} }
  function fxOn(id, b, y) {
    start()
    fxOff(id)
    held.set(id, { b, y })
    b.dataset.on = 'true'
    live(OP.fx, +b.dataset.fx, 60, 0)
    if (!state[1]) say('Now play something while you hold it.')
    did('fx')
  }
  function fxOff(id) {
    const h = held.get(id)
    if (!h) return
    held.delete(id)
    if ([...held.values()].some(x => x.b === h.b)) return
    delete h.b.dataset.on
    live(OP.fx, +h.b.dataset.fx, 0, 0)
  }
  for (const b of document.querySelectorAll('[data-fx]')) b.addEventListener('pointerdown', e => {
    if (e.button === 0) { grab(b, e); fxOn(e.pointerId, b, e.clientY) }
  })
  addEventListener('pointermove', e => {
    const h = held.get(e.pointerId)
    if (h) live(OP.fx, +h.b.dataset.fx, Math.max(5, Math.min(100, Math.round(60 + (h.y - e.clientY) * .7))), 0)
  })
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => fxOff(e.pointerId))
  document.querySelector('.deck').addEventListener('contextmenu', e => e.preventDefault())

  // Repeat works while its key is held. A short press keeps it on until the next press.
  let rate = 24, repeating = null
  const repeatOn = () => $('repeat').ariaPressed === 'true'
  function repeat(on) { start(); op(OP.repeat, on ? rate : 0); draw(); if (on) did('repeat') }
  $('transport').addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.target.closest('#repeat')) return
    repeating = { id: e.pointerId, was: repeatOn(), at: performance.now() }
    grab($('transport'), e)
    if (!repeating.was) repeat(true)
  })
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => {
    if (repeating?.id !== e.pointerId) return
    if (repeating.was || performance.now() - repeating.at > 350) repeat(false)
    repeating = null
  })

  // Knobs turn by dragging up and down.
  let turning = null
  document.addEventListener('pointerdown', e => {
    const d = e.target.closest?.('.dial')
    if (!d || e.button !== 0) return
    const r = d.querySelector('input')
    grab(document.documentElement, e)
    turning = { id: e.pointerId, r, y: e.clientY, x: e.clientX, v: +r.value }
  })
  addEventListener('pointermove', e => {
    if (turning?.id !== e.pointerId) return
    const { r, v, x, y } = turning
    const to = Math.round(Math.max(+r.min, Math.min(+r.max, v + (y - e.clientY + e.clientX - x) * (r.max - r.min) / 170)))
    if (to === +r.value) return
    r.value = to
    r.dispatchEvent(new Event('input', { bubbles: true }))
  })
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => {
    if (turning?.id !== e.pointerId) return
    const { r, v } = turning
    turning = null
    // Redraw only once the browser is done with this touch: it loses the next tap if the knob vanishes.
    if (+r.value !== v) setTimeout(() => r.dispatchEvent(new Event('change', { bubbles: true })), 40)
  })

  $('pads').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-pad]')
    if (b && e.button === 0) { start(); grab(b, e); press(b, e, e.pointerId) }
  })
  $('pads').addEventListener('contextmenu', e => e.preventDefault())
  addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) feel.hold(fingers.get(e.pointerId), e) })
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => {
    lift(e.pointerId)
    letGo(e.pointerId)
    // Some browsers only unlock sound when the finger lifts.
    if (ctx && ctx.state !== 'running') ctx.resume()
  })
  // Browsers only send a click for the first finger. Give the others one too, so Play works while
  // pads are held.
  const extra = new Map()
  let given = { key: null, at: -1e9 }
  addEventListener('pointerdown', e => {
    const b = e.target.closest?.('button')
    if (!e.isPrimary && b && !b.dataset.pad && !b.dataset.fx && b.id !== 'repeat') extra.set(e.pointerId, b)
  })
  addEventListener('pointerup', e => {
    const b = extra.get(e.pointerId)
    extra.delete(e.pointerId)
    if (!b?.isConnected || !b.contains(document.elementFromPoint(e.clientX, e.clientY))) return
    given = { key: b.dataset.c?.split(',')[0] ?? b, at: performance.now() }
    b.click()
  })
  addEventListener('pointercancel', e => extra.delete(e.pointerId))
  addEventListener('click', e => {
    const b = e.target.closest?.('button')
    if (e.isTrusted && b && performance.now() - given.at < 400 && given.key === (b.dataset.c?.split(',')[0] ?? b)) e.stopPropagation()
  }, true)
  addEventListener('gesturestart', e => e.preventDefault()) // no pinch zoom on iPhones

  addEventListener('blur', () => {
    if (holding) letGo(holding.id)
    for (const id of [...fingers.keys()]) lift(id)
    for (const id of [...held.keys()]) fxOff(id)
  })

  function show(tab) {
    did('tab ' + tab)
    document.body.dataset.tab = tab
    for (const b of document.querySelectorAll('[data-tab-to]')) b.setAttribute('aria-pressed', b.dataset.tabTo === tab)
  }
  let from
  function sheet(id) {
    for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== id
    $('shade').hidden = !id
    if (id && !rec) say('')
    if (id) { from = document.activeElement; $(id).querySelector('button').focus() } else from?.isConnected && from.focus()
  }
  $('shade').onclick = () => sheet()

  // Say what was removed, and offer it back.
  const GONE = { 12: 'Beat cleared.', 17: 'Sound deleted.', 20: 'Loop deleted.', 25: 'Cleared.', 31: 'All your recordings are deleted.' }

  document.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.tabTo) return show(b.dataset.tabTo)
    if (b.dataset.pad) {
      // A screen reader or the Enter key.
      if (e.detail === 0) {
        if (b.hasAttribute('data-empty')) { op(OP.select, +b.dataset.pad); draw(); tapeFree(+b.dataset.pad) }
        else { press(b, null, 'enter'); setTimeout(lift, 150, 'enter') }
      }
      return
    }
    if (b.id === 'repeat') return e.detail === 0 && repeat(!repeatOn())
    if (b.dataset.fx) {
      if (e.detail === 0) { fxOn('enter', b, 0); setTimeout(fxOff, 700, 'enter') }
      return
    }
    if (b.dataset.do) return things[b.dataset.do]?.(b)
    if (!b.dataset.c) return
    const o = b.dataset.c.split(',').map(Number)
    if (o[0] === OP.play || o[0] === OP.rec) start()
    const done = !o[1] && (o[0] === OP.play || o[0] === OP.rec) && played > 3
    if (o[0] === OP.play || o[0] === OP.rec) played = 0
    if (o[0] === OP.repeat) rate = o[1]
    op(...o)
    if (o[0] === OP.play) did(o[1] ? 'play' : 'stop')
    if (o[0] === OP.rec && o[1]) {
      did('rec')
      if (!state[1]) op(OP.play, 2) // count in
      show('pads')
      say('Tap the pads. What you play goes into the beat.')
    }
    if (done && at < 0) say('A bit messy? I can fix the timing.', 'Fix my beat', things.fix)
    // Let them hear a new voice setting at once.
    if (o[0] === 13 && o[2] >= 8 && !state[1]) { start(); live(OP.try, o[1]) }
    if (o[0] === 32 && !state[1]) { start(); op(OP.play, 1) }
    if (GONE[o[0]]) say(GONE[o[0]], 'Undo', undo)
    draw()
  })

  // ---- the tour: each step waits until the player has done it

  const STEPS = [
    ['.pad[data-hit]', 'Tap this pad.', 'hit'],
    ['.play', 'Good. Press Play to hear a beat.', 'play'],
    ['[data-fx="3"]', 'Hold Stutter while it plays, then let go.', 'fx'],
    ['#repeat', 'Tap Repeat to turn it on.', 'repeat'],
    ['[data-pad="2"]', 'Now hold this pad down.', 'hit'],
    ['.play', 'Nice. Press Stop.', 'stop'],
    ['.pad.empty', 'Your turn: hold an empty pad, sing "aah", then let go.', 'taped'],
    ['#strip [data-do=voice]', 'Voice fixes your tune or makes a choir. Try it after the tour.'],
    ['#transport .rec', 'Press Record beat, wait for 4 clicks, then play some pads.', 'rec'],
    ['.play', 'Playing goes into the beat. Press Stop when done.', 'stop'],
    ['[data-tab-to=beat]', 'Beat shows every hit. Tap here to see it.', 'tab beat'],
    ['.steps', 'Tap a square to add or remove a hit.'],
    ['[data-do=fix]', 'Fix my beat cleans up messy timing. Press it.', 'fix'],
    ['[data-do=finish]', 'Finish my beat adds hats, bass and a fill. Press it.', 'finish'],
    ['[data-tab-to=loops]', 'Loops are for singing long parts in layers. Tap here.', 'tab loops'],
    ['[data-do=guide]', 'Done! The Guide explains everything else.'],
  ]
  let at = -1, aim = ''
  const taps = []
  function tour(i) {
    if (at < 0 && i === 0) { op(16, 0); if (state[1]) op(OP.play, 0); if (repeatOn()) repeat(false); show('pads'); draw(); say('') }
    if (at === 4 && repeatOn()) repeat(false)
    while (STEPS[i] && !seen(STEPS[i][0])) i++
    at = STEPS[i] ? i : -1
    $('tour').hidden = at < 0
    if (at < 0) {
      try { localStorage.setItem('tour', '1') } catch {}
      point('')
      show('pads')
      return offerFeel()
    }
    $('tour').firstElementChild.textContent = STEPS[at][1]
    $('tour').querySelector('[data-do=next]').textContent = at === STEPS.length - 1 ? 'Done' : 'Next'
    point(STEPS[at][0])
  }
  const seen = s => [...document.querySelectorAll(s)].find(x => x.offsetWidth)
  function did(what) {
    if (at < 0 || STEPS[at][2] !== what) return
    const was = at
    setTimeout(() => at === was && tour(at + 1), what === 'hit' && was || what === 'fx' ? 1500 : 350)
  }
  // A ring around the control that is being talked about.
  function point(s) {
    aim = s
    if (s) seen(s)?.scrollIntoView({ block: 'nearest' })
    requestAnimationFrame(ring)
  }
  function ring() {
    const el = aim && seen(aim), r = el && el.getBoundingClientRect()
    $('ring').hidden = !r
    if (r) $('ring').style.cssText = `left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px`
    if (aim) setTimeout(ring, 120)
  }
  function offerFeel() {
    let asked = '1'
    try { asked = localStorage.getItem('feel') } catch {}
    if (matchMedia('(pointer:coarse)').matches && asked === null) say('Want hard taps to be louder than soft ones?', 'Turn on', () => feelOn())
  }

  let making = false
  async function writeWav() {
    const passes = +$('passes').value
    say('Making your track…')
    await new Promise(r => setTimeout(r, 50))
    const h = rig.h
    let far = 0
    for (let arg = passes; far < 1000; arg = 0) {
      const until = performance.now() + 60
      do { far = rig.x.bp_track(h, arg, 12000); arg = 0 } while (far < 1000 && performance.now() < until)
      say(`Making your track: ${far / 10 | 0}%`)
      await new Promise(r => setTimeout(r))
      if (rig.h !== h) return say('Not saved, because the project changed.')
    }
    await hand('beat.wav', rig.make(200), 'audio/wav')
  }

  // Both engines throw the same dice, so they write the same beat.
  let seed = 1, busy = 0
  const told = what => rig.x.bp_told(rig.h, what)
  function help(what, a, b) {
    start()
    op(what, seed = Math.floor(Math.random() * 1e9), a, b)
    if (!state[1]) op(OP.play, 1)
    draw()
  }
  const tight = () => +($('tight')?.value ?? 85)
  const feelLike = () => document.querySelector('[data-do=feel-like]')?.ariaPressed === 'true'
  // Do the last fix again, tighter, looser or with another feel.
  function refix(tight, feel) {
    op(OP.refix, seed, tight, (feel ? 1 : 0) + (told(3) ? 2 : 0))
  }
  const STYLES = ['hip-hop', 'funk', 'soul', 'rock', 'disco', 'Latin', 'reggae', 'trap', 'house']
  const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  // Find the note of the chosen sound and tune it to the song. False when it has no clear note.
  function tuneUp() {
    const cents = rig.x.bp_note(rig.h, chosen())
    op(13, chosen(), 12, cents)
    return cents > 0 && NOTES[Math.round(cents / 100) % 12]
  }
  const NOT_CLEAR = 'I hear no clear note in this one, so it just plays high and low. Try a glass, a bottle or a hum.'

  let sure
  const things = {
    fix: () => {
      help(OP.fix, tight(), +feelLike())
      const moved = told(0), added = told(1)
      const hits = n => n === 1 ? '1 hit' : `${n} hits`
      say((moved ? `Fixed ${hits(moved)} and added ` : 'Your timing was good already. I added ') + `${added} quiet ${added === 1 ? 'one' : 'ones'}.`, 'Undo', undo)
      did('fix')
    },
    finish: () => {
      help(OP.finish, +($('style')?.value ?? -1), busy)
      const what = told(0), style = told(2)
      if (!told(1)) return say('I found no drum or bass sound to add.')
      const parts = ['hats', 'bass', 'a fill', 'chords', 'drums'].filter((_, i) => what >> i & 1)
      const list = parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' and $1') : 'a few quiet hits'
      say(`Added ${list}. ${style > 6 ? 'Style' : 'Real drummer'}: ${STYLES[style]}.`, 'Try another', things.finish)
      did('finish')
    },
    calmer: () => { busy = Math.max(-2, busy - 1); things.finish() },
    busier: () => { busy = Math.min(2, busy + 1); things.finish() },
    'feel-like': () => { const on = !feelLike(); refix(tight(), on); draw(); say(on ? 'Now it sits and hits like a real drummer.' : 'Back to your own feel.') },
    piano: () => {
      if (document.querySelector('.note')) { op(16, 0); return draw() }
      const k = tuned()
      const note = k === '0' && tuneUp()
      op(16, 1)
      draw()
      did('piano')
      if (k !== '0') return
      say(note ? `This sound is ${/^[AEF]/.test(note) ? 'an' : 'a'} ${note}. Now it is in tune with your song. Play it!` : NOT_CLEAR)
    },
    tuned: b => {
      if (b.ariaPressed === 'true') op(13, chosen(), 12, -1)
      else if (!tuneUp()) say(NOT_CLEAR)
      draw()
      if (!state[1]) { start(); live(OP.try, chosen()) }
    },
    mic: () => { start(); tapeFree(chosen()) },
    again: () => { sheet(); start(); tapeFree(chosen()) },
    edit: () => sheet('edit'),
    voice: b => { op(OP.vox, +b.dataset.i); draw(); sheet('voice') },
    menu: () => sheet('menu'),
    close: () => sheet(),
    wipe: () => { op(OP.wipe); draw(); sheet(); say(GONE[31], 'Undo', undo) },
    feel: () => localFeel() ? feelOff() : feelOn(),
    file: () => { $('pick').value = ''; $('pick').click() },
    loop: b => {
      if (b.hasAttribute('data-tuned')) return say('This loop has a voice effect. Sing the next part into another loop.')
      start(); takeLoop(+b.dataset.i)
    },
    keep: () => { if (rec) return; start(); live(OP.keep, chosen()) },
    chop: () => {
      const free = document.querySelectorAll('.pad.empty').length
      if (free < 2) { sheet(); return say('Chop needs at least 2 empty pads. Delete a sound first.') }
      op(OP.chop, chosen())
      sheet(); draw(); listen()
      const n = free - document.querySelectorAll('.pad.empty').length
      n ? say(`Cut into ${n} pads.`, 'Undo', undo) : say('This sound is too short to chop.')
    },
    tap: () => {
      const now = performance.now()
      if (now - (taps.at(-1) ?? 0) > 2000) taps.length = 0
      taps.push(now)
      if (taps.length > 5) taps.shift()
      if (taps.length < 3) return
      op(6, Math.max(50, Math.min(200, Math.round(60000 * (taps.length - 1) / (now - taps[0])))))
      draw()
    },
    guide: () => sheet('guide'),
    tour: () => { sheet(); tour(0) },
    next: () => tour(at + 1),
    skip: () => tour(-1),
    show: b => { sheet(); if (b.dataset.tab) show(b.dataset.tab); point(b.dataset.at); setTimeout(() => at < 0 && point(''), 4000) },
    wav: async () => {
      if (making) return
      making = true
      try { await writeWav() } catch (e) { console.error(e); say('The track could not be made. Try fewer rounds.') }
      making = false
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
    sheet()
    say('New project.')
  }
  // ---- tap strength

  const kindly = window.claude?.use?.('permissions')?.catch?.(() => null)
  let perms = null
  kindly?.then(p => perms = p)
  function localFeel(set) {
    try { if (set !== undefined) localStorage.setItem('feel', set); return localStorage.getItem('feel') === '1' } catch { return !!feel.on }
  }
  function feelLamp() { $('feel-on').setAttribute('aria-pressed', localFeel()) }
  function feelOff() { localFeel('0'); feel.stop(); feelLamp() }
  // Must start from a tap: the browser, and claude.ai, may ask the player first.
  async function feelOn(quiet) {
    localFeel('1')
    try {
      if (perms?.request) { await flush(); await perms.request(['motion']) }
      if (window.DeviceMotionEvent?.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') throw 0
    } catch {
      if (!quiet) { feelOff(); say('This browser will not share the motion sensor, so taps cannot be felt here.') }
      return
    }
    feel.listen()
    feelLamp()
    if (quiet) return
    await new Promise(r => setTimeout(r, 1000))
    if (feel.moving) return say('On. Tap a pad softly, then hard.')
    feelOff()
    say(feel.seen.pressure.size > 2 ? 'Your screen already feels pressure, so you do not need this.' : 'No motion sensor answered, so taps cannot be felt here.')
  }

  // '0' not tried yet, '1' tuned, '-1' the player turned it off.
  const tuned = () => document.querySelector('#strip [data-do=piano]')?.dataset.base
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
    if (r.id === 'tight') { r.closest('label').querySelector('output').textContent = r.value; return }
    if (!r.dataset?.r) return
    const box = r.closest('label'), knob = box.querySelector('i')
    box.querySelector('output').textContent = r.value + r.dataset.u
    if (knob) knob.style.setProperty('--v', (r.value - r.min) * 270 / (r.max - r.min) - 135 + 'deg')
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
    if (r.id === 'tight') { refix(+r.value, feelLike()); draw() }
    if (r.id === 'style') things.finish()
    if (r.dataset?.s) { op(...r.dataset.s.replace('x', r.value).split(',').map(Number)); draw() }
    if (r.dataset?.r) {
      draw()
      if (r.id.startsWith('k-') && !state[1]) { start(); live(OP.try, chosen()) } // let them hear the change
    }
    if (r.id === 'shift') { try { localStorage.setItem('shift', r.value) } catch {}; lag() }
  })
  $('shift').addEventListener('input', () => $('shift-out').textContent = $('shift').value + ' ms')

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if (e.code === 'Escape') return sheet()
    if (e.target.matches('input:not([type=range]),select')) return
    if (e.code === 'Space') {
      if (e.target.matches('button:focus-visible')) return
      e.preventDefault()
      document.querySelector('.play').click()
      return
    }
    const f = ['Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].indexOf(e.code)
    if (f >= 0) return fxOn(e.code, document.querySelector(`[data-fx="${f}"]`), 0)
    const i = KEYS.indexOf(e.code)
    const b = i >= 0 && document.querySelector(`[data-pad="${i}"]`)
    if (b) { e.preventDefault(); start(); press(b, null, e.code) }
  })
  addEventListener('keyup', e => { letGo(e.code); lift(e.code); fxOff(e.code); if (e.code === 'Space' && e.target.matches('button:not(:focus-visible)')) e.preventDefault() })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    if (holding) letGo(holding.id)
    flush()
    if (!rec && !looping()) closeMic()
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
      feelLamp()
      listen()
      if (localFeel()) addEventListener('click', () => feelOn(true), { once: true })
      let toured = '1'
      try { toured = localStorage.getItem('tour') } catch {}
      if (!toured) say('New here? Learn it in one minute.', 'Show me', () => tour(0))
      else if (!localFeel()) offerFeel()
    } catch (e) {
      console.error(e)
      say('The beat pad could not load: ' + e.message)
    }
  })()
}
