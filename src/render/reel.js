import * as T from 'three'
import { ahead, clamp, clearLine, distance, onPlan, pointBlocked } from '../level.js'
import { lying } from './characters.js'

// During play, keep just poses. Never read the framebuffer or render a second
// scene for the reel until the game is over. Snapshots overlap between clips.
const lead = 0.63
const tail = 1.68
const width = 480,
  height = 270
const actorFields = (
  'id x z y yaw angle roll state stride speed fear timer reactionTime departing ' +
  'faint recovery flinch delight aiding pat'
).split(' ')
const propFields = 'id kind turn x z y angle open active rustled rustleAt mobile index turnHead pulse'.split(
  ' '
)

function pick(obj, fields) {
  const data = {}
  for (const key of fields) data[key] = obj[key]
  return data
}

// The resident can be in the middle of a lunge, on the ceiling, or frozen
// on a specific keyframe. Save the actual local transforms of its pivots.
function pose(body) {
  const joints = Object.values(body.joints)
  const values = new Float32Array(7 * joints.length)
  joints.forEach((joint, i) => {
    joint.position.toArray(values, i * 7)
    joint.quaternion.toArray(values, i * 7 + 3)
  })
  return values
}

function sample({ sim: s, characters: actors, mat: { uniforms: u } }) {
  const props = s.props.map((item) => pick(item, propFields))
  const guests = s.guests.map((g) => pick(g, actorFields))
  const player = pick(s.player, actorFields)
  const round = s.round && {
    phase: s.round.phase,
    signal: s.round.signal && { itemId: s.round.signal.itemId, source: { ...s.round.signal.source } },
    photo: s.round.photo && { freeze: s.round.photo.freeze },
    puzzle: s.round.puzzle && { step: s.round.puzzle.step },
    items: s.round.items.map(({ x, z, holder, hidden }) => ({ x, z, holder, hidden })),
  }
  const hidden = !!s.hidden
  return {
    time: s.time,
    player,
    guests,
    props,
    round,
    asGhost: s.asGhost,
    hidden,
    disguised: s.disguised,
    strike: s.strike,
    surface: s.surface,
    speed: s.speed,
    stride: s.stride,
    ghostType: s.ghostType,
    phase: !!s.phase,
    apparition: !!s.apparition || actors.figure.visible,
    resident: s.round?.photo && pick(s.asGhost ? s.player : s.round.spirit, ['x', 'z', 'surface']),
    figure: actors.figure.visible ? pose(actors.figure) : null,
    decoy: actors.decoy?.visible ? pose(actors.decoy) : null,
    visitor: s.asGhost ? guests[0] : player,
    hunter: { target: props.find((p) => p.id === s.hunter.target?.id) },
    possession: s.possession && pick(s.possession, propFields),
    // Collision geometry is immutable. Gate movement replaces the two arrays.
    walkBlocks: s.walkBlocks,
    sightBlocks: s.sightBlocks,
    gateOpen: [...s.gateOpen],
    west: u.westPower.value.toArray(),
    east: u.eastPower.value.toArray(),
    dissolve: u.dissolve.value,
  }
}

function subject(frame, event) {
  return frame.guests.find((g) => g.id === event.visitorId) ?? frame.player
}

// Pick an unobstructed view of the face. Prefer a three-quarter angle and
// keep nearby cast members out of the line between the lens and the subject.
function viewpoint(f, event) {
  const g = subject(f, event)
  const actors = [...f.guests, f.player].filter((a) => a !== g)
  const angle = g.angle ?? g.yaw + Math.PI
  let at,
    best = -Infinity
  for (const radius of [2.04, 2.66, 1.51, 1.13]) {
    for (const offset of [0.49, -0.49, 0, 1.05, -1.05, 1.54, -1.54, 2.14, -2.14, 2.81, -2.81]) {
      const p = ahead(g, angle + offset, radius)
      if (!onPlan(p) || pointBlocked(p, f.walkBlocks, 0.18) || !clearLine(g, p, f.walkBlocks, 0.05)) continue
      let score = -Math.abs(0.48 - Math.abs(offset)) - Math.abs(radius - 2.12)
      for (const other of actors) {
        const d = distance(other, p)
        const ratio = distance(other, g) / radius
        if (d < 0.84) score -= 5
        if (ratio < 1 && d < radius && distance(other, ahead(g, angle + offset, radius * ratio)) < 0.55)
          score -= 2
      }
      if (score > best) {
        at = p
        best = score
      }
    }
  }
  return at ?? ahead(g, angle, 0.53)
}

// A photograph is most interesting through the photographer's lens.
// For a scare, track the visitor. If a wall would block the travelling
// camera, switch to a clear angle before it clips through the scenery.
function compose(cam, clip, f) {
  const g = subject(f, clip.event)
  if (clip.event.kind === 'photo') {
    const target = clip.frames[clip.poster].resident
    const floor = f.ghostType === 'crawler' ? 0.45 : 1.05
    const ceiling = (f.asGhost ? clip.frames[clip.poster].surface : target.surface) === 'ceiling'
    const y = ceiling ? 3.4 - floor : floor
    cam.position.set(g.x, g === f.player ? g.y : 1.52, g.z)
    cam.lookAt(target.x, y, target.z)
    const zoom = clamp((f.time - clip.event.time) * 0.8, 0, 1)
    cam.fov = clamp(115 * Math.atan2(1.53, distance(target, g)), 39, 78) - 4 * zoom
  } else {
    const origin = subject(clip.frames[clip.poster], clip.event)
    let at = { x: clip.at.x + g.x - origin.x, z: clip.at.z + g.z - origin.z }
    if (!onPlan(at) || pointBlocked(at, f.walkBlocks, 0.17) || !clearLine(g, at, f.walkBlocks, 0.03)) {
      const d = distance(g, clip.at)
      at =
        d > 1.4 && d < 3.6 && clearLine(g, clip.at, f.walkBlocks, 0.03) ? clip.at : viewpoint(f, clip.event)
    }
    const low = lying(g)
    cam.position.set(at.x, 1.58 + 0.57 * low, at.z)
    cam.lookAt(g.x, 1.11 - 0.73 * low, g.z)
    cam.fov = 57
  }
  cam.updateProjectionMatrix()
}

function restore(body, values) {
  if (!body) return
  body.visible = !!values
  if (!values) return
  body.detail(1)
  Object.values(body.joints).forEach((joint, i) => {
    joint.position.fromArray(values, i * 7)
    joint.quaternion.fromArray(values, i * 7 + 3)
  })
}

export class Reel {
  constructor(engine) {
    this.engine = engine
    this.buffer = []
    this.clips = new Map()
  }

  record() {
    const { sim: s } = this.engine
    const current = new Set(s.highlights.map((e) => e.id))
    for (const id of this.clips.keys()) if (!current.has(id)) this.clips.delete(id)
    const fresh = s.highlights.some((event) => !this.clips.has(event.id))
    if (!fresh && s.time - (this.buffer.at(-1)?.time ?? -1) < 1 / 15 - 1e-6) return
    const frame = sample(this.engine)
    this.buffer.push(frame)
    while (s.time - this.buffer[0].time > lead) this.buffer.shift()
    for (const event of s.highlights) {
      const clip = this.clips.get(event.id)
      if (!clip) this.clips.set(event.id, { event, frames: [...this.buffer] })
      else if (frame.time < event.time + tail) clip.frames.push(frame)
    }
  }

  prepare() {
    if (!this.clips.size) return []
    this.target = new T.WebGLRenderTarget(width, height)
    this.camera = new T.PerspectiveCamera(57, width / height, 0.038, 15)
    this.camera.layers.enable(1)
    this.camera.layers.enable(3)
    this.camera.rotation.order = 'YXZ'
    this.pixels = new Uint8Array(width * height * 4)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    this.context = canvas.getContext('2d', { alpha: false })
    this.image = this.context.createImageData(width, height)
    const clips = [...this.clips.values()]
    for (const clip of clips) {
      const { frames, event } = clip
      const delay = event.kind === 'faint' ? 0.71 : 0.26
      const index = frames.findIndex((f) => f.time >= event.time + delay)
      clip.poster = index < 0 ? frames.length - 1 : index
      clip.at = viewpoint(frames[clip.poster], event)
      clip.image = this.draw(clip, clip.poster).toDataURL('image/jpeg', 0.87)
    }
    return clips
  }

  draw(clip, index) {
    const { renderer, characters: actors, mat, env, relics } = this.engine
    const cam = this.camera,
      u = mat.uniforms
    const f = clip.frames[index]
    compose(cam, clip, f)
    env.update(f)
    env.cull({ ...f, hidden: false }, 13, true, cam)
    relics?.update(f, cam)
    actors.rig.visible = false
    actors.hair?.update(f, cam)
    for (const shadow of actors.shadows) shadow.visible = false
    actors.group.forEach((obj, i) => {
      const guest = f.guests[i]
      const d = distance(cam.position, guest)
      obj.visible = d < 12 && d > 0.33 && (guest.state !== 'leave' || guest.departing)
      if (obj.visible) {
        actors.poseGuest(f, i, d, false)
        const shadow = actors.shadows[i + (f.asGhost ? 0 : 1)]
        shadow.position.set(guest.x, 0.018, guest.z)
        shadow.visible = !guest.y
      }
    })
    actors.surveillance(f, true)
    actors.double.detail(1)
    if (clip.event.kind === 'photo' && !f.asGhost && distance(f.player, cam.position) < 0.4)
      actors.double.visible = false
    if (!f.asGhost && actors.double.visible) {
      actors.shadow.position.set(f.player.x, 0.018, f.player.z)
      actors.shadow.visible = true
    }
    restore(actors.figure, f.figure)
    restore(actors.decoy, f.decoy)
    u.time.value = f.time
    u.westPower.value.fromArray(f.west)
    u.eastPower.value.fromArray(f.east)
    u.dissolve.value = f.dissolve
    u.mains.value = 1
    u.ghostSight.value = u.focus.value = u.alarm.value = u.reflections.value = 0
    u.beamOrigin.value.copy(cam.position)
    cam.getWorldDirection(u.beamDir.value)
    u.beamPower.value = 1.55
    renderer.setRenderTarget(this.target)
    renderer.render(env.scene, cam)
    renderer.readRenderTargetPixels(this.target, 0, 0, width, height, this.pixels)
    renderer.setRenderTarget(null)
    const stride = width * 4
    for (let i = 0; i < height; i++) {
      this.image.data.set(this.pixels.subarray(i * stride, (i + 1) * stride), (height - i - 1) * stride)
    }
    this.context.putImageData(this.image, 0, 0)
    return this.context.canvas
  }

  dispose() {
    this.target?.dispose()
  }
}
