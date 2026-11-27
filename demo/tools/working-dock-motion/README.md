# 环形工作船坞 · 分层动效控制组

当前美术评审入口已移至[动效精修预览](../working-dock-hero/README.md)。本页保留原时序和画面作为控制组，以下数值仅适用于此入口。

从仓库根目录运行 `python3 -m http.server 8774 --bind 127.0.0.1`，打开[当前预览](http://127.0.0.1:8774/demo/tools/working-dock-motion/)。侧栏切换首访、回访、320×568／390×844／430×932，支持暂停、时间定位及减少动态效果。五块牌可实际按压、拖出取消和打开路线预览；设置内有可选点按音效。路线及第 2 关均为展示数据，不读取玩家存档。

本轮把已认可的连续转向货运车合入组合预览，保留机械臂装配、伙伴回应、连续深空、水面波光、焦点铜边短反光及按压反馈。源码复用已有预览控制器，使用独立分层渲染器，未接入正式大厅。

## 分层与可修改入口

[切件预览](../../../assets/art/journal-source/home/handmade/working-dock/life/layer-preview.png) · [原画及 UI 切图路径](../../../assets/art/journal-source/home/handmade/working-dock/life/source/cuts.json) · [资源清单](../../../assets/art/journal-source/home/handmade/working-dock/life/manifest.json) · [生成提示](../../../assets/art/journal-source/home/handmade/working-dock/life/source/prompts.json)

| 模块 | 原画／UI 交付 | 动效与局部验收 |
| --- | --- | --- |
| 伙伴 | 移走两位伙伴后补全台面；身体、闭眼替换件和脚底锚点；洁净泊位与前景画架；静态回拼 | 独立 `companions.json/.atlas/.png`，Spine 4.2。身体与脸共用脚底骨骼，回应、回弹和闭眼附件独立。机械臂先动，薄荷绿伙伴晚 0.18 秒回应，桃色伙伴再稍后回应 |
| 小车 | 透明货运车、独立车轮、三种方向参考、原画轨道和前景遮挡；路径按铁轨中心线校准 | 复用已认可的[连续转向模块](../working-dock-cart/README.md)。车身沿前后轮轴连线转向，两轴分别跟随轨道切线，四轮按内外轨行程滚动。按原大厅 2.2 秒通行；楼梯、石柱和编队牌遮挡采用前景透明度遮罩，不回贴原画像素 |
| 五块铭牌 | 牌框／空白布面、原图玩法预演、完整图标、独立推荐签、铜边遮罩；五个标题与关号运行时绘制 | 同屏一个焦点，0.7 秒短铜边反光。按下 84 毫秒内缩至 98%、下沉约 1.4 个小屏像素、阴影内收，取消后 120 毫秒复位。牌内信息共同变换，触区固定 |
| 装配 | 复用已认可的 9 张切件、原 Spine 数据、锚点和近侧入舱层级 | 独立飞船模块完整回拼；不变形船壳、舱口或整个泊位 |
| 环境 | 复用已认可的连续深空、水域遮罩、碎光与倒影 | 两份 WebGL2 shader 输出与 Canvas／Spine 组合，建筑固定；低幅灯芯受光变化作为环境点缀 |

补绘使用内置 ImageGen，局部切图、透明遮罩和回拼用可编辑路径及原生 Canvas。生成图只在对应补底或布面范围使用。透明素材按实际边界裁剪，`placements.json` 保存原坐标，避免为小部件保留全屏透明纹理。

标题为独立 **Dock Display** 字库，来自项目已使用的固定版本 Noto Serif SC 600，按五个玩法及状态文案裁出 33 个码点；附 OFL、源哈希及构建脚本。逐字读取实际 cmap 检查覆盖。它是可分发的近似字形，未声称与生成式母版完全同款。续玩文字复用 Star Journal。现有正式字体文件未更改。

## 调度

首访 0.4 秒启动原装配动作，伙伴晚 0.18 秒回应，3.5 秒给装舱牌短铜边反光。回访 0.3–2.5 秒先行车，左侧前 3 秒完全待机，2.7 秒编队牌短反光，3.2 秒开始检修。推荐与续玩签从第一帧可读，入口从第一帧可用。

独立小车的 3.2 秒检查时钟没有带入组合预览，宿主只把原时序的归一化进度交给小车。`working-dock-cart/layer.js` 以独立透明层绘车，再用前景 alpha 遮住车体，避免覆盖当前机械臂、水面、灯光和文字。

第 6.5 秒进入每 12 秒一轮的常态：片段 0–2.2 秒行车，3–3.7 秒焦点铜边，5.9–8.75 秒装配及伙伴回应，10–11.08 秒伙伴小回应。机械臂和小车错峰反复工作，保留自然休息。装配的 2.85 秒动作及入舱接触保持原样。

水与星空使用持续推进的独立环境时间，不随 12 秒生活动作周期归零。常态事件循环时不会重播入场、重置星云或整张大厅图。暂停、设置、后台与减动效沿用原行为；时间条随长时播放自动延长。当前交付两态各 36 秒连续 MP4，包含多轮动作，避免用短入场片段判断常态。

可用以下入口分别检查单模块；其他场景对象保留静态参照：

- [装配与伙伴](http://127.0.0.1:8774/demo/tools/working-dock-motion/?module=crew&size=320)
- [轨道小车](http://127.0.0.1:8774/demo/tools/working-dock-motion/?module=cart&state=return&size=320)
- [铭牌材质与按压](http://127.0.0.1:8774/demo/tools/working-dock-motion/?module=plates&size=320)

## 验证与交付边界

本轮 Codex 承担原画补底、UI 拆件、动效制作、浏览器接入和执行验收；用户做最终视觉认可。资产包、浏览器组合验证与正式游戏内验收分别记结果。

已在禁用缓存的 Chrome 检查两态与三档竖屏、五入口点击、拖出取消、行车中的设置暂停及减动效。新增检查跨三个周期的装配／行车重复，及 2／14／26 秒星空和波光继续变化；定位到 241.2 秒仍有动作，时间条扩展至 300 秒。首访三档装配帧与上一轮相同状态逐像素一致，本轮只调整时序，原装配模块与动画资源保持不变。320 小屏抽查船壳区域在回应帧的差异为 0，伙伴有 313 像素变化、机械臂有 807 像素变化（超过 12 色阶）。环境独立复核的六处固定物件差异均为 0，连续深空源图校验一致。桌面浏览器短段测得约 60 帧／秒；这是该浏览器条件下的采样，不代表手机性能。当前加载的分层位图解码约 15.1 MiB，未把环境、原母版、Spine 图集和 Canvas 缓冲算作这项数据。

已交独立伙伴 Spine 导出、切图和回拼，官方 Spine Canvas 4.2.119 验证可加载；未交付或验证 Spine 编辑器原生 `.spine` 工程。连续转向小车独立小样已获用户认可，本轮已合入浏览器组合预览；组合效果待本轮视觉复核。声音仅有可选点按试听，装配及行车专用音效待制作。正式路线／存档、宿主安全区、实体微信／APK／iOS 接入、资源预算与长时性能尚未验收。

复验：

```sh
node --test demo/tests/working-dock-motion.test.js demo/tests/working-dock-cart.test.js demo/tests/working-dock-assembly.test.js demo/tests/working-dock-lobby.test.js
node demo/tests/working-dock-motion-browser.mjs
node demo/tests/working-dock-environment-browser.mjs
```

浏览器与切图构建器沿用 `DOCK_PLAYWRIGHT_MODULE`、`DOCK_CHROME_PATH` 指定已有工具。`DOCK_SPINE_RUNTIME` 可指定本机已取得的官方运行库供自动化离线拦截，默认预览从固定版本 CDN 加载。`DOCK_MOTION_CAPTURE` 指定临时采集目录，`DOCK_MOTION_FRAMES`、`DOCK_MOTION_IDLE_FRAMES`、`DOCK_MOTION_MODULE_FRAMES` 决定录帧数；24 fps。`DOCK_MOTION_PRESS_CAPTURE=1` 通过浏览器时钟和真实指针录制按压／取消，验证恢复到完全相同的静止画面。

小车局部修改从 `working-dock/cart/source/model.json`、材质源和独立模型开始，使用小车导图脚本重导；其余部件从 `life/source/cuts.json`、补绘源、铭牌槽位或动作时序开始，运行 `node demo/tools/working-dock-motion/build-assets.mjs` 导出并刷新哈希。字库重建使用 `build-font.py` 与已固定哈希的上游源。修改认可静态外观后，再同步对应设计母版；本轮保留现有两张认可概念图。
