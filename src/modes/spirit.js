import { ahead, distance, facing, onPlan, point, pointBlocked, slide, turnToward } from '../level.js'
import { startle } from './frights.js'
import { team } from './shared.js'

// Select a distinct, unobstructed position, preferring a real hiding place.
// A custom plan can have no cabinets at all. In that case the resident fades
// into a patch of shadow and its last footfall is still a spatial clue.
export function shadow(s, target, allowProp = true) {
  const ghost = s.round.spirit
  const valid = (p) =>
    p &&
    onPlan(p) &&
    !pointBlocked(p, s.walkBlocks, 0.32) &&
    s.lineOfSight(p, target) &&
    distance(p, target) > 1.48
  if (allowProp) {
    for (const prop of s.hides) {
      if (distance(prop, target) > 6.4 || prop.id === ghost.lastHide || !s.lineOfSight(prop, target)) continue
      const at = s.exitFor(prop)
      if (valid(at)) return { ...point(at), prop }
    }
  }
  const forward = target === s.player ? target.yaw + Math.PI : target.angle
  const flip = s.random() > 0.5 ? 1 : -1
  const side = ghost.turn % 3 === 2 ? 1.2 : 0.22
  const offsets = [side, -side, 0, 0.54, -0.54, 1.54, -1.54, 2.4, -2.4, Math.PI]
  let fallback
  for (const d of [4.76, 3.82, 3.03, 2.25, 1.53]) {
    for (const angle of offsets) {
      const q = ahead(target, forward + angle * flip, d)
      if (!valid(q)) continue
      fallback ??= q
      if (distance(q, ghost) > 1.47) return q
    }
  }
  return fallback
}

export function emerge(s, target, pos, life) {
  const gh = s.round.spirit
  const { prop } = pos
  const ceiling = s.ghostType === 'crawler' && gh.turn % 2 === 1
  Object.assign(gh, point(pos), {
    angle: facing(pos, target),
    visible: true,
    hidden: null,
    age: 0,
    duration: life,
    pose: 'appear',
    surface: ceiling ? 'ceiling' : 'floor',
    attack: true,
  })
  s.hunter.target = null
  if (prop) {
    prop.opening = 1.29
    gh.lastHide = prop.id
  }
  gh.turn++
  s.play('emerge', s.localSound(gh))
}

export function peek(s, target, dt) {
  const gh = s.round.spirit
  gh.age += dt
  gh.angle = turnToward(gh.angle, facing(gh, target), 3.6 * dt)
  // A short sidestep. Never pursue a departing visitor through the house.
  const move = dt * (gh.age < 0.98 ? 0.7 : -0.32)
  const a = gh.angle + (gh.turn % 2 ? -0.53 : 0.53)
  if (move < 0 || distance(gh, target) > 2.05) slide(gh, move * Math.sin(a), move * Math.cos(a), s.walkBlocks)
}

export function boo(s, power, reason = 'jump') {
  const gh = s.round.spirit
  if (!gh.visible || !gh.attack || s.round.photo?.freeze) return
  gh.attack = false
  gh.pose = 'strike'
  s.play(s.ghost.sound, s.localSound(gh))
  for (const g of team(s)) {
    if (distance(g, gh) > 5.68 || !s.lineOfSight(gh, g)) continue
    startle(s, g, gh, power, reason)
  }
}
