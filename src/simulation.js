import {
  ahead,
  between,
  boundsOf,
  clamp,
  clearLine,
  decay,
  diffAngle,
  dir,
  distance,
  doorways,
  END,
  facing,
  fixed,
  gates,
  zone,
  gateLeaves,
  isHide,
  isTrap,
  mix,
  onPlan,
  pointBlocked,
  propTypes,
  slide,
  START,
  toYaw,
  TRAPS,
  turnToward,
} from './level.js'
import { plan } from './navigation.js'

import { ghosts, noises, seededRandom } from './cast.js'
import { callFriends, createGuests, frighten, updateGuests, walkOut } from './guests.js'
import { direct, direction, hauntProp, stopRoaming } from './director.js'
import { climb, look, move, phase } from './movement.js'
import { cycleHost, findHosts, initFixtures, possess, updateFixtures, useHost } from './possession.js'
import { haunting, manifest, noise, reveal, special } from './haunting.js'
import { initRound, playEnding, roundAction, still, updateRound } from './modes/index.js'
import { moment } from './modes/moments.js'
export { reactions } from './guests.js'

export class Session {
  constructor(mode, layout, onEvent = () => {}, options = {}) {
    this.mode = mode
    this.asGhost = mode === 'ghost'
    this.gameMode = options.gameMode ?? 'classic'
    this.round = null
    this.highlights = []
    this.momentId = 0
    const party = this.gameMode !== 'classic'
    this.layout = layout
    this.seed = options.seed ?? 407
    this.random = seededRandom(this.seed)
    this.ghostType = options.ghostType ?? layout.ghostType ?? 'longhair'
    this.ghost = ghosts[this.ghostType]
    this.surface = 'floor'
    this.rollSign = 1
    this.wall = null
    this.phase = null
    this.cooldowns = {
      phase: 0,
      special: 0,
      edge: 0,
      behind: 0,
      knock: 0,
      whisper: 0,
      footsteps: 0,
      drips: 0,
    }
    this.hair = null
    this.frenzy = 0
    this.disguised = false
    this.apparition = null
    this.soundSource = null
    this.soundIndex = 0
    this.echoes = []
    this.attentionAt = 0
    this.speech = null
    this.callAt = 0
    this.onEvent = onEvent
    const { nav, route } = plan(layout)
    if (!route) throw new Error('路线不通，请先在老板模式调整路线')
    this.route = route
    this.nav = nav
    this.props = layout.props.map((p) => ({
      ...p,
      active: 0,
      cool: 0,
      open: 0,
      opening: 0,
      reveal: 0,
      used: false,
      alerted: new Set(),
      nearest: route.nearest(p),
    }))
    this.byId = new Map(this.props.map((p) => [p.id, p]))
    this.hides = this.props.filter(isHide).sort((a, b) => a.nearest.d - b.nearest.d)
    this.traps = this.props.filter(isTrap)
    this.gateOpen = gates.map(() => 0)
    this.syncDoors()
    this.time = 0
    this.progress = 0
    this.ending = 0
    this.finished = false
    const pos = this.asGhost ? route.at(Math.min(7.5, route.length * 0.25)) : START
    this.player = {
      ...pos,
      y: this.asGhost ? this.ghost.height : 1.61,
      roll: 0,
      yaw: this.asGhost ? toYaw(pos, START) - 0.113 : toYaw(START, route.at(1.5)),
      pitch: -0.047,
    }
    this.withFriends = !this.asGhost && (party || !!options.withFriends)
    this.guests = this.asGhost || this.withFriends ? createGuests(this, party) : []
    this.visitor = this.asGhost ? this.guests[0] : { ...START, d: 0, state: 'walk' }
    this.heading = this.player.yaw + Math.PI
    this.tracked = null
    initFixtures(this)
    this.hidden = null
    this.hideFacing = 0
    this.canHide = null
    this.lastSpot = null
    this.lamp = !this.asGhost
    this.focus = false
    this.scan = null
    this.scanAmount = 0
    this.guidance = !this.asGhost
    this.heart = 76
    this.fear = 0
    this.cool = 0
    this.strike = 0
    this.warp = 0
    this.shock = 0
    this.static = 0
    this.flicker = 0
    this.ar = 0
    this.heldKeys = new Set()
    this.moving = false
    this.speed = 0
    this.stride = 0
    this.notice = ''
    this.noticeLeft = 0
    this.noticeType = 'info'
    this.ambush = null
    this.hunter = {
      ...direction(),
      target: null,
      nextAt: 0,
      side: 0,
      calm: 0.47,
      inspections: 0,
      prior: null,
      phase: 0,
      reactTime: 0,
      turn: 0,
      retreat: 0,
      strategy: '伏击',
      lastAttack: -100,
    }
    this.footTime = 0
    this.pulseAt = 0
    if (party) initRound(this, this.gameMode, options)
    else if (!this.asGhost) this.chooseHide()
    this.refresh()
  }
  play(name, value) {
    this.onEvent(name, value)
  }
  get eye() {
    return this.asGhost && this.possession ? this.possession.view : this.player
  }
  // A deliberate selection persists through hiding and possession. Area
  // effects still reach everyone standing near the actual sound or prop.
  get subject() {
    return this.tracked ?? this.nearestGuest(this.possession ?? this.eye)
  }
  selectGuest() {
    const prior = this.tracked?.id ?? 0
    this.tracked = this.guests.find((g) => g.id > prior && g.state !== 'leave') ?? null
    this.play('click')
    this.notify(this.tracked ? '跟踪 · ' + this.tracked.name : '自动跟踪最近的游客', 1.1)
  }
  nearestGuest(p = this.eye, visible = false) {
    let best,
      range = Infinity
    for (const g of this.guests) {
      const d = distance(g, p)
      if (g.state !== 'leave' && d < range && (!visible || this.lineOfSight(p, g))) {
        range = d
        best = g
      }
    }
    return best ?? this.visitor
  }
  localSound(source) {
    const p = this.eye,
      relative = distance(source, p)
    const lateral = Math.cos(p.yaw) * (source.x - p.x) - Math.sin(p.yaw) * (source.z - p.z)
    return { relative, pan: clamp((lateral / Math.max(1.45, relative)) * 1.64, -0.84, 0.84) }
  }
  syncDoors() {
    const panels = gateLeaves(this.gateOpen)
    this.panels = panels
    if (this.possession?.mobile) this.possession.blocks = this.possession.solids.concat(panels)
    this.walkBlocks = this.nav.blocks.concat(panels)
    this.sightBlocks = fixed.concat(panels)
  }
  notify(text, time = 1.9, type = 'info') {
    this.notice = text
    this.noticeLeft = time
    this.noticeType = type
  }
  look(dx, dy) {
    if (this.finished || this.ending || still(this) || this.round?.phase === 'ceremony') return
    look(this, dx, dy)
  }
  action(code) {
    if (this.finished || this.ending) return
    if (this.round) return roundAction(this, code)
    this.standardAction(code)
  }
  standardAction(code) {
    if (code === 'KeyM') {
      this.guidance = !this.guidance
      this.notify(this.guidance ? '已显示地面引导' : '已隐藏地面引导', 1.1)
      return
    }
    if (this.asGhost) {
      if (code === 'KeyZ') return this.selectGuest()
      if (this.phase) return
      if (this.possession) return useHost(this, code)
      if (code === 'KeyB') {
        this.soundIndex = (this.soundIndex + 1) % noises.length
        this.notify('右键 · ' + noises[this.soundIndex].name, 1)
        return
      }
      if (code === 'KeyT' || code === 'Mouse2') return noise(this, this.soundIndex)
      if (/^Digit[5-8]$/.test(code)) return noise(this, Number(code.at(-1)) - 5)
      if (code === 'KeyG' || code === 'KeyV') return manifest(this, code === 'KeyG')
      if (code === 'BracketLeft' || code === 'BracketRight')
        return cycleHost(this, code === 'BracketLeft' ? -1 : 1)
      if (['KeyX', 'KeyC', 'KeyF', 'KeyR'].includes(code)) {
        if (this.hidden) return this.notify('先按 E 离开藏身点', 1.25)
        if (this.disguised && code !== 'KeyR') return this.notify('先按 R 解除伪装', 1.25)
        if (code === 'KeyX') return phase(this)
        if (code === 'KeyC') return climb(this)
        if (code === 'KeyF') {
          // Pointer movement and F can arrive between the same pair of frames.
          findHosts(this)
          return possess(this)
        }
        return special(this)
      }
    }
    if (code === 'KeyE') {
      if (this.asGhost) {
        if (this.hidden) this.unhide(false)
        else if (this.canHide) this.hideIn(this.canHide)
        else if (this.closeTrap) this.trigger(this.closeTrap)
        else this.notify('靠近藏身点或机关后再按 E', 1.45)
      } else if (this.nearExit) {
        this.end()
      } else if (this.scan) {
        this.notify('用手电持续照射，按住右键可加快扫描', 1.8)
      } else this.notify('沿地面箭头前进，木门会自动滑开', 1.7)
      return
    }
    if (!this.asGhost) {
      if (this.withFriends && code === 'KeyR') return callFriends(this)
      if (code === 'Mouse0' || code === 'KeyF') {
        this.lamp = !this.lamp
        this.play('click')
        if (!this.lamp) this.focus = false
      }
      if (code === 'Mouse2') {
        this.lamp = true
        this.focus = true
      }
      return
    }
    if (code === 'KeyQ') {
      this.teleport()
      return
    }
    if (code === 'Space' || code === 'Mouse0') {
      this.scare()
      return
    }
    if (code.startsWith('Digit') && TRAPS[Number(code.slice(5)) - 1]) {
      const kind = TRAPS[Number(code.slice(5)) - 1]
      const item = this.remote(kind)
      if (!item) this.notify('楼里没有这种机关')
      else this.trigger(item)
    }
  }
  remote(kind) {
    const a = this.subject
    let target,
      min = Infinity
    for (const t of this.traps) {
      if (t.kind !== kind) continue
      const d = distance(t, a)
      if (d < min) {
        min = d
        target = t
      }
    }
    return target
  }
  trigger(obj) {
    const def = propTypes[obj.kind]
    if (obj.cool > 0) {
      if (this.asGhost) this.notify('机关正在复位', 1.1)
      return
    }
    obj.active = def.time
    if (this.round) this.round.attacks++
    obj.cool = def.cooldown
    obj.alerted.clear()
    this.play(obj.kind, this.localSound(obj))
    if (obj.kind === 'tv') this.static = 0.26
    if (obj.kind === 'strobe') this.rooms.find((r) => r.name === zone(obj)).flicker = def.time
    if (obj.kind === 'scanner') this.ar = def.time
    if (this.asGhost) this.notify('已启动 · ' + def.name, 1.3)
    else if (!this.round) this.fear = Math.min(1, this.fear + 0.149)
  }
  lineOfSight(item, p) {
    if (!clearLine(item, p, this.sightBlocks, 0.02)) return false
    for (const other of this.props) {
      if (other === item || propTypes[other.kind].height < 1.37) continue
      if (!clearLine(item, p, [boundsOf(other)])) return false
    }
    return true
  }
  // Try the prop's opening first, then the other sides. A rotated cabinet against a wall must never trap a player.
  exitFor(item) {
    if (item.exit !== undefined) return item.exit
    const solid = [...fixed, ...doorways, ...this.props.filter((p) => p !== item).map(boundsOf)]
    const angle = dir(item),
      depth = propTypes[item.kind].depth / 2
    const target = ahead(item, angle, depth + 0.446)
    const candidates = [target]
    for (const d of [1.01, 1.42, 1.86, 2.32])
      for (let i = 0; i < 16; i++) {
        const rot = ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 8
        candidates.push(ahead(item, angle + rot, d))
      }
    item.exit =
      candidates.find(
        (p) =>
          onPlan(p) &&
          !pointBlocked(p, this.nav.blocks, 0.325) &&
          !pointBlocked(p, doorways) &&
          clearLine(item, p, solid, 0.037) &&
          this.nav.find(p, item.nearest.point)
      ) ?? null
    return item.exit
  }
  hideIn(item, warp = false) {
    const exit = this.exitFor(item)
    if (!exit) {
      this.notify('这个藏身点的开口被挡住了')
      return false
    }
    if (this.hidden) {
      const before = this.byId.get(this.hidden)
      before.opening = 0.46
    }
    const p = this.player
    this.surface = 'floor'
    this.wall = null
    p.roll = 0
    if (this.disguised) reveal(this)
    this.returnPos = exit
    const angle = facing(item, exit)
    this.hideFacing = angle - Math.PI
    this.hidden = item.id
    Object.assign(p, between(item, exit, 0.54))
    p.y = { locker: 1.635, doll: 1.72, vent: 0.71 }[item.kind]
    p.yaw = this.hideFacing
    const visitorAngle = toYaw(p, this.subject)
    p.yaw += clamp(diffAngle(visitorAngle, p.yaw), -1.05, 1.05)
    p.pitch = item.kind === 'vent' ? 0.097 : -0.035
    item.opening = 0.27
    this.play(warp ? 'warp' : 'hide')
    this.notify('已藏入' + propTypes[item.kind].name, 1.26)
    this.canHide = null
    return true
  }
  unhide(loud) {
    const item = this.byId.get(this.hidden)
    if (!item) return
    item.opening = loud ? 1.53 : 0.75
    this.hidden = null
    this.lastSpot = { id: item.id, until: this.time + 4.2 }
    Object.assign(this.player, this.returnPos, { y: this.ghost.height })
    this.play('release')
    if (!loud) this.notify('已离开藏身点', 1)
  }
  teleport() {
    if (this.warp > 0) {
      this.notify('移形正在恢复', 1)
      return
    }
    const current = this.hidden ? this.byId.get(this.hidden) : null
    const min = Math.max(this.subject.d - 0.65, current ? current.nearest.d + 0.41 : 0)
    const sorted = [
      ...this.hides.filter((h) => h.nearest.d >= min),
      ...this.hides.filter((h) => h.nearest.d < min),
    ]
    const wasHere = (h) => h.id === this.lastSpot?.id && this.time < this.lastSpot.until
    const target =
      sorted.find((h) => h !== current && !wasHere(h) && this.exitFor(h)) ??
      sorted.find((h) => h !== current && this.exitFor(h))
    if (!target) {
      this.notify('没有其他可用的藏身点')
      return
    }
    if (this.hideIn(target, true)) {
      this.warp = 1.52
      this.static = 0.55
    }
  }
  scare() {
    if (this.cool > 0) {
      this.notify('稍等片刻，再次出击', 0.86)
      return
    }
    const surprise = !!this.hidden || this.disguised || this.surface !== 'floor'
    if (this.hidden) this.unhide(true)
    if (this.disguised) reveal(this)
    const p = this.player
    const target =
      this.tracked && distance(this.tracked, p) < 5 && this.lineOfSight(p, this.tracked)
        ? this.tracked
        : this.nearestGuest(p, true)
    this.strike = 0.78
    if (this.round) this.round.attacks++
    this.cool = 2.71
    this.play('strike')
    if (this.ghostType !== 'longhair') this.play(this.ghost.sound)
    const a = distance(target, p) < 5 ? facing(p, target) : p.yaw + Math.PI
    const impulse = Math.min(surprise ? 1.24 : 0.64, Math.max(0, distance(target, p) - 0.92))
    if (this.surface === 'floor') slide(p, Math.sin(a) * impulse, Math.cos(a) * impulse, this.walkBlocks)
    if (surprise && distance(target, p) < 5.5) {
      p.yaw = toYaw(p, target)
      p.pitch = Math.atan2(1.41 - p.y, Math.max(0.83, distance(target, p)))
    }
    let hit,
      nearby = false
    for (const g of this.guests) {
      if (distance(g, p) > (surprise ? 5.15 : 4.02) || !this.lineOfSight(p, g) || g.state === 'leave')
        continue
      nearby = true
      const type = surprise || g.fear > 0.31 || g.state === 'watch' ? 'scream' : 'freeze'
      const power = this.round ? (surprise ? 0.88 : 0.69) : surprise ? 0.51 : 0.36
      if (frighten(this, g, type, p, power) && (!hit || g === this.tracked || g.faint)) hit = g
    }
    if (hit)
      this.notify(
        hit.name + (hit.faint ? '吓得躺平了' : hit.state === 'scream' ? '吓得尖叫起来' : '僵住了'),
        1.48,
        'alert'
      )
    else this.notify(nearby ? '游客仍在惊慌中' : '游客还在远处，靠近后再出击', 1.36)
  }

  chooseHide() {
    const ai = this.hunter
    let best,
      penalty = Infinity
    // Positive side = right of the route. Prefer an unseen flank, especially after a successful scan.
    for (const item of this.hides) {
      const { d, dist, side } = item.nearest
      if (item.used || d < this.progress - 1.65 || dist > 5.6) continue
      const flank = clamp(ai.side * side, -1, 1)
      const cost = Math.max(0, d - this.progress) + dist * 0.676 + flank * (5.2 + ai.calm * 2.4)
      if (cost < penalty) {
        best = item
        penalty = cost
      }
    }
    ai.target = best ?? null
    ai.strategy = ai.calm > 0.67 ? '突进' : Math.abs(ai.side) > 0.27 ? '侧袭' : '伏击'
  }
  scanTarget(dt) {
    const p = this.player
    let min = Infinity,
      choice
    if (this.lamp && !this.ambush) {
      for (const obj of this.hides) {
        const d = distance(obj, p)
        if (d > (this.focus ? 9.3 : 6.7) || obj.used) continue
        const aim = propTypes[obj.kind].aim
        const dy = Math.atan2(aim - p.y, Math.max(d, 0.22))
        const dev = Math.hypot(diffAngle(p.yaw, toYaw(p, obj)), p.pitch - dy)
        const limit = (this.focus ? 0.074 : 0.135) + Math.atan2(0.429, d)
        if (dev < limit && dev < min && this.lineOfSight(obj, p)) {
          choice = obj
          min = dev
        }
      }
    }
    if (choice !== this.scan) this.scanAmount = 0
    this.scan = choice ?? null
    if (!choice) {
      this.scanAmount = 0
      return
    }
    this.scanAmount += dt * (this.focus ? 2.72 : 1.21)
    if (this.scanAmount < 1) return
    const ai = this.hunter
    if (choice === ai.target) {
      stopRoaming(this)
      this.apparition = null
      this.play('found')
      ai.inspections++
      choice.used = true
      choice.reveal = 1.95
      choice.opening = 1.6
      this.notify('发现鬼影，已阻止这次伏击', 2.08, 'safe')
      ai.calm = Math.min(1, ai.calm + 0.16)
      ai.target = null
      ai.nextAt = this.time + 1.89
      ai.side = clamp(ai.side + 0.49 * choice.nearest.side, -1, 1)
    } else {
      choice.used = true
      choice.opening = 0.61
      this.play('clear')
      this.notify('这里是空的', 1.05, 'safe')
    }
    this.scanAmount = 0
    this.scan = null
  }
  ambushPlayer(item) {
    const ai = this.hunter
    if (item) {
      item.used = true
      item.opening = 1.72
    }
    ai.target = null
    stopRoaming(this)
    this.apparition = null
    if (this.possession) possess(this)
    ai.phase++
    ai.lastAttack = this.time
    const strength = clamp(0.41 + ai.calm * 0.64 + ai.inspections * 0.064, 0.46, 1)
    const p = this.player
    // A positive world yaw turns the view left. If the visitor keeps checking left, emerge on the right.
    const flank = ai.side > 0.12 ? 1 : ai.side < -0.12 ? -1 : -item?.nearest.side || (ai.phase % 2 ? 1 : -1)
    // After a quiet stretch she can drop to the floor instead of always lunging upright.
    const crawl =
      this.ghostType === 'crawler' ||
      (this.ghostType === 'longhair' &&
        (item?.kind === 'vent' || (ai.phase % 2 === 0 && item?.kind !== 'doll')))
    // The first cabinet opens slowly. Leave a beat for the eye behind the slats
    // and keep the figure at arm's length before the later, closer encounters.
    const hesitant = ai.phase === 1 && item?.kind === 'locker' && ai.strategy === '伏击'
    this.ambush = {
      elapsed: 0,
      crawl,
      hesitant,
      duration: crawl ? 2.85 : hesitant ? 2.63 : 2.06,
      item,
      strength,
      flank,
      strategy: ai.strategy,
      yaw: p.yaw,
      origin: item ? { x: item.x, z: item.z } : ahead(p, p.yaw + Math.PI, 3),
    }
    this.shock = hesitant ? 0.57 : 1
    moment(
      this,
      p,
      item ? propTypes[item.kind].name + '里冒出鬼影' : '走廊现身',
      '差点没拿稳手机！',
      'scare',
      strength + 3
    )
    this.static = hesitant ? 0.086 : 0.32
    this.fear = hesitant ? 0.59 : 0.87
    ai.reactTime = 2.47
    ai.turn = 0
    ai.retreat = 0
    ai.nextAt = this.time + 9.5 + (1 - ai.calm) * 3.5
    this.play(hesitant ? 'emerge' : 'attack', { strength, pan: ai.strategy === '侧袭' ? -0.68 * flank : 0 })
    for (const g of this.guests) {
      if (distance(g, p) < 6.2 && clearLine(g, p, this.sightBlocks)) {
        frighten(this, g, g.id === 2 ? 'scream' : 'freeze', p, 0.41)
      }
    }
    if (this.ghostType !== 'longhair') this.play(this.ghost.sound)
    if (strength > 0.815) this.flicker = 1.7
  }
  updateHunter(dt) {
    const ai = this.hunter,
      p = this.player
    const road = this.route.at(this.progress)
    const direction = toYaw(road, this.route.at(this.progress + 0.92))
    const side = -Math.sin(diffAngle(p.yaw, direction))
    ai.side = mix(ai.side, side, dt * 0.584)
    if (ai.reactTime > 0) {
      if (this.heldKeys.has('KeyS')) ai.retreat += dt
      ai.reactTime = decay(ai.reactTime, dt)
      if (!ai.reactTime) {
        const flinch = clamp(ai.turn * 0.47 + ai.retreat * 0.87, 0, 1)
        ai.calm = clamp(ai.calm * 0.366 + (1 - flinch) * 0.634, 0.08, 0.97)
      }
    }
    if (this.ambush) {
      this.ambush.elapsed += dt
      this.shock = decay(this.shock, dt * 0.764)
      if (this.ambush.elapsed > this.ambush.duration) this.ambush = null
    }
    this.scanTarget(dt)
    if (!ai.target && this.time > ai.nextAt && !this.ambush) this.chooseHide()
    if (ai.target) {
      const obj = ai.target
      const dist = distance(obj, p)
      // A faraway actor can still change their hiding spot until the visitor approaches.
      if (dist > 7 && this.time > ai.nextAt && !this.scan) {
        this.chooseHide()
        ai.nextAt = this.time + 0.74
      } else if (dist < 2.13 + ai.calm * 0.83 && this.time > ai.nextAt && this.lineOfSight(obj, p)) {
        if (obj !== this.scan || this.scanAmount < 0.27 || dist < 1.45) this.ambushPlayer(obj)
      } else if (this.progress > obj.nearest.d + 2.74 && dist > 3) {
        obj.used = true
        ai.target = null
      } else if (!obj.rustled && dist < 5 && this.lineOfSight(obj, p)) {
        obj.rustled = true
        obj.rustleAt = this.time
        this.play('rustle', this.localSound(obj))
      }
    } else if (
      this.time - ai.lastAttack > 11 &&
      this.time > ai.nextAt + 1 &&
      this.progress > 5 &&
      this.route.length - this.progress > 4 &&
      this.hides.length === 0
    ) {
      // Layouts consisting solely of scenery still get roaming encounters.
      ai.strategy = ai.calm > 0.67 ? '突进' : '侧袭'
      this.ambushPlayer(null)
    }
    for (const t of this.traps) {
      if (
        !t.used &&
        distance(t, p) < (t.kind === 'projector' ? 2.63 : 3.02) &&
        clearLine(p, t, this.sightBlocks)
      ) {
        t.used = true
        hauntProp(this, t)
      }
    }
    direct(this, dt)
    if (this.time > this.pulseAt && this.fear > 0.263) {
      this.play('heart')
      this.pulseAt = this.time + 60 / this.heart
    }
  }
  refresh() {
    const p = this.player
    if (!this.hidden && !this.phase) {
      const near = this.route.nearest(p, Math.max(0, this.progress - 4.8), this.progress + 9)
      this.progress = near.dist < 3.6 ? near.d : this.route.nearest(p).d
    }
    this.nearExit = distance(p, END) < 2.04 && clearLine(p, END, fixed)
    this.canHide = null
    this.closeTrap = null
    findHosts(this)
    if (
      this.asGhost &&
      !this.hidden &&
      !this.possession &&
      !this.disguised &&
      !this.phase &&
      this.surface === 'floor'
    ) {
      let best = Infinity
      for (const item of this.hides) {
        const d = distance(item, p),
          angle = Math.abs(diffAngle(p.yaw, toYaw(p, item)))
        if (d < 2.87 && (angle < 1.36 || d < 1.56) && d + angle < best && this.lineOfSight(item, p)) {
          best = d + angle
          this.canHide = item
        }
      }
      this.closeTrap = this.traps.find(
        (t) =>
          distance(t, p) < 2.81 && Math.abs(diffAngle(p.yaw, toYaw(p, t))) < 0.86 && this.lineOfSight(t, p)
      )
    }
  }
  end() {
    if (this.ending || this.finished) return
    this.ending = 0.001
    this.play('open')
    this.heldKeys.clear()
    this.ambush = null
  }
  tick(dt) {
    if (this.finished) return
    this.time += dt
    if (this.round && (this.ending || this.round.phase === 'ceremony')) {
      playEnding(this, dt)
      updateFixtures(this, dt)
      return
    }
    if (this.ending) {
      this.ending += dt
      if (!this.asGhost) {
        const p = this.player
        p.yaw = turnToward(p.yaw, 0, dt * 6)
        p.pitch = mix(p.pitch, 0, dt * 5)
        p.x = mix(p.x, 32, dt * 5)
        p.z = mix(p.z, -2.19, dt * 2)
      }
      if (this.ending > 1.58) {
        this.finished = true
        this.play('end')
      }
    }
    if (still(this)) {
      this.speed = 0
      this.moving = false
    } else move(this, dt)
    this.refresh()
    this.cool = decay(this.cool, dt)
    this.strike = decay(this.strike, dt)
    this.warp = decay(this.warp, dt)
    this.static = decay(this.static, dt * 1.55)
    this.flicker = decay(this.flicker, dt)
    this.ar = decay(this.ar, dt)
    if (this.round) this.shock = decay(this.shock, dt * 1.6)
    else this.fear = decay(this.fear, dt * 0.105)
    this.noticeLeft = decay(this.noticeLeft, dt)
    this.heart = mix(
      this.heart,
      72 + this.fear * 68 + this.speed * 3.4 + Math.sin(this.time * 1.74) * 2,
      Math.min(1, dt * 2.71)
    )
    if (!this.ending) {
      haunting(this, dt)
      if (this.round) updateRound(this, dt)
      else {
        if (!this.asGhost) this.updateHunter(dt)
        if (this.guests.length) updateGuests(this, dt)
      }
    }
    if (this.asGhost && !this.round) walkOut(this, dt)
    updateFixtures(this, dt)
    for (const t of this.props) {
      t.opening = decay(t.opening, dt)
      t.active = decay(t.active, dt)
      t.cool = decay(t.cool, dt)
      const openSpeed = this.ambush?.hesitant && this.ambush.item === t ? 1.96 : 5.28
      t.open = clamp(t.open + (t.opening > 0 ? dt * openSpeed : -dt * 2.71), 0, 1)
      t.reveal = decay(t.reveal, dt)
    }
  }
}
