import { $, key, toast } from './ui.js'
import { icon } from './icons.js'
import { modal } from './options.js'
import { drawPlan, fitPlan } from './blueprint.js'
import {
  plan,
  readLayout,
  saveLayout,
  MAX_PINS,
  MAX_PROPS,
  validLayout,
  validStarts,
  guestStarts,
} from './route.js'
import {
  propTypes,
  defaultLayout,
  clamp,
  distance,
  boundsOf,
  canPlace,
  pointBlocked,
  onPlan,
  START,
  END,
} from './level.js'
import { ghosts, friends } from './cast.js'
import { chooseCrew } from './crew.js'
import './editor.css'

const snap = (a) => Math.round(a * 20) / 20
const copy = (v) => structuredClone(v)
const types = { hide: '藏身点', trap: '机关', scene: '陈设' }
const directions = ['朝下', '朝右', '朝上', '朝左']
const sym = (kind, size = 18) => icon(kind, size)
function markup() {
  return `
  <header class="edit-head">
    <div class="edit-brand"><button class="edit-back" id="leave-editor" title="返回主菜单" aria-label="返回主菜单">${sym('back', 24)}</button>
      <h2>${sym('editor', 30)} 老板模式</h2><i></i><span>槐荫公寓 · 七号楼</span></div>
    <div class="edit-main-actions">
      <button class="btn" id="load">${sym('load')} 读取布局</button>
      <button class="btn" id="save">${sym('save')} 保存布局</button>
      <div class="test-launch">
        <button class="btn primary" id="try">${sym('start')} 试玩布局 ${sym('down', 16)}</button>
        <div id="test-options" hidden>
          <button data-play="ghost">${sym('ghost', 23)} 扮演鬼怪</button>
          <button data-play="visitor">${sym('visitor', 23)} 扮演游客</button>
        </div>
      </div>
    </div>
  </header>
  <aside class="palette">
    <div class="edit-tabs">
      <button data-tool="select">${sym('pointer')} 选择移动</button>
      <button data-tool="route">${sym('route')} 绘制路线</button>
    </div>
    <section class="library">
      <div class="palette-title"><i class="stamp"></i>道具库</div>
      <div class="asset-grid">${Object.entries(propTypes)
        .map(
          ([id, d]) => `
        <button data-kind="${id}" class="asset ${d.type}" title="${d.name}（${types[d.type]}）">
          <img src="${import.meta.env.BASE_URL}art/props/${id}.webp" draggable="false" alt=""><span>${d.name}</span>
        </button>`
        )
        .join('')}</div>
      <div class="legends">${Object.entries(types)
        .map(([id, name]) => `<span class="${id}"><i></i>${name}</span>`)
        .join('')}</div>
    </section>
    <section class="route-block">
       <div class="palette-title"><i class="stamp"></i>游客路线</div>
       <div class="route-count"><span id="pin-count"></span><span id="distance"></span></div>
       <button id="remove-pins" class="btn">${sym('route', 17)} 清空路点</button>
    </section>
    <div class="palette-base">
      <button id="reset" title="恢复默认布局">${sym('reset', 16)} 恢复默认</button>
      <button id="edit-help">${sym('key', 18)} 操作说明</button>
    </div>
  </aside>
  <div class="workspace">
    <div class="map-tools">
      <div class="map-group">
        <button id="undo" title="撤销" aria-label="撤销">${sym('reset', 19)}</button>
        <button id="redo" title="重做" aria-label="重做">${sym('reset', 19)}</button>
      </div>
      <div class="save-state"><i></i><span id="state-text"></span></div>
      <button id="crew" title="角色与起点">${sym('visitor', 19)} 角色 <span id="crew-label"></span>${sym('down', 15)}</button>
      <div class="map-group zoom">
        <button id="smaller" aria-label="缩小">${sym('minus')}</button>
        <button id="fit" title="重置视图">100%</button>
        <button id="larger" aria-label="放大">${sym('plus')}</button>
      </div>
    </div>
    <div class="draw-area">
      <canvas id="plan" tabindex="0" aria-label="七号楼平面图"></canvas>
      <div id="hover" hidden></div>
      <div id="blocked" hidden></div>
    </div>
    <div class="inspect">
      <div id="edit-desc"></div>
      <div class="edit-actions"><button id="rotate" class="btn">${sym('rotate')} 旋转 ${key('R')}</button>
        <button id="remove" class="btn">${sym('delete')} 删除 ${key('Del')}</button></div>
    </div>
  </div>`
}

export class Editor {
  constructor(events) {
    this.events = events
    this.host = $('editor')
    this.host.innerHTML = markup()
    this.canvas = $('plan')
    this.g = this.canvas.getContext('2d')
    this.undo = []
    this.redo = []
    this.zoom = 1
    this.dx = this.dy = 0
    this.tool = 'select'
    this.kind = null
    this.turn = 0
    this.pin = -1
    this.bind()
  }
  enter(layout) {
    if (!this.layout) {
      this.layout = copy(layout)
      this.saved = readLayout()
      this.analyze()
    }
    this.cursor = null
    this.drag = null
    this.preview = null
    this.resize()
    this.sync()
  }
  leave() {
    this.drag = null
    this.preview = null
    $('test-options').hidden = true
    $('hover').hidden = true
  }
  bind() {
    $('leave-editor').onclick = () => this.events.back()
    $('edit-help').onclick = () => this.events.help()
    $('undo').onclick = () => this.step(this.undo, this.redo)
    $('redo').onclick = () => this.step(this.redo, this.undo)
    $('smaller').onclick = () => this.changeZoom(-0.18)
    $('larger').onclick = () => this.changeZoom(0.18)
    $('fit').onclick = () => {
      this.zoom = 1
      this.dx = this.dy = 0
      this.resize()
    }
    $('rotate').onclick = () => this.rotate()
    $('remove').onclick = () => this.remove()
    $('crew').onclick = () =>
      chooseCrew(this.layout, (draft, index) => {
        this.commit(draft)
        this.spawn = index
        this.setTool(index == null ? 'select' : 'spawn')
        if (index != null) toast('点击空地放置' + friends[index + 1].name + '，右键取消')
      })
    $('try').onclick = () => {
      $('test-options').hidden = !$('test-options').hidden
    }
    $('remove-pins').onclick = () => {
      const draft = copy(this.layout)
      draft.waypoints = []
      this.setTool('route')
      this.commit(draft)
      this.inserting = 0
      toast('已清空路点，依次点击图纸绘制新路线')
    }
    $('reset').onclick = () =>
      modal('恢复默认布局', '恢复初始的物件和游客路线。此操作可撤销，保存在浏览器里的布局仍会保留。', [
        ['取消'],
        [
          '恢复默认',
          () => {
            this.setTool('select')
            this.commit(defaultLayout())
            toast('已恢复初始布局')
          },
          true,
        ],
      ])
    $('save').onclick = () => {
      if (saveLayout(this.layout)) {
        this.saved = copy(this.layout)
        this.events.apply(this.layout)
        this.sync()
        toast('布局已保存到此浏览器')
      } else toast('保存失败，请检查路线或浏览器存储权限')
    }
    $('load').onclick = () => {
      const stored = readLayout()
      if (!stored) {
        toast('还没有可读取的布局，请先保存')
        return
      }
      this.saved = copy(stored)
      this.setTool('select')
      this.commit(stored)
      this.events.apply(stored)
      toast('已读取保存的布局')
    }
    this.host.querySelectorAll('[data-tool]').forEach((b) => (b.onclick = () => this.setTool(b.dataset.tool)))
    this.host.querySelectorAll('[data-kind]').forEach(
      (b) =>
        (b.onclick = () => {
          this.setTool(this.kind === b.dataset.kind ? 'select' : 'place', b.dataset.kind)
        })
    )
    this.host.querySelectorAll('[data-play]').forEach(
      (b) =>
        (b.onclick = () => {
          if (validLayout(this.layout)) this.events.play(b.dataset.play, this.layout)
          else toast('请先修正图纸中的无效位置或路线')
        })
    )
    this.host.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.test-launch')) $('test-options').hidden = true
    })
    const canvas = this.canvas
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onpointerdown = (e) => this.pointerDown(e)
    canvas.onpointermove = (e) => this.pointerMove(e)
    canvas.onpointerup = (e) => this.pointerUp(e)
    canvas.onpointercancel = () => {
      this.drag = this.preview = null
      this.paint()
    }
    canvas.onpointerleave = () => {
      $('hover').hidden = true
      if (!this.drag) {
        this.cursor = this.preview = null
        this.paint()
      }
    }
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.changeZoom(e.deltaY > 0 ? -0.16 : 0.16, e.offsetX, e.offsetY)
      },
      { passive: false }
    )
  }
  setTool(tool, kind = null) {
    this.tool = tool
    this.kind = tool === 'place' ? kind : null
    this.selected = null
    this.pin = -1
    this.turn = 0
    this.preview = this.drag = this.cursor = null
    this.inserting = null
    this.sync()
  }
  analyze() {
    const { nav, route, blocked } = plan(this.layout)
    this.nav = nav
    this.validCrew = validStarts(this.layout, nav)
    this.starts = route ? guestStarts(this.layout, nav, route) : []
    this.blocks = nav.blocks
    this.route = route
    this.blocked = blocked
    this.nextId = Math.max(0, ...this.layout.props.map((p) => p.id)) + 1
  }
  commit(layout) {
    if (JSON.stringify(layout) !== JSON.stringify(this.layout)) {
      this.undo.push(this.layout)
      if (this.undo.length > 80) this.undo.shift()
      this.redo = []
      this.layout = layout
      this.analyze()
    }
    this.sync()
  }
  step(from, to) {
    if (!from.length) return
    to.push(this.layout)
    this.layout = from.pop()
    this.analyze()
    this.setTool('select')
  }
  get chosen() {
    return this.layout.props.find((p) => p.id === this.selected)
  }
  empty(p) {
    return (
      onPlan(p) && !pointBlocked(p, this.blocks, 0.37) && distance(p, END) > 0.45 && distance(p, START) > 0.45
    )
  }
  hit(p) {
    const epsilon = Math.max(0.29, 6 / this.view.scale)
    return this.layout.props.find((obj) => {
      const b = boundsOf(obj)
      return (
        p.x > b.left - epsilon * 0.36 &&
        p.x < b.right + epsilon * 0.36 &&
        p.z > b.top - epsilon * 0.36 &&
        p.z < b.bottom + epsilon * 0.36
      )
    })
  }
  hitGuest(p) {
    if (this.tool !== 'select') return -1
    return this.starts.slice(1).findIndex((q) => distance(p, q) < Math.max(0.38, 7 / this.view.scale))
  }
  placeGuest(index, p) {
    const draft = copy(this.layout)
    draft.spawns ??= []
    while (draft.spawns.length <= index) draft.spawns.push(null)
    draft.spawns[index] = { x: p.x, z: p.z }
    if (!this.empty(p) || !validStarts(draft, this.nav)) {
      toast('请给游客选择可到达的空地，避开门口和同伴')
      this.sync()
      return
    }
    this.setTool('select')
    this.commit(draft)
  }
  hitPin(p) {
    return this.layout.waypoints.findIndex((q) => distance(p, q) < Math.max(0.424, 9 / this.view.scale))
  }
  locate(e) {
    const b = this.canvas.getBoundingClientRect()
    const u = e.clientX - b.left,
      v = e.clientY - b.top
    const p = this.view.world(u, v)
    return { x: snap(p.x), z: snap(p.z), u, v }
  }
  candidate(p) {
    const item = this.drag?.item
    const data = item
      ? { ...item, x: snap(p.x + this.drag.ox), z: snap(p.z + this.drag.oz) }
      : { kind: this.kind, x: p.x, z: p.z, turn: this.turn, id: this.nextId }
    this.invalid = !canPlace(data, this.layout)
    this.preview = data
    return data
  }
  pointerDown(e) {
    this.canvas.focus({ preventScroll: true })
    const p = this.locate(e),
      pin = this.hitPin(p)
    $('hover').hidden = true
    if (e.button === 2) {
      if (pin >= 0 && this.tool === 'route') {
        this.pin = pin
        this.selected = null
        this.remove()
      } else this.setTool('select')
      return
    }
    if (e.button === 1) {
      this.drag = { type: 'pan', ox: e.clientX - this.dx, oz: e.clientY - this.dy }
    } else if (this.tool === 'place') {
      const item = this.candidate(p)
      if (this.layout.props.length >= MAX_PROPS) {
        toast('物件数量已达上限')
        return
      }
      if (!this.invalid) {
        const draft = copy(this.layout)
        draft.props.push(item)
        this.setTool('select')
        this.selected = item.id
        this.commit(draft)
      } else toast('这里放不下，请避开墙、推拉门、物体和路点')
    } else if (this.tool === 'spawn') {
      this.placeGuest(this.spawn, p)
      return
    } else if (this.hitGuest(p) >= 0 && pin < 0) {
      this.pin = -1
      this.selected = null
      this.drag = { type: 'friend', index: this.hitGuest(p), start: p }
    } else if (pin >= 0) {
      this.pin = pin
      this.selected = null
      this.inserting = pin + 1
      this.drag = { type: 'pin', pin, start: p }
    } else if (this.tool === 'route') {
      if (this.layout.waypoints.length >= MAX_PINS) {
        toast('路点太多，请先移除部分路点')
        return
      }
      if (!this.empty(p)) {
        toast('请在可行走的空地上添加路点')
        return
      }
      const draft = copy(this.layout)
      const idx = this.inserting ?? this.route?.nearest(p).leg ?? draft.waypoints.length
      draft.waypoints.splice(idx, 0, { x: p.x, z: p.z })
      this.pin = idx
      this.inserting = idx + 1
      this.commit(draft)
    } else {
      const item = this.hit(p)
      this.pin = -1
      this.selected = item?.id ?? null
      if (item) this.drag = { type: 'item', item, ox: item.x - p.x, oz: item.z - p.z, start: p }
    }
    if (this.drag) this.canvas.setPointerCapture(e.pointerId)
    this.sync()
  }
  pointerMove(e) {
    const p = this.locate(e)
    this.cursor = p
    const drag = this.drag
    if (drag?.type === 'pan') {
      this.dx = e.clientX - drag.ox
      this.dy = e.clientY - drag.oz
      this.reframe()
    } else if (drag?.type === 'friend' || this.tool === 'spawn') {
      this.invalid = !this.empty(p)
      this.canvas.style.cursor = 'crosshair'
    } else if (drag?.type === 'pin') {
      if (distance(p, drag.start) > 0.09) {
        drag.point = { x: p.x, z: p.z }
        this.invalid = !this.empty(p)
      } else drag.point = null
    } else if (drag?.type === 'item') {
      if (distance(p, drag.start) > 0.081) this.candidate(p)
      else this.preview = null
    } else if (this.tool === 'place') this.candidate(p)
    else if (!drag) {
      const hit = this.hit(p),
        pin = this.hitPin(p)
      const hover = $('hover')
      const guest = this.hitGuest(p)
      hover.hidden = !hit && pin < 0 && guest < 0
      if (!hover.hidden) {
        hover.textContent =
          guest >= 0 && pin < 0
            ? friends[guest + 1].name + ' · 拖动起点'
            : hit
              ? propTypes[hit.kind].name
              : '路点 ' + (pin + 1)
        hover.style.left = clamp(p.u, 66, this.w - 66) + 'px'
        hover.style.top = Math.max(40, p.v) + 'px'
      }
      this.canvas.style.cursor =
        this.tool === 'route' ? 'crosshair' : hit || pin >= 0 || guest >= 0 ? 'grab' : 'default'
    }
    this.paint()
  }
  pointerUp(e) {
    const drag = this.drag
    if (!drag) return
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId)
    const obj = this.preview
    this.drag = this.preview = null
    if (drag.type === 'friend' && distance(this.locate(e), drag.start) > 0.09) {
      this.placeGuest(drag.index, this.locate(e))
      return
    }
    if ((drag.type === 'item' && obj) || (drag.type === 'pin' && drag.point)) {
      if (this.invalid) {
        toast('位置受阻，已还原')
        this.sync()
        return
      }
      const draft = copy(this.layout)
      if (obj) draft.props = draft.props.map((p) => (p.id === obj.id ? obj : p))
      else draft.waypoints[drag.pin] = drag.point
      this.commit(draft)
    } else this.sync()
  }
  rotate() {
    if (this.tool === 'place') {
      this.turn = (this.turn + 3) % 4
      if (this.cursor) this.candidate(this.cursor)
      this.sync()
      return
    }
    if (!this.chosen) return
    const draft = copy(this.layout),
      obj = draft.props.find((p) => p.id === this.selected)
    obj.turn = (obj.turn + 3) % 4
    if (!canPlace(obj, draft)) {
      toast('旋转后会重叠，请先移到空地')
      return
    }
    this.commit(draft)
  }
  remove() {
    if (!this.selected && this.pin < 0) return
    const draft = copy(this.layout)
    if (this.selected) draft.props = draft.props.filter((p) => p.id !== this.selected)
    else draft.waypoints.splice(this.pin, 1)
    this.selected = null
    this.pin = -1
    this.inserting = null
    this.commit(draft)
  }
  key(e) {
    if (e.repeat) return
    const ctrl = e.ctrlKey || e.metaKey
    if (ctrl && e.code === 'KeyZ') {
      e.preventDefault()
      e.shiftKey ? $('redo').click() : $('undo').click()
    }
    if (ctrl && e.code === 'KeyY') {
      e.preventDefault()
      $('redo').click()
    }
    if (ctrl && e.code === 'KeyS') {
      e.preventDefault()
      $('save').click()
    }
    if (e.code === 'Delete' || e.code === 'Backspace') {
      e.preventDefault()
      this.remove()
    }
    if (e.code === 'KeyR' && !ctrl) this.rotate()
    if (e.code === 'KeyV' && !ctrl) this.setTool('select')
    if (e.code === 'KeyB' && !ctrl) this.setTool('route')
  }
  sync() {
    const obj = this.chosen,
      placing = this.tool === 'place'
    const blocked = !this.route || !this.validCrew
    const spawning = this.tool === 'spawn'
    $('crew-label').textContent =
      ghosts[this.layout.ghostType ?? 'longhair'].name + ' · ' + (this.layout.guestCount ?? 3) + ' 人'
    $('crew').classList.toggle('selected', spawning)
    this.host.querySelectorAll('[data-kind],[data-tool]').forEach((b) => {
      const active = b.hasAttribute('data-tool') ? b.dataset.tool === this.tool : b.dataset.kind === this.kind
      b.classList.toggle('selected', active)
      b.setAttribute('aria-pressed', String(active))
    })
    $('undo').disabled = !this.undo.length
    $('redo').disabled = !this.redo.length
    $('rotate').disabled = !obj && !placing
    $('remove').disabled = !obj && this.pin < 0
    $('save').disabled = $('try').disabled = blocked
    $('remove-pins').disabled = !this.layout.waypoints.length
    $('pin-count').textContent = this.layout.waypoints.length + ' 个路点'
    $('distance').textContent = blocked ? '路线阻断' : this.route.length.toFixed(1) + ' 米'
    const current = JSON.stringify(this.layout),
      saved = current === JSON.stringify(this.saved)
    const title = saved ? '已保存' : current === JSON.stringify(defaultLayout()) ? '默认布局' : '尚未保存'
    $('state-text').textContent = title
    $('state-text').parentElement.classList.toggle('modified', title === '尚未保存')
    $('blocked').hidden = !blocked
    if (!this.validCrew) $('blocked').textContent = '游客起点被挡住了，请移动物件或在「角色」中重设起点'
    else if (blocked)
      $('blocked').textContent =
        `无法到达${this.blocked === this.layout.waypoints.length ? '出口' : '路点 ' + (this.blocked + 1)}，请移动障碍或路点`
    const pin = this.pin,
      kind = placing ? this.kind : obj?.kind
    const titleTag = spawning
      ? '放置' + friends[this.spawn + 1].name
      : kind
        ? propTypes[kind].name
        : pin >= 0
          ? '路点 ' + (pin + 1)
          : this.tool === 'route'
            ? '绘制路线'
            : '选择移动'
    const body = spawning
      ? '点击空地设置起点 · 右键取消'
      : placing
        ? `点击放置 · ${directions[this.turn]} · 右键取消`
        : obj
          ? `${types[propTypes[obj.kind].type]} · ${directions[obj.turn]} · 拖动可移动`
          : this.tool === 'route'
            ? pin >= 0
              ? '点击续画，拖动此点可调整位置'
              : '点击空地添加路点，右键移除路点'
            : pin >= 0
              ? '拖动路点可调整游客路线'
              : '点击选择物件，从道具库添加新物件'
    $('edit-desc').innerHTML =
      `${sym(kind ?? (this.tool === 'route' || pin >= 0 ? 'route' : 'pointer'), 19)} <b>${titleTag}</b><span>${body}</span>`
    this.canvas.style.cursor = placing || spawning || this.tool === 'route' ? 'crosshair' : 'default'
    this.paint()
  }
  reframe() {
    this.dx = clamp(this.dx, -this.w * this.zoom * 0.44, this.w * this.zoom * 0.44)
    this.dy = clamp(this.dy, -this.h * this.zoom * 0.44, this.h * this.zoom * 0.44)
    this.view = fitPlan(this.w, this.h, Math.min(42, this.h * 0.08, this.w * 0.05), this.zoom, this.dx, this.dy)
    $('fit').textContent = Math.round(this.zoom * 100) + '%'
    this.paint()
  }
  changeZoom(d, u = this.w * 0.5, v = this.h * 0.5) {
    const next = clamp(this.zoom * (1 + d), 0.62, 3.18),
      a = next / this.zoom
    this.dx = this.dx * a + (u - this.w * 0.5) * (1 - a)
    this.dy = this.dy * a + (v - this.h * 0.5) * (1 - a)
    this.zoom = next
    this.reframe()
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    this.w = rect.width
    this.h = rect.height
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(this.w * ratio)
    this.canvas.height = Math.round(this.h * ratio)
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.reframe()
  }
  paint() {
    if (!this.view) return
    const g = this.g,
      v = this.view
    g.clearRect(0, 0, this.w, this.h)
    const step = v.scale
    g.strokeStyle = '#735e3b20'
    g.lineWidth = 1
    g.beginPath()
    for (let i = v.x % step; i < this.w; i += step) {
      g.moveTo(i, 0)
      g.lineTo(i, this.h)
    }
    for (let j = v.z % step; j < this.h; j += step) {
      g.moveTo(0, j)
      g.lineTo(this.w, j)
    }
    g.stroke()
    g.fillStyle = '#6c593851'
    for (let i = v.x % (step * 4); i < this.w; i += step * 4)
      for (let j = v.z % (step * 4); j < this.h; j += step * 4) {
        g.fillRect(i - 2.5, j, 6, 1)
        g.fillRect(i, j - 2.5, 1, 6)
      }
    let data = this.layout,
      path = this.route
    if (this.drag?.point) {
      data = copy(this.layout)
      data.waypoints[this.pin] = this.drag.point
      path = this.invalid ? this.route : plan(data).route
    }
    drawPlan(g, v, data, path, {
      edit: true,
      starts: this.starts.map((p, i) => {
        const preview =
          this.cursor &&
          (this.drag?.type === 'friend'
            ? this.drag.index === i - 1
            : this.tool === 'spawn' && this.spawn === i - 1)
        return { ...(preview ? this.cursor : p), role: friends[i], invalid: preview && this.invalid }
      }),
      pin: this.pin,
      selected: this.selected,
      preview: this.preview,
      invalid: this.invalid,
    })
    if (this.tool === 'route' && this.cursor && !this.drag && this.empty(this.cursor)) {
      const idx = this.inserting ?? path?.nearest(this.cursor).leg ?? 0
      const p = v.screen(data.waypoints[idx - 1] ?? START),
        q = v.screen(data.waypoints[idx] ?? END),
        m = v.screen(this.cursor)
      g.save()
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(m.x, m.y)
      g.lineTo(q.x, q.y)
      g.strokeStyle = '#862716ad'
      g.setLineDash([5, 5])
      g.lineWidth = 1.4
      g.stroke()
      g.fillStyle = '#862716'
      g.fillRect(m.x - 4, m.y - 4, 8, 8)
      g.restore()
    }
  }
}
