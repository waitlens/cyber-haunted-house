import * as T from 'three'
import { $, key } from './ui.js'
import { icon } from './icons.js'
import { clamp, distance, propTypes, zone } from './level.js'
import { timecode } from './render/displays.js'
import { reactions } from './guests.js'
import { abilities, ghostPrompt, roster } from './abilities.js'
import { drawPlan, fitPlan } from './blueprint.js'
import { partyHTML, updatePartyHud, markers } from './party-hud.js'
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
    this.hud.dataset.mode = game.gameMode
    this.hud.innerHTML = `
      <div id="slits" hidden></div><div id="effect"></div>
      <div class="record"><i></i> REC <time id="counter">00:00:00</time><span class="battery"></span></div>
      <div id="feed" hidden><span>监控　07</span></div>
      <div class="status">
        <div class="chapter">${icon(ghost ? 'ghost' : 'visitor', 33)}<strong>${ghost ? game.ghost.name : '游客'}</strong><i></i><b id="zone"></b>${ghost ? '<span id="posture"></span>' : ''}</div>
        <div id="objective"></div>
      </div>
      <div class="play-keys">${key('Tab')} 地图 <span></span> ${key('Esc')} 菜单</div>
      <div id="capture" hidden>点击画面锁定鼠标</div>
      <div class="reticle"><div id="sweep"></div><i></i></div>
      <div id="message" hidden></div><div id="prompt" hidden></div>
      ${
        ghost
          ? `<div id="tracking"><span></span><i></i></div>
        <div class="abilities" id="hotbar"></div>
        <div id="support"><div id="supplement"></div><div>${key('B')} 切换右键声音</div></div>
        `
          : game.round
            ? ''
            : `<div class="corner-hint"><div>${key('F')} 开关手电</div><div>${key('按住右键')} 聚光扫描</div></div>`
      }
      ${game.round ? partyHTML(game) : ''}
      ${game.guests.length ? '<div id="roster"></div><div id="speech" hidden></div>' : ''}
      <div id="route-board" hidden>
        <div class="board-title">${icon('map')} 槐荫公寓 · 七号楼 <i></i> ${game.round ? '红圈标记目标' : '游览路线'}</div>
        <canvas id="radar"></canvas>
        <div class="board-note">三角标指示当前位置与朝向${ghost ? '　·　彩色圆点为游客，空心圈为本体' : game.withFriends ? '　·　彩色圆点为同伴' : ''}　·　松开 Tab 收起</div>
      </div>
      <div id="fadeout"></div>`
    this.vec = new T.Vector3()
    this.mapTime = -1
  }
  track(camera) {
    const { eye: p, hidden } = this.game
    const g = this.game.subject
    const height =
      Math.cos(camera.rotation.z) < -0.45 ? -0.06 : g.faint ? 0.72 : g.state === 'hide' ? 1.53 : 2.08
    const screen = this.vec.set(g.x, height, g.z).project(camera)
    const behind = screen.z > 1 || screen.z < -1 || !Number.isFinite(screen.x)
    let x = screen.x,
      y = screen.y
    if (behind) {
      x = x < 0 ? 1.1 : -1.1
      y = 0
    }
    const node = $('tracking')
    const range = distance(g, this.game.possession ?? p)
    node.hidden =
      (!!this.game.possession && !this.game.possession.mobile) || !!this.game.phase || !!this.game.ending
    if (node.hidden) return
    const opportunity =
      !this.game.round?.puzzle &&
      hidden &&
      range < 4.5 &&
      !this.game.cool &&
      !g.immune &&
      this.game.lineOfSight(this.game.returnPos, g)
    const border = Math.abs(x) > 0.836 || Math.abs(y) > 0.686 || behind
    node.className = (border ? 'away ' : '') + (range < 4.1 ? 'close' : '')
    const left = clamp((x + 1) * 50, 8.1, 91.9)
    let top = clamp((1 - y) * 50, 17.2, 70.4)
    if (Math.abs(x) > 0.47 && top < 44) top = 45
    if (this.game.noticeLeft && Math.abs(x) < 0.42 && top > 20 && top < 35) top = 19.7
    if (this.game.round && Math.abs(x) < 0.47) top = Math.max(top, 24.5)
    node.style.transform = `translate(${left}vw, ${top}vh) translate(-50%, -100%)`
    const arrow = border
      ? icon(Math.abs(x) > 0.81 ? (x < 0 ? 'back' : 'arrow') : y < 0 ? 'down' : 'up', 14)
      : ''
    const label = node.firstElementChild
    update(label, `${arrow}${g.name} · ${opportunity ? '出击时机' : reactions[g.state]} <b></b>`)
    update(label.lastElementChild, range.toFixed(1) + ' 米')
  }
  update(camera) {
    const sim = this.game,
      ghost = sim.asGhost
    const hidden = sim.byId.get(sim.hidden)
    update($('zone'), zone((ghost && sim.possession) || (sim.phase && sim.phase.from) || sim.player))
    if (sim.guests.length) roster(sim)
    let prompt = ''
    let objective
    if (ghost) {
      this.track(camera)
      abilities(sim)
      prompt = ghostPrompt(sim)
      $('slits').hidden = !hidden && !sim.disguised && !sim.possession
      $('slits').className = hidden ? hidden.kind : sim.disguised ? 'doll' : sim.possession ? 'possessed' : ''
    } else {
      objective = sim.nearExit
        ? '已抵达出口'
        : sim.guidance
          ? '沿粉笔箭头找到出口'
          : '找到出口，按 M 显示引导'
      if (sim.progress < 9 && !sim.hunter.inspections && sim.hunter.target?.rustled && !sim.ambush) {
        objective = '向异响处持续照射可阻止伏击'
      }
      if (sim.nearExit) prompt = key('E') + ' 开门离场'
      else if (sim.scan) prompt = icon('eye', 18) + ' 扫描' + propTypes[sim.scan.kind].name + '中'
      else if (!sim.lamp) prompt = key('F') + ' 打开手机手电'
      $('sweep').style.setProperty('--pct', sim.scanAmount * 360 + 'deg')
    }
    if (sim.round) prompt = updatePartyHud(sim, camera, this.vec, prompt)
    else if (!ghost) update($('objective'), objective)
    $('prompt').hidden = !prompt || !!sim.ending
    update($('prompt'), prompt)
    $('message').hidden = !sim.noticeLeft || !!sim.ending
    $('message').className = sim.noticeType
    update($('message'), sim.notice)
    update($('counter'), timecode(sim.time))
    $('feed').hidden = !sim.ar
    $('feed').style.opacity = String(clamp(sim.ar, 0, 1))
    $('effect').className = sim.shock > 0.35 ? 'impact' : sim.phase ? 'phasing' : sim.frenzy ? 'frenzy' : ''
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
      drawPlan(
        ctx,
        fitPlan(1080, 762, 56),
        sim.layout,
        sim.round?.guidance ? { points: sim.round.guidance.path, length: 0 } : sim.route,
        {
          player: sim.eye,
          asGhost: ghost,
          guests: sim.guests,
          tracked: sim.tracked,
          sound: sim.soundSource,
          markers: markers(sim),
          origin: ghost && sim.possession ? sim.player : null,
        }
      )
    } else if (board.hidden) this.mapTime = -1
  }
}
