import {
  BOUNDS,
  START,
  END,
  PLAYER_RADIUS,
  defaultLayout,
  propTypes,
  distance,
  clamp,
  between,
  clearLine,
  obstacles,
  pointBlocked,
  onPlan,
  canPlace,
  doorways,
  point,
} from './level.js'
import { ghosts } from './cast.js'

export const clearance = PLAYER_RADIUS + 0.038
const step = 0.25
const nx = BOUNDS.width / step + 1,
  nz = BOUNDS.height / step + 1
const cellAt = (x, z) => x + z * nx
const pointAt = (id) => ({ x: BOUNDS.left + (id % nx) * step, z: BOUNDS.top + Math.floor(id / nx) * step })

class Frontier {
  heap = []
  push(id, f) {
    const arr = this.heap
    let i = arr.length
    while (i) {
      const parent = (i - 1) >> 1
      if (arr[parent][1] <= f) break
      arr[i] = arr[parent]
      i = parent
    }
    arr[i] = [id, f]
  }
  pop() {
    const a = this.heap,
      [id] = a[0],
      last = a.pop()
    let i = 0
    if (a.length) {
      while (2 * i + 1 < a.length) {
        let c = 2 * i + 1
        if (c + 1 < a.length && a[c + 1][1] < a[c][1]) c++
        if (a[c][1] >= last[1]) break
        a[i] = a[c]
        i = c
      }
      a[i] = last
    }
    return id
  }
}

// Share the clearance grid between the editor and all characters. Re-plan on
// a goal change, not on each frame. Sightline smoothing uses the same radius.
export class Navigation {
  constructor(layout) {
    this.blocks = obstacles(layout.props)
    this.valid = new Uint8Array(nx * nz)
    for (let id = 0; id < this.valid.length; id++) {
      const p = pointAt(id)
      if (onPlan(p) && !pointBlocked(p, this.blocks, clearance + 0.001)) this.valid[id] = 1
    }
  }
  anchor(p, radius = clearance) {
    const u = Math.round((p.x - BOUNDS.left) / step),
      v = Math.round((p.z - BOUNDS.top) / step)
    let best = Infinity,
      id
    for (let i = u - 3; i <= u + 3; i++)
      for (let j = v - 3; j <= v + 3; j++) {
        const k = cellAt(i, j)
        if (!this.valid[k]) continue
        const q = pointAt(k),
          d = distance(p, q)
        if (d < best && clearLine(p, q, this.blocks, radius)) {
          id = k
          best = d
        }
      }
    return id
  }
  // Walk back onto the padded A* graph from an actor just inside
  // its safety margin. Still enforce the full physical shoulder radius.
  rejoin(p) {
    const id = this.anchor(p, PLAYER_RADIUS)
    return id == null ? null : pointAt(id)
  }
  find(a, b) {
    if (!onPlan(a) || !onPlan(b)) return null
    if (clearLine(a, b, this.blocks, clearance)) return [point(a), point(b)]
    const start = this.anchor(a),
      goal = this.anchor(b)
    if (start == null || goal == null) return null
    const closed = new Uint8Array(nx * nz),
      parent = new Int32Array(nx * nz)
    const cost = new Float64Array(nx * nz).fill(Infinity)
    const queue = new Frontier()
    cost[start] = 0
    queue.push(start, 0)
    const gx = goal % nx,
      gz = Math.floor(goal / nx)
    while (queue.heap.length) {
      const current = queue.pop()
      if (closed[current]) continue
      if (current === goal) {
        const path = [point(b)]
        for (let p = goal; p !== start; p = parent[p]) path.push(pointAt(p))
        path.push(pointAt(start), point(a))
        path.reverse()
        const result = [point(a)]
        let i = 0
        while (i < path.length - 1) {
          let j = path.length - 1
          while (j > i && !clearLine(path[i], path[j], this.blocks, clearance)) j--
          if (j === i) return null
          result.push(path[j])
          i = j
        }
        return result
      }
      closed[current] = 1
      for (let h = -1; h <= 1; h++)
        for (let v = -1; v <= 1; v++) {
          const id = current + h + v * nx
          if (!this.valid[id] || closed[id]) continue
          if (h && v && (!this.valid[current + h] || !this.valid[current + v * nx])) continue
          const alt = cost[current] + (h && v ? Math.SQRT2 : 1)
          if (cost[id] <= alt) continue
          parent[id] = current
          cost[id] = alt
          const dx = Math.abs((id % nx) - gx),
            dz = Math.abs(Math.floor(id / nx) - gz)
          queue.push(id, alt + Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz))
        }
    }
    return null
  }
}

export class Route {
  constructor(points, legs) {
    this.points = [points[0]]
    this.legs = []
    this.length = 0
    this.stops = [0]
    for (let i = 1; i < points.length; i++) {
      const len = distance(this.points.at(-1), points[i])
      if (len < 0.001) continue
      this.points.push(points[i])
      this.legs.push(legs[i - 1])
      this.length += len
      this.stops.push(this.length)
    }
  }
  at(d) {
    const a = clamp(d, 0, this.length)
    let i = 1
    while (this.stops[i] < a) i++
    return between(
      this.points[i - 1],
      this.points[i],
      (a - this.stops[i - 1]) / (this.stops[i] - this.stops[i - 1])
    )
  }
  nearest(p, min = 0, max = Infinity) {
    let best = { dist: Infinity }
    for (let i = 1; i < this.points.length; i++) {
      if (this.stops[i] < min || this.stops[i - 1] > max) continue
      const a = this.points[i - 1],
        b = this.points[i],
        dx = b.x - a.x,
        dz = b.z - a.z
      const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
      const q = between(a, b, t),
        dist = distance(p, q)
      if (dist < best.dist)
        best = {
          dist,
          point: q,
          d: this.stops[i - 1] + t * (this.stops[i] - this.stops[i - 1]),
          leg: this.legs[i - 1],
          side: Math.sign(dx * (p.z - a.z) - dz * (p.x - a.x)),
        }
    }
    return best
  }
}
export function plan(layout) {
  const nav = new Navigation(layout),
    points = [START],
    legs = []
  const targets = [...layout.waypoints, END]
  for (let i = 0; i < targets.length; i++) {
    const path = nav.find(points.at(-1), targets[i])
    if (!path) return { nav, route: null, blocked: i }
    for (const p of path.slice(1)) {
      points.push(p)
      legs.push(i)
    }
  }
  return { nav, route: new Route(points, legs) }
}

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

export function guestStarts(layout, nav, route) {
  const starts = [point(START)]
  for (let i = 1; i < (layout.guestCount ?? 3); i++) {
    const side = i === 1 ? -1 : 1
    const options = [0.82, 1.3, -0.82, -1.3].map((x) => ({ x: x * side, z: START.z + 0.24 }))
    for (let d = 0.74; d < 4.6; d += 0.4) options.push(route.at(d))
    const free = (p) =>
      !pointBlocked(p, nav.blocks, 0.33) &&
      !pointBlocked(p, doorways, 0.31) &&
      [...starts, ...(layout.spawns ?? [])].every((q) => !q || distance(q, p) > 0.61) &&
      nav.find(p, START)
    starts.push(point(layout.spawns?.[i - 1] ?? options.find(free) ?? route.at(i * 0.74)))
  }
  return starts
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
