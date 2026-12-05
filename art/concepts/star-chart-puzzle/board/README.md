# 拼合星图 · Godot 局内 2× 静态回拼

**现行候选区已按上置旋钮修正重导；动态连点与拖起收钮以当前 Godot 验收为准，本轮新增美术签批仍待用户确认。** 本批以[新确认的高保真风格锚定稿](style-anchor-concept.png)为最高视觉依据。对照[星讯 S01 原图](../../star-letter-weaving/s01/s01-390x844@2x.png)和[船舱操作美术](../../../../docs/game-design/gameplay/packing/ui-art/details/mobile-controls.png)，重做观星台斜梁实景、独立右上亮灯、木铜框、焦糖旧纸及马鞍皮托盘。两档按低保真真值保留棋盘、槽中心、工具尺寸和安全区，采用离线静态合成。保留代表题设计夹具（J21 为 0/20 七页，生产 J21 则为预置进度／六页），不将它当成当前关卡进度的实跑证明。320 档保留底部 34 px 安全区，390 档沿用定稿。

[背景、灯体、灯芯与光罩](../../../backgrounds/star-chart-puzzle/README.md) · [透明切件](../../../ui/star-chart-puzzle/README.md) · [回拼清单](manifest.json) · [SHA-256](SHA256SUMS) · [美术规格](../../../../docs/game-design/gameplay/star-chart-puzzle/ui-art/godot-art-direction.md) · [动效与遮挡交接](../../../motion/star-chart-puzzle/j04-motion.md)

## 双尺寸原图

| 状态 | 320×568 · 640×1136 | 390×844 · 780×1688 |
| --- | --- | --- |
| J01 首教，3/6，跳过／收起同屏 | [320](j01-first-teaching-320x568@2x.png) | [390](j01-first-teaching-390x844@2x.png) |
| J01 明确一步设计夹具，`J01-r0c1` 的 0° 小样与青金双标 | [320](j01-hint-layer3-320x568@2x.png) | [390](j01-hint-layer3-390x844@2x.png) |
| J07 选中 `J07-r1c2`，270° | [320](j07-selected-270-320x568@2x.png) | [390](j07-selected-270-390x844@2x.png) |
| J07 顺转归正，0° 上下双凸榫 | [320](j07-rotated-0-320x568@2x.png) | [390](j07-rotated-0-390x844@2x.png) |
| J21 第142关 · 完整的航程，0/20、第 7 点点亮、左侧邻片、第 2 槽选中 | [320](j21-last-page-320x568@2x.png) | [390](j21-last-page-390x844@2x.png) |
| J04 纯净原位覆图，托盘／提示键压暗45% | [320](j04-view-full-320x568@2x.png) | [390](j04-view-full-390x844@2x.png) |
| J04 航图点亮峰帧，12/12 与上置跳过 | [320](j04-reveal-peak-320x568@2x.png) | [390](j04-reveal-peak-390x844@2x.png) |
| J04 拼完收尾，航图已点亮与返回航线 | [320](j04-complete-320x568@2x.png) | [390](j04-complete-390x844@2x.png) |

## 静态验收

| 检查项 | 证据 |
| --- | --- |
| 实景、亮灯与分层 | 两档斜梁、左铜角、木板接合和铜尺并排目检。灯体、灯芯、板面反光独立导出，挂点和大小随清单登记。320 仅在背景无道具带平滑回接核心裁切。胶囊避让配置留 7 px，预留矩形内像素与净底一致。 |
| 厚度、纸面与字形 | 对照主视觉、S01 和船舱，打开 16 张整屏及 320 原像素局部。检查木铜倒角、四处带刻度包角、皮革缝线、铆钉、真实纸纤维和接触影。当前纸面复用原素材并验证暖色分量；旧固定像素亮度采样随棋盘移动已失效，不沿用旧百分比。目标纸签、三级提示、最长标题、已拼合计数、查看全图和返航字形与既有工程一致。 |
| 旋钮与横滑提示 | 按真实轮廓含凸耳逐片对齐整张纸面中线 415／684；保持 41／62 px 片尺。选中不移片，旋钮在所选片正上方固定居中，不画引线，四朝向及连续点击不跳位，拖起立即收起，44 px 触区与全部抓区／文字／底栏净距≥8 px。非空候选常驻带半角短横的单页／多页动作行，纸内底部留白；圆点整颗加2 px验证皮框透明内孔，末点x=外框右−18／22、y=外框顶+22。单页无点／露边且整组居中，真实多页末页从左填。 |
| J04 点亮峰帧 | 打开峰帧与返航净图并排检查。实际裁内可见沿星路的琥珀柔带、窗下暖反射和较明亮的独立星屑。峰帧与静止图相比，320／390 分别有 3816／8262 个源像素的亮度增加至少 8，其中窗灯区域为 853／2843。本批无新增近白像素，细部保留；落点和图框同位同尺。 |
| 收束 | 完成卡保留「航图已点亮」、题名、进度及独立「返回航线」，演出跳过与返航保持上下错位 8 px。普通暖铜选中与主动三级提示青金双标分开呈现，落实自主、胜任与收束约束。 |

## 复现与签收边界

从仓库根目录执行，依赖 Python 3、Pillow、NumPy 和 Node.js。

```sh
python3 art/backgrounds/star-chart-puzzle/source/build.py
python3 art/ui/star-chart-puzzle/source/build.py
python3 -B art/concepts/star-chart-puzzle/board/render.py
python3 -B art/concepts/star-chart-puzzle/board/verify.py
```

[静态合成源](render.py)直接读取[定稿布局](../../../../godot/tools/star_chart_board_draft.py)、[正式代表题切分](../../../../assets/art/journal-source/play/star-chart-puzzle/cut-config.json)和已有状态转换。[验证脚本](verify.py)检查哈希、字形边界、圆点实际像素、相邻片 ID、上置旋钮固定锚点、触区净距、灯体避让与水彩原画像素。[当前 Godot 验收](../../../../docs/review/gameplay/star-chart-puzzle/godot/candidate-tray.md)覆盖双尺寸真实拖放／横滑、单页／空态、原图、提示、正常入口与生命周期；实体设备和本轮用户美术签收仍未完成。背景清单以强签名的 `visual-direction.json` 保存原三张视觉参考的生成时指纹；其历史路径不冒充当前像素输入，全部当前 `file+sha256` 记录仍强校验。
