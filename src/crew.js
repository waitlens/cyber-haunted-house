import { ghosts, friends } from './cast.js'
import { modal, closeDialog } from './options.js'
import { $ } from './ui.js'
import { zone } from './level.js'

// Use a private draft so cancelling the dialog leaves the undo stack unchanged.
export function chooseCrew(layout, onApply) {
  const draft = structuredClone(layout)
  const options = Object.entries(ghosts).map(([id, g]) => `<option value="${id}">${g.name}</option>`)
  const buttons = friends.slice(1).map(
    (f, i) => `<div class="pref arrival">
    <b><i style="background:${f.color}"></i>${f.name}</b>
    <span id="start-${i}"></span><button class="btn" data-spawn="${i}">在图上放置</button></div>`
  )
  const apply = (index) => {
    draft.guestCount = Number($('guest-count').value)
    draft.ghostType = $('boss-ghost').value
    if (draft.guestCount === 2 && draft.spawns) draft.spawns = draft.spawns.slice(0, 1)
    closeDialog()
    onApply(draft, index)
  }
  modal(
    '角色与起点',
    `
    <label class="pref">试玩与游客模式的鬼怪<select id="boss-ghost">${options.join('')}</select></label>
    <label class="pref">同行的游客人数<select id="guest-count">
      <option value="2">两人同行</option><option value="3">三人同行</option></select></label>
    ${buttons.join('')}
    <aside>陈远从入口出发。可把朋友放到图上其他空地，或让大家一起入场。点「在图上放置」会应用当前选择。</aside>`,
    [
      [
        '一起入场',
        () => {
          delete draft.spawns
          apply()
        },
        false,
        true,
      ],
      ['应用', () => apply(), true, true],
    ]
  )
  $('guest-count').value = layout.guestCount ?? 3
  $('boss-ghost').value = layout.ghostType ?? 'longhair'
  const sync = () => {
    document.querySelectorAll('[data-spawn]').forEach((button, i) => {
      button.closest('.arrival').hidden = i >= Number($('guest-count').value) - 1
      const p = layout.spawns?.[i]
      $('start-' + i).textContent = p ? zone(p) : '跟随陈远'
      button.onclick = () => apply(i)
    })
  }
  $('guest-count').onchange = sync
  sync()
}
