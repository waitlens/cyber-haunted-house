// Local art review camera. All screenshots use the actual renderer and authored layout.
import { launch, url, errorsOn } from './browser.mjs'
import { mkdir } from 'node:fs/promises'

const gallery = {
  'resident-longhair': 'longhair',
  'resident-paper': 'paper',
  'resident-crawler': 'crawler',
  14: 'puppets',
  'rise-1.35': 'crawl',
  projector: 'mirror',
  tv: 'television',
  altar: 'altar',
  well: 'well',
  'ghostexit-33': 'stairs',
}
const forDocs = process.argv.includes('--gallery')
if (forDocs) await mkdir('docs/stills', { recursive: true })
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = errorsOn(page)
  await page.goto(url)
  await page.evaluate(async () => {
    const { Engine, loadModels } = await import(new URL('src/render/engine.js', location.href).href)
    const { Session } = await import(new URL('src/simulation.js', location.href).href)
    const { defaultLayout, propTypes, gates } = await import(new URL('src/level.js', location.href).href)
    document.getElementById('menu').hidden = true
    document.getElementById('stage').hidden = false
    const engine = new Engine(document.getElementById('world'))
    await loadModels()
    let role
    window.photo = (tag) => {
      const [which, modifier] = tag.split('-')
      const ghostType = which === 'resident' ? modifier : 'longhair'
      const mode = tag.includes('ghost') ? 'ghost' : 'visitor'
      const game = new Session(mode, defaultLayout(), undefined, { seed: 407, ghostType })
      if (mode + ghostType !== role) {
        role = mode + ghostType
        engine.bind(game, { quality: 'medium', brightness: 1, shake: false })
      }
      engine.sim = game
      game.time = 1
      const p = game.player
      function look(x, z, toX, toZ, h = 1.57) {
        Object.assign(p, {
          x,
          z,
          yaw: Math.atan2(x - toX, z - toZ),
          pitch: Math.atan2(h - p.y, Math.hypot(x - toX, z - toZ)),
        })
      }
      function place(d, angle = 0) {
        const at = game.route.at(d),
          to = game.route.at(d + 1.11)
        look(at.x, at.z, to.x, to.z)
        p.yaw += angle
      }
      if (which === 'resident') {
        // An ordinary wandering encounter, seen through the visitor's phone.
        const crawling = ghostType === 'crawler'
        const z = 16.047
        look(0.13, z + (crawling ? 1.91 : 2.19), 0, z, crawling ? 0.48 : 1.17)
        game.time = ghostType === 'paper' ? 2.83 : crawling ? 1.83 : 0.78
        game.hunter.roam = { x: 0, z, angle: 0.09, age: 0.4, duration: 2.65, surface: 'floor' }
      } else if (Number.isFinite(Number(which))) {
        place(Number(which), Number(modifier) || 0)
      } else if (
        ['projector', 'tv', 'well', 'altar', 'desk', 'umbrella', 'strobe', 'scanner'].includes(which)
      ) {
        const target = game.props.find((o) => o.kind === which)
        const a = (target.turn * Math.PI) / 2
        const d = which === 'tv' ? 1.76 : 2.64
        look(target.x + d * Math.sin(a), target.z + d * Math.cos(a), target.x, target.z, propTypes[which].aim)
        if (modifier !== 'off' && propTypes[which].type === 'trap') {
          game.trigger(target)
          target.active -= 1.4
          game.static = 0
        }
      } else if (which === 'ghostexit') {
        look(31.86, 3.9, 32, -1.9, 1.26)
        for (let i = 0; i < 30 * 130 && !game.guests.some((g) => g.departing); i++) game.tick(1 / 30)
        for (let i = 0; i < Number(modifier ?? 33); i++) game.tick(1 / 30)
      } else if (which === 'ghostclose') {
        look(0, 14.8, 0, 16.18, 1.48)
        Object.assign(game.visitor, {
          x: 0,
          z: 16.18,
          angle: Math.PI,
          state: modifier ?? 'wait',
          timer: 0.62,
          reactionTime: 1.17,
        })
        if (modifier === 'blink') game.time = 1.36
      } else if (which === 'record') {
        place(32)
        game.ar = 3.1
      } else if (which === 'film') {
        place(1.4)
        game.lamp = false
      } else if (['locker', 'vent', 'doll'].includes(which)) {
        const target = game.hides.find((o) => o.kind === which)
        game.hunter.target = target
        look(target.x + 2.45, target.z + 0.35, target.x, target.z, propTypes[which].aim)
        if (modifier === 'open') {
          game.hunter.target = null
          target.open = 1
          target.reveal = 1
        }
      } else if (['side', 'dolljump', 'rise', 'rush'].includes(which)) {
        const type = { side: 'locker', dolljump: 'doll', rise: 'vent', rush: 'locker' }[which]
        const target = game.hides.find((o) => o.kind === type)
        place(target.nearest.d - (which === 'rise' ? 2.44 : 1.1))
        game.hunter.strategy = which === 'side' ? '侧袭' : which === 'rush' ? '突进' : '伏击'
        game.ambushPlayer(target)
        target.open = 1
        if (which === 'rise') p.pitch = -0.389
        game.ambush.elapsed = Number(modifier) || 0.534
        game.static = 0.047
        game.shock = 0.55
        game.fear = 0.65
      }
      game.refresh()
      if (which !== 'ghostexit')
        game.gateOpen = gates.map((g) => (!g.end && Math.hypot(p.x - g.x, p.z - g.z) < 3.12 ? 1 : 0))
      game.syncDoors()
      engine.draw()
      console.log(tag, engine.renderer.info.render.triangles, engine.renderer.info.render.calls)
    }
  })
  const tags = forDocs
    ? Object.keys(gallery)
    : process.argv.length > 2
      ? process.argv.slice(2)
      : ['locker', 'vent', 'doll', 'side', 'dolljump', 'rise', 'rush']
  for (const tag of tags) {
    await page.evaluate((tag) => photo(tag), tag)
    await page.waitForTimeout(165)
    await page.screenshot(
      forDocs
        ? { path: 'docs/stills/' + gallery[tag] + '.jpg', quality: 92 }
        : { path: '/tmp/inspect-' + tag + '.png' }
    )
  }
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
