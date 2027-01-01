import { gates, propTypes, END, START, tiles, walls, pillars, dir, BOUNDS, zone, zones } from './level.js'

const palette = { hide: '#922c23', trap: '#3c593f', scene: '#9c692a' }
const font = '"Noto Serif CJK SC","Songti SC", SimSun,serif'
// Label anchors point into the unused space between the turns in the floor plan.
const labels = [
  [2.26, 14.1, 1],
  [6.27, 0.18, 1],
  [18.28, 7.13, 1],
  [13.74, 18.47, -1],
  [29.72, 11.63, -1],
  [25.74, 1.51, -1],
]
export function fitPlan(w, h, pad = 46, zoom = 1, dx = 0, dy = 0) {
  const scale = Math.min((w - pad * 2) / BOUNDS.width, (h - pad * 2) / BOUNDS.height) * zoom
  const x = w * 0.5 + dx - 16 * scale,
    z = h * 0.5 + dy - 10 * scale
  return {
    scale,
    x,
    z,
    world: (u, v) => ({ x: (u - x) / scale, z: (v - z) / scale }),
    screen: (p) => ({ x: x + p.x * scale, y: z + p.z * scale }),
  }
}
function line(g, x, z, u, v, color, width) {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.moveTo(x, z)
  g.lineTo(u, v)
  g.stroke()
}
function circle(g, x, z, r, fill, stroke, width) {
  g.beginPath()
  g.arc(x, z, r, 0, Math.PI * 2)
  if (fill) {
    g.fillStyle = fill
    g.fill()
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.stroke()
  }
}
export function drawPlan(g, view, layout, route, opts = {}) {
  const { scale, x, z } = view
  const pix = 1 / scale,
    edit = !!opts.edit
  g.save()
  g.letterSpacing = '0px'
  g.translate(x, z)
  g.scale(scale, scale)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'miter'
  g.lineCap = 'butt'
  const rect = (x, z, w, h, color) => {
    g.fillStyle = color
    g.fillRect(x, z, w, h)
  }
  for (const t of tiles) {
    rect(t.x - 2, t.z - 2, 4.02, 4.02, '#f2e8ccde')
    g.strokeStyle = '#baa9885c'
    g.lineWidth = pix
    for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) g.strokeRect(t.x + i, t.z + j, 1, 1)
    g.strokeStyle = '#a89a772f'
    g.strokeRect(t.x - 2, t.z - 2, 4, 4)
  }
  for (const b of walls) {
    g.save()
    g.translate(b.x, b.z)
    g.rotate(-dir(b))
    rect(-2.07, -0.146, 4.14, 0.29, '#4a4132')
    rect(-1.99, 0.035, 3.98, 0.073, '#766c52')
    for (let i = -2; i <= 2; i++) rect(i - 0.05, -0.12, 0.106, 0.234, '#c8b895')
    g.restore()
  }
  for (const b of gates) {
    g.save()
    g.translate(b.x, b.z)
    g.rotate(-dir(b))
    for (const k of [-1, 1]) {
      rect(k * 1.57 - 0.47, -0.296, 0.94, 0.592, '#45382d')
      rect(1.17 * k - 0.08, -0.31, 0.16, 0.62, b.end ? '#9a3b24' : '#847149')
    }
    g.restore()
  }
  for (const b of pillars) rect(b.x - 0.219, b.z - 0.219, 0.438, 0.438, '#4a4132')
  if (scale > 11) {
    g.save()
    const active = opts.player && zone(opts.player)
    const fs = edit ? Math.min(16 * pix, Math.max(11 * pix, 0.72)) : 0.786
    labels.forEach(([x, z, side], i) => {
      const highlight = active === zones[i]
      const color = highlight ? '#891f1a' : '#484231'
      const end = x + side * 1.21
      line(g, x, z, end, z, highlight ? color : '#6e5e40', 1.21 * pix)
      rect(x - 0.078, z - 0.078, 0.156, 0.156, color)
      g.font = 'bold ' + fs + 'px ' + font
      g.textAlign = side < 0 ? 'right' : 'left'
      g.fillStyle = color
      g.fillText('0' + (i + 1) + '  ' + zones[i], end + side * 0.315, z - 0.023, 5.31)
    })
    g.restore()
  }
  if (route) {
    g.beginPath()
    route.points.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)))
    g.lineWidth = pix * 5
    g.strokeStyle = '#97231219'
    g.stroke()
    g.lineWidth = pix * 1.94
    g.strokeStyle = '#923422'
    g.setLineDash([0.315, 0.18])
    g.stroke()
    g.setLineDash([])
    for (let d = 2.48; d < route.length - 1; d += 4.73) {
      const p = route.at(d),
        b = route.at(d + 0.2)
      g.save()
      g.translate(p.x, p.z)
      g.rotate(Math.atan2(b.z - p.z, b.x - p.x))
      g.fillStyle = '#8f2f1d'
      g.beginPath()
      g.moveTo(0.319, 0)
      g.lineTo(-0.234, -0.213)
      g.lineTo(-0.135, 0)
      g.lineTo(-0.234, 0.213)
      g.fill()
      g.restore()
    }
  }
  if (edit) {
    layout.waypoints.forEach((p, i) => {
      const selected = i === opts.pin
      const r = Math.max(0.359, pix * 7.33)
      circle(g, p.x, p.z, r, selected ? '#2c3025' : '#8c3023', selected ? '#fff' : '#f6edd0', pix * 1.42)
      g.fillStyle = selected ? 'white' : '#f5e6c5'
      g.font = 'bold ' + r * 1.27 + 'px monospace'
      g.fillText(String(i + 1), p.x, p.z + 0.02)
    })
  }
  function item(p, place = false) {
    const data = propTypes[p.kind],
      wide = data.width,
      deep = data.depth
    const active = opts.selected === p.id
    const color = place ? (opts.invalid ? '#c73514' : '#28271c') : active ? '#17170c' : palette[data.type]
    g.save()
    g.translate(p.x, p.z)
    g.rotate(-dir(p))
    if (place || active) {
      g.strokeStyle = color
      g.lineWidth = 2 * pix
      g.setLineDash([0.189, 0.089])
      g.strokeRect(-wide / 2 - 0.139, -deep / 2 - 0.139, wide + 0.278, deep + 0.278)
      g.setLineDash([])
    }
    rect(-wide / 2, -deep / 2, wide, deep, '#f1e2bc')
    rect(-wide / 2, -deep / 2, wide, deep, color + '36')
    g.strokeStyle = color
    g.lineWidth = pix * 1.41
    g.strokeRect(-wide / 2, -deep / 2, wide, deep)
    rect(-wide * 0.29, deep / 2 - 0.048, wide * 0.58, 0.092, color)
    const s = Math.min(wide, deep) * 0.5
    g.lineWidth = pix
    if (p.kind === 'locker' || p.kind === 'vent') {
      for (let i = -1; i <= 1; i++) line(g, -wide * 0.31, i * 0.17, wide * 0.31, i * 0.17, color, pix * 1.19)
      if (p.kind === 'locker') rect(0.28, 0.23, 0.168, 0.105, color)
    } else if (p.kind === 'cart' || p.kind === 'altar') {
      rect(-wide * 0.401, -0.185, wide * 0.802, 0.37, color + '72')
      for (const side of [-1, 1]) rect(wide * 0.296 * side, -0.3, 0.059, 0.6, color)
    } else if (p.kind === 'well' || p.kind === 'umbrella') {
      circle(g, 0, 0, s * 0.819, null, color, 1.39 * pix)
      circle(g, 0, 0, s * 0.477, p.kind === 'well' ? color : null, color, pix)
      if (p.kind === 'umbrella')
        for (let j = 0; j < 8; j++) {
          line(
            g,
            0,
            0,
            Math.cos((j * Math.PI) / 4) * s * 0.83,
            Math.sin((j * Math.PI) / 4) * s * 0.83,
            color,
            pix
          )
        }
    } else if (p.kind === 'projector' || p.kind === 'desk') {
      g.strokeRect(-wide * 0.32, -0.34, wide * 0.64, 0.55)
      if (p.kind === 'projector') line(g, -0.148, 0.052, 0.126, -0.174, color, 1.25 * pix)
      else rect(-0.168, 0.262, 0.336, 0.19, color)
    } else if (p.kind === 'tv') {
      g.strokeRect(-wide * 0.34, -0.26, wide * 0.68, 0.48)
      rect(-0.243, -0.02, 0.41, 0.047, color)
    } else {
      circle(g, 0, 0, s * 0.65, null, color, 1.29 * pix)
      circle(g, 0, 0, s * 0.214, color)
    }
    if (active || place) {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(-0.146, deep / 2 + 0.22)
      g.lineTo(0.146, deep / 2 + 0.22)
      g.lineTo(0, deep / 2 + 0.436)
      g.fill()
    }
    g.restore()
  }
  for (const p of layout.props) if (p.id !== opts.preview?.id && (edit || opts.asGhost)) item(p)
  if (opts.preview) item(opts.preview, true)
  for (const [name, p, k] of [
    ['入口', START, 1],
    ['出口', END, -1],
  ]) {
    circle(g, p.x, p.z, 0.316, '#831f18', '#f3e0b6', pix)
    g.fillStyle = '#7f2c22'
    g.font = 'bold ' + Math.max(0.464, (edit ? 12 : 21) * pix) + 'px ' + font
    g.fillText(name, p.x, p.z + 1.999 * k)
  }
  for (const v of opts.starts ?? []) {
    circle(g, v.x, v.z, Math.max(0.371, 6 * pix), v.invalid ? '#54100a' : v.role.color, '#fff6df', pix)
    g.font = 'bold ' + Math.max(0.48, 10 * pix) + 'px ' + font
    g.fillStyle = '#fff6df'
    g.fillText(v.role.name.at(-1), v.x, v.z)
  }
  if (opts.player) {
    const p = opts.player
    for (const item of opts.markers ?? []) {
      circle(g, item.x, item.z, 0.83, '#f2dabd', '#942d1c', pix * 3)
      g.fillStyle = '#84291d'
      g.font = 'bold .88px ' + font
      g.fillText(item.label, item.x, item.z)
    }
    if (opts.origin) circle(g, opts.origin.x, opts.origin.z, 0.45, null, '#92261e', 3 * pix)
    if (opts.sound) circle(g, opts.sound.x, opts.sound.z, 0.62, '#8b39252a', '#752819', 2 * pix)
    for (const v of opts.guests ?? []) {
      if (v.state === 'leave') continue
      if (opts.tracked === v) circle(g, v.x, v.z, 0.64, null, '#812017', 3 * pix)
      circle(g, v.x, v.z, 0.45, v.role.color, '#fff6df', 2 * pix)
      if (v.faint) circle(g, v.x, v.z, 0.68, null, '#912919', 3 * pix)
      g.font = 'bold ' + Math.max(0.51, 13 * pix) + 'px ' + font
      g.fillStyle = '#fff6df'
      g.fillText(v.faint ? '晕' : v.name.at(-1), v.x, v.z)
    }
    g.translate(p.x, p.z)
    g.rotate(-p.yaw)
    g.fillStyle = '#9d271f43'
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(-1.65, -2.73)
    g.lineTo(1.65, -2.73)
    g.fill()
    g.beginPath()
    g.moveTo(0, -0.79)
    g.lineTo(0.52, 0.59)
    g.lineTo(0, 0.36)
    g.lineTo(-0.52, 0.59)
    g.closePath()
    g.fillStyle = opts.asGhost ? '#972a1d' : '#2f4736'
    g.fill()
    g.strokeStyle = '#fff'
    g.lineWidth = 1.7 * pix
    g.stroke()
  }
  g.restore()
}
