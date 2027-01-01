import { decay, point } from '../level.js'
import { modes, reach } from './catalog.js'
import { checkTraps, fallenFriend, resetVisitor, visitorTimers, wake } from './frights.js'
import { callParty } from './party.js'
import { ceremony, initRitual, ritualInput, updateRitual } from './ritual.js'
import { expose, initPhoto, photoInput, updateCover, updatePhoto } from './photo.js'
import { collectInput, initMischief, stealInput, updateMischief } from './mischief.js'
import { finish, syncItems } from './shared.js'

const init = { ritual: initRitual, photo: initPhoto, mischief: initMischief }
const advance = { ritual: updateRitual, photo: updatePhoto, mischief: updateMischief }

export function initRound(s, kind, options) {
  const duration = modes[kind].duration === null ? null : (options.duration ?? modes[kind].duration)
  s.round = {
    kind,
    duration,
    remaining: duration,
    result: null,
    phase: '',
    items: [],
    guidance: null,
    puzzle: null,
    signal: null,
    photo: null,
    trick: null,
    spirit: s.asGhost
      ? null
      : {
          ...point(s.player),
          angle: 0,
          surface: 'floor',
          pose: 'hidden',
          visible: false,
          turn: 0,
        },
    yelps: 0,
    rescues: 0,
    attacks: 0,
    revealPending: false,
  }
  for (const g of s.guests) {
    resetVisitor(g)
    g.timer = 0
  }
  if (s.withFriends) {
    s.visitor = s.player
    Object.assign(s.player, { id: 0, name: '你', state: 'wait' })
    resetVisitor(s.player)
  }
  init[kind](s)
}

export function still(s) {
  return s.round && (s.asGhost ? s.round.photo?.freeze : s.player.faint || s.round.phase === 'offer')
}

export function roundAction(s, code) {
  const r = s.round
  if (r.phase === 'ceremony' || s.player.faint) return
  if (code === 'KeyM') return s.standardAction(code)
  if (r.puzzle && ritualInput(s, code)) return
  if (r.photo && photoInput(s, code)) return
  if (!s.asGhost) {
    if (code === 'KeyR') return callParty(s)
    if (code === 'KeyE') {
      const friend = fallenFriend(s, s.player, reach)
      if (friend) return wake(s, friend, s.player)
      if (r.trick) return collectInput(s)
      s.notify('靠近吓晕的同伴，按 E 拍醒', 1.23)
      return
    }
  } else if (r.trick && code === 'KeyH') return stealInput(s)
  const before = r.attacks
  s.standardAction(code)
  if (r.attacks !== before) expose(s)
  if (r.photo) updateCover(s)
}

export function updateRound(s, dt) {
  const r = s.round
  if (r.remaining !== null) {
    r.remaining = decay(r.remaining, dt)
    if (!r.remaining) {
      finish(s, 'ghost', r.photo ? '天快亮了，底片里还差一点鬼影。' : '末班车开走了，留下来再玩一晚吧。')
      return
    }
  }
  visitorTimers(s, dt)
  checkTraps(s)
  if (r.revealPending) expose(s)
  syncItems(s)
  advance[r.kind](s, dt)
  syncItems(s)
}

export function playEnding(s, dt) {
  if (s.round.phase === 'ceremony') ceremony(s, dt)
  else {
    s.ending += dt
    if (s.round.photo) s.round.photo.flash = decay(s.round.photo.flash, dt)
    if (s.ending > 1.39) s.finished = true
  }
}
