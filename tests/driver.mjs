// The driver reads the current game in development builds. Steering and movement go through normal controls.
export async function attachDriver(page) {
  await page.evaluate(async () => {
    // Rebuild a read-only view from public data. The driver never imports the game entry point.
    const { Route } = await import(new URL('src/route.js', location.href).href)
    window.session = () => {
      const g = window.__house
      if (!g?.mode) return null
      const byId = new Map(g.props.map((p) => [p.id, p]))
      return {
        ...g,
        byId,
        hunter: { ...g.hunter, target: byId.get(g.hunter.target) },
        warp: g.cooldowns.warp,
        traps: g.props.filter((p) => p.type === 'trap'),
        route: new Route(g.route, []),
      }
    }
    window.aim = (target, height) => {
      const p = session().player
      const dist = Math.hypot(target.x - p.x, target.z - p.z)
      const dy = Math.atan2(height - p.y, dist)
      const dx = Math.atan2(p.x - target.x, p.z - target.z)
      const turn = Math.atan2(Math.sin(p.yaw - dx), Math.cos(p.yaw - dx))
      document.dispatchEvent(
        new MouseEvent('mousemove', {
          movementX: Math.round(turn / 0.00227),
          movementY: Math.round((p.pitch - dy) / 0.00227),
        })
      )
    }
    window.inspect = () => {
      const g = session()
      return {
        mode: g.mode,
        pos: [g.player.x, g.player.z],
        time: g.time,
        at: g.progress,
        d: g.visitor.d,
        triggered: g.traps.filter((o) => o.used).map((o) => o.kind),
        scares: g.hunter.phase,
      }
    }
  })
}

export async function steer(page) {
  await page.evaluate(() => {
    let floor = -1
    function follow() {
      const g = session()
      if (!g || g.ending) return
      const dest = g.route.at(g.progress + 0.716)
      aim(dest, 1.56)
      if (((g.progress / 8) | 0) !== floor) {
        floor = (g.progress / 8) | 0
        console.log('Progress', JSON.stringify(inspect()))
      }
      requestAnimationFrame(follow)
    }
    follow()
  })
}
