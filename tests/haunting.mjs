// Step only the game's RAF at exactly 30 Hz. Chrome, font loading, Playwright
// and pointer lock retain their normal clocks. All gameplay uses real inputs.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch, url, errorsOn } from '../tools/browser.mjs'
import { attachDriver } from './driver.mjs'
import { STORE } from '../src/route.js'

const shots = resolve(process.env.HAUNTING_SHOTS ?? '/tmp/house-haunting')
await mkdir(shots, { recursive: true })
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
  const errors = errorsOn(page)
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window)
    const cancel = window.cancelAnimationFrame.bind(window)
    let callback
    window.requestAnimationFrame = (fn) => {
      if (fn.name !== 'tick') return next(fn)
      callback = fn
      return -1
    }
    window.cancelAnimationFrame = (id) => {
      if (id === -1) callback = null
      else cancel(id)
    }
    window.advance = async (n) => {
      for (let i = 0; i < n; i++) {
        const frame = callback
        callback = undefined
        if (!frame) throw Error('Game has no pending frame')
        await new Promise((resolve) =>
          next((t) => {
            frame(t)
            resolve()
          })
        )
      }
      await new Promise(next)
    }
  })
  await page.goto(url + '?seed=407&step=30')
  await page.waitForSelector('#play-ghost')
  await attachDriver(page)
  const get = () => page.evaluate(() => window.__house)
  const step = (n) => page.evaluate((n) => advance(n), n)
  const tap = async (k, n = 1) => {
    await page.keyboard.press(k)
    if (n) await step(n)
  }
  const hold = async (k, n) => {
    await page.keyboard.down(k)
    await step(n)
    await page.keyboard.up(k)
  }
  const aim = async (x, z) => {
    await page.evaluate(([x, z]) => window.aim({ x, z }, __house.player.y), [x, z])
    await step(1)
  }
  const frame = async (name) => {
    await page.screenshot(
      process.env.HAUNTING_SHOTS
        ? { path: resolve(shots, name + '.jpg'), quality: 92 }
        : { path: resolve(shots, name + '.png') }
    )
    console.log('Captured', name)
  }
  const enter = async (type) => {
    await page.click('#play-ghost')
    if (type === 'paper') {
      await page.focus('#ghost-longhair')
      await page.keyboard.press('ArrowRight')
      // Chrome can dispatch a late enter event as the photos finish loading
      // under the stationary cursor. It must not undo a keyboard selection.
      await page.dispatchEvent('#ghost-longhair', 'pointerenter', { pointerType: 'mouse' })
      assert.equal(await page.evaluate(() => document.activeElement.dataset.ghost), 'paper')
      await page.keyboard.press('Enter')
    } else await page.click('#ghost-' + type)
    await page.waitForSelector('#hud .reticle')
    await page.waitForFunction(() => __house?.view === 'playing' && document.pointerLockElement?.id === 'world')
    await step(3)
    const g = await get()
    assert.equal(g.ghostType, type)
    assert.equal(g.seed, 407)
    assert.ok(Math.abs(g.time - 0.1) < 1e-6)
    assert.equal(g.visitors.length, 3)
    assert.equal(await page.locator('#roster b').count(), 3)
    assert.deepEqual(
      await page.locator('#roster time').allTextContents(),
      g.visitors.map((v) => String(Math.round(v.heart)))
    )
    const marker = await page.locator('#tracking').boundingBox()
    assert.ok(marker.x >= 0 && marker.x + marker.width <= 1280 && marker.y > 0 && marker.y < 600)
    assert.equal(await page.locator('#hotbar .ability').count(), 9)
  }
  const leave = async () => {
    await tap('Escape', 0)
    await page.waitForSelector('#menu')
    await page.waitForFunction(() => !document.pointerLockElement)
    assert.deepEqual(await get(), { view: 'menu' })
  }
  const enterHost = async (kind) => {
    const start = await get()
    assert.ok(
      start.targets.some((h) => h.kind === kind),
      'Available ' + kind + ': ' + JSON.stringify(start.targets)
    )
    for (let i = 0; i < start.targets.length && (await get()).target?.kind !== kind; i++)
      await tap('BracketRight')
    await tap('f', 3)
    const g = await get()
    assert.equal(g.possession?.kind, kind)
    assert.equal(g.ghost.pose, 'possess')
    assert.equal(await page.isVisible('#support'), false)
    assert.ok(await page.evaluate(() => Object.isFrozen(__house.possession.view)))
    return g.possession
  }
  const release = async () => {
    const before = (await get()).ghost
    await tap('f', 2)
    const g = await get()
    assert.equal(g.possession, null)
    assert.equal(before.x, g.player.x)
    assert.equal(before.z, g.player.z)
  }

  const companions = async (on) => {
    await page.click('#prefs')
    await page.locator('[name=withFriends]').setChecked(on)
    await page.click('#dialog .primary')
  }
  await companions(true)
  await page.click('#play-visitor')
  await page.waitForFunction(() => __house?.view === 'playing' && document.pointerLockElement?.id === 'world')
  await tap('r', 34)
  await hold('ArrowLeft', 6)
  const group = await get()
  assert.ok(group.withFriends && group.cooldowns.call > 0)
  assert.deepEqual(
    group.visitors.map((v) => v.name),
    ['你', '阿宁', '小路']
  )
  assert.equal(group.speech.id, 0)
  await frame('company')
  await hold('ArrowRight', 6)
  await hold('w', 50)
  const afterWalking = await get()
  assert.ok(afterWalking.player.z < group.player.z - 2.6)
  assert.ok(afterWalking.visitors.slice(1).every((v, i) => v.z < group.visitors[i + 1].z))
  await leave()
  await companions(false)

  await enter('longhair')
  await frame('friends')
  await tap('r', 14)
  assert.ok((await get()).ghost.hair?.left > 0)
  assert.equal((await get()).visitor.state, 'freeze')
  await frame('hair')
  for (const kind of ['projector', 'tv']) {
    const host = await enterHost(kind)
    await tap('Space', 17)
    assert.ok((await get()).props.find((t) => t.id === host.id).active > 0)
    await frame(kind)
    await release()
  }
  const lamp = await enterHost('lamp')
  await tap('Space', 8)
  assert.ok((await get()).rooms[lamp.room].off > 5)
  await frame('lights-out')
  await tap('Space', 17)
  await tap('e', 6)
  assert.ok((await get()).rooms[lamp.room].flicker > 3)
  await release()
  await enterHost('door')
  await tap('e', 14)
  assert.equal((await get()).doors[1], 1)
  await tap('Space', 7)
  assert.equal((await get()).doors[1], 0)
  await tap('r', 6)
  assert.ok((await get()).gateStates[1].lock > 2)
  await frame('door')
  await release()
  await aim(18, 13.35)
  await tap('x', 13)
  const mid = await get()
  assert.ok(mid.ghost.phasing && mid.ghost.phase.barrier)
  await frame('phase')
  await step(17)
  assert.ok((await get()).player.x > 14)
  await tap('x')
  assert.equal((await get()).ghost.phasing, false)
  assert.ok((await get()).cooldowns.phase > 4)
  await leave()
  await enter('paper')
  await tap('r', 10)
  assert.ok((await get()).ghost.disguised)
  const start = (await get()).player
  await hold('w', 6)
  assert.equal((await get()).player.z, start.z)
  await frame('disguise')
  await tap('r', 6)
  assert.ok(!(await get()).ghost.disguised)
  await aim(0, 0)
  await tap('x', 31)
  assert.ok((await get()).player.z < 9.5)
  for (const kind of ['doll', 'puppet']) {
    const host = await enterHost(kind)
    await hold('w', 14)
    const moved = (await get()).possession
    assert.ok(Math.hypot(host.x - moved.x, host.z - moved.z) > 0.5)
    await tap('Space', 11)
    assert.ok((await get()).possession.pulse > 1)
    await frame(kind)
    await release()
  }
  await leave()

  await enter('crawler')
  await tap('c', 17)
  const wall = await get()
  assert.ok(wall.ghost.onWall && Math.abs(wall.camera.roll) > 1.49)
  await frame('wall')
  await hold('w', 18)
  await step(16)
  const roof = await get()
  assert.ok(roof.ghost.onCeiling && Math.abs(roof.camera.roll) > 3.1)
  await tap('r', 3)
  assert.ok((await get()).ghost.frenzy > 3)
  await hold('d', 5)
  assert.ok(Math.abs((await get()).player.x - roof.player.x) > 0.64)
  await frame('ceiling')
  await tap('c', 21)
  assert.ok(Math.abs((await get()).camera.roll) < 0.02)
  assert.equal((await get()).ghost.surface, 'floor')
  await leave()

  await enter('longhair')
  await step(145)
  await tap('g', 1)
  assert.equal((await get()).apparition?.visible, false)
  await step(16)
  assert.ok((await get()).apparition?.seen)
  await frame('behind')
  await step(42)
  await tap('v', 6)
  assert.ok((await get()).apparition?.seen)
  await frame('edge')
  await tap('b')
  await page.mouse.click(512, 320, { button: 'right' })
  await step(3)
  assert.equal((await get()).sound.kind, 'whisper')
  for (const [key, id] of [
    ['5', 'knock'],
    ['7', 'footsteps'],
    ['8', 'drips'],
  ]) {
    await tap(key, 3)
    const g = await get()
    assert.equal(g.sound.kind, id)
    assert.ok(g.cooldowns[id] > 0)
    assert.ok(g.visitors.some((v) => v.fear > 0.1))
  }
  await frame('voices')
  await tap('z')
  await tap('z')
  const marked = await get()
  assert.equal(marked.trackedId, 2)
  assert.equal(marked.subjectId, 2)
  assert.equal(await page.locator('#roster .tracked b').textContent(), '阿宁')
  assert.equal(
    await page.locator('#roster .tracked time').textContent(),
    String(Math.round(marked.visitors[1].heart))
  )
  assert.ok((await page.locator('#tracking').textContent()).includes('阿宁'))
  await frame('tracked')
  await tap('z')
  await tap('z')
  assert.equal((await get()).trackedId, null)
  await leave()

  // Repeat a single encounter on the observer's side using real layout
  // saves. The wandering AI can never steer or immobilize the camera.
  for (const type of ['longhair', 'paper', 'crawler']) {
    await page.evaluate(
      ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
      [STORE, { ...marked.layout, ghostType: type }]
    )
    await page.reload()
    await page.click('#play-visitor')
    await page.waitForFunction(() => __house?.view === 'playing' && document.pointerLockElement?.id === 'world')
    if (type === 'crawler') await hold('ArrowUp', 6)
    await step(type === 'crawler' ? 111 : 117)
    const early = await get()
    assert.equal(early.ghostType, type)
    assert.equal(early.mode, 'visitor')
    assert.equal(early.visitors.length, 1)
    assert.ok(early.hunter.roaming && early.ghost.visible)
    if (type === 'paper') {
      assert.equal(early.ghost.appearance, 'doll')
      await frame('visitor-decoy')
    }
    await step(22)
    const resident = await get()
    assert.ok(resident.ghost.visible && resident.cooldowns.special > 0 && resident.fear > 0)
    assert.ok(!resident.ghost.disguised)
    if (type === 'longhair') assert.equal(resident.ghost.hair.id, 0)
    if (type === 'crawler') assert.ok(resident.ghost.onCeiling && resident.ghost.frenzy)
    await frame('visitor-' + type)
    await hold('w', 9)
    assert.ok((await get()).player.z < early.player.z - 0.35)
    await leave()
  }
  assert.deepEqual(errors, [])
  console.log(
    '30 Hz recording, three ghosts, wall and ceiling, phase, six types of possession and haunting passed'
  )
} finally {
  await browser.close()
}
