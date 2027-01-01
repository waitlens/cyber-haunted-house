import { icon } from './icons.js'
import { modes } from './modes/catalog.js'
export const $ = (id) => document.getElementById(id)
export const key = (txt) => `<kbd>${txt}</kbd>`
export function showPanel(id) {
  for (const section of ['menu', 'stage', 'editor', 'loading']) $(section).hidden = section !== id
  $('toast').hidden = true
}
let timer
export function toast(text) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => {
    $('toast').hidden = true
  }, 2500)
}
const classics = { ghost: '扮演鬼怪', visitor: '扮演游客', editor: '老板模式' }
function card(id, name, title, desc, label = '') {
  return `<button class="role" id="${id}" data-mode="${name}">
    <span class="role-symbol">${icon(name, 42)}</span>
    <span class="role-info"><b>${title}${label ? `<small>${label}</small>` : ''}</b><span>${desc}</span></span>
    <span class="forward">${icon('arrow', 24)}</span>
  </button>`
}
export function roleHTML(mode) {
  const data = modes[mode]
  return `
    <button id="modes-back">${icon('back', 16)} 返回玩法</button>
    <div class="brief">
      <h2>${icon(mode, 33)} ${data.name}<small>${data.tag} · ${data.duration ? data.duration + ' 秒' : '不限时'}</small></h2>
      <p>${data.story}</p>
      <p>${data.rules}</p>
    </div>
    <div class="choice-heading"><span class="stamp"></span>选择身份<div></div><small>其余角色由 AI 扮演</small></div>
    <div class="roles">
      ${card('join-visitor', 'visitor', '扮演游客', data.visitor)}
      ${card('join-ghost', 'ghost', '扮演鬼怪', data.ghost)}
    </div>`
}
export function menuHTML() {
  return `
    <div class="cover"><div class="cover-image"></div><div class="tape-grain"></div><div class="motes"></div></div>
    <div class="menu-shade"></div>
    <div class="mast">
      <div class="venue"><span>${icon('tape', 25)}</span>槐荫公寓 <i></i> 七号楼</div>
      <div class="utilities">
        <button id="audio" aria-label="开关音效"></button>
        <button id="fullscreen" aria-label="切换全屏" title="切换全屏">${icon('fullscreen', 22)}</button>
      </div>
    </div>
    <div class="front">
      <h1><img src="${import.meta.env.BASE_URL}art/wordmark.png" alt="赛博鬼屋模拟器" draggable="false"></h1>
      <div class="chooser" id="modes">
        <div class="choice-heading"><span class="stamp"></span>选择玩法<div></div><small>单人 · AI 作伴</small></div>
        <div class="roles">${Object.entries(modes)
          .map(([id, m]) => card('mode-' + id, id, m.name, m.summary, m.tag))
          .join('')}
        </div>
        <div class="classics"><span>经典</span>
          ${Object.entries(classics)
            .map(
              ([id, title]) => `<button id="play-${id}" data-mode="${id}">${icon(id, 23)}${title}</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="chooser" id="identities" hidden></div>
    </div>
    <footer>
      <div class="menu-links"><button id="help">${icon('key', 23)} 操作说明</button><i></i>
        <button id="prefs">${icon('settings', 22)} 体验设置</button></div>
      <div class="advice">${icon('headphones', 19)} 建议佩戴耳机</div>
    </footer>`
}
export function updateAudio(on) {
  $('audio').innerHTML = `${icon(on ? 'sound' : 'mute', 19)}<span>音效${on ? '开' : '关'}</span>`
  $('audio').setAttribute('aria-pressed', String(on))
}
