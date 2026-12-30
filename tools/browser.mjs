import { chromium } from 'playwright-core'
export const url = process.env.GAME_URL ?? 'http://127.0.0.1:5173/'
export async function launch() {
  return chromium.launch({
    executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
    headless: true,
    args: [
      '--no-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage',
      '--disable-background-timer-throttling',
    ],
  })
}
export function errorsOn(page) {
  const errors = []
  page.on('pageerror', e => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (['error', 'warning', 'log'].includes(msg.type())) console.log(msg.type(), msg.text().slice(0, 900))
  })
  return errors
}
