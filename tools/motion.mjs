// Measure complete frames including the HUD, DOM updates and compositing.
// Use real RAF timestamps: the fixed-step recorder deliberately ignores load.
import assert from 'node:assert/strict'
import { launch, errorsOn, url } from './browser.mjs'

async function pace(actions) {
  const send = (code, type) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }))
  const times = []
  const frame = () => new Promise(requestAnimationFrame)
  const start = await frame()
  let direction,
    action = 0,
    previous = start
  for (let now = start; ; now = await frame()) {
    const elapsed = (now - start) / 1000
    // Warm up at the resolution selected by automatic quality while moving.
    if (elapsed > 1.3) times.push(now - previous)
    previous = now
    if (elapsed >= 10.5) break
    const next = Math.floor(elapsed / 1.44) % 2 ? 'KeyS' : 'KeyW'
    if (direction !== next) {
      if (direction) send(direction, 'keyup')
      send(next, 'keydown')
      direction = next
    }
    if (action < actions.length && elapsed >= action * 1.85) {
      send(actions[action], 'keydown')
      send(actions[action++], 'keyup')
    }
  }
  send(direction, 'keyup')
  times.sort((a, b) => a - b)
  const fps = (ms) => Number((1000 / ms).toFixed(1))
  return {
    frames: times.length,
    meanFps: fps(times.reduce((sum, x) => sum + x, 0) / times.length),
    medianFps: fps(times[times.length >> 1]),
    p90ms: Number(times[Math.floor(times.length * 0.9)].toFixed(1)),
  }
}

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
  const errors = errorsOn(page)
  await page.goto(url + '?seed=407')
  const classic = [
    ['Ghost walking', 'ghost', []],
    ['Ghost using skills', 'ghost', ['KeyR', 'KeyV', 'Digit5', 'KeyG', 'Space']],
    ['Visitor with friends', 'visitor', ['KeyR', 'KeyF', 'KeyF']],
  ]
  const party = [
    ['Ritual visitor', 'visitor', ['KeyR', 'KeyE', 'KeyE'], 'ritual'],
    ['Ritual ghost', 'ghost', ['Digit5', 'Digit1', 'KeyR', 'Digit6', 'Digit4'], 'ritual'],
    ['Photo visitor', 'visitor', ['KeyR', 'Space', 'Space', 'Space'], 'photo'],
    ['Photo ghost', 'ghost', ['KeyE', 'Space', 'Digit7', 'KeyQ'], 'photo'],
    ['Mischief visitor', 'visitor', ['KeyR', 'KeyE', 'KeyE'], 'mischief'],
    ['Mischief ghost', 'ghost', ['KeyH', 'KeyQ', 'KeyH', 'Space', 'Digit7'], 'mischief'],
  ]
  const cases = process.argv.includes('--party') ? party : classic
  for (const [label, mode, actions, game] of cases) {
    if (game) await page.click('#mode-' + game)
    else if (mode === 'visitor') {
      await page.click('#prefs')
      await page.check('[name=withFriends]')
      await page.click('#dialog .primary')
    }
    await page.click((game ? '#join-' : '#play-') + mode)
    if (mode === 'ghost') await page.click('#ghost-longhair')
    await page.waitForFunction(() => window.__house?.view === 'playing' && window.__house.time > 0.86)
    assert.equal(await page.evaluate(() => window.__house.visitors.length), 3)
    assert.equal(await page.evaluate(() => window.__house.gameMode), game ?? 'classic')
    const stats = await page.evaluate(pace, actions)
    assert.ok(stats.frames > 0)
    console.log(label, stats)
    await page.keyboard.press('Escape')
    await page.waitForSelector('#menu')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
