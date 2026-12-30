import * as T from 'three'
import { rng } from './light.js'

const fonts = '"Noto Sans CJK SC", "Microsoft YaHei", sans-serif'
const cyan = '#76fff2',
  pink = '#ff2246'
export function canvasMap(w, h, painter) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  painter?.(ctx, w, h)
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 1
  return map
}
const plane = new T.PlaneGeometry(1, 1)
export function placard(parent, map, width, height, x, y, z, yaw = 0, alpha = true) {
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: alpha,
    depthWrite: !alpha,
    alphaTest: alpha ? 0.055 : 0,
  })
  const obj = new T.Mesh(plane, mat)
  obj.position.set(x, y, z)
  obj.rotation.y = yaw
  obj.scale.set(width, height, 1)
  parent.add(obj)
  return obj
}
export function heading(title, flip = false) {
  return canvasMap(768, 160, (g, w, h) => {
    g.fillStyle = '#070a12'
    g.fillRect(0, 0, w, h)
    const color = flip ? pink : cyan
    g.fillStyle = color
    g.shadowColor = color
    g.shadowBlur = 11
    g.font = 'bold 119px ' + fonts
    g.fillText(title, w / 2, h / 2 - 6, 535)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const x = w / 2 + s * (298 + i * 29)
        g.strokeStyle = color
        g.lineWidth = 10
        g.beginPath()
        g.moveTo(x + 13 * s, 57)
        g.lineTo(x, 83)
        g.lineTo(x - 13 * s, 57)
        g.stroke()
      }
    }
  })
}
export function wallNumber(n, text) {
  return canvasMap(384, 384, (g, w, h) => {
    g.fillStyle = '#ccdbe3'
    g.font = 'bold 222px monospace'
    g.fillText(n, w / 2, 139)
    g.fillRect(62, 241, 260, 5)
    g.font = 'bold 54px ' + fonts
    g.fillText(text, w / 2, 298)
    const r = rng(153)
    for (let i = 0; i < 7400; i++) g.clearRect(r() * w, r() * h, 1 + r() * 4, 1 + r())
  })
}
export function directionMark(right) {
  return canvasMap(640, 144, (g, w, h) => {
    g.lineWidth = 7
    g.strokeStyle = cyan
    g.fillStyle = '#081821'
    g.beginPath()
    g.roundRect(4, 4, w - 8, h - 8, 11)
    g.fill()
    g.stroke()
    g.font = 'bold 93px ' + fonts
    g.fillStyle = cyan
    g.fillText('游 览', right ? 194 : 446, h / 2 - 4)
    g.save()
    if (!right) {
      g.translate(w, 0)
      g.scale(-1, 1)
    }
    g.lineWidth = 15
    g.lineJoin = 'miter'
    for (let i = 0; i < 3; i++) {
      const x = 395 + 66 * i
      g.beginPath()
      g.moveTo(x, 38)
      g.lineTo(x + 36, 72)
      g.lineTo(x, 106)
      g.stroke()
    }
    g.restore()
  })
}
export function stain(index = 0) {
  const r = rng(500 + index)
  return canvasMap(512, 512, (g, w, h) => {
    function dab(x, y, d) {
      g.beginPath()
      g.ellipse(x, y, d, 0.78 * d, 0.53, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#3a0611'
    for (let i = 0; i < 970; i++) {
      const a = r() * 6.283,
        d = r() ** 2 * 233
      const x = 256 + d * Math.cos(a),
        y = 242 + d * Math.sin(a) * 0.65
      g.globalAlpha = 0.33 + r() * 0.66
      const size = r() ** 3 * 28 * (1 - d / 233) + 0.91
      dab(x, y, size)
    }
    for (let i = 0; i < 25; i++) {
      const x = 202 + r() * 116,
        y = 205 + r() * 40
      g.globalAlpha = 0.83
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + r() * 8, y)
      g.lineTo(x + r() * 6, 305 + r() * 206)
      g.fill()
    }
  })
}
export function floorArrow() {
  return canvasMap(128, 128, g => {
    g.strokeStyle = '#77fff1'
    g.lineWidth = 17
    g.shadowBlur = 7
    g.shadowColor = '#1bdac6'
    g.beginPath()
    g.moveTo(17, 91)
    g.lineTo(64, 45)
    g.lineTo(111, 91)
    g.stroke()
  })
}
export function eyes() {
  return canvasMap(256, 96, g => {
    for (const s of [-1, 1]) {
      g.save()
      g.translate(128 + s * 62, 48)
      g.rotate(-s * 0.182)
      const halo = g.createRadialGradient(0, 0, 1, 0, 0, 57)
      halo.addColorStop(0, '#ff0311')
      halo.addColorStop(0.4, '#ff0028aa')
      halo.addColorStop(1, '#ff000000')
      g.fillStyle = halo
      g.fillRect(-62, -49, 124, 98)
      g.beginPath()
      g.ellipse(0, 0, 32, 9, 0, 0, Math.PI * 2)
      g.fillStyle = '#ff3948'
      g.fill()
      g.fillStyle = '#fff7ea'
      g.fillRect(-3, -9, 6, 18)
      g.restore()
    }
  })
}
export function tvSignal() {
  const map = canvasMap(384, 312),
    g = map.image.getContext('2d'),
    r = rng(183)
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  function update(t, on) {
    const w = 384,
      h = 312,
      c = on ? '#ff304d' : '#74faff'
    g.clearRect(0, 0, w, h)
    g.save()
    g.beginPath()
    g.roundRect(1, 2, 381, 307, 40)
    g.clip()
    g.fillStyle = on ? '#24030d' : '#0b3343'
    g.fillRect(0, 0, w, h)
    if (on) {
      g.translate(Math.sin(t * 33) * 16, Math.sin(t * 54) * 13)
      g.fillStyle = c
      g.shadowColor = pink
      g.shadowBlur = 22
      g.beginPath()
      g.moveTo(22, 155)
      g.quadraticCurveTo(192, -8, 363, 155)
      g.quadraticCurveTo(192, 319, 22, 155)
      g.fill()
      g.fillStyle = '#07020c'
      g.beginPath()
      g.arc(192 + Math.sin(t * 7) * 52, 156, 81, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#ffefdb'
      g.fillRect(185 + Math.sin(t * 7) * 52, 125, 14, 67)
      g.shadowBlur = 0
    } else {
      g.fillStyle = c
      g.font = 'bold 45px ' + fonts
      g.fillText('无 信 号', 192, 152)
      g.fillRect(137, 202, 110, 3)
    }
    for (let i = 0; i < (on ? 123 : 65); i++) {
      g.globalAlpha = 0.05 + r() * 0.48
      g.fillStyle = r() > 0.44 ? c : '#101720'
      g.fillRect(-40 + r() * w, r() * h, r() * 178, r() ** 3 * (on ? 24 : 9) + 1)
    }
    g.globalAlpha = 0.34
    g.fillStyle = '#110716'
    for (let i = 0; i < h; i += 5) g.fillRect(0, i, w, 2)
    g.restore()
    map.needsUpdate = true
  }
  update(0, false)
  return { map, update }
}
export function phoneDisplay() {
  const map = canvasMap(320, 640),
    g = map.image.getContext('2d')
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  function update(game) {
    const t = game.time,
      beats = Math.round(game.heart),
      on = game.lamp
    const col = beats > 102 ? pink : cyan
    g.clearRect(0, 0, 320, 640)
    g.save()
    g.beginPath()
    g.roundRect(0, 0, 320, 640, 21)
    g.clip()
    g.fillStyle = '#08131b'
    g.fillRect(0, 0, 320, 640)
    g.fillStyle = col
    g.font = 'bold 28px ' + fonts
    g.fillText('心 率', 160, 94)
    g.font = 'bold 115px monospace'
    g.fillText(beats, 160, 189)
    g.globalAlpha = 0.24
    for (let j = 0; j < 12; j++) g.fillRect(15 + j * 26, 251, 1, 118)
    for (let j = 0; j < 5; j++) g.fillRect(16, 251 + j * 26, 292, 1)
    g.globalAlpha = 1
    g.lineWidth = 6
    g.strokeStyle = col
    g.beginPath()
    for (let x = 20; x < 300; x++) {
      const phase = (x / 169 + (t * beats) / 65) % 1
      const v = Math.max(0, 1 - Math.abs(phase - 0.46) * 16) - 0.44 * Math.max(0, 1 - Math.abs(phase - 0.54) * 18)
      g.lineTo(x, 315 - v * 61 + Math.sin(phase * 20) * 4)
    }
    g.stroke()
    g.fillStyle = on ? cyan : '#425763'
    g.beginPath()
    g.roundRect(43, 408, 234, 91, 13)
    g.fill()
    g.font = 'bold 39px ' + fonts
    g.fillStyle = '#061518'
    g.fillText(on ? '手电开启' : '手电关闭', 160, 449)
    g.fillStyle = '#a2c7cc'
    g.font = 'bold 29px ' + fonts
    g.fillText(game.focus ? '聚光扫描' : '七号场馆', 160, 553)
    for (let n = 0; n < 5; n++) g.fillRect(28 + n * 9, 46 - 3 * n, 6, 4 + 3 * n)
    g.lineWidth = 3
    g.strokeStyle = cyan
    g.strokeRect(254, 32, 36, 17)
    g.fillStyle = cyan
    g.fillRect(257, 35, 27, 11)
    g.restore()
    map.needsUpdate = true
  }
  return { map, update }
}
