import { launch, url, errorsOn } from './browser.mjs'
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errs = errorsOn(page)
  await page.goto(url)
  await page.evaluate(
    async ({ variant, height, frames }) => {
      const { Engine, loadModels } = await import(new URL('src/render/engine.js', location.href).href)
      const { Session } = await import(new URL('src/simulation.js', location.href).href)
      const { defaultLayout, gates, distance } = await import(new URL('src/level.js', location.href).href)
      document.getElementById('menu').hidden = true
      document.getElementById('stage').hidden = false
      const engine = new Engine(document.getElementById('world'))
      await loadModels()
      const r = engine.renderer,
        gl = r.getContext(),
        dbg = gl.getExtension('WEBGL_debug_renderer_info')
      console.log(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      const samples = []
      for (const mode of ['visitor', 'ghost']) {
        const game = new Session(mode, defaultLayout())
        engine.bind(game, { quality: 'low', brightness: 1, shake: true })
        r.setSize(Math.round((height * 16) / 9), height, false)
        engine.post.resize(Math.round((height * 16) / 9), height)
        if (variant.includes('order'))
          r.setOpaqueSort(
            (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id
          )
        if (variant.includes('linear')) {
          engine.mat.uniforms.grime.value.minFilter = 1007
          engine.mat.uniforms.grime.value.needsUpdate = true
        }
        if (variant.includes('nopost')) engine.post.draw = () => r.setRenderTarget(null)
        if (variant.includes('plain'))
          engine.env.scene.overrideMaterial = new (
            await import(new URL('node_modules/.vite/deps/three.js', location.href).href)
          ).MeshBasicMaterial({ color: 0xeeeeee })
        for (const [d, label] of mode === 'ghost'
          ? [[7.5, 'ghost']]
          : [
              [0, 'entry'],
              [3, 'mirror'],
              [9, 'gate'],
              [14, 'dolls'],
              [28.4, 'studio'],
              [37, 'ambush'],
              [42.2, 'lanterns'],
              [50, 'return'],
              [56, 'exhaust'],
            ]) {
          const p = game.player,
            at = game.route.at(d),
            to = game.route.at(d + 1.21)
          if (!game.asGhost) Object.assign(p, at, { yaw: Math.atan2(at.x - to.x, at.z - to.z) })
          game.time = d + 0.3
          game.progress = d
          game.gateOpen = gates.map((g) => (!g.end && distance(g, p) < 3.12 ? 1 : 0))
          game.syncDoors()
          if (label === 'ambush') {
            game.ambushPlayer(game.hides[5])
            game.ambush.elapsed = 0.52
            game.static = 0.21
          } else {
            game.ambush = null
            game.fear = 0
            game.shock = 0
            game.static = 0
          }
          game.props[0].active = label === 'mirror' ? 2 : 0
          let start
          for (let i = -5; i < frames; i++) {
            await new Promise(requestAnimationFrame)
            if (i === 0) start = performance.now()
            game.time += 0.025
            engine.draw()
          }
          await new Promise(requestAnimationFrame)
          const avg = (performance.now() - start) / frames
          console.log(
            label,
            r.info.render.triangles,
            r.info.render.calls,
            avg.toFixed(1) + 'ms',
            (1000 / avg).toFixed(1) + 'fps'
          )
          samples.push(avg)
        }
      }
      console.log('Mean time', samples.reduce((a, b) => a + b) / samples.length)
    },
    {
      variant: process.argv[2] || 'default',
      height: Number(process.argv[3]) || 382,
      frames: Number(process.argv[4]) || 22,
    }
  )
  if (errs.length) process.exitCode = 1
} finally {
  await browser.close()
}
