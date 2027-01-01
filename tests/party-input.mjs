// A small player for the recording examples. It can only see window.__house.
// Each decision is translated into regular mouse and keyboard events.
export function playParty(g) {
  const taps = []
  const keys = []
  const p = g.player
  const range = (q) => Math.hypot(p.x - q.x, p.z - q.z)
  const aim = (q, y = 1.41) => {
    const yaw = Math.atan2(p.x - q.x, p.z - q.z)
    const pitch = Math.atan2(y - p.y, Math.max(0.4, range(q)))
    return {
      dx: Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw)),
      dy: p.pitch - pitch,
    }
  }
  if (g.result || g.phase === 'ceremony' || (g.visitor.fainted && g.role === 'visitor')) return { taps, keys }
  if (g.role === 'ghost') {
    if (g.mode === 'ritual' && g.clue && !g.puzzle.accepted) {
      const clue = g.clue
      if (clue.knocks && g.signal?.knocks !== clue.knocks) taps.push('Digit' + clue.keys[0])
      else if (g.signal?.mark !== clue.mark) taps.push('Digit' + clue.mark)
    }
    return { taps, keys }
  }
  if (g.phase === 'offer') {
    if (g.signal?.mark && g.puzzle.accepted) taps.push('Digit' + g.signal.mark)
    return { taps, keys }
  }
  if (g.mode === 'photo' && g.photo.freeze) return { taps, keys }
  if (g.mode === 'photo' && g.photo.visible && range(g.ghost) < 8.35) {
    if (g.photo.inFrame && !g.photo.shutter) taps.push('Space')
    const y = g.ghost.onCeiling ? 2.97 : g.ghostType === 'crawler' ? 0.48 : 1.21
    return { taps, keys, look: aim(g.ghost, y) }
  }
  const obj = g.objective
  if (!obj) return { taps, keys }
  if (obj.clear && range(obj) < 1.45) {
    if (g.mode !== 'photo') taps.push('KeyE')
    return { taps, keys, look: aim(obj, 1.12) }
  }
  const dest = obj.path.slice(1).find((q) => range(q) > 0.055) ?? obj
  keys.push('KeyW')
  if (range(dest) > 1.58) keys.push('ShiftLeft')
  return { taps, keys, look: aim(dest, 1.58) }
}

export function commandsFor(input, held) {
  const commands = []
  if (input.look) commands.push({ type: 'look', ...input.look })
  for (const k of held)
    if (!input.keys.includes(k)) {
      commands.push({ type: 'up', code: k })
      held.delete(k)
    }
  for (const k of input.keys)
    if (!held.has(k)) {
      commands.push({ type: 'down', code: k })
      held.add(k)
    }
  for (const code of input.taps) commands.push({ type: 'tap', code })
  return commands
}

// Optional unshortened games. Decide at 10 Hz in photo and 2 Hz in mischief.
// This deliberately uses the public HUD observations like any other driver.
export function ghostPlay(g) {
  const taps = []
  const done = { taps, keys: [] }
  if (g.ending) return done
  const cd = g.cooldowns
  if (g.photo) {
    const p = g.photo
    if (g.ticks === 0) taps.push('KeyE')
    else if (g.ticks === 156) taps.push('Space')
    else if (!p.freeze && !p.exposed) {
      if (g.hidden) {
        if ((p.heat > 0.6 || p.focused > 0.45) && !p.shield) taps.push('KeyE')
        else if (g.ticks % 306 === 0) taps.push('KeyQ')
      } else if (p.aim > 0.44 || (p.heat < 0.12 && !cd.warp)) taps.push('KeyQ')
    }
    return done
  }
  if (g.trick.carry) {
    if (!cd.warp && g.trick.carry > 1.5) taps.push('KeyQ')
    if (g.trick.carry < 1.5) taps.push('KeyH')
    return done
  }
  const close = g.visitors.some((v) => Math.hypot(v.x - g.player.x, v.z - g.player.z) < 5)
  if (g.hidden && close) taps.push('Space')
  if (!g.trick.cooldown && g.time > 3) taps.push('KeyH')
  if (!close && !cd.warp) taps.push('KeyQ')
  if (close && !cd.scare && !g.hidden) taps.push('Space')
  for (const [key, cooldown] of [
    ['KeyR', 'special'],
    ['KeyG', 'behind'],
    ['KeyV', 'edge'],
    ['Digit7', 'footsteps'],
    ['Digit6', 'whisper'],
  ]) {
    if (!cd[cooldown] && close) taps.push(key)
  }
  if (g.ticks % 180 === 30) taps.push('Digit' + (1 + (Math.floor(g.ticks / 180) % 4)))
  return done
}
