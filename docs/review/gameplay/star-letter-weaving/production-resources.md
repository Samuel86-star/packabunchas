# 星讯编织台 · 生产资源验收

[生产资源清单](../../../../demo/assets/star-letter-weaving/manifest.json) · [材质裁切与绘制契约](../../../dev/gameplay/star-letter-weaving/ui-handoff/assets.md) · [星讯字形清单](../../../../assets/fonts/star-letter-weaving-copy.json)

四张独立材质、两份扩充 TTF 和 18 张透明成品部件已交付，并已接入独立微信试玩。资源清单记录源图、裁切、格式、尺寸、透明通道、体积、SHA-256、运行映射和实际主包体积；正式航线、部件美术逐项复核与实体微信仍分别待接入、验收。

## 四张材质

| 素材 | 源图裁切 `(x,y,w,h)` | 大小 | 裁切对照 PSNR |
| --- | --- | ---: | ---: |
| [暖纸](../../../../demo/assets/star-letter-weaving/warm-paper.jpg) | (6,6,615,615) | 99,800 B | 44.37 dB |
| [皮革](../../../../demo/assets/star-letter-weaving/leather.jpg) | (633,6,615,615) | 165,574 B | 40.49 dB |
| [牌背星空](../../../../demo/assets/star-letter-weaving/card-back-stars.jpg) | (6,633,615,615) | 130,515 B | 43.32 dB |
| [信封徽记](../../../../demo/assets/star-letter-weaving/envelope-emblem.jpg) | (633,633,615,615) | 141,579 B | 42.67 dB |

全部为 615×615 不透明 sRGB JPEG，按认可源图原尺寸裁切，用 Sharp 0.35.5 的 MozJPEG quality 94、4:4:4 编码。四张合计 537,468 B，全部解码为 RGBA 估算 6,051,600 B（5.77 MiB）。逐张打开检查边缘、纸纹、皮纹、星点和徽记，核对源图裁切与字样。信封保留认可的深青底，圆角由组件裁切。整页水彩星空继续复用既有背景。

## 字体与覆盖

| 字库 | 原码点 → 当前码点 | 本轮星讯覆盖 | 当前大小 |
| --- | ---: | ---: | ---: |
| [Star Journal](../../../../assets/fonts/star-journal.ttf) | 626 → 760 | 466 个正文、动态提示和共用文案码点，缺字 0 | 294,960 B |
| [Storybook Display](../../../../assets/fonts/storybook-display.ttf) | 105 → 208 | 143 个标题、主动作和页码所需码点，缺字 0 | 72,484 B |

覆盖三轮认可文案、22 关题名、现有提示与信文，S03 使用认可的三句。装饰图形由程序绘制。使用项目原版上游文件并核对 SHA-256，以 fontTools 4.68.0 运行现有子集构建流程。两份 OFL 和 Packing Journal 的文件哈希一致。逐码点对比旧字，原有 626 个 Star Journal 和 105 个 Storybook Display 字形轮廓及水平度量一致。两份字库合计净增 87,792 B。

## 检查结果

- **资源完整性通过。** 四个裁切位置、615×615 实际解码尺寸、JPEG 编码、无透明通道、文件大小和哈希与清单相符。原图与复用背景哈希一致。文件夹只包含清单和四张导出图。
- **字库与视觉小样通过。** 逐码点查实际 cmap，覆盖清单中的 S01–S22 和认可文案。Chromium 加载实际生产 JPEG 与 TTF，4 个标题／主动作区域和 2 个正文区域由指定随包字体绘制；浏览器报告这些区域没有平台字体回退。已打开小样检查字形与纹理。
- **静态预算测算通过。** 假设四张新图接入现有 `journey-assets`，加上现有材质、更新后的随包字体、两份许可证和入口，预计 1,349,192 B，项目上限 1,572,864 B，余量 223,672 B。主包、联动和旅途资源合计估算解码 19,247,412 B，含 journal 后合计 78,958,412 B，均通过项目现有预算函数。测算基于资源清单，实际分包、微信字库加载和设备峰值内存留待接入验证。
- **共用消费者回归通过。** `node --test demo/tests/packing-runtime-resources.test.js demo/tests/journal-home-view.test.js`，7 项通过。覆盖现有拼装资源和字体清单检查，以及大厅真实文案的字形覆盖。

## 当前独立试玩接入复核

- `spikes/wechat-signal/build.mjs` 已把四张 JPEG、18 张成品 PNG、两份 TTF、两份 OFL、既有水彩背景及三份既有音频显式映射到预览包；预览文件与生产源逐项 SHA-256 相同。`finish-components.js` 是源目录和预览包共用的实际 id／文件／九切片映射，资源测试同时核对清单字段。
- `resources.test.mjs` 另查星讯认可文案字体覆盖和实际主包预算。当前主包为 **1,732,843 B / 2,097,152 B**，余量 **364,309 B**；较接入前 **1,608,343 B** 增加 **124,500 B**。18 张 PNG 净文件量 102,767 B，解码 RGBA 估算 1,168,928 B。这是独立单包文件实测，不是正式航线分包、设备峰值内存或帧率验收。
- 浏览器运行记录与截图索引见[试玩验收](README.md#当前运行与视觉验收)。实体微信字体注册、分包加载和性能未执行；CLI 检查被 `IDE service port disabled` 阻断。
