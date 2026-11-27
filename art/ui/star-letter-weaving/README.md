# S01 独立 UI 生产切件

依据[已批准动效规格](../../motion/star-letter-weaving/s01-motion.md)制作。切件均提供可编辑 SVG 与原生 2× PNG，尺寸、透明边界、锚点和 SHA-256 见 [manifest.json](manifest.json)。[首教精修稿](../../concepts/star-letter-weaving/s01/README.md)的纸卡、托盘和底栏已接入 Godot。

| 切件 | PNG 尺寸 | 使用约束 |
| --- | --- | --- |
| `turn_tab_idle` / `turn_tab_pressed` | 96×56 | 透明外边，磨砂深青珐琅、旧黄铜压边和暖金顺时针箭头分组可编辑。按下时扣面略沉并压暗。小屏可见约 20×11，触区仍至少 44×44。底中锚点。 |
| `workbench_leather` / `tool_leather` | 512×160 / 256×112 | 托盘和底栏共用暖棕皮面。撤销和提示使用同一按键底片，禁用及按压的深浅由客户端绘制。 |
| `read_teal_idle` / `read_teal_pressed` | 416×144 | 与暖棕按键共用缝线工艺，保留深青主色和按压态；图标文字由运行时绘制。未满七张仍可译读。 |
| `signal_card_face` / `signal_card_back` | 176×264 | 暖纸及既有星空材质，无牌号、符号和信文；同中心锚点。比例由实际牌身决定，不能把旧局面烘焙进去。 |
| `signal_card_edge` | 10×264 | 暖金纸边；动画中按实际视口显示 2–3 px 宽。 |
| `letter_blank` | 1152×1440 | 空白来信纸框；内容安全框 `[76,76,1000,1268]`。 |
| `star_envelope_back` / `star_envelope_front` | 408×260 | 信封内衬与正面壳，共用中心锚。深青星空纹理叠暖金烫边。 |
| `star_envelope_flap` / `star_envelope_seal` | 408×150 / 96×96 | 三角翻盖以顶边中心为轴，赤金守望台火漆以中心为锚。 |
| `read_star_ring` / `read_star_compass` / `read_night_vignette` | 448×448 / 192×192 / 384×384 | 双星环、星芒罗盘与深青夜幕，独立透明图层。 |
| `read_glow` / `read_ink_band` | 各 96×96 | Additive 径向柔光和渐变光带。亮核以接缝为锚，斜光裁在拓印内框。 |

源文件采用可编辑矢量结构与仓库已经登记的 `demo/assets/star-letter-weaving/{warm-paper,card-back-stars,leather}.jpg` 原尺寸材质。材质原生 615×615，在源中按 1:1 平铺，不放大截图、概念图或纹理来凑 2×。SVG 内嵌所需材质，独立打开即可编辑。导出为 sharp 0.35.5 的 SVG 光栅化，PNG 没有运行时文字、牌号或局面。

已实际查看常态转向扣、译读底板、牌背和来信原尺寸；尺寸、透明通道、来源哈希逐件检查。底栏按压态使用同源皮面，运行时另做 1 px 下沉。双尺寸 Godot 运行范围见[验收记录](../../../docs/review/gameplay/star-letter-weaving/README.md#godot-s01-局内与返航)。
