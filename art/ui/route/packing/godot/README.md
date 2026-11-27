# Godot 船舱选关 · 静态徽章图集

`trim.png` 在 2× 画布上调用 P2 机械外饰源及 P4 共用徽章绘制器导出。第一行是已通、当前、未解锁、小节未解锁，第二行是三种导轨接头。每格 192×192 像素，盘心或接头轴为格内 (96, 86)。关号和「出发／继续」由 Godot 排印。底盘、挂件及动作签仍沿用 P4 共用占位。

出图时使用已有 `@napi-rs/canvas`，必要时通过 `CANVAS_MODULE` 指定其入口，然后执行导出脚本。Godot 常规同步直接复制图集。 [P2 源](../source.mjs) · [P4 徽章源](../../../../../demo/packing-route-badges.js) · [导出脚本](../../../../../godot/tools/export_packing_route_ui.mjs)

里程碑使用 [短铜管与信号灯 SVG](milestone_pipes_lamp.svg) 的 256×168 透明输出。上下各 84 px 分别为暗和亮，局内按 128×42 的基准绘制，关牌覆盖管口。泊位 [彩旗 SVG](berth_bunting.svg) 输出 300×72，铺在完成泊位上沿。两张导出由 Godot `Image.load_svg_from_string()` 按原尺寸栅格化。运行副本与来源哈希随 [Godot 资源同步](../../../../../godot/tools/sync_assets.mjs) 生成。
