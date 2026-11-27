# 暖光舷窗 · 母版与来源

正式加载套件使用首页暖光星际童话的哑光漆木、暖铜内衬和浅木色铭牌。舷窗与首页共享同一取景，青绿色窗框、深木色横梁和布面只画在前景，文字、真实进度、按钮状态及罗盘独立绘制。

| 制作资源 | 尺寸与定位 | 来源 |
| --- | --- | --- |
| [舱壁及透明窗孔](../../backgrounds/loading/arrival-surround.png) | 1440×3312，9:16 核心为原画像素 y=352–2911。两侧桥灯穿过同一个透明开口。 | 以确认的漆木稿 `exec-005df6fb-3ca4-477b-b46a-909411b80acc.png` 和正式大厅为参考，将上、窗沿、下三段原画分别做高清局部重绘。 |
| [窗外场景](../../backgrounds/home/lobby-master.md) | 完整复用大厅母版与 720×1280 布局变换。 | 正式暖光船坞的原画与上下接景。 |
| [重试键](../../ui/loading/retry.png) · [禁用面板](../../ui/loading/retry-disabled.png) | 724×191，透明，两档同像素锚点。 | `exec-8163b541-7251-4359-88a6-247e97744c67.png`，取首页铭牌的浅木色和薄铜边，禁用态采用同形的哑灰绿。 |
| [微信空进度槽](../../ui/loading/progress-track.png) | 522×24，透明，微信构建直接读取，填充长度由真实进度驱动。 | 来源为罗盘套件的[状态叠层](../../../assets/art/journal-source/loading/brass-compass/status.png)。 |

高清重绘使用上段 `exec-84625279-18c9-4c32-ba70-79e65693d490.png`、窗沿 `exec-74a23f78-9367-4e47-99cc-13e4588c7173.png` 与下段 `exec-0d799639-c5dd-4586-959a-8363d539b6c0.png`。提示要求正视镜头、同位置抛边与接缝、哑光漆木、薄黄铜内沿和收敛窗角暖光。重绘回拼时保留认可窗孔的边缘及桥灯出光位置，产出母版 SHA-256 `1eebe852b1503ad9c11f202ca47d34bff32852e67232263b80355d7ad6885e8b`。

微信运行包从母版合成 960×2208 首包 JPEG，按钮使用从 2× 原稿派生的索引色 PNG。品牌与状态沿用 [Star Journal 字体子集与授权](../../../assets/art/journal-source/loading/brass-compass/README.md)。 [微信导出入口](../../../docs/maintenance/repo-cleanup-audit.md#archive-1415) · [微信实采](../../../docs/review/loading/runtime/README.md)

## Godot 字标与内沿精修

- [窗沿叠层](../../ui/loading/window-lining.png)是 1174×1258 的 2× 透明素材。位置为母版像素 `[132, 434, 1306, 1692)`。从窗孔 alpha 提取边缘，在母版全不透明像素上绘制暖铜内沿与接触阴影，沿左上来光加强表面。透明开口、原画窗景和外框挂点保持不变。
- 用 [窗沿导出脚本](../../../godot/tools/export_loading_lining.py)重绘叠层。Godot 同步时把舱壁和叠层回拼为一张 1440×3312 运行贴图，登记窗沿源及输出哈希。 [同步入口](../../../godot/tools/sync_assets.mjs)
- 正面字标复用原字体、浅暖金渐变和薄铜底缘。进度槽由着色器绘制，以 434×56 逻辑单位围绕原中心布置，内槽琥珀填充读取真实资源进度。 [Godot 场景](../../../godot/scenes/loading/loading.tscn)
