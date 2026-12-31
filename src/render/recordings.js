import * as T from 'three'
import { clamp, clearLine, distance, dir, facing, propTypes } from '../level.js'
import { model } from './models.js'
import { poseResident } from './characters.js'
import { receiver } from './displays.js'

// Two independent channels. Glass holds an impossible room behind it, always
// number 407. The camera on the landing sees the actual layout and both actors.
export class Recordings {
  constructor(mat, ghost) {
    this.mat = mat
    this.film = new T.WebGLRenderTarget(192, 288)
    this.video = new T.WebGLRenderTarget(256, 192)
    this.signals = []
    this.lastFilm = this.lastVideo = -1
    this.set = new T.Scene()
    this.set.background = new T.Color(0.084, 0.085, 0.057)
    this.lens = new T.PerspectiveCamera(57, 2 / 3, 0.04, 8)
    this.surveillance = new T.PerspectiveCamera(62, 4 / 3, 0.06, 13)
    this.surveillance.layers.enable(1)
    this.surveillance.rotation.order = 'YXZ'
    this.apparition = model(ghost.model, mat.monster)
    this.apparition.detail(1)
    this.set.add(this.apparition)
    for (const [name, x, z] of [
      ['wall', 0, 14],
      ['apartment', 0.34, 14.145],
      ['floor', 0, 16],
    ]) {
      const obj = model(name, mat.wall)
      obj.position.set(x, 0, z)
      obj.detail(2)
      this.set.add(obj)
    }
  }
  add(parent, type, item) {
    const target = type === 'monitor' ? this.video : this.film
    const material = receiver(parent, type, target.texture, this.mat.uniforms.grime)
    this.signals.push({ parent, type, item, material })
  }
  update(renderer, game, env, actors, reduced, fast) {
    const { time: t, eye: p } = game
    let glass,
      nearest = Infinity,
      monitor = false
    for (const { parent, item, type, material } of this.signals) {
      if (!parent.visible || distance(parent.position, p) > 13) continue
      const u = material.uniforms
      u.time.value = t
      u.reduced.value = Number(reduced)
      if (type === 'monitor') {
        monitor = true
        u.live.value = 1
        continue
      }
      const prop = game.byId.get(item.id)
      const d = distance(prop, p)
      u.offset.value = clamp(Math.sin(facing(prop, p) - dir(prop)) * 0.14, -0.143, 0.143)
      u.live.value = clamp(prop.active * 2, 0, 1)
      if (type === 'projector' && prop.active) {
        u.live.value *= clamp((propTypes.projector.time - prop.active) * 1.284, 0, 1)
      }
      // Let a visitor who pauses in front of the TV catch another glimpse.
      if (type === 'tv' && !prop.active) {
        u.live.value = 0.61 * clamp(11 * Math.sin(t * 0.863 + item.id) - 10, 0, 1)
      }
      if (d < nearest && (type === 'projector' || u.live.value > 0)) {
        nearest = d
        glass = { type, prop, u }
      }
    }
    if (glass && (this.lastFilm < 0 || t <= this.lastFilm || t - this.lastFilm >= (fast ? 0.195 : 0.119))) {
      this.lastFilm = t
      this.drawFilm(renderer, t, glass)
    }
    if (
      (game.ar > 0 || monitor) &&
      (this.lastVideo < 0 || t <= this.lastVideo || t - this.lastVideo > (game.ar ? 0.174 : 0.395))
    ) {
      this.lastVideo = t
      this.drawSecurity(renderer, game, env, actors)
      return true
    }
    return false
  }
  drawFilm(renderer, t, { prop, type, u }) {
    const { uniforms } = this.mat
    const close = prop.active ? clamp(propTypes[type].time - prop.active, 0, 1) : 0
    const d = Math.floor(close * 6) / 6
    const ghost = this.apparition
    ghost.position.set(0.034 * Math.sin(t * 2), 0, 15.39 + 0.37 * d)
    ghost.rotation.y = -u.offset.value * 0.47
    poseResident(ghost, t, 0.122 * d)
    this.lens.position.set(u.offset.value * 1.31, 1.29, 17.621)
    if (ghost.asset === 'crawler') {
      this.lens.position.set(0.095 + u.offset.value, 0.61, 17.142)
      this.lens.lookAt(0, 0.31, 15.78)
    } else this.lens.lookAt(0, 0.952 + d * 0.103, 15.639)
    const power = uniforms.beamPower.value,
      fade = uniforms.dissolve.value
    uniforms.beamPower.value = 0
    uniforms.dissolve.value = 0
    renderer.setRenderTarget(this.film)
    renderer.render(this.set, this.lens)
    uniforms.dissolve.value = fade
    uniforms.beamPower.value = power
  }
  drawSecurity(renderer, game, env, actors) {
    const cam = this.surveillance
    const subject = game.asGhost ? game.subject : game.player
    const d = game.asGhost ? subject.d : game.progress
    // Fixed viewpoints per section of the route. Switch sides at blind corners.
    const road = game.route
    let at
    for (const offset of [4, -4, 2, -2]) {
      const point = road.at(Math.floor(d / 2) * 2 + offset)
      if (distance(point, subject) > 1.54 && clearLine(point, subject, game.sightBlocks)) {
        at = point
        break
      }
    }
    at ??= road.at(d)
    cam.position.set(at.x, 2.917, at.z)
    cam.lookAt(subject.x, 0.954, subject.z)
    env.cull(game, 12.7, true, cam)
    const visible = actors.group.map((obj, i) => {
      const show = obj.visible
      obj.visible = game.guests[i].state !== 'leave' || game.guests[i].departing
      // The wall monitor may be watching someone several rooms away.
      // Their main-camera pose can be stale or have never been sampled.
      if (obj.visible && !show) actors.poseGuest(game, i, distance(cam.position, game.guests[i]), true)
      return show
    })
    actors.surveillance(game, true)
    const u = this.mat.uniforms
    const reflections = u.reflections.value
    u.reflections.value = 0
    renderer.setRenderTarget(this.video)
    renderer.render(env.scene, cam)
    u.reflections.value = reflections
    actors.surveillance(game, false)
    actors.group.forEach((obj, i) => {
      obj.visible = visible[i]
    })
  }
  dispose() {
    for (const { material } of this.signals) material.dispose()
    this.video.dispose()
    this.film.dispose()
  }
}
