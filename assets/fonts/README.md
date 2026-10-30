# 手作界面字体

首页、局内、航线、伙伴手记、相册和设置中的手写界面文字使用随包的 `star-journal.ttf`，不依赖电脑上的本地字体。字形覆盖批准界面稿、正式章节和伙伴文案；系统字体仍作为加载失败时的可操作回退。

来源：LXGW WenKai Regular，https://github.com/lxgw/LxgwWenKai ，2026-10-25 取得。完整上游下载地址和原文件 SHA-256 记录在 `manifest.json`。遵循 OFL-1.1，附完整版权和许可证 `OFL.txt`；修改后的子集改名 **Star Journal**，不沿用保留名称。

`journal-glyphs.txt` 是明确的字形清单，覆盖六页批准界面稿、正式章节和伙伴文案、收藏状态、功能键、页码、ASCII 和常用标点。上游不含 `✧`（U+2727），装饰星形应由矢量绘制。`build-subset.py` 以 fontTools 在构建环境中生成子集、改名、记录字形及哈希；不会安装系统字体。更新文案需要补入所需字符后重建：

```sh
python build-subset.py /path/to/LXGWWenKai-Regular.ttf
```

网页通过 FontFace 加载同一文件；小游戏在 journey-assets 资源分包准备完成后通过 `wx.loadFont` 加载同一随包字体，字体及 OFL 计入该分包预算。加载失败保留可操作的系统字体回退，并通过既有“画面未加载 · 点此重试”入口恢复。原生构建会核对字体及许可证哈希、计入旅途资源分包预算并显式保留许可证。字体的实际微信设备显示仍需手机预览确认。
