// Carries bytes in and out of the Blood engine. The page loads this file, and so does the browser's
// audio thread, so both talk to the engine in the same way.
class Rig {
  constructor(instance) {
    this.x = instance.exports
    this.x.__wasm_call_ctors?.()
  }
  // Copy an array into the engine's memory for one call.
  lend(array, use) {
    if (!array.length) return use(0, 0)
    const at = this.x.blood_alloc(array.byteLength, 16) >>> 0
    if (!at) throw Error('out of memory')
    new array.constructor(this.x.memory.buffer, at, array.length).set(array)
    try { return use(at, array.length) } finally { this.x.blood_free(at, array.byteLength) }
  }
  // Let the engine fill an array.
  fill(Kind, count, use) {
    if (!count) return new Kind(0)
    const bytes = count * Kind.BYTES_PER_ELEMENT
    const at = this.x.blood_alloc(bytes, 16) >>> 0
    if (!at) throw Error('out of memory')
    try {
      new Uint8Array(this.x.memory.buffer, at, bytes).fill(0)
      use(at, count)
      return new Kind(this.x.memory.buffer, at, count).slice()
    } finally { this.x.blood_free(at, bytes) }
  }
  open(rate, starter) { this.h = this.x.bp_open(rate, starter) }
  load(rate, project) {
    const h = this.lend(project, (p, n) => this.x.bp_load(rate, p, n))
    if (!h) return false
    if (this.h) this.x.bp_close(this.h)
    this.h = h
    return true
  }
  op(code, a = 0, b = 0, c = 0) { this.x.bp_op(this.h, code, a, b, c) }
  name(bytes) { this.lend(bytes, (p, n) => this.x.bp_name(this.h, p, n)) }
  sample(s) {
    return !!this.lend(s.data, (p, n) =>
      this.lend(s.name, (q, m) => this.x.bp_sample(this.h, s.pad, s.rate, p, n, q, m)))
  }
  loop(l) { this.lend(l.data, (p, n) => this.x.bp_loop(this.h, l.at, l.bars, l.rate, p, n)) }
  // Find the notes in new recordings. Slow, so never on the audio thread. Answers what to pass on to it.
  listen() {
    const done = this.x.bp_listen(this.h) >>> 0, all = []
    for (let item = 0; item < 20; item++) {
      if (!(done >> item & 1)) continue
      const n = this.x.bp_marks(this.h, item, 0, 0) >>> 0
      all.push({ item, data: this.fill(Float32Array, n, (p, m) => this.x.bp_marks(this.h, item, p, m)) })
    }
    return all
  }
  marks(m) { this.lend(m.data, (p, n) => this.x.bp_set_marks(this.h, m.item, p, n)) }
  make(what) {
    const n = this.x.bp_make(this.h, what) >>> 0
    return this.fill(Uint8Array, n, (p, m) => this.x.bp_out(this.h, p, m))
  }
  audio(at, count) { return this.fill(Float32Array, count, (p, n) => this.x.bp_audio(this.h, at, p, n)) }
}

// The engine that makes the sound.
class Player {
  constructor(instance, rate, project, send) {
    this.rig = new Rig(instance)
    if (!this.rig.load(rate, project)) throw Error('project refused')
    this.send = send
    this.buf = this.rig.x.blood_alloc(3 * 4096 * 4, 16) >>> 0
    this.info = this.rig.x.blood_alloc(16 * 4 + 64 * 16, 16) >>> 0
    this.since = 0
  }
  hear(m) {
    if (m.op) this.rig.op(...m.op)
    if (m.name) this.rig.name(m.name)
    if (m.sample) this.rig.sample(m.sample)
    if (m.marks) this.rig.marks(m.marks)
    if (m.sync) this.rig.lend(m.sync, (p, n) => this.rig.x.bp_sync(this.rig.h, m.rate, p, n))
    if (m.project) this.rig.load(m.rate, m.project)
  }
  block(mic, left, right) {
    const x = this.rig.x, n = left.length, at = this.buf
    if (mic) new Float32Array(x.memory.buffer, at, n).set(mic)
    x.bp_render(this.rig.h, at, mic ? n : 0, at + 16384, n, at + 32768, n)
    left.set(new Float32Array(x.memory.buffer, at + 16384, n))
    right.set(new Float32Array(x.memory.buffer, at + 32768, n))
    const got = x.bp_notes(this.rig.h, this.info + 64, 256)
    if (got) {
      const notes = new Int32Array(x.memory.buffer, this.info + 64, got * 4).slice()
      for (let i = 0; i < got; i++) {
        const [kind, a, b, c] = notes.subarray(i * 4)
        if (kind === 1) this.send({ live: [a, b, c] })
        if (kind === 2) this.send({ tape: { pad: a, data: this.rig.audio(-1, b) } })
        if (kind === 4) this.send({ tape: { pad: a, whole: true, data: this.rig.audio(-1, b) } })
        if (kind === 5) this.send({ lost: true })
        if (kind === 3) this.send({ loop: { at: a, bars: c, data: this.rig.audio(a, b) } })
      }
    }
    this.since += n
    if (this.since >= 1024) {
      this.since = 0
      x.bp_status(this.rig.h, this.info, 16)
      this.send({ status: new Int32Array(x.memory.buffer, this.info, 16).slice() })
    }
  }
}

if (typeof AudioWorkletProcessor !== 'undefined') {
  registerProcessor('blood-pad', class extends AudioWorkletProcessor {
    constructor({ processorOptions: o }) {
      super()
      const send = m => this.port.postMessage(m)
      const guard = f => { try { f() } catch (e) { this.dead = true; send({ dead: String(e) }) } }
      guard(() => {
        this.player = new Player(new WebAssembly.Instance(new WebAssembly.Module(o.wasm)), sampleRate, o.project, send)
        send({ ready: true })
      })
      this.port.onmessage = e => { if (!this.dead) guard(() => this.player.hear(e.data)) }
      this.guard = guard
    }
    process([mic], [out]) {
      if (this.dead) return false
      this.guard(() => this.player.block(mic?.[0], out[0], out[1] ?? out[0]))
      return !this.dead
    }
  })
}
