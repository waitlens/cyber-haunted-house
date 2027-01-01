import { $, key, updateAudio, toast } from './ui.js'
import { modes } from './modes/catalog.js'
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
const common = [
  ['移动、疾行、转向', 'WASD', 'Shift', '鼠标 / 方向键'],
  ['地图、地面引导、返回主菜单', '按住 Tab', 'M', 'Esc'],
  ['游客 · 手电、聚光、呼喊同伴', 'F', '按住右键', 'R'],
  ['鬼怪 · 穿墙、上墙、跟踪游客', 'X', 'C', 'Z'],
  ['鬼怪 · 切换物件、附身或离开', '滚轮', 'F'],
]
const scared = [
  ['游客 · 拍醒近处吓晕的同伴', 'E'],
  ['鬼怪 · 吓人或从藏身处跳出', '空格', '左键'],
  ['鬼怪 · 藏身、移形、专属本领', 'E', 'Q', 'R'],
  ['鬼怪 · 身后留影、光缘现身', 'G', 'V'],
  ['鬼怪 · 机关、声音（含假脚步）', '1–4', '5–8'],
]
guides.push(
  [
    '怨灵超度',
    modes.ritual.rules,
    [
      ['游客 · 靠近拾取，供桌前摆放', 'E'],
      ['游客 · 按家书顺序供上遗物、点灯', '1–4'],
      ['鬼怪 · 敲一至四响，依次指向', '5–8'],
      ['西廊、纸人房、录像室、回魂堂', '5', '6', '7', '8'],
      ['鬼怪 · 镜中信、电视合照、归灯、红线', '1', '2', '3', '4'],
      ['鬼怪 · 跟到游客身边看进度', 'R'],
      ['附身后 · 用对应物件示意或开门', '空格'],
      ...common,
    ],
  ],
  [
    '捉迷藏拍鬼',
    modes.photo.rules + ' 藏太久会露馅，记得挪窝。',
    [
      ['游客 · 照向响动，瞄准鬼影拍照', '左键', '空格'],
      ['游客 · 聚光找出藏身处', '按住右键'],
      ['鬼怪 · 藏在木柜、通风口或纸人里', 'E'],
      ...scared,
      ...common,
    ],
  ],
  [
    '捣蛋',
    modes.mischief.rules,
    [
      ['游客 · 拾取或在东廊开门', 'E'],
      ['鬼怪 · 偷取，再按藏到脚下', 'H'],
      ['鬼怪 · 假脚步引开游客', '7'],
      ['附身房灯 · 熄灯或亮灯', '空格'],
      ['附身推拉门 · 落锁、开门', 'R', 'E'],
      ...scared,
      ...common,
    ],
  ]
)
export function help(index = 0) {
  modal(
    '操作说明',
    `<div class="tabs">${guides.map(([t]) => `<button>${t}</button>`).join('')}</div><div id="guide"></div>
    <aside id="help-note"></aside>`,
    [['知道了', null, true]]
  )
  const buttons = [...$('dialog').querySelectorAll('.tabs button')]
  const choose = (i) => {
    buttons.forEach((b, n) => b.classList.toggle('chosen', i === n))
    const [, text, rows] = guides[i]
    const panel = $('dialog').querySelector('.modal')
    panel.classList.toggle('field-guide', i === 0 || i >= 3)
    panel.style.setProperty('--guide-rows', String(Math.ceil(rows.length / 2)))
    $('help-note').textContent =
      i > 3
        ? '没有淘汰。吓晕后最多躺 5 秒，队友靠近可以拍醒。更多附身与技能操作见「鬼怪」。'
        : i === 3
          ? '鬼不能说话。先按 5 至 8 选房间，再按 1 至 4 提示物件。发错可以重发，到了供桌只需提示顺序。'
          : '经典玩法含突然出现的鬼影、闪光和音效。可在「体验设置」中减弱闪烁或关闭晃动。'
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
    ['withFriends', '经典游客结伴探索'],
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
    `<div id="prefs-list"></div><aside>自动调节会根据运行速度调整清晰度。减弱闪烁会降低闪光和录像干扰。经典结伴探索有一到两位朋友。三种新玩法总有 AI 同伴。</aside>`,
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
