import {
  ahead,
  clearLine,
  distance,
  doorways,
  onPlan,
  point,
  pointBlocked,
  roomIndex,
  START,
  zone,
} from '../level.js'
import { clearance } from '../navigation.js'

export const team = (s) => (s.asGhost ? s.guests : [s.player, ...s.guests])
export const spirit = (s) => (s.asGhost ? s.player : s.round.spirit)
export const nearest = (from, list) =>
  list.reduce((best, p) => (!best || distance(from, p) < distance(from, best) ? p : best), null)

export function speak(s, g, text, left = 2.1) {
  s.speech = { id: g.id, name: g.name, text, left }
  s.play('call', s.localSound(g))
}

// Avoid putting a quest prop in a custom piece of furniture, a shutter or a
// sealed pocket. The authored route always crosses all six rooms of the house.
export function floorSpot(s, center, room = roomIndex(center), avoid = []) {
  const valid = (q) =>
    onPlan(q) &&
    roomIndex(q) === room &&
    !pointBlocked(q, s.nav.blocks, clearance + 0.005) &&
    !pointBlocked(q, doorways, 0.45) &&
    avoid.every((p) => distance(p, q) > 1.15) &&
    !!s.nav.find(START, q)
  if (valid(center)) return point(center)
  for (let r = 0.32; r < 3.6; r += 0.32) {
    for (let i = 0; i < 16; i++) {
      const q = ahead(center, (i * Math.PI) / 8, r)
      if (valid(q)) return q
    }
  }
  const options = []
  for (let d = 0; d <= s.route.length; d += 0.48) {
    const p = s.route.at(d)
    if (roomIndex(p) === room && !pointBlocked(p, doorways, 0.35)) options.push(p)
  }
  return nearest(center, options.filter(valid)) ?? nearest(center, options) ?? s.route.nearest(center).point
}

export function makeItem(s, id, name, x, z, avoid) {
  const p = floorSpot(s, { x, z }, roomIndex({ x, z }), avoid)
  return { id, name, ...p, room: zone(p), holder: null, hidden: false, protectedUntil: 0 }
}

export function syncItems(s) {
  const people = team(s)
  for (const item of s.round.items) {
    const carrier = item.holder === 'ghost' ? spirit(s) : people.find((g) => g.id === item.holder)
    if (!carrier) continue
    Object.assign(item, point(carrier), { room: zone(carrier) })
  }
}

export function inReach(s, a, b, radius) {
  return distance(a, b) <= radius && clearLine(a, b, s.walkBlocks, 0.01)
}

export function finish(s, winner, reason) {
  const r = s.round
  if (r.result) return
  r.result = { winner, reason, time: s.time, won: winner === 'all' || winner === s.mode }
  r.phase = 'result'
  s.ending = 0.001
  s.heldKeys.clear()
  s.focus = s.moving = false
  s.play(winner === 'visitor' ? 'open' : 'end')
}
