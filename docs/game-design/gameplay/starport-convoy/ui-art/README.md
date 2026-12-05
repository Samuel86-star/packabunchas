# 星港编队 · 签收界面

2026-12-01，制作人签收以下六张 Godot 原生画面，作为星港编队的界面美术基准。PNG 保留 2× 物理像素，不覆盖更新。2026-12-02 的明确修正移除了棋盘说明气泡，并更新纸签短句、三层提示和回执用语；以下图片保留签收时身份，不作为这些状态的当前运行截图。现行代表图见[原生验收](../../../../review/gameplay/starport-convoy/godot/native-redesign.md#开放盘正式题库)。任务队列、棋盘、提示和回执中的伙伴共用正面编号车牌。两张签收回执图保留当时的按钮字样。正式客户端按五站统一规则显示「继续第X关」，全站末关显示「返回航线」。

| 签收画面 | 题面来源 | 核对内容 |
| --- | --- | --- |
| [C07 开局 · 390×844](../../../../review/gameplay/starport-convoy/godot/approved/390-campaign-c07-opening.png) | 正式关卡 | 正式 C07，三辆伙伴车与两座汇口。 |
| [C24 开局 · 390×844](../../../../review/gameplay/starport-convoy/godot/approved/390-art-c24-opening.png) | 美术对照 | 7×7、三车、两座汇口，剩余轨道 17 条。 |
| [C24 开局 · 320×568](../../../../review/gameplay/starport-convoy/godot/approved/320-art-c24-opening.png) | 美术对照 | 44 px 方格与 38 px 状态纸签，底部安全区 34 px。 |
| [C02 同拍冲突 · 390×844](../../../../review/gameplay/starport-convoy/godot/approved/390-art-c02-collision.png) | 美术对照 | 真实 7×4 方格在方框中居中，上下保留深青衬垫。 |
| [C02 归队回执 · 390×844](../../../../review/gameplay/starport-convoy/godot/approved/390-art-c02-receipt.png) | 美术对照 | 两辆小车分别在第 6、8 拍到站，绿勾盖在车身右上角。 |
| [C24 三车归队回执 · 320×568](../../../../review/gameplay/starport-convoy/godot/approved/320-art-c24-three-arrivals.png) | 美术对照 | 三辆车的车牌、8／9／10 拍和提示事实均在双行纸签内。 |

六图记录签收时的几何。路线 1 的[正式 C07 开局](../../../../review/gameplay/starport-convoy/godot/campaign-c07-open.webp)采用开放盘和 12 条轨道上限。当前正式题库有 30 关，C02 为双艇 4×5，正式 C24 为三车 6×6、上限 15 条。表内美术对照使用隔离题面，两套题都由同一个原生局内场景绘制。

深青绿标题带、哑光奶油纸和细铜边贯穿顶签、棋盘与状态签。暗暖褐皮革辅助键共用同一色阶，琥珀光集中在提示提灯，试运行和返航使用深青主键。短题居中，衬垫只承托盘面。

[原生美术规格](godot-art-direction.md) · [签收图来源与 SHA-256](manifest.json) · [运行复验与采图命令](../../../../review/gameplay/starport-convoy/godot/native-redesign.md) · [交互线框](../planning/interaction-redesign.html) · [双屏交互规格](../planning/interaction-redesign.md)

[生产切件](../../../../../art/ui/starport-convoy/README.md) · [分层制作来源](../../../../../assets/art/journal-source/starport-convoy/interaction-redesign/source.md) · [通关演出规格](../../../../../art/motion/starport-convoy/c02-motion.md)
