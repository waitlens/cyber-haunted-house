import * as T from 'three'
import { loadModels } from './models.js'
import { grimeTexture } from './light.js'
import { worldMaterials, post } from './materials.js'
import { environment } from './environment.js'
import { Characters } from './characters.js'
import { clamp } from '../level.js'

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
    this.camera.layers.enable(2)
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
    this.software = !!info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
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
    this.env = environment(game.layout, game.route, this.mat)
    this.env.scene.add(this.camera)
    this.characters = new Characters(this.env.scene, this.camera, this.mat, game.asGhost)
    this.sim = game
    this.frame = 0
    this.lastMirror = -1
    this.slow = this.software
    this.scaleDown = false
    this.stress = 0
    this.changed = 0
    this.resize()
  }
  clear() {
    this.characters?.dispose()
    this.env?.dispose()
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
      { high: 1080, medium: 720, low: 378, auto: this.scaleDown ? 382 : this.slow ? 675 : 900 }[quality] ?? 720
    const height = Math.round(Math.min(window.innerHeight * (devicePixelRatio || 1), cap, (cap * 1.95) / ratio))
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
    const { player: p, time: t, visitor: v } = game
    const shake = settings.shake ? 1 : 0,
      reduced = settings.reduceFlash
    const bob = Math.sin(game.stride) * game.speed * 0.0043
    const impact = (game.shock * 0.057 + game.strike * 0.041) * shake
    cam.position.set(p.x, p.y + bob * shake, p.z)
    cam.rotation.set(
      p.pitch + impact * Math.sin(t * 71),
      p.yaw + impact * Math.cos(t * 51),
      shake * bob * 0.411 + impact * Math.sin(t * 41)
    )
    const fast = settings.quality === 'low' || this.scaleDown
    env.cull(game, 17.3, fast, cam)
    env.update(game)
    this.characters.update(game, cam, shake, fast)
    const u = mat.uniforms,
      postU = this.post.uniforms
    u.time.value = postU.time.value = t
    u.alarm.value = game.shock * 0.49
    u.ghostSight.value = game.asGhost ? 1 : 0
    u.mains.value = !game.flicker
      ? 1
      : reduced
        ? 0.78
        : Math.sin(t * 15) + Math.sin(t * 7.31) > 0.32
          ? 0.108
          : 1.12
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
    postU.exposure.value = settings.brightness
    postU.fear.value = game.fear
    postU.jump.value = game.shock
    postU.interference.value = game.static
    postU.ar.value = clamp(game.ar, 0, 1)
    postU.reduced.value = reduced ? 1 : 0
    r.info.reset()
    this.frame++
    const reflections = settings.quality !== 'low' && !this.scaleDown && p.pitch < 0.76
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
  }
}
