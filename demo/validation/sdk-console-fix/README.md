# SDK 公告本机补丁验收

- patch-tests.json / patch-tests-recheck.json：36 项行为验证，备份复验输出一致。
- handler-before.txt / handler-after.txt：两个公告处理器的精确改动。
- installation.json：备份位置、安装文件哈希、用户授权记录。
- signature-verification-before.txt / signature-verification-after.txt：修复前签名验证失败；经授权的本机签名验证通过。
- entitlements-after.txt：与备份中的 entitlements-before.txt 完全一致。
- announcement-fixed.png / console-after-preview.txt：真实 Preview 触发英文公告，Errors 0、Warnings 1，正常输出反引号文本。
- game-running.png：游戏进入第 4 关。仅局部交互验证，非真机或完整回归。
- phone-preview.png/txt：3978 KB，二维码 10/22 14:46 失效，未提审／发布。
- final-verification.json：备份、安装、游戏指纹边界。

原始错误取证保留于 ../sdk-preview-diagnosis/。大体积安装包备份在用户 Library/Application Support/CodexBackups，不进入游戏包或仓库。
