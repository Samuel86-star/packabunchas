# 星际拼客美术资源

[项目美术风格总纲](style-guide.md)从定稿首页提炼全项目共用的色彩、光影、材质、造型与动效原则。

优化后的美术资源按类型存放，再按页面或玩法分目录，例如 `concepts/home/`、`ui/gameplay/packing/`。

| 目录 | 内容 |
| --- | --- |
| `concepts/` | 整屏示意图、状态图及对应的来源记录和提示词 |
| `backgrounds/` | 拆分后的静态场景，如星空、窗框、泊位和前景 |
| `ui/` | 独立界面素材，如招牌底板、推荐签、图标和按钮 |
| `motion/` | 动效工程、分层部件、图集、逐帧交接与动效预览 |

设计说明链接到这里的对应概念稿，运行截图和验收记录保存在对应的评审目录。已接入素材随页面优化逐项迁移，同步更新素材清单、构建输入和文档链接，再验证对应构建。

## Godot 下的资源归属

`art/` 继续保存可修改的美术母版、拆件与交接。Loading 舱壁、Home 原画和动效切件、选关底图与徽章、玩法说明图示，都是 Godot 素材同步的输入。

| 内容 | 存放位置 |
| --- | --- |
| 正式原画、透明 UI 切件和认可美术设计稿 | 分别放 `art/backgrounds/`、`art/ui/` 与 `art/concepts/`。同时保留源层、挂点和导出依据。 |
| 动效原始切件、逐帧交接及现有 Spine 源和导出 | `art/motion/`。Godot 原生动画的工程时间轴随对应 `.tscn`、`.tres` 放在 `godot/scenes/`。 |
| Godot 运行素材 | `godot/assets/` 由同步脚本生成带来源与 SHA-256 的运行副本，导入缓存位于 `godot/.godot/`。制作修改从源文件开始。 |
| 低保真、产品规则及运行证据 | 低保真与规则维护在 `docs/game-design/`，运行截图与验收维护在 `docs/review/`。 |

部分已复用的字体、皮面、滑钮和局内素材仍读取 `assets/` 或 `demo/assets/` 的现有生产源。 [同步脚本](../godot/tools/sync_assets.mjs) · [Godot 工程及验收入口](../godot/README.md)

## 大厅

[1440×3312 正式无字原画](backgrounds/home/lobby-master.png) · [9:16 核心框与挂点标注图](concepts/home/lobby-master-guide.png) · [坐标与裁切](backgrounds/home/lobby-master.md) · [原画及分层来源](concepts/home/lobby-source.md)

首页 Spine 与逐帧交接集中在 `motion/home/`。[船舱 Spine](motion/home/packing.json) · [货车 Spine](motion/home/freight.json) · [浮舟 Spine](motion/home/skiff.json) · [首页动效交接](motion/home/lobby-motion.md)

[Godot 湖岸受光与铭牌排印](backgrounds/home/lobby-master.md#godot-受光与铭牌) · [微信五站铭牌排印](ui/home/lobby-plaques/plaques.js) · [Godot 首页验收](../docs/review/home/godot/README.md) · [微信首页验收](../docs/review/home/client-motion/README.md#暖光船坞)

[大厅设置图标](ui/home/lobby-plaques/settings.png)沿用正式首页定稿的 82×82 透明切件，最初裁自[旧环形大厅首访稿](../docs/review/home/legacy-art/lobby-first-visit.png)。正式微信构建直接读取独立图标。

## 加载页

[1440×3312 透明舱壁母版](backgrounds/loading/arrival-surround.png) · [窗景和各客户端 UI 来源](concepts/loading/source.md) · [暖金罗盘与入港动效](motion/loading/arrival.md) · [Godot 实采](../docs/review/loading/godot/README.md) · [微信实采](../docs/review/loading/runtime/README.md)

## 船舱拼装

[1440×3312 无字机库母版](backgrounds/packing/hangar-master.png) · [P04 挂点与 Godot P01 回拼](backgrounds/packing/hangar-master.md) · [P04 两档整屏回拼](concepts/packing/p04-hangar-master-review.png) · [P01 登船动效](motion/packing/p01-boarding.md) · [小屏提示对照](concepts/packing/p04-hints-320.png)
