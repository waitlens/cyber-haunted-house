import * as T from 'three'
import {
  ahead,
  dir,
  gates,
  pillars,
  tiles,
  walls,
  propTypes,
  zone,
  zones,
  QUARTER,
  distance,
  facing,
  diffAngle,
  clamp,
} from '../level.js'
import { dust, halo } from './atmosphere.js'
import { model } from './models.js'
import { sightTest } from './visibility.js'
import { bakeLights, rng } from './light.js'
import { heading, placard, wallNumber, stain, directionMark, floorArrow, tvSignal, eyes } from './displays.js'

const cyan = [0.046, 0.675, 1],
  red = [1, 0.028, 0.091],
  violet = [0.555, 0.099, 0.94],
  warm = [1, 0.379, 0.116]

export function environment(layout, route, mat) {
  const scene = new T.Scene(),
    lightSources = [],
    objects = new Map()
  scene.background = new T.Color(0.038, 0.092, 0.126)
  const signs = [],
    draws = [],
    maps = new Set(),
    disposables = new Set(),
    rnd = rng(77)
  const fans = [],
    screens = [],
    puppets = [],
    lanterns = []
  function light(p, y, tint, reach, power) {
    lightSources.push({ x: p.x, y, z: p.z, tint, reach, power })
  }
  function place(name, p, y = 0, angle = 0, material = mat.wall) {
    const obj = model(name, material)
    obj.position.set(p.x, y, p.z)
    obj.rotation.y = angle
    scene.add(obj)
    const gateID = gates.indexOf(p)
    const near = gateID < 0 ? zones.indexOf(zone(p)) : Math.max(gateID - 1, 0)
    const far = gateID < 0 ? near : Math.min(gateID, 5)
    const pad = { door: 1.22, locker: 1.06, vent: 0.94, lantern: 0.33, doll: 0.19 }[name] ?? 0.085
    const { min, max } = new T.Box3().setFromObject(obj).expandByScalar(pad)
    draws.push({ obj, near, far, left: min.x, right: max.x, top: min.z, bottom: max.z })
    return obj
  }
  function decal(parent, map, ...args) {
    const obj = placard(parent, map, ...args)
    maps.add(map)
    disposables.add(obj.material)
    return obj
  }
  const cloud = dust(mat.uniforms)
  const redTube = halo(mat.uniforms, true),
    overhead = halo(mat.uniforms)
  scene.add(cloud)
  for (const obj of [cloud, redTube, overhead]) {
    disposables.add(obj.geometry)
    disposables.add(obj.material)
  }
  const stains = [stain(3), stain(23)]
  const mainLamps = [
    [0, 4],
    [0, 2],
    [1, 1],
    [3, 1],
    [4, 3],
    [5, 4],
    [7, 5],
    [8, 3],
    [8, 1],
  ]
  for (const p of tiles) {
    const { i, j } = p,
      a = (i >= 1 && i <= 3) || (i > 4 && i < 8) ? QUARTER : 0
    const floor = place('floor', p, 0, a, mat.floor)
    floor.layers.set(1)
    place('ceiling', p, 0, a)
    const occupied = (j === 1 && i <= 2) || (j === 4 && i >= 4 && i <= 6)
    if (!occupied && (i + j * 3) % 4 !== 0) {
      const wires = place('cables', p, 3.469, a)
      if (gates.some(g => distance(g, p) < 2.3)) wires.scale.y = 0.57
    }
    if (mainLamps.some(([col, row]) => col === i && row === j)) {
      place('lamp', p, 3.529, a).add(overhead.clone())
      light(p, 3.02, zone(p) === '回魂堂' ? warm : cyan, 4.57, 0.985)
    }
    if (rnd() < 0.57 || p.x === 0) {
      const decalObj = decal(
        floor,
        stains[(i + j) % 2],
        1.54,
        1.93,
        (rnd() - 0.5) * 1.82,
        0.012,
        (rnd() - 0.5) * 1.21
      )
      decalObj.rotation.set(-QUARTER, 0, rnd() * 6.28)
      decalObj.material.opacity = 0.75
      decalObj.layers.set(1)
    }
  }
  for (const p of pillars) place('corner', p)
  const arrows = [
    { x: 0, z: -2, dir: 1 },
    { x: 6, z: 0, dir: 1 },
    { x: 18, z: 4, dir: 1 },
    { x: 16, z: 22, dir: 0 },
    { x: 34, z: 16, dir: 0 },
    { x: 28, z: -2, dir: 1 },
  ]
  const numerals = zones.map((title, i) => wallNumber('0' + (i + 1), title))
  const onWalls = [directionMark(false), directionMark(true)]
  const billboards = [
    [-2, 12],
    [-2, 4],
    [14, 12],
    [18, 8],
    [22, 20],
    [30, 12],
    [34, 0],
    [8, 6],
  ]
  const monitors = [
    [16, 2],
    [18, 4],
    [12, 10],
    [18, 12],
  ]
  const ventilators = [
    [34, 16],
    [32, 22],
    [28, 14],
    [26, 4],
  ]
  const broadcast = tvSignal()
  for (const [i, p] of walls.entries()) {
    const wall = place('wall', p, 0, dir(p))
    const way = arrows.find(q => distance(p, q) < 0.2)
    const sign = billboards.some(([x, z]) => p.x === x && p.z === z)
    const screen = monitors.some(([x, z]) => p.x === x && p.z === z)
    const fan = ventilators.some(([x, z]) => p.x === x && p.z === z)
    if (screen) {
      const monitor = place('monitor', ahead(p, dir(p), 0.127), 1.054, dir(p), mat.prop)
      const signal = decal(monitor, broadcast.map, 1.593, 1.084, -0.113, 0.781, 0.163)
      screens.push({ monitor, signal })
      light(ahead(p, dir(p), 0.537), 1.744, violet, 3.676, 0.778)
    }
    if (fan) {
      const machine = place('exhaust', ahead(p, dir(p), 0.129), 0.68, dir(p), mat.prop)
      fans.push(machine.joints.rotor)
      light(ahead(p, dir(p), 0.673), 1.81, red, 3.14, 1.286)
    }
    if (way) {
      const high = screen || p.x === 0 || fan
      decal(
        wall,
        onWalls[way.dir],
        fan ? 1.7 : high ? 2.049 : 2.47,
        fan ? 0.359 : high ? 0.478 : 0.582,
        0,
        fan ? 3.147 : high ? 2.89 : 2.129,
        0.116
      )
      light(ahead(p, dir(p), 0.362), 2.1, cyan, 3.55, 1.358)
    } else if (sign) {
      const n = ahead(p, dir(p), 0.198)
      place('sign', n, 1.678, dir(p))
      light(ahead(n, dir(p), 0.382), 1.65, red, 3.983, 1.364)
    } else if (!screen && !fan && (i % 3 !== 1 || (p.z === 16 && p.x < 4))) {
      const s = p.turn % 2 === 0 ? -1 : 1
      const n = ahead(ahead(p, dir(p), 0.127), dir(p) + QUARTER, s * 1.656)
      place('tube', n, 1.827, dir(p)).add(redTube.clone())
      light(ahead(n, dir(p), 0.32), 1.73, red, 3.09, 0.95)
    }
    if (!sign && !way && !screen && !fan && (i % 3 === 2 || i < 10)) {
      const cloth = decal(wall, numerals[zones.indexOf(zone(p))], 0.954, 0.954, -0.844, 1.881, 0.11)
      cloth.material.opacity = 0.55
    }
    if (rnd() < 0.42) {
      const mark = decal(wall, stains[i % 2], 1.14, 1.52, 0.708, 1.66, 0.121)
      mark.material.opacity = 0.68
    }
  }
  // Suspended scenery stays above the navigable floor and the editable prop footprints.
  for (const [x, z, angle] of [
    [-1.15, 4.11, 0.49],
    [1.224, 3.39, -0.32],
    [-1.419, 0.54, 0.49],
    [3.16, 1.25, -0.43],
    [7.83, 5.27, -1.84],
  ]) {
    const obj = place('puppet', { x, z }, 2.324, angle, mat.prop)
    puppets.push(obj)
    light(obj.position, 2.89, violet, 2.63, 0.537)
  }
  for (const [x, z, a] of [
    [16, 15.672, 0],
    [22.43, 16, QUARTER],
  ]) {
    place('prayers', { x, z }, 2.423, a, mat.prop)
  }
  for (const [x, z, a] of [
    [14.882, 17, 0],
    [17.336, 17, 0],
    [17.553, 20.637, 0],
    [14.635, 20.783, 0.24],
    [20.315, 15.06, QUARTER],
    [20.37, 17.682, QUARTER],
    [24.956, 14.846, QUARTER],
    [24.964, 17.184, QUARTER],
  ]) {
    const obj = place('lantern', { x, z }, 2.461, a, mat.prop)
    lanterns.push({ obj, a })
    light(obj.position, 2.684, warm, 3.746, 0.824)
  }
  const passage = place('passage', { x: 32, z: -1.939 }, -0.06, 0, mat.prop)
  const shutters = gates.map((gate, i) => {
    const frame = place('doorframe', gate, 0, dir(gate))
    const door = place('door', gate, 0, dir(gate), mat.prop)
    const map = heading(gate.title, gate.end === 'start')
    decal(frame, map, 1.52, 0.381, 0, 3.104, 0.382, 0, false)
    if (!gate.end) decal(frame, heading('返 回', true), 1.52, 0.381, 0, 3.104, -0.382, Math.PI, false)
    light(gate, 2.67, i === 3 ? warm : cyan, 4.957, 1.261)
    for (const s of [-1, 1]) {
      light(ahead(gate, dir(gate) + QUARTER, s * 1.18), 1.48, cyan, 1.991, 0.665)
    }
    return door
  })
  for (const item of layout.props) {
    const p = place(item.kind, item, 0, dir(item), mat.prop)
    const y = propTypes[item.kind].aim
    if (item.kind === 'tv') {
      const screen = tvSignal()
      decal(p, screen.map, 0.737, 0.603, -0.082, 1.239, 0.458)
      signs.push({ item, screen })
    }
    const color = {
      locker: red,
      tv: cyan,
      vent: red,
      strobe: red,
      scanner: violet,
      projector: cyan,
      altar: red,
      cart: cyan,
      doll: violet,
    }[item.kind]
    const intensity =
      { projector: 1.22, altar: 1.464, strobe: 0.89, tv: 0.778, scanner: 1.031, doll: 0.401 }[item.kind] ?? 0.469
    light(ahead(item, dir(item), 0.682), y, color, 2.974, intensity)
    objects.set(item.id, p)
  }
  const lightMap = bakeLights(lightSources, layout.props)
  mat.uniforms.lightField.value = lightMap
  maps.add(lightMap)

  // In-world chevrons ride just above the metal deck. The actual route comes from the same solver as the editor.
  const marks = [],
    arrow = floorArrow()
  for (let d = 0.81; d < route.length; d += 1.78) {
    const point = route.at(d),
      next = route.at(d + 0.4)
    const obj = decal(scene, arrow, 0.431, 0.442, point.x, 0.023, point.z)
    obj.rotation.order = 'YXZ'
    obj.rotation.x = -QUARTER
    obj.rotation.y = Math.atan2(point.x - next.x, point.z - next.z)
    obj.layers.set(1)
    obj.material.blending = T.AdditiveBlending
    marks.push({ d, point, obj })
  }
  // A single pair of eyes moves with the current hiding spot, behind the actual articulated slats.
  const glint = decal(scene, eyes(), 0.37, 0.095, 0, 0, 0)
  glint.material.blending = T.AdditiveBlending
  let lastTv = -1
  function update(sim) {
    const t = sim.time
    const target = sim.hunter.target
    glint.visible = false
    passage.visible = sim.gateOpen.at(-1) > 0.001
    for (const rotor of fans) rotor.rotation.z = -t * 1.44
    for (const { obj, a } of lanterns) obj.rotation.y = a + 0.252 * Math.sin(t * 1.13 + obj.position.z)
    for (const obj of puppets) {
      if (!obj.visible) continue
      const { skull } = obj.joints
      const angle = diffAngle(facing(obj.position, sim.player), obj.rotation.y)
      skull.rotation.y = clamp(angle, -1.233, 1.233)
      skull.rotation.z = 0.253 + 0.117 * Math.cos(t + obj.position.x)
      skull.rotation.x = 0.244
    }
    for (let i = 0; i < shutters.length; i++) {
      const { joints } = shutters[i],
        amount = sim.gateOpen[i] * 1.114
      joints.shutterR.position.x = amount
      joints.shutterL.position.x = -amount
    }
    for (const item of sim.props) {
      const p = objects.get(item.id)
      const occupied = item === target && distance(sim.player, item) < 7.2
      const age = occupied && item.rustled ? t - item.rustleAt : 5
      const knock = age < 0.7 ? Math.abs(Math.sin(age * 19)) * 0.074 * (1 - age / 0.7) : 0
      if (item.kind === 'locker') p.joints.hinge.rotation.y = -item.open * 3.034 - knock
      if (item.kind === 'vent') p.joints.hatch.rotation.x = -item.open * 2.984 - knock
      if (item.kind === 'doll') {
        p.joints.mask.rotation.z = 0.17 + 0.045 * Math.sin(t * 2 + item.id) + item.open * 0.932 + knock * 3
        const look = clamp(diffAngle(facing(item, sim.player), dir(item)), -1.08, 1.08)
        p.joints.mask.rotation.y = occupied ? look * clamp(7.2 - distance(sim.player, item), 0, 1) : 0
      }
      if (occupied) {
        const face = item.kind === 'doll',
          high = item.kind === 'locker'
        const host = face ? p.joints.mask : p
        if (glint.parent !== host) host.add(glint)
        glint.visible = true
        glint.position.set(
          0.025 * Math.sin(t * 2) * (face ? 0 : 1),
          face ? 0.146 : high ? 1.646 : 0.692,
          face ? 0.107 : high ? 0.417 : 0.503
        )
        glint.scale.set(face ? 0.157 : 0.353, face ? 0.055 : 0.113, 1)
        const blink = Math.sin(t * 2.573)
        glint.material.opacity = blink < -0.88 ? 0.008 : age < 0.76 ? 1 : 0.715 + blink * 0.17
      }
      if (item.kind === 'projector') p.joints.halo.rotation.y = t * (item.active > 0 ? 5 : 0.85)
      if (item.id === sim.hidden) p.visible = false
    }
    if (t - lastTv > 0.097 || lastTv < 0) {
      for (const { screen, item } of signs) {
        if (objects.get(item.id).visible && distance(item, sim.player) < 12)
          screen.update(t, sim.byId.get(item.id).active > 0)
      }
      if (screens.some(({ monitor }) => monitor.visible)) {
        const live = sim.traps.some(item => item.kind === 'tv' && item.active)
        broadcast.update(t, live || Math.sin(t * 1.631) > 0.21)
        for (const { signal } of screens)
          signal.material.opacity = live ? 0.992 : 0.376 + 0.21 * Math.sin(t * 2.776)
      }
      lastTv = t
    }
    for (const { d, point, obj } of marks) {
      obj.visible = sim.guidance && d > sim.progress - 0.864 && distance(sim.player, point) < 11
      if (obj.visible) obj.material.opacity = 0.58 + 0.21 * Math.sin(t * 3 - d)
    }
  }
  function cull(sim, far, fast, camera) {
    // Closed sliding doors separate the six contiguous sectors of the serpentine hall.
    let lo = zones.indexOf(zone(sim.player)),
      hi = lo
    while (lo > 0 && sim.gateOpen[lo] > 0) lo--
    while (hi < 5 && sim.gateOpen[hi + 1] > 0) hi++
    const inSight = sightTest(camera, sim.sightBlocks, far)
    for (const entry of draws) {
      const { obj } = entry
      const dx = obj.position.x - sim.player.x,
        dz = obj.position.z - sim.player.z
      const sq = dx * dx + dz * dz
      obj.visible = entry.near <= hi && entry.far >= lo && sq < far * far && inSight(entry)
      if (obj.visible)
        obj.detail(fast ? (sq > 25 ? 3 : sq > 3 ? 2 : 1) : sq > 81 ? 3 : sq > 25 ? 2 : sq > 6 ? 1 : 0)
    }
  }
  return {
    scene,
    objects,
    update,
    cull,
    dispose() {
      for (const m of maps) m.dispose()
      for (const m of disposables) m.dispose()
    },
  }
}
