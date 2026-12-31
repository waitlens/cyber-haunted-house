// Between ambushes the resident can leave cover. Reuse the guest's movement
// grid and the exact same lights, props and perceptual tests as a player ghost.
import {
  ahead,
  clamp,
  clearLine,
  distance,
  facing,
  fixed,
  onPlan,
  point,
  pointBlocked,
  roomIndex,
  slide,
  turnToward,
} from './level.js'
import { manifest, noise } from './haunting.js'
import { possess, useHost } from './possession.js'

export function direction() {
  return {
    roam: null,
    nextBeat: 3.51,
    beat: 0,
    heard: 0,
    soundAt: 0.82,
    hostUntil: 0,
    doorAt: 0,
    toyAt: 0,
    lastAction: '',
  }
}

function crossing(s) {
  const ai = s.hunter
  const p = s.player
  const a = p.yaw + Math.PI
  const side = ai.side > 0 ? -1 : 1
  const valid = (q) => onPlan(q) && !pointBlocked(q, s.walkBlocks, 0.33) && s.lineOfSight(q, p)
  const points = []
  for (const d of [5.62, 4.87, 3.91, 3.12, 2.24, 1.47]) {
    const center = ahead(p, a, d)
    for (const offset of [1.33, 0.73, 0, -0.96, -1.61]) {
      const q = ahead(center, a + Math.PI / 2, offset * side)
      if (valid(q)) points.push(q)
    }
  }
  if (!points.length) return false
  const start = points[0]
  const goal =
    points.find((q) => distance(q, start) > 1.96 && distance(q, p) < distance(start, p) - 0.16) ?? points.at(-1)
  const path = s.nav.find(start, goal)
  if (!path || distance(start, goal) < 0.82) return false
  const disguise = s.ghostType === 'paper' && !s.cooldowns.special
  ai.roam = {
    ...start,
    age: 0,
    angle: facing(start, disguise ? p : goal),
    path: path.slice(1),
    duration: 2.65,
    stepAt: 0,
    disguised: disguise,
    surface: s.ghostType === 'crawler' && ai.beat % 2 === 1 ? 'ceiling' : 'floor',
  }
  if (disguise) s.cooldowns.special = s.ghost.cooldown
  ai.lastAction = 'roam'
  return true
}

export function stopRoaming(s) {
  s.hunter.roam = null
  s.frenzy = 0
  s.hair = null
}

// Keep the visitor in control. These are brief encounters in the corridor,
// with no movement penalty, forced camera turn or damage.
function signature(s, r) {
  if (r.disguised) {
    if (r.age < 0.63 && distance(s.player, r) > 2.01) return
    r.disguised = false
    s.play('paper', s.localSound(r))
    s.static = 0.16
  } else {
    if (r.age < 0.47 || r.age > 0.83 || s.cooldowns.special || !s.lineOfSight(r, s.player)) return
    if (s.ghostType === 'longhair') s.hair = { id: 0, left: 1.72 }
    else if (s.ghostType === 'crawler') s.frenzy = r.duration - r.age
    else return
    s.cooldowns.special = s.ghost.cooldown
    s.play(s.ghost.sound, s.localSound(r))
  }
  s.fear = Math.min(1, s.fear + 0.22)
  r.stepAt = r.age + 0.57
}

function glide(s, r, dt) {
  r.age += dt
  signature(s, r)
  if (r.disguised) return
  const speed = s.ghostType === 'crawler' ? (s.frenzy ? 3.74 : 2.71) : 1.57
  const dest = r.path[0]
  if (dest) {
    const a = facing(r, dest)
    slide(r, Math.sin(a) * speed * dt, Math.cos(a) * speed * dt, s.walkBlocks)
    r.angle = turnToward(r.angle, s.hair ? facing(r, s.player) : a, dt * 7)
    if (distance(r, dest) < 0.12) r.path.shift()
  } else r.angle = turnToward(r.angle, facing(r, s.player), dt * 7)
  const d = distance(r, s.player)
  if (r.age >= r.stepAt) {
    s.play(s.ghostType === 'paper' ? 'paper' : 'barefoot', s.localSound(r))
    r.stepAt = r.age + 0.53
  }
  if (d < 3 && clearLine(s.player, r, s.sightBlocks)) s.fear = clamp(s.fear + dt * 0.37, 0, 1)
  if (d < 1.45 || r.age > r.duration) stopRoaming(s)
}

function inhabit(s, host, action, life) {
  possess(s, host)
  if (!s.possession) return false
  useHost(s, action)
  s.hunter.hostUntil = s.time + life
  s.hunter.lastAction = host.kind
  return true
}

function nearest(s, filter) {
  return s.hosts.filter(filter).sort((a, b) => distance(s.player, a) - distance(s.player, b))[0]
}

function toy(s) {
  const h = nearest(
    s,
    (h) =>
      h.mobile &&
      h.prop !== s.hunter.target &&
      distance(s.player, h) < 5.9 &&
      clearLine(h, s.player, s.sightBlocks)
  )
  if (!h || !inhabit(s, h, 'KeyE', 2.38)) return false
  s.hunter.toyAt = s.time + 14
  return true
}

function lights(s) {
  const h = nearest(s, (h) => h.kind === 'lamp' && h.room === roomIndex(s.player))
  return h && inhabit(s, h, s.lamp && s.random() > 0.45 ? 'Space' : 'KeyE', 2.79)
}

function listen(s) {
  const ai = s.hunter,
    p = s.player
  const pos = ahead(p, p.yaw + (s.random() - 0.5) * 1.69, 1.32)
  const origin = onPlan(pos) && clearLine(p, pos, fixed) ? pos : point(p)
  noise(s, ai.heard++ % 4, { ...origin, yaw: p.yaw })
  ai.soundAt = s.time + 5.83
  ai.lastAction = 'sound'
}

// Stagger discrete acts. Never lock the exit, disable the player's torch,
// interrupt a successful scan, or overlap two physical manifestations.
export function direct(s, dt) {
  const ai = s.hunter,
    p = s.player
  const h = s.possession
  if (h) {
    if (h.mobile) {
      h.angle = facing(h, p)
      if (distance(h, p) > 1.21)
        slide(h, Math.sin(h.angle) * 1.27 * dt, Math.cos(h.angle) * 1.27 * dt, h.blocks, 0.24)
    }
    if (s.time > ai.hostUntil || s.ambush) possess(s)
  }
  if (ai.roam) glide(s, ai.roam, dt)
  if (s.ambush || s.nearExit || s.hides.some((t) => t.reveal > 0)) return
  const idle = !s.possession && !ai.roam && !s.apparition
  if (idle && s.time >= ai.doorAt && s.progress > 7) {
    const door = nearest(
      s,
      (h) =>
        h.kind === 'door' &&
        s.gateOpen[h.index] > 0.91 &&
        distance(p, h) < 2.45 &&
        distance(p, h) > 1.31 &&
        Math.cos(facing(p, h) - p.yaw) > 0.53
    )
    if (door && inhabit(s, door, 'Space', 1.1)) {
      ai.doorAt = s.time + 14
      return
    }
  }
  if (s.scan || !idle) return
  // Layer quieter sounds into the gaps between sightings. A fast visitor
  // would otherwise cross all six rooms before hearing the second cue.
  if (s.time < ai.nextBeat) {
    if (s.time >= ai.soundAt && ai.nextBeat - s.time > 0.51) listen(s)
    return
  }
  // Place the first moving toy in the paper room if someone is still there.
  if (s.time > ai.toyAt && roomIndex(p) === 1 && toy(s)) {
    ai.nextBeat = s.time + 2.64
    return
  }
  const beat = ai.beat++ % 6
  if (beat === 0 || beat === 3) {
    if (!crossing(s)) listen(s)
  } else if (beat === 1 || beat === 4) {
    if (!manifest(s, beat === 4 || !s.lamp)) listen(s)
    else ai.lastAction = s.apparition.kind
  } else if (beat === 2) {
    if (!lights(s)) listen(s)
  } else if (s.time >= ai.soundAt - 2.36) listen(s)
  ai.nextBeat = s.time + 2.86 + 1.04 * s.random()
}

export function hauntProp(s, t) {
  const ai = s.hunter
  if (
    !s.ambush &&
    !ai.roam &&
    !s.possession &&
    !s.apparition &&
    ['tv', 'projector', 'strobe'].includes(t.kind)
  ) {
    const host = s.hosts.find((h) => h.prop === t)
    if (host && t.kind !== 'strobe' && inhabit(s, host, 'Space', 1.92)) return
    if (host && t.kind === 'strobe') {
      possess(s, host)
      ai.lastAction = 'strobe'
      ai.hostUntil = s.time + 1.48
    }
  }
  s.trigger(t)
}
