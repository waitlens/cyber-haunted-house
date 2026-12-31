import {
  ahead,
  between,
  clamp,
  clearLine,
  diffAngle,
  dir,
  distance,
  doorways,
  gates,
  mix,
  onPlan,
  point,
  pointBlocked,
  QUARTER,
  slide,
  toYaw,
  walls,
} from './level.js'

const roof = 2.82 // below suspension rods on the 3.53 m ceiling
const safe = (s, p) => onPlan(p) && !pointBlocked(p, s.walkBlocks, 0.33) && !pointBlocked(p, doorways, 0.36)

// Some of the flats are separated by a sealed 12 m courtyard. Trace through
// the solid span and reserve an actual, reachable landing before spending X.
export function phaseTarget(s, origin = s.player, forward = origin.yaw + Math.PI) {
  let barrier = false
  for (let i = 1; i <= 160; i++) {
    const p = ahead(origin, forward, i * 0.1)
    if (!onPlan(p) || pointBlocked(p, s.walkBlocks, 0.29)) {
      barrier = true
      continue
    }
    if (!barrier && i < 35) continue
    if (!safe(s, p) || (!barrier && i > 48)) continue
    if (s.nav.find(p, s.route.nearest(p).point)) return { ...p, barrier }
  }
  return null
}

export function phase(s) {
  if (s.cooldowns.phase) return s.notify('相位尚未恢复', 1)
  const to = phaseTarget(s)
  if (!to) return s.notify('墙后没有落脚处，调整方向再试')
  // A wall anchor belongs to the departure surface, never the landing.
  if (s.surface === 'wall') {
    s.surface = 'floor'
    s.wall = null
  }
  s.phase = { from: point(s.player), to, elapsed: 0, duration: to.barrier ? 0.94 : 0.67 }
  s.cooldowns.phase = 5.5
  s.play('phase')
  s.notify(to.barrier ? '穿墙 · 别回头' : '相位疾移', s.phase.duration)
}

function nearestWall(s) {
  const p = s.player
  let best = null
  for (const w of walls) {
    const axis = w.turn % 2 ? 'z' : 'x'
    const normal = axis === 'x' ? 'z' : 'x'
    const plane = ahead(w, dir(w), 0.61)
    if (Math.abs(p[normal] - w[normal]) > 2.58 || Math.abs(p[axis] - w[axis]) > 2.63) continue
    for (const offset of [0, -0.45, 0.45, -0.98, 0.98]) {
      const pos = { ...plane, [axis]: clamp(p[axis] + offset, w[axis] - 1.98, w[axis] + 1.98) }
      const d = distance(pos, p)
      const cost = d + 0.91 * Math.abs(diffAngle(toYaw(p, pos), p.yaw))
      if (d > 2.43 || best?.cost < cost || !safe(s, pos) || !clearLine(p, pos, s.walkBlocks, 0.264)) continue
      best = { cost, pos, w, axis, normal }
    }
  }
  return best
}

export function land(s) {
  const p = s.player
  // A ceiling route can pass over a bed, paper figure or altar.
  const reachable = (q) => safe(s, q) && s.nav.find(q, s.route.nearest(q).point)
  if (!reachable(p)) {
    let landed = false
    for (let ring = 1; ring <= 16; ring++) {
      const radius = ring * 0.19
      for (let i = 0; i < 24; i++) {
        const q = ahead(p, p.yaw + (i * Math.PI) / 12, radius)
        if (clearLine(p, q, s.sightBlocks, 0.03) && reachable(q)) {
          Object.assign(p, q)
          landed = true
          break
        }
      }
      if (landed) break
    }
    if (!landed) return s.notify('下方受阻，挪开一点再落地')
  }
  s.surface = 'floor'
  s.wall = null
  p.pitch = clamp(p.pitch, -0.36, 0.37)
  s.play('barefoot')
  s.notify('已落地', 0.85)
}

function invert(s) {
  if (s.wall) s.player.yaw -= s.wall.tilt
  s.surface = 'ceiling'
  s.wall = null
  s.player.pitch = Math.min(-0.42, s.player.pitch)
  s.play('creak')
  s.notify('倒挂 · 再按 C 落地', 1.35)
}

export function climb(s) {
  if (s.surface === 'ceiling') return land(s)
  if (s.surface === 'wall') return invert(s)
  const wall = nearestWall(s)
  if (!wall) return s.notify('靠近一面空墙再按 C')
  const p = s.player
  const normal = dir(wall.w)
  const tangent = normal + (Math.sin(p.yaw - normal) > 0 ? -QUARTER : QUARTER)
  s.rollSign = Math.sin(tangent - normal) > 0 ? -1 : 1
  // Look a little into the corridor. If the wall runs into furniture,
  // turn farther inwards until we have a view past its outer corner.
  const toward = Math.sign(diffAngle(normal, tangent))
  let sight = tangent
  for (const tilt of [0.32, 0.57, 0.83, 1.07, 1.32]) {
    sight = tangent + toward * tilt
    if (clearLine(wall.pos, ahead(wall.pos, sight, 2.26), s.walkBlocks, 0.12)) break
  }
  p.yaw += diffAngle(sight - Math.PI, p.yaw)
  p.pitch = -0.053
  s.surface = 'wall'
  s.wall = wall
  wall.tilt = diffAngle(sight, tangent)
  s.wall.height = Math.max(1.67, p.y)
  Object.assign(p, wall.pos)
  s.play('creak')
  s.notify('贴墙 · W 向上，S 下墙', 1.35)
}

function wallMove(s, dx, dz, rate) {
  const { wall, player: p } = s
  const side = ahead(p, dir(wall.w) + QUARTER, dx * rate)
  const connected = walls.some(
    (w) =>
      w.turn === wall.w.turn &&
      w[wall.normal] === wall.w[wall.normal] &&
      Math.abs(w[wall.axis] - side[wall.axis]) < 2.01
  )
  if (connected) slide(p, side.x - p.x, side.z - p.z, s.walkBlocks)
  // Clear the top of the cabinet and ease back to the corridor axis.
  // A deliberate mouse turn cancels this assistance.
  if (wall.tilt && dz > 0) {
    const turn = wall.tilt * Math.min(1, (rate * dz) / Math.max(0.01, roof - wall.height))
    p.yaw -= turn
    wall.tilt -= turn
  }
  wall.height += rate * dz
  if (wall.height >= roof) invert(s)
  else if (wall.height < 0.68) land(s)
}

export function look(s, dx, dy) {
  const p = s.asGhost && s.possession ? s.possession.view : s.player
  const r = p.roll ?? 0
  if (s.wall && !s.possession) s.wall.tilt = 0
  // Transform input into the rolled camera's basis. At 180 degrees both
  // axes reverse, so moving the mouse right still looks to screen right.
  p.yaw -= dx * Math.cos(r) + dy * Math.sin(r)
  p.pitch = clamp(p.pitch - dy * Math.cos(r) + dx * Math.sin(r), -1.39, 1.37)
  if (s.hidden) p.yaw = s.hideFacing + clamp(diffAngle(p.yaw, s.hideFacing), -1.39, 1.39)
  if (s.hunter.reactTime > 0) s.hunter.turn += Math.min(0.8, Math.hypot(dx, dy))
}

export function move(s, dt) {
  const k = s.heldKeys,
    p = s.player
  const dx = Number(k.has('KeyD')) - Number(k.has('KeyA'))
  const dz = Number(k.has('KeyW')) - Number(k.has('KeyS'))
  const host = s.asGhost && s.possession
  const free = !s.hidden && !s.disguised && !s.ending && (!host || host.mobile)
  s.moving = free && (!!(dx || dz) || !!s.phase)
  const fast = (k.has('ShiftLeft') || k.has('ShiftRight')) && !s.focus
  const crawler = s.ghostType === 'crawler'
  const base = host
    ? s.ghostType === 'paper'
      ? 3.3
      : 2.12
    : !s.asGhost
      ? fast
        ? 4.28
        : s.focus
          ? 1.49
          : 2.42
      : s.surface === 'wall'
        ? crawler
          ? 3.24
          : 1.68
        : (fast ? 5.39 : 3.02) * (crawler && s.surface === 'ceiling' ? 1.72 : 1)
  const boost = s.asGhost && s.frenzy ? 1.48 : 1
  s.speed = mix(s.speed, s.moving ? base * boost : 0, Math.min(1, dt * 13))
  if (s.phase) {
    const flight = s.phase
    const u = clamp((flight.elapsed += dt) / flight.duration, 0, 1)
    Object.assign(p, between(flight.from, flight.to, u * u * (3 - 2 * u)))
    if (u === 1) {
      s.phase = null
      s.static = 0.24
    }
  } else if (s.moving) {
    const yaw = host ? host.view.yaw : p.yaw
    const rate = (dt * s.speed) / Math.hypot(dx, dz)
    const side = !host && s.surface === 'ceiling' ? -dx : dx
    const x = (Math.cos(yaw) * side - Math.sin(yaw) * dz) * rate
    const z = (-Math.sin(yaw) * side - Math.cos(yaw) * dz) * rate
    if (host) {
      slide(host, x, z, host.blocks, host.kind === 'doll' ? 0.36 : 0.22)
      host.angle = yaw + Math.PI
    } else if (s.surface === 'wall') wallMove(s, dx, dz, rate)
    else slide(p, x, z, s.surface === 'ceiling' ? s.sightBlocks : s.walkBlocks)
    s.stride += dt * s.speed * 4.37
    if (s.time >= s.footTime) {
      const name = host || (s.asGhost && s.ghostType === 'paper') ? 'paper' : 'step'
      s.play(name, { relative: 0, light: s.asGhost })
      s.footTime = s.time + (fast ? 0.279 : 0.493)
    }
  }
  if (!s.asGhost || s.hidden) return
  const ceiling = s.surface === 'ceiling'
  const roll = s.rollSign * (ceiling ? Math.PI : s.wall ? QUARTER : 0)
  const low = ceiling && gates.some((g) => distance(p, g) < 1.43 && pointBlocked(p, doorways, 0.59))
  const height = ceiling ? (low ? 2.14 : roof) : s.wall ? s.wall.height : s.ghost.height
  p.y = mix(p.y, height, Math.min(1, dt * (low ? 24 : 12)))
  p.roll = mix(p.roll, roll, Math.min(1, dt * 9.6))
  if (Math.abs(roll - p.roll) < 0.002) p.roll = roll
}
