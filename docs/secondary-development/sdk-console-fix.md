# SDK 公告脚本本机修复（已应用并验证）

2026-10-22。用户要求真正修复 `missing ) after argument list`，本轮不提审。

## 当前结果与边界

用户已明确同意备份并应用本机补丁。**补丁已写入微信开发工具 2.02.2609231 RC，完成本机签名、重启和真实预览验证。** 游戏源码、运行包和配置的 17 个指纹保持不变；未提审／发布。

- 36 项解析和实际输出验证通过。
- 重新执行「Preview」，上传成功；原先导致语法错误的英文 HarmonyOS 公告（包含反引号）现已正常输出。控制台显示 **Errors: 0, Warnings: 1**；剩余一条是正常的中文 HarmonyOS 公告。
- 保留日志状态，实际触摸进入第 4 关成功；没有清屏、屏蔽日志或吞掉错误。只做局部运行检查，未重跑全部游戏回归，也未取得真实手机日志。
- 新预览包 **3978 KB**，二维码有效至 **10/22 14:46**。与旧 3979 KB 为不同工具版本生成的包体显示值；17 个项目指纹不变，未声称逐字节核验上传二进制包。
- [公告正常输出截图](../../demo/validation/sdk-console-fix/announcement-fixed.png)、[控制台记录](../../demo/validation/sdk-console-fix/console-after-preview.txt)、[关卡运行](../../demo/validation/sdk-console-fix/game-running.png)、[新预览二维码](../../demo/validation/sdk-console-fix/phone-preview.png)。

检查期间，实际工具从 2.02.2608070 Stable 切换为 2.02.2609231 RC。本轮助手只点击「检查更新」、下载／解包官方包以检查源码，没有点击「立即更新」或运行安装器；不认领这次升级操作。补丁的旧版本哈希保护正确阻止了继续使用旧版模块，之后按当前 RC 源码重新验证。

RC 原应用具有 TeamIdentifier `FN2V63AD2J`、hardened runtime 标志。用户授权后，局部替换 ASAR 并重建本机 ad-hoc 签名，保留 identifier、原 entitlements、runtime 和 flags；权限逐字比对不变。`codesign --verify --deep --strict` 通过，说明当前本机签名与文件一致，**不等同于腾讯官方签名**。未关闭 Gatekeeper／SIP／ASAR 校验，也未重签嵌套框架或 Helper。

补丁写入前 `codesign --verify --deep --strict` 已返回 invalid signature，原始输出单独保留，不把旧状态说成补丁造成。首次启动操作等待超时，第二次重新观察确认工具正常启动，未额外重编译消错。

## 原因和修复范围

原始诊断见 [SDK 错误取证](sdk-preview-diagnosis.md)。本机工具 `app.asar!/js/ec47af446e9b00662a56ff4e03114ca8.js:2` 中，`CODECHECKER_CONSOLE` 及同调用链的 `CODECHECKER_COMPILE_CONSOLE` 把公告 `o.msg` 直接嵌入生成代码的模板字符串。公告自带的反引号会截断字符串，`${…}` 也可能被当作模板表达式。

补丁只对这两个处理器的文字和等级字符串使用 `JSON.stringify(String(...))`，作为 JavaScript 字符串字面量写入生成代码。保留原有日志等级分支、分组、编译阶段去重和错误显示，不通过吞错／清日志／移除公告来消除报错。

[修复前处理器](../../demo/validation/sdk-console-fix/handler-before.txt) → [修复后处理器](../../demo/validation/sdk-console-fix/handler-after.txt)。缩减生成脚本的缩进、在模块末尾补空格，保持模块字节数、所有 ASAR 偏移及其他文件正文不变；同步更新该模块 SHA256 完整性字段。不是关闭完整性验证。

## 已做验证

应用前运行 `node demo/validation/sdk-console-fix/prepare-and-test.mjs`；应用后复验原始输入时运行 `node demo/validation/sdk-console-fix/prepare-and-test.mjs --from-backup`（只读备份并重新生成 `/tmp` 候选，不重复修改安装包）。

- 从实际安装包读取目标模块，核对 SHA256 为 `72a85bafc0572da92e11b0cf94871530c0157f00c6f834c009df0a8cc26e54e1`，仅支持此次已审阅 RC 模块。
- 原处理器使用之前抓到的真实公告，复现原语法错误。
- 两个处理器 × 三种等级 × 六种文本共 36 个用例，验证生成脚本可解析、实际输出文本完全一致、`${…}` 不执行。
- 其他 ASAR 文件正文逐字节保持一致；候选包仅写到 `/tmp/wechat-sdk-console-fixed.asar`。
- [测试结果和修复前后哈希](../../demo/validation/sdk-console-fix/patch-tests.json)。安装后再次核对安装文件哈希与测试候选一致，备份文件哈希、游戏 17 个指纹全部通过；见 [最终验证](../../demo/validation/sdk-console-fix/final-verification.json)。

## 官方更新检查

通过开发工具「检查更新」读取 [2.02.2609231 RC 官方更新说明](https://developers.weixin.qq.com/community/minihome/doc/00068ef82e82d01630c5a05cd66401)，仅下载其 Mac ARM 安装包并解包读取源码。相关处理器仍含同样的未转义插值；下载包目标模块与当前安装 RC 模块内容一致。未依据“升级后控制台暂时没有错误”宣称修复。

调取方式：官方页面给出的 `devtools.wxqcloud.qq.com.cn/WechatWebDev/release/be1ec64cf6184b0fa64091919793f068/wechat_devtools_2.02.2609231_darwin_arm64.pkg`，`curl` 下载到 `/tmp`、`pkgutil --expand-full` 解包，Python 读取 ASAR 索引及目标模块。下载包签名检查未通过，未运行该安装器。来源为官方发布的二进制包内本地源码，不是 GitHub 二手文章。

## 备份与回退

持久备份位于：

`/Users/maerun/Library/Application Support/CodexBackups/wechat-devtools-sdk-console-20261022-2609231`

备份包含原始 `app.asar`、主可执行文件 `Electron`、`_CodeSignature/CodeResources`、`Info.plist` 和 SHA256 清单。没有把 235 MB 工具备份放进游戏仓库或小游戏包。

先正常退出微信开发工具，再执行：

```sh
python3 '/Users/maerun/Library/Application Support/CodexBackups/wechat-devtools-sdk-console-20261022-2609231/apply-local-patch.py' --restore
```

回退前校验备份哈希和当前补丁 ASAR，回退后核对四个文件逐字节恢复。若官方更新已替换安装包，脚本会拒绝跨版本回退，避免混装；请保留官方新版并重新判断是否仍需此补丁。官方更新可能覆盖本机修复，不能保证补丁永久有效。

[应用记录](../../demo/validation/sdk-console-fix/installation.json)、[签名验证](../../demo/validation/sdk-console-fix/signature-verification-after.txt)。本轮校验了备份完整性，没有为演示而实际回退再安装一次。
