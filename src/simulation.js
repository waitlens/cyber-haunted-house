import {
  ahead,
  between,
  boundsOf,
  clamp,
  clearLine,
  diffAngle,
  dir,
  distance,
  doorways,
  END,
  facing,
  fixed,
  gates,
  gateLeaves,
  isHide,
  isTrap,
  mix,
  onPlan,
  pointBlocked,
  propTypes,
  slide,
  START,
  TRAPS,
} from './level.js'
import { plan } from './route.js'

const decay = (v, dt) => Math.max(0, v - dt)
const toYaw = (a, b) => Math.atan2(a.x - b.x, a.z - b.z)
const turnToward = (a, b, amount) => a + diffAngle(b, a) * clamp(amount, 0, 1)
export const reactions = {
  wait: '入场观察',
  walk: '探索中',
  freeze: '僵住了',
  scream: '尖叫',
  run: '逃跑中',
  watch: '被吸引',
  leave: '正在离场',
}

export class Session {
  constructor(mode, layout, onEvent = () => {}) {
    this.mode = mode
    this.asGhost = mode === 'ghost'
    this.layout = layout
    this.onEvent = onEvent
    const { nav, route } = plan(layout)
    if (!route) throw new Error('路线不通，请先在老板模式调整路线')
    this.route = route
    this.nav = nav
    this.props = layout.props.map(p => ({
      ...p,
      active: 0,
      cool: 0,
      open: 0,
      opening: 0,
      reveal: 0,
      used: false,
      alerted: false,
      nearest: route.nearest(p),
    }))
    this.byId = new Map(this.props.map(p => [p.id, p]))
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
      y: 1.61,
      yaw: this.asGhost ? toYaw(pos, START) - 0.113 : toYaw(START, route.at(1.5)),
      pitch: -0.047,
    }
    this.visitor = {
      ...START,
      d: 0,
      angle: facing(START, route.at(1.1)),
      stride: 0,
      speed: 0,
      state: 'wait',
      timer: 2.8,
      immune: 0,
      look: 0,
    }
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
    this.guestFootTime = 0
    this.pulseAt = 0
    if (!this.asGhost) this.chooseHide()
    this.refresh()
  }
  play(name, value) {
    this.onEvent(name, value)
  }
  localSound(source) {
    const p = this.player,
      relative = distance(source, p)
    const lateral = Math.cos(p.yaw) * (source.x - p.x) - Math.sin(p.yaw) * (source.z - p.z)
    return { relative, pan: clamp((lateral / Math.max(1.45, relative)) * 1.64, -0.84, 0.84) }
  }
  syncDoors() {
    const panels = gateLeaves(this.gateOpen)
    this.walkBlocks = this.nav.blocks.concat(panels)
    this.sightBlocks = fixed.concat(panels)
  }
  notify(text, time = 1.9, type = 'info') {
    this.notice = text
    this.noticeLeft = time
    this.noticeType = type
  }
  look(dx, dy) {
    if (this.finished || this.ending) return
    const p = this.player
    p.yaw -= dx
    p.pitch = clamp(p.pitch - dy, -1.39, 1.37)
    if (this.hidden) p.yaw = this.hideFacing + clamp(diffAngle(p.yaw, this.hideFacing), -1.39, 1.39)
    if (this.hunter.reactTime > 0) this.hunter.turn += Math.min(0.8, Math.hypot(dx, dy))
  }
  action(code) {
    if (this.finished || this.ending) return
    if (code === 'KeyM') {
      this.guidance = !this.guidance
      this.notify(this.guidance ? '已显示地面引导' : '已隐藏地面引导', 1.1)
      return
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
    const a = this.visitor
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
    obj.cool = def.cooldown
    obj.alerted = false
    this.play(obj.kind, this.localSound(obj))
    if (obj.kind === 'tv') this.static = 0.26
    if (obj.kind === 'strobe') this.flicker = def.time
    if (obj.kind === 'scanner') this.ar = def.time
    if (this.asGhost) this.notify('已启动 · ' + def.name, 1.3)
    else this.fear = Math.min(1, this.fear + 0.149)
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
    const solid = [...fixed, ...doorways, ...this.props.filter(p => p !== item).map(boundsOf)]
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
        p =>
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
    this.returnPos = exit
    const angle = facing(item, exit)
    this.hideFacing = angle - Math.PI
    this.hidden = item.id
    Object.assign(p, between(item, exit, 0.54))
    p.y = { locker: 1.635, doll: 1.72, vent: 0.71 }[item.kind]
    p.yaw = this.hideFacing
    const visitorAngle = toYaw(p, this.visitor)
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
    Object.assign(this.player, this.returnPos, { y: 1.61 })
    this.play('release')
    if (!loud) this.notify('已离开藏身点', 1)
  }
  teleport() {
    if (this.warp > 0) {
      this.notify('移形正在恢复', 1)
      return
    }
    const current = this.hidden ? this.byId.get(this.hidden) : null
    const min = Math.max(this.visitor.d - 0.65, current ? current.nearest.d + 0.41 : 0)
    const sorted = [...this.hides.filter(h => h.nearest.d >= min), ...this.hides.filter(h => h.nearest.d < min)]
    const wasHere = h => h.id === this.lastSpot?.id && this.time < this.lastSpot.until
    const target =
      sorted.find(h => h !== current && !wasHere(h) && this.exitFor(h)) ??
      sorted.find(h => h !== current && this.exitFor(h))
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
    const surprise = !!this.hidden
    if (surprise) this.unhide(true)
    const p = this.player,
      g = this.visitor
    this.strike = 0.78
    this.cool = 2.71
    this.play('strike')
    const a = distance(g, p) < 5 ? facing(p, g) : p.yaw + Math.PI
    const impulse = Math.min(surprise ? 1.24 : 0.64, Math.max(0, distance(g, p) - 0.84))
    slide(p, Math.sin(a) * impulse, Math.cos(a) * impulse, this.walkBlocks)
    if (surprise && distance(g, p) < 5.5) {
      // Face the visitor when bursting out, even if the cabinet had to use a side exit.
      p.yaw = toYaw(p, g)
      p.pitch = Math.atan2(-0.18, Math.max(0.83, distance(g, p)))
    }
    if (distance(g, p) > (surprise ? 5.15 : 4.02) || !this.lineOfSight(p, g))
      this.notify('游客还在远处，靠近后再出击', 1.55)
    else if (g.immune > 0) this.notify('游客仍在惊慌中', 1)
    else this.react(surprise ? 'scream' : g.state === 'walk' ? 'freeze' : 'scream', p)
  }
  react(type, source) {
    const g = this.visitor
    if (g.immune > 0 || this.ending) return
    g.look = facing(g, source)
    g.immune = type === 'watch' ? 1.25 : 4.37
    g.state = type
    g.timer = { scream: 0.851, freeze: 1.927, watch: 1.274, run: 2.931 }[type]
    if (type === 'scream' || type === 'run') this.play('scream', this.localSound(g))
    if (type === 'freeze') this.play('gasp', this.localSound(g))
    const description = {
      scream: '游客吓得尖叫起来',
      freeze: '游客吓得僵住了',
      watch: '游客正盯着机关',
      run: '游客转身逃跑了',
    }
    this.notify(description[type], 1.48, type === 'watch' ? 'info' : 'alert')
  }
  updateGuest(dt) {
    const g = this.visitor
    g.timer = decay(g.timer, dt)
    g.immune = decay(g.immune, dt)
    if (!g.timer) {
      if (g.state === 'freeze' || g.state === 'scream') {
        g.timer = g.state === 'freeze' ? 1.85 : 3.29
        g.state = 'run'
        this.notify('游客正在逃跑', 1.21, 'alert')
      } else g.state = 'walk'
    }
    const move = g.state === 'walk' || g.state === 'run'
    g.speed = move ? (g.state === 'run' ? 3.19 : 1.064) : 0
    const next = this.route.at(g.d + 0.57)
    const target = move || g.state === 'wait' ? facing(g, next) : g.look
    g.angle = turnToward(g.angle, target, dt * (move ? 6.51 : 8.261))
    if (move) {
      g.d = Math.min(this.route.length, g.d + g.speed * dt)
      Object.assign(g, this.route.at(g.d))
      g.stride += g.speed * dt * 5.05
      if (this.time > this.guestFootTime) {
        this.play('step', this.localSound(g))
        this.guestFootTime = this.time + (g.state === 'run' ? 0.23 : 0.563)
      }
    }
    for (const item of this.traps) {
      const global = item.kind === 'scanner' || item.kind === 'strobe'
      if (
        !item.active ||
        item.alerted ||
        g.immune > 0 ||
        (!global && (distance(g, item) > 4.7 || !clearLine(g, item, this.sightBlocks)))
      )
        continue
      item.alerted = true
      this.react({ scanner: 'freeze', strobe: 'run', tv: 'watch', projector: 'scream' }[item.kind], item)
    }
    if (g.d >= this.route.length) {
      g.state = 'leave'
      this.end()
    }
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
    ai.phase++
    ai.lastAttack = this.time
    const strength = clamp(0.41 + ai.calm * 0.64 + ai.inspections * 0.064, 0.46, 1)
    const p = this.player
    // A positive world yaw turns the view left. If the visitor keeps checking left, emerge on the right.
    const flank = ai.side > 0.12 ? 1 : ai.side < -0.12 ? -1 : -item?.nearest.side || (ai.phase % 2 ? 1 : -1)
    // After a quiet stretch she can drop to the floor instead of always lunging upright.
    const crawl = item?.kind === 'vent' || (ai.phase % 2 === 0 && item?.kind !== 'doll')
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
    this.static = hesitant ? 0.086 : 0.32
    this.fear = hesitant ? 0.59 : 0.87
    ai.reactTime = 2.47
    ai.turn = 0
    ai.retreat = 0
    ai.nextAt = this.time + 9.5 + (1 - ai.calm) * 3.5
    this.play(hesitant ? 'emerge' : 'attack', { strength, pan: ai.strategy === '侧袭' ? -0.68 * flank : 0 })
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
        this.trigger(t)
      }
    }
    if (this.time > this.pulseAt && this.fear > 0.263) {
      this.play('heart')
      this.pulseAt = this.time + 60 / this.heart
    }
  }
  refresh() {
    const p = this.player
    if (!this.hidden) {
      const near = this.route.nearest(p, Math.max(0, this.progress - 4.8), this.progress + 9)
      this.progress = near.dist < 3.6 ? near.d : this.route.nearest(p).d
    }
    this.nearExit = distance(p, END) < 2.04 && clearLine(p, END, fixed)
    this.canHide = null
    this.closeTrap = null
    if (this.asGhost && !this.hidden) {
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
        t => distance(t, p) < 2.81 && Math.abs(diffAngle(p.yaw, toYaw(p, t))) < 0.86 && this.lineOfSight(t, p)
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
    if (this.ending) {
      this.ending += dt
      if (this.asGhost) {
        this.visitor.stride += dt * 4.62
        this.visitor.angle = turnToward(this.visitor.angle, Math.PI, dt * 5)
        this.visitor.z -= dt * 1.33
      } else {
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
    const p = this.player,
      k = this.heldKeys
    const dx = Number(k.has('KeyD')) - Number(k.has('KeyA'))
    const dz = Number(k.has('KeyW')) - Number(k.has('KeyS'))
    this.moving = !this.hidden && !!(dx || dz) && !this.ending
    const fast = (k.has('ShiftLeft') || k.has('ShiftRight')) && !this.focus
    const target = this.moving
      ? this.asGhost
        ? fast
          ? 5.39
          : 3.02
        : fast
          ? 4.28
          : this.focus
            ? 1.49
            : 2.42
      : 0
    this.speed = mix(this.speed, target, Math.min(1, dt * 13))
    if (this.moving) {
      const rate = (dt * this.speed) / Math.hypot(dx, dz)
      const s = Math.sin(p.yaw),
        c = Math.cos(p.yaw)
      slide(p, (c * dx - s * dz) * rate, (-s * dx - c * dz) * rate, this.walkBlocks)
      this.stride += dt * this.speed * 4.37
      if (this.time >= this.footTime) {
        this.play('step', { relative: 0, light: this.asGhost })
        this.footTime = this.time + (fast ? 0.279 : 0.493)
      }
    }
    this.refresh()
    this.cool = decay(this.cool, dt)
    this.strike = decay(this.strike, dt)
    this.warp = decay(this.warp, dt)
    this.static = decay(this.static, dt * 1.55)
    this.flicker = decay(this.flicker, dt)
    this.ar = decay(this.ar, dt)
    this.fear = decay(this.fear, dt * 0.105)
    this.noticeLeft = decay(this.noticeLeft, dt)
    this.heart = mix(
      this.heart,
      72 + this.fear * 68 + this.speed * 3.4 + Math.sin(this.time * 1.74) * 2,
      Math.min(1, dt * 2.71)
    )
    if (!this.ending) {
      if (this.asGhost) this.updateGuest(dt)
      else this.updateHunter(dt)
    }
    let changed = false
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i],
        prior = this.gateOpen[i]
      const open = g.end
        ? g.end === 'exit' && !!this.ending
        : distance(g, p) < 3.12 || (this.asGhost && distance(g, this.visitor) < 3.27)
      if (open && !prior && distance(g, p) < 6) this.play('gate', this.localSound(g))
      this.gateOpen[i] = clamp(prior + (open ? dt * 2.25 : -dt * 1.313), 0, 1)
      if (this.gateOpen[i] !== prior) changed = true
    }
    if (changed) this.syncDoors()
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
