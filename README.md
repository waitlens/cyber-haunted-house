# 赛博鬼屋模拟器 · 槐荫公寓

七号楼早已清空。西廊的公告栏里还钉着一张寻人启事，四〇七室住户失踪时穿着一件白衣。拿起手机，沿地上的粉笔箭头往里走。

第四版在经典玩法旁加入三种单人 + AI 玩法。替四〇七室送出一封迟到的家书，在走廊举起相机捉鬼，或偷走供品让朋友扑个空。没有杀人或淘汰。原来的扮演鬼怪、扮演游客和老板模式仍在主菜单下方。

![七号楼入口与玩法选择](docs/party/menu.jpg)

> 含近距离鬼影、突然的声音和灯光闪烁。开局前可以在右上角关闭音效，或在[体验设置](docs/screenshots/settings.png)开启「减弱闪烁」、关闭「镜头晃动」。

## 在本机开始

建议使用 Node.js 22.12 或更新版本和支持 WebGL 2 的桌面浏览器。模型、贴图、缩略图与封面已经随项目提供，游玩不需要 Blender。

```bash
npm ci
npm run dev
```

依赖已安装时直接运行 `npm run dev`。打开终端显示的地址，通常是 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。请通过服务器访问，直接双击 HTML 会影响模块和模型加载。

```bash
npm run build
npm run preview
```

生产构建输出到 `dist/`，开发与预览服务都绑定本机回环地址。JS 使用 `import.meta.env.BASE_URL` 拼接资源路径，HTML 入口中的图标和封面预加载使用当前页面相对路径，避免开发服务器重复加前缀。可以用 `npm run build -- --base=/cyber-haunted-house/` 测试嵌套路径。游戏从同一站点加载所有运行资源。

## 第四版的三种玩法

点一张玩法卡，先读规则，再[选择身份](docs/party/identity.jpg)。每种玩法都有独立的[操作说明](docs/party/help.jpg)。扮鬼时还能选长发女鬼、纸扎人或爬行鬼。玩家当游客，阿宁、小路和一位 AI 鬼入场。玩家当鬼，陈远、阿宁和小路都由 AI 扮演。每局只有一个本地玩家，无需联网。新玩法固定三位游客，沿用老板图纸的陈设、动线、自定起点和 AI 鬼种。「游客结伴探索」与图纸的两人选项仍适用于经典玩法。

| 玩法 | 游客 | 鬼 |
| --- | --- | --- |
| [怨灵超度](docs/party/ritual-visitor.jpg) | 听敲墙，看异象。靠近遗物或归灯按 **E**，供桌前用 **1–4** 供奉。 | **5–8** 选敲墙次数，**1–4** 示意物品，**R** 跟到游客身边。到供桌只发物品信号。 |
| [捉迷藏拍鬼](docs/party/photo-visitor.jpg) | **F** 开关手电，按住**右键**聚光。对准鬼影按**左键或空格**拍照。**E** 拍醒同伴。 | **E** 藏入或离开，**Q** 移形，**空格或左键**跳出吓人。看对焦提示，现身后找遮挡。 |
| [捣蛋](docs/party/mischief-visitor.jpg) | **E** 拾取、找回、拍醒或在东廊开门。按住 **Tab** 看失物位置。 | 近处按 **H** 偷取，换地方再按 **H** 藏好。**7** 放假脚步。**F** 附身，门上按 **R** 落锁，灯上按**空格**熄灯。 |

三种玩法都用 **WASD** 移动，**Shift** 疾行，鼠标或方向键转头，**Tab** 按住看地图，**M** 开关地面引导，**Esc** 返回。游客按 **R** 呼唤同伴，**F** 开手电并可按住右键聚光。鬼按 **Z** 换跟踪目标，**C** 上墙和倒挂，**X** 穿墙，**[ / ]** 或滚轮切换可附身物，**F** 附身或回到本体。对抗局也可用经典鬼怪的 **R** 专属本领、**G / V** 鬼影、**1–4** 机关、**5–8** 声响与附身操作，详见后面的操作表。超度局把危险动作换成指引。

两种对抗局都没有淘汰。胆量耗尽时，游客会在原地[仰倒、蹬腿](docs/party/mischief-visitor-faint.jpg)，喊出「我在给地板测心跳！」之类的台词。靠近到 **1.85 米**内，视线无阻时按 **E** 拍醒，优先于拾取。AI 也会跑来帮忙。无人帮忙时 **5 秒**后自己起身，醒来后 **3.2 秒**内不会再被吓倒。随身物品仍归持有人。

### 怨灵超度　合作 · 不限时

四〇七室的母女在搬家那晚走散了。她守着一封没寄出的家书，只能用墙响和异象告诉大家，信里还少了什么。游客先辨认房间，再确定物品。看上方亮起的圆点也能数出敲击次数。AI 同伴会循声探路、指物，还会帮忙拿红线。[扮鬼时](docs/party/ritual-ghost.jpg)，先给房间信号，再给物品信号，看到「游客已听懂」后等他们走到目的地。发错了只需重发有误的一半，迟疑没有惩罚。

| 敲墙键 | 房间 | 物品键 | 异象与含义 |
| --- | --- | --- | --- |
| **5** 一响 | 西廊 | **1** | 立镜里的信封 → 未寄的家书 |
| **6** 二响 | 纸人房 | **4** | [纸人牵线](docs/party/ritual-visitor-thread.jpg) → 腕上的红线 |
| **7** 三响 | 录像室 | **2** | [雪花电视里的母女](docs/party/ritual-visitor-photo.jpg) → 旧合照 |
| **8** 四响 | 回魂堂 | **3** | 灯亮 → 归灯与供桌 |

鬼也能附身镜子、电视、娃娃或房灯，按空格发出对应暗号。附身门时可以把门开着。缺少指定陈设的图纸仍有墙响、字幕和立体遗物指引。全程不会吓晕、锁门或攻击同伴。

<details>
<summary>供桌解法与结局</summary>

到回魂堂，游客靠近归灯按 **E**。看家书，依次按 **2 → 1 → 4 → 3**，把合照装进信封，封好信，系上红线，点灯。扮鬼时每次发完异象，等游客实际摆好再发下一次。顺序错了可以接着试。灯火和纸灰升起，四〇七室的住户安心离开，约 7.5 秒后全员胜利。

![回魂堂放灯](docs/party/ritual-visitor-ceremony.jpg)

</details>

### 捉迷藏拍鬼　对抗 · 90 秒

游客队累计拍中 **4 次**就赢。可疑的脚步声、柜门和地图会提示搜索方向。照住可疑位置能逼鬼现身，聚光更快。鬼在 **8.6 米**内、无遮挡且取景框提示「已对准」时按快门。拍空需要约 0.87 秒复位。拍中后鬼会定住 **2.4 秒**，同一次定身不能重复计数。AI 同伴会搜索、举机对焦、拍照和救人。AI 鬼会换房、换藏身处并短暂现身。

鬼方开场有短暂保护。藏得太久或被手电照住会露馅，位置也会定期发出声响。出手、远程机关和附身惊吓都会暴露本体，通常持续 **2.35 秒**。暴露期间无法钻回柜子、移形、穿墙或伪装。被拍后先定身，解冻后有 **3.15 秒**换位置，再出手会提前结束保护。[时间到还差一张也是鬼赢](docs/party/photo-ghost-end.jpg)。

### 捣蛋　对抗 · 85 秒

游客共享黄铜钥匙、桂花糕、旧录像带、平安符和井边铜铃。物件被偷时计数会回退，找回后重新计入。找齐后，扮游客的玩家要亲自到东廊出口按 **E**。扮鬼时 AI 游客也必须有人走到门口才能赢。时间耗尽则鬼赢。

[扮鬼时](docs/party/mischief-ghost.jpg)，离物品或携带者不足 **3.76 米**、视线无阻时可顺走一件。[手上有物品](docs/party/mischief-ghost-carry.jpg)时可以移形，换地方按 **H** 藏起来。**6 秒**没放下会自动藏好，随后冷却 **10 秒**。天花板、柜内或穿墙中的位置会投到可走的地面。藏好的东西更小、更贴近地面，地图上仍有红圈，方便大家找回。刚拿到和找回的物品有短时保护。门锁约 **3.15 秒**后松开，熄灯最多 **6 秒**。假脚步能引开一名好奇的游客，刚调查过的同伴不会马上再次上当。

| [鬼方使用纸扎人](docs/party/photo-ghost-faint.jpg) | [井庭附近的失物地图](docs/party/map.jpg) |
| --- | --- |
| ![队友前去拍醒阿宁](docs/party/photo-ghost-faint.jpg) | ![Tab 地图标出各件物品](docs/party/map.jpg) |

### 尖叫集锦

结算保留当局最有代表性的 **至多三段**反应，列出时间、人物、房间和原因。点缩略图从头回放，点大画面播放或暂停，拖动下面的进度条逐帧看。超度收录游客收到暗号时的反应，拍鬼还会[从拍摄者的视角重看入镜瞬间](docs/party/photo-visitor-end.jpg)。没有发生可收录事件时会说明这卷录像很安静。

![捣蛋结算与可选择的短片](docs/party/mischief-visitor-end.jpg)

## 七号楼的影像与声音

默认布局在约 80 米的路线上布置了 33 件道具和 12 个中间路点。途经**西廊、纸人房、录像室、回魂堂、井庭、东廊**。铁栅窗的斜影落在磨损的水磨石上，霉斑从墙裙往上爬。吊线娃娃会转头，灯管会接触不良，供桌上还有三炷没烧完的香。公告栏的停水通知、招领与寻人启事串起了这栋旧公寓的故事。

| 纸人房 | 香火与供桌 | 井庭 |
| --- | --- | --- |
| ![吊线娃娃与纸扎人](docs/stills/puppets.jpg) | ![供桌与香炉](docs/stills/altar.jpg) | ![缠红绳的封井](docs/stills/well.jpg) |

- **四〇七室的住户**赤脚、穿旧白裙，湿发遮脸，腕上系着红线。头颈、下颌和手臂每秒切换 8 次姿势，中间会停顿。她能从通风口贴地爬来，也会在镜中和电视里出现。开场的柜门先轻响，再缓缓打开。之后的伏击之间留有安静的空档。
- **游客**中，陈远背着斜挎包，阿宁穿红外套，小路戴着圆眼镜。扮演游客时，手机取景框显示当前三维场景，带有 REC、时间码、电量图标、心率和手电状态。心率反映紧张程度，电量图标只用于模拟录像界面。
- **拍摄设备**保留了「赛博」的含义。监控画中画从走廊高处拍摄当前布局和角色。故障时有轻微的录像带错行、噪点和 CRT 失步，日常画面保持低饱和的黄绿色。
- **声音**由 `src/audio.js` 在本机用 Web Audio 合成。鞋底与赤脚落地、滴水、木门吱呀、低语、喉音、心跳、磁带机械声和低频嗡鸣各有声源。左右声像、距离衰减和短回声用来提示方位。没有外部音轨或真人录音。

| 镜中影 | 雪花电视 | 爬行中的住户 |
| --- | --- | --- |
| ![磨损的立镜](docs/stills/mirror.jpg) | ![电视里的白衣人](docs/stills/television.jpg) | ![爬行姿势](docs/stills/crawl.jpg) |

无 HUD 的场景和三种鬼怪肖像来自游戏渲染器的指定机位。下方带 HUD 的画面来自浏览器里的实际操作。

## 经典玩法 · 扮鬼指南

在主菜单选「扮演鬼怪」，点击角色，或用方向键、A / D 切换后按 Enter。所有鬼都能在六个区域游荡、穿墙、附身，也能藏起来等人经过。老板模式试玩会直接使用图纸所选的鬼怪。

![三位住户的旧录像和技能说明](docs/screenshots/cast.png)

| 长发女鬼 | 纸扎人 | 爬行鬼 |
| --- | --- | --- |
| ![湿发垂到腰间的四〇七室住户](docs/stills/longhair.jpg) | ![头戴纸冠、衣摆垂着黄符](docs/stills/paper.jpg) | ![手脚撑地，向手电光爬来](docs/stills/crawler.jpg) |
| 每秒切换 8 次姿势，偶尔突然定住。**R 发缚**，伸出湿发缠住 8.55 米内可见的人。趁对方僵住时出击。冷却 8 秒。 | [纸衣沙沙作响](docs/screenshots/paper.png)。**R 伪装**，立在地面上[装成陈设](docs/haunting/disguise.jpg)。游客可能把你看成道具。空格破纸惊吓，或按 R 解除。冷却 6 秒。能附身 10.5 米内的纸人和娃娃，操控时走得更快。 | [从低处看世界](docs/screenshots/crawler.png)，贴墙和倒挂时爬得更快。**R 喉鸣**，发出「嘎……」，惊动周围的人，接下来约 3.4 秒移动加速。冷却 8 秒。 |

### 试一场

开局在西廊，身边有旧木柜、立镜、雪花电视和通往纸人房的推拉门。[陈远、阿宁、小路刚从入口进来](docs/haunting/friends.jpg)。左上角的彩点对应地图上的同伴，旁边是他们的动作、紧张程度和每分钟心跳次数。底部技能栏变红表示正在生效，数字显示恢复还要几秒。

1. 按 **7** 让一串脚步向前走。[有人会循声离队，有人会回头看](docs/haunting/voices.jpg)。用 **G** 在一个人背后留下鬼影。留意「回头了」的提示，只有被选中的人真的转过身，影子才会显形。
2. 靠墙按 **C**，按住 **W** 爬上天花板。等他们从脚下经过，按 **空格** 俯袭。也可以在地面上跟着他们，按 **V** 让鬼影掠过手电边缘。
3. 进纸人房后，朝向吊线娃娃按 **F**，沿走廊迎向游客，按空格猛转头。再按 **F** 回本体，可以穿墙抢先赶到别的房间。

![西廊入口的三人和鬼怪技能栏](docs/screenshots/ghost.png)

声音、鬼影和机关会积累恐惧。平静的人可能只会僵住，已经紧张的人更容易尖叫、掉头跑或躲到家具后面。每个人的敏感度和反应不同。受惊后会有一段恢复时间，持续惊扰也会让他们不顾一切地往前跑。最后一人[从东廊走上楼梯](docs/stills/stairs.jpg)时结束。

朋友走散后，按 **Z** [选中想跟踪的游客](docs/haunting/tracked.jpg)。名字会在左侧标红，地图上会圈出那个人。发缚、身后影、手电光缘、监控画面和远程机关跟随选择，仍需满足各技能的距离和视线限制。连续按 Z 可以在仍在场的游客和自动跟踪之间切换。目标离场后恢复自动。敲墙和跳吓仍能惊动附近的其他人。

| 墙边侧身 | 倒挂俯视 | 穿墙时的录像干扰 |
| --- | --- | --- |
| ![沿旧公寓的墙爬行](docs/haunting/wall.jpg) | ![倒挂的爬行鬼](docs/haunting/ceiling.jpg) | ![穿过西廊外墙](docs/haunting/phase.jpg) |

| 湿发缠身 | 身后影 | 手电光缘 |
| --- | --- | --- |
| ![发缚](docs/haunting/hair.jpg) | ![回头后看到白裙](docs/haunting/behind.jpg) | ![手电旁的短暂鬼影](docs/haunting/edge.jpg) |

## 通用操作与经典玩法

主菜单用鼠标或 ↑ / ↓、W / S 选择玩法和身份，Enter 确认，Esc 退回上一层。右上角可以静音和切换全屏。左下角有[操作说明](docs/screenshots/help.png)和体验设置，可改音量、亮度、鼠标灵敏度、画质、晃动、闪烁和结伴探索。浏览器暂时拒绝锁定鼠标时，点击画面重试，或拖动鼠标、使用方向键。

| 两种身份通用 | 按键 |
| --- | --- |
| 移动、疾行 | WASD，按住 Shift 加速 |
| 环顾 | 鼠标或方向键 |
| 查看路线、位置和朝向 | 按住 Tab，松开收起 |
| 开关地面粉笔箭头 | M |
| 结束当前局、返回主菜单 | Esc |

### 扮演鬼怪（经典与对抗局）

| 操作 | 按键 |
| --- | --- |
| 沿视线穿墙或穿过门板 | X，冷却 5.5 秒 |
| 贴墙、倒挂、落地 | 靠近墙按 C，再按 C 上天花板，第三次按 C 下来 |
| 贴墙爬行 | W 向上，到顶自动翻身，S 向下，A / D 沿墙横移 |
| 倒挂移动 | WASD，镜头颠倒后鼠标仍按屏幕方向转动 |
| 近身出击、跳出、俯袭、破纸 | 空格或左键 |
| 发缚、纸人伪装或喉鸣 | R |
| 切换跟踪的游客、恢复自动跟踪 | Z |
| 藏入旧木柜、通风口或纸扎人，或安静离开 | E |
| 移形到其他藏身点，优先选择路线前方 | Q |
| 靠近并启动身边机关 | E |
| 远程启动机关 | 1 镜中影、2 雪花电视、3 闪烁灯管、4 监控机 |
| 制造声音 | 5 敲墙、6 低语、7 假脚步、8 湿发滴水 |
| 切换当前声音、再次发声 | B 切换，右键或 T 发声 |
| 在游客身后留影、在手电光缘现身 | G、V，冷却分别为 8 秒、6 秒 |
| 切换附近附身目标 | 朝向物件，或用滚轮、[ 和 ] 循环选择 |
| 进入附身、回本体 | F |

**穿墙**沿水平方向搜索最远 16 米，先检查落点是否能接回路线，再用约 0.94 秒穿过去。视线前方空旷时会短距离疾移。外墙后没有安全落点会提示换方向，不消耗冷却。天花板上可以越过家具，落地时优先找脚下附近的安全空位。

**藏身**时可以[透过柜门缝](docs/screenshots/hidden.png)等「出击时机」，也可以制造声音。每件机关单独复位。镜子和电视影响附近的人，灯管影响所在房间，监控机会接通[画中画](docs/screenshots/monitor.png)。右上角列出远程机关和四种声音的冷却。

### 附身后

一般物件需要在 6.35 米内并且中间没有墙或关闭的门。滚轮切换时会提示房间、物件、方位和距离，上下左右按镜头当前朝向判断。本体会留在原地，左上角显示当前附身对象、房间和状态。按住 Tab 可以找到本体的空心圆标记。

| 对象 | 空格 / 左键 | E | R |
| --- | --- | --- | --- |
| 纸扎人、吊线娃娃 | 猛然转头 | 发出纸响 | — |
| 房间之间的推拉门 | 摔门 | 开门、解除锁定 | 锁门约 3.15 秒 |
| 房灯、灯笼、闪烁灯管 | 整间熄灯，最多 6 秒，再按亮灯 | 闪烁约 3.6 秒 | — |
| 雪花电视 | 播放诅咒录像带 | — | — |
| 立镜 | 镜中显出所选鬼怪 | — | — |

娃娃和纸扎人用 WASD 移动、鼠标转向。镜头在身后跟随，空间太窄时会切到眼睛位置。按 F 离开，物件回到图纸原位。固定物件有各自的观察机位，附身时也能用鼠标环顾。入口和出口不可上锁，有人正过门时门扇会让开。

| [吊线娃娃](docs/haunting/puppet.jpg) | [附身纸人](docs/haunting/doll.jpg) | [推拉门](docs/haunting/door.jpg) |
| --- | --- | --- |
| ![转头的娃娃](docs/haunting/puppet.jpg) | ![纸人朝身后看](docs/haunting/doll.jpg) | ![门闩落锁](docs/haunting/door.jpg) |

| 西廊断电 | 四〇七室录像 | 镜中现身 |
| --- | --- | --- |
| ![关掉一间房的灯](docs/haunting/lights-out.jpg) | ![雪花电视的诅咒录像](docs/haunting/tv.jpg) | ![立镜里出现长发女鬼](docs/haunting/projector.jpg) |

### 扮演游客（经典）

![游客举着录像手机站在西廊](docs/screenshots/visitor.png)

沿粉笔箭头走，靠近木框推拉门时它会自动滑开。听到柜门里的异响，停下脚步，照向格栅后的眼睛或刚转过头的纸扎人。准星外圈走满时完成扫描，提前发现鬼影能阻止当次伏击。

| 操作 | 按键 |
| --- | --- |
| 开关手机手电 | F 或左键 |
| 打开手电并聚光，加快扫描 | 按住鼠标右键 |
| 结伴时呼喊同伴 | R，冷却 5.2 秒 |
| 在出口前开门离场 | 出现提示后按 E |

默认独自进楼。在主菜单的「体验设置」开启**游客结伴探索**，玩家代替陈远从入口出发，阿宁、小路按老板图纸上的人数和起点加入。同伴有时会离队查看声响，受惊后也会躲起来。按 **R** 呼喊，他们会沿可走的路赶来。按住 Tab 查看同伴的彩色圆点。抵达出口后随时可以按 E。

![和阿宁、小路结伴探索，呼喊后阿宁转身看向镜头](docs/haunting/company.jpg)

鬼会沿空地游荡，也会附身娃娃、摔门、切断房灯，用墙上的敲击、耳边的低语和身后的脚步诱你回头。短暂的光缘鬼影需要打开手电才能看到。门受干扰时等片刻便会开启。

鬼会根据你的视线调整下一次藏身的位置。一直防着左侧，它更可能从右侧出现。遭遇时后退、快速转头会影响下次攻势，镇定前行则更容易遇到突进。

三种鬼也会主动使用自己的本领。长发女鬼的湿发会伸到镜头两边。纸扎人会[先装成普通道具](docs/haunting/visitor-decoy.jpg)，随后歪头走近。听到爬行鬼喉鸣时，记得往天花板上看。这些遭遇不会锁住游客的视角或脚步。

| 湿发伸入镜头 | 纸人走出队列 | 爬行鬼倒挂靠近 |
| --- | --- | --- |
| ![游客视角的发缚](docs/haunting/visitor-longhair.jpg) | ![纸人现身](docs/haunting/visitor-paper.jpg) | ![天花板上的爬行鬼](docs/haunting/visitor-crawler.jpg) |

[游览地图](docs/screenshots/map.png) · [西廊伏击画面（含近距离鬼影）](docs/screenshots/ambush.png)

## 老板模式

![道具库、游客路线和纸质平面图](docs/screenshots/editor.png)

点图纸上方的**角色**选择试玩和游客模式中的鬼怪，设置两人或三人同行。陈远从入口出发。阿宁和小路可以跟随陈远入场，也可点「在图上放置」后点击空地，或直接在图纸上拖动他们的彩色圆点。「一起入场」清除自定起点。人数、鬼种和起点都支持撤销、重做和存档。

1. 点道具缩略图，再点图纸空地放置。暗红、墨绿、赭色分别代表藏身点、机关、陈设。选中物件的小三角表示朝向。
2. 用「选择移动」拖动物件或路点。按 R 顺时针旋转 90°，Delete 或退格删除，右键取消放置。
3. 选「绘制路线」后单击添加路点，第一点插入最近的一段路线，后续按点击顺序续画。也可以点已有路点从那里续画、右键移除，或清空路点后重画。入口和出口固定，红色虚线表示自动避障后的路线。若堵住通道，按提示移开障碍后再保存或试玩。
4. 点「保存布局」或按 Ctrl + S 写入浏览器，「读取布局」恢复已保存的版本。「恢复默认」可以撤销，只有再次保存才会覆盖旧存档。
5. 点「试玩布局」选择鬼怪或游客。草稿无需保存就能试玩，完成后可以返回编辑。Esc 直接回主菜单，本次页面中的草稿仍在。

滚轮缩放，中键拖动平移，点缩放百分比复位。Ctrl + Z 撤销，Ctrl + Y 或 Ctrl + Shift + Z 重做。V 切到选择工具，B 切到路线工具。

### 12 种可放置物件

| 存档标识 | 原名称 | 本版名称 | 用途 |
| --- | --- | --- | --- |
| `locker` | 封存柜 | 旧木柜 | 贴着黄符的木柜，透过柜门缝观察 |
| `vent` | 通风口 | 通风口 | 低处藏身，锈蚀的百叶盖能掀开 |
| `doll` | 寄身假人 | 纸扎人 | E 藏入，F 附身移动，头部能转动 |
| `projector` | 全息投影 | 镜中影 | 木框立镜里出现所选鬼怪，使附近游客尖叫 |
| `tv` | 故障电视 | 雪花电视 | CRT 夹杂人影，吸引游客驻足 |
| `strobe` | 频闪警灯 | 闪烁灯管 | 房间闪烁，可附身控制整间照明 |
| `scanner` | 幻视滤镜 | 监控机 | 三脚架摄像机接通[监控画中画](docs/screenshots/monitor.png)，让游客僵住 |
| `cart` | 转运床 | 转运床 | 旧铁架病床，影响通行 |
| `altar` | 回魂祭台 | 供桌香炉 | 牌位、香炉、供果与红烛 |
| `well` | 新增 | 封井 | 井绳、石砌井沿、黄符和木桶 |
| `umbrella` | 新增 | 油纸伞 | 倒在地上的旧红伞 |
| `desk` | 新增 | 旧课桌 | 木课桌、书本和铅笔 |

布局仍存于 `localStorage` 的 `cyber-haunted-house.layout.v1`，数据版本仍为 1。首版九种物件保留标识、朝向定义和碰撞尺寸。读取有效存档时保留原物件及路点，不会自动插入三种新陈设。损坏数据、未知物件或不可通行路线会回退到默认布局，读取本身不会覆盖原值。

图纸可选字段为 `ghostType`（`longhair`、`paper` 或 `crawler`）、`guestCount`（2 或 3）和 `spawns`（阿宁、小路的 `{x,z}` 起点数组，`null` 表示自动安排）。旧图纸默认长发女鬼、三人从入口出发。

## 状态、指令和画面

[游戏入口](src/game.js)和[规则目录](src/modes/)可直接在 Node 中运行。在浏览器或未来的服务器上，给相同布局、身份、种子和相同逻辑步的指令，得到相同的玩法进度、AI 选择、计时和胜负。可在项目根目录试一段无画面的游戏。

```bash
node --input-type=module <<'NODE'
import { createGame, update } from './src/game.js'
import { defaultLayout } from './src/level.js'
const state = createGame({ mode: 'ritual', role: 'ghost', seed: 407, layout: defaultLayout() })
const commands = ['Digit5', 'Digit1'].map(code => ({ type: 'tap', code }))
update(state, commands, 0)
for (let i = 0; i < 150; i++) update(state, [], 1 / 30)
console.log(state.round.puzzle.memories, state.round.items[0].holder)
NODE
```

- `createGame` 建立一个独立的 `Session`，`update(state, commands, dt)` **就地更新并返回同一对象**。`dt` 以秒计，累积到 **1/60 秒**推进一个逻辑步。`dt = 0` 只处理指令，适合两次绘制之间的输入。负数和非有限数会抛出 `RangeError`，结束后的局内输入不再生效。按住、松开、单击分别用 `{type:'down'|'up'|'tap', code}`，`code` 用 `KeyW`、`Digit1`、`Mouse0` 等。转头用 `{type:'look', dx, dy}`，传入按灵敏度换算的弧度增量。`{type:'clear'}` 清空按键和聚光。
- [Session](src/simulation.js) 保存位置、姿势、鬼怪、房间、行动冷却和按键状态。`round` 保存当局阶段、角色目标和结算，经典模式为 `null`。[模式分发](src/modes/index.js) 调用 `ritual.js`、`photo.js`、`mischief.js`。`party.js` 负责分工、救助和目标路径，`frights.js` 管受惊与恢复，`spirit.js` 管 AI 鬼的选位。经典玩法与新玩法复用 [A* 与路线](src/navigation.js)、移动、游客避让、附身、声音和显形。图纸验证和本机存储在 [route.js](src/route.js)。
- [浏览器入口](src/main.js) 把键鼠变成指令，把 RAF 间隔交给规则，消费并清空 `state.outbox` 中的声音事件。规则不读取 DOM、Three.js、实际时间或浏览器存储。菜单、HUD、镜头、模型和 Web Audio 留在浏览器，渲染只读游戏状态。自动画质可以改绘制分辨率和倒影更新频率，不改变逻辑步长。
- [集锦事件](src/modes/moments.js) 是带时间和人物编号的普通数据。渲染层的 [短片缓冲](src/render/reel.js) 另存约每秒 15 份姿势、门扇、道具和光照采样，保留事件前约 0.6 秒、后约 1.7 秒。结算才用三维场景重新取景，生成 480 × 270 缩略图和可拖动的无声片段。游玩时不会为集锦逐帧读回显存。离开结算会释放本局片段。
- 这一版只接了本地指令。`Session` 内含寻路对象、集合和随机数生成器，不能整份当作网络消息。以后联机时还需要为指令分配玩家和步号，设计权威同步、快照传输和断线处理。

## 模型与渲染

`blender/` 下的 bpy 脚本创建 42 个模型，导出到 `public/models/`。下表省略扩展名 `.glb`。

| 脚本 | 模型 |
| --- | --- |
| `architecture.py` | 水磨石地砖 `floor`、霉斑墙裙 `wall`、天花板 `ceiling`、转角柱 `corner`、过厅门框 `doorframe`、木框推拉门 `door`、日光吊灯 `lamp`、壁灯管 `tube`、旧电线 `cables`、公寓木牌 `sign`、铁栅窗 `window`、住户门 `apartment`、告示板 `notice` |
| `props.py` | 旧木柜 `locker`、通风口 `vent`、镜中影 `projector`、雪花电视 `tv`、闪烁灯管 `strobe`、监控机 `scanner` |
| `people.py` | 陈远 `visitor`、阿宁 `friend`、小路 `companion`、道具纸人 `doll` |
| `ghost.py` | 长发女鬼的手 `claw`，也提供白裙住户的身体造型 |
| `residents.py` | 长发女鬼 `ghost`、纸扎人 `paper`、爬行鬼 `crawler`、纸手 `paper_hand`、缠布鬼手 `crawler_hand` |
| `phone.py` | 录像手机 `phone`、握持手 `grip` |
| `setpieces.py` | 转运床 `cart`、供桌香炉 `altar`、封井 `well`、油纸伞 `umbrella`、旧课桌 `desk` |
| `venue.py` | 吊线娃娃 `puppet`、监视屏 `monitor`、白灯笼 `lantern`、红绳黄符 `prayers`、排风扇 `exhaust`、楼梯间 `passage` |

![42 件模型的 Cycles 预览拼图](blender/previews/contact_sheet.png)

每件模型都有一张 [720 × 720 的 Cycles CPU 预览](blender/previews/)。`forge.py` 和 `details.py` 提供几何、材质与老物件细节。GLB 保留基础色、关节及 UV，游戏和预览共享 `public/art/surfaces.webp` 里的墙皮、水痕、木纹、衣料和纸张纹理。单独打开 GLB 时看不到完整的做旧效果。菜单的 407 室封面由 `cover.py` 用同一套人物和布景渲染，标题笔画和网页图标由 `tools/wordmark.py` 绘制。

三个鬼怪本体都带 Blender 动画片段，分别是 `ghostLoop`、`paperLoop` 和 `crawlerLoop`。游戏按时间采样关节，并叠加突袭时的伸手、张口和贴地支撑动作。三名游客的四肢、表情和手机用各自的关节矩阵驱动，每人主体合并为一次绘制。

每个游客持有独立的路线进度和短期目标。0.25 米间距的 A* 网格按肩宽预留空间，对角行走禁止切墙角，路径按视线简化。偏离路线后重算到下一路点的路径，局部避让、分道和错身处理同伴，动态门板单独检测。朋友看不见彼此时会走散、呼喊并追赶。场上能同时出现循声查看、原地僵住、回跑和躲在柜后的不同反应。

Three.js 按布局预计算四层光照、遮挡和窗格投影，用房间、门扇与视野剔除减少绘制，按距离调整网格精度。湿地反射使用低分辨率缓存，监控和镜中影各自使用小尺寸画面。录像颗粒、干扰、监控小窗与暗角在一次全屏处理中合成。手机屏直接取样本帧场景。

### 重新生成美术资源

本机使用 Blender 5.3.1、Python 3、NumPy、Pillow、FFmpeg 和 Noto Serif CJK 字体。脚本中的字体文件是 `/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc`。重做标题还需要 fontTools、Chrome 和项目依赖。从项目根目录执行下列命令，会覆盖对应的生成文件。`BLENDER_THREADS` 可以设置 Blender 的线程数，默认为 6。

```bash
# 只生成旧木柜和单件预览
blender -b --python blender/props.py -- locker

# 重新生成鬼怪、第一人称手部、动作、游客和选角照片
blender -b --python blender/ghost.py
blender -b --python blender/residents.py
blender -b --python blender/people.py
bash tools/portraits.sh

# 从已有的单件预览重新拼图
python3 tools/contact_sheet.py

# 完整重建共享纹理、模型、预览、12 张缩略图和拼图
npm run models

# 同时重建标题字、网页图标和 2560 × 1440 封面
npm run models -- --cover
```

## 测试与本机录制

```bash
npm run build
npm test
npm run test:browser
npm run screenshots
npm run stills
```

- `npm test` 检查寻路、门和碰撞、旧存档、角色行为与结局。还会读取 GLB 检查 UV、关节、爬行时的支撑姿势和配套预览，并校验光照、音频采样与录像时间码。
- `npm run test:browser` 启动临时开发服务器，先用键鼠事件跑完六条新路线并拖动集锦回放，再测试编辑、保存、读取、两种身份的自绘路线和默认路线通关。另测原版存档和损坏存档的回退，用 Chrome 的离线音频上下文核对声像、静音、恢复与淡出。新玩法截图默认在 `/tmp/house-party/`，经典流程截图在 `/tmp/house-edit-*.png` 和 `/tmp/house-run-*.png`。本机用 SwiftShader 跑完整套约需 11 分钟，新玩法每 10 秒局内时间打印一次进度。
- `node tests/navigation.mjs 1000` 额外跑 1,000 组有不同家具、起点、临时锁门与惊吓的图纸。每帧检查墙、道具、移动门板的碰撞，验证整队能离场。省略数量默认 100 组，也可用 `node tests/navigation.mjs 1 143` 单独复现种子 143。`node tests/navigation.mjs 200 0 friends` 会把玩家放在出口，检查走散的同伴能否在 50 秒内循声汇合。
- `node tests/party-navigation.mjs 100` 额外跑 100 张自绘图纸 × 六种玩法身份。它按种子改变家具、起点和鬼种，检查每帧的游客位置与胜负。超度由脚本指路或找物，对抗局分别检查游客玩家能完成目标，以及鬼玩家不干扰时 AI 游客能完成目标。用 `node tests/party-navigation.mjs 1 54` 可以复现第 54 号布局。
- `node tools/run-browser.mjs haunt` 可单独运行三种鬼的逐帧玩法测试，覆盖穿墙、倒挂、六类附身、声音、鬼影、选择游客、结伴探索和游客视角下的三种招式。默认截图在 `/tmp/house-haunting/`，用 `HAUNTING_SHOTS=docs/haunting node tools/run-browser.mjs haunt` 更新 [21 张实机画面](docs/haunting/)。
- `npm run screenshots` 重新构建并在本机预览生产包，检查本地请求、全部模型、鼠标锁定、设置、帮助、Esc、控制台、画面亮度以及调试入口是否已移除。输出 20 张 1440 × 900 截图，含六种新身份。生产版还会仅靠界面提示和键鼠跑完鬼方超度，打开结算集锦。
- `npm run stills` 在开发环境用指定机位重拍 [10 张场景与角色细节](docs/stills/)。`node tools/run-browser.mjs menu` 检查多种窗口比例，`node tools/run-browser.mjs bench` 测量固定场景的绘制耗时。
- `node tools/run-browser.mjs motion` 用 1280 × 720 窗口、自动画质、默认图纸和种子 407，分别测试扮鬼往返、连续用技能、结伴当游客。三组都保留 HUD 和三位游客，按浏览器实际帧间隔报告平均帧率、中位帧率和第 90 百分位帧耗时。加 `--party` 切到三种新玩法的六个身份，使用真实帧间隔、移动和技能。对照性能时建议单独运行。
- 浏览器测试使用隔离的临时配置，不影响日常存档。默认 Chrome 路径为 `/usr/bin/google-chrome`，可用 `CHROME` 指向其他本机安装。无头 Chrome 已启用 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`。

嵌套路径可以完全在本机验证。下例先核对子路径开发版及生产包，再恢复并检查根路径构建。生产包截图放入临时目录，两轮生产包检查都拒绝加载站点目录外的资源，也会检查控制台、图标和封面预加载路径。

```bash
TEST_BASE=/cyber-haunted-house/ npm run test:browser
npm run build -- --base=/cyber-haunted-house/
TEST_BASE=/cyber-haunted-house/ SCREENSHOTS=/tmp/house-subpath node tests/release.mjs
npm run build
SCREENSHOTS=/tmp/house-root node tests/release.mjs
```

### 用普通键鼠跑完六条路线

```bash
# 启动临时本机开发服务器并跑三种玩法的两种身份
npm run test:party

# 只录指定身份，结果图放到指定的本机目录
PARTY_ONLY=ritual-visitor,photo-ghost PARTY_SHOTS=/tmp/house-demo npm run test:party

# 不缩短对抗局的鬼方时间，使用主动换位、偷藏和干扰策略
PARTY_ONLY=photo-ghost,mischief-ghost npm run test:party -- --full

# 已有开发服务器时直接复用
GAME_URL=http://127.0.0.1:5173/ node tests/party.mjs
```

[tests/party.mjs](tests/party.mjs) 用 Playwright 依次点 `#mode-ritual`、`#mode-photo` 或 `#mode-mischief`，再点 `#join-visitor` 或 `#join-ghost`。鬼方还点 `#ghost-longhair`、`#ghost-paper` 或 `#ghost-crawler`。等待 `__house.view === 'playing'` 和鼠标锁定后，每次放行一个游戏 RAF。测试可以连续放行多帧，**每帧仍精确推进两个 1/60 秒逻辑步**。脚本只读快照，按键、点击、鼠标移动都走游戏的正常输入处理。它还会核对结算文字、缩略图尺寸、拖动后的画面变化与重新开局。输出默认放在 `/tmp/house-party/`。加 `--preview` 可只检查开局。`PARTY_ONLY` 以逗号分隔，使用下表的完整名称。

| 脚本名称 | 走到结算的方法 |
| --- | --- |
| `ritual-visitor` | 等两条暗号被确认，沿 `objective.path` 转向、走近按 E。到供桌按 `signal.mark` 提示逐件供奉。 |
| `ritual-ghost` | 先故意敲错房间，再按 `clue.keys` 纠正。每一步等 AI 走到物品，供奉时等 `puzzle.offerings` 增长。 |
| `photo-visitor` | 沿可疑声响找藏身点，转向现身的鬼，`photo.inFrame` 且快门就绪时点击左键。定身结束后再找。 |
| `photo-ghost` | 纸扎人按 E 藏入柜子，约 2.7 秒后空格跳出，等倒计时。`--full` 会看对焦和暴露程度，用 E 和 Q 反复换位。 |
| `mischief-visitor` | 沿目标路径取物，丢了就折返。达到收集数后走到东廊出口按 E。 |
| `mischief-ghost` | 爬行鬼按 H 拿走钥匙，换位置再按 H 藏起，按 7 放假脚步，空格吓人。`--full` 会追踪物品，反复移形偷藏并用鬼影干扰。 |

[tests/party-input.mjs](tests/party-input.mjs) 的 `playParty` 和 `ghostPlay` 给出逐帧决策示例。默认仅把拍鬼、捣蛋的**鬼方**测试缩短到 10 秒。开发版可用 `?seed=407&step=30&duration=10` 自定秒数，`duration` 对两个身份都有效，取值须 ≥ 5 且小于该玩法默认时长。超度无时限。生产构建忽略这三个参数。等待 `__house.view === 'finished'` 再读取结果，返回主菜单后快照清空。

在默认图纸、种子 407 下，`--full` 的一轮实测中，纸扎人撑到 90 秒时[只被拍到一次](docs/party/photo-ghost-end.jpg)。爬行鬼在 85 秒内偷藏 5 次，放出 8 次假脚步。游客一度集齐五件，随后又丢了两件，[结算仍有三件在手](docs/party/mischief-ghost-end.jpg)。这些结果由键鼠输入产生，切换图纸、鬼种或出手时间后会变化。

### 开发模式逐帧录制

开发服务器地址后加 `?seed=407&step=30` 即可固定剧情随机种子和步长。种子和步长可以分别设置。`step=30` 让游玩阶段的每次 `requestAnimationFrame` 推进 1/30 秒，物理仍分成小步，初次载入时会先画一张时间为 0 的首帧。它不限制刷新率，也不自动保存视频。软件渲染时实际耗时可能更长。若只要六条通关路线的关键帧，运行 `npm run test:party` 即可。录制器应按每帧输入驱动 RAF，以 `view === 'playing'` 为开始条件，按 `frame` 去重。相同种子、布局、身份和逐帧输入可复现游戏逻辑，菜单灰尘、真实音频时钟和设备画质不在复现范围内。

开发模式可读 `window.__house`，每次访问都返回独立、递归冻结的普通数据。没有 setter、输入方法、Session 或 Three.js 引用。生产构建移除入口。尚无游戏实例时只返回 `{view}`。坐标单位为米，+Z 向图纸下方，角度为弧度，计时用秒，`camera.fov` 用度。

| 读取内容 | 字段 |
| --- | --- |
| 视图、局内时间、模式、路线 | `view`、`frame`、`time`、`seed`、`mode`、`withFriends`、`progress`、`length`、`layout`、`route` |
| 本体和最终取景 | `player`、`camera` 都含 `x/y/z`、`yaw/pitch/roll`，后者另有 `fov/aspect`。穿墙时镜头会遮住楼外空白，附身时镜头跟随物件 |
| 鬼的身份、姿势和动作 | `ghostType`、`ghost`。后者包含 `type/model/appearance`、位置朝向、`pose`、`surface`、`onWall/onCeiling/wallHeight`、`phasing`、`phase`（起终点、是否穿障碍、经过时间和持续时间）、`hidden/disguised/strike/hair/frenzy/moving/visible`。`visible` 在新玩法中表示鬼已现身，在经典玩法中表示三维鬼怪模型已启用，是否处于画面内还取决于机位和遮挡。经典游客模式里，AI 鬼暂时不在场时 `pose` 为 `absent`，坐标为 `null`。纸人伪装时 `appearance` 为 `doll`，`hair.id` 为 0 时表示湿发正袭向玩家 |
| 跟踪 | `trackedId` 为 Z 选中的游客编号，自动时为 `null`。`subjectId` 是当前追踪的人，`visitors[].departing` 表示正在离场上楼 |
| 附身、观察和藏身 | `possession`（对象标识、类型、位置、房间、动作、镜头 `view`、`mobile`、`firstPerson`、`age`、`pulse` 等）、`target`、`targets`、`hidden`、`canHide` |
| 每位游客 | `visitors[]`、兼容字段 `visitor`（第一人）。含姓名、位置、朝向、路线距离 `d`、动作 `state`、恐惧 `fear`、状态 `mood`、心率 `heart`。AI 同伴另有 `reaction`、`hiding`、`separated`、`calling`、`investigating`、`retreating`、`frozen`、`fooled`、`goal`、`immune` 等。游客模式第一项是玩家（`id: 0`），开启结伴探索时，后面依次为同伴 |
| 声音、幻影、冷却 | `selectedSound`、`sound`、`speech`、`apparition`（`kind/guest/visible/seen` 等）、`cooldowns`（`phase/special/edge/behind/knock/whisper/footsteps/drips/warp/scare/host/traps/call`） |
| 房间、追逐与结局 | `doors`、`gateStates`、`rooms`、`props`、`lamp`、`focus`、`heart`、`fear`、`hunter`、`ambush`、`scan`、`scanAmount`、`guidance`、`notice`、`moving`、`nearExit`、`ending` |

录制脚本可参考 [tests/haunting.mjs](tests/haunting.mjs)。它只替换游玩循环排队的 RAF，用键鼠事件控制角色，用冻结快照核对结果。以默认图纸、种子 407、每秒 30 帧为例，可以直接复现这些镜头。

| 机位 | 输入和取帧 |
| --- | --- |
| 爬行鬼倒挂 | 进入游玩后推进 3 帧，按 C 后推进 17 帧。按住 W 18 帧，松开后再等 16 帧。检查 `ghost.onCeiling` 与 `camera.roll`，再按 R 喉鸣 |
| 身后影现身 | 长发女鬼进入游玩后保持不动，累计推进 148 帧后按 G。观察 `apparition.visible` 从假变真，`apparition.guest` 对应被选中的游客编号 |
| 游客被湿发缠上 | 独自进入西廊，保持初始朝向。约 4 秒时检查 `ghost.hair?.id === 0`，第 139 个步长可以看到两侧的发丝 |

### 第四版的只读字段

共用字段保留。`mode` 对三个新玩法取 `ritual`、`photo`、`mischief`，经典玩法保留旧的 `ghost` 或 `visitor`。若要分开判断，固定读 `gameMode`（含 `classic`）和 `role`（`ghost` / `visitor`）。不适用的模式数据为 `null` 或空数组。

| 字段 | 含义 |
| --- | --- |
| `view`、`phase`、`ticks`、`duration`、`remaining` | 超度从 `seek` 经 `offer`、`ceremony` 到 `result`。拍鬼有 `hide`、`search`、`exposed`、`frozen`，捣蛋有 `collect`、`escape`，都以 `result` 结束。`ticks` 是 60 Hz 步数。超度的时长和剩余时间为 `null`。`view` 在结束淡出后转为 `finished` |
| `puzzle`、`clue`、`signal` | `step/total` 是三件遗物加归灯共四站，`accepted/waiting/mistakes` 表示已听懂、等纠正和错误次数。另有 `offerings/memories/ceremony`。`clue` 给出 `room/itemId/name/knocks/mark/keys`，`signal` 记录实际发送的 `knocks/heard/room/mark/symbol/meaning/itemId/sentAt/source`，`heard` 是已经响过的次数 |
| `objective`、`items[]`、`collected`、`collectionGoal` | `objective` 含目标坐标、`id/name/path/distance`。`path` 从最近一次规划的位置起步，`clear` 表示目标与观察点之间没有阻挡拾取的家具或门板。物品含 `id/name/x/z/room/hidden/protectedUntil/holder`。持有者 `null` 表示在地面，数字是游客编号（玩家为 0），`ghost` 表示偷走，`altar` 表示已供奉。收集目标不含归灯 |
| `photo`、`ghost` | `photo.count/target/shots` 记录张数、目标和每次摄影者、时间与坐标。`visible/inFrame/scan/aim/heat/focused` 描述暴露、入框、照射和 AI 对焦。`freeze/shield/exposed/shutter/flash` 是剩余秒数。`ghost.frozen/freezeLeft/exposed` 便于按鬼的状态取帧 |
| `trick` | `carry/cooldown` 为持物、冷却剩余秒数。`steals/stashes/locks/outages/lures` 是偷取、藏匿、锁门、停电和假脚步次数。`action/lastStash` 记录最近的动作和藏点 |
| `visitors[]`、`visitor`、`rescues` | 每人增加 `fainted/faintLeft/recovery/cry/immune/helped/aiding/aim`，可读吓晕、起身、惊叫、保护、救人和对焦状态。`rescues` 是全队拍醒次数 |
| `result`、`highlights[]` | 胜负决定后 `result` 含 `winner`（`all/ghost/visitor`）、`won`（玩家是否获胜）、`reason` 和 `time`。集锦事件含 `id/time/visitorId/name/room/position/kind/reason/line/weight`。只读接口不包含网格、像素或控制函数 |

## 已知限制

- 新玩法仅支持本机玩家和 AI。AI 使用房间、线索和当前目标做决定，不能理解自由文字或语音。初次寻找遗物与供桌顺序固定，重复游玩时可换身份、图纸或鬼种。
- 集锦是本局姿势采样的无声三维回放，使用另选的机位。开局瞬间和结束前的片段可能较短。遮挡、手电、发丝、镜中图像与原第一人称画面可能不同。没有整局视频、声音回放或跨局保存。
- 极端自绘布局中，AI 可能在门边短暂停步。任务物品会寻找可达空位，缺少对应的镜子或电视时，仍可读顶部信号、地图与物品标记。新玩法临时物品不写入老板存档。
- 面向桌面键鼠，需要 WebGL 2。菜单和图纸可适应窄窗口，游戏未提供完整触屏或手柄操作。
- 软件渲染在过门、近距离伏击、频繁切换视角时可能掉帧。「自动调节」会在慢设备上降低移动中的分辨率、暂停地面倒影，静止后提高清晰度。也可以手动选「性能优先」。本机 SwiftShader 在 1280 × 720、自动画质下用 `node tools/run-browser.mjs motion --party` 测得六组中位帧率约 30 FPS。捣蛋鬼方这组波动较大，平均 21.2 FPS，第 90 百分位帧耗时 83.3 毫秒。实测用真实帧间隔，设备、窗口和镜头内容都会影响结果。
- 立镜展示带少量视差的 407 室鬼影，无法像真实平面镜一样反射任意布局。立镜和电视共享一组鬼影画面。监控拍到的是当前三维场景，为控制开销会降低刷新频率。人物采用关节动画，在贴得很近或物件密集的自定义布局里，衣摆、头发和家具可能短暂穿插。
- 图纸固定墙体、门和出入口，每份布局最多 72 件物件、48 个中间路点。路线折返、交叉时粉笔箭头可能重叠，可按住 Tab 对照全图。
- 每个浏览器源保留一份布局。换主机名、端口或浏览器配置后，存档彼此独立。禁用浏览器存储会影响保存，清除站点数据会删除存档。
- 结伴探索时一直疾跑可能把朋友甩在身后，可在安全处停步、呼喊。人群在极窄通道长时间互等后会尝试挤过同伴，肩膀可能短暂重叠。呼喊由合成音和中文字幕表示。
- 娃娃和纸人附身期间可以移动，解除附身后复位。寻路网格保留原道具占地，游客会尝试避开移动的物件。为控制软件渲染开销，主要动态光束跟随当前关注的游客。
- 穿墙需要可通行的落点。贴墙横移限于连续墙面，转角处可先倒挂再换边。推拉门、房间电路和吊线娃娃的布置随建筑固定。
