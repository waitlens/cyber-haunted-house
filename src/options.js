import { $, key, updateAudio, toast } from './ui.js'
import { icon } from './icons.js'
const STORE = 'cyber-haunted-house.settings'
export const defaults = {
  volume: 0.6,
  brightness: 1,
  sensitivity: 1,
  shake: true,
  reduceFlash: false,
  withFriends: false,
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
    <div class="modal-actions">${actions.map(([title, , main]) => `<button class="btn ${main ? 'primary' : ''}">${title}</button>`).join('')}</div></div>`
  panel.hidden = false
  panel.querySelector('.dismiss').onclick = () => closeDialog()
  panel.onclick = (e) => {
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
    '按 Z 切换跟踪的游客，决定向谁现身、发缚或启动附近的机关。用声音把人引开，趁心跳加快时出击。最后一人离场时结束。',
    [
      ['游荡、疾行、转向', 'WASD', 'Shift', '鼠标 / 方向键'],
      ['沿视线穿墙、穿门或疾移', 'X'],
      ['贴墙 → 倒挂 → 落地', 'C'],
      ['贴墙时上下爬、横移', 'W S', 'A D'],
      ['近身出击、跳出或俯袭', '空格', '左键'],
      ['发缚、纸人伪装或喉鸣加速', 'R'],
      ['藏入、离开或启动身旁机关', 'E'],
      ['移形到下一处藏身点', 'Q'],
      ['镜中影、电视、灯管、监控', '1', '2', '3', '4'],
      ['地面引导、按住看图、返回菜单', 'M', 'Tab', 'Esc'],
      ['敲墙、低语、假脚步、湿发滴水', '5', '6', '7', '8'],
      ['切换声音，用右键或 T 发声', 'B', '右键', 'T'],
      ['身后留影，等人回头才显形', 'G'],
      ['在手电光缘短暂现身', 'V'],
      ['切换附近的附身目标', '滚轮', '[', ']'],
      ['附身或回到本体', 'F'],
      ['纸人、娃娃 · 移动、转头、纸响', 'WASD', '空格', 'E'],
      ['推拉门 · 摔门、开门、锁门', '空格', 'E', 'R'],
      ['灯 · 全房熄灯或亮灯、闪烁', '空格', 'E'],
      ['电视放诅咒录像、镜子映出鬼影', '空格'],
    ],
  ],
  [
    '游客',
    '手电持续照向旧木柜、通风口或纸扎人，能提前发现鬼影。可在体验设置开启结伴探索，走散时按住 Tab 找同伴。到出口无需等人。',
    [
      ['移动、疾行', 'W', 'A', 'S', 'D', 'Shift'],
      ['转动视角', '鼠标或方向键'],
      ['开关手机手电', '左键', 'F'],
      ['聚光扫描', '按住右键'],
      ['结伴时呼喊同伴', 'R'],
      ['开关地面引导', 'M'],
      ['查看地图', '按住 Tab'],
      ['在出口离场', 'E'],
      ['返回主菜单', 'Esc'],
    ],
  ],
  [
    '老板',
    '点击「角色」选鬼和同行人数，给朋友指定起点。陈远从入口出发。路线绕开障碍，两种身份都可以试玩当前图纸。',
    [
      ['选择、放置、添加路点', '左键'],
      ['移动选中物体或路点', '拖动'],
      ['旋转九十度', 'R'],
      ['删除选中的物体或路点', 'Delete'],
      ['取消工具、移除路点', '右键'],
      ['撤销、重做', 'Ctrl + Z', 'Ctrl + Y'],
      ['缩放图纸、平移图纸', '滚轮', '中键拖动'],
      ['保存布局', 'Ctrl + S'],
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
  const choose = (i) => {
    buttons.forEach((b, n) => b.classList.toggle('chosen', i === n))
    const [, text, rows] = guides[i]
    $('dialog')
      .querySelector('.modal')
      .classList.toggle('field-guide', i === 0)
    $('guide').innerHTML =
      `<p class="note">${text}</p>` +
      '<div class="tips">' +
      rows
        .map(
          ([t, ...keys]) =>
            `<div class="tip-line"><span>${t}</span><span>${keys.map(key).join('')}</span></div>`
        )
        .join('') +
      '</div>'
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
    ['withFriends', '游客结伴探索'],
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
    `<div id="prefs-list"></div><aside>自动调节会根据运行速度调整清晰度。减弱闪烁会降低闪光和录像干扰。结伴探索时会有一到两位朋友跟随你。</aside>`,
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
