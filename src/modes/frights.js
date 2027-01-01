import { clamp, clearLine, decay, distance, facing, mix, point, roomIndex } from '../level.js'
import { noises } from '../cast.js'
import { faintTime } from './catalog.js'
import { moment } from './moments.js'
import { inReach, nearest, team } from './shared.js'

const causes = {
  locker: '柜门突然弹开',
  vent: '通风口爬出白影',
  doll: '纸扎人转了头',
  puppet: '娃娃动了',
  tv: '雪花里多了一张脸',
  projector: '镜中多了一个人',
  door: '门闩自己落下',
  lamp: '谁关了灯',
  strobe: '灯管忽明忽暗',
  scanner: '监控里有鬼',
  behind: '回头撞见长发',
  edge: '手电边缘的影子',
  rattle: '头顶的喉鸣',
  hair: '头发缠上来了',
  paper: '纸衣沙沙响',
  jump: '突然现身',
  ...Object.fromEntries(noises.map((n) => [n.id, n.name])),
}
const quotes = [
  '哇呀！我的魂先坐下了！',
  '妈呀！地板借我躺一下！',
  '我没事，我在给地板测心跳！',
  '腿说它想放个假！',
  '谁把重力调大了！',
  '我就躺一小会儿……',
]
const yelps = [
  '哎哟，吓得我把闪光灯都吞了！',
  '啊！刚才是我的鞋在叫！',
  '谁、谁碰我辫子了？',
  '我的胆子掉哪儿了？',
]

export function resetVisitor(g) {
  Object.assign(g, {
    fear: 0,
    faint: 0,
    immune: 0,
    flinch: 0,
    recovery: 0,
    helped: 0,
    cry: '',
    aim: 0,
    aiding: 0,
    bait: null,
    steeringKey: '',
    rethink: 0,
  })
}

export function startle(s, g, source, strength, reason = source.kind ?? 'jump') {
  const r = s.round
  if (!r || r.kind === 'ritual' || r.result || g.immune || g.faint) return false
  // A trap or apparition may go off long after it was armed. The ghost
  // commits to a new exposure window when the visitor actually reacts.
  if (s.asGhost && r.photo) {
    if (r.photo.freeze || s.phase) return false
    r.revealPending = true
  }
  const human = g === s.player
  const name = causes[reason] ?? reason
  g.fear = clamp(g.fear + strength * (g.role?.sensitivity ?? 1), 0, 1)
  g.look = facing(g, source)
  g.flinch = strength > 0.3 ? 0.62 : 0.24
  g.aim = 0
  g.immune = 0.48
  if (human) {
    s.fear = g.fear
    s.shock = Math.max(s.shock, strength * 0.8)
  }
  const fell = g.fear >= 1
  if (fell) {
    g.faint = faintTime
    g.state = 'faint'
    g.bait = null
    g.flinch = 0
    g.speed = 0
    if (human) {
      s.focus = s.moving = false
      s.speed = 0
    } else g.path = []
  } else if (!human) g.state = 'scream'
  if (strength < 0.28 && !fell) return true
  const lines = fell ? quotes : yelps
  g.cry = lines[(g.id + r.yelps++) % lines.length]
  if (fell || !s.speech || human) {
    s.speech = { name: g.name, id: g.id, text: g.cry, left: fell ? 2.65 : 1.58 }
    s.play(fell ? 'squeal' : 'scream', s.localSound(g))
  }
  moment(s, g, name, g.cry, fell ? 'faint' : 'scare', (fell ? 8 : 3) + g.fear + (human ? 0.45 : 0))
  return true
}

export function wake(s, g, helper) {
  g.faint = g.flinch = 0
  g.fear = 0.18
  g.recovery = 0.58
  g.immune = 3.2
  g.state = 'wait'
  if (g === s.player) s.fear = g.fear
  if (helper) {
    helper.helped++
    helper.aiding = 0
    helper.pat = 0.5
    s.round.rescues++
    s.play('pat', s.localSound(g))
    s.notify(helper.name + '拍醒了' + g.name, 1.8, 'safe')
  }
  s.speech = {
    id: g.id,
    name: g.name,
    text: helper ? '多谢！这回换我保护你。' : '睡够啦，接着玩！',
    left: 1.75,
  }
}

export function fallenFriend(s, from, radius) {
  return nearest(
    from,
    team(s).filter((g) => g !== from && g.faint && inReach(s, from, g, radius))
  )
}

export function visitorTimers(s, dt) {
  if (s.speech && (s.speech.left -= dt) <= 0) s.speech = null
  for (const g of team(s)) {
    for (const key of ['immune', 'flinch', 'recovery', 'pat']) g[key] = decay(g[key] || 0, dt)
    if (g.faint) {
      g.faint = decay(g.faint, dt)
      if (!g.faint) wake(s, g)
    } else {
      g.fear = decay(g.fear, dt * 0.024)
      if (g === s.player && !g.flinch) g.state = s.moving ? 'walk' : 'wait'
    }
    if (g === s.player) s.fear = g.fear
    else {
      g.heart = mix(g.heart, 72 + 76 * g.fear + g.speed * 3 + Math.sin(s.time * 1.8 + g.id), dt * 2.7)
      if (g.flinch) {
        g.timer = g.flinch
        g.reactionTime = 0.68
      }
      if (g.bait?.until < s.time) g.bait = null
    }
  }
}

// Sounds can draw one curious friend off course. A team cannot be kept in a
// loop of lures: after investigating one sound there is a short quiet period.
export function divert(s, source, power, radius, type) {
  if (s.round.kind === 'ritual') return
  let distracted = false
  // The cast is kept in stable id order by the simulation and the renderer.
  for (const g of [...team(s)].sort((a, b) => distance(a, source) - distance(b, source))) {
    const d = distance(g, source)
    if (d >= radius * (clearLine(g, source, s.sightBlocks) ? 1 : 0.52)) continue
    startle(s, g, source, power * (1 - (0.3 * d) / radius), type)
    if (distracted || g.faint || g === s.player || g.bait || s.time < g.ignoreUntil || d < 0.72) continue
    const goal = s.nav.rejoin(source)
    if (!goal || !s.nav.find(g, goal)) continue
    g.bait = { ...point(goal), until: s.time + (type === 'footsteps' ? 4.1 : 2.2), kind: type }
    g.ignoreUntil = s.time + 7
    g.state = 'search'
    distracted = true
  }
}

export function checkTraps(s) {
  if (s.round.kind === 'ritual') return
  for (const prop of s.traps) {
    if (!prop.active) continue
    for (const g of team(s)) {
      if (g.faint || prop.alerted.has(g.id)) continue
      const circuit = prop.kind === 'strobe' || prop.kind === 'scanner'
      if (circuit ? roomIndex(g) !== roomIndex(prop) : distance(g, prop) > 5 || !s.lineOfSight(prop, g))
        continue
      prop.alerted.add(g.id)
      startle(s, g, prop, prop.kind === 'tv' ? 0.32 : 0.4)
    }
  }
}
