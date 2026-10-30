# 飞船与机台生产材质

当前使用 `hull-wide.png`、`boarding-console.png` 和 `navigation-controls.png`。浏览器读取源图，微信读取构建后的优化材质；运行清单及哈希见 `assets/art/linked-native/manifest.json`。

- [机台来源与提示](boarding-console.md)
- [导航材质来源与提示](navigation-controls.md)
- 短宽舱图（6×3 双舱关用，舱口 2:1）：[规格与出图提示词](hull-wide-short.md) · 几何参考 `hull-wide-short-guide.png` · 验收 `python3 check-short-shell.py`。运行时按舱口宽高比 > 1.6 自动选图，缺图回退 hull-wide.png
- 飞船参考：[认可的局内概念](../../../assets/art/reference/concepts/xingji-pinke-play-direction.png)。源图由内置 imagegen 生成，原输出 exec-45bf1ef0-9db9-4d33-9ff5-1425d3be39ee.png。运行时保留装饰完整等比段，仅延展连接区域，避免船壳被压扁。

## 飞船生成提示

最终提示词（参考为原始局内概念图）：

Create one production game spacecraft frame sprite using this reference as style reference, NOT a screenshot. True transparent background and true transparent central opening. No words, no UI buttons, no characters, no tiles. Match the reference's soft sculpted cream porcelain, subdued turquoise enamel, amber lights, warm shadows and matte toy-like material, avoid mirror chrome or saturated neon. IMPORTANT: Redesign the body for a HORIZONTAL dual-cabin opening 7 units wide and 3 units tall. The inner opening must be a clean rectangular hole with straight horizontal and vertical sides, only slightly rounded corners, width/height exactly 7:3. The hole spans about 74% of full ship width. Despite this wide aperture the OUTER SHIP must remain a substantial tall rounded vessel, overall width/height about 1.15:1, NOT a flattened saucer or thin picture frame. A tall rounded upper dome with a large dimensional ivory five-point star on teal enamel, cream shoulders. The upper structure above the hole is about 34% total height. Below the hole show a generous 24%-height lower engine section and central boarding ramp, two visible downward thrusters. Narrow rounded teal side pods flanking the hole, small cream side fins, symmetrical. Front orthographic view with shallow depth, all three-dimensional details stay intact and not squashed. Crisp clean alpha silhouette, tightly framed, entire spaceship visible. Single isolated empty hull asset only.
