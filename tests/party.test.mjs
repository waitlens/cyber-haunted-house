import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGame, update } from '../src/game.js'
import { snapshot } from '../src/recording.js'
import { defaultLayout, distance, END, point, pointBlocked, START, zone } from '../src/level.js'
import { validLayout } from '../src/route.js'
import { modes, faintTime, freezeTime, photoGoal } from '../src/modes/catalog.js'
import { startle } from '../src/modes/frights.js'
import { moment } from '../src/modes/moments.js'
import { team } from '../src/modes/shared.js'
import { playParty, commandsFor, ghostPlay } from './party-input.mjs'
import { crowdedLayout } from './layout-case.mjs'

const play = (mode, role, options = {}) =>
  createGame({ mode, role, layout: defaultLayout(), seed: 407, ...options })
const tap = (...codes) => codes.map((code) => ({ type: 'tap', code }))
const press = (s, ...codes) => update(s, tap(...codes), 0)
const run = (s, seconds) => update(s, [], seconds)
const camera = {
  position: { x: 0, y: 1.6, z: 0 },
  rotation: { x: 0, y: 0, z: 0 },
  fov: 71,
  aspect: 16 / 9,
}
const read = (s) => snapshot(s.finished ? 'finished' : 'playing', s, { frame: s.ticks / 2, camera })

// The same driver also runs against Playwright. This path never uses WebGL,
// DOM globals, storage or clock time. Tests can inspect the state afterwards.
function complete(s, observe = () => {}) {
  const held = new Set()
  const phases = new Set()
  for (let frame = 0; frame < 30 * 110 && !s.finished; frame++) {
    const g = read(s)
    phases.add(g.phase)
    observe(g)
    update(s, commandsFor(playParty(g), held), 1 / 30)
    s.outbox.length = 0
  }
  assert.ok(s.finished, 'no result in ' + s.gameMode + ' as ' + s.mode)
  assert.ok(s.round.result.won)
  assert.ok(phases.has('result'))
  return phases
}

test('fixed ticks and commands reproduce a run across unequal rendering schedules', () => {
  for (const mode of Object.keys(modes)) {
    const a = play(mode, 'visitor'),
      b = play(mode, 'visitor')
    const actions = [
      [
        { type: 'down', code: 'KeyW' },
        { type: 'look', dx: 0.078, dy: 0.04 },
      ],
      tap('KeyE'),
      tap('KeyF'),
      tap('KeyR'),
      [{ type: 'clear' }],
      [],
      tap('Space'),
      [],
      [],
    ]
    for (const commands of actions) {
      assert.equal(update(a, commands, 1), a)
      update(b, commands, 0)
      for (let n = 0; n < 24; n++) run(b, 1 / 24)
    }
    assert.equal(b.ticks, actions.length * 60)
    assert.deepEqual(read(a), read(b))
    assert.deepEqual(a.outbox, b.outbox)
  }
})

test('fresh dev snapshots are deeply frozen with no aliases into live rule state', () => {
  function visit(data) {
    if (data === null || typeof data !== 'object') return
    assert.ok(Object.isFrozen(data))
    Object.values(data).forEach(visit)
  }
  for (const mode of Object.keys(modes)) {
    for (const role of ['visitor', 'ghost']) {
      const s = play(mode, role)
      run(s, 3)
      const a = read(s)
      visit(a)
      const before = JSON.stringify(a)
      assert.equal(a.role, role)
      assert.equal(a.mode, mode)
      assert.equal(a.visitors.length, 3)
      assert.equal(s.guests.length, role === 'visitor' ? 2 : 3)
      assert.notEqual(a.visitor, read(s).visitor)
      assert.throws(() => {
        a.visitor.fear = 7
      }, TypeError)
      assert.throws(() => {
        a.highlights.push({})
      }, TypeError)
      assert.ok(!Object.isFrozen(s.round.items))
      assert.ok(!Object.isFrozen(s.player))
      assert.ok(!Object.isFrozen(s.guests[0]))
      assert.ok(!Object.isFrozen(s.layout))
      run(s, 1)
      assert.equal(before, JSON.stringify(a))
      assert.ok(read(s).ticks > a.ticks)
    }
  }
})

test('legacy plans and a house with no props retain all six party roles and connected quest spots', () => {
  const old = JSON.parse(readFileSync(new URL('./fixtures/layout-v1.json', import.meta.url)))
  const minimal = { ...defaultLayout(), guestCount: 2, props: [], waypoints: [] }
  for (const layout of [old, minimal]) {
    assert.ok(validLayout(layout))
    const before = structuredClone(layout)
    for (const mode of Object.keys(modes)) {
      for (const role of ['ghost', 'visitor']) {
        const s = play(mode, role, { layout })
        assert.equal(team(s).length, 3)
        for (const i of s.round.items) {
          assert.ok(!pointBlocked(i, s.nav.blocks))
          assert.ok(s.nav.find(START, i))
          assert.equal(i.room, zone(i))
        }
        run(s, 2)
      }
    }
    assert.deepEqual(layout, before)
  }
  const s = play('ritual', 'ghost', { layout: minimal })
  complete(s)
})

for (const role of ['visitor', 'ghost']) {
  test('ritual as ' + role + ' needs three relics, an ordered offering and a completed farewell', () => {
    const s = play('ritual', role)
    const signals = new Map(),
      owners = new Set()
    const phases = complete(s, (g) => {
      assert.equal(g.remaining, null)
      if (g.phase === 'seek' && g.puzzle.accepted)
        signals.set(g.signal.room, [g.signal.knocks, g.signal.mark])
      for (const i of g.items) if (typeof i.holder === 'number') owners.add(i.holder)
    })
    assert.deepEqual([...phases], ['seek', 'offer', 'ceremony', 'result'])
    assert.deepEqual(
      [...signals],
      [
        ['西廊', [1, 1]],
        ['纸人房', [2, 4]],
        ['录像室', [3, 2]],
        ['回魂堂', [4, 3]],
      ]
    )
    assert.ok(owners.size >= 2)
    const g = read(s)
    assert.equal(g.result.winner, 'all')
    assert.deepEqual(g.puzzle.offerings, ['photo', 'letter', 'thread', 'lantern'])
    assert.equal(g.puzzle.memories.length, 3)
    assert.equal(g.puzzle.ceremony, 7.5)
    assert.ok(g.items.every((i) => i.holder === 'altar'))
    assert.ok(g.visitors.every((v) => !v.fainted && !v.fear))
    assert.ok(g.highlights.every((e) => e.kind === 'signal'))
  })
}

test('a wrong knock can misdirect the team, then a correction works even with repeated keys', () => {
  const s = play('ritual', 'ghost')
  press(s, 'Digit6', 'Digit1')
  run(s, 2)
  assert.ok(s.round.puzzle.waiting)
  assert.equal(s.round.puzzle.mistakes, 1)
  assert.equal(s.round.puzzle.step, 0)
  assert.ok(s.guests.some((g) => distance(g, START) > 2))
  for (let n = 0; n < 10; n++) update(s, tap('Digit5', 'Digit1'), 0.1)
  assert.ok(s.round.puzzle.accepted || s.round.puzzle.step > 0)
  run(s, 5)
  assert.equal(s.round.puzzle.step, 1)
  assert.equal(s.round.items[0].holder, 1)
  const step = s.round.puzzle.step
  press(s, 'Space', 'KeyG', 'KeyV', 'KeyT', 'Mouse2')
  run(s, 6)
  assert.equal(s.round.puzzle.step, step)
  assert.equal(s.round.attacks, 0)
  assert.equal(s.round.result, null)
  assert.ok(s.guests.every((g) => !g.fear && !g.faint))
})

test('the cooperative visitor cannot skip a step or put an offering in the wrong order', () => {
  const s = play('ritual', 'visitor')
  Object.assign(s.player, point(s.round.items[0]))
  press(s, 'KeyE')
  assert.equal(s.round.items[0].holder, null)
  for (const i of s.round.items) {
    if (i.holder !== null) continue
    const n = s.round.puzzle.step
    Object.assign(s.player, point(i))
    run(s, 4.5)
    if (s.round.puzzle.step === n) press(s, 'KeyE')
  }
  assert.equal(s.round.phase, 'offer')
  press(s, 'Digit3')
  assert.equal(s.round.puzzle.mistakes, 1)
  assert.deepEqual(s.round.puzzle.offerings, [])
  press(s, 'Digit2', 'Digit1', 'Digit4', 'Digit3')
  assert.equal(s.round.phase, 'ceremony')
  run(s, 3)
  assert.equal(s.round.result, null)
  run(s, 6)
  assert.equal(s.round.result.winner, 'all')
})

test('photo visitor can aim and shoot in four different rooms without any repeated freeze shots', () => {
  const s = play('photo', 'visitor')
  const phases = complete(s)
  assert.ok(phases.has('hide') && phases.has('exposed') && phases.has('frozen'))
  const { shots, count } = s.round.photo
  assert.equal(s.round.result.winner, 'visitor')
  assert.equal(count, photoGoal)
  assert.ok(shots.some((q) => q.id === 0))
  assert.ok(shots.every((q, i) => i === 0 || q.time - shots[i - 1].time > freezeTime))
  assert.equal(new Set(shots.map(zone)).size, 4)
})

test('focus accelerates a reveal, a miss costs a shutter cycle, and a frozen ghost scores only once', () => {
  const s = play('photo', 'visitor')
  const p = s.round.photo,
    gh = s.round.spirit
  const face = () => {
    const yaw = Math.atan2(s.player.x - gh.x, s.player.z - gh.z)
    const pitch = Math.atan2(1.21 - s.player.y, distance(s.player, gh))
    update(s, [{ type: 'look', dx: s.player.yaw - yaw, dy: s.player.pitch - pitch }], 0)
  }
  press(s, 'Space')
  assert.ok(p.shutter > 0)
  assert.equal(p.count, 0)
  face()
  update(s, [{ type: 'down', code: 'Mouse2' }], 0.71)
  assert.ok(p.visible && p.exposed)
  press(s, 'Mouse0')
  assert.equal(p.count, 0)
  run(s, 0.23)
  face()
  press(s, 'Mouse0')
  assert.equal(p.count, 1)
  const at = point(gh)
  for (let i = 0; i < 20; i++) update(s, tap('Space'), 0.1)
  assert.equal(p.count, 1)
  assert.deepEqual(point(gh), at)
  run(s, 0.5)
  assert.equal(p.freeze, 0)
  assert.ok(!gh.visible)
  assert.notEqual(zone(gh), zone(at))
})

test('attacking as a concealed ghost exposes it to the cameras and freeze blocks commands and motion', () => {
  const s = play('photo', 'ghost', { ghostType: 'paper' })
  press(s, 'KeyE')
  assert.ok(s.hidden)
  run(s, 2.7)
  press(s, 'Space')
  assert.ok(!s.hidden && s.round.photo.exposed > 0)
  press(s, 'KeyE', 'KeyQ', 'KeyF', 'KeyX', 'KeyR')
  assert.ok(!s.hidden && !s.phase && !s.possession && !s.disguised)
  for (let i = 0; i < 240 && !s.round.photo.freeze; i++) run(s, 1 / 60)
  const p = s.round.photo
  assert.equal(p.count, 1)
  assert.equal(p.freeze, freezeTime)
  const before = { ...s.player }
  update(
    s,
    [
      { type: 'down', code: 'KeyW' },
      { type: 'look', dx: 0.83, dy: -0.4 },
      ...tap('Space', 'KeyR', 'KeyC', 'KeyQ'),
    ],
    1.7
  )
  assert.deepEqual(s.player, before)
  assert.equal(p.count, 1)
  assert.ok(!s.hidden && !s.disguised)
  update(s, [{ type: 'clear' }], 0.75)
  assert.ok(p.shield > 2.9)
  assert.ok(s.round.rescues)
  assert.ok(s.highlights.some((h) => h.kind === 'faint'))
})

test('AI searches, takes photos independently and never eliminates a human visitor', () => {
  const s = play('photo', 'visitor')
  run(s, 60)
  assert.ok(s.round.photo.shots.some((a) => a.id > 0))
  assert.ok(s.round.photo.count < photoGoal)
  assert.equal(team(s).length, 3)
  assert.ok(team(s).every((g) => g.state !== 'leave'))
  assert.ok(s.round.rescues > 0)
  run(s, 32)
  assert.equal(s.round.result.winner, 'ghost')
  assert.equal(s.round.remaining, 0)
  assert.ok(s.finished)
})

test('mischief visitor can recover a stolen offering and reach the exit under the full AI routine', () => {
  const s = play('mischief', 'visitor')
  let stolen, hidden
  const phases = complete(s, (g) => {
    if (g.items.some((i) => i.holder === 'ghost')) stolen = true
    if (g.items.some((i) => i.hidden && i.holder === null)) hidden = true
  })
  assert.ok(stolen && hidden)
  assert.ok(phases.has('escape'))
  const t = s.round.trick
  assert.ok(t.locks && t.steals && t.outages && t.stashes && t.lures)
  assert.ok(s.round.rescues)
  assert.ok(s.round.items.every((i) => typeof i.holder === 'number'))
  assert.ok(distance(s.player, END) < 2.04)
  assert.equal(s.round.result.winner, 'visitor')
})

test('mischief needs both requirements, and opening the door remains an explicit visitor action', () => {
  const s = play('mischief', 'visitor')
  Object.assign(s.player, END)
  run(s, 0.05)
  press(s, 'KeyE')
  assert.equal(s.round.result, null)
  for (const i of s.round.items) i.holder = 0
  s.round.phase = 'escape'
  run(s, 0.5)
  assert.equal(s.round.result, null)
  press(s, 'KeyE')
  assert.equal(s.round.result.winner, 'visitor')
  const first = { ...s.round.result }
  run(s, 100)
  assert.deepEqual(s.round.result, first)
})

test('human thief can take from floor or pockets, carry through concealment, and stash only in reachable space', () => {
  const s = play('mischief', 'ghost')
  const [key, cake] = s.round.items
  press(s, 'KeyH')
  assert.equal(key.holder, 'ghost')
  press(s, 'KeyQ')
  run(s, 0.75)
  assert.ok(s.hidden)
  assert.equal(distance(key, s.player), 0)
  press(s, 'KeyH')
  assert.equal(key.holder, null)
  assert.ok(key.hidden && s.nav.find(START, key))
  press(s, 'KeyH')
  assert.equal(s.round.trick.steals, 1)
  const fresh = play('mischief', 'ghost')
  const item = fresh.round.items.find((i) => i.id === cake.id)
  item.holder = 1
  Object.assign(fresh.player, { ...point(fresh.guests[0]), z: fresh.guests[0].z - 0.71 })
  run(fresh, 0.02)
  press(fresh, 'KeyH')
  assert.equal(item.holder, 'ghost')
  assert.ok(fresh.highlights.some((m) => m.kind === 'steal'))
  run(fresh, 6.05)
  assert.ok(item.hidden && item.holder === null)
  assert.ok(fresh.nav.find(START, item))
})

test('mischief lures a specific AI, and locked doors and lamp outages expire', () => {
  const s = play('mischief', 'ghost')
  press(s, 'Digit7')
  assert.equal(s.guests.filter((g) => g.bait?.kind === 'footsteps').length, 1)
  assert.equal(s.round.trick.lures, 1)
  press(s, 'KeyF')
  assert.equal(s.possession.kind, 'lamp')
  press(s, 'Space', 'KeyF')
  assert.ok(s.rooms.some((r) => r.off > 0))
  const door = s.hosts.find((h) => h.kind === 'door')
  Object.assign(s.player, point(door))
  run(s, 0.05)
  for (let i = 0; i < 24 && s.chosenHost?.kind !== 'door'; i++) press(s, 'BracketRight')
  press(s, 'KeyF')
  assert.equal(s.possession.kind, 'door')
  press(s, 'KeyR', 'KeyF')
  assert.ok(s.gateTimers.some((t) => t.lock > 0))
  run(s, 7)
  assert.ok(s.rooms.every((r) => !r.off))
  assert.ok(s.gateTimers.every((t) => !t.lock))
  assert.equal(s.round.trick.locks, 1)
  assert.equal(s.round.trick.outages, 1)
})

for (const mode of ['photo', 'mischief']) {
  test(mode + ' AI visitors can win at full duration, while expiry scores for the ghost', () => {
    const s = play(mode, 'ghost')
    run(s, 100)
    assert.ok(s.finished)
    assert.equal(s.round.result.winner, 'visitor')
    assert.ok(!s.round.result.won)
    assert.ok(s.round.remaining > 0)
    assert.equal(team(s).length, 3)
    const short = play(mode, 'ghost', { duration: 6 })
    run(short, 5.99)
    assert.equal(short.round.result, null)
    run(short, 2)
    assert.equal(short.round.result.winner, 'ghost')
    assert.ok(short.round.result.won && short.finished)
    assert.equal(short.round.remaining, 0)
  })
}

test('fainted people can be helped by E or AI, otherwise get up on their own with brief protection', () => {
  const s = play('mischief', 'visitor')
  const friend = s.guests[0]
  const fall = (g) => startle(s, g, s.player, 2, 'jump')
  assert.ok(fall(friend))
  assert.equal(friend.faint, faintTime)
  assert.ok(friend.cry && s.speech.text === friend.cry)
  press(s, 'KeyE')
  assert.equal(friend.faint, 0)
  assert.equal(s.player.helped, 1)
  assert.ok(!fall(friend))
  assert.ok(fall(s.player))
  const here = point(s.player)
  update(s, [{ type: 'down', code: 'KeyW' }, ...tap('KeyF', 'KeyE')], 0.41)
  assert.deepEqual(point(s.player), here)
  assert.ok(s.lamp)
  update(s, [{ type: 'clear' }], 1)
  assert.equal(s.player.faint, 0)
  assert.equal(s.round.rescues, 2)
  run(s, 3.5)
  for (const g of team(s)) assert.ok(fall(g))
  run(s, 4.9)
  assert.ok(team(s).every((g) => g.faint > 0))
  run(s, 0.12)
  assert.ok(team(s).every((g) => !g.faint && g.immune && g.state !== 'leave'))
  assert.equal(s.round.result, null)
})

test('the reel selects up to three different highlights, preferring a faint over the same scare', () => {
  const s = play('mischief', 'ghost')
  for (let i = 0; i < 6; i++) {
    s.time = i * 2
    moment(s, s.guests[i % 3], i === 0 ? '柜门突然弹开' : '突然现身', '哎呀', 'scare', 3)
  }
  moment(s, s.guests[1], '一转身东西没了', '我的魂先坐下了', 'faint', 9)
  assert.equal(s.highlights.length, 3)
  assert.ok(s.highlights.some((h) => h.kind === 'faint'))
  assert.ok(s.highlights.some((h) => h.reason === '柜门突然弹开'))
  assert.ok(s.highlights.every((h, i, l) => !i || l[i - 1].time < h.time))
})

test('full-length ghost games are winnable with movement, cover, theft and distractions', () => {
  for (const mode of ['photo', 'mischief']) {
    const s = play(mode, 'ghost', { ghostType: mode === 'photo' ? 'paper' : 'crawler' })
    const dt = mode === 'photo' ? 0.1 : 0.5
    while (!s.finished && s.time < 95) {
      update(s, commandsFor(ghostPlay(read(s)), new Set()), dt)
      assert.deepEqual(
        s.guests.map((g) => g.id),
        [1, 2, 3]
      )
    }
    assert.ok(s.finished && s.round.result.won)
    assert.equal(s.round.result.winner, 'ghost')
    assert.ok(Math.abs(s.round.result.time - modes[mode].duration) < 0.02)
    if (s.round.trick) assert.ok(s.round.trick.stashes >= 2 && s.round.trick.lures)
    if (s.round.photo) assert.ok(s.round.photo.count > 0 && s.round.photo.count < 4)
    assert.ok(s.round.rescues)
  }
})

test('the game rejects invalid time deltas and ignores input after the last tick', () => {
  const s = play('photo', 'visitor', { duration: 5 })
  for (const dt of [-0.01, NaN, Infinity]) assert.throws(() => update(s, [], dt), RangeError)
  assert.equal(s.ticks, 0)
  run(s, 7)
  assert.ok(s.finished)
  const last = read(s)
  update(s, [{ type: 'down', code: 'KeyW' }], 10)
  assert.deepEqual(read(s), last)
  assert.equal(s.heldKeys.size, 0)
})

test('correcting a knock redirects the original sign and past rooms stay fixed when relics move', () => {
  const s = play('ritual', 'ghost')
  const r = s.round
  const origin = point(r.items[0])
  press(s, 'Digit6', 'Digit1')
  run(s, 1.3)
  assert.equal(zone(r.signal.source), '纸人房')
  assert.equal(r.puzzle.mistakes, 1)
  press(s, 'Digit5')
  assert.equal(zone(r.signal.source), '西廊')
  assert.equal(r.signal.source.kind, 'projector')
  assert.ok(r.signal.source.propId)
  run(s, 6)
  assert.equal(r.puzzle.step, 1)
  press(s, 'Digit6', 'Digit4')
  run(s, 2)
  assert.ok(distance(r.items[0], origin) > 1)
  press(s, 'Digit5')
  assert.deepEqual(point(s.soundSource), origin)
  assert.equal(zone(r.signal.source), '西廊')
})

test('an armed trap that fires after hiding exposes the ghost when somebody reacts', () => {
  const s = play('photo', 'ghost')
  press(s, 'KeyE')
  assert.ok(s.hidden)
  const fixture = s.traps.find((p) => p.kind === 'strobe')
  fixture.active = 1
  Object.assign(s.guests[0], point(fixture))
  run(s, 1 / 60)
  assert.ok(s.guests[0].fear > 0)
  assert.ok(s.round.photo.visible && s.round.photo.exposed > 2)
  assert.ok(!s.hidden && !s.round.photo.shield)
})

for (const [seed, mode, role, ghostType] of [
  [13, 'ritual', 'ghost', 'crawler'], // shoulder-width gap between carts
  [54, 'photo', 'visitor', 'paper'], // hiding exit beside an isolated grid cell
  [76, 'ritual', 'ghost', 'longhair'], // corner occupied by a listening visitor
  [89, 'ritual', 'ghost', 'paper'], // two people stopped on the approach to the TV
]) {
  test('crowded layout ' + seed + ' remains playable as ' + mode + ' ' + role, () => {
    const s = play(mode, role, { layout: crowdedLayout(seed), seed, ghostType })
    complete(s)
    assert.ok(s.time < 70)
  })
}
