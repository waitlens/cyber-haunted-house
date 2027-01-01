import { $ } from './ui.js'
import { modal } from './options.js'
import { modes } from './modes/catalog.js'
import './results.css'

function clock(t) {
  const seconds = Math.floor(t + 1e-8)
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

function film(clip, index) {
  const { event, image } = clip
  return `<button class="reel-row" data-clip="${index}">
    <img src="${image}" alt="">
    <span><small><time>${clock(event.time)}</time>${event.room}</small>
      <strong>${event.name} · ${event.reason}</strong></span>
    </button>`
}

function gallery(clips) {
  if (!clips.length) return '<aside>尖叫集锦　这卷录像很安静，大家都挺有胆量。</aside>'
  return `<div class="film-head"><h3>尖叫集锦</h3><span>点选片段回放　·　无声</span></div>
    <div class="reel">
      <div>
        <button id="reader" aria-label="播放片段">
          <canvas width="480" height="270"></canvas>
          <b></b><span id="film-quote"></span>
        </button>
        <input type="range" id="playhead" min="0" value="0" aria-label="回放进度">
      </div>
      <div class="takes">${clips.map(film).join('')}</div>
    </div>`
}

function summary(game) {
  const r = game.round
  if (!r) return '经典 · ' + (game.asGhost ? '扮演鬼怪' : '扮演游客')
  const score = r.photo
    ? `合影 ${r.photo.count} / ${r.photo.target}`
    : r.trick
      ? `收集 ${r.items.filter((i) => typeof i.holder === 'number').length} / ${r.items.length}`
      : '家书已送达'
  return [
    modes[r.kind].name,
    game.asGhost ? game.ghost.name : '游客',
    clock(r.result.time),
    score,
    r.rescues ? '拍醒同伴 ' + r.rescues + ' 次' : '',
  ]
    .filter(Boolean)
    .join('　·　')
}

// The film player owns only the presentation clock. It never advances the game.
export function results(game, reel, title, text, actions, close) {
  const clips = reel.prepare()
  let animation = 0
  modal(
    title,
    `<div class="film-info">${summary(game)}</div><p class="note">${text}</p>${gallery(clips)}`,
    actions,
    () => {
      cancelAnimationFrame(animation)
      close()
    }
  )
  if (!clips.length) return
  $('dialog').querySelector('.modal').classList.add('results')
  const screen = $('reader'),
    head = $('playhead')
  const ctx = screen.querySelector('canvas').getContext('2d')
  const rows = [...document.querySelectorAll('.reel-row')]
  let clip, index, running, since, poster
  function show(i) {
    if (i === index) return
    index = i
    head.value = i
    const image = reel.draw(clip, i)
    ctx.drawImage(image, 0, 0)
    screen.querySelector('b').textContent = (running ? 'Ⅱ ' : '▶ ') + clock(clip.frames[i].time)
  }
  function pause() {
    cancelAnimationFrame(animation)
    running = false
    screen.setAttribute('aria-label', '播放片段')
    screen.classList.remove('rolling')
    screen.querySelector('b').textContent = '▶ ' + clock(clip.frames[index].time)
  }
  function play(now) {
    const frames = clip.frames
    since ??= now - (frames[index].time - frames[0].time) * 1000
    const playtime = frames[0].time + (now - since) / 1000
    let i = index
    while (frames[i + 1]?.time <= playtime) i++
    show(i)
    if (i === frames.length - 1) pause()
    else animation = requestAnimationFrame(play)
  }
  function start() {
    cancelAnimationFrame(animation)
    since = null
    running = true
    screen.setAttribute('aria-label', '暂停片段')
    screen.classList.add('rolling')
    if (poster || index === undefined || index === clip.frames.length - 1) show(0)
    poster = false
    animation = requestAnimationFrame(play)
  }
  function select(i, autoplay) {
    clip = clips[i]
    index = undefined
    poster = !autoplay
    head.max = clip.frames.length - 1
    rows.forEach((row, k) => row.setAttribute('aria-pressed', String(i === k)))
    $('film-quote').textContent = '「' + clip.event.line + '」'
    if (autoplay) start()
    else {
      show(clip.poster)
      pause()
    }
  }
  rows.forEach((row, i) => {
    row.onclick = () => select(i, true)
  })
  screen.onclick = () => (running ? pause() : start())
  head.oninput = () => {
    poster = false
    show(Number(head.value))
    pause()
  }
  select(0, false)
}
