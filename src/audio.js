// All effects are synthesized locally. Short mono clips are cached at voice bandwidth.
// A stereo room and the gain/panner for each source are applied at playback.
const rate = 24000
const tau = Math.PI * 2
const { sin, exp, cos, min, max, random } = Math
const noise = () => random() * 2 - 1

// Damped resonators model a small cavity, a floorboard, or a vocal tract.
function resonator(hz, width) {
  const r = exp((-Math.PI * width) / rate)
  const a = 2 * r * cos((tau * hz) / rate)
  let u = 0,
    v = 0
  return (x) => {
    const y = (1 - r) * x + a * u - r * r * v
    v = u
    u = y
    return y
  }
}

function clip(name) {
  const bed = name === 'hum'
  const pcm = new Float32Array((bed ? 6 : 4) * rate)
  let tail = 0
  function add(start, duration, sample) {
    const first = Math.round(start * rate)
    const count = Math.min(Math.round(duration * rate), pcm.length - first)
    for (let i = 0; i < count; i++) pcm[first + i] += sample(i / rate, i / count)
    tail = max(tail, first + count)
  }
  function rustle(at, len, pitch, volume, width = pitch * 0.6, attack = 0.014) {
    const band = resonator(pitch, width)
    add(at, len, (t, u) => volume * min(1, t / attack) * (1 - u) ** 2 * band(noise()))
  }
  function knock(at, amp = 1, pitch = 1) {
    rustle(at, 0.052, pitch * 2698, 0.136 * amp, 1051, 0.002)
    rustle(at, 0.159, pitch * 382, 0.097 * amp, 94, 0.003)
    rustle(at + 0.006, 0.223, 123 * pitch, 0.038 * amp, 55, 0.011)
  }
  function drop(at, scale) {
    // A tiny air bubble resonates faster as it shrinks after impact.
    let phase = 0
    const hz = (540 + 373 * random()) * scale
    rustle(at, 0.065, 3860, 0.129, 1610, 0.001)
    add(at, 0.143, (t) => {
      phase += ((tau * hz) / rate) * (0.73 + 0.57 * (1 - exp(-31 * t)))
      return sin(phase) * min(1, t * 591) * exp(-50 * t) * 0.111
    })
    rustle(at + 0.019, 0.216, 481, 0.018, 343)
  }
  function creak(at, len) {
    // Stick-slip friction. Each slip excites several board resonances.
    const low = resonator(179 + noise() * 30, 29)
    const mid = resonator(484 + noise() * 56, 37)
    const high = resonator(1260, 193)
    let next = 0,
      friction = 0,
      spike = 0
    add(at, len, (t, u) => {
      if (t >= next) {
        spike = 0.63 + random()
        next = t + (0.0034 + 0.013 * u + 0.003 * sin(t * 27)) * (1 + noise() * 0.41)
      }
      friction = 0.87 * friction + 0.13 * noise()
      spike *= 0.76
      const x = friction + spike
      return (
        (low(x) * 0.18 + mid(x) * 0.31 + high(x) * 0.19) *
        sin(Math.PI * u) ** 0.7 *
        (0.66 + 0.34 * sin(t * 32 + sin(t * 11)))
      )
    })
  }

  // Irregular glottal closures excite three formants. Unvoiced syllables use
  // the same tract with an air stream instead of pulses.
  function voice(at, duration, kind, gain) {
    const rasp = kind === 'rattle',
      breath = kind === 'whisper'
    const a = resonator(rasp ? 429 : 782, rasp ? 96 : 138)
    const b = resonator(breath ? 2005 : 1247, 166)
    const c = resonator(2812, 249)
    let next = 0,
      closure = 0,
      amplitude = 0,
      previous = 0
    add(at, duration, (t, u) => {
      if (t >= next) {
        const pitch = rasp
          ? (31 + 8 * sin(21 * t) + 6 * noise()) * (1.07 - u * 0.57)
          : 196 + 153 * sin(3.1 * u) + 29 * sin(3.8 * u) + 11 * sin(37 * t) + 8 * noise()
        next = t + 1 / pitch
        amplitude = 0.77 + 0.18 * noise()
        closure = 1
      }
      closure *= rasp ? 0.974 : 0.889
      const air = noise()
      const turbulence = air - previous * 0.82
      previous = air
      const x = breath ? air : closure * (amplitude + 0.81 * air) + 0.052 * turbulence
      const articulation = breath ? 0.31 + 0.69 * sin(t * 10 + sin(t * 16)) ** 2 : 1
      const env = min(1, t / (breath ? 0.22 : 0.077)) * (1 - u ** 2) * articulation
      return gain * (0.27 * a(x) + 0.58 * b(x) + 0.49 * c(x)) * env
    })
  }
  switch (name) {
    case 'hum': {
      // The electrical cabinet and air in the ducts. Integer cycles at the loop seam.
      const vent = resonator(77, 87),
        air = resonator(322, 266)
      add(0, 6, (t, u) => {
        const fade = min(1, u * 23, (1 - u) * 23)
        const current = 0.071 * sin(50 * tau * t) + 0.021 * sin(100 * tau * t + sin(tau * u * 4))
        return (
          (current + 0.016 * sin(299 * tau * u)) * (0.78 + 0.14 * cos(u * 3 * tau)) +
          fade * (0.006 * vent(noise()) + 0.013 * air(noise()))
        )
      })
      break
    }
    case 'drop':
      drop(0, 1)
      if (random() < 0.58) drop(0.17 + random() * 0.49, 0.761)
      break
    case 'drips':
    case 'hair':
      for (const t of [0, 0.17, 0.59, 0.74, 1.29]) drop(t, 0.65 + 0.27 * t)
      rustle(0, 1.36, 3754, 0.045, 2178, 0.45)
      if (name === 'hair') {
        creak(0.21, 0.48)
        voice(0.13, 1.37, 'whisper', 0.34)
      }
      break
    case 'paper':
      for (let i = 0; i < 13; i++) {
        rustle(0.04 * i, 0.11, 2603 + 572 * noise(), 0.092, 1670, 0.004)
      }
      rustle(0.09, 0.52, 981, 0.064, 549, 0.118)
      break
    case 'knock':
      for (const t of [0, 0.246, 0.92]) {
        knock(t, 1.3, 0.74)
        rustle(t + 0.012, 0.403, 157, 0.074, 64, 0.008)
      }
      break
    case 'tap':
      knock(0, 1.69, 0.77)
      rustle(0.01, 0.26, 153, 0.083, 64, 0.008)
      break
    case 'pat':
      for (const t of [0, 0.145]) {
        rustle(t, 0.088, 1243, 0.23, 963, 0.002)
        knock(t, 0.81, 1.27)
      }
      break
    case 'squeal':
      // A tiny, sliding rubber squeak punctuates the human yelp.
      voice(0, 0.48, 'cry', 0.82)
      add(0.31, 0.44, (t, u) => 0.083 * sin(Math.PI * u) * sin(tau * t * (1075 - 312 * u + 14 * sin(t * 39))))
      knock(0.69, 0.89, 0.69)
      break
    case 'shutter':
      knock(0, 0.82, 2.85)
      rustle(0.024, 0.092, 4821, 0.24, 2180, 0.001)
      knock(0.121, 0.98, 2.1)
      rustle(0.155, 0.32, 1120, 0.082, 340)
      break
    case 'ignite':
      rustle(0, 0.23, 4309, 0.12, 1361, 0.01)
      rustle(0.19, 1.65, 492, 0.13, 457, 0.36)
      for (let i = 0; i < 20; i++) knock(0.54 + 1.32 * random(), 0.045, 1.8)
      break
    case 'slam':
      rustle(0, 0.18, 461, 0.24, 251, 0.138)
      knock(0.119, 1.55, 0.62)
      knock(0.202, 0.74)
      rustle(0.118, 0.633, 93, 0.067, 37)
      break
    case 'lock':
      knock(0, 0.97, 1.72)
      knock(0.16, 0.88, 1.46)
      creak(0.18, 0.21)
      break
    case 'phase':
      rustle(0, 0.72, 163, 0.094, 97, 0.37)
      voice(0, 0.85, 'whisper', 0.23)
      rustle(0.61, 0.41, 2616, 0.18, 846, 0.071)
      break
    case 'call':
      voice(0, 0.319, 'cry', 0.43)
      voice(0.32, 0.437, 'cry', 0.49)
      break
    case 'rattle':
      knock(0, 0.51, 1.41)
      voice(0.045, 1.73, 'rattle', 0.634)
      voice(0.709, 1.4, 'whisper', 0.24)
      break
    case 'step':
    case 'barefoot': {
      const boot = name === 'step'
      rustle(0, 0.129, boot ? 119 : 196, 0.069, 75, 0.004)
      rustle(0.02, 0.157, 463, 0.057)
      rustle(0.094, 0.165, 1174, 0.044, 641, 0.029)
      rustle(0.073, 0.164, 2670, 0.037)
      if (boot) knock(0.008, 0.43, 0.81 + noise() * 0.1)
      else rustle(0.152, 0.28, 344, 0.032)
      break
    }
    case 'heart':
      rustle(0, 0.175, 72, 0.063, 33, 0.022)
      rustle(0.172, 0.186, 63, 0.038, 52)
      break
    case 'gate':
    case 'open':
      knock(0, 0.54)
      rustle(0.04, 0.653, 315, 0.071, 151, 0.143)
      creak(0.048, 0.508)
      knock(0.499, 1, 0.716)
      break
    case 'creak':
      creak(0, 1.086)
      break
    case 'rustle':
      rustle(0, 0.31, 1318, 0.173)
      knock(0.276, 0.68)
      knock(0.515, 0.5, 0.863)
      voice(0.572, 1.109, 'whisper', 0.19)
      break
    case 'hide':
    case 'release':
      creak(0, 0.338)
      knock(0.185, 0.929, 0.732)
      break
    case 'warp':
    case 'whisper':
    case 'projector':
      voice(0, name === 'warp' ? 0.647 : 1.416, 'whisper', 0.326)
      if (name === 'projector') voice(0.445, 1.46, 'rattle', 0.29)
      break
    case 'found':
    case 'strike':
    case 'attack':
      rustle(0, 0.471, 489, 0.113)
      rustle(0.066, 0.633, 79, 0.082, 49, 0.061)
      voice(0.072, name === 'strike' ? 0.931 : 1.672, 'rattle', 0.728)
      voice(0.403, 1.072, 'whisper', 0.238)
      break
    case 'emerge':
      creak(0, 0.56)
      voice(0.416, 1.79, 'rattle', 0.527)
      voice(0.988, 1.03, 'whisper', 0.173)
      break
    case 'gasp':
      voice(0, 0.413, 'whisper', 0.51)
      break
    case 'scream':
      voice(0, 0.81, 'cry', 0.837)
      voice(0.337, 0.842, 'whisper', 0.288)
      break

    case 'tv':
      // An oxidised contact and intermittent snow, heard from the cabinet.
      knock(0, 0.72, 1.24)
      for (let i = 0; i < 6; i++) rustle(0.1 + i * 0.264 + random() * 0.102, 0.438, 1997, 0.121)
      break
    case 'strobe':
      for (const t of [0, 0.117, 0.638, 1.276, 1.435]) {
        knock(t, 0.34, 1.29)
        rustle(t, 0.256, 747, 0.035, 204)
      }
      break
    case 'scanner':
    case 'start':
    case 'end':
      // Tape transport: latch, pinch roller, capstan settling.
      knock(0, 0.596, 1.381)
      knock(0.172, 0.762)
      rustle(0.091, 0.825, 266, 0.056, 123, 0.169)
      rustle(0.15, 0.712, 2691, 0.041)
      break
    case 'select':
      rustle(0, 0.159, 2933, 0.097, 1380)
      break
    case 'click':
    case 'clear':
      knock(0, 0.43, 1.944)
      rustle(0.054, 0.054, 2131, 0.109)
      break
    default:
      return null
  }
  return pcm.subarray(0, tail)
}

export class Effects {
  constructor(settings) {
    this.settings = settings
    this.cache = new Map()
    this.loops = new Set()
  }
  unlock() {
    if (!this.settings.sound || !window.AudioContext) return
    if (!this.ctx) this.setup(new AudioContext())
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  setup(c) {
    this.ctx = c
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.ratio.value = 6
    this.out = c.createGain()
    this.out.connect(limiter).connect(c.destination)
    // A shared pair of dark early reflections. No polling or repeating event timers.
    this.room = c.createGain()
    this.room.connect(this.out)
    for (const [delay, pan] of [
      [0.073, -0.7],
      [0.127, 0.61],
    ]) {
      const tap = c.createDelay(0.16),
        damp = c.createBiquadFilter(),
        echo = c.createGain()
      tap.delayTime.value = delay
      damp.type = 'lowpass'
      damp.frequency.value = 2492
      echo.gain.value = 0.212
      this.room.connect(tap).connect(damp).connect(echo)
      echo.connect(tap)
      if (c.createStereoPanner) {
        const stereo = c.createStereoPanner()
        stereo.pan.value = pan
        echo.connect(stereo).connect(this.out)
      } else echo.connect(this.out)
    }
    this.apply()
  }
  apply() {
    if (this.ctx)
      this.out.gain.setTargetAtTime(
        this.settings.sound ? this.settings.volume : 0,
        this.ctx.currentTime,
        0.018
      )
  }
  sample(name, period = 0) {
    // Reuse the silence-padded loops between sessions as well as the one-shots.
    const key = period ? name + '/' + period : name
    if (!this.cache.has(key)) {
      const pcm = clip(name)
      if (!pcm) return null
      const audio = this.ctx.createBuffer(1, Math.max(pcm.length, Math.round(period * rate)), rate)
      audio.copyToChannel(pcm, 0)
      this.cache.set(key, audio)
    }
    return this.cache.get(key)
  }
  ambience(on) {
    if (!this.ctx) return
    const c = this.ctx,
      now = c.currentTime
    if (this.scene) {
      this.scene.gain.cancelScheduledValues(now)
      this.scene.gain.setTargetAtTime(0, now, 0.067)
      for (const loop of this.loops) loop.stop(now + 0.44)
      this.loops.clear()
      this.scene = null
    }
    if (!on || !this.settings.sound) return
    this.scene = c.createGain()
    this.scene.connect(this.room)
    this.scene.gain.setValueAtTime(0, now)
    this.scene.gain.setTargetAtTime(1, now, 0.527)
    // Independent long loops, so a second drip doesn't predict the next creak.
    for (const [name, gap, pan, gain] of [
      ['hum', 0, 0, 0.43],
      ['drop', 5.109, -0.58, 0.46],
      ['drop', 8.734, 0.73, 0.32],
      ['creak', 13.972, -0.31, 0.25],
      ['whisper', 19.394, 0.46, 0.41],
    ]) {
      const source = c.createBufferSource()
      source.buffer = this.sample(name, gap)
      source.loop = true
      source.playbackRate.value = 1 + pan * 0.196
      this.connect(source, gain, pan)
      source.start(now + gap * (0.32 + random() * 0.56))
      this.loops.add(source)
    }
  }
  connect(source, gain, pan) {
    const c = this.ctx,
      volume = c.createGain()
    volume.gain.value = gain
    source.connect(volume)
    if (pan && c.createStereoPanner) {
      const channel = c.createStereoPanner()
      channel.pan.value = pan
      volume.connect(channel).connect(this.scene ?? this.room)
    } else volume.connect(this.scene ?? this.room)
  }
  play(name, detail = {}) {
    if (!this.ctx || !this.settings.sound) return
    const sample = this.sample(name === 'step' && detail.light ? 'barefoot' : name)
    if (!sample) return
    const source = this.ctx.createBufferSource()
    source.buffer = sample
    source.playbackRate.value = 1 + noise() * (name === 'step' ? 0.123 : 0.061)
    const strength = detail.light ? 0.48 : detail.strength ? 0.7 + detail.strength * 0.4 : 1
    this.connect(source, strength / (1 + (detail.relative || 0) * 0.287), detail.pan)
    source.start()
  }
}
