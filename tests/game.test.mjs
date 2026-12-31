import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../src/simulation.js'
import { defaultLayout, distance, TRAPS, pointBlocked, propTypes } from '../src/level.js'

// Keep the original time-specific assertions independent of incidental
// curiosity detours. V3 exercises many seeds and separate per-guest paths.
function game(role, layout, listener) {
  return new Session(role, layout, listener, { seed: 407 })
}

function advance(s, seconds) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++) s.tick(1 / 60)
}

test('the AI visitor finishes on its own, including authored detours', () => {
  const layout = defaultLayout()
  layout.waypoints.splice(2, 0, { x: 3, z: 0.16 })
  const s = game('ghost', layout)
  let visited = false
  for (let i = 0; i < 6000 && !s.finished; i++) {
    s.tick(1 / 60)
    if (distance(s.visitor, layout.waypoints[2]) < 0.1) visited = true
  }
  assert.ok(visited)
  assert.ok(s.finished)
  assert.equal(s.visitor.state, 'leave')
})
test('every default hiding spot has a usable exit, including rotated props', () => {
  const s = game('ghost', defaultLayout())
  for (const item of s.hides) {
    assert.ok(s.hideIn(item))
    assert.equal(s.hidden, item.id)
    s.action('KeyE')
    assert.equal(s.hidden, null)
    assert.ok(!pointBlocked(s.player, s.nav.blocks))
    assert.ok(s.nav.find(s.player, item.nearest.point))
  }
})
test('jump scare, retreat and crowd reactions are time-based', () => {
  const s = game('ghost', defaultLayout())
  assert.equal(s.canHide.kind, 'locker')
  s.action('KeyE')
  advance(s, 5.3)
  s.action('Space')
  assert.equal(s.hidden, null)
  assert.ok(s.byId.get(2).opening > 1)
  assert.equal(s.visitor.state, 'scream')
  advance(s, 1)
  assert.equal(s.visitor.state, 'run')
  advance(s, 4)
  assert.equal(s.visitor.state, 'walk')
  s.action('Digit4')
  advance(s, 0.35)
  assert.equal(s.visitor.state, 'freeze')
  assert.ok(s.ar > 0)
})
test('remote triggers have independent resets, and the AI reacts', () => {
  const s = game('ghost', defaultLayout())
  s.action('Digit1')
  advance(s, 0.14)
  assert.equal(s.visitor.state, 'scream')
  for (const [i, kind] of TRAPS.entries()) {
    const obj = s.remote(kind)
    s.action('Digit' + (i + 1))
    assert.ok(obj.active > 0)
    const before = obj.cool
    advance(s, 0.17)
    s.action('Digit' + (i + 1))
    assert.ok(obj.cool < before)
  }
  advance(s, 13)
  assert.ok(s.traps.every(p => !p.active && !p.cool))
})
test('handset must be on to reveal an actor and cancel the pending ambush', () => {
  const s = game('visitor', defaultLayout())
  const initial = s.hunter.target
  const p = s.player
  p.yaw = Math.atan2(p.x - initial.x, p.z - initial.z)
  p.pitch = Math.atan2(propTypes[initial.kind].aim - p.y, distance(initial, p))
  s.action('KeyF')
  advance(s, 1.6)
  assert.equal(s.hunter.inspections, 0)
  s.action('Mouse2')
  advance(s, 0.5)
  assert.equal(s.hunter.inspections, 1)
  assert.ok(initial.used && initial.reveal > 1)
  advance(s, 3)
  assert.notEqual(s.hunter.target, initial)
})
test('habitual left/right gaze biases the next hide to the opposite flank', () => {
  const layout = defaultLayout()
  layout.props = [
    { kind: 'locker', id: 1, x: -1.18, z: 14.3, turn: 1 },
    { kind: 'doll', id: 2, x: 1.17, z: 14.3, turn: 3 },
  ]
  const s = game('visitor', layout)
  s.player.yaw = 1.08
  advance(s, 2.6)
  s.chooseHide()
  assert.equal(s.hunter.target.id, 2)
  assert.equal(s.hunter.strategy, '侧袭')
  s.player.yaw = -1.08
  advance(s, 4.3)
  s.chooseHide()
  assert.equal(s.hunter.target.id, 1)
})
test('a calm reaction makes the next attack more aggressive', () => {
  const strength = []
  for (const flinch of [false, true]) {
    const s = game('visitor', defaultLayout())
    s.ambushPlayer(s.hunter.target)
    if (flinch) {
      s.look(1.4, 0.4)
      s.heldKeys.add('KeyS')
    }
    advance(s, 3.8)
    s.chooseHide()
    s.ambushPlayer(s.hunter.target)
    strength.push(s.ambush.strength)
    if (!flinch) assert.equal(s.ambush.strategy, '突进')
  }
  assert.ok(strength[0] > strength[1])
})
test('walking the full route without skips opens all gates and reaches the exit', () => {
  const s = game('visitor', defaultLayout())
  const opened = new Set()
  const encounters = []
  s.heldKeys.add('KeyW')
  for (let i = 0; i < 4200 && !s.finished; i++) {
    if (!s.ending) {
      const q = s.route.at(s.progress + 0.46),
        p = s.player
      p.yaw = Math.atan2(p.x - q.x, p.z - q.z)
      if (s.nearExit) s.action('KeyE')
    }
    s.tick(1 / 60)
    if (s.ambush && s.ambush.elapsed === 0) {
      encounters.push({ time: s.time, crawl: s.ambush.crawl, hesitant: s.ambush.hesitant })
    }
    s.gateOpen.forEach((a, i) => {
      if (a === 1) opened.add(i)
    })
  }
  assert.equal(opened.size, 6)
  assert.ok(s.finished && s.hunter.phase > 1)
  assert.ok(encounters[0].hesitant && encounters.some(e => e.crawl))
  for (let i = 1; i < encounters.length; i++) assert.ok(encounters[i].time - encounters[i - 1].time >= 9.5)
  assert.equal(new Set(s.traps.filter(ob => ob.used).map(ob => ob.kind)).size, 4)
})
test('layouts can omit all props and still be played', () => {
  for (const role of ['ghost', 'visitor']) {
    const s = game(role, { version: 1, props: [], waypoints: [] })
    s.action('KeyQ')
    s.action('Digit3')
    s.action('Mouse0')
    if (s.asGhost) {
      advance(s, 81)
      assert.ok(s.finished)
    } else {
      s.heldKeys.add('KeyW')
      advance(s, 3)
      assert.notEqual(s.ambush, null)
    }
  }
})
test('a closed gate stops scans until its central panels open', () => {
  const s = game('visitor', defaultLayout())
  const vent = s.hides.find(o => o.kind === 'vent')
  const p = s.player
  Object.assign(p, { x: 0, z: 13.8 })
  p.yaw = Math.atan2(p.x - vent.x, p.z - vent.z)
  p.pitch = Math.atan2(propTypes.vent.aim - p.y, distance(p, vent))
  s.action('Mouse2')
  s.scanTarget(0.5)
  assert.equal(vent.used, false)
  assert.equal(s.lineOfSight(vent, p), false)
  p.z = 12
  advance(s, 0.644)
  assert.equal(s.gateOpen[1], 1)
  assert.equal(s.lineOfSight(vent, p), true)
})
test('attacking from cover and moving on prioritises a new hideout', () => {
  const s = game('ghost', defaultLayout())
  s.action('KeyE')
  advance(s, 5.76)
  s.action('Space')
  s.action('KeyQ')
  assert.equal(s.byId.get(s.hidden).kind, 'vent')
  advance(s, 1.61)
  s.action('KeyQ')
  assert.equal(s.byId.get(s.hidden).kind, 'doll')
})
test('a hidden actor gives one directional sound cue before leaping', () => {
  const sounds = []
  const s = game('visitor', defaultLayout(), (e, data) => {
    if (e === 'rustle') sounds.push(data)
  })
  s.action('KeyF')
  s.heldKeys.add('KeyW')
  advance(s, 0.64)
  s.heldKeys.clear()
  advance(s, 2)
  assert.equal(sounds.length, 1)
  assert.ok(sounds[0].relative < 5 && sounds[0].pan < 0)
  assert.equal(s.hunter.phase, 0)
})
