import { attachDriver, steer } from './driver.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { launch, errorsOn, url } from '../tools/browser.mjs'
import { fitPlan } from '../src/blueprint.js'
import { defaultLayout } from '../src/level.js'
import { STORE, validLayout } from '../src/route.js'
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = errorsOn(page)
  await page.goto(url + '?seed=407')
  const click = (selector) => page.locator(selector).click()
  const screenshot = (name) => page.screenshot({ path: '/tmp/house-edit-' + name + '.png' })
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE)
  const enter = async () => {
    await click('#play-editor')
    await page.waitForSelector('#plan')
    await page.mouse.move(2, 3)
    assert.equal(await page.locator('.edit-tabs .selected').count(), 1)
  }
  await click('#prefs')
  const together = page.locator('input[name=withFriends]')
  assert.equal(await together.isChecked(), false)
  await together.check()
  await click('#dialog .primary')
  await page.reload()
  await click('#prefs')
  assert.ok(await together.isChecked())
  await page.keyboard.press('Escape')
  await enter()
  await screenshot('first')
  const b = await page.locator('#plan').boundingBox()
  const v = fitPlan(b.width, b.height, Math.min(42, b.height * 0.08))
  const xy = (x, z) => {
    const p = v.screen({ x, z })
    return [p.x + b.x, p.y + b.y]
  }
  const pick = (x, z) => page.mouse.click(...xy(x, z))
  const drag = async (a, c) => {
    await page.mouse.move(...xy(...a))
    await page.mouse.down()
    await page.mouse.move(...xy(...c), { steps: 7 })
    await page.mouse.up()
  }
  await click('[data-kind="strobe"]')
  await pick(0, 10)
  assert.match(await page.locator('#toast').textContent(), /推拉门/)
  await pick(1.45, 19.55)
  await click('[data-kind="strobe"]')
  await pick(-1.45, 19.55)
  await click('[data-kind="cart"]')
  await pick(0, 19.55)
  assert.ok(await page.isVisible('#blocked'))
  assert.ok((await page.isDisabled('#try')) && (await page.isDisabled('#save')))
  await page.keyboard.press('Control+z')
  assert.ok(await page.isEnabled('#try'))
  await page.keyboard.press('Control+y')
  assert.ok(await page.isDisabled('#try'))
  for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z')
  assert.equal(await page.locator('#state-text').textContent(), '默认布局')
  for (const kind of [
    'locker',
    'doll',
    'vent',
    'tv',
    'projector',
    'strobe',
    'scanner',
    'altar',
    'well',
    'umbrella',
    'desk',
    'cart',
  ]) {
    await click('[data-kind="' + kind + '"]')
    await pick(2.94, 0.61)
    assert.equal(await page.isEnabled('#rotate'), true, kind)
    await page.keyboard.press('r')
    await drag([2.94, 0.61], [4.79, 1.56])
    assert.equal(await page.isEnabled('#remove'), true)
    if (kind === 'vent') await screenshot('vent')
    await click('#save')
    const current = await saved()
    const item = current.props.at(-1)
    console.log(kind, item.x, item.z, item.turn)
    assert.equal(current.props.length, 34)
    assert.equal(item.kind, kind)
    assert.ok(Math.abs(item.x - 4.79) < 0.105 && Math.abs(item.z - 1.56) < 0.105)
    assert.equal(item.turn, 3)
    if (kind === 'cart') break
    await page.keyboard.press('Delete')
    await click('#save')
    assert.equal((await saved()).props.length, 33)
  }
  await click('#remove')
  await click('#undo')
  await click('#redo')
  await click('#load')
  await click('#remove-pins')
  for (const [x, z] of [
    [0, 4],
    [4.18, 3.43],
    [15, 4],
    [16, 16],
    [31, 17],
    [32, 4],
  ])
    await pick(x, z)
  await drag([4.18, 3.43], [3.4, 3.51])
  await page.mouse.click(...xy(31, 17), { button: 'right' })
  await click('#crew')
  await page.selectOption('#guest-count', '2')
  await page.selectOption('#boss-ghost', 'crawler')
  assert.ok(await page.isHidden('[data-spawn="1"]'))
  await screenshot('crew')
  await click('[data-spawn="0"]')
  await pick(0, 10)
  assert.match(await page.locator('#toast').textContent(), /游客/)
  await pick(-0.8, 19.1)
  await drag([-0.8, 19.1], [0, 16.93])
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+y')
  assert.match(await page.locator('#crew-label').textContent(), /爬行鬼.*2 人/)
  await page.keyboard.press('Control+s')
  const data = await saved()
  console.log(data.waypoints)
  assert.equal(data.waypoints.length, 5)
  assert.ok(Math.abs(data.waypoints[1].x - 3.4) < 0.15)
  assert.equal(data.props.length, 34)
  assert.ok(validLayout(data))
  assert.equal(data.ghostType, 'crawler')
  assert.equal(data.guestCount, 2)
  assert.ok(Math.abs(data.spawns[0].x) < 0.11 && Math.abs(data.spawns[0].z - 16.93) < 0.11)
  await click('#larger')
  await click('#fit')
  await screenshot('draw')
  await page.reload()
  await enter()
  assert.equal(await page.locator('#pin-count').textContent(), '5 个路点')
  await click('#reset')
  await click('#dialog .primary')
  assert.equal(await page.locator('#pin-count').textContent(), '12 个路点')
  await click('#load')
  assert.equal(await page.locator('#pin-count').textContent(), '5 个路点')
  assert.match(await page.locator('#crew-label').textContent(), /爬行鬼.*2 人/)
  await click('#crew')
  assert.equal(await page.locator('#boss-ghost').inputValue(), 'crawler')
  await click('#dialog .modal-actions button:first-child')
  await page.keyboard.press('Control+z')
  await attachDriver(page)
  for (const role of ['visitor', 'ghost']) {
    await click('#try')
    await click('[data-play="' + role + '"]')
    await page.waitForSelector('#hud .reticle')
    await page.waitForSelector('#loading', { state: 'hidden' })
    await page.waitForTimeout(220)
    assert.equal(await page.evaluate(() => document.pointerLockElement?.id), 'world')
    assert.equal(await page.locator('#hud').getAttribute('class'), 'as-' + role)
    assert.deepEqual(await page.evaluate(() => session().layout), data)
    assert.equal(await page.evaluate(() => __house.ghostType), 'crawler')
    if (role === 'ghost') {
      const visitors = await page.evaluate(() => __house.visitors)
      assert.equal(visitors.length, 2)
      assert.equal(visitors[1].z, data.spawns[0].z)
    } else {
      const { withFriends, visitors } = await page.evaluate(() => __house)
      assert.ok(withFriends)
      assert.deepEqual(
        visitors.map((v) => v.name),
        ['你', '阿宁']
      )
      await page.keyboard.press('r')
      await page.waitForFunction(() => __house.cooldowns.call > 0 && __house.visitor.calling)
      await screenshot('together')
    }
    await page.keyboard.down('Tab')
    await page.waitForSelector('#route-board')
    await screenshot('test-' + role)
    await page.keyboard.up('Tab')
    if (role === 'visitor') {
      await steer(page)
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await page.waitForFunction(() => session()?.nearExit, null, { timeout: 45000 })
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      await page.keyboard.press('e')
    } else {
      // Scares change the actor's pace. It should still pass every custom waypoint in sequence.
      await page.evaluate(() => {
        window.pinsSeen = 0
        function watch() {
          const g = session()
          if (!g || g.ending) return
          const next = g.layout.waypoints[pinsSeen]
          if (next && Math.hypot(next.x - g.visitor.x, next.z - g.visitor.z) < 0.58) pinsSeen++
          requestAnimationFrame(watch)
        }
        watch()
      })
      for (const d of [1, 19, 39, 60]) {
        await page.waitForFunction((d) => session()?.visitor.d >= d, d, { timeout: 28000 })
        await page.keyboard.press('3')
      }
    }
    await page.waitForSelector('#modal-title', { timeout: 32000 })
    assert.equal(
      await page.locator('#modal-title').textContent(),
      role === 'ghost' ? '游客已离场' : '成功走出鬼屋'
    )
    if (role === 'ghost') assert.equal(await page.evaluate(() => pinsSeen), 5)
    await page.getByRole('button', { name: '返回编辑' }).click()
    await page.waitForSelector('#plan')
    assert.equal(await page.locator('#pin-count').textContent(), '5 个路点')
    console.log('Completed custom layout as', role)
  }
  await page.keyboard.press('Escape')
  await page.waitForSelector('#menu')
  // Run against the untouched V1 layout, including the original mirror
  // orientation, then verify that damaged storage falls back without writes.
  const v1 = await readFile(new URL('./fixtures/layout-v1.json', import.meta.url), 'utf8')
  for (const [source, expected] of [
    [v1, JSON.parse(v1)],
    ['{broken', defaultLayout()],
  ]) {
    await page.evaluate(([key, text]) => localStorage.setItem(key, text), [STORE, source])
    await page.reload()
    await enter()
    assert.equal(await page.locator('#state-text').textContent(), source === v1 ? '已保存' : '默认布局')
    await click('#try')
    await click('[data-play="visitor"]')
    await page.waitForFunction(() => window.__house?.view === 'playing')
    const props = await page.evaluate(() =>
      window.__house.props.map(({ id, kind, turn, x, z }) => ({ id, kind, turn, x, z }))
    )
    assert.deepEqual(props, expected.props)
    await page.keyboard.press('Escape')
    await page.waitForSelector('#menu')
    assert.equal(await page.evaluate((k) => localStorage.getItem(k), STORE), source)
  }
  console.log('Original V1 save and corrupt save fallback passed')
  assert.deepEqual(errors, [])
  console.log('Editor, local storage, map & both test roles passed')
} finally {
  await browser.close()
}
