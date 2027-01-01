import { launch, errorsOn, url } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = errorsOn(page)
  await page.goto(url)
  await page.waitForSelector('#play-ghost')
  const sizes = [
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [800, 600],
    [2560, 1080],
    [390, 844],
  ]
  const checkPicker = async () => {
    const hidden = await page.evaluate(() =>
      [...document.querySelectorAll('#menu .chooser:not([hidden]) button')]
        .filter((el) => {
          const rect = el.getBoundingClientRect()
          const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
          return !el.contains(top) || rect.left < -1 || rect.right > window.innerWidth + 1
        })
        .map((el) => el.id)
    )
    assert.deepEqual(hidden, [], 'Unreachable controls at width ' + page.viewportSize().width)
  }
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(120)
    await checkPicker()
    await page.screenshot({ path: `/tmp/menu-${width}.png` })
    for (const mode of ['ritual', 'photo', 'mischief']) {
      await page.click('#mode-' + mode)
      await page.waitForSelector('#join-ghost')
      await checkPicker()
      if (mode === 'mischief') await page.screenshot({ path: `/tmp/join-${width}.png` })
      await page.keyboard.press('Escape')
      await page.waitForSelector('#modes')
    }
  }
  for (const [button, name] of [
    ['#play-ghost', 'cast'],
    ['#help', 'guide'],
    ['#prefs', 'settings'],
  ]) {
    await page.click(button)
    await page.waitForSelector('#dialog .modal')
    if (name === 'guide') await page.locator('.tabs button').first().click()
    await page.evaluate(() =>
      Promise.all(Array.from(document.querySelectorAll('#dialog img'), (im) => im.decode()))
    )
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(180)
      const overflow = await page.evaluate(() => {
        const el = document.querySelector('#dialog .modal')
        return el.scrollWidth - el.clientWidth
      })
      assert.ok(overflow < 2, name + ' overflow ' + width + ' / ' + overflow)
      await page.screenshot({ path: `/tmp/${name}-${width}.png` })
    }
    await page.keyboard.press('Escape')
  }
  await page.click('#play-editor')
  await page.waitForSelector('#plan')
  await page.waitForFunction(() => [...document.querySelectorAll('.asset img')].every((e) => e.complete))
  await page.mouse.move(0, 0)
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(180)
    const overflow = await page.evaluate(() => {
      const find = (selector) => document.querySelector(selector)
      return ['.palette', '.edit-head', '.map-tools', '.workspace', '.inspect']
        .map((selector) => {
          const e = find(selector)
          return [selector, e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]
        })
        .filter(([, x, y]) => x > 1 || y > 1)
    })
    if (overflow.length) console.log(width, height, 'Scrollable regions', overflow)
    await page.screenshot({ path: `/tmp/plan-${width}.png` })
  }
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
