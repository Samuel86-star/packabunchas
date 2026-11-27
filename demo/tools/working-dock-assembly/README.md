# 环形工作船坞 · 独立装配小样

用户已认可近侧进舱的独立装配表现，本小样作为飞船与机械臂的动效对照基准。后续整页制作见[大厅完整动效方案](../../../docs/review/home/legacy-art/motion-design.md)。

从仓库根目录运行 `python3 -m http.server 8774 --bind 127.0.0.1`，打开[装配小样](http://127.0.0.1:8774/demo/tools/working-dock-assembly/)。可切换装配动作、洁净泊位、静态回拼和独立模块，可暂停、拖动时间及启用 320×568 大厅的实际局部比例。

预览使用官方 Spine Canvas 4.2.119，默认从固定版本 CDN 加载。已有同源运行库文件时，可用 `?runtime=/path/to/spine-canvas.mjs`。此工具独立于大厅及微信构建。

## 资产交接

- [来源和导出清单](../../../assets/art/journal-source/home/handmade/working-dock/assembly/manifest.json)记录首访母版、原画补绘、切图定位和文件校验。
- `berth-clean.png` 是 650×518 的洁净泊位。伙伴和画架保留在泊位中，并独立导出前景遮挡层 `berth-foreground.png`。`berth-reassembled.png` 是静态切图回拼。
- `parts/` 是 9 张独立透明切图。`source/cuts.json` 保存轮廓、顺序、母版裁切框和各关节定位。工具从近侧伸向舱内，两根钳爪都位于舱口前缘的前方，连续跨过边框。前后钳爪共用腕部骨骼。舱口补绘只用于原先被工具遮住的位置。右支座被伙伴遮住的部分为小样补绘，若日后露出需要再精修。
- `assembly.json` 是带有 `assemble` 动画的 Spine 4.2 JSON，和 `assembly.atlas`、`assembly.png` 配套供运行库使用。用 Spine 编辑器继续制作时，导入 JSON 并使用 `parts/` 作为图片目录。当前已使用官方运行库加载验证，编辑器导入和保存为 `.spine` 工程待验证。

## 本次验证

Chrome 使用本地官方运行库成功加载并播放约 2.85 秒的装配循环。静态运行帧与切图回拼的 RGB 平均绝对差为 0.013 色阶以内。对比待机与入舱帧，抽查的船壳及舷窗区域像素一致，工具与臂件区域随动作变化。已检查空泊位、静态回拼、独立模块及对位和入舱帧，实际小屏比例约为 221 像素宽。

工具接近舱口时，腕部通过肩、肘、腕的联动移到局部坐标 (408, 320)，钳爪朝向保持稳定，两个夹持点落在舱内开口中。1.07–1.53 秒保持接触姿态。禁用缓存的 Chrome 已逐帧采集接近、接触和退出，查看放大局部及实际小屏比例。预览数据请求采用 `no-store`，数据和图像带有 `aperture-entry` 修订参数。分层顺序、稳定接触和夹持点空间范围的回归检查可用 `node --test demo/tests/working-dock-assembly.test.js` 运行。

独立小样已交付。正式大厅接入、首访／回访播放规则和实体微信仍待游戏内验收。
