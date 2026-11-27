# 手作界面字体

首页、航线、伙伴手记、相册和设置中的手写界面文字使用随包的 `star-journal.ttf`，不依赖电脑上的本地字体。字形覆盖批准界面稿、正式章节和伙伴文案；系统字体仍作为加载失败时的可操作回退。

来源：LXGW WenKai Regular，https://github.com/lxgw/LxgwWenKai ，2026-10-25 取得。完整上游下载地址和原文件 SHA-256 记录在 `manifest.json`。遵循 OFL-1.1，附完整版权和许可证 `OFL.txt`；修改后的子集改名 **Star Journal**，不沿用保留名称。

`journal-glyphs.txt` 是明确的字形清单，覆盖六页批准界面稿、正式章节和伙伴文案、收藏状态、功能键、页码、ASCII 和常用标点。上游不含 `✧`（U+2727），装饰星形应由矢量绘制。`build-subset.py` 以 fontTools 在构建环境中生成子集、改名、记录字形及哈希；不会安装系统字体。更新文案需要补入所需字符后重建：

```sh
python build-subset.py /path/to/LXGWWenKai-Regular.ttf
```

网页通过 FontFace 加载同一文件；小游戏在 journey-assets 资源分包准备完成后通过 `wx.loadFont` 加载同一随包字体，字体及 OFL 计入该分包预算。加载失败保留可操作的系统字体回退，并通过既有“画面未加载 · 点此重试”入口恢复。原生构建会核对字体及许可证哈希、计入旅途资源分包预算并显式保留许可证。字体的实际微信设备显示仍需手机预览确认。

正式船舱拼装另加载 `packing-journal.ttf`，注册名 **Packing Journal**；来源为 `assets/art/journal-source/play/packing/typography/` 的已交付子集，629 个生产交付码点，并补齐当前正式交互文案。与 Star Journal 同出 LXGW WenKai，保留同一份 OFL，不覆盖旧字体或以系统字体掩盖缺字。新增字体经同一 journey-assets 加载链、预算与失败重试接入；`manifest.json.additionalFamilies` 记录来源与码点，预算检查解析真实 TTF cmap 校验覆盖。`build-packing-subset.py` 以相同上游源哈希构建运行子集，生产预览字体不改写；`build-subset.py` 重建共用子集时同时重建此运行子集。

当前大厅实装复用 Star Journal（761 码点）；包括全部 60 题的真实下一站题名和进度保护文案，覆盖由 `demo/tests/journal-home-view.test.js` 从实际绘制文本验证。

共用设置正文也使用 Star Journal。新增「减少动态效果」所需的「态」由 `add-settings-glyph.py` 从仓库现有 Bridge Journal 子集补入：两者的原始 LXGW 源 SHA-256 相同，沿用 OFL，仅复制该字的独立轮廓和字宽，不替换已有字形。供字文件与哈希记录在 `manifest.json.supplementalGlyphSources`；后续从完整上游重建时，`journal-glyphs.txt` 已包含该字。`demo/tests/settings-materials.test.js` 检查全部设置正文与标题所需实际 cmap，正式构建继续核对字体哈希及包体预算。

大厅与船舱的标题、主按钮及导航另使用 **Storybook Display**（208 码点、72,484 字节）。它是 **Noto Serif SC 600** 的静态改名子集，使用真实的宋／明体轮廓与中等偏厚字重：横细竖粗、端正结构和三角收笔对应正式拼装大厅 `approved-lobby-reference.png` 与拼装 `board.png` 中已认可的字形特征。生成母版没有可验证的字体元数据，因此这是视觉特征接近的可分发字体，不宣称与母版完全同款。Ma Shan Zheng 的毛笔连写形态已被用户否定，不再作为本页标题和动作的基准。小字号说明、正文和进度保护文案继续使用文楷。`storybook-glyphs.txt` 显式列出运行文字与中点 `·`，覆盖检查读取实际 cmap，不依赖平台回退补足声明字形。

[星讯字形清单](star-letter-weaving-copy.json)记录三轮认可文案和 S01–S22 标题、提示、来信。两份字形输入已纳入所需码点，使用原上游版本重建，字库文件名和字体族名保持一致。星讯素材验收见[生产资源记录](../../docs/review/gameplay/star-letter-weaving/production-resources.md)。

官方分发来源为 [google/fonts 的 Noto Serif SC](https://github.com/google/fonts/tree/86aced91de05cd4f96a06838124cca45be337b2b/ofl/notoserifsc)，固定提交 `86aced91de05cd4f96a06838124cca45be337b2b`。变量源字体 `NotoSerifSC[wght].ttf` SHA-256 为 `050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9`。独立版权及 OFL-1.1 全文保存在 `storybook-OFL.txt`，SHA-256 为 `5e0da210fb04058a8c0087985d2d456b931c2579811a49655721d3cf0c36b6d6`，原字体不安装到操作系统。

重建运行 `python build-storybook-subset.py '/path/to/NotoSerifSC[wght].ttf'`（构建依赖 fontTools 4.68.0）。脚本核验源字体与许可证哈希，按文字清单裁剪，固定 `wght=600` 为无 `fvar` 的静态 TTF，保留原版权、改名并记录实际子集哈希。渲染仍以常规 face 加载这份真实轮廓，不合成粗体；family、文件名和微信加载接口保持不变。现有文楷重建脚本保留这个独立字体的清单。

选型实际对照过 Noto Serif SC 500、600 与 ZCOOL XiaoWei Regular，以及被否定的 Ma Shan Zheng：600 在手机字号下的竖画与收笔更清楚，500 偏轻；XiaoWei 的字面偏小、间隙偏松且缺中点，不用于此次交付。临时渲染比较图仅用于本轮检查，不作为新的设计母版或游戏素材。

浏览器 FontFace 与微信 `wx.loadFont` 都加载相同的 `storybook-display.ttf`。微信返回的真实注册名经 `setDisplayFont` 传给绘制器，不能假设系统会使用声明名称。此资源在大厅和拼装场景进入前必须成功加载，失败通过既有重试按钮恢复；三种字体和两份许可证均计入 journey-assets 分包预算。字体视觉还原和微信真机字形仍需整页验收，加载测试不等于审美通过。
