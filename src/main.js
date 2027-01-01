import './style.css'
import { $, menuHTML, roleHTML, updateAudio, showPanel, toast } from './ui.js'
import { modal, closeDialog, help, preferences, readSettings, storeSettings } from './options.js'
import { icon } from './icons.js'
import { Effects } from './audio.js'
import { freeze, snapshot } from './recording.js'
import { ghosts } from './cast.js'
import { createGame, update } from './game.js'
import { modes } from './modes/catalog.js'
import { results } from './results.js'
import { loadOrDefault } from './route.js'

const params = import.meta.env.DEV ? new URLSearchParams(location.search) : null
const seed =
  params?.has('seed') && /^-?\d+$/.test(params.get('seed')) ? Number(params.get('seed')) >>> 0 : undefined
const fixedStep = params?.get('step') === '30'
const shortGame = Number(params?.get('duration'))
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
let completed,
  selectedMode = null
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
let roles = []
function select(index) {
  if (index !== selected) audio.play('select')
  selected = index
  roles.forEach((b, j) => b.classList.toggle('selected', j === index))
}
function menuStep(mode, focus = false) {
  const prior = selectedMode
  selectedMode = mode
  menu.querySelector('.front').classList.toggle('choosing', !!mode)
  $('modes').hidden = !!mode
  $('identities').hidden = !mode
  $('identities').innerHTML = mode ? roleHTML(mode) : ''
  if (mode) $('modes-back').onclick = () => menuStep(null, true)
  roles = [...$(mode ? 'identities' : 'modes').querySelectorAll('[data-mode]')]
  roles.forEach((b, i) => {
    b.onpointermove = (e) => {
      if (e.movementX || e.movementY) select(i)
    }
    b.onfocus = () => select(i)
    b.onclick = () => {
      const entry = b.dataset.mode
      if (Object.hasOwn(modes, entry)) {
        audio.unlock()
        audio.play('click')
        menuStep(entry, true)
      } else if (entry === 'ghost') selectGhost(mode ?? 'classic')
      else choose(entry, false, layout.ghostType, mode ?? 'classic')
    }
  })
  const index = !mode && prior ? Object.keys(modes).indexOf(prior) : 0
  select(index)
  if (focus) roles[index].focus({ preventScroll: true })
}
menuStep(null)
$('help').onclick = () => {
  audio.unlock()
  audio.play('click')
  help(selectedMode ? Object.keys(modes).indexOf(selectedMode) + 3 : (selected + 3) % 6)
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

function selectGhost(gameMode) {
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
        <span class="cast-skill"><kbd>R</kbd>${gameMode === 'ritual' ? '随行' : data.skill}</span>
        <span>${gameMode === 'ritual' ? '跟到游客身边。超度时三位住户都以异象指路，不会吓晕人。' : data.detail}</span>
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
      choose('ghost', false, ids[i], gameMode)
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
  command({ type: 'clear' })
  drag = false
}
function release() {
  locked = false
  clearKeys()
  if (document.pointerLockElement) document.exitPointerLock()
}
function stop(keepScene = false) {
  launchId++
  cancelAnimationFrame(animation)
  release()
  audio.ambience(false)
  if (!keepScene) engine?.clear()
  hud = null
  sim = null
  $('loading').hidden = true
  $('hud').replaceChildren()
}
function back() {
  view = 'menu'
  completed = null
  stop()
  closeDialog(false)
  editor?.leave()
  showPanel('menu')
  if (selectedMode) menuStep(null)
}
function finished() {
  const game = sim,
    role = sim.mode,
    ghostType = sim.ghostType,
    gameMode = sim.gameMode,
    result = sim.round?.result,
    testing = playtest
  view = 'finished'
  if (import.meta.env.DEV) completed = snapshot(view, sim, engine)
  stop(true)
  showPanel('menu')
  const ghost = role === 'ghost'
  const title = result
    ? { all: '全员胜利', ghost: '鬼怪胜利', visitor: '游客胜利' }[result.winner]
    : ghost
      ? '游客已离场'
      : '成功走出鬼屋'
  const text =
    result?.reason ??
    (ghost ? '最后一扇木门合上了。七号楼又安静下来。' : '你跨过了出口，身后的脚步声也停了。')
  const buttons = [['主菜单', back]]
  if (testing) buttons.push(['返回编辑', () => choose('editor')])
  buttons.push(['再玩一次', () => choose(role, testing, ghostType, gameMode), true])
  results(game, engine.reel, title, text, buttons, () => {
    engine.clear()
    view = 'menu'
    completed = null
    if (selectedMode) menuStep(null)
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
async function choose(
  mode,
  testing = false,
  selectedGhost = layout.ghostType ?? 'longhair',
  gameMode = 'classic'
) {
  completed = null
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
    sim = createGame({
      role: mode,
      mode: gameMode,
      layout,
      seed: seed ?? Math.floor(Math.random() * 4294967296),
      duration: shortGame >= 5 && shortGame < modes[gameMode]?.duration ? shortGame : undefined,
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
function flushSounds() {
  for (const event of sim.outbox) audio.play(event.name, event.detail)
  sim.outbox.length = 0
}
function command(cmd) {
  if (!sim) return
  update(sim, [cmd], 0)
  flushSounds()
}
function tick(now) {
  if (!sim || view !== 'playing') return
  const elapsed = fixedStep ? 1 / 30 : Math.max(0, (now - prevTime) * 0.001)
  prevTime = now
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].some((code) => sim.heldKeys.has(code))) {
    lastInput = fixedStep ? sim.time * 1000 : now
  }
  update(sim, [], Math.min(0.24, elapsed))
  flushSounds()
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
  command({ type: 'look', dx: event.movementX * f, dy: event.movementY * f })
  lastInput = fixedStep ? sim.time * 1000 : performance.now()
})
canvas.onmousedown = (e) => {
  if (view !== 'playing') return
  if (!locked) {
    drag = true
    capture()
    return
  }
  command({ type: 'down', code: 'Mouse' + e.button })
}
window.addEventListener('mouseup', (e) => {
  if (sim) command({ type: 'up', code: 'Mouse' + e.button })
  drag = false
})
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.addEventListener(
  'wheel',
  (e) => {
    if (view !== 'playing' || !sim.asGhost) return
    e.preventDefault()
    command({ type: 'tap', code: e.deltaY > 0 ? 'BracketRight' : 'BracketLeft' })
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
    else if (selectedMode) menuStep(null, true)
    return
  }
  if (view === 'editor') {
    editor?.key(e)
    return
  }
  if (view === 'menu') {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS'].includes(e.code)) {
      e.preventDefault()
      const dir = ['ArrowUp', 'ArrowLeft', 'KeyW'].includes(e.code) ? -1 : 1
      roles[(selected + dir + roles.length) % roles.length].focus()
    } else if (
      e.code === 'Enter' &&
      (roles.includes(document.activeElement) || document.activeElement?.tagName !== 'BUTTON')
    ) {
      e.preventDefault()
      if (!e.repeat) roles[selected].click()
    }
    return
  }
  if (view !== 'playing' || e.altKey || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  if (!e.repeat) command({ type: 'down', code: e.code })
})
document.addEventListener('keyup', (e) => {
  if (sim) command({ type: 'up', code: e.code })
})
window.addEventListener('blur', clearKeys)
window.addEventListener('resize', () => {
  if (sim) engine.resize()
  if (view === 'editor') editor?.resize()
})
if (import.meta.env.DEV) {
  Object.defineProperty(window, '__house', {
    get: () => (completed ? freeze(structuredClone(completed)) : snapshot(view, sim, engine)),
  })
}
