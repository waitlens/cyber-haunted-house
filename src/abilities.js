import { icon } from './icons.js'
import { key } from './ui.js'
import { TRAPS, propTypes, zones } from './level.js'
import { knocks, signs } from './modes/ritual.js'
import { stolen } from './modes/mischief.js'
import { noises } from './cast.js'
import { fearText, reactions } from './guests.js'

const draw = (id, html) => {
  const el = document.getElementById(id)
  if (el._content !== html) {
    el.innerHTML = html
    el._content = html
  }
}
const sec = (t) => Math.ceil(t) + '秒'

function skill(letter, symbol, label, cool = 0, live = false, blocked = false) {
  const status = blocked ? 'absent' : live ? 'active' : cool ? 'cooling' : ''
  return `<div class="ability ${status}" data-key="${letter}">
    <span>${key(letter)}${icon(symbol, 21)}</span>
    <b>${label}</b><small>${!blocked && cool && !live ? sec(cool) : ''}</small></div>`
}

function hostSkills(s, h) {
  const release = skill('F', 'back', '回本体')
  if (h.kind === 'door') {
    const t = s.gateTimers[h.index]
    return (
      skill('空格', 'door', '摔门', t.slamCool, t.slam) +
      skill('E', 'warp', '开门', 0, t.held) +
      skill('R', 'locker', '锁门', t.lockCool, t.lock) +
      release
    )
  }
  if (h.kind === 'lamp' || h.kind === 'strobe') {
    const room = s.rooms[h.room]
    return (
      skill('空格', 'lamp', room.off ? '亮灯' : '熄灯', room.cool, room.off) +
      skill('E', 'bolt', '闪烁', room.cool, room.flicker) +
      release
    )
  }
  if (h.mobile) {
    return (
      skill('WASD', 'move', '移动') +
      skill('空格', 'doll', '猛转头', h.pulse) +
      skill('E', 'whisper', '纸响', h.pulse) +
      release
    )
  }
  return (
    skill('空格', h.kind, h.kind === 'tv' ? '诅咒录像' : '镜中现身', h.prop.cool, h.prop.active) + release
  )
}

function instruction(s, h) {
  if (h) {
    if (h.kind === 'door') {
      const t = s.gateTimers[h.index]
      return (
        (t.lock ? '已上锁 · ' + sec(t.lock) : t.held ? '已开门' : t.slam ? '门扇紧闭' : '等人靠近') +
        '　F 回到本体'
      )
    }
    if (h.kind === 'lamp' || h.kind === 'strobe') {
      const r = s.rooms[h.room]
      return (
        (r.off ? '断电 · ' + sec(r.off) : r.flicker ? '闪烁 · ' + sec(r.flicker) : '本房照明正常') +
        '　F 回到本体'
      )
    }
    if (h.mobile) return 'WASD 移动，鼠标转向　F 回到本体'
    return (h.prop.active ? '鬼影将在 ' + sec(h.prop.active) + ' 后消散' : '按空格现身') + '　F 回到本体'
  }
  if (s.disguised) return '保持静止，等人误认你是道具'
  if (s.phase) return '穿过暗处，抵达另一侧'
  if (s.hidden) return '等人靠近，或先用声响引他们过来'
  if (s.surface === 'wall') return 'W 上爬　S 下墙　A D 横移'
  if (s.surface === 'ceiling') return 'WASD 倒挂爬行　C 落地'
  return 'WASD 游荡　Shift 疾行　朝向物件附身'
}

function support(s) {
  const traps = TRAPS.map((kind, i) => {
    const obj = s.remote(kind)
    const status = !obj ? 'absent' : obj.active ? 'active' : obj.cool ? 'cooling' : ''
    return `<span class="${status}">${key(i + 1)} ${propTypes[kind].name}<small>${
      !obj ? '无' : obj.active ? '生效' : obj.cool ? sec(obj.cool) : ''
    }</small></span>`
  })
  const sounds = noises.map((n, i) => {
    const cool = s.cooldowns[n.id]
    return `<span class="${cool ? 'cooling' : i === s.soundIndex ? 'chosen' : ''}">${key(n.key)}
      ${n.name}<small>${cool ? sec(cool) : ''}</small></span>`
  })
  return [...traps, ...sounds].join('')
}

function posture(s) {
  if (s.possession) return '附身 · ' + s.possession.name
  if (s.phase) return s.phase.to.barrier ? '穿墙' : '疾移'
  if (s.hidden) return '藏身'
  if (s.disguised) return '伪装'
  if (s.surface === 'wall') return '贴墙'
  if (s.surface === 'ceiling') return '倒挂'
  return s.frenzy ? '喉鸣中' : '游荡'
}

export function roster(s) {
  const hint = s.asGhost
    ? key('Z') + ' 切换跟踪 · ' + (s.tracked?.name ?? '自动')
    : key('R') + (s.callAt > s.time ? ' 呼喊 · ' + sec(s.callAt - s.time) : ' 呼喊同伴')
  draw(
    'roster',
    s.guests
      .map((g) => {
        const gone = g.state === 'leave'
        const state = gone ? 'gone' : g.fear > 0.48 ? 'alarmed' : ''
        const holding = s.round?.items.filter((item) => item.holder === g.id).length
        return `<div class="${state}${g === s.tracked ? ' tracked' : ''}"><i style="background:${g.role.color}"></i>
      <b>${g.name}</b><span>${gone ? '离场' : (g.separated ? '走散 · ' : '') + (g.fooled ? '当作道具' : reactions[g.state])}${g.faint ? ' ' + sec(g.faint) : ''}</span>
      ${holding ? `<em>持有 ${holding}</em>` : ''}
      ${gone || !s.asGhost ? '' : `<span>${s.round?.puzzle ? '' : fearText(g)}</span><small>${icon('pulse', 15)} <time></time></small>`}</div>`
      })
      .join('') +
      '<footer>' +
      hint +
      '</footer>'
  )
  // A changed pulse should not rebuild the entire list or its SVGs.
  if (s.asGhost) {
    const rows = document.getElementById('roster').children
    for (const [i, g] of s.guests.entries()) {
      if (g.state === 'leave') continue
      const bpm = rows[i].querySelector('time')
      const reading = String(Math.round(g.heart))
      if (bpm.textContent !== reading) bpm.textContent = reading
    }
  }
  const caption = document.getElementById('speech')
  caption.hidden = !s.speech || !!s.ending
  if (s.speech) draw('speech', `${s.speech.name}　「${s.speech.text}」`)
}

export function abilities(s) {
  const h = s.possession,
    cd = s.cooldowns,
    surface = s.surface,
    free = !s.hidden && !s.disguised
  draw('posture', posture(s))
  if (!s.round) draw('objective', instruction(s, h))
  if (s.round?.puzzle) {
    const r = s.round
    const msg = r.signal
    const signsOnly = r.phase === 'offer'
    document.getElementById('support').hidden = signsOnly
    draw(
      'supplement',
      zones
        .slice(0, 4)
        .map(
          (room, i) =>
            `<span class="${msg?.knocks === i + 1 ? 'active' : ''}">${key(i + 5)} ${knocks[i + 1]} · ${room}</span>`
        )
        .join('')
    )
    const stamps = signs
      .slice(1)
      .map((sign, i) => skill(i + 1, sign.kind, sign.name, 0, msg?.mark === i + 1))
      .join('')
    const options = h
      ? skill('空格', h.kind, h.kind === 'door' ? '开门' : '示意') + skill('F', 'back', '回本体')
      : skill('R', 'warp', '随行') + skill('F', 'eye', '附身', 0, false, !s.chosenHost)
    draw('hotbar', stamps + (signsOnly ? '' : options))
    return
  }
  const extras = document.getElementById('support')
  extras.hidden = !!h || !!s.ar
  if (!extras.hidden) draw('supplement', support(s))
  const sound = noises[s.soundIndex]
  const special = s.ghostType === 'longhair' ? 'hair' : s.ghostType === 'paper' ? 'doll' : 'rattle'
  const bar = h
    ? hostSkills(s, h)
    : [
        skill('空格', 'hand', s.hidden ? '跳出' : surface !== 'floor' ? '俯袭' : '出击', s.cool, s.strike),
        s.round?.trick
          ? skill('H', 'mischief', stolen(s) ? '藏好' : '偷取', s.round.trick.cooldown, !!stolen(s))
          : '',
        skill(
          'R',
          special,
          s.disguised ? '解除' : s.ghost.skill,
          cd.special,
          s.hair || s.frenzy || s.disguised,
          s.hidden
        ),
        skill(
          'C',
          'climb',
          surface === 'wall' ? '倒挂' : surface === 'ceiling' ? '落地' : '上墙',
          0,
          surface !== 'floor',
          !free
        ),
        skill('X', 'phase', '穿墙', cd.phase, s.phase, !free),
        skill('F', 'eye', '附身', 0, false, !s.chosenHost),
        skill('Q', 'warp', '移形', s.warp, false, !s.hides.length),
        skill('G', 'behind', '身后影', cd.behind, s.apparition?.kind === 'behind'),
        skill('V', 'edge', '光缘', cd.edge, s.apparition?.kind === 'edge'),
        skill('右键', sound.id, sound.name, cd[sound.id], s.soundSource?.kind === sound.id),
      ].join('')
  draw('hotbar', bar)
}

export function ghostPrompt(s) {
  if (s.possession || s.phase || s.strike) return ''
  if (s.hidden) return (s.cool ? '' : key('空格') + ' 跳出惊吓 <i></i> ') + key('E') + ' 安静离开'
  if (s.disguised) return key('空格') + ' 破纸惊吓 <i></i> ' + key('R') + ' 解除伪装'
  const near = s.canHide ?? s.closeTrap
  const prompts = []
  if (near) prompts.push(key('E') + ' ' + (s.canHide ? '藏入' : '启动') + propTypes[near.kind].name)
  if (s.chosenHost)
    prompts.push(
      key('F') + ' 附身' + s.chosenHost.name + (s.candidates.length > 1 ? ' <small>滚轮切换</small>' : '')
    )
  if (s.surface === 'wall') prompts.unshift(key('W') + ' 爬上天花板')
  return prompts.join(' <i></i> ')
}
