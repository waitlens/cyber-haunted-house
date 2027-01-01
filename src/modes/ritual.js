import {
  ahead,
  clamp,
  clearLine,
  decay,
  distance,
  facing,
  onPlan,
  point,
  pointBlocked,
  roomIndex,
  toYaw,
  zones,
} from '../level.js'
import { possess } from '../possession.js'
import { ceremonyTime, reach } from './catalog.js'
import { approach, flank, guide, updateParty, watch } from './party.js'
import { finish, floorSpot, inReach, makeItem, nearest, speak } from './shared.js'
import { moment } from './moments.js'

// The communication channel is deliberately small. The helpers see the
// knock count and the activated fixture, never the answer from the sender.
export const signs = [
  null,
  { kind: 'projector', item: 'letter', name: '家书', object: '镜子', text: '镜中浮出信封' },
  { kind: 'tv', item: 'photo', name: '合照', object: '电视', text: '屏幕映出母女' },
  { kind: 'lamp', item: 'lantern', name: '归灯', object: '灯笼', text: '一盏纸灯亮起' },
  { kind: 'doll', item: 'thread', name: '红线', object: '纸人', text: '纸人牵起红线' },
]
export const knocks = ['', '一响', '二响', '三响', '四响']
const search = [1, 4, 2, 3]
const memories = [
  '信封没封口，里面好像少了张照片。',
  '这根红线……和她腕上的一模一样。',
  '照片背面写着「给妈妈，拆迁那天」。',
]
const responses = ['呀，镜子里有封信！', '这电视怎么拍到我了！', '哎哟，灯自己亮了！', '它、它在给我织毛衣？']
const offer = [2, 1, 4, 3]
export const offerings = ['放入合照', '封好家书', '系上红线', '点亮归灯']

export function initRitual(s) {
  const r = s.round
  const altar = s.props.find((p) => p.kind === 'altar' && roomIndex(p) === 3)
  const front = altar && ahead(altar, (altar.turn * Math.PI) / 2, 1.31)
  const at = front && roomIndex(front) === 3 ? front : { x: 16.15, z: 17.57 }
  r.items = [
    makeItem(s, 'letter', '未寄的家书', 0.21, 16.83),
    makeItem(s, 'thread', '腕上的红线', 2.86, 3.05),
    makeItem(s, 'photo', '母女合照', 14.76, 5.74),
    makeItem(s, 'lantern', '回魂堂归灯', at.x, at.z),
  ]
  // A pocketed relic follows its finder. The room its knock points to
  // must stay put, including when a previous room is sent by mistake.
  r.sites = r.items.map((item) => ({ ...point(item), id: item.id }))
  r.puzzle = {
    step: 0,
    total: search.length,
    offerings: [],
    memories: [],
    clue: null,
    accepted: false,
    waiting: false,
    mistakes: 0,
    ceremony: 0,
  }
  r.bells = []
  r.phase = 'seek'
  nextClue(s)
}

function nextClue(s) {
  const r = s.round,
    p = r.puzzle
  const placing = r.phase === 'offer'
  const step = Math.min(3, p.step)
  const mark = placing ? offer[p.offerings.length] : search[step]
  const item = r.items[step]
  p.clue = {
    room: item.room,
    itemId: signs[mark].item,
    mark,
    symbol: signs[mark].object,
    name: placing ? offerings[p.offerings.length] : item.name,
    knocks: placing ? 0 : roomIndex(item) + 1,
    keys: placing ? [mark] : [5 + roomIndex(item), mark],
  }
  r.signal = null
  r.bells = []
  if (r.spirit) r.spirit.pose = 'hidden'
  p.waiting = false
  p.accepted = false
  p.nextAt = s.time + (p.step === 0 ? 0.48 : 1.1)
  p.heardAt = 0
}

function sendKnocks(s, count) {
  const r = s.round
  if (r.signal?.knocks === count && (r.puzzle.heardAt || r.puzzle.accepted)) return
  const from = r.sites[count - 1]
  const signal = (r.signal ??= {})
  Object.assign(signal, { knocks: count, heard: 0, room: zones[count - 1], sentAt: s.time })
  if (r.spirit) Object.assign(r.spirit, point(from), { pose: 'knock' })
  // One sample per tap. The old ambient "knock" contains three transients.
  r.bells = Array.from({ length: count }, (_, i) => s.time + i * 0.31)
  s.soundSource = { ...point(from), kind: 'knock', left: 2.4 }
  r.puzzle.nextAt = s.time + 0.94 + 0.31 * count
  r.puzzle.heardAt = s.time + 0.42 + 0.31 * count
  r.puzzle.accepted = r.puzzle.waiting = false
  if (signal.mark) projectSign(s)
}

function showSign(s, mark) {
  const r = s.round,
    p = r.puzzle,
    sign = signs[mark]
  if (r.signal?.mark === mark && (p.heardAt || p.accepted)) return
  const signal = (r.signal ??= {})
  Object.assign(signal, { mark, symbol: sign.object, meaning: sign.text, itemId: sign.item, sentAt: s.time })
  p.heardAt = Math.max(s.time + 0.82, r.bells.at(-1) ?? 0)
  p.nextAt = s.time + 3.8
  p.accepted = p.waiting = false
  projectSign(s)
}

function projectSign(s) {
  const { round: r } = s
  const { puzzle: p, signal } = r
  const { mark } = signal
  const sign = signs[mark]
  const source = r.phase === 'offer' ? r.sites[3] : (r.sites[signal.knocks - 1] ?? s.eye)
  const prop = nearest(
    source,
    s.props.filter((obj) => obj.kind === sign.kind && roomIndex(obj) === roomIndex(source))
  )
  signal.source = {
    ...point(prop ?? source),
    kind: sign.kind,
    propId: prop?.id ?? null,
    time: s.time,
  }
  if (r.spirit) Object.assign(r.spirit, point(signal.source), { pose: sign.kind })
  if (sign.kind === 'lamp') {
    s.rooms[roomIndex(source)].flicker = 1.2
    s.play('click')
  } else if (sign.kind === 'doll') {
    if (prop) prop.opening = 1.42
    s.play('paper')
  } else {
    if (prop) prop.active = 3.36
    s.play(sign.kind)
    if (sign.kind === 'tv') s.static = 0.16
  }
  if (s.possession?.mobile) {
    s.possession.turnHead = true
    s.possession.pulse = 2.3
  }
  if (r.phase !== 'offer' && signal.knocks === p.clue.knocks && mark === p.clue.mark) {
    const g = nearest(source, s.guests)
    const line = responses[mark - 1]
    moment(s, g, sign.text, line, 'signal', 2 + mark * 0.1)
    speak(s, g, line, 1.76)
    g.delight = 1.24
  }
}

function signal(s, digit) {
  const r = s.round
  if (digit >= 5) {
    if (r.phase === 'offer') return s.notify('已到供桌，用异象提示先后顺序')
    sendKnocks(s, digit - 4)
  } else showSign(s, digit)
}

function interpret(s) {
  const r = s.round,
    p = r.puzzle,
    msg = r.signal
  const lead = s.guests[0]
  if (!msg || !p.heardAt || s.time < p.heardAt) return
  p.heardAt = 0
  const offering = r.phase === 'offer'
  if (!offering && !msg.knocks) return speak(s, lead, '好像有动静……哪间房？再敲敲墙！')
  if (!msg.mark) return speak(s, lead, msg.room + '！再给个提示，找什么？')
  if ((!offering && msg.knocks !== p.clue.knocks) || msg.mark !== p.clue.mark) {
    ++p.mistakes
    p.waiting = true
    return speak(s, lead, offering ? '顺序好像不对，看看信上怎么说？' : '咦，线索对不上，再示意一次吧。')
  }
  p.accepted = true
  if (offering) {
    if (s.asGhost) place(s, msg.mark)
    return
  }
  if (s.asGhost) s.notify('暗号传到了', 1.25, 'safe')
}

function collect(s, g) {
  const r = s.round,
    p = r.puzzle
  const item = r.items[p.step]
  if (!p.accepted || !inReach(s, g, item, reach)) return
  if (item.id === 'lantern') {
    r.phase = 'offer'
    p.step = p.total
    s.play('paper')
    speak(s, g, '把合照装进信封，缠上红线，再点灯。', 3.6)
    nextClue(s)
    return
  }
  item.holder = g.id
  s.play('paper')
  s.notify(g.name + '找到了' + item.name, 1.72, 'safe')
  p.memories.push(memories[p.step])
  speak(s, g, memories[p.step++], 2.65)
  nextClue(s)
}

function place(s, digit) {
  const r = s.round,
    p = r.puzzle
  if (digit !== p.clue.mark) {
    ++p.mistakes
    return s.notify('信上写着 · 合照入信，红线系好，再点灯', 2.2)
  }
  const item = r.items.find((t) => t.id === signs[digit].item)
  const lamp = r.items.at(-1)
  item.holder = 'altar'
  Object.assign(item, point(lamp), { room: lamp.room })
  p.offerings.push(item.id)
  s.notify(p.clue.name, 0.95, 'safe')
  s.play(digit === 3 ? 'ignite' : 'paper')
  if (digit === 3) {
    r.phase = 'ceremony'
    p.clue = r.signal = r.guidance = s.speech = null
    p.accepted = true
    s.heldKeys.clear()
    s.moving = s.focus = false
    s.speed = s.ar = s.static = 0
    for (const g of s.guests) g.speed = 0
  } else nextClue(s)
}

export function ceremony(s, dt) {
  const p = s.round.puzzle
  const before = p.ceremony
  p.ceremony = Math.min(ceremonyTime, p.ceremony + dt)
  if (before < 2.3 && p.ceremony >= 2.3) s.play('paper')
  if (before < 4 && p.ceremony >= 4) s.play('drips')
  if (p.ceremony >= ceremonyTime) finish(s, 'all', '家书终于寄到。四〇七室的灯，今夜可以熄了。')
}

// Move the spirit to a safe viewing spot. It must not pull visitors off their
// paths or require that the editor has kept a cabinet in every room.
function oversee(s) {
  const subject = s.subject
  const at = s.round.items[Math.min(s.round.puzzle.step, 3)]
  const aim = distance(subject, at) > 5 ? subject : at
  const angle = facing(aim, subject)
  let dest
  for (const d of [3.61, 2.38, 1.46]) {
    for (const a of [0.57, -0.68, 1.48, -1.52, Math.PI, 0]) {
      const q = ahead(aim, angle + a, d)
      if (onPlan(q) && !pointBlocked(q, s.walkBlocks, 0.34) && clearLine(aim, q, s.walkBlocks, 0.04)) {
        dest = q
        break
      }
    }
    if (dest) break
  }
  if (!dest) return
  if (s.possession) possess(s)
  if (s.hidden) s.unhide(false)
  s.surface = 'floor'
  s.wall = null
  Object.assign(s.player, dest, { yaw: toYaw(dest, aim), pitch: -0.14, roll: 0, y: s.ghost.height })
  s.static = 0.2
  s.play('warp')
}

// Return true if the code was consumed. Harmless locomotion and possession
// still go through the shared controls. No classic scares or locks leak in.
export function ritualInput(s, code) {
  const r = s.round,
    p = r.puzzle,
    h = s.possession
  const digit = /^Digit[1-8]$/.test(code) && Number(code.at(-1))
  if (!s.asGhost) {
    if (r.phase === 'offer') {
      if (digit && digit <= 4) place(s, digit)
      else if (code === 'KeyE') s.notify('按照家书的顺序按数字键供上遗物')
      return true
    }
    if (code !== 'KeyE') return false
    const item = r.items[p.step]
    if (!p.accepted) s.notify('等等，听清房间与物件两个暗号')
    else if (!inReach(s, s.player, item, reach)) s.notify('靠近' + item.room + '的' + item.name)
    else collect(s, s.player)
    return true
  }
  if (digit) {
    signal(s, digit)
    return true
  }
  if (s.phase) return true
  if (code === 'KeyR') {
    oversee(s)
    return true
  }
  if (h && ['Space', 'Mouse0', 'KeyE'].includes(code)) {
    if (h.kind === 'door') {
      s.gateTimers[h.index].held = 4
      s.play('gate', s.localSound(h))
      s.notify('为同伴开了门')
    } else showSign(s, h.mobile ? 4 : h.kind === 'tv' ? 2 : h.kind === 'projector' ? 1 : 3)
    return true
  }
  if (code === 'KeyE' && !s.hidden && !s.canHide && s.closeTrap) {
    const i = signs.findIndex((sig) => sig?.kind === s.closeTrap.kind)
    if (i > 0) showSign(s, i)
    else s.notify('用 1 至 4 发出异象')
    return true
  }
  if (['Space', 'Mouse0'].includes(code)) {
    if (s.hidden) s.unhide(false)
    else s.notify('先敲墙指路，再用异象提示物件', 1.6)
    return true
  }
  return !['KeyC', 'KeyX', 'KeyE', 'KeyQ', 'KeyF', 'KeyZ', 'BracketLeft', 'BracketRight'].includes(code)
}

function pilgrim(s, g, dt) {
  const r = s.round,
    p = r.puzzle,
    msg = r.signal
  const count = r.phase === 'offer' ? 4 : msg?.knocks
  if (!count) return watch(g, s.asGhost ? s.player : r.items[Math.min(p.step, 3)], dt, 'listen')
  const item = r.sites[count - 1]
  const scout = s.asGhost ? 1 + (p.step % 3) : 2 + (p.step % 2)
  const lead = g.id === scout
  const dest = flank(s, g, item, 1.15)
  const arrives = approach(
    s,
    g,
    dest,
    dt,
    'seek',
    lead ? 2.64 : 2.31,
    dest !== item ? 0.35 : lead ? 1.04 : 1.65 + g.id * 0.17
  )
  if (!arrives) return
  if (!lead || !p.accepted || r.phase === 'offer') return watch(g, item, dt, 'listen')
  if (s.asGhost || item.id === 'thread') collect(s, g)
  else watch(g, item, dt, 'point')
}

export function updateRitual(s, dt) {
  const r = s.round,
    p = r.puzzle
  if (!s.asGhost && s.time >= p.nextAt && !p.accepted) {
    const n = p.clue.knocks
    if (n && !r.signal?.knocks) sendKnocks(s, n)
    else showSign(s, p.clue.mark)
  }
  while (r.bells.length && r.bells[0] <= s.time) {
    r.bells.shift()
    r.signal.heard++
    const sound = s.localSound(s.soundSource)
    s.play('tap', { ...sound, relative: Math.min(sound.relative, 1.65) })
  }
  interpret(s)
  for (const g of s.guests) g.delight = decay(g.delight ?? 0, dt)
  if (r.phase !== 'ceremony') updateParty(s, dt, pilgrim)
  const target = r.items[p.step]
  guide(s, target && (s.asGhost || p.accepted) ? target : null)
}
