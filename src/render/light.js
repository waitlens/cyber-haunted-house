import * as T from 'three'
import { BOUNDS, boundsOf, clamp, fixed, mix, propTypes } from '../level.js'

export function rng(seed = 1) {
  let n = seed
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}
function texture(bytes, w, h, repeat = false) {
  const tex = new T.DataTexture(bytes, w, h)
  tex.minFilter = tex.magFilter = T.LinearFilter
  if (repeat) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.generateMipmaps = true
    tex.minFilter = T.LinearMipmapLinearFilter
  }
  tex.needsUpdate = true
  return tex
}
export function grimeTexture() {
  const size = 512,
    rand = rng(30)
  const buf = new Uint8Array(size * size * 4)
  function octave(period) {
    const data = Float32Array.from({ length: period * period }, rand)
    const get = (u, v) => data[(u % period) + period * (v % period)]
    const ease = t => t * t * (3 - 2 * t)
    return (x, y) => {
      const u = (x * period) / size,
        v = (y * period) / size,
        i = Math.floor(u),
        j = Math.floor(v)
      const a = ease(u - i),
        b = ease(v - j)
      return mix(mix(get(i, j), get(i + 1, j), a), mix(get(i, j + 1), get(i + 1, j + 1), a), b)
    }
  }
  const [a, b, c, d, e, f] = [5, 12, 29, 63, 118, 256].map(octave)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const fine = (e(x, y) + f(x, y) + rand()) / 3
      const stain = 0.35 * a(x, y) + 0.23 * b(x, y) + 0.165 * c(x, y) + 0.119 * d(x, y) + 0.136 * fine
      const drip = 0.41 * a(x, y * 0.25) + 0.33 * c(x, y * 0.25) + 0.19 * e(x, y * 0.25) + 0.07 * fine
      buf[i] = clamp((stain - 0.16) * 373, 0, 255)
      buf[i + 1] = 255 * fine
      buf[i + 2] = clamp((drip - 0.19) * 410, 0, 255)
      buf[i + 3] = clamp(245 * (0.42 * c(x, y) + 0.34 * d(x, y) + 0.24 * fine), 0, 255)
    }
  for (let i = 0; i < 1200; i++) {
    const x = rand() * size,
      z = rand() * size,
      angle = rand() * Math.PI
    for (let j = 0, l = 3 + rand() ** 4 * 94; j < l; j++) {
      const k =
        (((Math.floor(z + j * Math.cos(angle)) + size) % size) * size +
          ((Math.floor(x + j * Math.sin(angle)) + size) % size)) *
        4
      if (rand() < 0.85) buf[k + 1] = rand() > 0.82 ? 16 : 237
    }
  }
  return texture(buf, size, size, true)
}

// Inset the proxies so the faces of a cupboard can still catch the light.
// The thin or open furniture casts a weaker shadow than a wall or a door.
function casters(props) {
  const opacity = { scanner: 0.21, strobe: 0.26, doll: 0.47, desk: 0.58, cart: 0.51, umbrella: 0.46 }
  const list = fixed.map(box => ({ ...box, height: 3.57, density: 0.82 }))
  for (const item of props) {
    const { left, right, top, bottom } = boundsOf(item)
    const inset = item.kind === 'projector' ? 0.18 : 0.083
    list.push({
      left: left + inset, right: right - inset, top: top + inset, bottom: bottom - inset,
      height: propTypes[item.kind].height * (item.kind === 'well' ? 0.64 : 0.92),
      density: opacity[item.kind] ?? 0.84,
    })
  }
  return list
}

// Intersect the light-to-texel ray with all nearby boxes once, then test just
// the lower two slices. Short clips near the tips of shadows fade out.
function shadowStrength(blocks, x, y, z, u, v, occlusion) {
  const ix = 1 / (u - x || 1e-8), iz = 1 / (v - z || 1e-8)
  occlusion[0] = occlusion[1] = 0
  for (const b of blocks) {
    const entry = Math.max(0, ((ix < 0 ? b.right : b.left) - x) * ix, ((iz < 0 ? b.bottom : b.top) - z) * iz)
    const exit = Math.min(1, ((ix < 0 ? b.left : b.right) - x) * ix, ((iz < 0 ? b.top : b.bottom) - z) * iz)
    if (exit <= entry) continue
    const through = b.density * Math.min(1, (exit - entry) * 9)
    const floor = clamp((b.height - y * (1 - exit)) * 4.2, 0, 1)
    const middle = clamp((b.height - y * (1 - exit) - 1.15 * exit) * 3.4, 0, 1)
    occlusion[0] = Math.max(occlusion[0], through * floor)
    occlusion[1] = Math.max(occlusion[1], through * middle)
  }
}

// Four horizontal slices store irradiance and occlusion. Lights are baked once per layout.
// Dynamic flashlights, highlights, fog and full-screen interference stay on the GPU.
export function bakeLights(sources, props) {
  const scale = 9,
    w = BOUNDS.width * scale,
    h = BOUNDS.height * scale
  const buf = new Uint8Array(w * h * 16)
  const light = new Float32Array(w * h * 16)
  const heights = [0, 1.15, 2.31, 3.55]
  const index = (i, j, s) => 4 * ((s * h + j) * w + i)
  function paint(l, r, t, b, callback) {
    const u = Math.max(0, Math.floor((l + 2) * scale)),
      v = Math.max(0, Math.floor((t + 2) * scale))
    const u1 = Math.min(w, Math.ceil((r + 2) * scale)),
      v1 = Math.min(h, Math.ceil((b + 2) * scale))
    for (let j = v; j < v1; j++)
      for (let i = u; i < u1; i++) callback(i, j, (i + 0.5) / scale - 2, (j + 0.5) / scale - 2)
  }
  for (let i = 0; i < light.length; i += 4) light[i + 3] = 1
  const blocks = casters(props)
  const occlusion = [0, 0, 0, 0]
  for (const { x, y, z, tint, reach, power, windowAngle } of sources) {
    const nearby = blocks.filter(b =>
      b.left < x + reach && b.right > x - reach && b.top < z + reach && b.bottom > z - reach &&
      (x < b.left || x > b.right || z < b.top || z > b.bottom || y > b.height)
    )
    const sin = Math.sin(windowAngle ?? 0), cos = Math.cos(windowAngle ?? 0)
    paint(x - reach, x + reach, z - reach, z + reach, (i, j, u, v) => {
      const d2 = (x - u) ** 2 + (z - v) ** 2
      if (d2 > reach * reach) return
      shadowStrength(nearby, x, y, z, u, v, occlusion)
      // The barred courtyard windows cast oblique strips onto the floor.
      // Bake them at edit time into the same grid used by the overhead lamps.
      if (windowAngle != null) {
        const depth = (u - x) * sin + (v - z) * cos
        const lateral = (u - x) * cos - (v - z) * sin + depth * 0.315
        if (depth > 0.375 && depth < 3.54 && Math.abs(lateral) < 1.15) {
          const bars = Math.abs(Math.sin(lateral * 8.35)) * Math.abs(Math.sin((depth - 0.375) * 2.978))
          const pane = clamp((bars - 0.107) * 1.59, 0, 1)
          const sun = (0.028 + 0.826 * pane) * (1 - occlusion[0]) * Math.min(1, (3.54 - depth) * 2.3)
          const k = index(i, j, 0)
          for (let n = 0; n < 3; n++) light[k + n] += sun * tint[n]
        }
      }
      for (let s = 0; s < 4; s++) {
        const k = index(i, j, s)
        const falloff = Math.max(0, 1 - (d2 + (y - heights[s]) ** 2) / (reach * reach))
        const value = power * falloff ** 3 * (1 - occlusion[s])
        for (let n = 0; n < 3; n++) light[k + n] += value * tint[n]
      }
    })
  }
  for (const b of [...fixed, ...props.map(boundsOf)]) {
    paint(b.left - 1, b.right + 1, b.top - 1, b.bottom + 1, (i, j, u, v) => {
      const d = Math.hypot(Math.max(0, b.left - u, u - b.right), Math.max(0, b.top - v, v - b.bottom))
      const ao = 1 - 0.85 * Math.exp(-d * 4.75)
      const k = index(i, j, 0)
      light[k + 3] = Math.min(light[k + 3], ao)
    })
  }
  for (let i = 0; i < light.length; i += 4) {
    for (let k = 0; k < 3; k++) buf[i + k] = Math.min(255, Math.round(97 * light[i + k]))
    buf[i + 3] = light[i + 3] * 255
  }
  return texture(buf, w, h * 4)
}
