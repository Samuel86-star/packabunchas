# 船舱拼装起飞切件

以下纹理用于 Godot 通关演出。同步映射和运行文件 SHA-256 由 [资源同步脚本](../../../../godot/tools/sync_assets.mjs) 生成。分层、时序与撤出行为见 [分级起飞定稿](../../../motion/packing/tiered-takeoff.md)。

| 切件 | 生产来源与处理 |
| --- | --- |
| `steam_puff.png` | 内置 imagegen，以 [共用水彩星空](../../handmade/watercolor-sky.png) 为笔触参考。按可见 Alpha 裁边，缩为 240×74，保留透明边距。运行时为八团蓄力蒸汽和两股尾烟共用一张切件。 |
| `sky_breakout.png` | 内置 imagegen，以 [水彩星空](../../handmade/watercolor-sky.png) 和 [机库原画](../../../backgrounds/packing/hangar-master.png) 为色调参考。输出裁为 864×1536，只在破云镜头内铺设夜空。 |
| `ship_distant_single.png`、`ship_distant_wide.png` | 使用 Godot `Art.draw_hull` 从 [单舱](../../../concepts/packing/p04-harbor-cabin.png) 和 [宽舱](../exports/cabin/wide-shell.png) 原始船壳渲染。透明 256×192 画布上绘制合门、暖窗及尾灯，按 Alpha 外接框裁切。 |
| [`takeoff.wav`](../../../audio/packing/takeoff.wav) | 当前由 [正式音频构建器](../../../audio/build_storybook_audio.py) 生成；参数、字节与哈希见 [来源清单](../../../audio/packing/sources.json)。旧合成配方已清理，重建以正式构建器为准。 |

## 蒸汽提示词

```text
A single isolated watercolor steam tuft sprite, game VFX bitmap, actual transparent RGBA background, centered and fully inside generous transparent margins. Landscape oval direction, asymmetrical and elongated left-to-right like one compact drifting low cloud, a few naturally overlapping irregular soft-edged watercolor lobes with lively broken feathered edges. Creamy ivory muted opaque center and very pale honey warm lower edge; matte real paper watercolor pigment granulation, very soft silhouettes, deliberately restrained and light but clearly readable at 45–85 px. Match the attached star-harbor game art references for tactile grain and antique twilight palette, don't copy scenery from them. Only one steam tuft, monochrome, no ground, no shadow beneath the object, no text, no glow, no spherical plastic or volumetric 3D. The transparent empty margin must be true alpha.
```

## 夜空提示词

```text
Full bleed vertical 9:16 watercolor environment tile for a handmade vintage space diary game takeoff. Use the watercolor reference strictly for medium, pigment, paper and color. Use the hangar image for dark deep teal ambience only. Entire canvas is deep petroleum teal night sky with an open uninterrupted dark central gap and slight textured blue-green washes. Only the lower left and right outer corners have restrained warm ivory watercolor cloud banks reaching upward, with a broad escape gap in the lower center. A few small subdued warm ivory/gold painted stars, no large stars or flares, handcrafted matte natural pigment, quiet and light at lower corners, low overall saturation. No roof, architecture, moon, horizon, rocket, foreground, hard lines, high gloss, lettering or borders. This is the empty airborne sky backing behind a separate animated ship.
```
