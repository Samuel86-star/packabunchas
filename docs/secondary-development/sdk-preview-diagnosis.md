# 微信预览两条 SDK 错误：根因与影响

2026-10-22；候选版本 `30-rc1-20261022`。本轮只诊断、保留证据及补充记录，没有改游戏或安装的开发工具，没有清控制台、重新编译消除错误、清存档、提审或发布。

> 后续处理：2026-10-22 经用户授权，已在当前 2.02.2609231 RC 应用可回退的本机补丁，真实预览时原公告正常输出，错误为 0。详见 [修复和回退记录](sdk-console-fix.md)。本文以下保留修复前取证，不将历史状态重写为已修复。

## 结论

根因已定位到 **微信开发工具的公告脚本生成器未转义反引号**。点击预览时，工具把英文 HarmonyOS 公告直接嵌入 JavaScript 模板字符串；公告里 `wx.getDeviceInfo()` 两侧也带反引号，提前结束了字符串，产生 `missing ) after argument list`。这不是游戏调用该 API 出错，也不是关卡代码缺少括号。

现场版本为 macOS 微信开发工具 Stable **2.02.2608070**，基础库 **3.17.4**。结论限于本次捕获的两条同文案错误，不泛化为所有 `appServiceSDKScriptError` 都可忽略。

## 证据链

1. 点击预览后，在 Electron Isolated Context 捕获执行异常；调用参数为 `executeJavaScript`，被执行的字符串带 `//# sourceURL=ide:///console/5`。暂停位置为 Electron IPC 执行桥 `node:electron/js2c/sandbox_bundle:2:127952`。见[暂停现场](../../demo/validation/sdk-preview-diagnosis/paused-1.txt)及[完整提取记录](../../demo/validation/sdk-preview-diagnosis/capture-1.txt)。
2. [Local] [捕获的实际脚本第 5 行](../../demo/validation/sdk-preview-diagnosis/injected-console-5.js#L5)为 `console.warn(` 加模板字符串；英文公告内部的反引号未转义。第 7、9 行重复同一文本；即使运行时只选择一个分支，整个脚本也必须先通过解析。
3. [Local] [本机工具源码摘录](../../demo/validation/sdk-preview-diagnosis/tool-source-evidence.md)：`app.asar!/js/ec47af446e9b00662a56ff4e03114ca8.js:2` 的 `CODECHECKER_CONSOLE` 将 `o.msg` 直接插入反引号；`js/d2d45076086982bd799c7ffcbe61b97e.js:2` 为脚本加上 `ide:///console/N` 并执行；`js/da9d95de77b628203ab685582a313e4c.js:2` 的 `doConsole` 将本地化公告 `consoleText` 传给这个显示模块。摘录注明原模块 SHA-256 和位置，来源是本机已安装工具，不是网络文章推断。
4. 独立对捕获脚本执行 `node --check`，复现完全相同的语法错误；仅将公告内部的反引号转义，解析通过。见[原始结果](../../demo/validation/sdk-preview-diagnosis/syntax-check.txt)。可在仓库运行 `node demo/validation/sdk-preview-diagnosis/reproduce.mjs` 重验；只解析，不执行捕获脚本，不修改工具。
5. [两条完整报错堆栈](../../demo/validation/sdk-preview-diagnosis/error-stacks.txt)都包含 SDK `errorReport`／事件派发和 Electron sandbox 执行桥。本次一个预览动作伴随两条报告，捕获到上述失败脚本；未继续追踪 SDK 内部重复上报的所有分支，因此不把“双报的内部机制”写成已完全证明。`WAGame.js:1` 是报告出口，不能据此归因到游戏源文件。

## 真机和提审影响

- **开发工具：**公告脚本打印失败，产生红色错误。预览上传仍成功，显示 3967 KB。在保留两条错误、不重新编译的状态下，实际触摸进入第 4 关，并打开、关闭提示弹窗成功；见[进入关卡](../../demo/validation/sdk-preview-diagnosis/game-running-with-errors.png)和[提示交互](../../demo/validation/sdk-preview-diagnosis/hint-with-errors.png)。最后仍为 2 错误、1 提示，未通过清屏掩盖。
- **发行代码边界：**微信工程的 54 个归档文件与冻结候选 SHA-256 一致；10 个运行 JS 文件语法检查全部通过；工程文本中没有这段英文公告、`ide:///console/` 或 `CODECHECKER_CONSOLE`。见[核对结果](../../demo/validation/sdk-preview-diagnosis/package-boundary.json)。本轮没有反解 wxapkg，不能把这项检查称为逐文件核验上传二进制包。
- **真机判断：**已抓到的失败路径由桌面 IDE 的 Electron 注入产生，并非项目随包脚本。依据这条执行边界，预计这两条特定错误不会随游戏在手机上执行；本轮没有取得真实手机日志，不能代替 iOS／Android 验收，也不保证其他故障不存在。
- **提审判断：**目前没有证据将这两条工具公告错误列为游戏修复或提审阻断项。预览上传成功也不等于审核通过；后台要求与真机验收仍按候选清单确认。后续若手机出现同名 SDK 错误，需要按其真实堆栈重新诊断，不能套用本次结论。

## 处理建议和保留边界

游戏无需为了它删除 `wx.getDeviceInfo()`、吞异常或改变玩法。正确修复位置在开发工具的脚本生成器：将公告作为安全序列化的字符串传入（例如 `JSON.stringify`），而不是直接嵌入模板字符串；是否由官方后续版本修复尚未验证。本轮没有擅自修改安装包或升级工具。

已恢复诊断时临时开启的异常暂停开关，控制台回到 `top`，两条错误现场保留。自动化单击未立即完成导航，使用完整触摸手势后进入关卡；不把前者当作游戏死锁证据，也不把这次局部交互替代完整真机回归。

以上为当时诊断记录。旧候选归档已按用户后续要求删除；本报告作为保留的故障根因证据，当前恢复快照见[当前基线](../../releases/current-30/README.md)。
