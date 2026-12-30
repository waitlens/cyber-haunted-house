import * as T from 'three'
import { $, key } from './ui.js'
import { icon } from './icons.js'
import { clamp, distance, propTypes, TRAPS, zone } from './level.js'
import { timecode } from './render/displays.js'
import { reactions } from './simulation.js'
import { drawPlan, fitPlan } from './blueprint.js'
import './hud.css'

function update(el, html) {
  if (el._content !== html) {
    el.innerHTML = html
    el._content = html
  }
}
export class Hud {
  constructor(game) {
    this.game = game
    const ghost = game.asGhost
    this.hud = $('hud')
    this.hud.className = ghost ? 'as-ghost' : 'as-visitor'
    this.hud.innerHTML = `
      <div id="slits" hidden></div><div id="effect"></div>
      <div class="record"><i></i> REC <time id="counter">00:00:00</time><span class="battery"></span></div>
      <div id="feed" hidden><span>监控　07</span></div>
      <div class="status">
        <div class="chapter">${icon(ghost ? 'ghost' : 'visitor', 33)}<strong>${ghost ? '鬼怪' : '游客'}</strong><i></i><b id="zone"></b></div>
        <div id="objective"></div>
      </div>
      <div class="play-keys">${key('Tab')} 地图 <span></span> ${key('Esc')} 菜单</div>
      <div id="capture" hidden>点击画面锁定鼠标</div>
      <div class="reticle"><div id="sweep"></div><i></i></div>
      <div id="message" hidden></div><div id="prompt" hidden></div>
      ${
        ghost
          ? `<div id="tracking"><span></span><i></i></div>
        <div class="abilities">${TRAPS.map(
          (kind, i) => `
          <div class="ability" id="trap-${kind}">${key(i + 1)}${icon(kind, 21)}<b>${propTypes[kind].name}</b><small></small></div>`
        ).join('')}</div>
        <div class="corner-hint"><div>${key('空格')}<span id="attack"></span></div><div>${key('Q')}<span id="warp"></span></div></div>`
          : `<div class="corner-hint"><div>${key('F')} 开关手电</div><div>${key('按住右键')} 聚光扫描</div></div>`
      }
      <div id="route-board" hidden>
        <div class="board-title">${icon('map')} 槐荫公寓 · 七号楼 <i></i> 游览路线</div>
        <canvas id="radar"></canvas>
        <div class="board-note">三角标指示当前位置与朝向${ghost ? '　·　赭色圆点为游客' : ''}　·　松开 Tab 收起</div>
      </div>
      <div id="fadeout"></div>`
    this.vec = new T.Vector3()
    this.mapTime = -1
  }
  track(camera) {
    const { visitor: g, player: p, hidden } = this.game
    const screen = this.vec.set(g.x, 2.08, g.z).project(camera)
    const behind = screen.z > 1
    let x = screen.x,
      y = screen.y
    if (behind) {
      x = x < 0 ? 1.1 : -1.1
      y = 0
    }
    const node = $('tracking')
    const range = distance(g, p)
    const opportunity =
      hidden && range < 4.5 && !this.game.cool && !g.immune && this.game.lineOfSight(this.game.returnPos, g)
    const border = Math.abs(x) > 0.836 || Math.abs(y) > 0.686 || behind
    node.className = (border ? 'away ' : '') + (range < 4.1 ? 'close' : '')
    node.style.left = clamp((x + 1) * 50, 8.1, 91.9) + '%'
    let top = clamp((1 - y) * 50, 17.2, 73.4)
    if (this.game.noticeLeft && Math.abs(x) < 0.42 && top > 20 && top < 35) top = 19.7
    node.style.top = top + '%'
    const arrow = border ? icon(Math.abs(x) > 0.81 ? (x < 0 ? 'back' : 'arrow') : y < 0 ? 'down' : 'up', 14) : ''
    update(
      node.firstElementChild,
      `${arrow}${opportunity ? '出击时机' : reactions[g.state]} <b>${range.toFixed(1)} 米</b>`
    )
  }
  update(camera) {
    const sim = this.game,
      ghost = sim.asGhost
    const hidden = sim.byId.get(sim.hidden)
    const near = sim.canHide ?? sim.closeTrap
    update($('zone'), zone(sim.player))
    let prompt = ''
    let objective
    if (ghost) {
      this.track(camera)
      objective = hidden ? '等待游客靠近，抓准时机跳出' : '利用藏身点和机关惊吓游客'
      if (hidden) prompt = (sim.cool ? '' : `${key('空格')} 跳出惊吓 <i></i> `) + `${key('E')} 安静离开`
      else if (near && !sim.strike)
        prompt = `${key('E')} ${sim.canHide ? '藏入' : '启动'}${propTypes[near.kind].name}`
      update($('attack'), sim.cool > 0.05 ? `恢复中 ${sim.cool.toFixed(1)} 秒` : hidden ? '跳出' : '出击')
      update($('warp'), sim.warp > 0.05 ? `移形 ${sim.warp.toFixed(1)} 秒` : '移形')
      $('slits').hidden = !hidden
      if (hidden) $('slits').className = hidden.kind
      for (const kind of TRAPS) {
        const obj = sim.remote(kind),
          el = $('trap-' + kind)
        el.className = 'ability' + (!obj ? ' absent' : obj.active ? ' active' : obj.cool ? ' cooling' : '')
        update(
          el.lastElementChild,
          obj ? (obj.active ? '生效中' : obj.cool ? Math.ceil(obj.cool) + '秒' : '') : '未布置'
        )
      }
    } else {
      objective = sim.nearExit ? '已抵达出口' : sim.guidance ? '沿粉笔箭头找到出口' : '找到出口，按 M 显示引导'
      if (sim.progress < 9 && !sim.hunter.inspections && sim.hunter.target?.rustled && !sim.ambush) {
        objective = '向异响处持续照射可阻止伏击'
      }
      if (sim.nearExit) prompt = key('E') + ' 开门离场'
      else if (sim.scan) prompt = icon('eye', 18) + ' 扫描' + propTypes[sim.scan.kind].name + '中'
      else if (!sim.lamp) prompt = key('F') + ' 打开手机手电'
      $('sweep').style.setProperty('--pct', sim.scanAmount * 360 + 'deg')
    }
    update($('objective'), objective)
    $('prompt').hidden = !prompt || !!sim.ending
    update($('prompt'), prompt)
    $('message').hidden = !sim.noticeLeft || !!sim.ending
    $('message').className = sim.noticeType
    update($('message'), sim.notice)
    update($('counter'), timecode(sim.time))
    $('feed').hidden = !sim.ar
    $('feed').style.opacity = String(clamp(sim.ar, 0, 1))
    $('effect').className = sim.shock > 0.35 ? 'impact' : ''
    $('fadeout').style.opacity = String(clamp((sim.ending - 0.65) / 0.81, 0, 1))
    $('capture').hidden = !!document.pointerLockElement || !!sim.ending
    const board = $('route-board')
    board.hidden = !sim.heldKeys.has('Tab') || !!sim.ending
    if (!board.hidden && (sim.time - this.mapTime > 0.067 || this.mapTime === -1)) {
      this.mapTime = sim.time
      const canvas = $('radar')
      if (canvas.width !== 1080) {
        canvas.width = 1080
        canvas.height = 762
      }
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, 1080, 762)
      drawPlan(ctx, fitPlan(1080, 762, 56), sim.layout, sim.route, {
        player: sim.player,
        asGhost: ghost,
        guest: ghost ? sim.visitor : null,
      })
    } else if (board.hidden) this.mapTime = -1
  }
}
