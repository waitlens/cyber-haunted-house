# 赛博鬼屋模拟器 · 七号场馆

一款本机运行的中文第一人称 3D 游戏。你可以在「回魂夜」里扮鬼接待一位游客，拿着手机亲自走完全程，或在老板模式里改造场馆。默认路线约 80 米，途经入场廊、人偶间、试映厅、回魂堂、归途和离场廊。

![开始菜单](docs/screenshots/menu.png)

> 含近距离鬼脸、突发音效和灯光闪烁。可以在主菜单关闭音效，或在「体验设置」中开启「减弱闪烁」、关闭「镜头晃动」，再开始游玩。

## 本地启动

推荐 Node.js 22.12 以上版本和支持 WebGL 2 的桌面版 Chrome。项目已附带模型、封面和道具缩略图，运行游戏无需安装 Blender。

```bash
npm ci
npm run dev
```

打开终端显示的本机地址，通常为 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。已有 `node_modules` 时可以直接运行 `npm run dev`。请通过本地服务器打开，直接双击 HTML 会影响模块和模型的加载。

```bash
npm run build
npm run preview
```

以上命令构建到 `dist/` 并在本机预览。启动和预览都绑定到 `127.0.0.1`。游戏运行时从本机加载资源，音效由 Web Audio 实时合成，没有联网服务、账号或计分系统。

## 开始一局

点击主菜单的身份卡片。也可以按 ↑ / ↓ 或 W / S 选择，再按 Enter 确认。右上角可切换音效和全屏，左下角有分角色操作说明与亮度、灵敏度、音量和画质设置。

| 通用操作 | 按键 |
| --- | --- |
| 移动、疾行 | W A S D，按住 Shift 加速 |
| 环顾 | 移动鼠标，也可用方向键 |
| 查看位置、朝向和路线 | 按住 Tab，松开收起 |
| 开关地面引导箭头 | M |
| 返回主菜单 | Esc，当前局结束 |

进入游戏后浏览器会请求锁定鼠标。若提示尚未锁定，点击游戏画面重试。暂时无法锁定时可以拖动鼠标转向，左键功能有对应的键盘操作。

### 扮演鬼怪

![鬼怪视角](docs/screenshots/ghost.png)

开局旁边就是封存柜（[查看柜内视角](docs/screenshots/hidden.png)）。按 **E** 藏进去，观察游客上方的距离，等「出击时机」出现时按 **空格**。游客逃跑后按 **Q** 抢先到下一个藏身点，继续设伏。

| 操作 | 按键 |
| --- | --- |
| 进入封存柜、通风口或寄身假人，藏身时安静离开 | E |
| 跳出惊吓、在外面突袭 | 左键或空格 |
| 移形到其他藏身点，优先选择游客前方的位置 | Q |
| 启动身旁的机关 | 靠近并面向机关，按 E |
| 遥控离游客最近的同类机关 | 1 全息投影、2 故障电视、3 频闪警灯、4 幻视滤镜 |

机关各自复位。投影和电视在游客靠近时起作用，警灯和滤镜覆盖全场。游客可能被电视吸引、尖叫、僵住或加速逃跑。受到惊吓后会有短暂的恢复时间。游客沿设计路线走出最后一道门，这一局自动结束。

### 扮演游客

![游客视角](docs/screenshots/visitor.png)

跟随地面青色箭头，途中的闸门靠近后会自动开启。留心左右两侧的异响、格栅后的眼睛和会转头的假人。听到动静时可以停下来，持续用手电照向可疑位置，等准星外圈走满。发现藏着的鬼能阻止当次伏击。

| 操作 | 按键 |
| --- | --- |
| 开关手机手电 | F 或左键 |
| 打开手电并聚光，加快扫描 | 按住鼠标右键 |
| 在「出口」闸门前开门离场 | 出现提示后按 E |

鬼会根据你相对路线的注视方向选择藏身侧。持续留意左侧时，它会优先尝试右侧。遭遇后快速转头、后退会影响下一次攻势，镇定前行则更容易遇到快速突进。手机上的心率只表示当前紧张程度。走出出口即可完成体验。

[游玩时的场馆地图](docs/screenshots/map.png) · [近距离伏击画面（含鬼脸）](docs/screenshots/ambush.png)

## 老板模式

![老板模式](docs/screenshots/editor.png)

1. 从左侧道具库选择物件，在平面图空地上单击放置。红色表示藏身点，青色表示机关，金色表示陈设。选中时的小三角表示朝向。
2. 用「选择移动」拖动物件。按 R 顺时针旋转 90°，Delete 或退格键删除。右键取消放置。
3. 用「绘制路线」在空地单击添加路点。第一次会插入最近的路线段，之后按点击顺序续画。单击已有路点可从该处续画，拖动调整位置，右键移除。也可以先点「清空路点」再依次重画。
4. 入口和出口固定。青色虚线展示 A* 寻路和避障后的实际路线。完全堵住通道时会标出不可达的路点或出口，修复后即可保存、试玩。
5. 点击「保存布局」或按 Ctrl + S 写入浏览器，点「读取布局」恢复存档。「恢复默认」可撤销，只有再次保存才会覆盖旧存档。
6. 点「试玩布局」选择鬼怪或游客，即使没保存也可试玩。结束后可返回编辑、重玩或回到菜单。编辑草稿会在本次打开页面期间保留。

滚轮缩放，中键拖动平移，点击缩放百分比复位。Ctrl + Z 撤销，Ctrl + Y 或 Ctrl + Shift + Z 重做。V 和 B 分别切换至选择、绘制路线工具。

## 模型与美术

30 个游戏模型均由 `blender/` 中的 Python 脚本用 bpy 创建。`forge.py` 负责清空场景、生成几何、制作材质、导出 GLB 和渲染单件预览。模型位于 `public/models/`。下表中的文件名省略了 `.glb` 扩展名。

| 脚本 | 模型 |
| --- | --- |
| `architecture.py` | 地板 `floor`、墙板 `wall`、天花板 `ceiling`、转角柱 `corner`、门廊 `doorframe`、双扇闸门 `door`、吊灯 `lamp`、霓虹灯管 `tube`、线缆 `cables`、回魂夜灯牌 `sign` |
| `props.py` | 封存柜 `locker`、通风口 `vent`、全息投影器 `projector`、故障电视 `tv`、频闪警灯 `strobe`、幻视扫描仪 `scanner` |
| `people.py` | 寄身假人 `doll`、游客 `visitor` |
| `ghost.py` | 鬼面夜巡 `ghost`、第一人称鬼爪 `claw` |
| `phone.py` | 手机手电 `phone`、握持手 `grip` |
| `setpieces.py` | 转运床 `cart`、回魂祭台 `altar` |
| `venue.py` | 吊线人偶 `puppet`、窥视屏 `monitor`、魂灯 `lantern`、封印符阵 `prayers`、排风扇 `exhaust`、离场通道 `passage` |

![全部模型的 Cycles 预览](blender/previews/contact_sheet.png)

单件 720 × 720 PNG 都在 [blender/previews](blender/previews/) 中。菜单封面由 `cover.py` 使用同一套鬼面和场馆建模代码在 Cycles 中渲染。游戏内的心率屏、电视信号、指示牌和污渍用本地程序绘制。Three.js 负责关节动画、手电、空间光照、地面反射、辉光和故障特效。

### 重新生成资源

仅重建资源时需要 Blender、Python 3、Pillow、FFmpeg 和 Noto Sans CJK 字体。重做主标题还需要 fontTools、Chrome 和已安装的项目依赖。本机使用 Blender 5.3.1、Cycles CPU 和 `/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc`。请从仓库根目录运行。

```bash
# 只重建一个模型和它的预览
blender -b --python blender/props.py -- locker

# 重建同一脚本的全部模型和预览
blender -b --python blender/props.py

# 重新拼合预览图
python3 tools/contact_sheet.py

# 重建所有 GLB、预览、缩略图和拼图
npm run models

# 额外重建标题字和 2560 × 1440 的菜单封面
npm run models -- --cover
```

重建会覆盖对应的生成文件。可用 `BLENDER_THREADS` 控制渲染线程数，默认使用 6 个线程。

## 检查与回归测试

```bash
npm test
npm run test:browser
npm run screenshots
```

- `npm test` 检查路线净空、门和墙的阻挡、编辑存档、GLB 关节与 PNG 尺寸、藏身和反应状态、手电扫描、鬼的行为调整及两种结局。
- `npm run test:browser` 自动开启临时本地 Vite 服务器，使用 Playwright 和无头 Chrome 操作页面。它会编辑并重载布局，试玩两种身份，随后在默认场馆完整走完游客和鬼怪流程。测试通过开发模式只读入口获取位置来控制朝向，通过正常键鼠事件操作游戏。过程截图放在 `/tmp/house-run-*.png` 和 `/tmp/house-edit-*.png`。
- `npm run screenshots` 先构建，再开启临时本机预览。测试会检查帮助、设置、鼠标锁定、Esc、模型请求、控制台和截图亮度，把 [菜单](docs/screenshots/menu.png)、[鬼怪](docs/screenshots/ghost.png)、[藏身](docs/screenshots/hidden.png)、[游客](docs/screenshots/visitor.png)、[伏击](docs/screenshots/ambush.png)、[地图](docs/screenshots/map.png)、[编辑器](docs/screenshots/editor.png) 保存到 `docs/screenshots/`。截图使用 1440 × 900 视口，游戏画质选为「高清」。

浏览器脚本默认调用 `/usr/bin/google-chrome`，可通过环境变量 `CHROME` 指定其他本机路径。无显卡环境使用 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`。测试在临时浏览器配置中运行，不读取或覆盖日常浏览器存档。

## 已知限制

- 面向桌面键鼠，未提供触屏或手柄操作。需要 WebGL 2。软件渲染的帧率受分辨率和场景复杂度影响，过门和近距离伏击时可能短暂掉帧。默认「自动调节」会在移动时降低分辨率并暂时关闭地面倒影，较慢的机器可手动选「性能优先」。
- 老板模式在固定场馆的俯视图中编辑 9 类物件和游客路线。墙、闸门、吊顶布景及出入口固定，物件以 90° 为单位旋转，每份布局最多 72 个物件、48 个中间路点。人工画出交叉或折返路线时，游客视角的地面箭头可能重叠，可以按 Tab 看全图。
- 每个浏览器源保留一份本地布局，键为 `cyber-haunted-house.layout.v1`。主机名、端口或浏览器配置不同，存档彼此独立。禁用存储或清除站点数据会影响持久保存。损坏的布局会回退到默认场馆。
- 单机单游客体验。鬼使用本局内的规则判断，不会跨局学习。角色反应为关节动画，声音为程序合成，未使用录制的真人配音。
