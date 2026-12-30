import { launch, errorsOn, url } from './browser.mjs'
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = errorsOn(page)
  await page.goto(url)
  await page.waitForSelector('#play-ghost')
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [2560, 1080],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(120)
    await page.screenshot({ path: `/tmp/menu-${width}.png` })
  }
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
