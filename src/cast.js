// Layouts without a cast are V1/V2 saves. Resolve defaults at play time only.
export const ghosts = {
  longhair: {
    name: '长发女鬼',
    model: 'ghost',
    hand: 'claw',
    height: 1.61,
    title: '四〇七室',
    skill: '发缚',
    sound: 'hair',
    cooldown: 8,
    story: '浴室的水停了，发梢还在滴水。',
    detail: '湿发缠住近处的人。镜中与录像里的影子会跟着你抽动。',
  },
  paper: {
    name: '纸扎人',
    model: 'paper',
    hand: 'paper_hand',
    height: 1.66,
    title: '纸人房',
    skill: '伪装',
    sound: 'paper',
    cooldown: 6,
    story: '出殡那天，纸人多了一具。',
    detail: '立定伪装成陈设，等人靠近再出击。可以远距离附身娃娃。',
  },
  crawler: {
    name: '爬行鬼',
    model: 'crawler',
    hand: 'crawler_hand',
    height: 0.65,
    title: '封井下',
    skill: '喉鸣',
    sound: 'rattle',
    cooldown: 8,
    story: '夜里，天花板上有人拖着膝盖走。',
    detail: '喉音惊动一片人，短时加速。贴墙与倒挂时爬得更快。',
  },
}

export const friends = [
  { name: '陈远', model: 'visitor', color: '#9b6b1d', lane: 0, speed: 1.22, sensitivity: 0.96 },
  { name: '阿宁', model: 'friend', color: '#ac372a', lane: -1, speed: 1.15, sensitivity: 1.19 },
  { name: '小路', model: 'companion', color: '#365f50', lane: 1, speed: 1.18, sensitivity: 0.83 },
]
export const noises = [
  { id: 'knock', name: '敲墙', key: 5, fear: 0.19, radius: 12, cooldown: 4 },
  { id: 'whisper', name: '低语', key: 6, fear: 0.28, radius: 8, cooldown: 5 },
  { id: 'footsteps', name: '假脚步', key: 7, fear: 0.17, radius: 11, cooldown: 5 },
  { id: 'drips', name: '湿发滴水', key: 8, fear: 0.22, radius: 9, cooldown: 4 },
]

export function seededRandom(seed) {
  let n = seed >>> 0
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}
