import './style.css'
import { $, menuHTML, updateAudio, showPanel, toast } from './ui.js'
import { modal, closeDialog, help, preferences, readSettings, storeSettings } from './options.js'
import { icon } from './icons.js'
import { Effects } from './audio.js'
import { snapshot } from './recording.js'
import { ghosts } from './cast.js'
import { Session } from './simulation.js'
import { loadOrDefault } from './route.js'

const params = import.meta.env.DEV ? new URLSearchParams(location.search) : null
const seed =
  params?.has('seed') && /^-?\d+$/.test(params.get('seed')) ? Number(params.get('seed')) >>> 0 : undefined
const fixedStep = params?.get('step') === '30'
const settings = readSettings()
const audio = new Effects(settings)
const canvas = $('world')
let layout = loadOrDefault()
let lastGhost = layout.ghostType ?? 'longhair'
let engine,
  sim,
  hud,
  editor,
  playtest = false,
  view = 'menu',
  launchId = 0
let animation = 0,
  selected = 0,
  locked = false,
  pendingLock = false,
  drag = false,
  lastInput = -Infinity
let prevTime = 0
const assets = import.meta.env.BASE_URL + 'art/'
document.documentElement.style.setProperty('--paper', 'url("' + assets + 'paper.webp")')
document.documentElement.style.setProperty('--photo', 'url("' + assets + 'cover.webp")')
const menu = $('menu')
menu.innerHTML = menuHTML()
updateAudio(settings.sound)
document.body.classList.toggle('reduce', settings.reduceFlash)
document.querySelector('.motes').innerHTML = Array.from(
  { length: 43 },
  () =>
    `<i style="--pos:${Math.random() * 96}%;--size:${0.8 + Math.random() * 2.3}px;--dur:${8 + Math.random() * 10}s;--start:-${Math.random() * 23}s"></i>`
).join('')
const roles = [...document.querySelectorAll('.role')]
function select(index) {
  if (index !== selected) audio.play('select')
  selected = index
  roles.forEach((b, j) => b.classList.toggle('selected', j === index))
}
roles.forEach((b, i) => {
  b.addEventListener('pointerenter', () => select(i))
  b.addEventListener('focus', () => select(i))
  b.onclick = () => (b.dataset.mode === 'ghost' ? selectGhost() : choose(b.dataset.mode))
})
$('help').onclick = () => {
  audio.unlock()
  audio.play('click')
  help(selected)
}
$('prefs').onclick = () =>
  preferences(settings, () => {
    storeSettings(settings)
    audio.unlock()
    audio.apply()
    audio.play('click')
  })
$('audio').onclick = () => {
  settings.sound = !settings.sound
  if (settings.sound && !settings.volume) settings.volume = 0.6
  storeSettings(settings)
  audio.unlock()
  audio.apply()
  audio.play('click')
}
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast('当前窗口不支持全屏')
  }
}
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').innerHTML = icon(document.fullscreenElement ? 'shrink' : 'fullscreen', 22)
})

function selectGhost() {
  audio.unlock()
  audio.play('click')
  const ids = Object.keys(ghosts)
  const cards = ids
    .map((id, i) => {
      const data = ghosts[id]
      return `<button class="cast-card" data-ghost="${id}" id="ghost-${id}">
      <span class="cast-photo"><img src="${assets}cast/${data.model}.webp" alt="">
        <span class="film-label">VHS　0${i + 1}</span><i>${data.title}</i></span>
      <span class="cast-info"><strong>${data.name}<span>${icon('arrow', 21)}</span></strong>
        <em>${data.story}</em>
        <span class="cast-skill"><kbd>R</kbd>${data.skill}</span><span>${data.detail}</span>
      </span></button>`
    })
    .join('')
  modal(
    '选择鬼怪',
    `<div class="cast-grid">${cards}</div>
    <div class="cast-note"><span>都能穿墙、倒挂与附身</span><span>← → 选择　Enter 入场</span></div>`,
    []
  )
  const panel = $('dialog').querySelector('.modal')
  panel.classList.add('casting')
  const buttons = [...panel.querySelectorAll('.cast-card')]
  buttons.forEach((b, i) => {
    b.onclick = () => {
      closeDialog(false)
      choose('ghost', false, ids[i])
    }
    // Opening the dialog under a stationary mouse can dispatch pointerenter
    // after keyboard navigation. Only real pointer movement changes focus.
    b.onpointermove = (e) => {
      if ((e.movementX || e.movementY) && document.activeElement !== b) b.focus({ preventScroll: true })
    }
    b.onkeydown = (e) => {
      const previous = ['ArrowLeft', 'ArrowUp', 'KeyA'].includes(e.code)
      if (previous || ['ArrowRight', 'ArrowDown', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        buttons[(i + (previous ? 2 : 1)) % 3].focus()
        audio.play('select')
      }
    }
  })
  buttons[ids.indexOf(lastGhost)].focus({ preventScroll: true })
}

async function capture() {
  if (!['playing', 'loading'].includes(view) || pendingLock || document.pointerLockElement) return
  pendingLock = true
  try {
    await canvas.requestPointerLock()
    if (!['playing', 'loading'].includes(view)) document.exitPointerLock()
  } catch {
    if (view === 'playing') toast('浏览器尚未锁定鼠标，可点击画面重试，或拖动鼠标转向')
  } finally {
    pendingLock = false
  }
}
function clearKeys() {
  sim?.heldKeys.clear()
  if (sim) sim.focus = false
  drag = false
}
function release() {
  locked = false
  clearKeys()
  if (document.pointerLockElement) document.exitPointerLock()
}
function stop() {
  launchId++
  cancelAnimationFrame(animation)
  release()
  audio.ambience(false)
  engine?.clear()
  hud = null
  sim = null
  $('loading').hidden = true
  $('hud').replaceChildren()
}
function back() {
  view = 'menu'
  stop()
  closeDialog(false)
  editor?.leave()
  showPanel('menu')
}
function finished() {
  const role = sim.mode,
    ghostType = sim.ghostType,
    testing = playtest
  view = 'finished'
  stop()
  showPanel('menu')
  const ghost = role === 'ghost'
  const title = ghost ? '游客已离场' : '成功走出鬼屋'
  const text = ghost ? '最后一扇木门合上了。七号楼又安静下来。' : '你跨过了出口，身后的脚步声也停了。'
  const buttons = [['主菜单', back]]
  if (testing) buttons.push(['返回编辑', () => choose('editor')])
  buttons.push(['再玩一次', () => choose(role, testing, ghostType), true])
  modal(title, `<p class="note">${text}</p>`, buttons, () => {
    view = 'menu'
  })
}
async function enterEditor() {
  const id = ++launchId
  view = 'editor'
  const { Editor } = await import('./editor.js')
  if (id !== launchId) return
  showPanel('editor')
  if (!editor)
    editor = new Editor({
      back,
      help: () => help(2),
      apply: (data) => {
        layout = structuredClone(data)
        lastGhost = layout.ghostType ?? 'longhair'
      },
      play: (mode, data) => {
        layout = structuredClone(data)
        lastGhost = layout.ghostType ?? 'longhair'
        choose(mode, true)
      },
    })
  editor.enter(layout)
}
async function choose(mode, testing = false, selectedGhost = layout.ghostType ?? 'longhair') {
  audio.unlock()
  if (mode === 'editor') {
    audio.play('click')
    enterEditor()
    return
  }
  editor?.leave()
  playtest = testing
  const id = ++launchId
  view = 'loading'
  showPanel('stage')
  canvas.focus()
  capture()
  $('loading').hidden = false
  $('loading').innerHTML =
    `<div class="loadbox"><img src="${import.meta.env.BASE_URL}art/wordmark.png" alt="赛博鬼屋模拟器"><div class="loadtrack"><span style="width:5%" id="loadbar"></span></div><div id="loadtext">正在倒带</div></div>`
  audio.play('start')
  try {
    const [{ Engine, loadModels }, { Hud }] = await Promise.all([
      import('./render/engine.js'),
      import('./hud.js'),
    ])
    if (id !== launchId) return
    if (!engine) engine = new Engine(canvas)
    await loadModels((n, total) => {
      if (id !== launchId) return
      $('loadbar').style.width = (n / total) * 85 + '%'
      $('loadtext').textContent = n === total ? '正在接通走廊灯' : `正在载入模型　${n} / ${total}`
    })
    if (id !== launchId) return
    if (mode === 'ghost') lastGhost = selectedGhost
    sim = new Session(mode, layout, (e, d) => audio.play(e, d), {
      seed,
      ghostType: selectedGhost,
      withFriends: settings.withFriends,
    })
    hud = new Hud(sim)
    engine.bind(sim, settings)
    engine.draw()
    hud.update(engine.camera)
    $('loadbar').style.width = '100%'
    await new Promise(requestAnimationFrame)
    if (id !== launchId) return
    view = 'playing'
    $('loading').hidden = true
    audio.ambience(true)
    prevTime = performance.now()
    lastInput = -Infinity
    animation = requestAnimationFrame(tick)
  } catch (err) {
    if (id !== launchId) return
    console.error(err)
    back()
    modal('录像未能载入', '请确认浏览器已启用三维图形支持，并通过本地开发服务器打开游戏。', [
      ['返回', null, true],
    ])
  }
}
function tick(now) {
  if (!sim || view !== 'playing') return
  const elapsed = fixedStep ? 1 / 30 : Math.max(0, (now - prevTime) * 0.001)
  prevTime = now
  const keys = sim.heldKeys
  const dx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))
  const dy = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'))
  if (dx || dy) {
    sim.look(dx * 1.89 * Math.min(elapsed, 0.11), dy * 1.54 * Math.min(elapsed, 0.11))
    lastInput = fixedStep ? sim.time * 1000 : now
  }
  let timeLeft = Math.min(0.24, elapsed)
  while (timeLeft > 0) {
    const dt = Math.min(1 / 42, timeLeft)
    sim.tick(dt)
    timeLeft -= dt
  }
  if (sim.finished) {
    finished()
    return
  }
  engine.adapt(elapsed, sim.moving || lastInput + 670 > (fixedStep ? sim.time * 1000 : now))
  engine.draw()
  hud.update(engine.camera)
  animation = requestAnimationFrame(tick)
}
document.addEventListener('pointerlockchange', () => {
  const yes = document.pointerLockElement === canvas
  if (locked && !yes && (view === 'playing' || view === 'loading')) back()
  locked = yes
})
document.addEventListener('mousemove', (event) => {
  if (view !== 'playing' || (!locked && !drag)) return
  if (!event.movementX && !event.movementY) return
  const f = 0.00227 * settings.sensitivity
  sim.look(event.movementX * f, event.movementY * f)
  lastInput = fixedStep ? sim.time * 1000 : performance.now()
})
canvas.onmousedown = (e) => {
  if (view !== 'playing') return
  if (!locked) {
    drag = true
    capture()
    return
  }
  sim.action('Mouse' + e.button)
}
window.addEventListener('mouseup', (e) => {
  if (sim && e.button === 2) sim.focus = false
  drag = false
})
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.addEventListener(
  'wheel',
  (e) => {
    if (view !== 'playing' || !sim.asGhost) return
    e.preventDefault()
    sim.action(e.deltaY > 0 ? 'BracketRight' : 'BracketLeft')
  },
  { passive: false }
)
document.addEventListener('keydown', (e) => {
  if (!$('dialog').hidden) {
    if (e.key === 'Escape') {
      e.preventDefault()
      closeDialog()
    }
    if (e.key === 'Tab') {
      const all = [...$('dialog').querySelectorAll('input,select,button')]
      if (e.shiftKey && document.activeElement === all[0]) {
        e.preventDefault()
        all.at(-1).focus()
      } else if (!e.shiftKey && document.activeElement === all.at(-1)) {
        e.preventDefault()
        all[0].focus()
      }
    }
    return
  }
  if (e.code === 'Escape') {
    if (view !== 'menu') back()
    return
  }
  if (view === 'editor') {
    editor?.key(e)
    return
  }
  if (view === 'menu') {
    if (['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) {
      e.preventDefault()
      roles[(selected + (['ArrowUp', 'KeyW'].includes(e.code) ? 2 : 1)) % 3].focus()
    } else if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault()
      roles[selected].click()
    }
    return
  }
  if (view !== 'playing' || e.altKey || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  sim.heldKeys.add(e.code)
  if (!e.repeat) sim.action(e.code)
})
document.addEventListener('keyup', (e) => sim?.heldKeys.delete(e.code))
window.addEventListener('blur', clearKeys)
window.addEventListener('resize', () => {
  if (sim) engine.resize()
  if (view === 'editor') editor?.resize()
})
if (import.meta.env.DEV) {
  Object.defineProperty(window, '__house', { get: () => snapshot(view, sim, engine) })
}
