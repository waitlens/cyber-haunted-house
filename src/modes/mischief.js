import {
  ahead,
  clamp,
  clearLine,
  decay,
  distance,
  END,
  facing,
  gates,
  point,
  roomIndex,
  slide,
  zone,
} from '../level.js'
import { noise } from '../haunting.js'
import { possess, useHost } from '../possession.js'
import { reach } from './catalog.js'
import { startle } from './frights.js'
import { approach, guide, updateParty, watch } from './party.js'
import { finish, floorSpot, inReach, makeItem, nearest, speak, spirit, team } from './shared.js'
import { boo, emerge, peek, shadow } from './spirit.js'
import { moment } from './moments.js'

export const exit = { ...END, id: 'exit', name: '东廊出口' }
export const collected = (s) => s.round.items.filter((i) => typeof i.holder === 'number').length
export const stolen = (s) => s.round.items.find((i) => i.holder === 'ghost')
const loose = (s) => s.round.items.filter((i) => i.holder === null)

export function initMischief(s) {
  const r = s.round
  r.items = [
    makeItem(s, 'key', '黄铜钥匙', 0.28, 16.32),
    makeItem(s, 'cake', '桂花糕', 4.43, 3.8),
    makeItem(s, 'tape', '旧录像带', 15.68, 8.14),
    makeItem(s, 'charm', '平安符', 18.85, 17.78),
    makeItem(s, 'bell', '井边铜铃', 31.28, 16.69),
  ]
  r.phase = 'collect'
  r.trick = {
    cooldown: 0,
    carry: 0,
    steals: 0,
    stashes: 0,
    locks: 0,
    outages: 0,
    lures: 0,
    action: '',
    nextAt: 2.16,
    turn: 0,
    releaseAt: 0,
    lockAt: 0,
    lastStash: null,
  }
  guide(s, r.items[0])
}

function pickup(s, g, item) {
  if (item.holder !== null || !inReach(s, g, item, reach)) return false
  item.holder = g.id
  item.protectedUntil = s.time + (item.hidden ? 12 : 2)
  const verb = item.hidden ? '找回了' : '捡起了'
  item.hidden = false
  Object.assign(item, point(g), { room: zone(g) })
  s.play('clear', s.localSound(g))
  s.notify(g.name + verb + item.name, 1.51, 'safe')
  if (collected(s) === s.round.items.length) {
    s.round.phase = 'escape'
    speak(s, g, '东西齐了！东廊集合！')
  }
  return true
}

export function pickupTarget(s) {
  return nearest(
    s.player,
    loose(s).filter((item) => inReach(s, s.player, item, reach))
  )
}

export function collectInput(s) {
  const item = pickupTarget(s)
  if (item) pickup(s, s.player, item)
  else if (s.nearExit && collected(s) === s.round.items.length)
    finish(s, 'visitor', '饯行礼一件没少，大家一起赶上了末班车。')
  else if (s.nearExit) s.notify('还有东西没拿齐！看地图找红圈')
  else s.notify(s.round.phase === 'escape' ? '到东廊尽头按 E 开门' : '靠近物品再按 E 拾取')
}

export function theftTarget(s) {
  const from = spirit(s)
  const choices = s.round.items.filter(
    (item) =>
      item.holder !== 'ghost' &&
      item.protectedUntil <= s.time &&
      distance(from, item) < 3.76 &&
      s.lineOfSight(from, item)
  )
  const carried = choices.filter((item) => item.holder !== null)
  return (
    nearest(
      from,
      carried.filter((item) => item.holder === s.tracked?.id)
    ) ??
    nearest(from, carried) ??
    nearest(from, choices)
  )
}

function snatch(s, item) {
  const t = s.round.trick,
    gh = spirit(s)
  const victim = team(s).find((g) => g.id === item.holder)
  item.holder = 'ghost'
  item.hidden = false
  s.round.phase = 'collect'
  Object.assign(item, point(gh), { room: zone(gh) })
  t.steals++
  t.action = 'steal'
  t.carry = s.asGhost ? 6 : 2.7
  s.play('paper', s.localSound(gh))
  if (victim) {
    startle(s, victim, gh, 0.21, '一转身东西没了')
    speak(s, victim, '咦？我兜里怎么漏风了！')
    moment(s, victim, item.name + '不翼而飞', '咦？我兜里怎么漏风了！', 'steal', 3.65)
  }
  s.notify(s.asGhost ? '拿到' + item.name + ' · 换个地方按 H 藏好' : item.name + '被顺走啦！', 2.1, 'alert')
}

function stash(s, item) {
  const t = s.round.trick
  // Never drop loot in the void during X or inside a closed prop. Even a
  // ceiling stash projects to the connected, walkable part of that room.
  const origin = s.asGhost ? (s.phase?.from ?? (s.hidden ? s.returnPos : s.player)) : spirit(s)
  const at = floorSpot(s, origin, roomIndex(origin), loose(s))
  Object.assign(item, at, { room: zone(at), holder: null, hidden: true, protectedUntil: s.time + 3.5 })
  t.stashes++
  t.action = 'stash'
  t.carry = 0
  t.cooldown = s.asGhost ? 10 : 16
  t.lastStash = { ...at, room: item.room, id: item.id, time: s.time }
  s.play('lock', s.localSound(at))
  s.notify(item.room + ' · ' + item.name + (s.asGhost ? '藏好了' : '掉在那里了！'), 2.25)
}

export function stealInput(s) {
  const item = stolen(s)
  if (item) return stash(s, item)
  if (s.phase || s.possession || s.hidden || s.disguised) return s.notify('先回到本体，在近处按 H 顺走物品')
  if (s.round.trick.cooldown) return s.notify('稍等，手里还沾着香灰')
  const target = theftTarget(s)
  if (!target) return s.notify('靠近地上的物品或带东西的游客')
  snatch(s, target)
}

// A guest in front heads for unclaimed offerings. Whoever is nearest to
// a lost item doubles back for it while the rest keep moving towards the exit.
function collector(s, g, dt) {
  const items = loose(s)
  const stolenBack = items.filter(
    (i) =>
      i.hidden &&
      nearest(
        i,
        s.guests.filter((v) => !v.faint && !v.bait)
      ) === g
  )
  const q =
    nearest(g, stolenBack) ??
    items.find((i) => !i.hidden) ??
    (items.length && !s.guests.some((q) => !q.faint && !q.bait && q !== g) ? items[0] : exit)
  const speed = g.role.speed * (q.hidden ? 2.13 : s.asGhost ? 1.27 : 1.51)
  const dest = q === exit
  const range = dest ? 1.47 : 1.08
  if (!approach(s, g, q, dt, dest ? 'exit' : 'seek', speed, range)) {
    g.gathering = 0
    return
  }
  if (dest) {
    watch(g, q, dt, 'wait')
    if (s.asGhost && collected(s) === s.round.items.length)
      finish(s, 'visitor', g.name + '带着大家打开了东廊的门，五件东西都在。')
    return
  }
  g.gathering = (g.gathering || 0) + dt
  watch(g, q, dt, 'inspect')
  if (g.gathering >= (q.hidden ? 1.47 : 0.65)) {
    pickup(s, g, q)
    g.gathering = 0
  }
}

function inhabit(s, host, action) {
  if (!host) return false
  possess(s, host)
  if (!s.possession) return false
  useHost(s, action)
  s.round.trick.releaseAt = s.time + 1.84
  s.hunter.lastAction = s.round.trick.action = host.kind
  return true
}

function tryDoor(s) {
  const t = s.round.trick
  if (s.time < t.lockAt || s.possession) return false
  for (const h of s.hosts) {
    if (h.kind !== 'door' || s.gateTimers[h.index].lockCool) continue
    const close = team(s).some(
      (g) =>
        !g.faint &&
        distance(g, h) > 1.32 &&
        distance(g, h) < 3.75 &&
        clearLine(h, g, s.nav.blocks) &&
        roomIndex(g) === h.index - 1
    )
    if (close && inhabit(s, h, 'KeyR')) {
      t.lockAt = s.time + 13.5
      s.notify('咔哒！' + gates[h.index].title.replaceAll(' ', '') + '门暂时锁上了', 1.5, 'alert')
      return true
    }
  }
  return false
}

function prank(s) {
  const r = s.round,
    t = r.trick,
    gh = r.spirit
  const people = team(s).filter((g) => !g.faint)
  const lead = people[0] ?? s.player
  const turn = t.turn++ % 5
  t.nextAt = s.time + 4.38
  if (turn === 0 || turn === 3) {
    const origin = s.route.at(clamp(s.route.nearest(lead).d + (turn ? 4.2 : 2.17), 0, s.route.length))
    noise(s, 2, { ...point(origin), yaw: facing(origin, lead) - Math.PI })
    s.hunter.lastAction = t.action = 'footsteps'
    return
  }
  if (turn === 1) {
    const host = s.hosts.find((h) => h.kind === 'lamp' && h.room === roomIndex(lead))
    if (inhabit(s, host, 'Space')) return
  }
  const loot = r.items.find((item) => typeof item.holder === 'number' && item.protectedUntil <= s.time)
  const victim = loot && people.find((g) => g.id === loot.holder)
  const thieving = !!victim && !t.cooldown && turn !== 4
  const target = thieving ? victim : lead
  const pos = shadow(s, target, !thieving)
  if (!pos) return
  if (thieving) {
    // Start close enough to try, then check range and sight again after
    // the wind-up. A moving visitor can outrun this particular attempt.
    const a = facing(target, pos)
    const near = ahead(target, a, 2.46)
    if (clearLine(target, near, s.walkBlocks, 0.32)) Object.assign(pos, near)
  }
  emerge(s, target, pos, 3.34)
  gh.target = target.id
  gh.wants = thieving ? loot.id : null
  s.hunter.lastAction = t.action = gh.wants ? 'reach' : 'boo'
}

function trickster(s, dt) {
  const r = s.round,
    gh = r.spirit,
    t = r.trick
  if (s.possession && s.time >= t.releaseAt) possess(s)
  if (gh.visible) {
    const target = team(s).find((g) => g.id === gh.target)
    if (t.carry > 0) {
      gh.age += dt
      const a = facing(target, gh)
      slide(gh, Math.sin(a) * dt * 2.5, Math.cos(a) * dt * 2.5, s.walkBlocks)
    } else {
      peek(s, target, dt)
      if (gh.age >= 0.54 && gh.attack) {
        const item = gh.wants && theftTarget(s)
        if (item && item.holder !== null && !t.cooldown) {
          snatch(s, item)
          gh.attack = false
          gh.pose = 'steal'
        } else boo(s, 0.76)
      }
    }
    if (gh.age >= gh.duration && !t.carry) {
      gh.visible = false
      gh.pose = 'hidden'
    }
  } else if (!s.possession && !tryDoor(s) && s.time >= t.nextAt) prank(s)
}

export function updateMischief(s, dt) {
  const r = s.round,
    t = r.trick
  t.cooldown = decay(t.cooldown, dt)
  if (t.carry) {
    t.carry = decay(t.carry, dt)
    if (!t.carry) stash(s, stolen(s))
  }
  if (!s.asGhost) trickster(s, dt)
  updateParty(s, dt, collector)
  const items = loose(s)
  const target =
    s.asGhost && !t.carry
      ? nearest(
          s.player,
          r.items.filter((item) => item.holder !== 'ghost')
        )
      : (nearest(s.player, items) ?? (r.phase === 'escape' ? exit : null))
  guide(s, target)
}
