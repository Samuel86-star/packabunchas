# 星港编队 · Godot 切件

状态 **待主美复核**

[批准的 Godot 美术规格](../../../docs/game-design/gameplay/starport-convoy/ui-art/godot-art-direction.md) · [双锚点与帧证据](../../../docs/review/gameplay/starport-convoy/godot/README.md)

- 场景取[编组站台定调](../../concepts/starport-convoy/board/style-anchor-concept.png)与[星港选关](../../concepts/route/starport-level-select-final.png)的暮紫石坪、青蓝水面、站棚和铜灯。
- [局内母版](../../../docs/game-design/gameplay/starport-convoy/ui-art/board.png)给车身形状、三位伙伴轮廓和工具图标定形。车厢号码与出口文字由 Godot 绘制。六张切件共享铜轮底面和数字牌中轴。
- [背景图层清单](../../backgrounds/starport-convoy/manifest.json)包含无字底图、灯光和水波。四段无字原画均为原生 1536×1024，按原像素裁接成 1440×3116。接缝处对齐岸缘和双轨，轨条局部只缩窄。水波层使用低亮度青蓝罩。
- [切件清单](manifest.json)包含三辆车的笑脸与欢呼态、货箱、出口、信号灯、轨道及拆除图标、高架铜轨、黄铜绿松石检票铜章、调度盘石材与回执暖纸。轨道接口与有向汇口由 Godot 按题面绘制。
- 运行 `python3 art/ui/starport-convoy/build_layers.py` 可从 `sources/` 的四段场景绘画、道具原图和高架轨原图复现导出。`yard-style-study.png` 留作生成参考。`node godot/tools/sync_assets.mjs` 验证素材哈希后同步运行副本。
- [图像生成提示词](prompts.json)记录生成时使用的参考和完整提示。
