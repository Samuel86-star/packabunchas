# 星际拼客 · 微信小游戏60关开发版本

用户已确认第一版30关审核通过，当前 main 已接入60关供本地体验。本地工程路径、AppID、基础库配置和个人开发工具配置保持原样；没有重新上传、提审或发布。

## 构建

```sh
# 在项目根目录执行
node spikes/wechat-minigame/build.mjs
node --test spikes/wechat-minigame/tests/*.test.mjs
```

也可以在本目录执行 `npm test` 或 `npm run check`。在微信开发者工具中继续使用本工程目录。

`build.mjs` 从 ../../demo/ 生成25个共享模块到 dist/，复制美术、音乐和完整 MIT 声明到包内，校验资源清单、哈希和预算。修改共享源码后必须构建，不要手动修改生成文件。资源源文件保留在 ../../assets/。

### 正式联动素材打包

全关卡新界面及联动伙伴使用的13张材质由 `assets/art/build-linked-native.mjs` 离线生成：原图线性缩至约25%，再用 pngquant 3.x 以质量70–90量化；浏览器原图不改。生成清单 `assets/art/linked-native/manifest.json` 逐张记录原始/输出宽高、X/Y裁剪倍率、字节数及原图和产物SHA-256，构建会重新核对这些字段。具体尺寸为：控制台1536×1024→384×256；宽船壳1341×1173→335×293；伙伴A–G各1254×1254→314×314；turn-0为1054×1493→264×373；turn-1和turn-3各1493×1054→373×264；turn-2为1024×1536→256×384。运行时按 `image.width / sourceWidth` 与 `image.height / sourceHeight` 分别缩放源裁剪坐标，避免整数取整造成边界漂移。

微信构建把13张材质和原有 `assets/art/p1/hull.png` 放入 `linked-assets` 分包；主包不再重复携带该船壳。启动时先通过 `wx.loadSubpackage({name:'linked-assets'})` 加载分包，再以 `linked-assets/assets/...` 解析这些图片。2026-10-24实测：主包预算口径3,760,509 B，低于原3.75 MiB上限171,651 B；分包图片453,782 B，连同入口文件453,827 B，低于512 KiB上限70,461 B；全部运行图片估算解码33,450,644 B（31.90 MiB），低于32 MiB上限103,788 B。构建和测试都会拒绝未知文件、缺失文件、陈旧哈希或任一预算超限。

分包方案参考腾讯云官方镜像的[小游戏分包加载说明](https://intl.cloud.tencent.com/zh/document/product/1219/68072)，其中说明由主包调用 `wx.loadSubpackage` 按需下载和加载分包。本次取证环境无法打开 `developers.weixin.qq.com` 对应原站页面，因此这里只把镜像用于确认加载机制；包体和解码上限仍以本项目更严格的本地预算及微信开发者工具实际构建结果为准。

当前60关包括六个章节；保留前30关的六位伙伴、三张明信片及倒计时和限步挑战，第31—40关加入联动船舱。41—50关加入双重型装载与接力，51—60关加入换班、恢复联动和临时停靠，50关通关存档会继续到51关。存档键仍为 `packabunchas.rescue.wechat.v1`，保留旧版导入兼容。不含商城、广告或云存档。

## 验证及已知工具问题

- [挑战规则与验证](../../docs/secondary-development/challenges.md)
- [worker path empty 根因](../../docs/secondary-development/worker-path-diagnosis.md)
- [SDK公告语法错误的本机工具补丁与回退](../../docs/secondary-development/sdk-console-fix.md)
- [当前本地版本指纹与完整备份位置](../../releases/current-30/README.md)

浏览器宿主验证不等于实体手机性能测量。旧预览二维码仅作为诊断历史证据，不应当作当前有效预览。新增关卡见 [51—60关设计与验证](../../docs/secondary-development/levels-51-60-design.md)。此前整合验证见 [40关验证记录](../../docs/secondary-development/production-40.md)。
