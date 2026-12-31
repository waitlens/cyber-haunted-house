import { launch, url, errorsOn } from './browser.mjs'
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = errorsOn(page)
  await page.goto(url)
  await page.waitForSelector('#play-ghost')
  await page.screenshot({ path: '/tmp/front.png' })
  for (const role of ['ghost', 'visitor']) {
    await page.click('#play-' + role)
    if (role === 'ghost') {
      await page.waitForSelector('#ghost-longhair')
      await page.evaluate(() => Promise.all(Array.from(document.images, (i) => i.decode())))
      await page.screenshot({ path: '/tmp/cast.png' })
      await page.click('#ghost-longhair')
    }
    await page.waitForSelector('#hud .reticle', { timeout: 18000 })
    await page.waitForSelector('#loading', { state: 'hidden' })
    console.log('locked', await page.evaluate(() => document.pointerLockElement?.id))
    await page.waitForTimeout(360)
    await page.screenshot({ path: '/tmp/' + role + '.png' })
    if (role === 'ghost') {
      await page.keyboard.press('KeyE')
      await page.waitForTimeout(270)
      await page.screenshot({ path: '/tmp/hidden.png' })
      await page.keyboard.press('Space')
    } else {
      await page.keyboard.down('w')
      await page.waitForTimeout(770)
      await page.keyboard.up('w')
      await page.screenshot({ path: '/tmp/mirror.png' })
    }
    await page.keyboard.press('Escape')
    await page.waitForSelector('#menu', { timeout: 3500 })
    console.log('menu returned')
  }
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
