# 倒计时／限步关卡验收

2026-10-22，规则见 [玩法说明](../../../docs/secondary-development/challenges.md)。

- `node-tests.log`：147 项通过，无失败／跳过。
- `browser-results.json`／`browser.log`：最终六关双宿主双尺寸 24 条流程通过，0 页面错误。
- `skill-client/`：指定游戏开发客户端截图与状态；已实际查看。
- `web-*`／`wechat-*`：第 7／11 关长短屏仪表、失败弹窗和航线截图；`wechat-*` 是浏览器中的微信适配层，不是手机截图。
- `fingerprints.json`：本轮运行源码及生成模块 SHA-256。
- `source-diff.patch`：相对冻结 30-rc1 的六个游戏源文件增量。
- `devtools-compile.txt`：微信开发工具本地编译后现场，存在 `worker path empty`，未写成零错误。
- `devtools-worker-source.txt`：只读提取本机安装工具两个模块的窄范围源码，含实际路径、行号与原模块 SHA-256。调取使用 Python 标准库解析 `/Applications/wechatwebdevtools.app/Contents/Resources/app.asar` 索引并按偏移读取；不是外部 GitHub 审计。仅确认抛错条件，未确认调用触发源与真机影响。

未做真机验收，未上传新二维码，未提审发布。测试最初的首帧等待问题已修正后全量重跑；本机 8765 服务已存在，最初沙箱检查不可访问，放行本地测试连接后复用，没有另开公开服务。
