import {
  ahead,
  boundsOf,
  ceilingLamps,
  clamp,
  clearLine,
  decay,
  diffAngle,
  dir,
  distance,
  doorways,
  facing,
  fixed,
  gates,
  lanterns,
  onPlan,
  point,
  pointBlocked,
  propTypes,
  puppets,
  roomIndex,
  toYaw,
  zones,
} from './level.js'
import { frighten, lure } from './guests.js'
import { startle } from './modes/frights.js'

export const hostNames = {
  puppet: '吊线娃娃',
  doll: '纸扎人',
  door: '推拉门',
  lamp: '房灯',
  tv: '雪花电视',
  projector: '立镜',
  strobe: '闪烁灯管',
}

export function initFixtures(s) {
  const hosts = s.props
    .filter((p) => Object.hasOwn(hostNames, p.kind))
    .map((prop) => ({ ...point(prop), id: prop.id, kind: prop.kind, y: propTypes[prop.kind].aim, prop }))
  for (const [index, gate] of gates.entries()) {
    if (!gate.end) hosts.push({ ...point(gate), kind: 'door', id: 'door-' + index, index, y: 1.37 })
  }
  for (const [i, [x, z]] of [...ceilingLamps, ...lanterns].entries()) {
    const ceiling = i < ceilingLamps.length
    hosts.push({
      x,
      z,
      id: 'lamp-' + i,
      kind: 'lamp',
      name: ceiling ? '房灯' : '白灯笼',
      y: ceiling ? 3.1 : 2.83,
    })
  }
  for (const [index, [x, z]] of puppets.entries()) {
    hosts.push({ x, z, id: 'puppet-' + index, kind: 'puppet', y: 2.63, index })
  }
  for (const h of hosts) {
    h.room = roomIndex(h)
    h.name ??= hostNames[h.kind]
    h.mobile = h.kind === 'doll' || h.kind === 'puppet'
  }
  s.hosts = hosts
  s.candidates = []
  s.gateTimers = gates.map(() => ({ lock: 0, slam: 0, held: 0, lockCool: 0, slamCool: 0 }))
  s.rooms = zones.map((name) => ({ name, off: 0, flicker: 0, cool: 0 }))
  s.possession = null
  s.chosenHost = null
}

function visible(s, h, p) {
  if (h.kind === 'door') return clearLine(h, p, fixed)
  return clearLine(h, p, s.sightBlocks)
}

export function findHosts(s) {
  if (!s.asGhost || s.possession || s.hidden || s.phase || s.disguised) {
    s.candidates = []
    s.chosenHost = null
    return
  }
  const p = s.player
  const targets = []
  for (const h of s.hosts) {
    const d = distance(h, p)
    const radius = s.ghostType === 'paper' && h.mobile ? 10.5 : 6.35
    if (d > radius || !visible(s, h, p)) continue
    const yaw = Math.abs(diffAngle(p.yaw, toYaw(p, h)))
    const pitch = Math.abs(p.pitch - Math.atan2(h.y - p.y, d))
    h.cost = Math.hypot(yaw, pitch) * 3.7 + d * 0.34
    targets.push(h)
  }
  targets.sort((a, b) => a.cost - b.cost)
  s.candidates = targets
  if (s.chosenHost && s.time < s.hostUntil && targets.includes(s.chosenHost)) return
  s.chosenHost = targets[0] ?? null
}

// Name the edge of the rolled screen to look towards. This also works
// for a lamp directly overhead and when the ghost is hanging upside down.
export function directionTo(p, h) {
  const dx = h.x - p.x,
    dy = h.y - p.y,
    dz = h.z - p.z
  const forward = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)
  const depth = forward * Math.cos(p.pitch) + dy * Math.sin(p.pitch)
  const side = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)
  const up = dy * Math.cos(p.pitch) - forward * Math.sin(p.pitch)
  const right = side * Math.cos(p.roll) + up * Math.sin(p.roll)
  const top = up * Math.cos(p.roll) - side * Math.sin(p.roll)
  const offset = Math.max(Math.abs(right), Math.abs(top))
  if (depth < -offset) return '身后'
  if (offset < depth * 0.42) return '前方'
  if (Math.abs(top) > Math.abs(right)) return top > 0 ? '上方' : '下方'
  return right > 0 ? '右侧' : '左侧'
}

export function cycleHost(s, step) {
  if (s.candidates.length < 2) return
  const i = s.candidates.indexOf(s.chosenHost) + step
  s.chosenHost = s.candidates[(i + s.candidates.length) % s.candidates.length]
  s.hostUntil = s.time + 2.9
  const h = s.chosenHost
  const range = Math.hypot(h.x - s.player.x, h.y - s.player.y, h.z - s.player.z)
  s.notify(
    zones[h.room] + ' · ' + h.name + '　' + directionTo(s.player, h) + ' ' + range.toFixed(1) + ' 米',
    1.16
  )
}

// Fixed lenses face the active part of the prop. Choose a nearby clear
// viewing angle rather than putting a first-person camera inside the wood.
function lens(s, h, viewer) {
  if (h.kind === 'lamp' || h.kind === 'strobe') {
    const target = s.asGhost ? (s.tracked ?? s.nearestGuest(h)) : viewer
    return { ...point(h), y: 2.53, yaw: toYaw(h, target), pitch: -0.54 }
  }
  const door = h.kind === 'door'
  const a = door ? dir(gates[h.index]) : dir(h.prop)
  const back = door && Math.cos(facing(h, viewer) - a) < 0
  const obstacles = fixed.concat(
    s.props.filter((t) => t !== h.prop && propTypes[t.kind].height > 1.14).map(boundsOf)
  )
  let cam
  const length = door ? 2.48 : h.kind === 'tv' ? 1.71 : 1.82
  for (const scale of [1, 0.82, 0.67, 0.52, 0.37]) {
    for (const side of [0.13, -0.24, 0.43, -0.48, 0.74, -0.74]) {
      const q = ahead(h, a + (back ? Math.PI : 0) + side, length * scale)
      if (onPlan(q) && clearLine(h, q, obstacles, 0.083)) {
        cam = q
        break
      }
    }
    if (cam) break
  }
  cam ??= point(viewer)
  return {
    ...cam,
    y: h.y + 0.19,
    yaw: toYaw(cam, h),
    pitch: -Math.atan2(0.19, Math.max(0.33, distance(cam, h))),
  }
}

function freePuppet(s, h) {
  // The editor may have put furniture underneath a hanging toy.
  if (!pointBlocked(h, s.walkBlocks, 0.24)) return true
  for (let r = 0.3; r < 2.5; r += 0.2)
    for (let i = 0; i < 15; i++) {
      const p = ahead(h, (i * Math.PI * 2) / 15, r)
      if (onPlan(p) && !pointBlocked(p, s.walkBlocks, 0.24) && clearLine(h, p, s.sightBlocks)) {
        Object.assign(h, p)
        return true
      }
    }
  return false
}

export function possess(s, target = s.chosenHost) {
  if (s.possession) {
    s.possession = null
    if (s.asGhost) {
      s.static = 0.29
      s.notify('已回到本体', 1.1)
      s.play('release')
      s.hostUntil = 0
    }
    findHosts(s)
    return
  }
  if (!target) return s.notify('靠近门、房灯、娃娃、纸扎人、立镜或电视')
  const h = { ...target, started: s.time, age: 0, pulse: 0, last: '', tick: 0 }
  if (h.kind === 'puppet' && !freePuppet(s, h)) {
    if (s.asGhost) s.notify('线下没有落脚处')
    return
  }
  if (h.mobile) {
    placeMobile(h, s.time)
    h.solids = fixed.concat(s.props.filter((p) => p !== h.prop).map(boundsOf))
    h.blocks = h.solids.concat(s.panels)
    const other = s.asGhost ? (s.tracked ?? s.nearestGuest(h)) : s.player
    h.angle = facing(h, other)
    h.view = { ...point(h), yaw: h.angle - Math.PI, pitch: -0.25, y: 1.51 }
  } else h.view = lens(s, h, s.player)
  s.possession = h
  if (s.asGhost) {
    s.static = 0.34
    s.play(h.mobile ? 'paper' : 'warp')
    s.notify('已附身 · ' + h.name, 1.34)
  }
  mobileLens(s)
}

function placeMobile(h, t) {
  h.room = roomIndex(h)
  h.y = h.kind === 'puppet' ? 0.086 + 0.064 * Math.sin(t * 4.52) : 0.039 + 0.037 * Math.sin(t * 7.1)
}

function mobileLens(s) {
  const h = s.possession
  if (!h?.mobile || !s.asGhost) return
  const p = h.view
  const toy = h.kind === 'puppet'
  const offset = toy ? 1.43 : 2.05
  const pivot = toy ? 0.61 : 1.34
  const desired = ahead(h, p.yaw, offset * Math.cos(p.pitch))
  const q = point(h)
  // Contract the boom in tight spaces. If the back of the head would
  // obstruct the view, switch to the doll's painted eyes.
  for (let i = 1; i <= 17; i++) {
    const test = { x: h.x + ((desired.x - h.x) * i) / 17, z: h.z + ((desired.z - h.z) * i) / 17 }
    if (pointBlocked(test, h.blocks, 0.13)) break
    Object.assign(q, test)
  }
  const d = distance(h, q)
  h.firstPerson = d < (toy ? 0.57 : 0.87)
  if (h.firstPerson) Object.assign(p, point(h), { y: toy ? 0.73 : 1.67 })
  else Object.assign(p, q, { y: clamp(pivot - Math.tan(p.pitch) * d, 0.26, 2.79) })
}

export function useHost(s, code) {
  const h = s.possession
  if (code === 'KeyF') return possess(s)
  const main = ['Mouse0', 'Space'].includes(code)
  if (
    !main &&
    !(code === 'KeyR' && h.kind === 'door') &&
    !(code === 'KeyE' && !['tv', 'projector'].includes(h.kind))
  )
    return
  const secondary = code === 'KeyE'
  const speak = (text, time = 1.26) => {
    if (s.asGhost) s.notify(text, time)
  }
  const alert = (name, power, type) => {
    s.play(name, s.localSound(h))
    if (s.round) {
      s.round.attacks++
      if (!s.asGhost && distance(s.player, h) < 6.8 && clearLine(s.player, h, fixed))
        startle(s, s.player, h, power)
    } else if (!s.asGhost) s.fear = Math.min(1, s.fear + power)
    for (const g of s.guests) {
      if (distance(g, h) < 6.8 && clearLine(g, h, fixed)) frighten(s, g, type, h, power)
    }
  }
  if (h.kind === 'door') {
    const gate = s.gateTimers[h.index]
    if (secondary) {
      gate.held = 3.7
      gate.lock = gate.slam = 0
      h.last = '开门'
      s.play('gate', s.localSound(h))
    } else {
      const lock = code === 'KeyR'
      if (gate[lock ? 'lockCool' : 'slamCool']) return speak('门闩尚未复位')
      if (lock) {
        if (s.round?.trick) s.round.trick.locks++
        gate.lock = 3.15
        gate.lockCool = 9
        gate.held = 0
      } else {
        gate.slam = 1.18
        gate.slamCool = 3.9
        gate.held = 0
      }
      h.last = lock ? '落锁' : '摔门'
      alert(lock ? 'lock' : 'slam', lock ? 0.19 : 0.34, lock ? 'watch' : 'freeze')
    }
  } else if (h.kind === 'lamp' || h.kind === 'strobe') {
    const room = s.rooms[h.room]
    if (room.cool && !(main && room.off)) return speak('灯丝尚未冷却')
    const restore = main && room.off > 0
    room.flicker = secondary ? 3.6 : 0
    room.off = secondary || restore ? 0 : 6
    room.cool = restore ? 0.5 : 2.6
    h.last = room.off ? '熄灯' : secondary ? '灯光闪烁' : '亮灯'
    s.play(secondary ? 'strobe' : 'click', s.localSound(h))
    if (!restore) {
      if (s.round) s.round.attacks++
      if (s.round?.trick && !secondary) s.round.trick.outages++
      if (!s.asGhost && roomIndex(s.player) === h.room) {
        if (s.round) startle(s, s.player, h, 0.32)
        else s.fear = Math.min(1, s.fear + 0.22)
      }
      for (const g of s.guests) {
        if (roomIndex(g) === h.room) frighten(s, g, secondary ? 'freeze' : 'run', h, 0.23)
      }
    }
    h.last = room.name + ' · ' + h.last
  } else if (h.mobile) {
    if (h.pulse) return speak('等纸声停下')
    h.last = secondary ? '纸响' : '猛然转头'
    h.turnHead = !secondary
    if (secondary) {
      if (s.round) s.round.attacks++
      s.play('paper', s.localSound(h))
      lure(s, h, 0.21, 7, 'paper')
    } else alert('rustle', 0.32, 'scream')
    h.pulse = 2.3
  } else {
    if (h.prop.cool) return speak(h.name + '正在复位')
    s.trigger(h.prop)
    h.last = h.kind === 'tv' ? '诅咒录像 · 四〇七' : '镜中现身'
  }
  speak(h.last)
}

export function updateFixtures(s, dt) {
  const h = s.possession
  if (h) {
    h.age += dt
    h.pulse = decay(h.pulse, dt)
    if (h.mobile) placeMobile(h, s.time)
    mobileLens(s)
  }
  for (const room of s.rooms) {
    for (const key of ['off', 'flicker', 'cool']) room[key] = decay(room[key], dt)
  }
  const p = s.player
  let changed = false
  for (const [i, gate] of gates.entries()) {
    const timers = s.gateTimers[i]
    for (const key of ['lock', 'held', 'slam', 'lockCool', 'slamCool']) timers[key] = decay(timers[key], dt)
    const prior = s.gateOpen[i]
    const auto =
      ((!s.asGhost || !s.phase) && distance(gate, p) < (s.asGhost ? 1.65 : 3.12)) ||
      s.guests.some((g) => g.state !== 'leave' && distance(gate, g) < 3.27) ||
      (h?.mobile && distance(gate, h) < 2.32)
    const shut = timers.lock || timers.slam
    let open = timers.held || (!shut && auto)
    if (gate.end === 'start') open = false
    if (gate.end === 'exit') {
      // Hold for the next person in the queue even when friends reached
      // the stairs at different times. A human visitor still has to use E.
      open =
        s.ending ||
        (!s.round &&
          s.asGhost &&
          s.guests.some((g) =>
            g.departing
              ? g.z > gate.z - 1
              : g.state !== 'leave' && s.route.length - g.d < 1.38 && distance(g, gate) < 2.61
          ))
      if (s.round) open = s.round.result?.winner === 'visitor' && !!s.round.trick
    }
    // Never close a shutter through somebody's shoulders or through a
    // mobile host. An occupied threshold releases even a temporary lock.
    const occupied =
      !gate.end &&
      prior > 0 &&
      ((!s.phase && pointBlocked(p, [doorways[i]], 0.206)) ||
        s.guests.some((g) => g.state !== 'leave' && pointBlocked(g, [doorways[i]], 0.206)) ||
        (h?.mobile && pointBlocked(h, [doorways[i]], h.kind === 'puppet' ? 0.14 : 0.28)))
    if (open && !prior && distance(gate, s.eye) < 6 && !timers.held) s.play('gate', s.localSound(gate))
    const rate = open || occupied ? 2.6 : shut ? -8.8 : -1.313
    s.gateOpen[i] = clamp(prior + rate * dt, 0, 1)
    if (s.gateOpen[i] !== prior) changed = true
  }
  if (changed) s.syncDoors()
}
