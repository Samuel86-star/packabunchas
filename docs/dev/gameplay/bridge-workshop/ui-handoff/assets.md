# 陨石立交 · 生产素材与复用

[生产素材与重建入口](../../../../../assets/art/journal-source/play/bridge-workshop/README.md) · [逐项尺寸与哈希](../../../../../assets/art/journal-source/play/bridge-workshop/manifest.json) · [本轮资源验收](../../../../review/gameplay/bridge-workshop/production-resources.md)

整页 PNG 用于同态验收。接入时将静态材质、独立装饰、动态部件及交互分别绘制。说明插图是固定示范局面，可随包投放；实玩时的构件、数字、路线、文字和按钮由代码绘制。

| 部件 | 可复用入口 | 生产做法与缺口 |
| --- | --- | --- |
| 共用水彩星空与云雾 | [watercolor-sky.png](../../../../../assets/art/journal-source/play/handmade/watercolor-sky.png) | 保持原底图配色与云雾，等比裁切，禁止重绘。安全区可延续背景。 |
| 目标签、说明纸签、托盘内衬、回执、菜单 | [暖纸纹理](../../../../../demo/assets/star-letter-weaving/warm-paper.jpg) | 复用纹理、暖色描边与接触阴影。用圆角裁切或无字九切片。菜单开关轨、圆钮、分隔、关闭符号、页点独立绘制。 |
| 工作台 | 暖纸纹理可复用为深青染色底。 | 深青哑光内衬、奶油色窄压边、下沿阴影单独合成。若离线导出，分别出空白内衬和可伸缩边框。工作台网格不得随纹理缩放。 |
| 待装托盘、铭牌与底板 | [皮革纹理](../../../../../demo/assets/star-letter-weaving/leather.jpg) · [星讯皮革组件元数据](../../../../../assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json) | 托盘按皮沿／缝线、暖纸内衬、上沿铭牌、双铆钉拆开。底板可用验证过的九切片或按认可稿绘制细缝线，保持按钮间距和角部。皮革九切片保持边角与针脚比例。 |
| 撤销、提示、转正、试跑 | [成品图标与空皮肤](../../../../../assets/art/journal-source/play/star-letter-weaving/finish-components/) | 可复用 `tool-undo.png`、`tool-hint.png`、`tool-rotate.png` 及 `leather-tool*.png`。试跑使用单独三角播放符号，返回航线用文字。正常、按下、禁用各有状态，撤销禁用仍可辨读。按钮图文按组居中。 |
| 顶部桥梁徽记 | [认可开局原图](../../../../game-design/gameplay/bridge-workshop/ui-art/approved/README.md#b04-开局观察拖放与试跑)；示意稿采用早期图中的桥梁小插画。 | 已导出 [bridge-emblem.png](../../../../../assets/art/journal-source/play/bridge-workshop/production/bridge-emblem.png)，117×117 透明 PNG，按小屏 34×34 和标准屏 51×51 等比绘制。源裁图和原稿哈希由清单记录。 |
| 构件、投影、网格、双路和反馈 | [B01／B04 题面](../../../../../demo/phase-one/bridge-levels.js) · [体素规则](../../../../../demo/fusion-lab/voxel-rules.js) | 从真实占格绘制 A 暖赭、B 灰绿、C 柔紫；三面明度分级。裁切面、虚线笼、上层实桥箭头、下层空格虚线、幽影、冲突格、勾叉、回槽虚线独立合成。角色与形状都不可烘焙到背景。 |
| 路线说明的三幅局部图 | [认可说明单帧](../../../../game-design/gameplay/bridge-workshop/ui-art/approved/README.md#菜单说明重玩与续局) | 裁自同尺寸 B04 开局、合法拖放、3/3 待试跑。已导出两档各三张 [guide PNG](../../../../../assets/art/journal-source/play/bridge-workshop/production/)，320 为 516×488，390 为 628×794，按同长宽比留边。接入后可用当前构建同状态替换，保留三步的取景范围。 |
| 中文字形与数字 | [Bridge Journal](../../../../../assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf) · [Bridge Display](../../../../../assets/art/journal-source/play/bridge-workshop/production/bridge-display.ttf) | 正文 290 个码点，标题 143 个码点。两份 OFL 随目标包带入，复用项目原版许可。补字范围以本轮文案清单和 22 个蓝图题名为准，新增文案进入构建前重跑覆盖。 |

现有暖纸、皮革、底板、工具键三态与三枚图标从原路径引用，保持图标和皮面独立。深青工作台沿用暖纸染色与程序压边，试跑三角与滑杆、开关、反馈标记由绘制层生成。生产 PNG 和 TTF 共 1,358,301 字节。包体核验需计入共用背景与其他已接入资源，按最终宿主检查资源映射、哈希、授权和加载表现。
