// Exercise the compiled site over loopback only. No dev-module inspection or injected scene state.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { preview } from 'vite'
import { launch, errorsOn } from '../tools/browser.mjs'

const output = resolve(process.env.SCREENSHOTS ?? 'docs/screenshots')
await mkdir(output, { recursive: true })
const server = await preview({
  base: process.env.TEST_BASE ?? '/',
  preview: { host: '127.0.0.1', port: 5255, strictPort: false },
  logLevel: 'error',
})
const site = server.resolvedUrls.local[0]
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
  const errors = errorsOn(page)
  const models = new Set()
  await page.route('**/*', (route) => {
    const info = new URL(route.request().url())
    if (['http:', 'https:'].includes(info.protocol) && !info.href.startsWith(site)) {
      errors.push('Unexpected resource outside site base ' + info.href)
      return route.abort()
    }
    if (info.pathname.endsWith('.glb')) models.add(info.pathname)
    return route.continue()
  })
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url() + ' ' + response.status())
  })
  const wait = (selector) => page.locator(selector).waitFor({ state: 'visible' })
  const click = (selector) => page.locator(selector).click()
  const tap = (button) => page.keyboard.press(button)
  const frame = async (name) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      // Wait for the finite menu transitions, ignoring the looping dust
      // and the in-game HUD effects that last throughout the encounter.
      const dialog = document.getElementById('dialog')
      if (!dialog.hidden) {
        const transitions = dialog
          .getAnimations({ subtree: true })
          .filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime))
        await Promise.allSettled(transitions.map((a) => a.finished))
      }
    })
    const png = await page.screenshot({ path: resolve(output, name + '.png') })
    const contrast = await page.evaluate(async (data) => {
      // Sample the actual composited screen, including WebGL, well inside the UI margins.
      const snap = new Image()
      snap.src = 'data:image/png;base64,' + data
      await snap.decode()
      const c = document.createElement('canvas')
      c.width = 180
      c.height = 110
      const g = c.getContext('2d')
      g.drawImage(snap, 0, 0, 180, 110)
      const rgb = g.getImageData(22, 16, 136, 78).data
      let total = 0,
        peak = 0,
        lit = 0
      for (let i = 0; i < rgb.length; i += 4) {
        const n = Math.max(rgb[i], rgb[i + 1], rgb[i + 2])
        total += n
        peak = Math.max(peak, n)
        if (n > 45) lit++
      }
      return { mean: Math.round((4 * total) / rgb.length), peak, lit }
    }, png.toString('base64'))
    console.log('Snapshot', name, contrast)
    assert.ok(
      contrast.peak > 100 && contrast.lit > 130 && contrast.mean > 14,
      'Dark or incomplete frame ' + name
    )
  }
  let castShot = false
  const enter = async (role, cast = 'longhair') => {
    await click('#play-' + role)
    if (role === 'ghost') {
      await wait('#ghost-longhair')
      assert.equal(await page.locator('.cast-card').count(), 3)
      await page.evaluate(() =>
        Promise.all(Array.from(document.querySelectorAll('.cast-card img'), (i) => i.decode()))
      )
      if (!castShot) {
        await frame('cast')
        castShot = true
      }
      await click('#ghost-' + cast)
    }
    await wait('#hud .reticle')
    await page.locator('#loading').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.pointerLockElement?.id === 'world')
    await page.waitForTimeout(310)
    assert.equal(await page.locator('#hud').getAttribute('class'), 'as-' + role)
  }
  const leave = async () => {
    await tap('Escape')
    await wait('#menu')
    await page.waitForFunction(() => !document.pointerLockElement)
  }

  await page.goto(site, { waitUntil: 'networkidle' })
  await wait('#play-ghost')
  assert.equal(await page.title(), '赛博鬼屋模拟器')
  assert.equal(await page.evaluate(() => '__house' in window), false)
  await frame('menu')
  await tap('ArrowDown')
  assert.equal(await page.locator('.role.selected').getAttribute('id'), 'play-visitor')
  await click('#help')
  await page.locator('.tabs button').first().click()
  await page.mouse.move(0, 0)
  await frame('help')
  for (const [i, name] of ['鬼怪', '游客', '老板'].entries()) {
    await page.locator('.tabs button').nth(i).click()
    assert.equal(await page.locator('.tabs .chosen').textContent(), name)
    assert.ok((await page.locator('.tip-line').count()) >= 7)
  }
  await tap('Escape')
  await click('#audio')
  assert.equal(await page.locator('#audio').getAttribute('aria-pressed'), 'false')
  await page.reload()
  await wait('#audio')
  assert.equal(await page.locator('#audio').getAttribute('aria-pressed'), 'false')
  await click('#audio')
  await click('#prefs')
  await frame('settings')
  await page.selectOption('select[name=quality]', 'high')
  await page.check('[name=reduceFlash]')
  await click('#dialog .primary')
  await click('#prefs')
  await click('#dialog .modal-actions button:first-child')
  assert.equal(await page.locator('select[name=quality]').inputValue(), 'auto')
  await tap('Escape')
  await click('#prefs')
  assert.equal(await page.locator('select[name=quality]').inputValue(), 'high')
  assert.ok(await page.locator('[name=reduceFlash]').isChecked())
  await page.uncheck('[name=reduceFlash]')
  await click('#dialog .primary')

  await enter('ghost')
  await frame('ghost')
  await tap('4')
  await wait('#feed')
  await page.waitForTimeout(440)
  await frame('monitor')
  await leave()
  await enter('ghost')
  await tap('e')
  await wait('#slits.locker')
  await page.waitForFunction(() => document.getElementById('tracking').textContent.includes('出击时机'))
  await frame('hidden')
  await tap('Space')
  await page.waitForFunction(() => document.getElementById('roster').textContent.includes('尖叫'))
  await leave()
  // Exercise the production-only bundle with no access to the dev snapshot.
  // The phase shader and the CCTV target must work under nested bases too.
  await enter('ghost')
  await tap('z')
  await tap('z')
  await wait('#roster .tracked')
  assert.equal(await page.locator('#roster .tracked b').textContent(), '阿宁')
  await tap('r')
  await wait('.ability[data-key="R"].active')
  await tap('f')
  await page.waitForFunction(() => document.getElementById('posture').textContent.includes('房灯'))
  await tap('Space')
  await page.waitForFunction(() => document.getElementById('objective').textContent.includes('断电'))
  await tap('f')
  const posture = (name) =>
    page.waitForFunction((n) => document.getElementById('posture').textContent === n, name)
  await posture('游荡')
  await tap('c')
  await posture('贴墙')
  await tap('c')
  await posture('倒挂')
  await tap('x')
  await page.waitForFunction(() => !!document.querySelector('#effect.phasing'))
  await posture('倒挂')
  await wait('.ability[data-key="X"].cooling')
  await tap('c')
  await posture('游荡')
  await leave()
  for (const [id, label] of [
    ['paper', '伪装'],
    ['crawler', '喉鸣'],
  ]) {
    await enter('ghost', id)
    assert.match(await page.locator('#hotbar').textContent(), new RegExp(label))
    // The paper hands are withdrawn once the disguise is active. The
    // fixed-step series already captures the view through the paper mask.
    if (id === 'paper') await frame(id)
    await tap('r')
    await page.waitForFunction(() =>
      document.querySelector('.ability[data-key="R"]').classList.contains('active')
    )
    if (id === 'crawler') await frame(id)
    await leave()
  }
  await enter('visitor')
  await frame('visitor')
  await tap('f')
  await wait('#prompt')
  assert.match(await page.locator('#prompt').textContent(), /打开手机手电/)
  await tap('f')
  await page.keyboard.down('Tab')
  await wait('#route-board')
  await frame('map')
  await page.keyboard.up('Tab')
  // The initial impact lasts about 0.29 s. A locator's backoff can skip
  // the entire pulse, so sample the visible HUD on every animation frame.
  const impact = page.waitForFunction(
    () => {
      const overlay = document.querySelector('#effect.impact')
      return !!overlay?.getClientRects().length
    },
    null,
    { polling: 'raf' }
  )
  await page.keyboard.down('w')
  try {
    await impact
  } finally {
    await page.keyboard.up('w')
  }
  await page.waitForTimeout(1290)
  await frame('ambush')
  await leave()

  await click('#play-editor')
  await wait('#plan')
  await page.mouse.move(0, 0)
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.asset img')].every((e) => e.complete && e.naturalWidth > 0)
  )
  await frame('editor')
  assert.equal(await page.locator('.asset').count(), 12)
  await leave()
  assert.equal(models.size, 42)
  assert.deepEqual(errors, [])
  console.log(
    'Built site passed, including all ' +
      models.size +
      ' local models, both pointer locks, three ghosts, Chinese help, settings and screenshots.'
  )
} finally {
  await browser?.close()
  await server.close()
}
