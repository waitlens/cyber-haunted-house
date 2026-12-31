// Optional, slow crowd simulation for unusual editor layouts. To reproduce
// a failure at seed 143 run node tests/navigation.mjs 1 143.
import assert from 'node:assert/strict'
import { ghosts, seededRandom } from '../src/cast.js'
import { canPlace, defaultLayout, distance, onPlan, pointBlocked, propTypes, tiles } from '../src/level.js'
import { plan, validLayout } from '../src/route.js'
import { Session } from '../src/simulation.js'

const count = Number(process.argv[2] ?? 100)
const start = Number(process.argv[3] ?? 0)
const regroup = process.argv[4] === 'friends'
assert.ok(Number.isSafeInteger(count) && count > 0 && Number.isSafeInteger(start))

function setup(seed, random, pick) {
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

const actions = [
  'Digit4',
  'KeyG',
  'Digit6',
  'Digit7',
  'KeyV',
  'Digit1',
  'Digit2',
  'Digit3',
  'KeyQ',
  'Space',
  'KeyZ',
  'KeyR',
  'Digit5',
  'Digit8',
  'KeyE',
  'KeyX',
  'KeyF',
  'Space',
]
let longest = 0,
  mostSeparated = 0
for (let seed = start; seed < start + count; seed++) {
  const random = seededRandom(seed)
  const pick = (a) => a[Math.floor(random() * a.length)]
  const layout = setup(seed, random, pick)
  const s = new Session(regroup ? 'visitor' : 'ghost', layout, undefined, {
    seed,
    withFriends: regroup,
    ghostType: pick(Object.keys(ghosts)),
  })
  // Start the host player by the exit, with companions still at their real
  // spawn locations. They must navigate to the player when called.
  if (regroup) Object.assign(s.player, s.route.at(s.route.length))
  const together = () => s.guests.every((g) => distance(g, s.player) < 2.76)
  for (let i = 0; i < 30 * 270 && !s.finished; i++) {
    if (regroup) {
      if (i % 164 === 0) s.action('KeyR')
    } else if (seed % 2 && i % 108 === 0) s.action(pick(actions))
    // Apply simultaneous locks to every interior door, including doors
    // held open by a guest in the threshold.
    if (!regroup && seed % 7 === 2 && i % 400 === 220) for (const g of s.gateTimers.slice(1, -1)) g.lock = 3.12
    s.tick(1 / 30)
    if (!s.hidden && !s.phase)
      assert.ok(
        onPlan(s.player) && !pointBlocked(s.player, s.walkBlocks),
        `seed ${seed}, frame ${i}, trapped ghost`
      )
    for (const guest of s.guests) {
      if (guest.state === 'leave') continue
      assert.ok(
        onPlan(guest) && !pointBlocked(guest, s.walkBlocks),
        `seed ${seed}, frame ${i}, collision at (${guest.x}, ${guest.z})`
      )
      for (const friend of s.guests)
        if (guest.id < friend.id && friend.state !== 'leave')
          mostSeparated = Math.max(mostSeparated, distance(guest, friend))
    }
    if (regroup && (together() || s.time >= 50)) break
  }
  assert.ok(
    regroup ? together() : s.finished && s.guests.every((g) => g.state === 'leave'),
    `seed ${seed} failed to ${regroup ? 'regroup' : 'exit'}: ` +
      JSON.stringify(s.guests.map((g) => [g.x, g.z, g.state, g.d, g.next]))
  )
  longest = Math.max(longest, s.time)
  if ((seed + 1 - start) % 100 === 0) console.log('Checked through seed', seed)
}
console.log(
  count,
  regroup ? 'parties reunited. Longest wait' : 'parties exited. Longest visit',
  longest.toFixed(1),
  's, greatest separation',
  mostSeparated.toFixed(1),
  'm.'
)
