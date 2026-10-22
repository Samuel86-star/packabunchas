# 30 关提审复核证据 · 2026-10-22

对象为移除两个实验模块后的正式 30 关。没有修改产品运行源码、用户存档或上传新包。

## 本轮重新运行

| 命令／范围 | 结果 |
| --- | --- |
| `node spikes/wechat-minigame/build.mjs` | 成功，8 模块，资源账本 3,899,246 B；与已有产物一致性测试通过 |
| `node --test demo/tests/*.test.js` | [45/45](shared.log)，失败／跳过均 0 |
| `node --test spikes/wechat-minigame/tests/*.test.mjs` | [92/92](native.log)，失败／跳过均 0 |
| `demo/tests/human-input.mjs` | [30 关报告](human-input.json)：330 次鼠标、330 次触摸、60 次提示检查、5 条拖放边界链路；失败 0、页面错误 0 |
| `demo/tests/samples.mjs` | [48 次通关](campaign.json)：19–30 × 网页／微信浏览器适配宿主 × 320×568／428×926；自然合舱／点火／升空各阶段存在，24 换星、30 收尾、三张相册、重载续玩均通过，错误 0 |
| `demo/tests/journey.mjs` | [11 条旧档、收藏和续玩路径](journey.json) 通过，页面错误 0 |
| `demo/tests/music-browser.mjs` | [双宿主音乐检查](music.json) 通过：38.4 秒实际解码循环、0.28 音量、单实例、静音重载；网页前后台恢复；错误 0 |

浏览器脚本通过 Node `--experimental-loader=/tmp/packabunchas-playwright-loader.mjs` 使用已安装的 Playwright；测试服务只监听 `127.0.0.1:8765`。首轮浏览器启动时旧本地服务已退出，发生 `ERR_CONNECTION_REFUSED`，已停止该轮并恢复服务后全量重新运行成功；没有修改游戏或测试断言。Node 的 experimental-loader 提示为测试环境警告。

这些是自动脚本按既定解法操作，不是自然玩家发现感或手机性能证据。微信浏览器适配宿主也不等同微信真机。

## 界面与工具观察

实际打开并检查本轮短屏第 30 关及回声星明信片截图，未见裁切、遮挡或奖励不可达。

[第 30 关短屏](level30-short.png) · [回声星明信片短屏](postcard-short.png)

只读查看微信开发工具 Stable 2.02.2608070／基础库 3.17.4：当前 Errors 0、Warnings 1，警告内容为基础库 HarmonyOS 支持提示。没有清控制台、清存档、上传或重编译来消除本轮错误；本轮未复现上一轮上传后 SDK 错误，根因仍未确认。工具保留的 3966 KB 是上一轮成功预览的包大小。

后台读取被站点安全策略阻止，未绕过；账号基本资料、适用资质和提审条件未核验。自动测试不替代 iOS／Android 同版持续体验。

七尺寸布局采用同一运行版本的[上一轮证据](../campaign-only/README.md)，本轮没有重新声称跑完全部布局矩阵。

## 版本与发行缺口

[46 文件指纹](candidate-files.json)，清单 SHA-256：`02703a9ca325706b0f929258f40c9829e8575b285e28b6d1f1827cb6568115bb`。包含共享运行源码、原生入口／构建配置、生成输出、运行资源及 manifest；不是完整备份。最终补许可声明后需重新生成候选指纹。

`git diff --check` 未通过：已有根 `Readme.md` 第 1–7 行 CRLF 被报尾空白，本轮未格式化。主要新增项目目录仍未被 Git 跟踪，因此只看 `git diff` 不能代表全部候选内容。

详见[提审前复核与收尾顺序](../../../docs/secondary-development/pre-submission-30-review.md)。
