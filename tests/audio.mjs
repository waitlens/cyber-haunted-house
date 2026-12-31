// Render through Chrome's actual compressor, stereo panners, room and mute gain.
import assert from 'node:assert/strict'
import { launch, errorsOn, url } from '../tools/browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage()
  const errors = errorsOn(page)
  await page.goto(url)
  const result = await page.evaluate(async () => {
    const { Effects } = await import(new URL('src/audio.js',location.href).href)
    const rate = 24000
    const context = new OfflineAudioContext(2, 4 * rate, rate)
    const settings = { volume: 0.65, sound: true }
    const sounds = new Effects(settings)
    sounds.setup(context)
    sounds.ambience(true)
    sounds.play('step', { pan: -0.62 })
    sounds.play('emerge', { pan: -0.81 })
    const active = sounds.loops.size
    const mute = context.suspend(0.86), unmute = context.suspend(1.4), leave = context.suspend(2.4)
    const rendering = context.startRendering()
    await mute
    settings.sound = false
    sounds.apply()
    sounds.play('scream')
    await context.resume()
    await unmute
    settings.sound = true
    sounds.apply()
    sounds.play('step', { light: true, pan: 0.62 })
    sounds.play('gate', { pan: 0.78 })
    await context.resume()
    await leave
    sounds.ambience(false)
    await context.resume()
    const audio = await rendering
    function rms(start, end) {
      return [0, 1].map(channel => {
        const slice = audio.getChannelData(channel).subarray(rate * start, rate * end)
        const sum = slice.reduce((s, n) => s + n * n, 0)
        return Math.sqrt(sum / slice.length)
      })
    }
    return {
      active, stopped: sounds.loops.size === 0,
      left: rms(0.08, 0.47), muted: rms(1.17, 1.39),
      right: rms(1.51, 2.03), after: rms(3.68, 4),
    }
  })
  assert.equal(result.active, 5)
  assert.ok(result.stopped)
  assert.ok(result.left[0] > 0.002 && result.left[0] > result.left[1])
  assert.ok(result.right[1] > 0.002 && result.right[1] > result.right[0])
  assert.ok(Math.max(...result.muted) < 0.00001)
  assert.ok(Math.max(...result.after) < 0.0001)
  assert.deepEqual(errors, [])
  console.log('Web Audio stereo, mute, resume and scene fade passed', result)
} finally {
  await browser.close()
}
