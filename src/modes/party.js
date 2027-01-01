// Goal selection belongs to each mode. Steering, obstacle clearance, footsteps,
// passing in doorways and recovery from near-collisions are shared with V3.
import { ahead, clearLine, distance, facing, point, pointBlocked, turnToward } from '../level.js'
import { steer, separate } from '../guests.js'
import { clearance } from '../navigation.js'
import { inReach, nearest, team } from './shared.js'
import { wake } from './frights.js'

export function watch(g, target, dt, state = 'wait') {
  g.state = state
  g.speed = 0
  if (target && distance(g, target) > 0.01) g.angle = turnToward(g.angle, facing(g, target), dt * 6.1)
}

// Leave the line between the human and the clue clear. The two scouts
// take opposite sides in the corridor, falling back in single-file gaps.
export function flank(s, g, target, spacing) {
  if (s.asGhost) return target
  const old = g.flank
  if (old && distance(old.target, target) < 0.55 && s.time < old.expires) return old.pos
  const a = facing(target, s.player)
  let pos = target
  for (const angle of [1.08, 1.55, 0.78, 2.05]) {
    const q = ahead(target, a + g.role.lane * angle, spacing)
    if (!pointBlocked(q, s.nav.blocks, 0.37) && clearLine(target, q, s.nav.blocks, 0.32)) {
      pos = q
      break
    }
  }
  g.flank = { target: { x: target.x, z: target.z }, pos, expires: s.time + 1.46 }
  return pos
}

export function approach(s, g, target, dt, state, speed, range = 0.86) {
  if (inReach(s, g, target, range)) {
    watch(g, target, dt, state)
    g.path = []
    return true
  }
  g.state = state
  if (
    g.steeringKey !== state ||
    (s.time >= g.rethink && (!g.path.length || distance(target, g.path.at(-1)) > 0.46))
  ) {
    g.steeringKey = state
    g.rethink = s.time + 0.34
    const dest = s.nav.rejoin(target) ?? target
    const path = s.nav.find(g, target) ?? s.nav.find(g, dest)
    const back = !path && s.nav.rejoin(g)
    g.path = path ? path.slice(1) : back ? [back] : []
  }
  // When another visitor is waiting on a corner, our sidestep may
  // already have cleared it. Don't turn back into the queue.
  if (g.path.length > 1 && clearLine(g, g.path[1], s.nav.blocks, clearance)) g.path.shift()
  const next = g.path[0]
  if (!next) {
    watch(g, target, dt, state)
    return false
  }
  if (steer(s, g, next, speed, dt)) {
    g.path.shift()
    g.yielding = 0
    if (!g.path.length) g.rethink = 0
  }
  return false
}

export function callParty(s) {
  if (s.callAt > s.time) return s.notify('稍等，同伴正赶来', 1)
  s.callAt = s.time + 5.2
  s.play('call')
  s.speech = { name: '你', id: 0, text: '来我这边，搭把手！', left: 1.6 }
  for (const g of s.guests) {
    g.bait = null
    g.ignoreUntil = s.time + 4
  }
}

function rescuers(s) {
  const jobs = new Map()
  for (const v of team(s)) {
    if (!v.faint) continue
    const helper = nearest(
      v,
      s.guests.filter((g) => !g.faint && !g.flinch && !jobs.has(g) && distance(v, g) < 11 && !g.recovery)
    )
    if (helper) jobs.set(helper, v)
  }
  return jobs
}

export function updateParty(s, dt, act) {
  const jobs = rescuers(s)
  for (const g of s.guests) {
    g.d = s.route.nearest(g).d
    if (g.faint) {
      g.state = 'faint'
      g.speed = g.aiding = g.aim = 0
      continue
    }
    const rescue = jobs.get(g)
    if (!rescue) g.aiding = 0
    if (g.flinch) {
      g.angle = turnToward(g.angle, g.look, dt * 5)
      g.speed = 0
      continue
    }
    if (rescue) {
      g.aim = 0
      if (approach(s, g, rescue, dt, 'aid', 3.5, 1.25)) {
        g.aiding += dt
        if (g.aiding >= 0.54) wake(s, rescue, g)
      } else g.aiding = 0
      continue
    }
    if (g.bait) {
      g.aim = 0
      if (approach(s, g, g.bait, dt, 'search', 1.93, 0.65))
        g.bait.until = Math.min(g.bait.until, s.time + 0.81)
      continue
    }
    if (s.withFriends && s.callAt - s.time > 1.6 && distance(g, s.player) > 2.1) {
      g.aim = 0
      approach(s, g, s.player, dt, 'join', 3.87, 1.7)
      continue
    }
    act(s, g, dt)
  }
  separate(s, dt)
}

// Both the on-floor chalk and the paper map read this same walkable path.
// Recalculate on a meaningful change, never per render or per physics tick.
export function guide(s, target) {
  const r = s.round
  if (!target) {
    r.guidance = null
    return
  }
  const old = r.guidance
  const p = s.eye
  const clear = clearLine(p, target, s.walkBlocks, 0.01)
  if (old && old.id === target.id && s.time < old.updateAt) {
    old.clear = clear
    if (old.path.length < 3 || distance(p, old.path[1]) > 0.12) return
  }
  // Start on the actual floor position. If we slid closer to a wall than
  // the A* margin permits, retain the short walk back to the grid as well.
  let path = s.nav.find(p, target)
  if (!path) {
    const from = s.nav.rejoin(p)
    const back = from && s.nav.find(from, target)
    path = back ? [point(p), ...back] : [point(p), point(target)]
  }
  r.guidance = {
    clear,
    ...point(target),
    id: target.id,
    name: target.name,
    path,
    distance: path.slice(1).reduce((len, q, i) => len + distance(path[i], q), 0),
    updateAt: s.time + 0.31,
  }
}
