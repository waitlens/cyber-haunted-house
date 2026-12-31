// World coordinates are metres. +Z is south on the plan. A prop's front is +Z at turn zero.
export const TILE = 4
export const PLAN = ['##.....##', '#####..##', '#..##...#', '#...#...#', '#...#####', '#...##.##']
export const BOUNDS = { left: -2, top: -2, width: 36, height: 24 }
export const START = { x: 0, z: 20.85 }
export const END = { x: 32, z: -0.75 }
export const PLAYER_RADIUS = 0.286
export const QUARTER = Math.PI / 2
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
export const mix = (a, b, t) => a + (b - a) * t
export const between = (a, b, t) => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) })
export const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
export const diffAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
export const ahead = (point, angle, n) => ({
  x: point.x + Math.sin(angle) * n,
  z: point.z + Math.cos(angle) * n,
})
export const dir = (obj) => obj.turn * QUARTER
export const box = (x, z, w, d) => ({ left: x - w / 2, right: x + w / 2, top: z - d / 2, bottom: z + d / 2 })
export const insideTile = (i, j) => PLAN[j]?.[i] === '#'
export const onPlan = (p) => insideTile(Math.floor(p.x / 4 + 0.5), Math.floor(p.z / 4 + 0.5))
export const propTypes = {
  locker: { name: '旧木柜', type: 'hide', width: 1.16, depth: 1.08, height: 2.37, aim: 1.64 },
  vent: { name: '通风口', type: 'hide', width: 1.49, depth: 1.02, height: 1.27, aim: 0.66 },
  doll: { name: '纸扎人', type: 'hide', width: 0.8, depth: 0.8, height: 1.9, aim: 1.49 },
  projector: {
    name: '镜中影',
    type: 'trap',
    width: 0.94,
    depth: 0.94,
    height: 2.02,
    aim: 1.15,
    key: '1',
    time: 4,
    cooldown: 9,
  },
  tv: {
    name: '雪花电视',
    type: 'trap',
    width: 1.23,
    depth: 0.93,
    height: 1.77,
    aim: 1.24,
    key: '2',
    time: 3.5,
    cooldown: 8,
  },
  strobe: {
    name: '闪烁灯管',
    type: 'trap',
    width: 0.61,
    depth: 0.61,
    height: 1.37,
    aim: 1.09,
    key: '3',
    time: 3.4,
    cooldown: 10,
  },
  scanner: {
    name: '监控机',
    type: 'trap',
    width: 0.79,
    depth: 0.66,
    height: 1.79,
    aim: 1.54,
    key: '4',
    time: 4,
    cooldown: 12,
  },
  cart: { name: '转运床', type: 'scene', width: 2.09, depth: 0.9, height: 1.15, aim: 1 },
  altar: { name: '供桌香炉', type: 'scene', width: 1.66, depth: 0.76, height: 2.47, aim: 1.56 },
  well: { name: '封井', type: 'scene', width: 1.44, depth: 1.44, height: 1.26, aim: 0.8 },
  umbrella: { name: '油纸伞', type: 'scene', width: 1.14, depth: 1.21, height: 0.9, aim: 0.56 },
  desk: { name: '旧课桌', type: 'scene', width: 1.11, depth: 1.04, height: 0.94, aim: 0.78 },
}
export const TRAPS = Object.keys(propTypes).filter((k) => propTypes[k].type === 'trap')
export const isHide = (item) => propTypes[item.kind].type === 'hide'
export const isTrap = (item) => propTypes[item.kind].type === 'trap'

export const gates = [
  { x: 0, z: 21.92, turn: 2, title: '七 号 楼', end: 'start' },
  { x: 0, z: 10, turn: 0, title: '纸 人 房' },
  { x: 10, z: 4, turn: 3, title: '录 像 室' },
  { x: 16, z: 14, turn: 2, title: '回 魂 堂' },
  { x: 26, z: 16, turn: 3, title: '井 庭' },
  { x: 32, z: 10, turn: 0, title: '东 廊' },
  { x: 32, z: -1.92, turn: 0, title: '出 口', end: 'exit' },
]
// Keep the opening free when placing props. Only the moving leaves block a player.
export const doorways = gates.map((g) => box(g.x, g.z, g.turn % 2 ? 0.55 : 2.3, g.turn % 2 ? 2.3 : 0.55))
export function gateLeaves(open) {
  const panels = []
  gates.forEach((gate, i) => {
    if (open[i] >= 0.999) return
    const xAxis = gate.turn % 2 === 0
    if (open[i] === 0) {
      panels.push(box(gate.x, gate.z, xAxis ? 2.256 : 0.39, xAxis ? 0.39 : 2.256))
      return
    }
    const width = 1.128 * (1 - open[i]),
      center = 1.128 - 0.5 * width
    for (const side of [-1, 1]) {
      panels.push(
        xAxis
          ? box(gate.x + center * side, gate.z, width, 0.39)
          : box(gate.x, gate.z + center * side, 0.39, width)
      )
    }
  })
  return panels
}
export const zones = ['西廊', '纸人房', '录像室', '回魂堂', '井庭', '东廊']
export function zone(p) {
  if (p.x < 10) return zones[p.z > 10 ? 0 : 1]
  if (p.x < 26) return zones[p.z < 14 ? 2 : 3]
  return zones[p.z > 10 ? 4 : 5]
}
export const tiles = [],
  walls = [],
  pillars = [],
  fixed = []
for (let j = 0; j < PLAN.length; j++)
  for (let i = 0; i < PLAN[j].length; i++) {
    const x = i * TILE,
      z = j * TILE
    if (insideTile(i, j)) {
      tiles.push({ x, z, i, j })
      const dirs = [
        [0, -1],
        [-1, 0],
        [0, 1],
        [1, 0],
      ]
      dirs.forEach(([dx, dz], turn) => {
        if (insideTile(i + dx, j + dz)) return
        const p = { x: x + dx * 2, z: z + dz * 2, turn }
        fixed.push(box(p.x, p.z, dx ? 0.3 : 4, dz ? 0.3 : 4))
        if (!gates.some((g) => distance(p, g) < 0.2)) walls.push(p)
      })
    }
    const neighbors = [insideTile(i, j), insideTile(i + 1, j), insideTile(i, j + 1), insideTile(i + 1, j + 1)]
    if (neighbors.filter(Boolean).length === 3) {
      pillars.push({ x: x + 2, z: z + 2 })
      fixed.push(box(x + 2, z + 2, 0.49, 0.49))
    }
  }
for (const g of gates)
  for (const k of [-1, 1]) {
    const p = ahead(g, dir(g) + QUARTER, k * 1.56)
    fixed.push(box(p.x, p.z, g.turn % 2 ? 0.686 : 0.88, g.turn % 2 ? 0.88 : 0.686))
  }
export function boundsOf(item) {
  const { width, depth } = propTypes[item.kind]
  return item.turn % 2 ? box(item.x, item.z, depth, width) : box(item.x, item.z, width, depth)
}
export function defaultLayout() {
  const props = [
    ['projector', 1.23, 18.05, 0],
    ['locker', -1.21, 15.4, 1],
    ['tv', 1.16, 12.31, 0],
    ['vent', -1.24, 7.67, 1],
    ['strobe', 1.37, 6.67, 3],
    ['doll', -1.34, 2.05, 1],
    ['altar', 1.53, -1.29, 0],
    ['scanner', 4.34, -1.17, 0],
    ['cart', 4.07, 5.28, 2],
    ['doll', 7.26, 2.76, 0],
    ['tv', 12.21, 2.72, 0],
    ['locker', 10.84, 6.71, 1],
    ['desk', 13.19, 9.12, 2],
    ['projector', 17.17, 4.93, 3],
    ['doll', 16.91, 2.81, 3],
    ['vent', 17.23, 9.26, 3],
    ['scanner', 14.72, 11.51, 1],
    ['strobe', 17.27, 15.23, 0],
    ['altar', 14.79, 17.52, 1],
    ['doll', 16.46, 20.96, 2],
    ['locker', 19.83, 15, 0],
    ['umbrella', 21.03, 21.02, 2],
    ['projector', 24.06, 17.23, 2],
    ['vent', 28.04, 14.78, 0],
    ['scanner', 26.83, 19.63, 1],
    ['well', 30.02, 15.37, 0],
    ['doll', 32.83, 18.55, 2],
    ['strobe', 33.31, 12.24, 3],
    ['locker', 30.77, 7.46, 1],
    ['tv', 33.26, 5.83, 3],
    ['altar', 26.79, 0.73, 1],
    ['doll', 28.45, 2.86, 1],
    ['projector', 33.29, 0.79, 3],
  ].map(([kind, x, z, turn], id) => ({ kind, x, z, turn, id: id + 1 }))
  const waypoints = [
    [0, 5],
    [1.36, 2.45],
    [5.46, 3.87],
    [13.64, 4.08],
    [15.77, 6.47],
    [16, 15.61],
    [17.38, 18.52],
    [21.89, 16.39],
    [27.37, 16.19],
    [30.61, 18.17],
    [32, 14.3],
    [32, 3.14],
  ].map(([x, z]) => ({ x, z }))
  return { version: 1, props, waypoints }
}

export function obstacles(props) {
  return fixed.concat(props.map(boundsOf))
}
export function overlaps(a, b, space = 0.035) {
  return (
    a.left < b.right + space && a.right > b.left - space && a.top < b.bottom + space && a.bottom > b.top - space
  )
}
export function pointBlocked(p, blocks, r = PLAYER_RADIUS) {
  for (const b of blocks)
    if (p.x > b.left - r && p.x < b.right + r && p.z > b.top - r && p.z < b.bottom + r) return true
  return false
}
// Exact interval clipping on X and Z. Used for route smoothing, solid sightlines, and reachability.
export function clearLine(a, b, blocks, r = 0) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  for (const ob of blocks) {
    const xl = ob.left - r - a.x,
      xh = ob.right + r - a.x,
      zl = ob.top - r - a.z,
      zh = ob.bottom + r - a.z
    if (Math.min(0, dx) > xh || Math.max(0, dx) < xl || Math.min(0, dz) > zh || Math.max(0, dz) < zl) continue
    const near = Math.max(0, dx ? (dx > 0 ? xl : xh) / dx : 0, dz ? (dz > 0 ? zl : zh) / dz : 0)
    const far = Math.min(1, dx ? (dx > 0 ? xh : xl) / dx : 1, dz ? (dz > 0 ? zh : zl) / dz : 1)
    if (near <= far) return false
  }
  return true
}
export function slide(p, dx, dz, blocks, radius = PLAYER_RADIUS) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.09))
  for (let j = 0; j < steps; j++) {
    p.x += dx / steps
    if (pointBlocked(p, blocks, radius)) p.x -= dx / steps
    p.z += dz / steps
    if (pointBlocked(p, blocks, radius)) p.z -= dz / steps
  }
}
export function canPlace(item, layout) {
  if (!onPlan(item)) return false
  const b = boundsOf(item)
  return (
    !fixed.some((w) => overlaps(w, b)) &&
    !doorways.some((w) => overlaps(w, b)) &&
    !layout.props.some((p) => item.id !== p.id && overlaps(boundsOf(p), b, 0.06)) &&
    ![START, END, ...layout.waypoints].some((p) => pointBlocked(p, [b], 0.36))
  )
}

// Interaction anchors share the actual scenery coordinates. Lamps in one room
// are wired in parallel, including lanterns and the editor's loose tubes.
export const ceilingLamps = [
  [0, 16],
  [0, 8],
  [4, 4],
  [12, 4],
  [16, 8],
  [16, 12],
  [32, 16],
  [32, 8],
  [32, 0],
]
export const lanterns = [
  [14.882, 17, 0],
  [17.336, 17, 0],
  [17.553, 20.637, 0],
  [14.635, 20.783, 0.24],
  [20.315, 15.06, QUARTER],
  [20.37, 17.682, QUARTER],
  [24.956, 14.846, QUARTER],
  [24.964, 17.184, QUARTER],
  [29.045, 15.146, 0],
  [30.959, 15.146, 0],
]
export const puppets = [
  [-1.15, 4.11, 0.49],
  [1.224, 3.39, -0.32],
  [-1.419, 0.54, 0.49],
  [3.16, 1.25, -0.43],
  [7.83, 5.27, -1.84],
]
export const roomIndex = (p) => zones.indexOf(zone(p))
export const toYaw = (a, b) => facing(b, a)
export const turnToward = (a, b, amount) => a + diffAngle(b, a) * clamp(amount, 0, 1)
export const decay = (v, dt) => (v <= dt + 1e-9 ? 0 : v - dt)
export const point = ({ x, z }) => ({ x, z })
