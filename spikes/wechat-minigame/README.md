# 星际拼客 · 微信小游戏30关版本

用户于2026-10-22确认已提交审核。本地工程路径、AppID、基础库配置和个人开发工具配置保持原样；没有重新上传、提审或发布。

## 构建

```sh
# 在项目根目录执行
node spikes/wechat-minigame/build.mjs
node --test spikes/wechat-minigame/tests/*.test.mjs
```

也可以在本目录执行 `npm test` 或 `npm run check`。在微信开发者工具中继续使用本工程目录。

`build.mjs` 从 ../../demo/ 生成八个共享模块到 dist/，复制美术、音乐和完整 MIT 声明到包内，校验资源清单、哈希和预算。修改共享源码后必须构建，不要手动修改生成文件。资源源文件保留在 ../../assets/。

当前30关包括三个章节、六位伙伴、三张明信片，以及倒计时和限步挑战。存档键仍为 `packabunchas.rescue.wechat.v1`，保留旧版导入兼容。不含商城、广告或云存档。

## 验证及已知工具问题

- [挑战规则与验证](../../docs/secondary-development/challenges.md)
- [worker path empty 根因](../../docs/secondary-development/worker-path-diagnosis.md)
- [SDK公告语法错误的本机工具补丁与回退](../../docs/secondary-development/sdk-console-fix.md)
- [当前本地版本指纹与完整备份位置](../../releases/current-30/README.md)

浏览器宿主验证不等于实体手机性能测量。旧预览二维码仅作为诊断历史证据，不应当作当前有效预览。目录整理未改变运行代码、资源、平台配置或存档。
