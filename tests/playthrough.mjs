import { attachDriver, steer } from './driver.mjs'
// Exercise real input handlers without moving or editing the simulation directly. Use the Vite dev URL.
import assert from 'node:assert/strict'
import { launch, url, errorsOn } from '../tools/browser.mjs'

const browser = await launch()
const roles = process.argv.length > 2 ? process.argv.slice(2) : ['visitor', 'ghost']
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = errorsOn(page)
  await page.goto(url + '?seed=407')
  const shot = async (tag) => {
    await page.screenshot({ path: '/tmp/house-run-' + tag + '.png' })
    console.log('Screenshot', tag)
  }
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 18000 })
  const tap = (key) => page.keyboard.press(key)
  await page.waitForSelector('#play-ghost')
  await attachDriver(page)
  for (const role of roles) {
    await page.click('#play-' + role)
    if (role === 'ghost') await page.click('#ghost-longhair')
    await page.waitForSelector('#hud .reticle')
    await page.waitForSelector('#loading', { state: 'hidden' })
    assert.equal(await page.evaluate(() => document.pointerLockElement?.id), 'world')
    assert.equal(await page.evaluate(() => session().mode), role)
    assert.equal(
      await page.evaluate(() => {
        const a = window.__house,
          b = window.__house
        return (
          a.mode === session().mode &&
          a.view === 'playing' &&
          a.frame > 0 &&
          [
            a,
            a.player,
            a.camera,
            a.props,
            a.props[0],
            a.doors,
            a.visitors[0],
            a.ghost,
            a.cooldowns,
            a.layout.props,
            a.rooms[0],
          ].every(Object.isFrozen) &&
          a.player !== b.player &&
          a.props[0] !== session().props[0] &&
          Object.getOwnPropertyDescriptor(window, '__house').set === undefined
        )
      }),
      true
    )
    await page.waitForTimeout(200)
    await shot(role)
    await page.evaluate(() => {
      window.stats = {
        frames: 0,
        ticks: [],
        states: new Set(),
        hides: new Set(),
        events: new Set(),
        strategies: new Set(),
        crawled: false,
      }
      let previous
      function survey(now) {
        const g = session()
        if (!g || g.ending) return
        if (previous && g.moving) stats.ticks.push(now - previous)
        previous = now
        stats.frames++
        if (g.hidden) stats.hides.add(g.byId.get(g.hidden).kind)
        for (const t of g.traps) if (t.active) stats.events.add(t.kind)
        stats.states.add(g.visitor.state)
        if (g.ambush) {
          stats.strategies.add(g.ambush.strategy)
          stats.crawled ||= g.ambush.crawl
        }
        requestAnimationFrame(survey)
      }
      requestAnimationFrame(survey)
    })
    if (role === 'visitor') {
      await tap('f')
      assert.equal(await page.evaluate(() => session().lamp), false)
      await page.mouse.down({ button: 'right' })
      await page.evaluate(() => aim(session().hunter.target, 1.64))
      await wait(() => session().hunter.inspections > 0)
      await shot('found')
      await page.mouse.up({ button: 'right' })
      await steer(page)
      await page.keyboard.down('w')
      await wait(() => session().hunter.phase >= 1)
      await page.waitForTimeout(1090)
      await shot('ambush')
      for (const target of [15, 18, 25, 30, 39, 46, 52, 60, 68, 74]) {
        await page.waitForFunction((d) => session()?.progress >= d, target, { timeout: 12500 })
        if (!process.env.FAST) await shot('sector' + target)
      }
      await wait(() => session().nearExit)
      await page.keyboard.up('w')
      const result = await page.evaluate(() => inspect())
      console.log('Exit', result)
      assert.ok(result.scares > 1)
      assert.ok(result.triggered.length > 3)
      await tap('e')
    } else {
      await tap('e')
      await wait(() => session().hidden)
      await wait(() => session().visitor.d > 2.91)
      await tap('Space')
      await wait(() => session().visitor.state === 'scream')
      await shot('scream')
      await tap('q')
      await wait(() => session().hidden)
      await shot('vent')
      await wait(() => !session().warp)
      await tap('q')
      await shot('doll')
      await tap('e')
      await tap('1')
      await page.waitForTimeout(150)
      await tap('2')
      await page.waitForTimeout(170)
      await wait(() => session().visitor.immune === 0)
      await tap('4')
      await wait(() => session().visitor.state === 'freeze')
      await page.waitForSelector('#feed')
      await shot('monitor')
      await wait(() => session().visitor.immune === 0)
      await tap('3')
      await page.waitForTimeout(280)
      await tap('q')
      await shot('next')
      await page.waitForFunction(() => session()?.visitors.every((g) => g.d >= 74), null, { timeout: 130000 })
      console.log('Near end', await page.evaluate(() => inspect()))
    }
    await page.waitForSelector('#modal-title', { timeout: 16000 })
    const state = await page.evaluate(() => {
      const t = stats.ticks.sort((a, b) => a - b)
      return {
        states: [...stats.states],
        hides: [...stats.hides],
        events: [...stats.events],
        strategies: [...stats.strategies],
        crawled: stats.crawled,
        frames: stats.frames,
        movingFrames: t.length,
        medianMovingFps: Math.round(1000 / t[t.length >> 1]),
      }
    })
    console.log('Result', role, JSON.stringify(state))
    if (role === 'visitor') {
      assert.ok(state.crawled, 'the visitor meets a crawling figure')
    } else {
      assert.equal(state.hides.length, 3)
      assert.ok(
        state.states.includes('scream') && state.states.includes('run') && state.states.includes('freeze')
      )
      assert.equal(state.events.length, 4)
    }
    assert.equal(
      await page.locator('#modal-title').textContent(),
      role === 'ghost' ? '游客已离场' : '成功走出鬼屋'
    )
    await shot(role + '-end')
    await page.click('#dialog .modal-actions button:first-child')
    await page.waitForSelector('#menu')
  }
  assert.deepEqual(errors, [])
  console.log('Completed', roles.join(', '), 'with no page errors or console errors.')
} finally {
  await browser.close()
}
