import { clamp, decay, diffAngle, distance, facing, point, roomIndex, zone } from '../level.js'
import { possess } from '../possession.js'
import { reveal } from '../haunting.js'
import { freezeTime, photoGoal } from './catalog.js'
import { moment } from './moments.js'
import { approach, flank, guide, updateParty, watch } from './party.js'
import { finish, floorSpot, nearest, spirit, team } from './shared.js'
import { boo, emerge, peek, shadow } from './spirit.js'

export function initPhoto(s) {
  const r = s.round
  r.phase = 'hide'
  r.photo = {
    count: 0,
    target: photoGoal,
    shots: [],
    freeze: 0,
    shield: 0,
    exposed: 0,
    shutter: 0,
    flash: 0,
    aim: 0,
    heat: 0,
    scan: 0,
    inFrame: false,
    visible: false,
    hint: null,
    traceAt: 7,
    nextAt: 0,
    allyAt: 0,
    focused: 0,
  }
  r.photo.visible = s.asGhost
  if (!s.asGhost) hide(s, 2.78, true)
  else {
    r.photo.shield = 2.83
    updateCover(s)
  }
}

function targetHeight(s) {
  const g = spirit(s)
  const low = s.ghostType === 'crawler'
  if (s.asGhost) return g.y
  return g.surface === 'ceiling' ? 3.41 - (low ? 0.44 : 1.15) : low ? 0.48 : 1.21
}

function framed(s, from, to, wide = false) {
  const human = from === s.player
  const d = distance(from, to)
  if (d > (human ? 8.6 : 7.8) || !s.lineOfSight(to, from)) return false
  const angle = human ? from.yaw + Math.PI : from.angle
  const yaw = Math.abs(diffAngle(angle, facing(from, to)))
  if (yaw > (wide ? 0.55 : 0.205) + Math.atan2(0.36, d)) return false
  if (!human) return true
  const pitch = Math.atan2(targetHeight(s) - from.y, d)
  return Math.abs(pitch - from.pitch) < (wide ? 0.6 : 0.207) + Math.atan2(0.56, d)
}

export function canPhotograph(s) {
  const p = s.round.photo
  return (
    !s.asGhost &&
    !s.player.faint &&
    !p.freeze &&
    !p.shield &&
    s.round.spirit.visible &&
    framed(s, s.player, s.round.spirit)
  )
}

function catchGhost(s, by) {
  const p = s.round.photo
  if (p.freeze || p.shield || s.round.result || by.faint) return
  const subject = spirit(s)
  const surface = s.asGhost ? s.surface : subject.surface
  const subjectRoom = zone(subject)
  p.shots.push({ id: by.id, name: by.name, time: s.time, ...point(subject), room: subjectRoom, surface })
  p.count++
  p.flash = 0.32
  p.freeze = freezeTime
  p.exposed = p.heat = p.aim = p.focused = 0
  p.inFrame = false
  s.round.phase = 'frozen'
  s.hair = s.apparition = null
  s.play('shutter', s.localSound(by))
  for (const g of s.guests) g.aim = 0
  if (s.asGhost) {
    s.strike = s.speed = 0
    s.moving = false
    s.notify(by.name + '拍到了你！定身 ' + freezeTime + ' 秒', 2.34, 'alert')
  } else {
    s.round.spirit.pose = 'frozen'
    s.notify(by.name + '拍到了！换个地方等它现身', 2, 'safe')
  }
  const captions = {
    longhair: '这张连头发都很清楚！',
    paper: '放大看看，符上写的什么？',
    crawler: '拍到了！这姿势真省地方！',
  }
  const label =
    surface === 'ceiling' ? '倒挂入镜' : ['抓到鬼影', '又拍到啦', '合影留念', '最后一张'][p.count - 1]
  const quote =
    surface === 'ceiling'
      ? '天花板上也得看镜头！'
      : p.count === 1
        ? captions[s.ghostType]
        : ['别眨眼，茄子！', '这张要洗出来挂在家里。', '底片满啦，下次换你拍！'][p.count - 2]
  moment(s, by, label, quote, 'photo', 2.4 + p.count * 0.08)
  if (p.count === p.target) finish(s, 'visitor', '四张灵异照片冲洗完毕，鬼屋有了新合影。')
}

export function shoot(s) {
  const p = s.round.photo
  if (p.shutter) return
  if (p.freeze || p.shield) return s.notify('同一次现身只能拍一张', 1)
  p.shutter = 0.87
  if (canPhotograph(s)) return catchGhost(s, s.player)
  s.play('shutter')
  p.flash = 0.12
  s.notify(s.round.spirit.visible ? '拍空了 · 靠近并把鬼影对准取景框' : '只有空走廊……用手电找鬼影', 1.2)
}

// Visible attacks commit the ghost to the room. Concealment, possession,
// disguises and X are unavailable during the exposure window.
export function expose(s, time = 2.35) {
  const p = s.round?.photo
  if (!s.asGhost || !p || p.freeze) return
  s.round.revealPending = false
  if (s.hidden) s.unhide(true)
  if (s.disguised) reveal(s)
  if (s.possession) possess(s)
  p.exposed = Math.max(p.exposed, time)
  p.shield = 0
  p.visible = true
  s.round.phase = 'exposed'
}

export function updateCover(s) {
  const p = s.round.photo
  if (!s.asGhost || p.freeze) return
  p.visible = !(s.hidden || s.disguised || s.possession || s.phase)
  s.round.phase = p.exposed > 0 ? 'exposed' : p.visible ? 'search' : 'hide'
}

export function photoInput(s, code) {
  const p = s.round.photo
  if (!s.asGhost) {
    if (!['Mouse0', 'Space'].includes(code)) return false
    shoot(s)
    return true
  }
  if (p.freeze) return true
  if (
    p.exposed &&
    (['KeyQ', 'KeyX', 'KeyF'].includes(code) ||
      (code === 'KeyE' && s.canHide) ||
      (code === 'KeyR' && s.ghostType === 'paper'))
  ) {
    s.notify('正露着身形，等一等再藏', 0.7)
    return true
  }
  return false
}

const corners = [
  [0, 15.42],
  [1.38, 3.23],
  [14.16, 4.2],
  [16.4, 17.5],
  [31.56, 15.7],
  [32, 5],
]

function nextRoom(s, first) {
  const gh = s.round.spirit
  const index = first ? 0 : (roomIndex(gh) + 1) % corners.length
  const [x, z] = corners[index]
  const cover = s.hides.filter((h) => roomIndex(h) === index && s.exitFor(h))
  const prop = first ? nearest({ x, z }, cover) : cover[Math.floor(s.random() * cover.length)]
  return prop ? { ...point(s.exitFor(prop)), prop } : floorSpot(s, { x, z })
}

function hide(s, delay, changeRoom = false) {
  const p = s.round.photo,
    gh = s.round.spirit
  const subject =
    nearest(
      gh,
      team(s).filter((g) => !g.faint)
    ) ?? s.player
  const pos = changeRoom ? nextRoom(s, !p.count) : shadow(s, subject)
  p.visible = false
  p.scan = 0
  p.nextAt = s.time + delay
  s.round.phase = 'hide'
  s.hunter.target = pos?.prop ?? null
  if (s.hunter.target) {
    s.hunter.target.rustled = true
    s.hunter.target.rustleAt = s.time
  }
  Object.assign(gh, point(pos ?? subject), {
    visible: false,
    pose: 'hidden',
    hidden: pos?.prop?.id ?? null,
    angle: facing(pos ?? subject, subject),
    target: subject.id,
    warned: false,
  })
  p.hint = { ...point(gh), room: zone(gh), exact: false, id: 'rustle-' + gh.turn, name: '可疑声响' }
  if (changeRoom && p.count) s.notify('脚步声往' + p.hint.room + '去了', 2.5)
  guide(s, p.hint)
}

function hiddenAI(s, dt, target) {
  const p = s.round.photo,
    gh = s.round.spirit
  const nearby = team(s).filter((g) => !g.faint && distance(g, gh) < 6.6 && s.lineOfSight(gh, g))
  if (!nearby.length) {
    p.nextAt = Math.max(p.nextAt, s.time + 1.95)
    p.scan = s.scanAmount = 0
    return
  }
  target = nearby[0]
  gh.target = target.id
  if (!gh.warned && s.time >= p.nextAt - 1.57) {
    gh.warned = true
    s.play('rustle', s.localSound(gh))
    s.soundSource = { ...point(gh), kind: 'rustle', left: 1.7 }
    p.hint.exact = true
  }
  const lamp = s.lamp && !s.player.faint && framed(s, s.player, gh, !s.focus)
  p.scan = clamp(p.scan + dt * (lamp ? (s.focus ? 1.78 : 0.62) : -1.23), 0, 1)
  s.scanAmount = p.scan
  if (p.scan < 1 && s.time < p.nextAt) return
  const lost = distance(target, gh) < 1.1
  const dest = lost ? shadow(s, target, false) : { ...point(gh), prop: s.hunter.target }
  if (!dest) return hide(s, 1.4)
  const found = p.scan >= 1
  emerge(s, target, dest, found ? 3.8 : 3.42)
  s.round.phase = 'exposed'
  gh.delayed = found
  p.visible = true
  p.exposed = gh.duration
  p.scan = s.scanAmount = 0
  if (found) s.play('clear')
}

function resident(s, dt) {
  const p = s.round.photo,
    gh = s.round.spirit
  const target = team(s).find((g) => g.id === gh.target) ?? s.player
  if (!gh.visible) return hiddenAI(s, dt, target)
  peek(s, target, dt)
  if (gh.age > (gh.delayed ? 1.81 : 0.89)) boo(s, 0.77, gh.surface === 'ceiling' ? 'rattle' : 'jump')
  if (gh.age >= gh.duration) hide(s, 3.25 + s.random() * 2.1)
}

function searcher(s, g, dt) {
  const p = s.round.photo
  const gh = spirit(s),
    d = distance(g, gh)
  const body = s.asGhost && s.hidden ? s.byId.get(s.hidden) : gh
  const seen = d < 8.3 && s.lineOfSight(body, g)
  const facingGhost = Math.abs(diffAngle(facing(g, gh), g.angle)) < 0.83
  const alerted = p.exposed > 0 || p.heat > 0.44 || s.time < g.alertUntil || d < 2.2
  if (p.visible && seen && d <= 7.8 && (facingGhost || alerted || !s.asGhost)) {
    watch(g, gh, dt, p.freeze ? 'watch' : 'aim')
    g.alertUntil = s.time + 1.79
    if (!p.freeze && !p.shield && framed(s, g, gh)) {
      // Companions give the human first refusal. They can take their own
      // shots, but have to wind their cameras again after a successful one.
      const pace = s.asGhost ? (p.exposed ? 1.2 : 1.65) + 0.1 * g.id : 1.37 + 0.13 * g.id
      if (s.asGhost || s.time >= p.allyAt) g.aim += dt / pace
      if (g.aim >= 1) {
        catchGhost(s, g)
        if (!s.asGhost) p.allyAt = s.time + 28
      }
    } else g.aim = 0
    return
  }
  g.aim = 0
  if (s.asGhost) {
    const clue = p.hint
    if (seen && !p.visible && !s.phase && d < 5.7 && (facingGhost || alerted)) {
      watch(g, gh, dt, 'inspect')
      if (!p.shield) p.focused += dt * 0.41
      return
    }
    if (clue && s.time < clue.until) {
      if (approach(s, g, clue, dt, 'inspect', 2.7, 1.56)) watch(g, gh, dt, 'inspect')
      return
    }
    // Walk separate passes along the real layout until something is seen
    // or the next periodic rustle reveals the last position.
    g.patrol ??= 5 + g.id * 4
    if (approach(s, g, s.route.at(g.patrol), dt, 'seek', 2.32, 0.81))
      g.patrol = (g.patrol + 13 + g.id * 3) % s.route.length
  } else {
    const q = g.id === 2 && distance(g, s.player) > 4.2 ? s.player : gh
    const dest = q === gh ? flank(s, g, q, 1.43) : q
    if (approach(s, g, dest, dt, 'inspect', 2.63, dest !== q ? 0.34 : 2.36)) watch(g, q, dt, 'inspect')
  }
}

function hiddenPlayer(s, dt) {
  const p = s.round.photo
  updateCover(s)
  const concealed = !p.visible
  p.heat = clamp(p.heat + dt * (concealed ? 1 / 9 : -0.23), 0, 1)
  if (!concealed) p.focused = 0
  if (s.time >= p.traceAt && !s.phase) {
    const origin = s.hidden ? s.returnPos : s.player
    p.hint = { ...point(s.nav.rejoin(origin) ?? origin), room: zone(origin), until: s.time + 8 }
    p.traceAt = s.time + 8
    s.play('rustle')
    s.notify('脚下有响动 · 游客听见了', 1.32)
  }
  if (!s.phase && (p.heat >= 1 || p.focused >= 1)) {
    expose(s, 2.9)
    p.heat = p.focused = 0
    s.play('rustle')
    s.notify('被照出来了！赶紧换地方', 1.71, 'alert')
  }
}

export function updatePhoto(s, dt) {
  const p = s.round.photo
  for (const key of ['shutter', 'flash', 'exposed', 'shield']) p[key] = decay(p[key], dt)
  if (p.freeze) {
    p.freeze = decay(p.freeze, dt)
    if (!p.freeze) {
      if (s.asGhost) {
        p.shield = 3.15
        s.round.phase = 'search'
        s.notify('快走！短时间内不会再被拍到', 1.85, 'safe')
      } else hide(s, 3.1 + s.random() * 1.94, true)
    }
  } else if (s.asGhost) hiddenPlayer(s, dt)
  else resident(s, dt)
  updateParty(s, dt, searcher)
  if (!s.asGhost) guide(s, p.visible ? null : p.hint)
  p.aim = Math.max(...s.guests.map((g) => g.aim))
  p.inFrame = canPhotograph(s)
}
