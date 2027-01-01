// Real keyboard/mouse controls, one 30 Hz game frame at a time. Nothing in
// this driver has a reference to a Session or to a game input method.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { errorsOn, launch, url } from '../tools/browser.mjs'
import { playParty, commandsFor, ghostPlay } from './party-input.mjs'

const out = resolve(process.env.PARTY_SHOTS ?? '/tmp/house-party')
await mkdir(out, { recursive: true })
const browser = await launch()
const preview = process.argv.includes('--preview')
const only = process.env.PARTY_ONLY?.split(',').map((name) => name.trim())
try {
  for (const name of only ?? []) {
    assert.match(name, /^(ritual|photo|mischief)-(visitor|ghost)$/, 'Unknown PARTY_ONLY entry ' + name)
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
  const errors = errorsOn(page)
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url())
  })
  await page.addInitScript(() => {
    const next = requestAnimationFrame.bind(window)
    const cancel = cancelAnimationFrame.bind(window)
    let gameFrame
    window.requestAnimationFrame = (cb) => {
      if (cb.name !== 'tick') return next(cb)
      gameFrame = cb
      return -1
    }
    window.cancelAnimationFrame = (id) => {
      if (id === -1) gameFrame = undefined
      else cancel(id)
    }
    window.nextGameFrame = () =>
      new Promise((resolve, reject) =>
        next((t) => {
          try {
            const frame = gameFrame
            gameFrame = undefined
            frame(t)
            resolve()
          } catch (e) {
            reject(e)
          }
        })
      )
  })
  const shot = async (name) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      const el = document.getElementById('dialog')
      if (!el.hidden)
        await Promise.allSettled(
          el
            .getAnimations({ subtree: true })
            .filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime))
            .map((a) => a.finished)
        )
    })
    await page.screenshot({ path: resolve(out, name + '.jpg'), quality: 92 })
    console.log('Captured', name)
  }
  const step = async (n = 1) =>
    page.evaluate(async (n) => {
      for (let i = 0; i < n && __house.view === 'playing'; i++) await nextGameFrame()
      return __house
    }, n)
  const tap = (code) => page.keyboard.press(code)
  const click = (selector) => page.click(selector)
  const state = () => page.evaluate(() => __house)
  const enter = async (mode, role) => {
    await click('#mode-' + mode)
    await page.waitForSelector('#join-visitor')
    if (mode === 'ritual' && role === 'visitor') await shot('identity')
    await click('#join-' + role)
    if (role === 'ghost')
      await click('#ghost-' + (mode === 'photo' ? 'paper' : mode === 'mischief' ? 'crawler' : 'longhair'))
    await page.waitForFunction(
      () => __house?.view === 'playing' && document.pointerLockElement?.id === 'world'
    )
    const g = await state()
    assert.equal(g.mode, mode)
    assert.equal(g.role, role)
    assert.equal(g.seed, 407)
    assert.equal(g.time, 0)
    assert.equal(g.visitors.length, 3)
    assert.equal(await page.locator('#roster b').count(), role === 'ghost' ? 3 : 2)
    assert.ok(
      await page.evaluate(() => {
        function frozen(o) {
          return o === null || typeof o !== 'object' || (Object.isFrozen(o) && Object.values(o).every(frozen))
        }
        return (
          frozen(__house) && __house.items !== __house.items && __house.visitors[0] !== __house.visitors[0]
        )
      })
    )
    return g
  }
  await page.goto(url + '?seed=407&step=30', { waitUntil: 'networkidle' })
  for (const [rel, path] of [
    ['icon', 'mark.svg'],
    ['preload', 'art/cover.webp'],
  ]) {
    const link = await page.locator('link[rel=' + rel + ']').evaluate((el) => el.href)
    assert.equal(link, new URL(path, url).href)
  }
  await shot('menu')
  await tap('ArrowDown')
  assert.equal(await page.locator('#modes .selected').getAttribute('id'), 'mode-photo')
  await tap('Enter')
  await page.waitForSelector('#join-visitor')
  await tap('Escape')
  await click('#help')
  for (const [i, label] of ['怨灵超度', '捉迷藏拍鬼', '捣蛋'].entries()) {
    await page
      .locator('.tabs button')
      .nth(i + 3)
      .click()
    assert.equal(await page.locator('.tabs .chosen').textContent(), label)
    assert.ok((await page.locator('.tip-line').count()) >= 10)
  }
  await shot('help')
  await tap('Escape')
  for (const mode of ['ritual', 'photo', 'mischief']) {
    for (const role of ['visitor', 'ghost']) {
      const id = mode + '-' + role
      if (only && !only.includes(id)) continue
      const timedGhost = role === 'ghost' && mode !== 'ritual'
      const full = timedGhost && process.argv.includes('--full') && !preview
      if (timedGhost || mode === 'mischief')
        await page.goto(url + '?seed=407&step=30' + (timedGhost && !full ? '&duration=10' : ''), {
          waitUntil: 'networkidle',
        })
      let g = await enter(mode, role)
      const checks = new Set()
      const capture = async (tag) => {
        if (checks.has(tag)) return
        checks.add(tag)
        await shot(tag)
      }
      if (!full && role === 'ghost' && mode === 'mischief') await tap('h')
      if (!full && role === 'ghost' && mode === 'photo') await tap('e')
      if (role === 'ghost' && mode === 'ritual') {
        await tap('6')
        await tap('1')
        g = await step(36)
        assert.ok(g.puzzle.mistakes > 0)
      }
      if (!full) g = await step(2)
      assert.equal(g.ticks, Math.round(g.time * 60))
      if (preview) {
        if (mode === 'photo' && role === 'visitor') g = await step(57)
        if (mode === 'ritual' && role === 'visitor') g = await step(82)
        if (mode === 'mischief' && role === 'ghost') g = await step(13)
        await shot(id)
        await tap('Escape')
        await page.waitForSelector('#modes')
        await page.waitForFunction(() => !document.pointerLockElement)
        continue
      }
      const held = new Set()
      let reportAt = 10
      while (g.view === 'playing' && g.time < 99) {
        if (g.time >= reportAt) {
          console.log(id, reportAt + 's', g.phase, g.collected, 'items,', g.photo?.count ?? 0, 'photos')
          reportAt += 10
        }
        if (full && g.trick?.carry && !g.hidden) await capture(id + '-carry')
        const input = full ? ghostPlay(g) : playParty(g)
        if (
          id === 'ritual-ghost' &&
          g.puzzle.step === 1 &&
          g.puzzle.accepted &&
          g.time > 5 &&
          !checks.has('follow')
        ) {
          input.taps.push('KeyR')
          checks.add('follow')
        }
        if (!full && id === 'photo-ghost' && g.time > 2.7 && g.hidden && !checks.has('pop')) {
          checks.add('pop')
          input.taps.push('Space')
        }
        if (!full && id === 'mischief-ghost') {
          if (g.time > 0.52 && !checks.has('warp')) {
            checks.add('warp')
            input.taps.push('KeyQ')
          }
          if (g.time > 1.46 && g.hidden) input.taps.push('KeyE')
          if (g.trick.carry && g.time > 1.21) input.taps.push('KeyH')
          if (g.time > 2 && g.trick.lures === 0) input.taps.push('Digit7')
          if (g.time > 4 && !checks.has('scared')) {
            input.taps.push('Space')
            checks.add('scared')
          }
        }
        for (const c of commandsFor(input, held)) {
          if (c.type === 'look') {
            const dx = Math.round(c.dx / 0.00227),
              dy = Math.round(c.dy / 0.00227)
            if (dx || dy)
              await page.evaluate(
                ([movementX, movementY]) =>
                  document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY })),
                [dx, dy]
              )
          }
          if (c.type === 'tap') {
            if (c.code === 'Space' && id === 'photo-visitor') await page.mouse.click(640, 360)
            else await tap(c.code)
          }
          if (c.type === 'up') await page.keyboard.up(c.code)
          if (c.type === 'down') await page.keyboard.down(c.code)
        }
        if (
          g.time > 0.38 &&
          (mode !== 'ritual' || role === 'ghost' || g.time > 2.7) &&
          (mode !== 'photo' || role === 'ghost' || g.photo.inFrame)
        )
          await capture(id)
        if (
          id === 'ritual-visitor' &&
          g.puzzle.accepted &&
          g.objective?.distance < 5 &&
          [1, 2].includes(g.puzzle.step)
        )
          await capture(id + '-' + g.objective.id)
        if (g.puzzle?.offerings.length === 1) await capture(id + '-offer')
        if (g.puzzle?.ceremony > 2.57) await capture(id + '-ceremony')
        if (g.photo?.freeze && !g.ending && g.photo.freeze < 1.88) await capture(id + '-frozen')
        if (g.visitors.some((v) => v.fainted && v.faintLeft < 4.38)) await capture(id + '-faint')
        if (id === 'mischief-visitor' && g.trick.stashes && !checks.has('map')) {
          await page.keyboard.down('Tab')
          g = await step(2)
          await capture('map')
          await page.keyboard.up('Tab')
        }
        const n = full
          ? g.photo
            ? 3
            : 15
          : g.phase === 'ceremony' || g.ending || timedGhost || g.phase === 'offer' || g.photo?.freeze
            ? 4
            : 1
        g = await step(n)
      }
      for (const k of held) await page.keyboard.up(k)
      console.log(
        id,
        g.time.toFixed(2),
        g.result,
        g.highlights.map((m) => m.reason)
      )
      assert.equal(g.view, 'finished')
      assert.equal(g.result.winner, mode === 'ritual' ? 'all' : role)
      assert.ok(g.result.won)
      if (mode === 'ritual') assert.deepEqual(g.puzzle.offerings, ['photo', 'letter', 'thread', 'lantern'])
      if (id === 'photo-visitor') assert.equal(g.photo.count, g.photo.target)
      if (timedGhost) assert.equal(g.remaining, 0)
      if (id === 'photo-ghost')
        assert.ok(full ? g.highlights.some((e) => e.kind === 'faint') : checks.has('pop'))
      if (id === 'mischief-visitor') assert.equal(g.collected, 5)
      if (id === 'mischief-ghost') {
        assert.ok(g.trick.stashes && g.trick.lures)
        if (full) {
          const { steals, stashes, lures } = g.trick
          assert.ok(stashes >= 2 && g.rescues > 0)
          console.log('Full round', { steals, stashes, lures, rescues: g.rescues })
        }
      }
      await page.waitForSelector('#modal-title')
      const expectedTitle = { all: '全员胜利', ghost: '鬼怪胜利', visitor: '游客胜利' }
      assert.equal(await page.locator('#modal-title').textContent(), expectedTitle[g.result.winner])
      if (timedGhost) {
        const duration = full ? (mode === 'photo' ? '01:30' : '01:25') : '00:10'
        assert.ok((await page.locator('.film-info').textContent()).includes(duration))
      }
      const clips = page.locator('.reel-row')
      assert.ok(g.highlights.length > 0 && g.highlights.length <= 3)
      assert.equal(await clips.count(), g.highlights.length)
      assert.ok(
        await clips.evaluateAll(async (buttons) => {
          const images = buttons.map((b) => b.querySelector('img'))
          await Promise.all(images.map((i) => i.decode()))
          return images.every((i) => i.naturalWidth === 480 && i.naturalHeight === 270)
        })
      )
      await capture(id + '-end')
      await clips.last().click()
      await page.waitForFunction(() => Number(document.querySelector('#playhead').value) > 1)
      await click('#reader')
      assert.equal(await clips.last().getAttribute('aria-pressed'), 'true')
      const frames = await page.evaluate(() => {
        const canvas = document.querySelector('#reader canvas')
        const head = document.querySelector('#playhead')
        function sample(t) {
          head.value = t
          head.dispatchEvent(new Event('input'))
          return canvas.toDataURL('image/jpeg')
        }
        const a = sample(0),
          b = sample(Math.floor(head.max / 2))
        return a.length > 4000 && b.length > 4000 && a !== b
      })
      assert.ok(frames, 'Scrubbing must draw different, non-empty frames')
      assert.deepEqual(await state(), g, 'The replay must not change the final state')
      if (id === 'mischief-ghost') {
        // Restart through the normal button after scrubbing. The previous
        // recording and round must be gone, the identity must be retained.
        await click('#dialog .modal-actions .primary')
        await page.waitForFunction(
          () => __house.view === 'playing' && document.pointerLockElement?.id === 'world'
        )
        const again = await step(2)
        assert.equal(again.mode, g.mode)
        assert.equal(again.role, g.role)
        assert.equal(again.ghostType, g.ghostType)
        assert.equal(again.ticks, 4)
        assert.equal(again.result, null)
        assert.deepEqual(again.highlights, [])
        assert.equal(again.trick.steals, 0)
        await tap('Escape')
      } else if (id === 'photo-visitor') await tap('Escape')
      else await click('#dialog .modal-actions button:first-child')
      await page.waitForSelector('#modes')
      await page.waitForFunction(() => !document.pointerLockElement)
      assert.deepEqual(await state(), { view: 'menu' })
      assert.deepEqual(errors, [])
    }
  }
  assert.deepEqual(errors, [])
  console.log('Party controls, menus and local assets passed with no browser errors')
} finally {
  await browser.close()
}
