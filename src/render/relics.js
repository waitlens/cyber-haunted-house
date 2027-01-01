import * as T from 'three'
import { ahead, clamp, clearLine, distance, facing, onPlan, pointBlocked, QUARTER } from '../level.js'
import { canvasMap, placard } from './displays.js'
import { rng } from './light.js'

const paper = 0xe6c690,
  ink = 0x372e21,
  red = 0xb83421,
  silk = 0x842116,
  brass = 0xf2b451
const serif = '"Noto Serif CJK SC", "Songti SC", serif'

// A single vertex-coloured draw per keepsake. Bake the soft top light and
// dark bottom edges into the meshes so the small props need no shadow pass.
function keepsake(id) {
  const vertices = [],
    colors = []
  function add(geometry, pigment, x, y, z, tilt = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.rotateZ(tilt)
    const { position, normal } = g.attributes
    const c = new T.Color(pigment).convertLinearToSRGB()
    for (let i = 0; i < position.count; i++) {
      vertices.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z)
      const light = 0.72 + normal.getY(i) * 0.25 + normal.getZ(i) * 0.17 - normal.getX(i) * 0.15
      colors.push(c.r * light, c.g * light, c.b * light)
    }
    geometry.dispose()
    if (g !== geometry) g.dispose()
  }
  const box = (w, h, d, ...args) => add(new T.BoxGeometry(w, h, d), ...args)
  const tube = (a, b, h, ...args) => add(new T.CylinderGeometry(a, b, h, 16), ...args)
  const loop = (radius, width, ...args) => add(new T.TorusGeometry(radius, width, 6, 20), ...args)
  function tassel(x, y, z) {
    tube(0.009, 0.01, 0.096, silk, x, y, z)
    tube(0.021, 0.018, 0.025, brass, x, y - 0.05, z)
    for (let i = -2; i <= 2; i++)
      tube(0.005, 0.009, 0.124, i % 2 ? red : silk, x + i * 0.011, y - 0.121, z, i * 0.06)
  }
  switch (id) {
    case 'letter':
      box(0.54, 0.33, 0.045, paper, 0, 0, 0)
      box(0.56, 0.012, 0.047, red, 0, 0.139, 0)
      box(0.56, 0.012, 0.047, red, 0, -0.139, 0)
      break
    case 'photo':
      box(0.4, 0.46, 0.026, 0xf5e1b0, 0, 0, 0)
      box(0.14, 0.037, 0.029, 0xc5b080, -0.068, 0.215, 0, 0.12)
      break
    case 'thread':
      tube(0.052, 0.053, 0.34, ink, 0, 0, 0)
      for (const sign of [-1, 1]) tube(0.135, 0.13, 0.03, paper, 0, 0.15 * sign, 0)
      for (let i = -6; i <= 6; i++) tube(0.11, 0.11, 0.021, i % 2 ? red : silk, 0, i * 0.021, 0)
      loop(0.082, 0.012, red, 0.147, -0.022, 0.019)
      tassel(0.208, -0.13, 0.012)
      break
    case 'lantern':
      for (const sign of [-1, 1]) tube(0.144, 0.144, 0.034, ink, 0, 0.253 * sign, 0)
      tube(0.216, 0.214, 0.315, 0xffc16b, 0, 0, 0)
      tube(0.135, 0.215, 0.089, 0xffdb91, 0, 0.201, 0)
      tube(0.214, 0.132, 0.092, 0xffac50, 0, -0.201, 0)
      for (let i = -3; i <= 3; i++) tube(0.218, 0.218, 0.007, 0xcc6524, 0, i * 0.05, 0)
      for (const side of [-1, 1]) tube(0.011, 0.011, 0.32, red, 0.16 * side, 0, 0.147)
      tassel(0, -0.318, 0)
      break
    case 'key':
      loop(0.094, 0.024, brass, 0, 0.142, 0)
      loop(0.045, 0.013, red, 0.062, 0.235, 0)
      box(0.052, 0.34, 0.041, brass, 0, -0.108, 0)
      box(0.117, 0.04, 0.047, brass, 0.043, -0.179, 0)
      box(0.139, 0.04, 0.047, brass, 0.054, -0.256, 0)
      tassel(-0.113, 0.073, 0.01)
      break
    case 'cake':
      tube(0.257, 0.185, 0.067, red, 0, -0.1, 0)
      tube(0.26, 0.259, 0.018, brass, 0, -0.07, 0)
      for (const [x, y, z] of [
        [0, 0.058, 0],
        [-0.094, -0.015, 0.045],
        [0.094, -0.015, 0.045],
        [0, -0.015, -0.101],
      ]) {
        tube(0.089, 0.095, 0.075, 0xfde3a2, x, y, z)
        tube(0.026, 0.025, 0.004, red, x, y + 0.04, z)
      }
      break
    case 'tape':
      box(0.59, 0.311, 0.081, ink, 0, 0, 0)
      box(0.466, 0.148, 0.084, paper, 0, 0.015, 0)
      for (const x of [-0.133, 0.133]) {
        loop(0.054, 0.02, ink, x, 0.015, 0.042)
        loop(0.022, 0.006, red, x, 0.015, 0.046)
      }
      box(0.46, 0.014, 0.082, red, 0, -0.104, 0)
      break
    case 'charm':
      box(0.28, 0.39, 0.064, silk, 0, 0, 0)
      box(0.213, 0.33, 0.067, paper, 0, 0, 0)
      loop(0.057, 0.011, red, 0, 0.22, 0)
      tassel(0, -0.234, 0)
      break
    case 'bell':
      loop(0.051, 0.018, red, 0, 0.192, 0)
      tube(0.095, 0.178, 0.255, brass, 0, 0.022, 0)
      tube(0.19, 0.189, 0.044, 0xd28637, 0, -0.105, 0)
      tube(0.115, 0.123, 0.019, red, 0, 0.076, 0)
      tube(0.05, 0.061, 0.087, ink, 0, -0.134, 0)
      tassel(0, -0.21, 0)
      break
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return mesh
}

function inscription(id) {
  return canvasMap(256, 256, (ctx, w, h) => {
    const random = rng(407)
    ctx.strokeStyle = '#64472d'
    ctx.fillStyle = '#dfc797'
    ctx.fillRect(0, 0, w, h)
    if (id === 'letter') {
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(128, 155)
      ctx.lineTo(256, 0)
      ctx.stroke()
      ctx.fillStyle = '#a62d1c'
      ctx.beginPath()
      ctx.arc(128, 146, 31, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#edd28f'
      ctx.font = 'bold 35px ' + serif
      ctx.fillText('家', 128, 147)
      ctx.fillStyle = '#6b4629'
      ctx.font = 'bold 22px ' + serif
      ctx.fillText('四 〇 七', 128, 213)
    } else if (id === 'photo') {
      const sky = ctx.createLinearGradient(0, 0, 0, 220)
      sky.addColorStop(0, '#776445')
      sky.addColorStop(0.52, '#ceb480')
      sky.addColorStop(1, '#58452d')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, 220)
      ctx.fillStyle = '#544e32'
      for (let i = 0; i < 20; i++) ctx.fillRect(i * 15, 103 - random() * 37, 13, 130)
      ctx.fillStyle = '#322c20'
      ctx.fillRect(0, 208, w, 14)
      for (const [x, y, n] of [
        [96, 63, 1],
        [162, 98, 0.78],
      ]) {
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(n, n)
        ctx.beginPath()
        ctx.arc(0, 0, 24, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillRect(-23, 0, 46, 42)
        ctx.fillRect(-7, 110, 15, 50)
        ctx.fillStyle = '#e2d2b3'
        ctx.beginPath()
        ctx.moveTo(0, 19)
        ctx.lineTo(-38, 126)
        ctx.lineTo(37, 126)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      ctx.font = 'bold 20px ' + serif
      ctx.fillText('槐荫　 一九九七', 128, 240)
    } else {
      ctx.lineWidth = 4
      ctx.strokeRect(12, 9, 232, 238)
      ctx.fillStyle = '#83291a'
      ctx.font = 'bold 94px ' + serif
      ctx.fillText('平', 128, 77)
      ctx.fillText('安', 128, 180)
    }
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = i % 2 ? '#1e150f28' : '#fff2dd42'
      ctx.fillRect(random() * w, random() * h, random() * 2, random() * 4)
    }
  })
}

function halo() {
  return canvasMap(128, 128, (ctx) => {
    const l = ctx.createRadialGradient(64, 64, 1, 64, 64, 64)
    l.addColorStop(0, '#ffdfa9c9')
    l.addColorStop(0.23, '#ffb9647a')
    l.addColorStop(0.64, '#f7943c1e')
    l.addColorStop(1, '#d95d2900')
    ctx.fillStyle = l
    ctx.fillRect(0, 0, 128, 128)
  })
}

function cameraSpot(s) {
  const lamp = s.round.items.at(-1)
  for (const d of [3.19, 2.63, 2.1, 1.68, 1.27]) {
    for (const a of [1.25, 1.71, 1.97, 0.97, 0, -0.83, -1.57, -2.71, Math.PI]) {
      const q = ahead(lamp, a, d)
      if (onPlan(q) && clearLine(lamp, q, s.walkBlocks, 0.13)) return q
    }
  }
  return s.eye
}

// The mirror and the television show the very same envelope and photograph
// as the ones on the floor. The red cord links the nearest paper figure to
// its spool. A layout without that prop still has a readable travelling clue.
function signs(scene, env, game, models) {
  const projection = placard(scene, null, 1, 1, 0, 0, 0)
  projection.material.polygonOffset = true
  projection.material.polygonOffsetFactor = -1
  const letter = models[0].mesh.children[0].material.map
  const photo = models[2].mesh.children[0].material.map
  const spool = game.round.items[1]
  const cords = new Map()
  const redLine = new T.MeshBasicMaterial({ color: new T.Color(0xd53c22).convertLinearToSRGB() })
  for (const p of game.props) {
    if (p.kind !== 'doll' || distance(p, spool) > 5 || !game.lineOfSight(p, spool)) continue
    const at = ahead(p, p.turn * QUARTER, 0.31)
    const path = new T.CatmullRomCurve3([
      new T.Vector3(at.x, 1.14, at.z),
      new T.Vector3((at.x + spool.x) / 2, 0.41, (at.z + spool.z) / 2),
      new T.Vector3(spool.x, 0.93, spool.z),
    ])
    const cord = new T.Mesh(new T.TubeGeometry(path, 24, 0.021, 5, false), redLine)
    scene.add(cord)
    cords.set(p.id, cord)
  }
  return {
    update(r, t) {
      const source = r.phase === 'seek' && r.signal?.source
      const obj = source && env.objects.get(source.propId)
      const age = source && t - source.time
      projection.visible = false
      for (const [id, cord] of cords) {
        cord.visible = !!obj && source.propId === id && r.puzzle.step === 1
        if (cord.visible) cord.geometry.setDrawRange(0, 30 * Math.round(24 * Math.min(1, age * 1.83)))
      }
      if (!obj || !['tv', 'projector'].includes(source.kind)) return
      const mirror = source.kind === 'projector'
      const frame = mirror ? obj.joints.halo : obj
      if (projection.parent !== frame) frame.add(projection)
      projection.material.map = mirror ? letter : photo
      projection.position.set(
        mirror ? 0 : -0.083,
        mirror ? -0.22 + 0.041 * Math.sin(t * 2) : 1.239,
        mirror ? 0.057 : 0.47
      )
      projection.scale.set(mirror ? 0.49 : 0.437, mirror ? 0.251 : 0.519, 1)
      projection.rotation.z = mirror ? -0.079 : 0.031
      projection.visible = true
      projection.material.opacity = Math.min(1, age * 3) * (0.86 + 0.065 * Math.cos(t * 6))
    },
    dispose() {
      projection.material.dispose()
      for (const obj of cords.values()) obj.geometry.dispose()
      redLine.dispose()
    },
  }
}

export class Relics {
  constructor(env, s) {
    const { scene } = env
    this.ink = new T.MeshBasicMaterial({ vertexColors: true })
    this.halo = halo()
    this.models = s.round.items.map(({ id }) => {
      const mesh = new T.Mesh(keepsake(id), this.ink)
      const face = {
        letter: [0.539, 0.273, 0.023],
        photo: [0.361, 0.413, 0.014],
        charm: [0.211, 0.327, 0.034],
      }[id]
      if (face) placard(mesh, inscription(id), face[0], face[1], 0, 0, face[2])
      const glow = placard(mesh, this.halo, 1.58, 1.58, 0, 0, -0.151)
      glow.material.blending = T.AdditiveBlending
      scene.add(mesh)
      return { mesh, glow }
    })
    if (s.round.puzzle) {
      this.signs = signs(scene, env, s, this.models)
      const random = rng(704)
      const particles = Float32Array.from({ length: 3 * 58 }, () => random())
      this.seeds = particles
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.BufferAttribute(particles.slice(), 3))
      this.embers = new T.Points(
        geometry,
        new T.PointsMaterial({
          size: 0.026,
          color: 0xffba52,
          depthWrite: false,
          transparent: true,
          blending: T.AdditiveBlending,
        })
      )
      this.embers.frustumCulled = false
      scene.add(this.embers)
    }
  }
  update(s, cam) {
    const r = s.round,
      t = s.time,
      elapsed = r.puzzle?.ceremony ?? 0
    this.signs?.update(r, t)
    const ceremony = r.phase === 'ceremony' || elapsed > 0
    const lamp = r.items.at(-1)
    let shot
    if (ceremony) {
      const base = (this.from ??= cameraSpot(s))
      const a = facing(lamp, base)
      const stage = ahead(lamp, a - QUARTER, 0.68)
      const q = ahead(base, a, (-0.22 * elapsed) / 7.5)
      const focus = ahead(lamp, a - QUARTER, 0.16)
      cam.position.set(q.x, 1.47 + elapsed * 0.044, q.z)
      cam.lookAt(focus.x, 1.07 + Math.max(0, elapsed - 2) * 0.13, focus.z)
      shot = { ...stage, angle: a, elapsed }
    }
    if (this.embers) {
      const dust = this.embers
      dust.visible = ceremony
      if (ceremony) {
        const pos = dust.geometry.attributes.position
        for (let k = 0; k < pos.count; k++) {
          const x = this.seeds[k * 3],
            z = this.seeds[k * 3 + 1],
            v = this.seeds[k * 3 + 2]
          const y = (v * 2.7 + t * (0.31 + x * 0.5)) % 2.7
          pos.setXYZ(k, (x - 0.5) * 2.44 + 0.22 * Math.sin(y * 2 + t), y + 0.39, (z - 0.5) * 2.51)
        }
        pos.needsUpdate = true
        dust.position.set(lamp.x, 0, lamp.z)
        dust.material.opacity = clamp(Math.min(elapsed, 7.5 - elapsed), 0, 1)
      }
    }
    for (const [i, { mesh, glow }] of this.models.entries()) {
      const item = r.items[i]
      const light = ceremony && item === lamp
      const visible = item.holder === null && (!r.puzzle || i === r.puzzle.step || r.phase === 'offer')
      mesh.visible = light || (visible && distance(item, cam.position) < 13)
      if (!mesh.visible) continue
      const near = item.hidden ? 0.29 : 0.88
      const y = light
        ? 0.9 + 0.06 * elapsed + 0.084 * Math.max(0, elapsed - 2.14) ** 2
        : near + 0.045 * Math.sin(t * 2.73 + i)
      const at = light ? ahead(lamp, shot.angle + QUARTER, 0.47) : item
      mesh.position.set(at.x, y, at.z)
      const yaw = facing(at, cam.position)
      mesh.rotation.set(
        light ? 0 : clamp((cam.position.y - y) * 0.21, 0, 0.27) * -1,
        yaw + 0.23 * Math.sin(1.32 * t),
        0.063 * Math.cos(t * 1.06 + i),
        'YXZ'
      )
      mesh.scale.setScalar(light ? 1.09 : item.hidden ? 0.73 : 1)
      const lit = r.signal?.itemId === item.id
      glow.scale.setScalar(light ? 3.17 : lit ? 2.06 : 1.64)
      glow.material.opacity = light ? 0.99 : 0.69 + 0.16 * Math.sin(t * 3.1)
    }
    return shot
  }
  dispose() {
    for (const { mesh } of this.models) {
      mesh.geometry.dispose()
      for (const obj of mesh.children) {
        if (obj.material.map !== this.halo) obj.material.map.dispose()
        obj.material.dispose()
      }
    }
    this.signs?.dispose()
    this.ink.dispose()
    this.halo.dispose()
    this.embers?.geometry.dispose()
    this.embers?.material.dispose()
  }
}
