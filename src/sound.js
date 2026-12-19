// Original score in 6/8. Each row holds a cello note and an open string
// voicing. The two upper lines trade places on alternate passes.
const strings = [
  [38, 53, 57, 64], [33, 53, 60, 64], [34, 53, 57, 62], [36, 52, 55, 62],
  [31, 50, 58, 65], [38, 53, 57, 62], [36, 52, 55, 60], [33, 52, 55, 62],
  [34, 50, 57, 65], [41, 53, 57, 60], [36, 55, 60, 64], [38, 53, 57, 64],
  [31, 50, 58, 62], [34, 53, 57, 62], [33, 52, 55, 62], [33, 52, 55, 61],
]
const flute = [
  [74, 76, 77], [81], [], [79, 76], [77, 74], [72, 74], [], [],
  [81, 77], [76, 72, 69], [], [74], [70, 69], [65, 67], [69], [],
]
const response = [
  [], [69, 72], [74, 77, 81], [], [79, 77], [74], [72], [],
  [70, 72], [69], [67, 72, 76], [], [77], [74, 72], [69, 67], [64],
]
const hz = note => 440 * 2 ** ((note - 69) / 12)
const beat = 0.49
const bar = 6 * beat

function noiseBuffer(ctx, seconds, channels = 1, decay = 0) {
  const buffer = ctx.createBuffer(channels, ctx.sampleRate * seconds, ctx.sampleRate)
  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < data.length; i++) {
      data[i] = (2 * Math.random() - 1) * (1 - i / data.length) ** decay
    }
  }
  return buffer
}

export class Sound {
  muted = false
  paused = false
  combat = false
  measure = 0
  nextBar = 0
  gates = new Map()

  // Create no audio resources until the player interacts with the field.
  unlock() {
    if (!globalThis.AudioContext) return
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.setup()
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  setup() {
    const c = this.ctx
    const gain = (volume, out) => {
      const g = c.createGain()
      g.gain.value = volume
      g.connect(out)
      return g
    }
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 10
    limiter.ratio.value = 5
    limiter.attack.value = 0.004
    limiter.release.value = 0.23
    limiter.connect(c.destination)
    this.master = gain(0, limiter)
    this.music = gain(1, this.master)
    this.fx = gain(1, this.master)

    // A shared stereo impulse places the score and combat in the same valley.
    const reverb = c.createConvolver()
    reverb.buffer = noiseBuffer(c, 2.6, 2, 3.2)
    const air = c.createBiquadFilter()
    air.frequency.value = 3600
    reverb.connect(air).connect(this.master)
    this.music.connect(gain(0.45, reverb))
    this.fx.connect(gain(0.27, reverb))

    this.noise = noiseBuffer(c, 1.5)
    const wave = partials => c.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials))
    this.bow = wave([0, 1, 0.52, 0.32, 0.17, 0.115, 0.072, 0.04, 0.028, 0.013])
    this.pipe = wave([0, 1, 0.15, 0.075, 0.016])
    this.harp = wave([0, 1, 0.44, 0.21, 0.045, 0.052])
    this.level()
    this.schedule()
    this.clock = setInterval(() => this.schedule(), 300)
  }

  level() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.79, t, 0.035)
    this.music.gain.setTargetAtTime(this.paused ? 0 : 1, t, 0.09)
    this.fx.gain.setTargetAtTime(this.paused ? 0.22 : 1, t, 0.05)
  }

  mute(value) {
    this.muted = value
    this.level()
  }

  pause(value) {
    this.paused = value
    this.level()
  }

  dispose() {
    clearInterval(this.clock)
    this.ctx?.close()
    this.ctx = null
    this.nextBar = 0
    this.gates.clear()
  }

  // A single envelope per voice. Oscillators and noise sources stop
  // themselves after their tails, including during a pause.
  envelope(source, bus, time, volume, attack, length, pan) {
    const amp = this.ctx.createGain()
    const stereo = this.ctx.createStereoPanner()
    stereo.pan.value = pan
    amp.gain.setValueAtTime(0, time)
    amp.gain.linearRampToValueAtTime(volume, time + attack)
    amp.gain.exponentialRampToValueAtTime(volume * 0.001, time + length)
    source.connect(amp).connect(stereo).connect(bus)
  }

  tone(wave, frequency, t, level, attack, length, pan = 0, bus = this.fx, end = frequency) {
    const osc = this.ctx.createOscillator()
    if (typeof wave === 'string') osc.type = wave
    else osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(frequency, t)
    if (end !== frequency) osc.frequency.exponentialRampToValueAtTime(end, t + length * 0.6)
    this.envelope(osc, bus, t, level, attack, length, pan)
    osc.start(t)
    osc.stop(t + length)
  }

  sweep(t, start, end, level, length, pan = 0) {
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.9
    filter.frequency.setValueAtTime(start, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + length)
    source.connect(filter)
    this.envelope(filter, this.fx, t, level, 0.025, length, pan)
    source.start(t, Math.random() * 0.45)
    source.stop(t + length)
  }

  drum(t, level, bus = this.fx) {
    this.tone('sine', 127, t, level, 0.006, 0.65, 0, bus, 44)
    this.tone(this.harp, 193, t, level * 0.3, 0.008, 0.22, 0, bus, 69)
  }

  schedule() {
    const c = this.ctx
    if (this.muted || this.paused || c.state === 'closed') return
    if (this.nextBar - c.currentTime > 0.9) return
    const t = Math.max(this.nextBar, c.currentTime + 0.045)
    this.nextBar = t + bar
    const index = this.measure % strings.length
    const pass = Math.floor(this.measure++ / strings.length)
    const notes = strings[index]
    const melody = (pass % 2 ? response : flute)[index]
    notes.forEach((note, i) => {
      const f = hz(note)
      const depth = i === 0 ? 0.095 : 0.054
      const pan = [-0.09, -0.53, 0.41, -0.28][i]
      this.tone(this.bow, f, t, depth, 1.35, bar * 2.7, pan, this.music)
      this.tone(this.pipe, f * 1.003, t + 0.17, depth * 0.7, 1.64, bar * 2.4, -pan, this.music, f * 0.999)
    })
    for (const pulse of (this.combat ? [0, 2, 3, 5] : [0, 3])) {
      const note = notes[1 + ((pulse + pass + index) % 3)] + (pulse > 2 ? 12 : 0)
      this.tone(this.harp, hz(note), t + beat * pulse, 0.046, 0.014, 2.65, 0.44, this.music)
    }
    melody.forEach((note, i) => {
      const when = t + [0, 3, 5][i] * beat
      const duration = i === melody.length - 1 ? 3.7 : 2.4
      this.tone(this.pipe, hz(note) * 0.997, when, 0.049, 0.23, duration, -0.24, this.music, hz(note))
    })
    if (this.combat) {
      this.drum(t, 0.083, this.music)
      this.drum(t + beat * 3, 0.049, this.music)
      if (index % 4 === 3) this.drum(t + beat * 5, 0.062, this.music)
    }
  }

  ready(key, interval) {
    if (!this.ctx || this.muted) return false
    const t = this.ctx.currentTime
    if (t < this.gates.get(key)) return false
    this.gates.set(key, t + interval)
    return true
  }

  chime(notes, level, spacing = 0.09, length = 1.5) {
    const t = this.ctx.currentTime
    notes.forEach((note, i) => this.tone(this.harp, hz(note), t + i * spacing, level, 0.012, length, i % 2 ? 0.22 : -0.22))
  }

  click() {
    if (this.ready('ui', 0.065)) this.chime([74, 81], 0.035, 0.034, 0.28)
  }

  event(e) {
    const { type, unit: u } = e
    if (type === 'wave') this.combat = true
    if (['clear', 'victory', 'defeat'].includes(type)) this.combat = false
    if (!this.ctx || this.muted || this.paused) return
    const t = this.ctx.currentTime
    const pan = Math.max(-0.65, Math.min(0.65, (e.x || 0) / 35))
    const detune = 0.87 + Math.random() * 0.26
    switch (type) {
      case 'attack':
        if (!this.ready('combat', 0.15)) break
        if (u.type || u.kind === 'mage' || e.chain) {
          const f = u.type === 'frost' ? 850 : 570
          if (u.type === 'blast') this.drum(t, 0.1)
          else this.tone('sine', f * detune, t, 0.035, 0.01, 0.35, pan, this.fx, 210)
          this.sweep(t, 1800, 240, 0.13, 0.36, pan)
        } else {
          this.sweep(t, 850 * detune, 3100, 0.17, 0.25, pan)
          this.tone(this.harp, 210 * detune, t + 0.052, 0.052, 0.004, 0.19, pan, this.fx, 110)
        }
        break
      case 'cast':
        this.sweep(t, 250, 2750, 0.33, 0.84, pan)
        this.chime(u.kind === 'mage' ? [74, 81, 88] : u.kind === 'knight' ? [50, 57, 62] : [57, 64, 69], 0.075, 0.065)
        if (e.slot === 2) this.drum(t, 0.16)
        break
      case 'wave':
        this.drum(t, 0.14)
        this.tone(this.bow, hz(50), t, 0.12, 0.29, 3.2)
        this.tone(this.bow, hz(57), t + 0.32, 0.09, 0.28, 2.7)
        break
      case 'build':
        this.sweep(t, 310, 140, 0.35, 0.52)
        this.chime([50, 62, 69, 74], 0.073, 0.068)
        break
      case 'breach':
        if (!this.ready('breach', 0.6)) break
        this.drum(t, 0.19)
        this.tone(this.bow, 138, t, 0.14, 0.05, 1.65, -0.4, this.fx, 68)
        break
      case 'death':
        if (u.id < 3) this.chime([69, 65, 62, 50], 0.09, 0.16, 2.7)
        if (u.kind === 'boss') this.drum(t, 0.2)
        break
      case 'move':
        if (this.ready('move', 0.18)) this.chime([62, 69], 0.04, 0.046, 0.43)
        break
      case 'clean':
      case 'shop':
      case 'respawn':
        if (u.id < 3) this.chime([74, 81, 86], 0.048)
        break
      case 'sell': this.chime([81, 74], 0.055); break
      case 'clear': this.chime([62, 69, 74, 77, 81], 0.081, 0.115, 2.2); break
      case 'victory': this.chime([50, 57, 62, 66, 69, 74, 78, 81, 86], 0.112, 0.16, 4); break
      case 'defeat': this.chime([65, 62, 57, 53, 50, 38], 0.122, 0.29, 4); break
    }
  }
}
