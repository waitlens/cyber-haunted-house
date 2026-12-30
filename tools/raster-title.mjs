import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const dataURL = await page.evaluate(
    async source => {
      const img = new Image()
      img.src = 'data:image/svg+xml;base64,' + source
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 1920
      canvas.height = 512
      canvas.getContext('2d').drawImage(img, 0, 0, 1920, 512)
      return canvas.toDataURL('image/png')
    },
    readFileSync('tools/wordmark.svg', 'base64')
  )
  writeFileSync('public/art/wordmark.png', Buffer.from(dataURL.split(',')[1], 'base64'))
} finally {
  await browser.close()
}
