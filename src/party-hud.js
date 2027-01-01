import { $, key } from './ui.js'
import { icon } from './icons.js'
import { clamp, distance, zone } from './level.js'
import { modes, reach } from './modes/catalog.js'
import { knocks, signs } from './modes/ritual.js'
import { collected, pickupTarget, stolen, theftTarget } from './modes/mischief.js'
import { fallenFriend } from './modes/frights.js'
import { inReach } from './modes/shared.js'
import './party.css'

export const clock = (seconds) => {
  const t = Math.max(0, Math.ceil(seconds))
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
}
const short = {
  letter: '信',
  photo: '照',
  thread: '线',
  lantern: '灯',
  bell: '铃',
  key: '钥',
  tape: '带',
  cake: '糕',
  charm: '符',
}
const te = (n) => Math.ceil(n) + ' 秒'
const input = (k, label) => key(k) + ' ' + label
const put = (id, html) => {
  const el = $(id)
  if (el._content !== html) {
    el.innerHTML = html
    el._content = html
  }
}

export function partyHTML(s) {
  const { kind } = s.round
  const help = s.asGhost
    ? ''
    : `<div class="corner-hint">
      <div>${input('F', '手电')}</div><div>${input('按住右键', '聚光')}</div>
      ${kind === 'photo' ? '<div>' + input('左键', '拍照') + '</div>' : ''}
      <div>${input('E', kind === 'ritual' ? '拾取 / 供奉' : kind === 'photo' ? '拍醒' : '拾取 / 拍醒')}</div>
    </div>`
  return `${help}
    <section id="round-top">
      <div class="ledger"><b>${icon(kind, 22)} ${modes[kind].name}</b><i></i>
        <span id="round-score"></span><time id="countdown"></time>
      </div>
      <div id="round-tip"></div>
    </section>
    <div id="bearing" hidden></div>
    <div id="finder" hidden><b></b><b></b><b></b><b></b></div>
    <div id="flash"></div><div id="recovery" hidden></div>
    <div id="offering" hidden></div><div id="cinema" hidden></div>
    ${s.asGhost || kind === 'ritual' ? '' : '<div id="nerves"><span>胆量</span><i></i></div>'}`
}

function score(r) {
  if (r.photo)
    return (
      `<span>${r.photo.count} / ${r.photo.target} 张</span>` +
      Array.from(
        { length: r.photo.target },
        (_, i) => `<i class="film-cell${i < r.photo.count ? ' hit' : ''}"></i>`
      ).join('')
    )
  const total = r.puzzle ? 3 : r.items.length
  const items = r.items.slice(0, total)
  return (
    `<span>${items.filter((i) => i.holder !== null && i.holder !== 'ghost').length} / ${total}</span>` +
    items
      .map(
        (i) =>
          `<i class="token ${i.holder === 'ghost' ? 'missing' : i.holder !== null ? 'hit' : ''}">${short[i.id]}</i>`
      )
      .join('')
  )
}

function ritual(s, panel) {
  const { puzzle: p, signal: msg, phase, items } = s.round
  const clue = p.clue,
    h = s.possession
  const offering = phase === 'offer'
  $('offering').hidden = !offering
  if (!clue) return
  const act = s.asGhost ? '指引游客' : '寻找遗物'
  panel.objective = offering
    ? '依照家书，送她回家'
    : p.accepted || s.asGhost
      ? act + ' · ' + clue.name
      : '先听墙响，再看异象'
  if (offering) {
    put(
      'offering',
      `<small>四〇七室　·　未寄的信</small>
      <strong>「把合照装进信封，用红线系好。<br>替我点一盏灯，妈妈就认得路了。」</strong>
      <div>${signs
        .slice(1)
        .map(
          (sig, i) =>
            `<span class="${p.offerings.includes(sig.item) ? 'offered' : msg?.mark === i + 1 ? 'calling' : ''}">${input(i + 1, sig.name)}</span>`
        )
        .join('')}</div>
      <p>${s.asGhost ? '用异象提示游客' : '按数字键供上遗物'}　·　${p.offerings.length} / 4</p>`
    )
    panel.tip = s.asGhost ? '下一步 · ' + clue.name : msg ? msg.meaning : '回魂堂 · 静听她的提示'
    panel.prompt = ''
    return
  }
  if (s.asGhost) {
    if (p.accepted) {
      panel.tip = icon('check', 17) + ' 游客已听懂 · 正前往' + clue.room
      panel.prompt = input('R', '跟到游客身边')
    } else {
      const at = msg?.knocks === clue.knocks
      panel.tip =
        (at ? icon('check', 17) : key(clue.keys[0])) +
        ' ' +
        knocks[clue.knocks] +
        ' · ' +
        clue.room +
        '　' +
        icon('arrow', 16) +
        '　' +
        (msg?.mark === clue.mark ? icon('check', 17) : key(clue.mark)) +
        ' ' +
        clue.symbol
      panel.prompt = p.waiting ? '暗号有误，重发对应的信号' : '先敲墙指路，再用异象提示物品'
    }
    if (h)
      panel.objective =
        h.name + ' · ' + input('空格', h.kind === 'door' ? '开门' : '示意') + '　' + input('F', '回本体')
    else if (s.hidden) panel.objective = input('E', '离开藏身点')
  } else {
    panel.tip = msg
      ? [msg.knocks ? knocks[msg.knocks] + ' · ' + msg.room : '', msg.meaning].filter(Boolean).join('　/　')
      : '四〇七室 · 等待暗号'
    const item = items[p.step]
    panel.prompt =
      p.accepted && inReach(s, s.player, item, reach)
        ? input('E', item.id === 'lantern' ? '摆上三件遗物' : '拾取' + item.name)
        : ''
  }
  if (msg?.knocks && !msg.mark) {
    const strikes = Array.from(
      { length: msg.knocks },
      (_, i) => `<i class="${i < msg.heard ? 'heard' : ''}"></i>`
    ).join('')
    panel.tip = '<span class="knocks">' + strikes + '</span>' + panel.tip
  }
}

function photo(s, panel) {
  const p = s.round.photo
  const find = $('finder')
  find.hidden = s.asGhost
  find.classList.toggle('ready', p.inFrame)
  $('flash').style.opacity = String(p.flash * 1.77)
  if (s.asGhost) {
    panel.objective = p.visible ? '避开镜头，躲到倒计时结束' : '藏好，留意手电光'
    const threat = Math.round(100 * clamp(p.visible ? p.aim : Math.max(p.heat, p.focused), 0, 1))
    panel.tip = p.freeze
      ? '被拍到 · 定身 ' + te(p.freeze)
      : p.shield
        ? '暂时安全 · ' + te(p.shield)
        : p.exposed
          ? '现形 ' + te(p.exposed) + '　/　对焦 ' + threat + '%'
          : !p.visible
            ? '藏身暴露 ' + threat + '%'
            : threat
              ? '有人在对焦 ' + threat + '% · 快躲开'
              : '吓人会现身 · 留好退路'
  } else {
    panel.objective = '拍满四张，抓住鬼影'
    panel.tip = p.freeze
      ? '定身 ' + te(p.freeze) + ' · 等它下一次现身'
      : p.visible
        ? p.inFrame
          ? '已对准 · 快拍！'
          : '鬼影现身 · 对准取景框'
        : (p.hint?.room ?? '走廊') + ' · ' + (p.scan ? '照住它，别松手' : '循声寻找，用手电照')
    panel.prompt =
      p.shutter && !p.freeze
        ? '快门复位中'
        : p.inFrame
          ? input('左键 / 空格', '拍照')
          : !s.lamp
            ? input('F', '打开手电')
            : ''
  }
}

function mischief(s, panel) {
  const r = s.round,
    item = stolen(s)
  const done = collected(s) === r.items.length
  const mark = r.guidance
  if (s.asGhost) {
    panel.objective = '别让游客带齐东西出门'
    const target = theftTarget(s)
    panel.tip = item
      ? input('H', '藏好' + item.name) + ' · ' + te(r.trick.carry)
      : done
        ? '东西已齐 · 快去拦住他们'
        : r.trick.cooldown
          ? '偷取恢复 ' + te(r.trick.cooldown) + ' · 试试假脚步'
          : target
            ? input('H', '顺走' + target.name)
            : '靠近游客或物品 · 按 H 偷取'
  } else {
    panel.objective = done ? '到东廊尽头开门' : '和同伴凑齐五件东西'
    panel.tip = item
      ? item.name + '被鬼拿走了！'
      : done
        ? '五件齐了 · 前往东廊出口'
        : mark
          ? zone(mark) + ' · ' + mark.name
          : '在各房间寻找失物'
    const nearby = pickupTarget(s)
    panel.prompt = nearby
      ? input('E', '拾取' + nearby.name)
      : s.nearExit
        ? done
          ? input('E', '开门，一起离开')
          : '还没集齐，按住 Tab 查看地图'
        : ''
  }
}

export function markers(s) {
  const r = s.round
  if (!r) return []
  const list = r.trick
    ? r.items.filter((i) => i.holder === null || i.holder === 'ghost')
    : r.guidance
      ? [r.guidance]
      : []
  return list.map((p) => ({ ...p, label: short[p.id] ?? (p.id === 'exit' ? '出' : '？') }))
}

function bearing(s, camera, vec) {
  const el = $('bearing')
  const r = s.round
  const down = !s.asGhost && s.guests.find((g) => g.faint)
  const q = down || (s.asGhost ? null : r.guidance)
  const dist = q && distance(q, s.player)
  const close = dist && dist < 12 && q.clear !== false && s.lineOfSight(q, s.player)
  el.hidden = !q || !!s.player.faint || (close && dist < 1.53) || (!close && !s.guidance)
  if (el.hidden) return
  const path = !down && !close && q.path
  const at = (path && path.slice(1).find((v) => distance(v, s.player) > 1.1)) || q
  const spot = vec.set(at.x, down ? 0.95 : 1.47, at.z).project(camera)
  const behind = spot.z > 1 || spot.z < -1
  const side = (behind ? -1 : 1) * spot.x
  const away = behind || Math.abs(side) > 0.8 || !close
  const x = Math.round(clamp(behind ? (side < 0 ? 16 : 84) : (side + 1) * 50, 14, 86))
  const y = away ? 40 : Math.round(clamp((1 - spot.y) * 50 - 5, 30, 59))
  const label = down ? q.name + ' · 吓晕了' : r.photo ? q.name : close ? q.name : zone(q)
  const arrow = away ? (Math.abs(side) < 0.3 && !behind ? 'up' : side < 0 ? 'back' : 'arrow') : 'down'
  el.style.transform = `translate(${x}vw, ${y}vh) translate(-50%,-100%)`
  put(
    'bearing',
    `${icon(arrow, 16)} ${label} <span>${Math.ceil(close || down ? dist : q.distance)} 米</span>`
  )
}

export function updatePartyHud(s, camera, vec, prompt) {
  const r = s.round
  const panel = { prompt, objective: '', tip: '' }
  const ceremony = r.phase === 'ceremony' || r.puzzle?.ceremony > 0
  $('hud').classList.toggle('cinematic', ceremony)
  $('cinema').hidden = !ceremony
  if (ceremony) {
    const t = r.puzzle.ceremony
    const text =
      t < 2.35
        ? '香火升起，家书有了归处。'
        : t < 4.9
          ? '「妈，走廊的灯亮着，我等你回家。」'
          : '门外传来两声轻叩。她终于等到了。'
    put('cinema', `<span>四〇七室　·　归灯</span><p>${text}</p>`)
    return ''
  }
  if (r.puzzle) ritual(s, panel)
  if (r.photo) photo(s, panel)
  if (r.trick) mischief(s, panel)
  if (s.asGhost && s.possession && !r.puzzle) {
    const h = s.possession
    panel.objective = h.last || (h.mobile ? '移动物件 · 按空格转头' : '附身中 · 按 F 回到本体')
  }
  if (r.remaining !== null) {
    put('countdown', clock(r.remaining))
    $('countdown').classList.toggle('urgent', r.remaining <= 15)
  } else put('countdown', '共愿')
  if (!s.asGhost && !r.puzzle) {
    const friend = fallenFriend(s, s.player, reach)
    if (friend) panel.prompt = input('E', '拍醒' + friend.name)
    $('nerves').style.setProperty('--nerve', Math.round((1 - s.fear) * 100) + '%')
  }
  const dizzy = s.player.faint
  const frozen = s.asGhost && r.photo?.freeze
  $('recovery').hidden = !dizzy && !frozen
  if (dizzy || frozen) {
    put(
      'recovery',
      dizzy
        ? '吓晕啦！' + te(dizzy) + '后起来 · 同伴可以拍醒你'
        : '定身 ' + te(frozen) + ' · 快想想下一处藏哪儿'
    )
    panel.prompt = ''
  }
  bearing(s, camera, vec)
  put('round-score', score(r))
  put('round-tip', panel.tip)
  put('objective', panel.objective)
  return panel.prompt
}
