// Public rules shared by the menu, HUD and simulation. Durations are simulation seconds.
export const modes = {
  ritual: {
    name: '怨灵超度',
    tag: '合作',
    duration: null,
    summary: '听敲墙声，替四〇七室送出最后一封信',
    story: '搬家的那晚，母女俩走散了。她守着一封没寄出的家书，一直等到整栋楼都空了。',
    rules:
      '先听几声敲墙，再看哪件东西动了。按暗号找齐三件遗物，到回魂堂供上，放灯送她回家。没有倒计时，大家一起赢。',
    visitor: '读懂暗号，与同伴分头找遗物、点灯',
    ghost: '用墙响和异象指路，不能开口说话',
  },
  photo: {
    name: '捉迷藏拍鬼',
    tag: '对抗',
    duration: 90,
    summary: '举起相机，趁鬼现身拍满四张照片',
    story: '值班室收到一卷空白底片。今夜，谁能拍下四〇七室的真面目？',
    rules:
      '游客合拍四张就赢。手电照出藏身处，拍中能定住鬼，定身期间不能连拍。鬼一吓人就会现身，躲到时间结束就赢。',
    visitor: '手电搜寻，瞄准拍照，拍醒吓晕的朋友',
    ghost: '换地方藏好，抓准时机跳出来吓人',
  },
  mischief: {
    name: '捣蛋',
    tag: '对抗',
    duration: 85,
    summary: '凑齐五件供品和钥匙，别让鬼藏走了',
    story: '旧楼要拆了，住户把饯行礼分藏在五个房间。守门的那位偏偏舍不得散场。',
    rules:
      '游客共享收集进度，凑齐五件物品后到东廊开门就赢。鬼可以偷藏物品、熄灯锁门、用假脚步把人引开，拖到时间结束就赢。',
    visitor: '捡回失物，和同伴一起打开东廊的门',
    ghost: '偷走再藏好，附身作怪，拖住游客',
  },
}

export const photoGoal = 4
export const freezeTime = 2.4
export const faintTime = 5
export const ceremonyTime = 7.5
export const reach = 1.85
