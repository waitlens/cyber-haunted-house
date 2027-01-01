import {
  ahead,
  clamp,
  clearLine,
  decay,
  diffAngle,
  dir,
  distance,
  facing,
  onPlan,
  point,
  pointBlocked,
  walls,
} from './level.js'
import { noises } from './cast.js'
import { frighten, lure } from './guests.js'
import { startle } from './modes/frights.js'

function wallSource(s, p) {
  let best,
    min = Infinity
  for (const w of walls) {
    const q = ahead(w, dir(w), 0.24)
    const axis = w.turn % 2 ? 'z' : 'x'
    q[axis] = clamp(p[axis], w[axis] - 1.7, w[axis] + 1.7)
    const cost = distance(q, p) + 0.62 * Math.abs(diffAngle(p.yaw + Math.PI, facing(p, q)))
    if (cost < min && clearLine(p, q, s.sightBlocks)) {
      best = q
      min = cost
    }
  }
  return best ?? point(p)
}

// A sound is a world-space event. False footsteps travel on the floor,
// with a separate panned transient and a distinct point of investigation.
export function noise(s, index, origin = s.player) {
  const sound = noises[index]
  if (s.cooldowns[sound.id]) return s.notify('等回声散去', 0.95)
  s.soundIndex = index
  s.cooldowns[sound.id] = sound.cooldown
  if (s.round) s.round.attacks++
  if (s.round?.trick && sound.id === 'footsteps') s.round.trick.lures++
  const p = sound.id === 'knock' ? wallSource(s, origin) : point(origin)
  let last = p
  if (sound.id === 'footsteps') {
    for (let i = 0; i < 6; i++) {
      const q = ahead(p, origin.yaw + Math.PI, 0.63 * i)
      if (clearLine(p, q, s.sightBlocks, 0.1)) last = q
      s.echoes.push({ at: s.time + i * 0.29, source: last })
    }
  } else s.play(sound.id, s.localSound(p))
  s.soundSource = { ...last, kind: sound.id, left: 1.85 }
  lure(s, last, sound.fear, sound.radius, sound.id)
  if (s.asGhost)
    s.notify(
      sound.name + ' · ' + (s.guests.some((g) => g.state === 'search') ? '有人循声而来' : '回声未散'),
      1.35
    )
}

function viewpoint(s, g) {
  return s.asGhost ? { ...point(g), angle: g.angle } : { ...point(s.player), angle: s.player.yaw + Math.PI }
}

function shadowPoint(s, eye, behind) {
  const side = s.random() < 0.5 ? 1 : -1
  const edge = !s.asGhost && s.focus ? 0.24 : 0.46
  const offsets = behind ? [Math.PI, 2.77, -2.77, 2.34, -2.34] : [side * edge, -side * edge]
  const p = s.player
  let best,
    min = Infinity
  for (const r of behind ? [1.93, 1.47, 1.12, 0.82] : [3.6, 3.04, 2.55, 2.1, 1.65]) {
    for (const a of offsets) {
      const pos = ahead(eye, eye.angle + a, r)
      if (!onPlan(pos) || pointBlocked(pos, s.walkBlocks, 0.22) || !s.lineOfSight(pos, eye)) continue
      if (!s.asGhost) return pos
      // Prefer a place where the ghost player can also see the reveal.
      // A friend in the foreground can obscure the entire silhouette.
      const view = facing(p, pos)
      const depth = distance(p, pos)
      const dev = Math.abs(diffAngle(view, p.yaw + Math.PI))
      let cost = 8 * Math.max(0, dev - 0.68) + 0.31 * dev + Math.abs(depth - 3.6) * 0.16
      if (!clearLine(p, pos, s.walkBlocks, 0.03)) cost += 3
      if (!clearLine(eye, pos, s.walkBlocks, 0.03)) cost += 4
      for (const g of s.guests) {
        if (g.state === 'leave') continue
        if (distance(g, pos) < 0.52) cost += 7
        const d = distance(g, p)
        const angle = diffAngle(view, facing(p, g))
        if (d > 0.35 && d < depth && Math.cos(angle) > 0)
          cost += 6 * Math.max(0, 0.77 - d * Math.abs(Math.sin(angle)))
      }
      if (cost < min) {
        min = cost
        best = pos
      }
    }
  }
  return best
}

export function manifest(s, behind) {
  const kind = behind ? 'behind' : 'edge'
  if (s.cooldowns[kind] || s.apparition) {
    if (s.asGhost) s.notify('上一道影子尚未散尽', 1)
    return false
  }
  if (!s.asGhost && !s.lamp && !behind) return false
  let g, origin, spot
  const candidates = s.asGhost
    ? (s.tracked ? [s.tracked] : s.guests)
        .filter((g) => !g.faint && g.state !== 'leave' && distance(s.player, g) < 13)
        .sort((a, b) => distance(s.player, a) - distance(s.player, b))
    : [s.player]
  if (!candidates.length) {
    s.notify('游客太远，靠近至 13 米以内')
    return false
  }
  for (const guest of candidates) {
    origin = viewpoint(s, guest)
    spot = shadowPoint(s, origin, behind)
    if (spot) {
      g = guest
      break
    }
  }
  if (!spot) {
    if (s.asGhost) s.notify(behind ? '游客身后没空位，等他们走远一点' : '靠近手电照得到的空地')
    return false
  }
  s.apparition = {
    ...spot,
    kind,
    origin: origin.angle,
    guest: s.asGhost ? g.id : 0,
    age: 0,
    life: behind ? 4.3 : 1.04,
    visible: !behind,
    seen: false,
    angle: facing(spot, g),
  }
  s.cooldowns[kind] = behind ? 8 : 6
  if (s.round) s.round.attacks++
  if (behind) {
    s.play('whisper', s.localSound(spot))
    if (s.asGhost) {
      g.look = facing(g, spot)
      g.state = 'turn'
      if (s.round) g.flinch = 0.53
      g.path = []
      g.timer = 2
      s.notify(g.name + '身后 · 等待回头', 1.46)
    } else {
      s.notify('……身后的脚步停了', 1.82)
    }
  } else if (s.asGhost) s.notify(g.name + ' · 手电光缘', 1.15)
  return true
}

function project(s, dt) {
  const a = s.apparition
  a.age += dt
  const g = s.asGhost ? s.guests[a.guest - 1] : s.player
  if (g.faint || g.state === 'leave' || (!s.asGhost && s.ambush) || a.age > a.life) {
    s.apparition = null
    return
  }
  const eye = viewpoint(s, g)
  const behind = a.kind === 'behind'
  // Require a genuine reversal, not just a sideways glimpse in a wide
  // field of view. A glance that never turns back reveals nothing.
  const turned = Math.abs(diffAngle(eye.angle, a.origin)) > 1.79
  const angle = Math.abs(diffAngle(eye.angle, facing(eye, a)))
  const d = distance(eye, a)
  const depth = Math.max(0.01, d * Math.cos(angle))
  const height = s.ghostType === 'crawler' ? 0.78 : 1.88
  // Looking straight down at the phone or up at a ceiling should not
  // count as seeing a face behind you, even when the yaw is correct.
  const inFrame =
    s.asGhost ||
    (g.pitch < Math.atan2(height - g.y, depth) + 0.61 && g.pitch > Math.atan2(0.12 - g.y, depth) - 0.61)
  a.visible =
    angle < 0.78 &&
    inFrame &&
    (!behind || turned) &&
    s.lineOfSight(a, eye) &&
    (behind || s.asGhost || s.lamp) &&
    d > 0.42
  if (a.visible && !a.seen) {
    a.seen = true
    a.life = Math.min(a.life, a.age + (behind ? 1.29 : 0.94))
    const strength = behind ? 0.4 : 0.27
    if (s.round) {
      startle(s, g, a, behind ? 0.51 : 0.4)
      s.notify(g.name + (behind ? '真的回头了！' : '看见了光边的影子'), 1.31)
    } else if (s.asGhost) {
      g.fear = Math.min(1, g.fear + strength * g.role.sensitivity)
      g.look = behind ? facing(g, a) : eye.angle
      g.path = []
      g.state = 'watch'
      g.timer = behind ? 1.38 : 0.94
      s.notify(g.name + (behind ? '回头了' : '看见了残影') + ' · 趁现在出击', 1.4, 'alert')
    } else {
      s.fear = Math.min(1, s.fear + strength)
      s.static = 0.18
    }
    s.play(behind ? 'gasp' : 'warp', s.localSound(a))
  }
  a.angle = facing(a, g)
}

export function special(s) {
  if (s.disguised) return reveal(s)
  if (s.cooldowns.special) return s.notify('本领尚未恢复', 1)
  const p = s.player
  if (s.ghostType === 'paper') {
    if (s.surface !== 'floor') return s.notify('先落地，再装成纸人')
    s.disguised = true
    s.notify('收起声息 · 出击破除伪装', 1.56)
  } else if (s.ghostType === 'crawler') {
    s.frenzy = 3.43
    lure(s, p, 0.39, 10.5, 'rattle')
    s.notify('嘎…… · 攀行加快', 1.56)
  } else {
    const g = s.tracked ?? s.nearestGuest(p, true)
    if (!g || g.state === 'leave' || distance(p, g) > 8.55 || !s.lineOfSight(p, g))
      return s.notify('发梢够不着，靠近看得见的游客')
    if (g.immune || g.steady) return s.notify(g.name + '还在惊慌中，按 Z 切换游客')
    s.hair = { id: g.id, left: 1.72, from: point(p) }
    if (s.round) startle(s, g, p, 0.36, 'hair')
    else g.fear = clamp(g.fear + 0.32, 0, 1)
    // A snare primes a jump. Unlike a full fright it does not grant immunity.
    g.state = g.faint ? 'faint' : 'freeze'
    if (s.round && !g.faint) g.flinch = 1.2
    g.path = []
    g.timer = g.reactionTime = 1.69
    g.look = facing(g, p)
    g.threat = point(p)
    g.startled = g.fear
    s.notify('发缚 · ' + g.name + '被湿发缠住', 1.48, 'alert')
  }
  s.cooldowns.special = s.ghost.cooldown
  if (s.round && s.ghostType !== 'paper') s.round.attacks++
  s.play(s.ghost.sound)
}

export function reveal(s) {
  s.disguised = false
  for (const g of s.guests) g.fooled = false
  s.play('paper')
  s.notify('纸衣裂开了', 0.92)
}

export function haunting(s, dt) {
  for (const k in s.cooldowns) s.cooldowns[k] = decay(s.cooldowns[k], dt)
  s.frenzy = decay(s.frenzy, dt)
  if (s.hair && (s.hair.left -= dt) <= 0) s.hair = null
  if (s.apparition) project(s, dt)
  if (s.soundSource && (s.soundSource.left -= dt) <= 0) s.soundSource = null
  while (s.echoes[0]?.at <= s.time) s.play('step', s.localSound(s.echoes.shift().source))
  if (s.round) return
  if (!s.asGhost || s.hidden || s.phase || s.possession || s.strike) return
  // A stationary paper performer passes as set dressing. A moving figure
  // attracts attention only inside the phone beam or at very short range.
  if (s.time < s.attentionAt) return
  s.attentionAt = s.time + 0.29
  for (const g of s.guests) {
    const d = distance(g, s.player)
    if (g.state === 'leave' || d > 4.75 || g.immune || !s.lineOfSight(s.player, g)) continue
    const dev = Math.abs(diffAngle(facing(g, s.player), g.angle))
    if (s.disguised) {
      if (d < 3.3 && dev < 0.85 && !g.fooled) {
        g.fooled = true
        g.look = facing(g, s.player)
        g.timer = 1.26
        g.path = []
        g.state = 'watch'
        s.notify(g.name + '把你当成了道具', 1.25)
      }
    } else {
      if (d < 1.05 || (dev < 0.46 && s.surface === 'floor' && s.moving)) {
        g.fear = Math.min(1, g.fear + 0.038)
        if (g.fear > 0.76 && g.state === 'walk') frighten(s, g, 'freeze', s.player, 0.09)
      }
      g.fooled = false
    }
  }
}
