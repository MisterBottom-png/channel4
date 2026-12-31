// How hard was that tap? Phones differ, so this uses the best sign the phone gives:
//   1. real touch pressure, on the few phones that report it;
//   2. the jolt the motion sensor feels, on almost any phone, once the player allows it;
//   3. how wide the fingertip lands, where the screen reports that.
// With none of these every tap counts as full strength. Each player's own range is learned as they go.
class Feel {
  constructor(changed) {
    this.changed = changed // (key, force) when a later reading says a tap was harder
    this.seen = { pressure: new Set(), size: new Set() }
    this.range = { pressure: [1, 0], size: [1e9, 0] }
    this.jolts = []
    this.hardest = 2
    this.moving = false
    this.taps = new Map() // key (one pad and note) -> { force, until, source }
  }
  // Learn the span between this player's lightest and hardest touch, and place `x` in it.
  place(kind, x) {
    const r = this.range[kind]
    r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x)
    const span = r[1] - r[0]
    return span < r[1] * .15 ? 100 : Math.round(20 + 80 * (x - r[0]) / span)
  }
  source(e) {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return 'none'
    const p = e.pressure, w = Math.max(e.width || 0, e.height || 0)
    if (p > 0 && p < 1 && p !== .5) this.seen.pressure.add(p.toFixed(3))
    if (w > 1) this.seen.size.add(w.toFixed(1))
    if (this.seen.pressure.size > 2) return 'pressure'
    if (this.moving) return 'motion'
    return this.seen.size.size > 3 ? 'size' : 'none'
  }
  read(e, source) {
    if (source === 'pressure') return this.place('pressure', e.pressure)
    if (source === 'size') return this.place('size', Math.max(e.width, e.height))
    return 100
  }
  tap(pad, e) {
    const source = this.source(e), now = performance.now()
    let force = this.read(e, source)
    if (source === 'motion') {
      this.hardest = Math.max(2, this.hardest * .985)
      force = this.jolt(Math.max(0, ...this.jolts.filter(j => now - j.at < 30).map(j => j.size)))
    }
    const t = { force, source, until: source === 'none' ? now : now + 50 }
    this.taps.set(pad, t)
    if (source !== 'motion' || force >= 40) return force
    // The jolt may arrive just after the tap, so start in the middle and settle when it is known.
    setTimeout(() => { if (this.taps.get(pad) === t && t.force < 40) this.changed(pad, t.force) }, 50)
    return 40
  }
  jolt(size) {
    this.hardest = Math.max(this.hardest, size)
    return Math.round(15 + 85 * Math.sqrt(size / this.hardest))
  }
  // The finger is still down and pressing harder or softer.
  hold(pad, e) {
    const t = this.taps.get(pad)
    if (t?.source !== 'pressure') return
    const f = this.read(e, 'pressure')
    if (performance.now() < t.until) t.force = Math.max(t.force, f)
    if (Math.abs(f - (t.last ?? t.force)) > 3) { t.last = f; this.changed(pad, f) }
  }
  // The strength of a pad's last tap, once the sensors have had time to report it.
  async settled(pad) {
    const t = this.taps.get(pad)
    if (!t) return 100
    const wait = t.until - performance.now()
    if (wait > 0) await new Promise(r => setTimeout(r, wait))
    return t.force
  }
  listen() {
    if (this.on) return
    this.on = e => {
      const real = e.acceleration?.z != null, a = real ? e.acceleration : e.accelerationIncludingGravity
      if (a?.z == null) return
      this.moving = true
      const now = performance.now(), p = this.before ?? a
      const size = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z)
      this.before = { x: a.x, y: a.y, z: a.z }
      this.jolts.push({ at: now, size })
      if (this.jolts.length > 16) this.jolts.shift()
      for (const [pad, t] of this.taps) {
        if (t.source !== 'motion' || now > t.until) continue
        const f = this.jolt(size)
        if (f > t.force) { t.force = f; if (f > 40) this.changed(pad, f) }
      }
    }
    addEventListener('devicemotion', this.on)
  }
  stop() { removeEventListener('devicemotion', this.on); this.on = null; this.moving = false }
}
