# 暖光船坞 · Godot 首页动效验收

当前上排窗内微光、按压回弹与铜钉签实采见 [Round 2 交付](loading-home-art-review-response.md#round-2-交付记录)。唯一焦点、入港与选关转场见 [Round 1 交付](loading-home-art-review-response.md#round-1-交付记录)。下文保留作为暖光原画及环境动效的历史基线。

以手机认可的[暖光船坞母版和挂点](../../../../art/backgrounds/home/lobby-master.md)、[微信定稿时序](../../../../art/motion/home/lobby-motion.md)和[同尺寸运行图](../client-motion/README.md#当前精修母版)为依据。使用 Godot 4.7.2 和 macOS Compatibility 渲染器。实际加载工程主启动场景，进入首页后用同一固定种子和同一时刻采样 320×568、390×844 两个真实渲染视口。

![Godot 大厅暮色上一阶段基线，390×844](home-390.png)

两档正式工程首帧与认可小样逐像素一致。核对了五个铭牌内盘的字和箭头、加载到抵港的桥灯及第一次船舱扫光。当前构建的启动、首页交互、设置、五站入口及动效时序回归通过。48 秒时序由回归检查，当前视觉采样覆盖前 2.75 秒。Mac 图形实采及日志保留在临时验收目录，移动实体机待验。 [受光与铭牌规范](../../../../art/backgrounds/home/lobby-master.md#godot-受光与铭牌)

回归退出时部分进程仍有 ObjectDB 清理警告。首页交互测试退出码为 0，另报告仍在引用船舱选关音乐 `star-voyage.mp3`。该音频由正式选关入口读取。

| 检查项 | 实采结果 |
| --- | --- |
| 构图、挂点及首帧 | 船坞、石岸和五块铭牌沿用首阶段的 720×1280 对位。舱口与空站台补底在 Loading 淡出前已回拼，伙伴和两辆货车以各自 F0 姿态出现。 |
| 天空和长屏 | 起始无云，云从左侧进入。两档同步显示核心星点、云纹和错峰流星，标准长屏还显示接景星点和流星跨接景线。看过约第 9 秒的跨线帧和第 32 秒前后。 |
| 水面和舱口 | 看过靠岸三簇碎光、同侧桥灯倒影、贴地的坡道影及由坡脚向舱内传递的亮点。固定铰链、伙伴和礼盒的合并附件以及门框遮挡沿用源位置。 |
| 货运时序 | 载货浮舟进屋檐后，站台灯于约 11.45 秒达峰；红车、黄车依次出发。第 16 秒前后空船从屋檐后驶出，第 24 秒左右在拱洞后消失。连续采至第 56 秒，覆盖第 48 秒回环及约第 51 秒的下一趟运货。 |
| 暂停与减动效 | 回归检查后台冻结时钟，恢复后从同一时刻继续。减动效保留舱口与两车的静姿和常态碎光。 |
| 当前范围 | 首访首页渲染、动效、五站建筑和铭牌热区，以及设置入口已在 macOS Godot 复测。五站入口均已进入各自选关图，点未迁移盘面的关牌时才显示准备提示。本机 P01 可以继续，跨客户端续玩和移动设备实机验收待做。 |

源切件登记由 [同步脚本](../../../../godot/tools/sync_assets.mjs) 生成。船舱、货车和浮舟以原生 `AnimationPlayer` 的关键帧驱动。天空、水灯、坡道和尾纹由代码与着色器按同一时钟取样。交付视频 **24 fps、1,345 帧**，保留完整 0–56 秒取样。两档画面等时，不对手机画面重新拉伸。

## 复现

按 [Godot 工程入口](../../../../godot/README.md)同步素材并导入。从仓库根目录执行以下命令。输出目录保留双视口原始采样帧和代表图。

```sh
GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
HOME_CAPTURE="$(mktemp -d /private/tmp/packabunchas-godot-home-review.XXXXXX)"
"$GODOT_BIN" --path godot --script res://tests/capture_home_motion.gd -- "$HOME_CAPTURE" 56
ffmpeg -framerate 24 -i "$HOME_CAPTURE/frames/%04d.jpg" -c:v libx264 -pix_fmt yuv420p "$HOME_CAPTURE/home-synced.mp4"
```

首页动效保留原有低压、可中断的环境节奏。暂停与减动效只改变首页表现时钟。 [产品宪章](../../../game-design/product/brainstorm/product-manifesto.md)

## 点击轮廓与设置图标复验

- Godot 的嵌入游戏预览处于 **2D** 交互模式时，会用橙框标出点击选中的节点。实玩预览使用 **Input**。 [Godot 预览交互模式](https://docs.godotengine.org/en/4.7/tutorials/editor/game_embedding.html#interaction-mode)
- 设置图标在 320×568 和 390×844 保留 34 px，660×1428 的 Mac 预览跟随场景宽度放大到约 58 px，左、上视觉边距随之增长。切换三档视口的回归通过。
- 舱门下方坡道在每轮第 0.55–1.68 秒绕固定铰链轻抬后落地。两档实际画面均复采。火箭上方已掀开的舱盖沿用定稿静态姿态。 [定稿时序](../../../../art/motion/home/lobby-motion.md#船舱拼装的坡道与伙伴)
- 五站点按沿用正式建筑范围，推荐签与船舱共用入口。按住时铭牌和设置图标变暗，拖出范围再松手会取消。两档视口验证设置的触区至少 44×44 px，并验证点设置弹层外的建筑只关闭弹层。 [交互回归](../../../../godot/tests/home_interaction_test.gd) · [设置](../../settings/README.md#godot-设置)

## 船舱拼装铭牌扫光

320×568 和 390×844 在相同首页时刻采集，确认暖金光沿船舱拼装牌面移动，字、箭头和推荐签层级保持清楚。回归覆盖首帧静态、播放、循环、减动效切换及原有触控。属于 Godot 首页表现，移动实体机待验。 [时序与合成](../../../../art/motion/home/lobby-motion.md#唯一焦点铭牌扫光godot) · [时钟回归](../../../../godot/tests/home_motion_test.gd)
