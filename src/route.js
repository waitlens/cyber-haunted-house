// Browser layout adapter and the original V1 editor API. The simulation
// imports navigation directly and requires no persistent storage.
import {
  defaultLayout,
  START,
  canPlace,
  distance,
  doorways,
  onPlan,
  pointBlocked,
  propTypes,
} from './level.js'
import { ghosts } from './cast.js'
import { plan } from './navigation.js'
export { plan, Route, Navigation, guestStarts, clearance } from './navigation.js'

export const STORE = 'cyber-haunted-house.layout.v1'
export const MAX_PROPS = 72,
  MAX_PINS = 48
export function validLayout(layout) {
  const finite = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.z) && onPlan(p)
  if (
    layout?.version !== 1 ||
    !Array.isArray(layout.props) ||
    !Array.isArray(layout.waypoints) ||
    ('ghostType' in layout &&
      (typeof layout.ghostType !== 'string' || !Object.hasOwn(ghosts, layout.ghostType))) ||
    ('guestCount' in layout && ![2, 3].includes(layout.guestCount)) ||
    ('spawns' in layout &&
      (!Array.isArray(layout.spawns) ||
        layout.spawns.length > 2 ||
        !layout.spawns.every((p) => p === null || finite(p)))) ||
    layout.props.length > MAX_PROPS ||
    layout.waypoints.length > MAX_PINS
  )
    return false
  const ids = new Set()
  for (const p of layout.props) {
    if (
      !finite(p) ||
      typeof p.kind !== 'string' ||
      !Object.hasOwn(propTypes, p.kind) ||
      !Number.isSafeInteger(p.id) ||
      p.id <= 0 ||
      p.id > 1e8 ||
      ids.has(p.id) ||
      ![0, 1, 2, 3].includes(p.turn)
    )
      return false
    ids.add(p.id)
  }
  if (!layout.waypoints.every(finite) || !layout.props.every((p) => canPlace(p, layout))) return false
  const { nav, route } = plan(layout)
  return !!route && validStarts(layout, nav)
}

export function validStarts(layout, nav) {
  const placed = [START]
  for (const pos of layout.spawns ?? []) {
    if (!pos) continue
    if (
      pointBlocked(pos, doorways, 0.35) ||
      placed.some((p) => distance(p, pos) < 0.61) ||
      !nav.find(pos, START)
    )
      return false
    placed.push(pos)
  }
  return true
}

export function readLayout() {
  try {
    const data = localStorage.getItem(STORE)
    if (!data) return null
    const layout = JSON.parse(data)
    return validLayout(layout) ? layout : null
  } catch {
    return null
  }
}
export function loadOrDefault() {
  return readLayout() ?? defaultLayout()
}
export function saveLayout(layout) {
  if (!validLayout(layout)) return false
  try {
    localStorage.setItem(STORE, JSON.stringify(layout))
    return true
  } catch {
    return false
  }
}
