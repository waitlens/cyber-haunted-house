// Generate reproducible, valid editor layouts for both classic and party games.
import assert from 'node:assert/strict'
import { seededRandom } from '../src/cast.js'
import { canPlace, defaultLayout, propTypes, tiles } from '../src/level.js'
import { plan, validLayout } from '../src/route.js'

export function crowdedLayout(seed, random = seededRandom(seed)) {
  const pick = (a) => a[Math.floor(random() * a.length)]
  function position() {
    const tile = pick(tiles)
    return { x: tile.x + 4 * random() - 2, z: tile.z + 4 * random() - 2 }
  }
  const layout = defaultLayout()
  if (seed % 2) layout.props = []
  if (seed % 3) layout.waypoints = []
  for (let i = 0; i < 65 && layout.props.length < 72; i++) {
    const item = {
      ...position(),
      kind: pick(Object.keys(propTypes)),
      turn: Math.floor(random() * 4),
      id: 100 + i,
    }
    if (canPlace(item, layout)) layout.props.push(item)
  }
  while (!plan(layout).route) layout.props.pop()
  // Some routes intentionally cross themselves and double back through
  // already visited rooms, just as hand-drawn routes can.
  if (seed % 11 === 0) {
    const { route } = plan(layout)
    const loops = [0.33, 0.17, 0.48].map((u) => route.at(route.length * u))
    if (validLayout({ ...layout, waypoints: loops })) layout.waypoints = loops
  }
  if (seed % 5 === 4) {
    for (let i = 0; i < 25 && !layout.spawns; i++) {
      layout.spawns = [position()]
      if (!validLayout(layout)) delete layout.spawns
    }
  }
  assert.ok(validLayout(layout), 'Invalid test layout ' + seed)
  return layout
}
