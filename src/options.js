import { $, key, updateAudio, toast } from './ui.js'
import { icon } from './icons.js'
const STORE = 'cyber-haunted-house.settings'
export const defaults = {
  volume: 0.6,
  brightness: 1,
  sensitivity: 1,
  shake: true,
  reduceFlash: false,
  quality: 'auto',
  sound: true,
}
export function readSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORE)) ?? {}
  } catch {
    /* session-only settings */
  }
  const prefs = { ...defaults }
  for (const [k, v] of Object.entries(prefs)) if (typeof saved[k] === typeof v) prefs[k] = saved[k]
  if (!['low', 'auto', 'medium', 'high'].includes(prefs.quality)) prefs.quality = 'auto'
  if (prefs.volume < 0 || prefs.volume > 1) prefs.volume = 0.6
  if (prefs.brightness < 0.6 || prefs.brightness > 1.75) prefs.brightness = 1
  if (prefs.sensitivity < 0.2 || prefs.sensitivity > 3) prefs.sensitivity = 1
  return prefs
}
export function storeSettings(settings) {
  try {
    localStorage.setItem(STORE, JSON.stringify(settings))
  } catch {
    toast('设置只在本次打开期间保留')
  }
  updateAudio(settings.sound)
  document.body.classList.toggle('reduce', settings.reduceFlash)
}
let onDismiss, prev
export function closeDialog(focus = true) {
  if ($('dialog').hidden) return
  $('dialog').hidden = true
  $('dialog').replaceChildren()
  if (focus) prev?.focus({ preventScroll: true })
  const fn = onDismiss
  onDismiss = null
  fn?.()
}
export function modal(title, html, actions, closed) {
  prev = document.activeElement
  onDismiss = closed
  const panel = $('dialog')
  panel.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <button class="dismiss" aria-label="关闭">${icon('close', 22)}</button>
    <h2 id="modal-title"><i class="stamp"></i>${title}</h2>
    <div class="modal-body">${html}</div>
    <div class="modal-actions">${actions.map(([title, fn, main]) => `<button class="btn ${main ? 'primary' : ''}">${title}</button>`).join('')}</div></div>`
  panel.hidden = false
  panel.querySelector('.dismiss').onclick = () => closeDialog()
  panel.onclick = e => {
    if (e.target === panel) closeDialog()
  }
  panel.querySelectorAll('.modal-actions button').forEach((el, i) => {
    el.onclick = () => {
      const [, fn, , keepOpen] = actions[i]
      if (!keepOpen) closeDialog(!fn)
      fn?.()
    }
  })
  panel.querySelector('.dismiss').focus({ preventScroll: true })
}
const guides = [
  [
    '鬼怪',
    '在藏身点等游客靠近，按空格跳出。游客从入口走到出口，这一场就结束了。',
    [
      ['移动、疾行', 'W', 'A', 'S', 'D', 'Shift'],
      ['转动视角', '鼠标或方向键'],
      ['藏入、安静离开或启动身旁机关', 'E'],
      ['出击、跳出', '左键', '空格'],
      ['移形到游客前方的藏身点', 'Q'],
      ['镜中影、雪花电视、闪烁灯管、监控机', '1', '2', '3', '4'],
      ['开关地面引导、按住查看地图', 'M', 'Tab'],
      ['返回主菜单', 'Esc'],
    ],
  ],
  [
    '游客',
    '沿地面箭头寻找出口。手电持续照向旧木柜、通风口或纸扎人，可以提前发现鬼影。',
    [
      ['移动、疾行', 'W', 'A', 'S', 'D', 'Shift'],
      ['转动视角', '鼠标或方向键'],
      ['开关手机手电', '左键', 'F'],
      ['聚光扫描', '按住右键'],
      ['开关地面引导', 'M'],
      ['查看地图', '按住 Tab'],
      ['在出口离场', 'E'],
      ['返回主菜单', 'Esc'],
    ],
  ],
  [
    '老板',
    '选择道具后在图纸上点击放置。入口和出口固定，路线会自动绕过障碍，可添加路点指定途经位置。',
    [
      ['选择、放置、添加路点', '左键'],
      ['移动选中物体或路点', '拖动'],
      ['旋转九十度', 'R'],
      ['删除选中的物体或路点', 'Delete'],
      ['取消工具、移除路点', '右键'],
      ['撤销、重做', 'Ctrl + Z', 'Ctrl + Y'],
      ['缩放图纸、平移图纸', '滚轮', '中键拖动'],
      ['返回主菜单', 'Esc'],
    ],
  ],
]
export function help(index = 0) {
  modal(
    '操作说明',
    `<div class="tabs">${guides.map(([t]) => `<button>${t}</button>`).join('')}</div><div id="guide"></div>
    <aside>本体验含突然出现的鬼影、闪光和音效。可在「体验设置」中减弱闪烁或关闭晃动。</aside>`,
    [['知道了', null, true]]
  )
  const buttons = [...$('dialog').querySelectorAll('.tabs button')]
  const choose = i => {
    buttons.forEach((b, n) => b.classList.toggle('chosen', i === n))
    const [, text, rows] = guides[i]
    $('guide').innerHTML =
      `<p class="note">${text}</p>` +
      rows
        .map(
          ([t, ...keys]) => `<div class="tip-line"><span>${t}</span><span>${keys.map(key).join('')}</span></div>`
        )
        .join('')
  }
  buttons.forEach((b, i) => (b.onclick = () => choose(i)))
  choose(index)
}
export function preferences(settings, onApply) {
  let edit = { ...settings }
  const list = [
    ['volume', '音效音量', 0, 1],
    ['brightness', '场景亮度', 0.6, 1.75],
    ['sensitivity', '鼠标灵敏度', 0.2, 3],
    ['quality', '画面质量'],
    ['shake', '镜头晃动'],
    ['reduceFlash', '减弱闪烁'],
  ]
  const draw = () => {
    $('prefs-list').innerHTML = list
      .map(([id, name, min, max]) => {
        const val = edit[id]
        const control =
          id === 'quality'
            ? `<select name="quality">${[
                ['auto', '自动调节'],
                ['low', '性能优先'],
                ['medium', '标准'],
                ['high', '高清'],
              ]
                .map(([a, b]) => `<option value="${a}" ${a === val ? 'selected' : ''}>${b}</option>`)
                .join('')}</select>`
            : min == null
              ? `<input name="${id}" type="checkbox" ${val ? 'checked' : ''}>`
              : `<div class="range"><input name="${id}" min="${min}" max="${max}" type="range" step=".05" value="${val}"><output>${Math.round(val * 100)}%</output></div>`
        return `<label class="pref"><span>${name}</span>${control}</label>`
      })
      .join('')
    $('prefs-list').oninput = ({ target: q }) => {
      const val = q.type === 'checkbox' ? q.checked : q.type === 'range' ? Number(q.value) : q.value
      edit[q.name] = val
      if (q.name === 'volume') edit.sound = val > 0
      if (q.type === 'range') q.nextElementSibling.value = Math.round(val * 100) + '%'
    }
  }
  modal(
    '体验设置',
    `<div id="prefs-list"></div><aside>自动调节会根据运行速度调整画面清晰度。减弱闪烁会降低灯管闪烁和录像干扰强度。</aside>`,
    [
      [
        '恢复默认',
        () => {
          edit = { ...defaults }
          draw()
        },
        false,
        true,
      ],
      [
        '保存设置',
        () => {
          Object.assign(settings, edit)
          onApply()
        },
        true,
      ],
    ]
  )
  draw()
}
