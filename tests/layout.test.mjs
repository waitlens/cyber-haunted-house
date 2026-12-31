import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import {
  defaultLayout,
  canPlace,
  clearLine,
  pointBlocked,
  distance,
  START,
  END,
  propTypes,
  slide,
} from '../src/level.js'
import { validLayout, plan, readLayout, loadOrDefault, saveLayout, STORE } from '../src/route.js'

function assertRoute(layout) {
  const { nav, route } = plan(layout)
  assert.ok(route)
  assert.deepEqual(route.at(0), START)
  assert.ok(distance(route.at(route.length), END) < 1e-8)
  for (let i = 1; i < route.points.length; i++) {
    assert.ok(clearLine(route.points[i - 1], route.points[i], nav.blocks, 0.31))
  }
  for (const p of layout.waypoints) assert.ok(route.nearest(p).dist < 1e-5)
  for (let d = 0; d <= route.length; d += 0.056) assert.ok(!pointBlocked(route.at(d), nav.blocks))
}
test('the main floorplan and every authored waypoint have clearance', () => {
  const layout = defaultLayout()
  assert.ok(validLayout(layout))
  assert.ok(layout.props.every((p) => canPlace(p, layout)))
  assertRoute(layout)
})
test('the solver detours around freely placed props without user waypoints', () => {
  const layout = defaultLayout()
  layout.waypoints = []
  layout.props.push({ id: 170, kind: 'doll', turn: 0, x: 0, z: 18 })
  assert.ok(validLayout(layout))
  assertRoute(layout)
  layout.props = []
  assertRoute(layout)
})
test('disconnected layouts and corrupt saved data are rejected', () => {
  const layout = defaultLayout()
  for (const data of [
    null,
    {},
    { version: 1, props: [], waypoints: [null] },
    { ...layout, props: [...layout.props, layout.props[0]] },
    { ...layout, waypoints: [{ x: 1.8, z: 15 }] },
    { ...layout, props: [{ kind: '__proto__', x: 0, z: 3, id: 78, turn: 1 }] },
    { ...layout, props: [{ ...layout.props[0], kind: ['projector'] }] },
    { ...layout, waypoints: [{ x: 0, z: Infinity }] },
  ])
    assert.equal(validLayout(data), false)
  layout.props = [
    { kind: 'cart', x: 0, z: 16, turn: 0, id: 1 },
    { kind: 'doll', x: -1.54, z: 16, turn: 0, id: 2 },
    { kind: 'doll', x: 1.54, z: 16, turn: 0, id: 3 },
  ]
  assert.equal(plan(layout).route, null)
})
test('local storage round-trips the full layout and degrades safely', () => {
  const storage = new Map()
  globalThis.localStorage = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
  storage.set(STORE, '{broken')
  assert.equal(readLayout(), null)
  const layout = loadOrDefault()
  layout.props.pop()
  layout.waypoints.pop()
  assert.ok(saveLayout(layout))
  assert.deepEqual(readLayout(), layout)
  globalThis.localStorage = {
    getItem: () => {
      throw new Error('no access')
    },
    setItem: () => {
      throw new Error('full')
    },
  }
  assert.equal(saveLayout(layout), false)
  assert.equal(readLayout(), null)
  delete globalThis.localStorage
})
test('the original V1 save key, ids and footprints still load without rewriting the layout', () => {
  const bytes = readFileSync(new URL('./fixtures/layout-v1.json', import.meta.url), 'utf8')
  const v1 = JSON.parse(bytes)
  assert.equal(STORE, 'cyber-haunted-house.layout.v1')
  const previous = globalThis.localStorage
  globalThis.localStorage = { getItem: (key) => (key === STORE ? bytes : null) }
  try {
    const restored = readLayout()
    assert.deepEqual(restored, v1)
    assertRoute(restored)
    assert.equal(propTypes[restored.props[0].kind].name, '镜中影')
    assert.equal(propTypes[restored.props[7].kind].name, '监控机')
  } finally {
    if (previous === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previous
  }
})
test('wall collision prevents tunnelling even for a long motion', () => {
  const blocks = plan(defaultLayout()).nav.blocks
  const p = { ...START }
  slide(p, 12, 0, blocks)
  assert.ok(p.x < 1.651 && !pointBlocked(p, blocks))
  slide(p, 0, 7, blocks)
  assert.ok(p.z < 21.65 && !pointBlocked(p, blocks))
})
test('each GLB has geometry, a preview and the expected articulated parts', () => {
  const files = readdirSync('public/models').filter((f) => f.endsWith('.glb'))
  const joints = {
    exhaust: ['rotor'],
    puppet: ['skull', 'strings'],
    door: ['shutterR', 'shutterL'],
    locker: ['hinge'],
    vent: ['hatch'],
    ghost: [
      'face',
      'spine',
      'mandible',
      'skirt',
      'knees',
      'armL',
      'armR',
      'forearmL',
      'forearmR',
      'wristL',
      'wristR',
    ],
    visitor: ['legL', 'legR', 'kneeR', 'forearmL', 'mouth', 'eyes', 'brows'],
    paper: ['waist', 'shinL', 'shinR', 'armL', 'armR', 'mask', 'ribbon'],
    crawler: [
      'thorax',
      'jaw',
      'skull',
      'palmL',
      'palmR',
      'thighL',
      'thighR',
      'elbowL',
      'elbowR',
      'calfL',
      'calfR',
    ],
    doll: ['mask'],
    projector: ['halo'],
  }
  joints.companion = joints.friend = joints.visitor
  assert.equal(files.length, 42)
  for (const name of [
    'window',
    'apartment',
    'notice',
    'grip',
    'cables',
    'tube',
    'claw',
    'paper_hand',
    'crawler_hand',
    'ghost',
    'visitor',
    ...Object.keys(joints),
    'floor',
    'wall',
    'ceiling',
    'lamp',
    'corner',
    'phone',
    'doorframe',
    'sign',
    'passage',
    'prayers',
    'monitor',
    'lantern',
    ...Object.keys(propTypes),
  ])
    assert.ok(files.includes(name + '.glb'))
  for (const f of files) {
    const name = f.slice(0, -4),
      bytes = readFileSync('public/models/' + f)
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
    assert.equal(bytes.readUInt32LE(4), 2)
    const data = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
    assert.ok(data.meshes.length > 0)
    if (['ghost', 'paper', 'crawler'].includes(name)) {
      const clip = data.animations.find((a) => a.name === name + 'Loop')
      assert.ok(clip.channels.length >= 8)
      const moving = clip.channels.filter((c) => data.accessors[clip.samplers[c.sampler].input].count > 2)
      assert.ok(new Set(moving.map((c) => c.target.node)).size >= 5)
      assert.ok(statSync('public/art/cast/' + name + '.webp').size > 8192)
    }
    for (const mesh of data.meshes) {
      for (const { attributes } of mesh.primitives) {
        assert.ok(Number.isInteger(attributes.TEXCOORD_0), name + ' lacks material UVs')
      }
    }
    if (Object.hasOwn(propTypes, name)) assert.ok(statSync('public/art/props/' + name + '.webp').size > 512)
    for (const joint of joints[name] ?? []) assert.ok(data.nodes.some((n) => n.name === joint))
    const preview = readFileSync('blender/previews/' + name + '.png')
    assert.equal(preview.readUInt32BE(16), 720)
    assert.equal(preview.readUInt32BE(20), 720)
  }
  assert.ok(statSync('blender/previews/contact_sheet.png').size > 120000)
})
test('an edited prop may not occupy any sliding doorway', async () => {
  const { gates, gateLeaves } = await import('../src/level.js')
  const layout = { version: 1, props: [], waypoints: [] }
  for (const { x, z } of gates) {
    assert.equal(canPlace({ x, z, kind: 'strobe', turn: 0, id: 1 }, layout), false)
  }
  const closed = gateLeaves(gates.map(() => 0)),
    open = gateLeaves(gates.map(() => 1))
  for (const g of gates) {
    assert.equal(pointBlocked(g, closed), true)
    assert.equal(pointBlocked(g, open), false)
  }
})
test('visibility rejects occluded rooms and keeps visible edges, including a sliver of open door', async () => {
  const { sightTest } = await import('../src/render/visibility.js')
  const { box, gateLeaves, gates, fixed } = await import('../src/level.js')
  const camera = { position: { x: 0, z: 14 }, rotation: { x: 0, y: 0 }, fov: 71, aspect: 16 / 9 }
  const screen = box(0, 5, 1, 1)
  const visible = (amount) => sightTest(camera, [...fixed, ...gateLeaves(gates.map(() => amount))], 17)
  assert.equal(visible(0)(screen), false)
  assert.equal(visible(0.1)(screen), true)
  assert.equal(visible(1)(box(0, 18, 1, 1)), false)
  // Sample unobstructed rays across the entire default route, including corners.
  const { route } = plan(defaultLayout())
  for (let d = 1; d < route.length; d += 1.17) {
    const p = route.at(d)
    camera.position = p
    for (let a = 0; a < 6.28; a += 0.469) {
      camera.rotation.y = a
      const isVisible = visible(1)
      for (const sign of [-1, 1])
        for (const r of [1, 3, 9, 13]) {
          const t = a + sign * 0.891
          const q = { x: p.x - r * Math.sin(t), z: p.z - r * Math.cos(t) }
          if (!clearLine(p, q, fixed)) continue
          assert.equal(isVisible(box(q.x + 0.111, q.z - 0.107, 0.24, 0.26)), true)
        }
    }
  }
})
