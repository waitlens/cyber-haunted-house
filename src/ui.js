import { icon } from './icons.js'
export const $ = id => document.getElementById(id)
export const key = txt => `<kbd>${txt}</kbd>`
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
export const choices = [
  ['ghost', '扮演鬼怪', '潜伏在暗处，伺机惊吓游客'],
  ['visitor', '扮演游客', '用手机照亮前路，找到出口'],
  ['editor', '老板模式', '布置道具，规划游览路线'],
]
export function menuHTML() {
  return `
    <div class="cover"><div class="cover-image"></div><div class="interference"></div><div class="sparks"></div></div>
    <div class="menu-shade"></div>
    <div class="mast">
      <div class="venue"><span class="live-dot"></span>七号场馆 <i></i> 回魂夜</div>
      <div class="utilities">
        <button id="audio" aria-label="开关音效"></button>
        <button id="fullscreen" aria-label="切换全屏" title="切换全屏">${icon('fullscreen', 22)}</button>
      </div>
    </div>
    <div class="front">
      <h1><img src="${import.meta.env.BASE_URL}art/wordmark.png" alt="赛博鬼屋模拟器" draggable="false"></h1>
      <div class="chooser">
        <div class="choice-heading"><span class="slashes"></span>选择身份<div></div></div>
        <div class="roles">${choices
          .map(
            ([name, title, desc], index) => `
          <button class="role ${index === 0 ? 'selected' : ''}" id="play-${name}" data-mode="${name}">
            <span class="role-symbol">${icon(name, 44)}</span>
            <span class="role-info"><b>${title}</b><span>${desc}</span></span>
            <span class="forward">${icon('arrow', 24)}</span>
          </button>`
          )
          .join('')}
        </div>
      </div>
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
