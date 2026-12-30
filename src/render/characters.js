import * as T from 'three'
import { ahead, clamp, between, distance, facing, diffAngle, mix, QUARTER } from '../level.js'
import { model } from './models.js'
import { phoneDisplay, placard, canvasMap } from './displays.js'

function poseVisitor(visitor, g, t) {
  const j = visitor.joints,
    pace = g.stride
  const run = g.state === 'run' ? 1 : 0,
    moving = g.speed > 0.1
  const scream = g.state === 'scream' ? clamp(Math.min((0.851 - g.timer) * 8, g.timer * 6), 0, 1) : 0,
    freeze = g.state === 'freeze' ? clamp(Math.min((1.927 - g.timer) * 6, g.timer * 5), 0, 1) : 0,
    idle = g.state === 'wait'
  const wobble = freeze * Math.sin(43 * t) * 0.018
  const bob = moving ? 0.025 + 0.023 * Math.cos(2 * pace) : 0.005 * Math.sin(t * 2)
  visitor.position.set(g.x, bob, g.z)
  visitor.rotation.y = g.angle
  const swing = moving ? Math.sin(pace) * (0.344 + 0.286 * run) : 0
  j.spine.rotation.x = 0.035 + run * 0.25 - scream * 0.288 - freeze * 0.142
  j.spine.rotation.y = swing * 0.114 + wobble
  j.face.rotation.set(-0.05 - scream * 0.311 - wobble, Math.sin(t * 1.58) * (idle ? 0.45 : 0.163), wobble)
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1
    j['leg' + side].rotation.x = swing * sign - (moving ? 0.147 : 0)
    j['knee' + side].rotation.x = moving
      ? 0.128 + (0.393 + 0.448 * run) * Math.max(0, Math.cos(pace) * sign)
      : 0.017
    const phone = side === 'L'
    const rest = -swing * sign * (phone ? 0.33 : 1.28) - 0.245
    j['arm' + side].rotation.x = mix(rest, phone ? -1.17 : -1.88, scream) - freeze * 0.429
    j['arm' + side].rotation.z = sign * (0.081 + (phone ? 0.32 : 0.501) * scream + 0.18 * freeze)
    j['forearm' + side].rotation.x = mix(phone ? -1.51 : -0.37, phone ? -1.083 : -0.876, scream) - run * 0.326
  }
}
function poseGhost(o, t, lunge) {
  const j = o.joints
  j.spine.rotation.x = 0.121 + lunge * 0.168
  j.spine.rotation.y = Math.sin(t * 1.2) * 0.098
  j.face.rotation.set(
    -0.045 - 0.115 * lunge,
    Math.sin(t * 5) * 0.125,
    -0.24 + 0.06 * Math.sin(t * 9) + 0.29 * lunge
  )
  j.mandible.rotation.x = 0.12 + 0.33 * lunge + 0.11 * Math.sin(t * 33) * lunge
  j.armL.rotation.x = -0.362 - lunge * 1.067
  j.armL.rotation.z = -0.341 - 0.22 * lunge
  j.armR.rotation.x = -0.262 - lunge * 1.134
  j.armR.rotation.z = 0.275 + 0.271 * lunge
  j.forearmL.rotation.x = -0.691 - 0.334 * lunge
  j.forearmR.rotation.x = -0.345 - 0.544 * lunge
}

export class Characters {
  constructor(scene, cam, mat, asGhost) {
    this.asGhost = asGhost
    this.actor = model(asGhost ? 'visitor' : 'ghost', asGhost ? mat.actor : mat.monster)
    this.holo = model('ghost', mat.holo)
    this.holo.detail(2)
    this.shadow = placard(
      scene,
      canvasMap(128, 128, g => {
        const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64)
        gradient.addColorStop(0, '#020308ff')
        gradient.addColorStop(1, '#02030500')
        g.fillStyle = gradient
        g.fillRect(0, 0, 128, 128)
      }),
      1.24,
      1.13,
      0,
      0.022,
      0
    )
    this.shadow.rotation.x = -QUARTER
    this.shadow.layers.set(1)
    scene.add(this.actor, this.holo)
    this.rig = new T.Group()
    if (asGhost) {
      this.right = model('claw', mat.held)
      this.left = model('claw', mat.held)
      this.left.scale.x = -1
      this.rig.add(this.right, this.left)
    } else {
      const phone = model('phone', mat.held),
        grip = model('grip', mat.held)
      this.device = phoneDisplay()
      grip.detail(1)
      this.panel = placard(phone, this.device.map, 0.076, 0.156, 0, 0.085, 0.01196)
      this.panel.material.depthTest = false
      this.panel.renderOrder = 10
      this.rig.add(phone, grip)
      this.lastPhone = -1
    }
    this.rig.traverse(o => o.layers.set(2))
    cam.add(this.rig)
  }
  update(game, camera, shake, fast) {
    const { player: p, time: t, visitor: v, ambush } = game
    const actor = this.actor
    this.shadow.visible = false
    this.holo.visible = false
    this.rig.visible = !game.hidden
    const bob = Math.sin(game.stride) * game.speed * 0.0016 * shake
    const offset = clamp(camera.aspect / 1.71, 0.57, 1.27)
    if (this.asGhost) {
      const forward = game.strike > 0 ? Math.sin((Math.PI * game.strike) / 0.78) : 0
      for (const [obj, k] of [
        [this.left, -1],
        [this.right, 1],
      ]) {
        obj.rotation.order = 'YXZ'
        obj.rotation.set(
          1.869 + Math.sin(t * 1.853 + k) * 0.042 + forward * 0.084,
          k * (0.293 + 0.1 * forward),
          k * (0.347 + Math.sin(t * 1.638) * 0.039)
        )
        obj.position.set(
          k * (0.262 * offset - 0.046 * forward),
          -0.229 + bob * k + 0.132 * forward + 0.009 * Math.sin(t * 1.768 + k),
          -0.233 - 0.117 * forward
        )
      }
      const d = distance(p, v)
      actor.detail(d > 8 ? 3 : d > 4 ? 2 : fast || d > 2 ? 1 : 0)
      actor.visible = d < 16
      this.left.detail(fast ? 1 : 0)
      this.right.detail(fast ? 1 : 0)
      poseVisitor(actor, v, t)
      this.shadow.visible = true
      this.shadow.position.set(v.x, 0.021, v.z)
    } else {
      const sway = Math.cos(game.stride * 0.5) * game.speed * 0.0018 * shake
      this.rig.position.set(
        (0.255 - (game.focus ? 0.023 : 0)) * offset + sway,
        -0.255 + bob + 0.002 * Math.sin(t * 2.71) - game.shock * 0.053,
        -0.362
      )
      this.rig.rotation.set(
        -0.18 + 0.021 * shake * Math.cos(t * 1.58),
        -0.329 + sway,
        0.12 + 0.032 * Math.sin(t * 1.98)
      )
      if (t - this.lastPhone > 0.093 || this.lastPhone < 0) {
        this.lastPhone = t
        this.device.update(game)
      }
      actor.visible = !!ambush
      if (ambush) {
        actor.detail(fast ? 1 : 0)
        const a = ambush,
          age = a.elapsed
        const rush = a.strategy === '突进',
          side = a.strategy === '侧袭'
        const rising = a.item?.kind === 'vent',
          doll = a.item?.kind === 'doll'
        const advance = clamp(age / (rush ? 0.243 : rising ? 0.46 : 0.354), 0, 1)
        const fade = clamp((age - 1.074) / 0.566, 0, 1)
        const reach = 1 - (1 - advance) ** 3,
          lunge = reach * (1 - 0.624 * fade)
        // Maintain the attack direction once it starts. A quick turn can dodge the close-up.
        const yaw = a.yaw + clamp(diffAngle(p.yaw, a.yaw), -0.43, 0.43) * 0.67
        const flank = a.flank * ((side ? 0.85 : 0.214) * (1 - reach * 0.79) + fade * 0.48)
        const near = ahead(
          p,
          yaw + Math.PI + flank,
          1.402 - 0.374 * a.strength + (rush ? -0.05 : 0) + fade * 0.516
        )
        const pos = between(a.origin, near, reach)
        const crouch = rising ? -0.91 * (1 - advance) ** 2 : 0
        actor.position.set(
          pos.x,
          -0.114 + crouch + clamp(p.pitch * 0.872, -0.58, 0.56) * lunge - 0.33 * fade,
          pos.z
        )
        actor.rotation.y = facing(pos, p)
        actor.scale.setScalar(0.956 + 0.047 * lunge)
        poseGhost(actor, t, lunge)
        const { spine, face, armL, armR } = actor.joints
        if (doll) face.rotation.z += a.flank * (0.69 - 0.532 * clamp((age - 0.371) * 11, 0, 1))
        if (side) {
          spine.rotation.z = a.flank * 0.192 * lunge
          face.rotation.z -= a.flank * 0.384
          ;(a.flank > 0 ? armR : armL).rotation.x += 0.537 * lunge
        } else spine.rotation.z = 0
        actor.material.uniforms.dissolve.value = fade
        this.shadow.visible = true
        this.shadow.material.opacity = 1 - fade
        this.shadow.position.set(pos.x, 0.021, pos.z)
      }
    }
    let best = Infinity
    for (const item of game.props) {
      if ((item.kind !== 'projector' || !item.active) && !item.reveal) continue
      const d = distance(p, item)
      if (d > best || d > 14) continue
      best = d
      const reveal = item.reveal > 0
      const pos = reveal ? ahead(item, facing(item, p), Math.min(0.948, d * 0.46)) : item
      this.holo.visible = true
      this.holo.detail(d > 5 ? 3 : d > 1.54 || fast ? 2 : 1)
      this.holo.position.set(pos.x, (reveal ? 0.087 : 0.529) + 0.07 * Math.sin(t * 3), pos.z)
      this.holo.rotation.y = facing(pos, p) + 0.24 * Math.sin(t * 2.556)
      const amount = reveal ? item.reveal : item.active
      const scale = (reveal ? 0.886 : 0.856) * clamp(amount * 3.5, 0, 1)
      this.holo.scale.set(scale * (1 + 0.086 * Math.cos(42 * t)), scale, scale)
      poseGhost(this.holo, t, 0.432)
    }
  }
  dispose() {
    this.rig.removeFromParent()
    this.shadow.material.map.dispose()
    this.shadow.material.dispose()
    if (this.panel) {
      this.panel.material.dispose()
      this.device.map.dispose()
    }
  }
}
