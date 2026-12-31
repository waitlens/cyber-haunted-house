import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { Recordings } from '../src/render/recordings.js'
import { Session } from '../src/simulation.js'
import { ghosts, noises } from '../src/cast.js'
import {
  defaultLayout,
  diffAngle,
  distance,
  END,
  gates,
  onPlan,
  point,
  pointBlocked,
  START,
  toYaw,
  zone,
  zones,
} from '../src/level.js'
import { clearance, validLayout } from '../src/route.js'
import { phaseTarget } from '../src/movement.js'
import { directionTo } from '../src/possession.js'
import { manifest } from '../src/haunting.js'
import { snapshot } from '../src/recording.js'

function room(type = 'longhair', role = 'ghost', layout = defaultLayout(), seed = 407) {
  const events = []
  const s = new Session(role, layout, (name, detail) => events.push({ name, detail }), {
    ghostType: type,
    seed,
  })
  s.events = events
  return s
}
function tick(s, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) s.tick(1 / 60)
}

test('a remote feed updates the offscreen party and restores the room camera’s visibility', () => {
  const game = room()
  const camera = new PerspectiveCamera()
  const feed = Object.create(Recordings.prototype)
  feed.surveillance = camera
  feed.mat = { uniforms: { reflections: { value: 1 } } }
  const group = [{ visible: false }, { visible: true }, { visible: false }]
  game.guests[2].state = 'leave'
  const posed = []
  const actors = {
    group,
    poseGuest(s, i, d) {
      assert.equal(s, game)
      assert.equal(d, distance(camera.position, game.guests[i]))
      posed.push(i)
    },
    surveillance() {},
  }
  const seen = () => group.map((obj) => obj.visible)
  const renderer = {
    setRenderTarget() {},
    render() {
      assert.deepEqual(seen(), [true, true, false])
      assert.deepEqual(posed, [0])
    },
  }
  feed.drawSecurity(renderer, game, { cull() {} }, actors)
  assert.deepEqual(seen(), [false, true, false])
  assert.equal(feed.mat.uniforms.reflections.value, 1)
})
function hold(s, code, seconds) {
  s.heldKeys.add(code)
  tick(s, seconds)
  s.heldKeys.delete(code)
}
function via(s, target) {
  s.player.yaw = toYaw(s.player, target)
  s.player.pitch = Math.atan2(target.y - s.player.y, distance(s.player, target))
  s.refresh()
  for (let i = 0; i < s.candidates.length && s.chosenHost?.id !== target.id; i++) s.action('BracketRight')
  assert.equal(s.chosenHost?.id, target.id)
  s.action('KeyF')
  assert.equal(s.possession?.id, target.id)
  return s.possession
}
const approx = (x, y, eps = 0.001) => assert.ok(Math.abs(x - y) < eps, `${x} did not approach ${y}`)

test('X crosses both closed panels and sealed walls, limits duration and never strands a body outside', () => {
  const s = room()
  const p = s.player
  p.yaw = 0
  const gate = phaseTarget(s)
  assert.ok(gate.barrier && gate.z < 10)
  assert.equal(s.gateOpen[1], 0)
  s.action('KeyX')
  const flight = s.phase
  s.action('KeyQ')
  s.action('KeyC')
  s.action('KeyF')
  assert.equal(s.phase, flight)
  assert.ok(!s.hidden && !s.possession && s.surface === 'floor')
  tick(s, 1)
  assert.equal(s.phase, null)
  assert.ok(p.z < 10 && !pointBlocked(p, s.walkBlocks))
  s.action('KeyX')
  assert.equal(s.phase, null)
  tick(s, 5)
  assert.equal(s.cooldowns.phase, 0)

  const across = room('paper')
  across.player.yaw = -Math.PI / 2
  across.action('KeyX')
  assert.ok(across.phase.to.x > 14 && across.phase.to.barrier)
  tick(across, 0.5)
  assert.ok(!onPlan(across.player))
  tick(across, 0.5)
  assert.ok(onPlan(across.player) && across.nav.find(across.player, END))
  const edge = room()
  edge.player.yaw = Math.PI / 2
  edge.action('KeyX')
  assert.equal(edge.phase, null)
  assert.equal(edge.cooldowns.phase, 0)
})

test('C attaches to real walls, W climbs, inverted controls track the lens, landing clears furniture', () => {
  const times = []
  for (const type of Object.keys(ghosts)) {
    const s = room(type)
    const p = s.player
    s.action('KeyC')
    tick(s, 0.59)
    assert.equal(s.surface, 'wall')
    approx(Math.abs(p.roll), Math.PI / 2, 0.006)
    const anchored = point(p)
    hold(s, 'KeyA', 0.19)
    assert.ok(distance(anchored, p) > 0.1)
    const start = s.time
    s.heldKeys.add('KeyW')
    while (s.surface === 'wall' && s.time < 3) s.tick(1 / 60)
    s.heldKeys.clear()
    times.push(s.time - start)
    assert.equal(s.surface, 'ceiling')
    tick(s, 0.87)
    approx(Math.abs(p.roll), Math.PI)
    const yaw = p.yaw
    s.look(0.25, 0)
    approx(p.yaw - yaw, 0.25)
    // Drop directly over a wardrobe. The landing search must find free floor.
    Object.assign(p, point(s.byId.get(2)))
    assert.ok(pointBlocked(p, s.walkBlocks))
    s.action('KeyC')
    tick(s, 0.89)
    assert.equal(s.surface, 'floor')
    assert.ok(!pointBlocked(p, s.walkBlocks))
    approx(p.y, ghosts[type].height)
    approx(p.roll, 0)
  }
  assert.ok(times[2] < 0.72 * times[0])
  const s = room()
  s.action('KeyC')
  s.player.yaw = 0
  s.action('KeyX')
  assert.ok(s.phase && !s.wall)
  tick(s, 1.4)
  assert.equal(s.surface, 'floor')
  approx(s.player.roll, 0)
})

test('mobile hosts walk independently, can turn their heads, and release restores the lens and layout', () => {
  const s = room('paper')
  const original = structuredClone(s.layout)
  Object.assign(s.player, { x: 0, z: 5 })
  for (const kind of ['doll', 'puppet']) {
    const host = via(
      s,
      s.hosts.find((h) => h.kind === kind)
    )
    const body = { ...s.player }
    const start = point(host)
    const yaw = s.eye.yaw
    s.look(0.22, 0.05)
    assert.notEqual(s.eye.yaw, yaw)
    hold(s, 'KeyW', 0.49)
    assert.ok(distance(host, start) > 0.44 && !pointBlocked(host, host.blocks, 0.219))
    assert.ok(distance(host, s.eye) < 2.3)
    s.action('Space')
    assert.ok(host.pulse > 0)
    tick(s, 2.4)
    s.action('KeyE')
    assert.equal(host.last, '纸响')
    s.action('KeyF')
    assert.equal(s.possession, null)
    assert.deepEqual(s.eye, body)
    assert.deepEqual(s.layout, original)
  }
})

test('door slam and lock have independent timers, release on opening, and cannot trap a crossing guest', () => {
  const s = room()
  const host = via(
    s,
    s.hosts.find((h) => h.kind === 'door')
  )
  const i = host.index
  assert.ok(!gates[i].end)
  assert.ok(!s.hosts.some((h) => h.kind === 'door' && gates[h.index].end))
  s.action('KeyE')
  tick(s, 0.45)
  assert.equal(s.gateOpen[i], 1)
  s.action('Space')
  tick(s, 0.15)
  assert.equal(s.gateOpen[i], 0)
  s.action('KeyR')
  assert.ok(s.gateTimers[i].lock > 3)
  s.action('KeyE')
  tick(s, 0.48)
  assert.equal(s.gateTimers[i].lock, 0)
  assert.equal(s.gateOpen[i], 1)
  s.action('KeyR')
  assert.equal(s.gateTimers[i].lock, 0, 'a cancelled lock still has to cool down')
  Object.assign(s.visitor, point(gates[i]), { state: 'wait', timer: 1 })
  s.gateTimers[i].lock = 2.8
  tick(s, 0.3)
  assert.equal(s.gateOpen[i], 1)
  assert.ok(!pointBlocked(s.visitor, s.panels))
  s.action('KeyF')
  tick(s, 4)
  assert.equal(s.gateTimers[i].lock, 0)
})

test('lamps affect only their room and both the mirror and the television can be driven on demand', () => {
  const s = room()
  const h = via(
    s,
    s.hosts.find((q) => q.id === 'lamp-0')
  )
  s.action('Space')
  assert.equal(s.rooms[h.room].off, 6)
  assert.equal(s.rooms.filter((r) => r.off).length, 1)
  assert.ok(s.guests.every((g) => g.fear > 0))
  tick(s, 2.78)
  s.action('KeyE')
  assert.ok(s.rooms[h.room].flicker > 0)
  assert.equal(s.rooms.filter((r) => r.flicker).length, 1)
  s.action('KeyF')
  tick(s, 4)
  assert.equal(s.rooms[h.room].flicker, 0)
  for (const kind of ['tv', 'projector']) {
    const target = via(
      s,
      s.hosts.find((q) => q.kind === kind)
    )
    assert.ok(distance(s.eye, target) > 0.59)
    approx(diffAngle(s.eye.yaw, toYaw(s.eye, target)), 0)
    s.action('KeyE')
    assert.equal(target.prop.active, 0)
    s.action('Mouse0')
    assert.ok(target.prop.active > 1)
    assert.ok(s.events.some((e) => e.name === kind))
    s.action('KeyF')
    assert.ok(target.prop.cool > 0 && target.prop.active > 0)
  }
})

test('four spatial sound lures have independent cooldowns and moving footsteps', () => {
  for (const cue of noises) {
    const s = room()
    s.action('Digit' + cue.key)
    const source = s.soundSource
    assert.equal(source.kind, cue.id)
    if (cue.id === 'knock') assert.ok(Math.abs(source.x) > 1.67)
    if (cue.id === 'footsteps') {
      assert.equal(s.echoes.length, 6)
      assert.ok(distance(s.echoes[0].source, s.echoes[5].source) > 2.9)
    }
    assert.equal(s.cooldowns[cue.id], cue.cooldown)
    assert.ok(s.guests.every((g) => g.fear > 0 && ['search', 'turn'].includes(g.state)))
    if (cue.id !== 'whisper') {
      assert.equal(s.guests.filter((g) => g.state === 'search').length, 1)
      assert.ok(s.speech)
    }
    tick(s, 0.25)
    s.action('Mouse2')
    assert.equal(s.soundSource, source)
    assert.ok(s.cooldowns[cue.id] < cue.cooldown)
    assert.ok(s.visitor.heart > 76)
    tick(s, cue.cooldown)
    assert.ok(!s.soundSource && s.cooldowns[cue.id] === 0)
    assert.ok(s.events.some((e) => e.name === (cue.id === 'footsteps' ? 'step' : cue.id)))
  }
})

test('a scare at the same range escalates from freezing to screaming with previous fear', () => {
  const jump = (fear) => {
    const s = room()
    s.player.z = 17.6
    s.visitor.fear = fear
    s.action('Space')
    return s.visitor
  }
  assert.equal(jump(0).state, 'freeze')
  assert.equal(jump(0.48).state, 'scream')
  assert.ok(jump(0.89).reactionTime > jump(0.48).reactionTime)
})

test('a behind appearance stays invisible until the visitor turns. The light-edge appearance requires a torch', () => {
  const s = room('longhair', 'visitor')
  s.player.z = 16.95
  s.hunter.nextAt = 10
  assert.ok(manifest(s, true))
  const a = s.apparition
  tick(s, 0.3)
  assert.equal(a.visible, false)
  s.look(Math.PI / 2, 0)
  tick(s, 0.24)
  assert.ok(!a.visible && !a.seen)
  s.player.yaw = toYaw(s.player, a)
  s.player.pitch = 1.36
  tick(s, 0.08)
  assert.ok(!a.visible && !a.seen)
  s.player.pitch = -0.05
  tick(s, 0.08)
  assert.ok(a.seen && a.visible && s.fear > 0.2)
  tick(s, 1.42)
  assert.equal(s.apparition, null)
  s.action('KeyF')
  assert.equal(manifest(s, false), false)
  s.action('Mouse2')
  assert.ok(manifest(s, false))
  approx(Math.abs(diffAngle(toYaw(s.player, s.apparition), s.player.yaw)), 0.24)
  tick(s, 0.08)
  assert.ok(s.apparition.visible && s.apparition.seen)
  s.action('KeyF')
  tick(s, 0.08)
  assert.equal(s.apparition.visible, false)
})

test('R skills snare, deceive and sprint, with distinct poses, audible cues and cooldowns', () => {
  for (const [type, ghost] of Object.entries(ghosts)) {
    const s = room(type)
    s.player.z = 18.47
    s.action('KeyR')
    assert.equal(s.cooldowns.special, ghost.cooldown)
    assert.ok(s.events.some((e) => e.name === ghost.sound))
    if (type === 'longhair') {
      assert.equal(s.hair.id, 1)
      assert.equal(s.visitor.state, 'freeze')
      assert.equal(s.visitor.immune, 0)
      s.action('Space')
      assert.equal(s.visitor.state, 'scream')
    } else if (type === 'paper') {
      const body = point(s.player)
      hold(s, 'KeyW', 0.57)
      assert.ok(s.disguised && s.guests.some((g) => g.fooled))
      assert.deepEqual(point(s.player), body)
      s.action('Space')
      assert.ok(!s.disguised && !s.guests.some((g) => g.fooled))
      assert.equal(s.visitor.state, 'scream')
    } else {
      const restored = room(type)
      assert.ok(s.guests.some((g) => g.fear > 0.25))
      hold(s, 'KeyW', 0.28)
      hold(restored, 'KeyW', 0.28)
      assert.ok(s.frenzy > 3 && s.speed > restored.speed * 1.4)
    }
    tick(s, ghost.cooldown)
    assert.ok(!s.frenzy && !s.hair && !s.cooldowns.special)
  }
})

test('optional layout fields validate both companion positions while accepting original v1 data', () => {
  const old = defaultLayout()
  assert.ok(validLayout(old))
  const s = room('paper', 'ghost', { ...old, guestCount: 2, spawns: [{ x: 0, z: 17 }] })
  assert.equal(s.guests.length, 2)
  assert.deepEqual(point(s.guests[1]), { x: 0, z: 17 })
  const custom = { ...old, ghostType: 'crawler', guestCount: 3, spawns: [null, { x: 31, z: 12.8 }] }
  assert.ok(validLayout(custom))
  const three = new Session('ghost', custom)
  assert.equal(three.ghostType, 'crawler')
  tick(three, 0.35)
  assert.ok(three.guests[2].separated)
  for (const extra of [
    { ghostType: 'unknown' },
    { ghostType: 'constructor' },
    { guestCount: 5 },
    { spawns: [null, null, null] },
    { spawns: [START] },
    { spawns: [{ x: 0, z: 10 }] },
    { spawns: [{ x: -1.21, z: 15.4 }] },
    {
      spawns: [
        { x: 0, z: 3 },
        { x: 0, z: 3.11 },
      ],
    },
  ])
    assert.equal(validLayout({ ...old, ...extra }), false)
})

test('a fractional clearance after a detour near the corner of a wardrobe rejoins the walkable grid', () => {
  const item = { x: 15.921437887474895, z: 20.343921040184796, kind: 'locker', turn: 1, id: 115 }
  const layout = {
    version: 1,
    props: [item],
    waypoints: [
      { x: 15, z: 21.25 },
      { x: 17, z: 21.25 },
    ],
  }
  const s = room('longhair', 'ghost', layout)
  const g = s.visitor
  Object.assign(g, {
    x: 16.0979926190744,
    z: 21.246692639603268,
    state: 'walk',
    timer: 0,
    next: s.route.points.findIndex((p) => p.x === 17 && p.z === 21.25),
  })
  g.d = s.route.stops[g.next] - 0.9
  assert.ok(pointBlocked(g, s.nav.blocks, clearance) && !pointBlocked(g, s.nav.blocks))
  const start = g.d
  tick(s, 3.9)
  assert.ok(g.d > start + 0.8 && !pointBlocked(g, s.nav.blocks))
})

test('individual paths survive backtracking, investigation, hiding and repeated scares without clipping', () => {
  const seen = new Set()
  let separated = false,
    called = false,
    avoided = 0,
    samples = 0
  for (const seed of [0, 12, 35, 72, 143, 407]) {
    const layout = defaultLayout()
    if (seed === 35) layout.waypoints.splice(3, 0, { x: 0, z: 17 })
    if (seed === 72) {
      layout.props = []
      layout.waypoints = []
    }
    const s = room('longhair', 'ghost', layout, seed)
    let d = 0
    for (let n = 0; n < 30 * 192 && !s.finished; n++) {
      if (n === 12) s.action('Digit5')
      if (n === 120) s.action('Digit1')
      if (n % 313 === 300) s.action('Digit4')
      if (n % 245 === 228) s.action('Digit7')
      if (n % 184 === 0 && n > 0) s.action('KeyV')
      if (n % 495 === 0) for (const gate of s.gateTimers) gate.lock = 2.13
      s.tick(1 / 30)
      called ||= !!s.speech
      for (const g of s.guests) {
        seen.add(g.state)
        if (g.state === 'leave') continue
        separated ||= g.separated
        assert.ok(!pointBlocked(g, s.walkBlocks) && onPlan(g), 'Solid overlap at ' + n + ' in run ' + seed)
        assert.ok(Number.isFinite(g.heart) && g.fear >= 0 && g.fear <= 1)
        for (const q of s.guests)
          if (q.id > g.id && q.state !== 'leave') {
            samples++
            if (distance(g, q) > 0.49) avoided++
          }
      }
      assert.ok(d <= s.visitor.d + 1e-8)
      d = s.visitor.d
    }
    assert.ok(s.finished && s.guests.every((g) => g.state === 'leave'), 'Party stalled in run ' + seed)
  }
  assert.ok(called && separated && avoided / samples > 0.97)
  for (const name of [
    'walk',
    'search',
    'cover',
    'hide',
    'retreat',
    'watch',
    'regroup',
    'freeze',
    'scream',
    'call',
    'leave',
  ])
    assert.ok(seen.has(name), name)
})

test('all AI residents roam, possess, haunt, ambush, and leave the visitor an unobstructed exit', () => {
  for (const type of Object.keys(ghosts)) {
    const s = room(type, 'visitor')
    const actions = new Set()
    const sounds = new Set()
    let signature = false
    const points = []
    let ceiling = false,
      firstToy,
      movedToy = false
    s.heldKeys.add('KeyW')
    for (let n = 0; n < 60 * 60 && !s.finished; n++) {
      if (!s.ending) {
        s.player.yaw = toYaw(s.player, s.route.at(s.progress + 0.716))
        assert.ok(!pointBlocked(s.player, s.walkBlocks))
        if (s.nearExit) s.action('KeyE')
      }
      s.tick(1 / 60)
      actions.add(s.hunter.lastAction)
      if (s.soundSource) sounds.add(s.soundSource.kind)
      const roamer = s.hunter.roam
      if (roamer) {
        if (!roamer.disguised) points.push(point(roamer))
        signature ||= !!(type === 'paper' ? roamer.disguised : type === 'crawler' ? s.frenzy : s.hair)
        ceiling ||= roamer.surface === 'ceiling'
        assert.ok(!pointBlocked(roamer, s.walkBlocks))
        assert.ok(!s.ambush && !s.apparition && !s.possession)
      }
      if (s.possession?.mobile) {
        firstToy ??= point(s.possession)
        movedToy ||= distance(firstToy, s.possession) > 0.32
      }
    }
    assert.ok(s.finished && s.hunter.phase >= 2)
    assert.ok(signature, type + ' used own skill')
    assert.deepEqual(sounds, new Set(noises.map((n) => n.id)))
    assert.ok(points.length > 30 && distance(points[0], points[29]) > 0.24)
    assert.ok(movedToy)
    assert.equal(ceiling, type === 'crawler')
    for (const action of ['roam', 'behind', 'edge', 'lamp', 'puppet', 'sound', 'door'])
      assert.ok(actions.has(action), type + ' ' + action)
  }
})

test('recording snapshots are isolated at every depth and a seeded fixed-step run is reproducible', () => {
  const engine = {
    frame: 0,
    camera: { position: { x: 1, y: 2, z: 3 }, rotation: { x: 0, y: 0, z: 0 }, fov: 71, aspect: 16 / 9 },
  }
  function frozen(object) {
    if (object && typeof object === 'object') {
      assert.ok(Object.isFrozen(object))
      for (const v of Object.values(object)) frozen(v)
    }
  }
  function record(seed) {
    const s = room('paper', 'ghost', defaultLayout(), seed)
    const result = []
    for (let i = 0; i < 514; i++) {
      if (i === 1) s.action('Digit7')
      if (i === 2) s.action('KeyG')
      if (i === 113) s.action('KeyF')
      if (i === 130) s.action('Space')
      if (i === 142) s.action('KeyF')
      if (i === 179) s.action('KeyC')
      if (i === 213) s.action('KeyC')
      if (i === 246) s.action('KeyC')
      if (i === 310) {
        s.player.yaw = 0
        s.action('KeyX')
      }
      s.tick(1 / 42)
      s.tick(1 / 30 - 1 / 42)
      engine.frame = i + 1
      if (i % 17) continue
      const frame = snapshot('playing', s, engine)
      frozen(frame)
      assert.ok(!Object.isFrozen(s.player) && !Object.isFrozen(s.guests[0]) && !Object.isFrozen(s.layout.props))
      assert.notEqual(frame.player, s.player)
      assert.notEqual(frame.visitor, s.visitor)
      assert.throws(() => {
        frame.visitor.fear = 99
      }, TypeError)
      assert.throws(() => {
        frame.layout.waypoints[0].x = 4
      }, TypeError)
      assert.throws(() => frame.route.shift(), TypeError)
      assert.throws(() => {
        frame.cooldowns.traps.tv = 999
      }, TypeError)
      result.push(frame)
    }
    assert.ok(result.some((v) => v.possession?.kind === 'lamp' && v.cooldowns.host))
    assert.ok(result.some((v) => v.ghost.onWall) && result.some((v) => v.ghost.onCeiling))
    assert.ok(result.some((v) => v.ghost.phasing && v.ghost.phase.to))
    assert.ok(result.some((v) => v.apparition))
    return result
  }
  const a = record(407)
  assert.deepEqual(record(407), a)
  assert.notDeepEqual(
    record(181).map((f) => f.visitors),
    a.map((f) => f.visitors)
  )
})

test('the first-person ghost can walk through all six areas in both directions without using a hide or teleport', () => {
  for (const type of Object.keys(ghosts)) {
    const s = room(type)
    s.heldKeys.add('KeyW')
    s.heldKeys.add('ShiftLeft')
    for (const dir of [1, -1]) {
      const areas = new Set()
      for (let i = 0; i < 60 * 24; i++) {
        const p = s.player,
          goal = s.route.at(s.progress + dir * 0.4)
        s.look(diffAngle(p.yaw, toYaw(p, goal)), 0)
        s.tick(1 / 60)
        areas.add(zone(p))
        assert.ok(!pointBlocked(p, s.walkBlocks) && !s.hidden && !s.phase)
        if (dir > 0 ? s.progress > s.route.length - 0.4 : s.progress < 0.4) break
      }
      assert.deepEqual([...areas], dir > 0 ? zones : zones.toReversed())
      assert.ok(distance(s.player, dir > 0 ? END : START) < 0.42)
    }
  }
})

test('Z follows a chosen friend across cameras, powers and props, then goes back to automatic selection', () => {
  const s = room()
  assert.equal(s.tracked, null)
  assert.equal(s.subject, s.visitor)
  s.action('KeyZ')
  s.action('KeyZ')
  const anna = s.guests[1]
  assert.equal(s.subject, anna)
  s.action('KeyR')
  assert.equal(s.hair.id, anna.id)
  assert.equal(s.visitor.state, 'wait')
  s.action('KeyV')
  assert.equal(s.apparition.guest, anna.id)
  s.action('KeyF')
  assert.ok(s.possession)
  assert.equal(s.subject, anna)
  s.action('KeyF')
  s.action('KeyZ')
  const friend = s.guests[2]
  assert.equal(s.subject, friend)
  const target = s.traps.findLast((t) => t.kind === 'tv')
  Object.assign(friend, s.route.at(target.nearest.d))
  assert.ok(distance(s.player, friend) > 13)
  assert.equal(s.remote('tv'), target)
  s.apparition = null
  s.action('KeyG')
  assert.equal(s.apparition, null)
  assert.equal(s.cooldowns.behind, 0)
  s.action('Digit2')
  assert.ok(target.active)
  s.action('KeyZ')
  assert.equal(s.tracked, null)
  assert.equal(s.subject, s.visitor)
  assert.notEqual(s.remote('tv'), target)

  const layout = { ...defaultLayout(), guestCount: 2, spawns: [{ ...END }] }
  const end = room('longhair', 'ghost', layout)
  end.action('KeyZ')
  end.action('KeyZ')
  assert.equal(end.subject.id, 2)
  tick(end, 4)
  assert.equal(end.guests[1].state, 'leave')
  assert.ok(end.guests[1].departing && end.guests[1].y > 0 && end.gateOpen.at(-1) === 1)
  assert.equal(end.tracked, null)
  assert.equal(end.subject, end.visitor)
  tick(end, 3)
  assert.ok(!end.guests[1].departing && end.gateOpen.at(-1) === 0)
})

test('paper decoys leave no lingering fooled flag on warp, and protected guests cannot consume a snare', () => {
  const s = room('paper')
  s.player.z = 18.47
  s.action('KeyR')
  tick(s, 0.34)
  assert.ok(s.guests.some((g) => g.fooled))
  s.action('KeyQ')
  assert.ok(s.hidden && !s.disguised && s.guests.every((g) => !g.fooled))
  const r = room()
  r.visitor.immune = 2
  r.action('KeyR')
  assert.equal(r.cooldowns.special, 0)
  assert.equal(r.hair, null)
})

test('possession follows the last mouse turn and directions stay relative to the rolled camera', () => {
  const s = room()
  const obj = s.hosts.find((h) => h.kind === 'tv')
  assert.notEqual(s.chosenHost, obj)
  const p = s.player
  s.look(diffAngle(p.yaw, toYaw(p, obj)), p.pitch - Math.atan2(obj.y - p.y, distance(p, obj)))
  s.action('KeyF')
  assert.equal(s.possession?.id, obj.id)
  const eye = { x: 0, y: 1.4, z: 0, yaw: 0, pitch: 0, roll: 0 }
  const above = { x: 0, y: 3, z: -0.5 }
  const right = { x: 3, y: 1.4, z: -0.5 }
  assert.equal(directionTo(eye, above), '上方')
  assert.equal(directionTo(eye, right), '右侧')
  eye.roll = Math.PI / 2
  assert.equal(directionTo(eye, above), '右侧')
  assert.equal(directionTo(eye, right), '下方')
  eye.roll = Math.PI
  assert.equal(directionTo(eye, above), '下方')
  assert.equal(directionTo(eye, right), '左侧')
})

test('optional companions use the player’s route, respond to a call and never open the final door for them', () => {
  const layout = { ...defaultLayout(), props: [], guestCount: 3 }
  const s = new Session('visitor', layout, undefined, { seed: 407, withFriends: true })
  assert.deepEqual(
    s.guests.map((g) => g.name),
    ['阿宁', '小路']
  )
  Object.assign(s.hunter, { nextAt: 1e3, nextBeat: 1e3, soundAt: 1e3, doorAt: 1e3 })
  Object.assign(s.player, END)
  s.refresh()
  assert.ok(s.nearExit)
  s.action('KeyR')
  assert.equal(s.speech.id, 0)
  const cool = s.callAt
  s.action('KeyR')
  assert.equal(s.callAt, cool)
  const separated = new Set()
  for (let n = 0; n < 32 * 30; n++) {
    const was = s.guests.map(point)
    s.tick(1 / 30)
    for (const [i, g] of s.guests.entries()) {
      assert.ok(!pointBlocked(g, s.walkBlocks) && onPlan(g))
      assert.ok(distance(g, was[i]) < 0.2)
      if (g.separated) separated.add(g.id)
    }
    assert.equal(s.gateOpen.at(-1), 0)
    assert.equal(s.ending, 0)
  }
  assert.equal(separated.size, 2)
  assert.ok(s.guests.every((g) => !g.separated && distance(g, s.player) < 2.75))
  s.action('KeyE')
  tick(s, 1.8)
  assert.ok(s.finished)
})

test('a visitor party can pass all six zones against each resident, with two or three visitors', () => {
  for (const ghostType of Object.keys(ghosts))
    for (const guestCount of [2, 3]) {
      const layout = { ...defaultLayout(), ghostType, guestCount, spawns: [{ x: 0, z: 16.93 }] }
      assert.ok(validLayout(layout))
      const s = new Session('visitor', layout, undefined, { seed: 407, withFriends: true })
      assert.equal(s.guests.length, guestCount - 1)
      assert.deepEqual(point(s.guests[0]), layout.spawns[0])
      const seen = new Set()
      let furthest = 0
      s.heldKeys.add('KeyW')
      for (let i = 0; i < 50 * 30 && !s.finished; i++) {
        if (!s.ending) {
          s.player.yaw = toYaw(s.player, s.route.at(s.progress + 0.716))
          if (i === 345 || i === 761) s.action('KeyR')
          if (s.nearExit) s.action('KeyE')
        }
        s.tick(1 / 30)
        for (const g of s.guests) {
          seen.add(g.state)
          furthest = Math.max(furthest, g.d)
          assert.ok(onPlan(g) && !pointBlocked(g, s.walkBlocks))
        }
      }
      assert.ok(s.finished && s.hunter.phase >= 2)
      assert.ok(furthest > 62, ghostType + ' ' + furthest)
      assert.ok(seen.has('regroup') && seen.has('scream'))
    }
  assert.equal(room('longhair', 'visitor').guests.length, 0)
})
