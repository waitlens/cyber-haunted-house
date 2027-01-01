import * as T from 'three'
import { ahead, clamp, between, distance, facing, diffAngle, mix, QUARTER } from '../level.js'
import { running } from '../guests.js'
import { faintTime, freezeTime } from '../modes/catalog.js'
import { tresses } from './tresses.js'
import { model, visitorModel } from './models.js'
import { phoneDisplay, placard, canvasMap } from './displays.js'

export function lying(g) {
  const u = g.faint ? clamp((faintTime - g.faint) / 0.53, 0, 1) : (g.recovery ?? 0) / 0.58
  return u * u * (3 - 2 * u)
}

function poseVisitor(visitor, g, t) {
  const j = visitor.joints,
    pace = g.stride
  const hide = g.state === 'hide' ? 1 : 0,
    call = g.state === 'call' ? 1 : 0
  const run = running(g) ? 1 : 0,
    moving = g.speed > 0.1
  const down = lying(g)
  const scream =
      g.state === 'scream'
        ? clamp(Math.min((g.reactionTime - g.timer) * 8, g.timer * 6), 0, 1)
        : g.faint
          ? 1
          : g.delight
            ? 0.67
            : 0,
    freeze = g.state === 'freeze' ? clamp(Math.min((g.reactionTime - g.timer) * 6, g.timer * 5), 0, 1) : 0,
    idle = g.state === 'wait'
  const wobble = (freeze + 0.35 * hide + 0.23 * (g.fear ?? 0)) * Math.sin(43 * t) * 0.018
  const bob = moving ? 0.025 + 0.023 * Math.cos(2 * pace) : 0.005 * Math.sin(t * 2)
  const ground = g.departing ? g.y : 0
  const tilt = down * QUARTER
  const fall = 0.89 * Math.sin(tilt)
  visitor.position.set(
    g.x + Math.sin(g.angle) * fall,
    ground + bob - hide * 0.402 + down * 0.216,
    g.z + Math.cos(g.angle) * fall
  )
  visitor.rotation.set(-tilt, g.angle, 0, 'YXZ')
  const swing = moving ? Math.sin(pace) * (0.344 + 0.286 * run) : 0
  j.spine.rotation.x = 0.035 + run * 0.25 - scream * 0.288 - freeze * 0.142 + hide * 0.44
  j.spine.rotation.x += down * 0.36 + (g.aiding || g.pat ? 0.68 : 0)
  j.spine.rotation.y = swing * 0.114 + wobble
  j.face.rotation.set(-0.05 - scream * 0.311 - wobble, Math.sin(t * 1.58) * (idle ? 0.45 : 0.163), wobble)
  const alarm = Math.max(scream, freeze)
  const blink = clamp(1 - Math.abs((t % 3.19) - 1.36) * 12, 0, 1) * (1 - alarm)
  j.eyes.scale.y = down > 0.87 ? 0.095 : 1 - 0.93 * blink + 0.52 * alarm
  j.brows.position.y = 0.109 + 0.009 * alarm
  j.mouth.position.y = 0.018 - 0.007 * scream
  j.mouth.scale.set(1 - 0.18 * scream, 0.73 + 1.99 * call + 0.82 * freeze + 3.51 * scream, 1)
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1
    j['leg' + side].rotation.x = swing * sign - (moving ? 0.147 : 1.138 * hide)
    j['knee' + side].rotation.x = moving
      ? 0.128 + (0.393 + 0.448 * run) * Math.max(0, Math.cos(pace) * sign)
      : 0.017 + hide * 2.06
    const phone = side === 'L'
    const rest = -swing * sign * (phone ? 0.33 : 1.28) - 0.245
    j['arm' + side].rotation.x =
      mix(rest, phone ? -1.17 : -1.88, scream) - freeze * 0.429 - hide * 0.58 - (!phone ? call * 0.53 : 0)
    j['arm' + side].rotation.z = sign * (0.081 + (phone ? 0.32 : 0.501) * scream + 0.18 * freeze)
    j['forearm' + side].rotation.x =
      mix(phone ? -1.51 : -0.37, phone ? -1.083 : -0.876, scream) -
      run * 0.326 -
      (phone ? 0 : 1.93 * (hide + call))
    if (g.state === 'aim' && phone) {
      j.armL.rotation.x = -1.06
      j.forearmL.rotation.x = -1.13
    }
    if (g.state === 'point' && !phone) j.armR.rotation.x = -1.4
    if (!phone && (g.aiding || g.pat)) j.armR.rotation.x = -0.68 + 0.36 * Math.sin(t * 24)
    if (down) {
      j['leg' + side].rotation.x -= down * (0.37 + 0.24 * sign * Math.sin(t * 11))
      j['knee' + side].rotation.x += 0.62 * down
      j['arm' + side].rotation.x += down * 1.01
      j['arm' + side].rotation.z += sign * down * (0.67 + 0.15 * Math.sin(t * 8))
    }
  }
}

// Hold poses for several frames. A recurring skipped beat is followed by a
// sudden change of the head and jaw, independently of the display frame rate.
export function poseGhost(body, time, reach = 0, crawling = false) {
  const j = body.joints
  const frame = Math.floor(time * 8)
  const still = frame % 17
  const beat = (frame - Math.max(0, still - 12)) / 8
  const flinch = still === 0 || still === 9 ? 1 : 0
  const twist = Math.sin(beat * 3.63)
  const sway = Math.sin(beat * 5.63)
  j.mandible.rotation.x = 0.037 + 0.237 * reach + 0.21 * flinch
  if (!crawling) {
    j.skirt.rotation.set(0, 0, 0)
    j.knees.rotation.set(0, 0, 0)
    j.spine.rotation.set(0.096 + reach * 0.207, twist * 0.114, 0.041 * sway)
    j.face.rotation.set(
      -0.038 - reach * 0.192 + 0.165 * flinch,
      -0.097 + twist * 0.115,
      0.259 + 0.139 * sway - 0.428 * flinch
    )
    for (const [s, side] of [
      [-1, 'L'],
      [1, 'R'],
    ]) {
      j['arm' + side].rotation.set(-0.121 - reach * (1.196 + 0.09 * s), 0, s * (0.104 + 0.249 * reach))
      j['forearm' + side].rotation.x = -0.153 - 0.326 * reach + s * 0.152 * twist
      j['wrist' + side].rotation.set(0.112 * sway, -s * reach * Math.PI, s * 0.12)
    }
    return
  }
  const tilt = 1.52 + 0.041 * twist
  j.skirt.rotation.x = -0.138
  j.knees.rotation.x = 1.647
  j.spine.rotation.set(tilt, 0, 0)
  j.face.rotation.set(-tilt - 0.252 - 0.193 * flinch, 0.067 * twist, -0.175 + sway * 0.131)
  // Two-link IK. The reaching palm lifts, the supporting palm rests on the
  // tiles. Lengths and origins are those in blender/ghost.py (metres).
  const step = Math.sin(beat * 6.9)
  for (const [s, side] of [
    [-1, 'L'],
    [1, 'R'],
  ]) {
    const roll = -s * 0.154
    const forward = 0.069 - 0.116 * s * step
    const lift = 0.047 * Math.max(0, -s * Math.cos(beat * 6.9))
    const drop = (0.522 + 0.387 * Math.cos(tilt) - 0.051 - lift) / Math.cos(roll)
    const d = Math.min(0.5549, Math.hypot(forward, drop))
    const arm = 0.291,
      forearm = 0.264
    const angle =
      Math.atan2(-forward, drop) + Math.acos((d * d + arm * arm - forearm * forearm) / (2 * arm * d))
    const elbow = -Math.acos((d * d - arm * arm - forearm * forearm) / (2 * arm * forearm))
    const upper = j['arm' + side],
      wrist = j['wrist' + side]
    upper.rotation.set(-tilt, 0, -roll)
    upper.rotateX(angle)
    j['forearm' + side].rotation.x = elbow
    wrist.rotation.set(-angle - elbow, 0, roll)
    wrist.rotateX(-1.455)
    wrist.rotateY(Math.PI + 0.27 * s)
  }
}

// The authored Blender action provides the body motion. Reach and the
// resident's knee / hand constraints are layered in real time.
export function poseResident(body, time, reach = 0, crawl = false) {
  const j = body.joints
  if (body.asset === 'crawler') {
    body.pose(time * 1.49)
    j.jaw.rotation.x += reach * 0.21
    j.skull.rotation.x -= reach * 0.225
  } else if (body.asset === 'paper') {
    body.pose(Math.floor(time * 9) / 9)
    j.mask.rotation.z += reach * 0.52
    j.chest.rotation.x += reach * 0.196
    for (const side of ['L', 'R']) j['arm' + side].rotation.x -= reach * 1.01
  } else {
    body.pose(Math.floor(time * 8) / 8)
    if (crawl) {
      poseGhost(body, time, reach, true)
      return
    }
    j.spine.rotation.x += reach * 0.207
    j.face.rotation.x -= reach * 0.192
    j.mandible.rotation.x += reach * 0.237
    for (const [k, side] of [
      [-1, 'L'],
      [1, 'R'],
    ]) {
      j['arm' + side].rotation.x -= reach * (1.11 + 0.11 * k)
      j['arm' + side].rotation.z += k * reach * 0.249
      j['forearm' + side].rotation.x -= reach * 0.273
      j['wrist' + side].rotation.y -= k * reach * Math.PI
      j['tress' + side].rotation.x -= reach * 0.66
    }
  }
}

function contact(scene) {
  const map = canvasMap(96, 96, (g) => {
    const gradient = g.createRadialGradient(48, 48, 0, 48, 48, 48)
    gradient.addColorStop(0, '#070704ff')
    gradient.addColorStop(1, '#07070400')
    g.fillStyle = gradient
    g.fillRect(0, 0, 96, 96)
  })
  const shadow = placard(scene, map, 1.14, 1.18, 0, 0.018, 0)
  shadow.rotation.x = -QUARTER
  shadow.layers.set(1)
  return shadow
}

export class Characters {
  constructor(scene, cam, mat, game, frame) {
    const asGhost = (this.asGhost = game.asGhost)
    const asset = game.ghost.model
    this.actor = asGhost ? visitorModel('visitor', mat) : model(asset, mat.monster)
    // A double behind the first-person lens, seen only by CCTV.
    this.double = model(asGhost ? asset : 'visitor', asGhost ? mat.monster : mat.actor)
    this.double.visible = false
    this.double.detail(2)
    this.shadow = contact(scene)
    this.uniforms = mat.uniforms
    scene.add(this.actor, this.double)
    this.shadows = [this.shadow]
    this.figure = asGhost ? model(asset, mat.monster) : this.actor
    this.group = game.guests.map((g, i) => {
      if (asGhost && !i) return this.actor
      const guest = visitorModel(g.role.model, mat)
      guest.scale.setScalar(g.id === 2 ? 0.934 : 1.036)
      this.shadows.push(contact(scene))
      scene.add(guest)
      return guest
    })
    if (asGhost) {
      scene.add(this.figure)
      this.figure.visible = false
    }
    if (game.ghostType === 'longhair') this.hair = tresses(scene)
    if (game.ghostType === 'paper') {
      this.decoy = model('doll', mat.prop)
      this.decoy.visible = false
      scene.add(this.decoy)
    }
    this.rig = new T.Group()
    if (asGhost) {
      this.right = model(game.ghost.hand, mat.held)
      this.left = model(game.ghost.hand, mat.held)
      this.left.scale.x = -1
      this.rig.add(this.right, this.left)
    } else {
      const phone = model('phone', mat.held),
        grip = model('grip', mat.held)
      this.device = phoneDisplay(phone, frame)
      this.rig.add(phone, grip)
      this.lastPhone = -1
    }
    this.rig.traverse((o) => o.layers.set(2))
    cam.add(this.rig)
  }
  surveillance(game, show) {
    const p = game.player
    if (this.asGhost && this.decoy) {
      this.decoy.visible = show && game.disguised
      this.decoy.position.set(p.x, 0, p.z)
      this.decoy.rotation.y = p.yaw + Math.PI
    }
    this.double.visible =
      show &&
      !game.hidden &&
      !game.ending &&
      !(this.asGhost && (game.disguised || game.phase || game.possession || game.apparition))
    if (!this.double.visible) return
    if (this.asGhost) {
      const clinging = game.surface !== 'floor'
      const crawl = clinging && game.ghostType === 'longhair'
      const y = game.surface === 'ceiling' ? 3.44 : game.surface === 'wall' ? p.y : 0
      this.double.rotation.set(0, p.yaw + Math.PI, p.roll, 'YXZ')
      this.double.position.set(p.x, y, p.z)
      if (crawl) this.double.translateY(-0.426)
      const frozen = game.round?.photo?.freeze
      poseResident(this.double, frozen ? game.time - freezeTime + frozen : game.time, game.strike, crawl)
    } else {
      poseVisitor(
        this.double,
        {
          ...p,
          angle: p.yaw + Math.PI,
          stride: game.stride,
          speed: game.speed,
          state: p.faint ? 'faint' : p.flinch ? 'scream' : 'walk',
          timer: p.flinch,
          reactionTime: 0.68,
        },
        game.time
      )
    }
  }
  poseGuest(game, i, d, fast) {
    const guest = this.group[i],
      g = game.guests[i]
    guest.detail(d > 7 || (fast && d > 4.1) ? 3 : d > 3.6 || fast ? 2 : d > 2 ? 1 : 0)
    poseVisitor(guest, g, game.time + (g.id - 1) * 0.584)
    guest.applyPose()
  }
  update(game, camera, shake, fast, inSight, ceremony) {
    const { player: p, time: t } = game
    const { actor, shadow } = this
    shadow.visible = false
    this.rig.visible = !game.hidden && !(this.asGhost && (game.possession || game.disguised))
    this.uniforms.dissolve.value = 0
    if (ceremony) {
      this.rig.visible = false
      for (const obj of this.group) obj.visible = false
      for (const obj of this.shadows) obj.visible = false
      const { x, z, angle, elapsed } = ceremony
      const body = this.figure
      body.visible = elapsed < 6.33
      const lift = clamp((elapsed - 3.1) / 3.3, 0, 1)
      body.position.set(x, lift * lift * 0.77, z)
      body.rotation.set(0, angle + 0.055 * Math.sin(t), 0)
      body.detail(fast ? 1 : 0)
      poseResident(body, t * 0.32, 0.19)
      this.uniforms.dissolve.value = 0.05 + 0.95 * lift
      return
    }
    const bob = Math.sin(game.stride) * game.speed * 0.0016 * shake
    const offset = clamp(camera.aspect / 1.71, 0.395, 1.27)
    for (const [i, g] of game.guests.entries()) {
      const guest = this.group[i],
        shadow = this.shadows[i + (this.asGhost ? 0 : 1)]
      const d = distance(camera.position, g)
      // Use the room's existing wall spans, leaving room for outstretched
      // arms. A companion behind a closed door needs no joint updates.
      guest.visible =
        (g.state !== 'leave' || g.departing) &&
        d < 16.3 &&
        d > (this.asGhost ? 0.34 : 0.66) &&
        inSight({ left: g.x - 1, right: g.x + 1, top: g.z - 1, bottom: g.z + 1 })
      shadow.visible = guest.visible && !g.y
      if (guest.visible) {
        this.poseGuest(game, i, d, fast)
        shadow.position.set(g.x, 0.018, g.z)
      }
    }
    if (this.asGhost) {
      const forward = game.strike > 0 ? Math.sin((Math.PI * game.strike) / 0.78) : 0
      const jump = Math.floor(t * 7)
      const crawl = game.ghostType === 'crawler' || game.surface !== 'floor'
      const paper = game.ghostType === 'paper'
      const time = paper ? jump / 7 : t
      for (const [obj, k] of [
        [this.left, -1],
        [this.right, 1],
      ]) {
        const jitter = Math.sin(jump * 1.43 + k) * (jump % 18 === 1 ? 0.087 : 0.013)
        const lunge = crawl ? k * Math.sin(game.stride * 0.72) * Math.min(1, game.speed) : 0
        obj.rotation.set(
          1.862 +
            (crawl ? -0.23 : paper ? 0.26 : 0) +
            Math.sin(time * 1.853 + k) * 0.042 +
            forward * 0.084 +
            jitter,
          k * (0.302 + 0.18 * forward),
          k * (0.347 + Math.sin(time * 1.638) * 0.039),
          'YXZ'
        )
        obj.position.set(
          k * ((paper ? 0.222 : 0.244) * offset - 0.049 * forward),
          -0.167 + lunge * 0.052 + bob * k + 0.113 * forward + 0.006 * Math.sin(t * 1.768 + k),
          -0.274 - (crawl ? 0.077 : 0) - lunge * 0.124 - 0.111 * forward
        )
        obj.detail(fast ? 1 : 0)
      }
      this.hair?.update(game, camera)
      this.sighting(game, fast)
      return
    }

    const sway = Math.cos(game.stride * 0.5) * game.speed * 0.0018 * shake
    this.rig.position.set(
      (0.281 - (game.focus ? 0.023 : 0)) * offset + sway,
      -0.238 + bob + 0.002 * Math.sin(t * 2.71) - game.shock * 0.033 - lying(p) * 0.069,
      -0.367
    )
    this.rig.rotation.set(
      -0.18 + 0.021 * shake * Math.cos(t * 1.58),
      -0.317 + sway,
      0.086 + 0.027 * Math.sin(t * 1.98)
    )
    if (t - this.lastPhone > 0.097 || t <= this.lastPhone) {
      this.lastPhone = t
      this.device.update(game, camera.aspect, this.uniforms.exposure.value)
    }
    const event = game.ambush
    const found = !event && game.hides.find((item) => item.reveal > 0)
    if (this.decoy) this.decoy.visible = false
    actor.visible = !!(event || found)
    if (!actor.visible) this.sighting(game, fast)
    this.hair?.update(game, camera, actor)
    if (!event && !found) return
    actor.detail(fast ? 1 : 0)
    const crawl =
      game.ghostType === 'crawler' ||
      (game.ghostType === 'longhair' && (event?.crawl ?? found.kind === 'vent'))
    const age = event ? event.elapsed : 1.95 - found.reveal
    const beat = Math.floor(age * 8) / 8
    const fade = clamp(1 - (event ? event.duration - age : found.reveal) / 0.54, 0, 1)
    let pos,
      reach = 0
    if (found) {
      // When a flashlight inspection succeeds, the figure stays by the opening.
      pos = ahead(found, facing(found, p), Math.min(crawl ? 0.52 : 0.677, distance(found, p) * 0.41))
    } else {
      const rush = event.strategy === '突进',
        side = event.strategy === '侧袭'
      const step = event.hesitant
        ? clamp((beat - 0.303) / 1.36, 0, 1)
        : clamp(beat / (crawl ? 1.385 : rush ? 0.42 : 0.72), 0, 1)
      reach = (1 - (1 - step) ** 2) * (1 - 0.37 * fade)
      const yaw = event.yaw + clamp(diffAngle(p.yaw, event.yaw), -0.4, 0.4) * 0.63
      const flank = event.flank * (side ? 0.58 : 0.21) * (1 - reach * 0.81)
      const range = crawl
        ? game.ghostType === 'crawler'
          ? 1.81
          : 2.327
        : event.hesitant
          ? 1.43
          : 1.207 - 0.371 * event.strength
      const near = ahead(p, yaw + Math.PI + flank, range + fade * 0.54)
      pos = between(event.origin, near, reach)
    }
    actor.position.set(pos.x, crawl && game.ghostType === 'longhair' ? -0.426 : 0, pos.z)
    actor.rotation.set(0, facing(pos, p), 0)
    poseResident(actor, t, reach, crawl)
    if (event?.item?.kind === 'doll' && actor.joints.face)
      actor.joints.face.rotation.z += event.flank * (0.7 - 0.493 * reach)
    this.uniforms.dissolve.value = fade
    shadow.visible = true
    shadow.material.opacity = 0.91 * (1 - fade)
    shadow.scale.y = crawl ? 2.49 : 1.18
    shadow.rotation.order = 'YXZ'
    shadow.rotation.y = actor.rotation.y
    shadow.position.set(pos.x, 0.018, pos.z)
  }
  sighting(game, fast) {
    const spirit = game.round?.spirit
    const a = spirit?.visible ? spirit : game.apparition?.visible ? game.apparition : game.hunter.roam
    const actor = this.figure
    actor.visible = !!a && !a.disguised
    if (!a) return
    if (a.disguised) {
      this.decoy.visible = true
      this.decoy.detail(fast ? 2 : 1)
      this.decoy.position.set(a.x, 0, a.z)
      this.decoy.rotation.y = a.angle
      this.decoy.joints.mask.rotation.z = a.age < 0.45 ? 0.116 : -0.34
      this.shadow.visible = true
      this.shadow.position.set(a.x, 0.018, a.z)
      this.shadow.material.opacity = 0.76
      return
    }
    const upside = a.surface === 'ceiling'
    actor.position.set(a.x, upside ? 3.41 : 0, a.z)
    actor.rotation.set(0, a.angle, upside ? Math.PI : 0, 'YXZ')
    actor.detail(fast ? 2 : 1)
    const left = (a.duration ?? a.life) - a.age
    const frozen = game.round?.photo?.freeze
    this.uniforms.dissolve.value = frozen ? 0.017 : 0.11 + 0.86 * clamp(1 - left / 0.46, 0, 1)
    const time = frozen ? game.time - freezeTime + frozen : game.time
    poseResident(
      actor,
      time,
      game.hair && !game.asGhost ? 0.84 : a.pose === 'strike' || a.kind === 'behind' ? 0.62 : 0.14
    )
    if (!this.asGhost) {
      this.shadow.visible = !upside
      this.shadow.position.set(a.x, 0.018, a.z)
      this.shadow.material.opacity = 0.6 * (1 - this.uniforms.dissolve.value)
    }
  }
  dispose() {
    this.rig.removeFromParent()
    this.hair?.dispose()
    for (const obj of this.group) obj.material.dispose()
    for (const shadow of this.shadows) {
      shadow.material.map.dispose()
      shadow.material.dispose()
    }
    this.device?.material.dispose()
    this.device?.map.dispose()
  }
}
