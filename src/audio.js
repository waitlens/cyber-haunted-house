// Local, procedural sound effects only. The first gesture unlocks Web Audio.
export class Effects {
  constructor(settings) {
    this.settings = settings
  }
  unlock() {
    if (!this.settings.sound || !window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.out = c.createGain()
      const limiter = c.createDynamicsCompressor()
      limiter.threshold.value = -15
      limiter.ratio.value = 8
      this.out.connect(limiter).connect(c.destination)
      this.buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
      const samples = this.buffer.getChannelData(0)
      for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
      this.apply()
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  apply() {
    if (this.ctx)
      this.out.gain.setTargetAtTime(
        this.settings.sound ? this.settings.volume : 0.0001,
        this.ctx.currentTime,
        0.02
      )
  }
  ambience(on) {
    if (!this.ctx) return
    const c = this.ctx
    if (this.wind) {
      this.wind.gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.12)
      this.wind.loop.stop(c.currentTime + 0.75)
      this.wind = null
    }
    if (!on || !this.settings.sound) return
    const loop = c.createBufferSource()
    loop.buffer = this.buffer
    loop.loop = true
    const low = c.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 149
    low.Q.value = 4
    const gain = c.createGain()
    gain.gain.value = 0.0001
    gain.gain.setTargetAtTime(0.254, c.currentTime, 0.7)
    loop.connect(low).connect(gain).connect(this.out)
    loop.start()
    this.wind = { loop, gain }
  }
  burst(type, f1, f2, duration, volume, offset = 0, filter = 0) {
    const c = this.ctx,
      t = c.currentTime + offset
    const noise = type === 'noise',
      gain = c.createGain()
    const source = noise ? c.createBufferSource() : c.createOscillator()
    let freq
    if (noise) {
      source.buffer = this.buffer
      const band = c.createBiquadFilter()
      band.type = 'bandpass'
      band.Q.value = 0.92
      freq = band.frequency
      source.connect(band).connect(gain)
    } else {
      source.type = type
      freq = source.frequency
      if (filter) {
        const throat = c.createBiquadFilter()
        throat.type = 'bandpass'
        throat.frequency.value = filter
        throat.Q.value = 3.6
        source.connect(throat).connect(gain)
      } else source.connect(gain)
    }
    freq.setValueAtTime(f1, t)
    freq.exponentialRampToValueAtTime(f2, t + duration)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(Math.max(0.001, volume), t + Math.min(0.011, duration * 0.2))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    gain.connect(this.bus ?? this.out)
    source.start(t)
    source.stop(t + duration + 0.025)
  }
  play(name, detail = {}) {
    if (!this.ctx || !this.settings.sound) return
    const vol = 1 / (1 + (detail.relative || 0) * 0.287)
    this.bus = null
    if (detail.pan && this.ctx.createStereoPanner) {
      this.bus = this.ctx.createStereoPanner()
      this.bus.pan.value = detail.pan
      this.bus.connect(this.out)
    }
    const pop = (a, b, d, v, o = 0) => this.burst('sine', a, b, d, v * vol, o)
    const hiss = (a, b, d, v, o = 0) => this.burst('noise', a, b, d, v * vol, o)
    switch (name) {
      case 'select':
        pop(618, 248, 0.076, 0.083)
        break
      case 'click':
        hiss(2100, 3400, 0.08, 0.22)
        pop(1921, 710, 0.067, 0.054, 0.03)
        break
      case 'start':
        hiss(932, 94, 0.76, 0.448)
        pop(122, 39, 0.734, 0.51)
        break
      case 'gate':
      case 'open':
        hiss(1530, 310, 0.726, 0.218)
        pop(147, 49, 0.54, 0.32)
        hiss(344, 67, 0.367, 0.417, 0.47)
        break
      case 'end':
        hiss(1558, 70, 1.25, 0.285)
        pop(102, 41, 0.969, 0.214)
        break
      case 'step': {
        const amp = detail.light ? 0.11 : 0.217
        hiss(325 + Math.random() * 267, 84, 0.261, amp)
        pop(104 + Math.random() * 14, 54, 0.165, amp * 0.48)
        hiss(2916, 938, 0.111, amp * 0.146, 0.05)
        break
      }
      case 'heart':
        pop(89, 44, 0.37, 0.2)
        pop(71, 41, 0.26, 0.136, 0.216)
        break
      case 'rustle':
        // Scratch inside the grate, two metallic taps, then a breath.
        hiss(437, 2318, 0.376, 0.325)
        for (const k of [0, 0.176]) {
          hiss(1321, 226, 0.124, 0.422, k + 0.247)
          pop(245, 79, 0.21, 0.28, k + 0.261)
        }
        hiss(703, 231, 1.245, 0.52, 0.55)
        break
      case 'release':
      case 'hide':
        hiss(562, 172, 0.25, 0.446)
        pop(205, 44, 0.217, 0.46)
        hiss(1303, 74, 0.13, 0.258, 0.12)
        break
      case 'warp':
        hiss(108, 3315, 0.525, 0.518)
        pop(417, 72, 0.437, 0.27)
        break
      case 'clear':
        pop(768, 413, 0.24, 0.168)
        break
      case 'found':
        pop(1122, 1963, 0.33, 0.119)
        hiss(3241, 182, 0.465, 0.356)
        break
      case 'scanner':
        for (let i = 0; i < 5; i++) pop(1101, 370, 0.24, 0.15, 0.32 * i)
        break
      case 'tv':
        for (let i = 0; i < 7; i++) hiss(2121, 534, 0.33, 0.235, 0.217 * i + Math.random() * 0.094)
        break
      case 'projector':
        this.burst('sawtooth', 166, 71, 1.06, 0.21 * vol, 0, 868)
        hiss(219, 2388, 0.92, 0.385)
        break
      case 'strobe':
        for (let i = 0; i < 12; i++) hiss(3204, 721, 0.134, 0.293, 0.217 * i)
        break
      case 'strike':
        hiss(2106, 82, 0.524, 0.606)
        pop(144, 32, 0.72, 0.432)
        break
      case 'gasp':
        hiss(718, 2632, 0.552, 0.321)
        this.burst('triangle', 211, 513, 0.431, 0.239)
        break
      case 'scream':
      case 'attack': {
        // A gliding, roughened voice through several resonances, with a short air intake.
        const low = name === 'attack'
        const base = low ? 214 - 98 * detail.strength : 423
        hiss(1071, 3804, 0.278, 0.39)
        hiss(2516, 485, 1.02, 0.336, 0.147)
        if (low) {
          pop(152, 31, 0.983, 0.32 + 0.41 * detail.strength)
          hiss(782, 191, 0.89, 0.614)
        }
        for (let i = 0; i < 3; i++) {
          const formant = [835, 1370, 2735][i],
            pitch = base * (1 + Math.random() * 0.067)
          this.burst('sawtooth', pitch * 0.62, pitch * 1.73, 0.472, 0.35 * vol, 0.045 + i * 0.012, formant)
          this.burst('sawtooth', pitch * 1.54, pitch * 0.77, 1.261, 0.49 * vol, 0.202 + i * 0.013, formant)
          this.burst('sawtooth', pitch * 1.43, pitch * 0.64, 1.173, 0.12 * vol, 0.495 + i * 0.015, formant)
        }
        break
      }
    }
  }
}
