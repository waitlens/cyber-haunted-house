import * as T from 'three'
import { loadModels } from './models.js'
import { grimeTexture } from './light.js'
import { worldMaterials, post } from './materials.js'
import { environment } from './environment.js'
import { Characters, lying } from './characters.js'
import { Relics } from './relics.js'
import { Recordings } from './recordings.js'
import { Reel } from './reel.js'
import { clamp, pointBlocked, onPlan } from '../level.js'

export { loadModels }
export class Engine {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.info.autoReset = false
    this.camera = new T.PerspectiveCamera(71, 1, 0.032, 21)
    this.camera.rotation.order = 'YXZ'
    this.camera.layers.enable(1)
    this.camera.layers.enable(3)
    this.mirrorCamera = new T.PerspectiveCamera(71, 1, 0.057, 18)
    this.mirrorCamera.rotation.order = 'YXZ'
    this.reflection = new T.WebGLRenderTarget(2, 2)
    this.grime = grimeTexture()
    this.palettes = new Map()
    this.post = post()
    this.lastSize = ''
    this.frame = 0
    const gl = this.renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info')
    this.software =
      !!info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    if (this.software) {
      this.grime.minFilter = T.LinearMipmapNearestFilter
      this.renderer.setOpaqueSort(
        (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id
      )
    }
  }
  bind(game, settings) {
    this.clear()
    this.settings = settings
    const economy = settings.quality === 'low' || (this.software && settings.quality === 'auto')
    if (!this.palettes.has(economy)) {
      const mat = worldMaterials(this.grime, economy)
      mat.uniforms.mirror.value = this.reflection.texture
      this.palettes.set(economy, mat)
    }
    this.mat = this.palettes.get(economy)
    if (game.asGhost) this.post.preparePhase(this.renderer)
    this.feeds = new Recordings(this.mat, game.ghost)
    this.post.uniforms.surveillance.value = this.feeds.video.texture
    this.env = environment(game.layout, game.route, this.mat, this.feeds)
    this.env.scene.add(this.camera)
    this.characters = new Characters(this.env.scene, this.camera, this.mat, game, this.post.target.texture)
    this.relics = game.round?.items.length ? new Relics(this.env, game) : null
    this.sim = game
    this.reel = new Reel(this)
    this.frame = 0
    this.lastMirror = -1
    this.slow = this.software
    this.scaleDown = false
    this.stress = 0
    this.changed = 0
    this.resize()
  }
  clear() {
    this.reel?.dispose()
    this.reel = null
    this.characters?.dispose()
    this.relics?.dispose()
    this.relics = null
    this.env?.dispose()
    this.feeds?.dispose()
    this.post.uniforms.surveillance.value = null
    this.feeds = null
    this.camera.removeFromParent()
    this.env = this.characters = this.sim = null
  }
  adapt(dt, active) {
    if (this.settings.quality !== 'auto') return
    if (this.frame > 4 && !this.slow) {
      this.stress = dt > 0.057 ? this.stress + 1 : Math.max(0, this.stress - 1)
      if (this.stress >= 4) this.slow = true
    }
    const lower = this.slow && (active || this.sim.ambush != null)
    if (lower !== this.scaleDown && this.sim.time > this.changed) {
      this.scaleDown = lower
      this.changed = this.sim.time + (lower ? 0.75 : 0.195)
      this.resize()
    }
  }
  resize() {
    const { quality } = this.settings
    const ratio = window.innerWidth / window.innerHeight
    const cap =
      { high: 1080, medium: 720, low: 378, auto: this.scaleDown ? 382 : this.slow ? 675 : 900 }[quality] ??
      720
    const height = Math.round(
      Math.min(window.innerHeight * (devicePixelRatio || 1), cap, (cap * 1.95) / ratio)
    )
    const width = Math.round(height * ratio)
    const id = [width, height].join('/')
    this.mat.uniforms.rasterHeight.value = height
    if (this.lastSize === id) return
    this.lastSize = id
    this.lastMirror = -1
    for (const cam of [this.camera, this.mirrorCamera]) {
      cam.aspect = ratio
      cam.updateProjectionMatrix()
    }
    this.renderer.setSize(width, height, false)
    this.post.resize(width, height)
    this.reflection.setSize(Math.ceil(width * 0.354), Math.ceil(height * 0.354))
  }
  draw() {
    const { sim: game, camera: cam, renderer: r, env, settings, mat, mirrorCamera: mc } = this
    const { eye: p, time: t } = game
    const v = game.apparition?.guest
      ? game.guests[game.apparition.guest - 1]
      : game.asGhost
        ? game.subject
        : game.visitor
    const shake = settings.shake ? 1 : 0,
      reduced = !!settings.reduceFlash
    const bob = Math.sin(game.stride) * game.speed * 0.0043
    const impact = (game.shock * 0.016 + game.strike * 0.029) * shake
    const crawl = game.ambush?.crawl ? Math.sin((Math.PI * game.ambush.elapsed) / game.ambush.duration) : 0
    // In a solid wall retain the last interior image, then dissolve through
    // it. Never show a cutaway of the unmodelled outside of the building.
    const inWall = game.phase && (!onPlan(p) || pointBlocked(p, game.walkBlocks, 0.15))
    const lens = inWall ? (game.phase.elapsed * 2 < game.phase.duration ? game.phase.from : game.phase.to) : p
    const down = lying(p)
    cam.position.set(lens.x, p.y + bob * shake - down * 1.28, lens.z)
    cam.rotation.set(
      p.pitch + impact * Math.sin(t * 43) - 0.341 * crawl * shake * clamp(1 + p.pitch * 1.2, 0, 1),
      p.yaw + impact * Math.cos(t * 51),
      (p.roll || 0) + shake * (bob * 0.411 + down * 0.48) + impact * Math.sin(t * 41)
    )
    const ceremony = this.relics?.update(game, cam)
    const fast = settings.quality === 'low' || this.scaleDown
    env.update(game)
    const inSight = env.cull(game, 17.3, fast, cam)
    const u = mat.uniforms,
      postU = this.post.uniforms
    u.time.value = postU.time.value = t
    u.alarm.value = game.shock * 0.49
    u.ghostSight.value = game.asGhost ? 1 : 0
    const hum = Math.sin(t * 6.07) + 0.33 * Math.sin(t * 21.34)
    // Short, irregular ballast failures punctuate long periods of stable light.
    const dropout = (t + 4.53) % 13.67
    const badContact = dropout < 0.093 || (dropout > 0.18 && dropout < 0.295)
    const age = 3.4 - game.flicker
    const dark = game.flicker && ((age > 0.21 && age < 0.5) || (age > 1.48 && age < 1.73) || age > 2.787)
    u.mains.value = reduced ? (game.flicker ? 0.831 : 1) : dark || badContact ? 0.319 : 0.977 + hum * 0.021
    for (let i = 0; i < 6; i++) {
      const room = game.rooms[i]
      const pulse = room.flicker && Math.sin(9 * t + i) + Math.sin(17 * t - 2 * i) < 0.38
      const dim = room.off ? 0.045 : pulse ? (reduced ? 0.74 : 0.093) : 1
      const power = i < 3 ? u.westPower : u.eastPower
      power.value.setComponent(i % 3, dim)
    }
    if (game.asGhost) {
      u.beamOrigin.value.set(v.x, 1.31, v.z)
      u.beamDir.value.set(Math.sin(v.angle), -0.173, Math.cos(v.angle)).normalize()
      u.beamPower.value = 0.745
    } else {
      u.beamOrigin.value.copy(cam.position)
      cam.getWorldDirection(u.beamDir.value)
      u.beamPower.value = game.lamp ? (game.focus ? 2.38 : 1.53) : 0
    }
    u.focus.value = game.focus ? 1 : 0
    if (ceremony) {
      u.beamOrigin.value.copy(cam.position)
      cam.getWorldDirection(u.beamDir.value)
      u.beamPower.value = 1.35
    }
    u.exposure.value = postU.exposure.value = settings.brightness
    postU.fear.value = game.fear
    postU.jump.value = game.shock
    const phase = game.phase ? Math.sin((Math.PI * game.phase.elapsed) / game.phase.duration) : 0
    postU.phase.value = phase
    postU.interference.value = Math.max(game.static, phase * 0.84)
    postU.ar.value = clamp(game.ar, 0, 1)
    postU.reduced.value = reduced ? 1 : 0
    this.characters.update(game, cam, shake, fast, inSight, ceremony)
    r.info.reset()
    if (this.feeds.update(r, game, env, this.characters, reduced, fast)) env.cull(game, 17.3, fast, cam)
    this.frame++
    const reflections = !game.phase && settings.quality !== 'low' && !this.scaleDown && p.pitch < 0.76
    u.reflections.value = reflections ? 1 : 0
    const cache =
      this.slow &&
      settings.quality === 'auto' &&
      this.lastMirror >= 0 &&
      t - this.lastMirror < 0.318 &&
      game.shock === 0 &&
      !game.flicker &&
      game.strike === 0
    if (reflections && !cache) {
      this.lastMirror = t
      mc.position.copy(cam.position)
      mc.position.y *= -1
      mc.rotation.set(-cam.rotation.x, cam.rotation.y, -cam.rotation.z)
      mc.updateMatrixWorld(true)
      u.mirrorVP.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse)
      r.setRenderTarget(this.reflection)
      r.render(env.scene, mc)
    }
    r.setRenderTarget(this.post.target)
    r.render(env.scene, cam)
    this.post.draw(r)
    // The phone samples the completed room image. Draw the real grip and
    // handset once on a cleared depth plane, without copying the colour buffer.
    if (this.characters.rig.visible) {
      r.autoClear = false
      r.clearDepth()
      cam.layers.set(2)
      r.render(this.characters.rig, cam)
      cam.layers.set(0)
      cam.layers.enable(1)
      cam.layers.enable(3)
      r.autoClear = true
    }
    this.reel.record()
  }
}
