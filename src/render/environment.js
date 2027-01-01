import * as T from 'three'
import {
  ahead,
  dir,
  gates,
  pillars,
  tiles,
  walls,
  zone,
  zones,
  ceilingLamps,
  lanterns as shades,
  puppets as toys,
  QUARTER,
  distance,
  facing,
  diffAngle,
  clamp,
} from '../level.js'
import { Route } from '../navigation.js'
import { dust, haze } from './atmosphere.js'
import { model } from './models.js'
import { sightTest } from './visibility.js'
import { bakeLights } from './light.js'
import { heading, placard, painted, apartmentNumber, bulletin, floorArrow, eyes } from './displays.js'

const tube = [0.884, 0.946, 0.723]
const daylight = [0.695, 0.806, 0.706]
const flame = [1, 0.539, 0.207]
const bulb = [0.968, 0.843, 0.556]

// Coordinates are wall centres on the original 4 m grid. Keep scenery on the
// perimeter so custom routes don't inherit additional navigation obstacles.
const rooms = {
  '-2 12': 407,
  '2 20': 408,
  '4 -2': 405,
  '-2 4': 406,
  '8 6': 403,
  '10 8': 402,
  '18 12': 401,
  '20 14': 304,
  '14 20': 305,
  '34 20': 206,
  '26 20': 207,
  '28 6': 102,
  '34 4': 101,
}
const windows = new Set([
  '2 16',
  '-2 0',
  '4 6',
  '2 8',
  '18 8',
  '16 2',
  '20 22',
  '28 22',
  '32 22',
  '34 16',
  '30 12',
  '28 -2',
  '34 8',
])
const boards = { '-2 20': 0, '6 0': 2, '14 12': 3, '24 14': 4, '28 14': 1, '34 0': 5 }
const monitors = new Set(['8 2', '12 2', '18 4', '12 10', '30 8'])
const fans = new Set(['2 12', '-2 8', '22 20', '34 12', '26 4'])
const tubes = new Set(['-2 12', '0 -2', '8 6', '14 12', '28 14', '34 4'])
const litTiles = new Set(ceilingLamps.map(([x, z]) => x + ' ' + z))

export function environment(layout, route, mat, feeds) {
  const scene = new T.Scene(),
    lightSources = [],
    objects = new Map()
  scene.background = new T.Color(0.089, 0.103, 0.078)
  const draws = [],
    maps = new Set(),
    disposables = new Set()
  const blades = [],
    puppets = [],
    lanterns = []
  const wisps = []
  function diffuse(p, y, color, opacity, radius, plume = false) {
    wisps.push({ x: p.x, y, z: p.z, color, opacity, radius, plume })
  }
  function light(p, y, tint, reach, power, windowAngle) {
    lightSources.push({ x: p.x, y, z: p.z, tint, reach, power, windowAngle })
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
  function paint(parent, map, ...args) {
    maps.add(map)
    const obj = painted(parent, map, mat.uniforms, ...args)
    disposables.add(obj.material)
  }

  const cloud = dust(mat.uniforms)
  scene.add(cloud)
  disposables.add(cloud.geometry)
  disposables.add(cloud.material)
  for (const p of tiles) {
    const across = (p.i >= 1 && p.i <= 3) || (p.i > 4 && p.i < 8)
    const a = across ? QUARTER : 0
    const floor = place('floor', p, 0, a + ((p.i + p.j * 2) % 3) * QUARTER)
    floor.layers.set(1)
    place('ceiling', p, 0, a)
    if (litTiles.has(p.x + ' ' + p.z)) {
      place('lamp', p, 3.529, a)
      light(p, 3.04, tube, 4.627, 1.076)
      for (let i = -2; i <= 2; i++) diffuse(ahead(p, a + QUARTER, i * 0.275), 3.045, tube, 0.046, 1.23)
    }
    if ((p.i + p.j * 3) % 4 !== 1 && zone(p) !== '回魂堂') {
      const wires = place('cables', ahead(p, a, -1.185), 3.529, a)
      if (gates.some((g) => distance(g, wires.position) < 1.15)) wires.scale.y = 0.61
    }
  }
  for (const p of pillars) place('corner', p)
  for (const p of walls) {
    const a = dir(p),
      id = p.x + ' ' + p.z
    place('wall', p, 0, a)
    const edge = ahead(p, a, 0.129)
    if (windows.has(id)) {
      place('window', edge, 1.987, a)
      light(ahead(p, a, 0.356), 2.042, daylight, 3.83, 0.557, a)
      diffuse(ahead(p, a, 0.33), 1.984, daylight, 0.087, 3.74)
    } else if (rooms[id]) {
      const door = place('apartment', edge, 0, a)
      paint(door, apartmentNumber(rooms[id]), 0.312, 0.117, 0, 2.041, 0.115)
    } else if (Object.hasOwn(boards, id)) {
      const notice = place('notice', edge, 1.79, a)
      paint(notice, bulletin(boards[id]), 1.751, 1.006, 0, 0, 0.066)
    } else if (monitors.has(id)) {
      const monitor = place('monitor', edge, 1.862, a, mat.prop)
      feeds.add(monitor, 'monitor')
      light(ahead(p, a, 0.746), 2.47, daylight, 2.307, 0.287)
    } else if (fans.has(id)) {
      const machine = place('exhaust', edge, 1.893, a, mat.prop)
      blades.push(machine.joints.rotor)
    } else if (id === '-2 16' || id === '0 -2' || id === '26 0') {
      const pos = ahead(edge, a + QUARTER, id === '-2 16' ? -1.132 : -0.851)
      place('sign', pos, 1.785, a)
    }
    if (tubes.has(id)) {
      place('tube', edge, 2.925, a)
      light(ahead(p, a, 0.42), 2.757, bulb, 3.476, 0.79)
      diffuse(ahead(p, a, 0.269), 2.908, bulb, 0.102, 1.75)
    }
  }

  // The dolls' glazed heads follow any visitor who walks under them.
  for (const [x, z, angle] of toys) {
    puppets.push(place('puppet', { x, z }, 2.116, angle, mat.prop))
  }
  for (const [x, z, a] of [
    [0, 12.99, 0],
    [16, 15.672, 0],
    [22.43, 16, QUARTER],
    [28, 16, QUARTER],
  ])
    place('prayers', { x, z }, 2.423, a, mat.prop)
  for (const [x, z, a] of shades) {
    const obj = place('lantern', { x, z }, 2.435, a, mat.prop)
    lanterns.push({ obj, a })
    light(obj.position, 2.821, bulb, 3.73, 0.529)
    diffuse(obj.position, 2.69, bulb, 0.062, 1.536)
  }
  const passage = place('passage', { x: 32, z: -1.939 }, -0.06, 0, mat.prop)
  const shutters = gates.map((gate, i) => {
    const frame = place('doorframe', gate, 0, dir(gate))
    const door = place('door', gate, 0, dir(gate), mat.prop)
    paint(frame, heading(gate.title, gate.end === 'exit'), 1.381, 0.285, 0, 3.123, 0.301)
    if (!gate.end)
      paint(frame, heading(zones[i - 1].split('').join(' '), true), 1.381, 0.285, 0, 3.123, -0.301, Math.PI)
    light(gate, 2.54, i === 3 || i === 4 ? bulb : tube, 3.935, i === 6 ? 1.26 : 0.461)
    return door
  })
  for (const item of layout.props) {
    const a = dir(item)
    const obj = place(item.kind, item, 0, a, item.kind === 'strobe' ? mat.wall : mat.prop)
    if (['tv', 'projector'].includes(item.kind)) feeds.add(obj, item.kind, item)
    if (item.kind === 'tv') light(ahead(item, a, 0.582), 1.239, daylight, 2.32, 0.39)
    if (item.kind === 'strobe') {
      light(ahead(item, a, 0.284), 0.957, tube, 2.74, 0.713)
      for (const y of [0.466, 0.799, 1.113]) diffuse(ahead(item, a, 0.169), y, tube, 0.077, 0.987)
    }
    if (item.kind === 'altar') {
      light(ahead(item, a, 0.442), 1.267, flame, 2.797, 0.976)
      for (const s of [-1, 0, 1]) {
        const sticks = ahead(ahead(item, a, 0.217 - 0.018 * s), a + QUARTER, 0.053 * s)
        diffuse(sticks, 1.488 - Math.abs(s) * 0.039, [0.941, 0.904, 0.781], 0.106, 0.054, true)
        if (s)
          diffuse(ahead(ahead(item, a, 0.17), a + QUARTER, s * 0.681), 1.27 - s * 0.045, flame, 0.231, 0.651)
      }
    }
    objects.set(item.id, obj)
  }
  const lightMap = bakeLights(lightSources, layout.props)
  const mist = haze(mat.uniforms, wisps)
  scene.add(mist)
  disposables.add(mist.geometry)
  disposables.add(mist.material)
  mat.uniforms.lightField.value = lightMap
  maps.add(lightMap)

  const marks = [],
    arrow = floorArrow()
  maps.add(arrow)
  for (let d = 1.653; d < route.length; d += 2.142) {
    const point = route.at(d),
      next = route.at(d + 0.4)
    const obj = placard(scene, arrow, 0.413, 0.653, point.x, 0.008, point.z)
    disposables.add(obj.material)
    obj.rotation.order = 'YXZ'
    obj.rotation.x = -QUARTER
    obj.rotation.y = Math.atan2(point.x - next.x, point.z - next.z)
    obj.layers.set(3)
    marks.push({ d, point, obj })
  }
  const glint = placard(scene, eyes(), 0.37, 0.095, 0, 0, 0)
  let lastPath, directions
  maps.add(glint.material.map)
  disposables.add(glint.material)
  function update(sim) {
    const t = sim.time
    const target = sim.hunter.target
    glint.visible = false
    for (const rotor of blades) rotor.rotation.z = -t * 1.77 + Math.sin(t * 2.31) * 0.21
    for (const { obj, a } of lanterns) {
      obj.rotation.y = a + 0.153 * Math.sin(t * 0.773 + obj.position.z)
    }
    const host = sim.possession
    for (const [i, obj] of puppets.entries()) {
      const { skull, strings } = obj.joints
      const controlled = host?.kind === 'puppet' && host.index === i
      strings.visible = !controlled
      if (controlled) {
        obj.position.set(host.x, host.y, host.z)
        obj.rotation.y = host.angle
        skull.rotation.y = host.turnHead && host.pulse > 1.4 ? Math.PI : 0
        skull.rotation.z = 0.24 * Math.sin(Math.floor(t * 8))
        continue
      }
      obj.position.set(toys[i][0], 2.116, toys[i][1])
      obj.rotation.y = toys[i][2]
      const angle = diffAngle(facing(obj.position, sim.asGhost ? sim.visitor : sim.player), obj.rotation.y)
      skull.rotation.y = Math.floor(clamp(angle, -1.233, 1.233) * 7) / 7
      skull.rotation.z = 0.187 + 0.115 * Math.cos(t + obj.position.x)
      skull.rotation.x = 0.284
    }
    for (let i = 0; i < shutters.length; i++) {
      const { joints } = shutters[i],
        amount = sim.gateOpen[i] * 1.122
      joints.shutterR.position.x = amount
      joints.shutterL.position.x = -amount
    }
    for (const item of sim.props) {
      const p = objects.get(item.id)
      const occupied = item === target && distance(sim.player, item) < 7.2
      const age = occupied && item.rustled ? t - item.rustleAt : 5
      const knock = age < 0.7 ? Math.abs(Math.sin(age * 19)) * 0.073 * (1 - age / 0.7) : 0
      if (item.kind === 'locker') p.joints.hinge.rotation.y = -item.open * 2.972 - knock
      if (item.kind === 'vent') p.joints.hatch.rotation.x = -item.open * 2.804 - knock
      if (item.kind === 'doll') {
        if (host?.id === item.id) {
          p.position.set(host.x, host.y, host.z)
          p.rotation.y = host.angle
          p.joints.mask.rotation.y = host.turnHead && host.pulse > 1.32 ? Math.PI : 0
          p.joints.mask.rotation.z = 0.18 * Math.cos(Math.floor(t * 7))
          continue
        }
        p.position.set(item.x, 0, item.z)
        p.rotation.y = dir(item)
        p.joints.mask.rotation.z = 0.116 + 0.028 * Math.sin(t * 1.63 + item.id) + item.open * 0.78 + knock * 3
        const look = clamp(diffAngle(facing(item, sim.player), dir(item)), -1.08, 1.08)
        p.joints.mask.rotation.y = occupied ? look * clamp(7.2 - distance(sim.player, item), 0, 1) : 0
      }
      if (occupied && item.kind !== 'doll') {
        const high = item.kind === 'locker'
        if (glint.parent !== p) p.add(glint)
        glint.visible = true
        glint.position.set(0.021 * Math.sin(t * 2), high ? 1.663 : 0.674, high ? 0.384 : 0.357)
        glint.scale.set(0.224, 0.076, 1)
        const blink = Math.sin(t * 2.573)
        glint.material.opacity = blink < -0.88 ? 0.008 : age < 0.76 ? 0.844 : 0.446 + blink * 0.09
      }
      if (item.kind === 'projector')
        p.joints.halo.rotation.x = 0.045 + (item.active ? 0.02 * Math.cos(t * 4) : 0)
    }
    if (sim.round) {
      const path = sim.round.guidance?.path
      if (lastPath !== path) {
        directions = path && new Route(path, [])
        lastPath = path
      }
      for (const { d, obj } of marks) {
        obj.visible = !!(sim.guidance && directions && d < Math.min(10, directions.length - 0.23))
        if (!obj.visible) continue
        const p = directions.at(d),
          next = directions.at(d + 0.35)
        obj.position.set(p.x, 0.009, p.z)
        obj.rotation.y = facing(next, p)
        obj.material.opacity = 0.79
      }
      return
    }
    for (const { d, point, obj } of marks) {
      obj.visible = sim.guidance && d > sim.progress - 0.864 && distance(sim.player, point) < 11
      if (obj.visible) obj.material.opacity = clamp(1.16 - distance(sim.player, point) * 0.095, 0.26, 0.871)
    }
  }
  function cull(sim, far, fast, camera) {
    // Cull relative to the active lens. A remote camera can be several rooms away.
    const eye = camera.position
    let lo = zones.indexOf(zone(eye)),
      hi = lo
    while (lo > 0 && sim.gateOpen[lo] > 0) lo--
    while (hi < 5 && sim.gateOpen[hi + 1] > 0) hi++
    const inSight = sightTest(camera, sim.sightBlocks, far)
    for (const entry of draws) {
      const { obj } = entry
      const dx = obj.position.x - eye.x,
        dz = obj.position.z - eye.z
      const sq = dx * dx + dz * dz
      obj.visible = entry.near <= hi && entry.far >= lo && sq < far * far && inSight(entry)
      if (obj.visible)
        obj.detail(fast ? (sq > 25 ? 3 : sq > 3 ? 2 : 1) : sq > 81 ? 3 : sq > 25 ? 2 : sq > 6 ? 1 : 0)
    }
    if (sim.hidden) objects.get(sim.hidden).visible = false
    const h = sim.possession
    if (h?.mobile) {
      const obj = h.kind === 'puppet' ? puppets[h.index] : objects.get(h.id)
      obj.visible = !h.firstPerson && distance(eye, h) < far
      obj.detail(fast ? 1 : 0)
    }
    passage.visible = sim.gateOpen.at(-1) > 0.001
    return inSight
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
