# 星港编队 · Godot 切件

**当前铁道站牌界面已签收并接入 Godot。**

[Godot 美术规格](../../../docs/game-design/gameplay/starport-convoy/ui-art/godot-art-direction.md) · [当前交互签收图](../../../docs/review/gameplay/starport-convoy/godot/approved/390-art-c24-opening.png)

- 当前场景以[签收无字码头](../../../assets/art/journal-source/starport-convoy/interaction-redesign/dispatch-quay.png)为构图依据：弧形石岸把港湾水面收在左上角。铁路装卸坪沿岸有系缆桩和货箱，右上有磨旧斜纹，左下地灯和右下站棚窗格提供微弱暖光。原签收图为 852×1846，只作参考，没有放大充当原生底图。
- [背景清单](../../backgrounds/starport-convoy/manifest.json)记录四张新制原生 1536×1024 宽幅原画的 SHA、裁切和拼接位置。它们以 1:1 像素裁接成 1440×3116，仅接缝 24px 平滑混合；不进行上采样。720×1280 核心对应 `Rect2(0,278,1440,2560)`，上下各延展 278 原画像素。
- 岸线由 `sources/yard-quay-edge.png` 提供。原像素局部图集 `sources/yard-night-details.png` 补入系缆桩、水波、斜纹、木箱、地灯及窗格。漂移水纹向岸内缩 12 个原画像素，独立灯光层只取灯芯与窗格，地面的微光随原画保留。工具键提灯继续使用 `signal-play/tool-hint.png`。
- [切件清单](manifest.json)保留三辆车的常态、欢呼态与受阻困惑态、货箱、出口、信号灯、高架铜轨、检票铜章和棋盘石材。号码、归队次序、剩余轨道、出口文字及轨道连接由真实数据渲染。九张车厢共享轮轴锚点。困惑态的五官来自独立图层 `sources/oops-faces.png`。
- 站牌与状态签仅采样[共用目标纸卡](../star-chart-puzzle/goal_paper_card@2x.png)的纸芯，细铜框、深青标题带和动态文字由客户端分层绘制。撤销、提示共用灰褐缝线键面 `signal-play/leather-tool-disabled.png`，按压和禁用另行调色。底板、撤销图形及灯芯沿用共享皮革与图标，主键沿用深青暖铜包边。旧铺轨／拆轨工具图标及其运行副本、导入旁文件和缓存已退役，原道具 atlas 保留作为有效生产源；拆轨音效仍用于滑路回拆，不删除。
- 运行 `python3 art/ui/starport-convoy/build_layers.py` 可从 `sources/` 复现导出。`node godot/tools/sync_assets.mjs` 验证 SHA 后同步运行副本并清理已退役资源。高架轨和检票章仍由成果演出动态加载，不属于失活资源。
- [生成提示词](prompts.json)保留完整提示及输入参考；旧 `yard-style-study.png` 仅是设计来源。生产图已查看，最终小屏、标准屏整页效果以本轮 Godot 实采为准；本记录不代替运行和实体设备验收。
