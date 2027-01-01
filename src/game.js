// Transport boundary. A host only needs the initial layout, a seed and a
// stream of plain commands. The state is advanced in place and returned.
// Presentation events leave the simulation through an outbox, never a clock.
import { Session } from './simulation.js'

export function createGame({ mode = 'classic', role, layout, seed = 407, ghostType, withFriends, duration }) {
  const outbox = []
  const s = new Session(role, layout, (name, detail) => outbox.push({ name, detail }), {
    gameMode: mode,
    seed,
    ghostType,
    withFriends,
    duration,
  })
  s.outbox = outbox
  s.accumulator = 0
  s.ticks = 0
  return s
}

export function update(s, commands = [], dt = 0) {
  if (!Number.isFinite(dt) || dt < 0)
    throw new RangeError('dt must be a finite, non-negative number of seconds')
  if (s.finished) return s
  for (const cmd of commands) {
    switch (cmd.type) {
      case 'look':
        s.look(cmd.dx, cmd.dy)
        break
      case 'down':
        if (!s.heldKeys.has(cmd.code)) s.action(cmd.code)
        s.heldKeys.add(cmd.code)
        break
      case 'up':
        s.heldKeys.delete(cmd.code)
        if (cmd.code === 'Mouse2') s.focus = false
        break
      case 'tap':
        s.action(cmd.code)
        break
      case 'clear':
        s.heldKeys.clear()
        s.focus = false
        break
    }
  }
  const keys = s.heldKeys
  const dx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))
  const dy = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'))
  const step = 1 / 60
  s.accumulator += dt
  while (s.accumulator >= step - 1e-10 && !s.finished) {
    if (dx || dy) s.look(dx * 1.89 * step, dy * 1.54 * step)
    s.tick(step)
    s.ticks++
    s.accumulator -= step
  }
  return s
}
