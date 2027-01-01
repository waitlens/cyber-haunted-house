import {
  PLAYER_RADIUS,
  ahead,
  clamp,
  clearLine,
  decay,
  distance,
  facing,
  mix,
  onPlan,
  point,
  pointBlocked,
  propTypes,
  turnToward,
  doorways,
  fixed,
  gates,
  roomIndex,
} from './level.js'
import { friends } from './cast.js'
import { guestStarts, clearance } from './navigation.js'
import { divert, startle } from './modes/frights.js'
import { moment } from './modes/moments.js'

export const reactions = {
  wait: '入场观察',
  walk: '探索中',
  freeze: '僵住了',
  scream: '尖叫',
  run: '逃跑中',
  watch: '被吸引',
  leave: '已离场',
  search: '循声查看',
  turn: '回头张望',
  retreat: '往回跑',
  cover: '寻找掩护',
  hide: '躲藏中',
  call: '呼喊同伴',
  regroup: '追赶同伴',
  seek: '寻找中',
  join: '赶来集合',
  exit: '前往出口',
  aim: '正在对焦',
  aid: '去拍醒同伴',
  faint: '吓晕了',
  inspect: '仔细查看',
  listen: '听暗号',
  point: '发现遗物',
}
export const fearText = (g) =>
  g.fear > 0.76 ? '惊恐' : g.fear > 0.48 ? '害怕' : g.fear > 0.18 ? '紧张' : '平静'
export const running = (g) => ['run', 'retreat', 'regroup', 'cover'].includes(g.state)

export function createGuests(s, partyMode = false) {
  const layout = partyMode ? { ...s.layout, guestCount: 3 } : s.layout
  const starts = guestStarts(layout, s.nav, s.route)
  const party = starts.map((p, i) => {
    const near = s.route.nearest(p)
    const d = near.d > 3 ? near.d : 0
    return {
      ...p,
      y: 0,
      departing: false,
      id: i + 1,
      name: friends[i].name,
      role: friends[i],
      d,
      angle: facing(p, s.route.at(d + 1.25)),
      stride: i * 2.14,
      speed: 0,
      state: 'wait',
      timer: s.withFriends ? 0.23 * i : 2.8 + i * 0.29,
      immune: 0,
      look: 0,
      fear: 0,
      heart: 74 + 3 * i,
      startled: 0,
      separated: false,
      next:
        d >= s.route.length - 0.001
          ? s.route.points.length - 1
          : Math.max(
              1,
              s.route.stops.findIndex((dist) => dist > d + 0.001)
            ),
      path: [],
      footAt: 0,
      callAt: 0,
      curiousAt: 10 + i * 3 + 4 * s.random(),
      stall: 0,
      yielding: 0,
      follow: 0,
      catchUp: 0,
      steady: 0,
      pause: 0,
      threat: null,
      retreating: false,
    }
  })
  // In a visitor party the human takes the first place at the entrance.
  return s.withFriends ? party.slice(1) : party
}

// Paths are per-person. A detour never advances the authored point cursor.
// Rejoining therefore also works on routes with loops and backtracking.
function pathTo(s, g, destination) {
  const path = s.nav.find(g, destination)
  if (!path) return false
  g.path = path.slice(1)
  g.stall = 0
  return true
}

function state(g, name, time = 0) {
  g.state = name
  g.timer = time
  g.path = []
  g.stall = g.yielding = 0
  g.retreating = name === 'retreat'
}

function offRoute(s, g, center, name, limit, preferCover = false) {
  const angle = facing(center, g)
  // Look at a sound from this side of a barrier. For cover try the far
  // side of a cabinet, trolley, wall return, etc., away from the threat.
  for (const r of [0.98, 1.42, 1.91, 0.56]) {
    for (const a of [0, 0.71, -0.71, 1.48, -1.48, Math.PI]) {
      const dest = ahead(center, angle + a, r)
      if (
        !onPlan(dest) ||
        distance(dest, g) < 0.25 ||
        pointBlocked(dest, s.nav.blocks, 0.336) ||
        pointBlocked(dest, doorways, 0.53)
      )
        continue
      if (preferCover && clearLine(dest, g.threat, s.nav.blocks)) continue
      if (!pathTo(s, g, dest)) continue
      // Avoid a long trip to a sound just across a thick wall.
      const length = g.path.reduce((n, p, i) => n + distance(p, g.path[i - 1] ?? g), 0)
      if (length > limit) {
        g.path = []
        continue
      }
      g.state = name
      g.timer = name === 'search' ? 4.6 : 3.45
      g.look = facing(dest, center)
      return true
    }
  }
  return false
}

function call(s, g, text) {
  if (g.callAt > s.time || s.speech?.left > 0.5) return
  g.callAt = s.time + 8.5
  s.speech = { name: g.name, id: g.id, text, left: 2.05 }
  s.play('call', s.localSound(g))
}

export function callFriends(s) {
  if (s.callAt > s.time) return s.notify('等同伴回应', 0.86)
  s.callAt = s.time + 5.2
  s.play('call')
  s.speech = { name: '你', id: 0, text: '我在这里，快跟上！', left: 1.5 }
  for (const g of s.guests) {
    state(g, 'regroup', 6)
    g.steady = 5.2
    g.follow = g.pause = 0
  }
}

function flee(s, g) {
  // The leader presses ahead. One companion seeks concealment, the
  // other doubles back. High prior fear can change even the leader's plan.
  if (g.id === 2 || g.startled > 0.63) {
    const covers = s.props
      .filter(
        (p) =>
          ['locker', 'cart', 'altar', 'desk', 'tv', 'well', 'doll'].includes(p.kind) && distance(g, p) < 6.4
      )
      .sort((a, b) => distance(g, a) - distance(g, b))
    for (const cover of covers) {
      if (offRoute(s, g, cover, 'cover', 6.3, true)) {
        call(s, g, '别出声……躲起来！')
        return
      }
    }
  }
  if ((g.id === 3 || g.startled > 0.35) && g.d > 1.25) {
    state(g, 'retreat', 2.47)
    if (pathTo(s, g, s.route.at(g.d - 4.6 - g.fear))) {
      call(s, g, '快回去！')
      return
    }
  }
  state(g, 'run', 2.65 + g.startled * 0.92)
}

export function frighten(s, g, type, source, amount = 0.34) {
  if (s.round) return startle(s, g, source, amount)
  if (s.ending || g.state === 'leave') return false
  const prior = g.fear
  g.fear = clamp(g.fear + amount * g.role.sensitivity, 0, 1)
  if (g.immune || g.steady) return false
  g.threat = point(source)
  g.look = facing(g, source)
  g.startled = prior
  g.immune = type === 'watch' ? 1.25 : 4.37 + prior * 0.6
  if (type === 'freeze' && prior > 0.47 && source.kind !== 'scanner') type = 'scream'
  const duration = { scream: 0.851, freeze: 1.927, watch: 1.274, run: 2.931 }[type] + prior * 0.49
  state(g, type, duration)
  g.reactionTime = duration
  if (type === 'scream' || type === 'run') s.play('scream', s.localSound(g))
  if (type === 'scream' || type === 'freeze' || type === 'run') {
    const reason = source.name ?? propTypes[source.kind]?.name ?? '近身现形'
    moment(
      s,
      g,
      reason,
      type === 'scream' ? '刚才是谁在尖叫？' : '我的腿怎么不听使唤了！',
      'scare',
      prior + (type === 'scream' ? 4 : 2)
    )
  }
  if (type === 'freeze') s.play('gasp', s.localSound(g))
  return true
}

export function lure(s, source, power, radius, type) {
  if (s.round) return divert(s, source, power, radius, type)
  if (!s.asGhost) s.fear = Math.min(1, s.fear + power)
  let investigated = false
  const candidates = s.guests
    .filter((g) => g.state !== 'leave')
    .sort((a, b) => distance(a, source) - distance(b, source))
  for (const g of candidates) {
    const d = distance(g, source)
    const audible = clearLine(g, source, s.sightBlocks) ? radius : radius * 0.57
    if (d >= audible) continue
    g.fear = Math.min(1, g.fear + power * (1 - (0.39 * d) / audible) * g.role.sensitivity)
    if (g.immune || g.steady || ['scream', 'cover', 'hide', 'retreat', 'turn'].includes(g.state)) continue
    g.look = facing(g, source)
    g.threat = point(source)
    g.startled = g.fear
    if (g.fear > 0.72) {
      flee(s, g)
      g.immune = 3.6
    } else if (
      !investigated &&
      type !== 'whisper' &&
      d > 1 &&
      offRoute(s, g, source, 'search', Math.min(7.3, d + 3))
    ) {
      investigated = true
      call(s, g, type === 'footsteps' ? '谁在那边走？' : '等一下，我去看看。')
    } else state(g, 'turn', 1.05)
  }
}

function arrive(s, g) {
  switch (g.state) {
    case 'scream':
    case 'freeze':
      flee(s, g)
      break
    case 'cover':
      state(g, 'hide', s.withFriends ? 1.08 + s.random() * 0.7 : 2.15 + s.random() * 1.63)
      g.look = facing(g, g.threat)
      break
    case 'search':
      state(g, 'watch', 0.97)
      if (g.threat) g.look = facing(g, g.threat)
      break
    case 'hide':
    case 'retreat':
      state(g, 'call', 0.88)
      call(s, g, '你们在哪儿？')
      break
    case 'call':
      if (g.catchUp) state(g, 'regroup', 4.42)
      else state(g, 'walk')
      break
    default:
      state(g, 'walk')
  }
}

function follow(s, g) {
  const target = s.route.points[g.next]
  if (!target) {
    state(g, 'leave')
    if (s.tracked === g) s.tracked = null
    g.separated = g.fooled = false
    g.departing = true
    g.d = s.route.length
    g.speed = 0
    return
  }
  if (pathTo(s, g, target)) return
  // Sliding along the exact edge of an obstacle can leave a fractional
  // clearance smaller than the grid radius. Rejoin at the closest safe spot.
  const near = s.nav.rejoin(g)
  if (near) g.path = [near]
}

// Exit beyond the authored route. Once through, a friend no longer
// blocks the next arrival or responds to lures. The rise and run match
// the ten concrete steps in blender/venue.py.
export function walkOut(s, dt) {
  const exit = gates.at(-1)
  for (const g of s.guests) {
    if (!g.departing) continue
    g.angle = turnToward(g.angle, Math.PI, dt * 6.5)
    g.speed = mix(g.speed, 1.68, Math.min(1, dt * 13))
    g.z -= g.speed * dt
    g.stride += g.speed * dt * 5.3
    const along = Math.max(0, exit.z - 0.02 - g.z)
    g.y = along * (0.163 / 0.349)
    if (along > 0) g.x = mix(g.x, exit.x + g.role.lane * 0.52, dt * 3.6)
    if (along > 3.12) {
      g.departing = false
      g.speed = 0
    }
  }
}

export function steer(s, g, target, speed, dt) {
  const d = distance(g, target)
  if (d < 0.00001) return true
  const dx = (target.x - g.x) / d,
    dz = (target.z - g.z) / d
  let across = 0,
    pace = 1
  const travel = ['walk', 'run', 'regroup'].includes(g.state)
  // Bias friends to different lanes where space permits. Always contract
  // to the A* centreline near a waypoint and in narrow doorways.
  if (s.asGhost && travel && g.id !== 1 && d > 0.67) {
    const a = s.route.points[g.next - 1],
      b = s.route.points[g.next]
    const side = ((g.x - a.x) * (b.z - a.z) - (g.z - a.z) * (b.x - a.x)) / distance(a, b)
    across = clamp((g.role.lane * 0.76 - side) * 2.7, -0.84, 0.84)
  }
  let neighbor = false
  for (const other of s.guests) {
    if (g === other || other.state === 'leave') continue
    const x = other.x - g.x,
      z = other.z - g.z
    if (x * x + z * z < 0.775 ** 2) neighbor = true
    const ahead = dx * x + dz * z,
      offset = dz * x - dx * z
    if (ahead < -0.18 || ahead > 1.26 || Math.abs(offset) > 0.79) continue
    const strength = (1 - Math.abs(offset) / 0.79) * clamp((1.21 - ahead) * 1.36, 0, 1)
    const aligned = dx * Math.sin(other.angle) + dz * Math.cos(other.angle)
    // Facing each other, both step to their own right. When queuing,
    // the follower brakes, regardless of the order they joined the line.
    const pass = Math.abs(offset) < 0.12 && aligned < 0 ? 1 : -Math.sign(offset || g.id - other.id)
    across += pass * strength * 1.61
    if (ahead > 0 && aligned > 0.57 && other.speed > 0) pace = Math.min(pace, 1 - 0.82 * strength)
  }
  if (s.possession?.mobile) {
    const other = s.possession
    const x = other.x - g.x,
      z = other.z - g.z
    if (x * dx + z * dz > 0 && distance(other, g) < 1.12) across -= Math.sign(dz * x - dx * z || 1)
  }
  if (s.withFriends) {
    const x = s.player.x - g.x,
      z = s.player.z - g.z
    const side = dz * x - dx * z
    if (x * dx + z * dz > 0 && x * x + z * z < 1.58 && Math.abs(side) < 0.78)
      across -= Math.sign(side || g.role.lane) * (0.78 - Math.abs(side)) * 2
  }
  const stride = Math.min(d, speed * pace * dt)
  const offset = clamp(across, -1.23, 1.23) * clamp((d - 0.05) * 2.45, 0, 1)
  // A proposed local detour must have clearance AND retain a clear
  // segment back to the next portal. It cannot push a guest into a corner.
  // Two stationary friends can leave just enough room for alternating
  // sidesteps but no forward progress. Finish yielding after the grace
  // period, then follow the checked path directly until the crowd clears.
  const squeezing = s.round && g.yielding >= 1.92
  const tryBias = !squeezing && Math.abs(offset) > 0.008 ? [offset, 0] : [0]
  if (!squeezing && neighbor && d > 0.216) {
    const side = Math.sign(offset || across || 1)
    tryBias.push(side * 1.93, -side * 1.93)
    if (g.yielding > 0.13 && g.yielding < 0.94 && d > 0.32) tryBias.push(side * 6.8, -side * 6.8)
  }
  const radius = pointBlocked(g, s.nav.blocks, clearance) ? PLAYER_RADIUS : clearance
  let givingWay = false
  for (const bias of tryBias) {
    const n = stride / Math.hypot(1, bias)
    const trial = { x: g.x + (dx + dz * bias) * n, z: g.z + (dz - dx * bias) * n }
    if (pointBlocked(trial, s.panels, PLAYER_RADIUS + 0.001)) continue
    if (bias && !clearLine(trial, target, s.nav.blocks, clearance)) continue
    if (!clearLine(g, trial, s.nav.blocks, radius)) continue
    // Yield at choke points, then squeeze by if someone has frozen in
    // the only passage. Static obstacles and doors are never relaxed.
    if (neighbor && g.yielding < 1.92) {
      const limit = 0.579 - clamp((g.yielding - 1.42) * 2, 0, 1) * 0.579
      const contact = s.guests.some(
        (q) => q !== g && q.state !== 'leave' && distance(trial, q) < Math.min(limit, distance(g, q))
      )
      if (contact) {
        givingWay = true
        continue
      }
    }
    Object.assign(g, trial)
    g.speed = stride / dt
    g.angle = turnToward(g.angle, Math.atan2(dx, dz) + Math.atan(bias) * 0.48, dt * 7.1)
    g.stride += stride * 5.05
    if (s.time >= g.footAt && distance(s.eye, g) < 11) {
      s.play('step', { ...s.localSound(g), strength: 0.5 })
      g.footAt = s.time + (running(g) ? 0.253 : 0.561)
    }
    g.stall = 0
    if (!neighbor) g.yielding = 0
    else if (Math.abs(bias) > 5 || (s.round && g.yielding >= 1.42)) g.yielding += dt
    else if (g.yielding < 1.42) g.yielding = Math.max(0, g.yielding - dt)
    return distance(g, target) < 0.00001
  }
  g.speed = 0
  if (givingWay) {
    g.yielding += dt
    return false
  }
  g.stall += dt
  if (g.stall > 0.68) {
    if (g.path.length) pathTo(s, g, g.path.at(-1))
    g.stall = 0
  }
  return false
}

// In a bottleneck two people can both yield, then resume at the same
// instant. Step shoulder-to-shoulder wherever the floor still has room.
// Prefer lateral displacement to avoid pushing either off their route.
export function separate(s, dt) {
  function sidestep(g, x, z) {
    if (g.faint) return false
    const q = { x: g.x + x, z: g.z + z }
    if (
      pointBlocked(q, s.panels, PLAYER_RADIUS + 0.001) ||
      !clearLine(g, q, s.nav.blocks, clearance) ||
      (g.path.length && !clearLine(q, g.path[0], s.nav.blocks, clearance))
    )
      return false
    if (
      s.guests.some((o) => o !== g && o.state !== 'leave' && distance(q, o) < Math.min(0.53, distance(g, o)))
    )
      return false
    Object.assign(g, q)
    return true
  }
  for (const g of s.guests) {
    if (g.state === 'leave') continue
    for (const other of s.guests) {
      if (other.id <= g.id || other.state === 'leave') continue
      const d = distance(g, other)
      if (d >= 0.567) continue
      const dx = g.x - other.x,
        dz = g.z - other.z
      const a = g.path.length ? facing(g, g.path[0]) : g.angle
      const side = Math.cos(a) * dx - Math.sin(a) * dz
      // If a friend is directly in front, choose a consistent side.
      const bias = Math.sign(side || 1) * Math.max(0, 0.43 - Math.abs(side))
      const ux = dx + Math.cos(a) * bias,
        uz = dz - Math.sin(a) * bias
      const step = Math.min(0.58 * dt, 0.51 * (0.567 - d)) / Math.hypot(ux, uz)
      const amount = sidestep(g, step * ux, step * uz) ? 1 : 2
      sidestep(other, -step * amount * ux, -step * amount * uz)
    }
  }
}

// Try an offset beside the person holding the phone. In a narrow passage
// fall into single file. Never choose a point on the far side of a wall.
function formation(s, g) {
  const p = s.player
  const lane = g.role.lane
  const spacing = g.id === 2 ? 1.27 : -0.76
  for (const [side, depth] of [
    [1.04, spacing],
    [0.76, 0.32],
    [0.76, -0.95],
    [0, -0.92 * (g.id - 1)],
  ]) {
    const q = ahead(ahead(p, s.heading, depth), s.heading - Math.PI / 2, side * lane)
    if (
      onPlan(q) &&
      !pointBlocked(q, s.nav.blocks, clearance) &&
      !pointBlocked(q, doorways, 0.24) &&
      clearLine(p, q, s.walkBlocks, PLAYER_RADIUS - 0.001)
    )
      return q
  }
  return pointBlocked(p, s.nav.blocks, clearance) ? s.nav.rejoin(p) : point(p)
}

function trackLeader(s, g) {
  const range = distance(g, s.player)
  const separated = range > 5.67 || !clearLine(g, s.player, s.sightBlocks)
  if (separated && !g.separated && g.state === 'walk') call(s, g, '等等我！')
  g.separated = separated
  if (separated && g.state === 'walk') state(g, 'regroup', 4.6)
  else if (g.state === 'regroup' && !separated && range < 2.67) state(g, 'walk')
  // A friend coming back from cover should be able to catch up before
  // the next trap. The voice cue does not teleport them through obstacles.
  if (g.state === 'regroup' || (separated && g.state === 'run')) g.steady = Math.max(g.steady, 0.73)
  g.d = s.route.nearest(g).d
  if (!['regroup', 'walk', 'run'].includes(g.state)) return
  const goal = formation(s, g)
  if (!goal) return
  if (distance(g, goal) < 0.29) g.path = []
  else if (!g.path.length || distance(g.path.at(-1), goal) > 0.35) pathTo(s, g, goal)
}

function besidePlayer(s, g, dt) {
  if (!g.path.length) {
    g.speed = 0
    const called = !s.moving && s.callAt - s.time > 3.36
    const look = s.hunter.roam ?? (s.apparition?.visible ? s.apparition : called ? s.player : null)
    g.angle = turnToward(g.angle, look ? facing(g, look) : s.heading, dt * 4.6)
    return
  }
  const distanceLeft = distance(g, g.path.at(-1))
  const speed = running(g) ? 4.67 : clamp(s.speed + (distanceLeft - 0.49) * 1.6, 1.15, 3.56)
  const done = steer(s, g, g.path[0], speed, dt)
  if (
    done ||
    (distance(g, g.path[0]) < 0.43 &&
      (g.path[1] ? clearLine(g, g.path[1], s.nav.blocks, clearance) : !s.moving))
  )
    g.path.shift()
}

function move(s, g, dt) {
  const travel = ['walk', 'run', 'regroup'].includes(g.state)
  if (s.withFriends && travel) return besidePlayer(s, g, dt)
  if (travel && !g.path.length) follow(s, g)
  const target = g.path[0]
  if (!target) {
    g.speed = 0
    g.angle = turnToward(g.angle, g.state === 'wait' ? facing(g, s.route.at(g.d + 1)) : g.look, dt * 6.31)
    return
  }
  const pace = running(g)
    ? g.state === 'regroup'
      ? 2.13
      : 3.13
    : g.state === 'search'
      ? 1.46
      : g.role.speed + g.catchUp
  const done = steer(s, g, target, pace, dt)
  if (travel) {
    const { points, stops } = s.route
    const a = points[g.next - 1],
      b = points[g.next]
    const along = ((g.x - a.x) * (b.x - a.x) + (g.z - a.z) * (b.z - a.z)) / distance(a, b)
    g.d = Math.max(g.d, Math.min(stops[g.next], stops[g.next - 1] + along))
  }
  // Do not force all three feet through the same centimetre at every
  // route marker. Only round off a companion's turn when it has a clear
  // continuation. The leader still visits every authored point exactly.
  const next = s.route.points[g.next + 1] ?? { x: g.x, z: gates.at(-1).z + 0.54 }
  const round =
    travel &&
    g.id > 1 &&
    g.path.length === 1 &&
    distance(g, s.route.points[g.next]) < 0.614 &&
    clearLine(g, next, s.nav.blocks, clearance)
  const detour =
    g.path.length > 1 && distance(g, target) < 0.54 && clearLine(g, g.path[1], s.nav.blocks, clearance)
  if (done || round || detour) {
    g.yielding = 0
    g.path.shift()
    if (!g.path.length) {
      if (!travel) arrive(s, g)
      else if (round || distance(g, s.route.points[g.next]) < 0.032) {
        g.d = s.route.stops[g.next++]
        if (g.next === s.route.points.length) follow(s, g)
      }
    }
  }
}

function companions(s, g) {
  const group = s.guests.filter((q) => q !== g && q.state !== 'leave')
  const nearest = group.sort((a, b) => distance(g, a) - distance(g, b))[0]
  const lonely = !!nearest && (distance(g, nearest) > 5.67 || !clearLine(g, nearest, fixed))
  const behind = nearest && g.d + 3.1 < nearest.d
  const lead = Math.max(g.d, ...group.map((q) => q.d))
  g.catchUp = clamp((lead - g.d - 1.15) * 0.27, 0, 0.68)
  if (lonely && !g.separated && g.state === 'walk') {
    call(s, g, behind ? '等等我！' : nearest.name + '，跟上！')
    if (behind) state(g, 'regroup', 4.5)
    else if (!g.steady) {
      state(g, 'call', 0.97)
      g.look = facing(g, nearest)
    }
  }
  g.separated = lonely
  if (g.state === 'regroup' && !lonely && (!behind || !nearest)) state(g, 'walk')
}

export function updateGuests(s, dt) {
  // Turning to check behind must not swing the whole party across the lens.
  if (s.withFriends && s.moving) s.heading = turnToward(s.heading, s.player.yaw + Math.PI, dt * 5.42)
  if (s.speech && (s.speech.left -= dt) <= 0) s.speech = null
  for (const g of s.guests) {
    if (g.state === 'leave') continue
    const moving = ['walk', 'run', 'regroup'].includes(g.state)
    g.timer = decay(g.timer, dt)
    g.immune = decay(g.immune, dt)
    g.steady = decay(g.steady, dt)
    g.fear = decay(g.fear, dt * (g.separated ? 0.014 : 0.023))
    g.heart = mix(g.heart, 73 + g.id * 2 + g.fear * 72 + g.speed * 3.2 + Math.sin(s.time * 1.8), dt * 2.37)
    // After prolonged harassment, run without stopping for a few seconds.
    // Tension still builds. Door panels remain solid even during this grace.
    g.pause = moving ? Math.max(0, g.pause - dt * 0.64) : g.pause + dt
    if (g.pause > 7.2) {
      g.steady = 4.78
      g.pause = 0
      state(g, 'run', 4)
    }
    if (!g.timer && g.state !== 'walk') arrive(s, g)
    if (s.time >= g.follow) {
      g.follow = s.time + 0.22
      if (s.withFriends) trackLeader(s, g)
      else companions(s, g)
      if (
        s.time > g.curiousAt &&
        g.state === 'walk' &&
        !g.steady &&
        !g.separated &&
        s.route.length - g.d > 5
      ) {
        g.curiousAt = s.time + 18 + s.random() * 15
        const props = s.props.filter((p) => distance(p, g) < 3.6 && clearLine(p, g, s.sightBlocks))
        const prop = props[Math.floor(s.random() * props.length)]
        if (prop) {
          g.threat = point(prop)
          offRoute(s, g, prop, 'search', 3.9)
        }
      }
    }
    move(s, g, dt)
    for (const item of s.traps) {
      if (!item.active || item.alerted.has(g.id) || g.immune > 0) continue
      if (item.kind === 'strobe' && roomIndex(g) !== roomIndex(item)) continue
      if (
        !['scanner', 'strobe'].includes(item.kind) &&
        (distance(g, item) > 4.7 || !clearLine(g, item, s.sightBlocks))
      )
        continue
      item.alerted.add(g.id)
      frighten(
        s,
        g,
        { scanner: 'freeze', strobe: 'run', tv: 'watch', projector: 'scream' }[item.kind],
        item,
        item.kind === 'tv' ? 0.23 : 0.34
      )
    }
  }
  separate(s, dt)
  if (s.asGhost && s.guests.every((g) => g.state === 'leave')) s.end()
}
