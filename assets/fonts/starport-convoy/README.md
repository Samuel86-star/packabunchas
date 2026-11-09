# 星港编队字体

`starport-journal.ttf` 是本玩法独立的运行字体，630个字形，覆盖当前HTML与JS中的全部中文。来源与正式游戏已有字体相同，原始文件SHA-256一致；子集改名为 **Starport Journal**，附OFL授权。原游戏 `assets/fonts/star-journal.ttf` 未修改。

构建：`python3 demo/tools/build-starport-convoy-font.py /path/to/LXGWWenKai-Regular.ttf`，需已有fontTools构建环境。脚本只写本目录，不安装字体。上游地址、源哈希、当前字形和资源哈希见 `manifest.json`。新增运行文案后应重建；发布包检查会拒绝缺失的中文字形。
