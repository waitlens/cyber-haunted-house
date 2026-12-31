import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { BOUNDS } from '../src/level.js'
import { poseGhost } from '../src/render/characters.js'
import { bakeLights } from '../src/render/light.js'
import { timecode } from '../src/render/displays.js'
import { Effects } from '../src/audio.js'

test('the exported rig holds poses, plants alternating hands and stands back up', async () => {
  const bytes = await readFile(new URL('../public/models/ghost.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const body = scene.children[0]
  body.joints = {}
  body.traverse(joint => { body.joints[joint.name] = joint })
  const height = name => body.joints[name].getWorldPosition(new Vector3()).y
  const poseAt = (t, crouch) => {
    body.position.y = crouch ? -0.426 : 0
    poseGhost(body, t, 1, crouch)
    return body.joints.face.quaternion.toArray()
  }
  assert.deepEqual(poseAt(1.01, false), poseAt(1.115, false))
  assert.notDeepEqual(poseAt(1.01, false), poseAt(1.13, false))
  assert.deepEqual(poseAt(1.51, true), poseAt(2.1, true))
  let left = false, right = false
  for (let n = 0; n < 68; n++) {
    poseAt(n / 8, true)
    const l = height('wristL'), r = height('wristR')
    assert.ok(Math.min(l, r) > 0.04 && Math.min(l, r) < 0.068, `frame ${n}`)
    assert.ok(Math.max(l, r) < 0.125 && height('face') < 0.56)
    left ||= l > r + 0.036
    right ||= r > l + 0.036
  }
  assert.ok(left && right)
  poseAt(1, false)
  assert.ok(height('face') > 1.47 && height('wristR') > 0.76)
  assert.equal(body.joints.knees.rotation.x, 0)
})

test('a custom cabinet throws a shadow away from the light without dimming the near side', () => {
  const lights = [{ x: 1, y: 2.2, z: 18, tint: [1, 0.91, 0.82], reach: 5, power: 1.2 }]
  const empty = bakeLights(lights, [])
  const furnished = bakeLights(lights, [{ kind: 'locker', x: -0.22, z: 18, turn: 0 }])
  const irradiance = (map, x) => {
    const { width, data } = map.image
    const scale = width / BOUNDS.width
    const i = Math.floor((x - BOUNDS.left) * scale), j = Math.floor((18 - BOUNDS.top) * scale)
    return data[(i + j * width) * 4]
  }
  assert.ok(irradiance(furnished, -1.25) < 0.5 * irradiance(empty, -1.25))
  assert.ok(irradiance(furnished, 0.75) > 0)
  assert.equal(irradiance(furnished, 0.75), irradiance(empty, 0.75))
  empty.dispose()
  furnished.dispose()
})

test('the HUD and the handset share a real elapsed timecode', () => {
  assert.equal(timecode(0.99), '00:00:00')
  assert.equal(timecode(59.99), '00:00:59')
  assert.equal(timecode(60.2), '00:01:00')
  assert.equal(timecode(3663.83), '01:01:03')
})

test('the local Web Audio clips have finite, audible PCM and muted play starts no sources', () => {
  const effects = new Effects({ sound: false, volume: 0.6 })
  // Capture the same mono PCM passed to AudioBuffer.copyToChannel in the browser.
  effects.ctx = {
    createBuffer(channels, length, sampleRate) {
      assert.equal(channels, 1)
      return {
        sampleRate,
        copyToChannel(pcm, channel) {
          assert.equal(pcm.length, length)
          assert.equal(channel, 0)
          this.samples = pcm.slice()
        },
      }
    },
    createBufferSource() { assert.fail('muted') },
  }
  effects.play('emerge')
  assert.equal(effects.cache.size, 0)
  for (const name of [
    'step', 'barefoot', 'gate', 'creak', 'hum', 'heart', 'drop', 'rustle', 'whisper',
    'knock', 'drips', 'hair', 'paper', 'slam', 'lock', 'rattle', 'call', 'release', 'phase',
    'emerge', 'attack', 'scream', 'gasp', 'scanner', 'strobe', 'projector', 'tv',
  ]) {
    const buffer = effects.sample(name)
    assert.equal(effects.sample(name), buffer)
    let energy = 0, peak = 0
    for (const n of buffer.samples) {
      energy += n * n
      peak = Math.max(peak, Math.abs(n))
    }
    assert.ok(peak < 1 && energy / buffer.samples.length > 0.000001, name)
    if (name === 'hum') {
      assert.equal(buffer.samples.length, 6 * buffer.sampleRate)
      assert.ok(Math.abs(buffer.samples[0] - buffer.samples.at(-1)) < 0.003)
    }
  }
})
