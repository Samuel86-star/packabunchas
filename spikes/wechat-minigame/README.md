# 微信小游戏工程

微信开发者工具常驻正式客户端工程就是本目录。每次修改后在同一目录构建、编译，再按授权生成当前构建的真机预览。手机上的扫码预览对应出码时的构建。历史发布版本通过 GitHub Releases 查找。 [项目协作约定](../../AGENTS.md#工程入口与提交边界)

当前共享玩法、系统和界面说明见 [game-design](../../docs/game-design/README.md)。本地构建不等于上传、提审或线上发布。此前2026-10-30构建已通过开发者工具实际打包上传，版本1.0.1；用户已确认该体验版按钮顺序及跳转真机正常，用户于2026-10-30确认已提交1.0.1审核，尚未确认审核通过或发布，详见[上传验收](../../docs/review/release-readiness.md)。

## 构建与验证

在项目根目录执行：

```sh
node spikes/wechat-minigame/build.mjs
node --test spikes/wechat-minigame/tests/*.test.mjs
```

也可在本目录执行 `npm test` 或 `npm run check`。`build.mjs` 将 `demo/` 的共享模块生成到 `dist/`，复用船坞分包构建器导出五块牌、静音动效及既有路线素材。构建环境需要 Python 3 和 Pillow。各分包、字体、许可证与主包预算随构建校验。不要直接修改生成文件。

运行适配器仅在 `getAccountInfoSync().miniProgram.envVersion` 为 `develop`／`trial` 时返回 `advanceTime`；`release`、未知、缺失或 API 抛错均关闭。正常触控与帧调度不依赖此接口；测试夹具显式使用开发环境，`tests/` 不进入发布包。

`tests/context-recovery.test.mjs` 强制三轮后台上下文替换，检查新表面绘制、灯光渐变重建、状态保留和触控恢复。用户已在iPhone上按步骤完成后台30秒、锁屏60秒、后台30秒三轮恢复，均正常且没有重新启动，常规恢复验收通过。真机未确认系统实际替换Canvas上下文，替换路径证据来自自动回归。

## 手机音频诊断

当前为性能测量入口：`game.js` 尝试调用 `wx.setEnableDebug({enableDebug:false})` 关闭之前预览遗留的调试模式，并以 `audioDiagnostics:false` 启动。请重新生成预览二维码；默认不再出现手机调试面板或 `[music]` 事件流，也不以日志标记判断新版是否生效。若关闭失败／API缺失，游戏继续运行；面板仍出现时先反馈。

音频诊断能力仍保留在runtime，只有显式开启且为develop／trial时才生效；之前音频验收版本的诊断标记为 `music-home-ready-20261030`。音频恢复与iOS连续切歌策略不依赖诊断开关。性能对照与内存采样步骤见[真机性能验证](../../docs/review/device-performance.md)。

首页资源就绪、入场动画结束并完成绘制后，会在独立任务中自动尝试播放BGM，遵守已保存的音乐开关；后台、中断或销毁不发声。播放失败可在普通触摸时重试，无需先打开设置。网页入口仍保留交互启动。自动化检查已通过，用户对新版iPhone真机复测确认：首页完整显示后自动播放，切换关卡及返回航线也正常。前次已确认关闭音乐完全静音；最新用户按步骤确认首页／关卡／航线各60秒循环、三轮后台／锁屏恢复及静音返回均正常，无重新启动；其他设备及设备成本仍未验收。

此流程保持当前运行模式；未开启 `iOSHighPerformance`。手机面板API缺失或失败不会阻断游戏，可检查手机右上角开发调试入口。iPhone日志中的自动重播误暂停已修复并补三轮回归；切歌单次恢复已获真机确认；当前iOS连续切歌策略已获用户iPhone真机确认：入关／返回航线无断音，关闭音乐完全静音；额外前台播放成本仍未测量，首次SFX恢复的既有测试不代表此问题已修复。

## 资源维护

- 生产源图在 `assets/art/source/`、`assets/art/journal-source/` 与 `demo/assets/`；字体、音乐的授权及来源分别在 `assets/fonts/`、`assets/audio/`。
- 资源生成脚本：`assets/art/build-p1.mjs`、`build-linked-native.mjs`、`build-journal.mjs`。构建依赖本机现有 sips 与 pngquant。
- 运行图尺寸、裁剪倍率、来源与哈希以各素材目录 `manifest.json` 为准，预算以 `assets/art/resource-budget.mjs` 和构建输出为准，不维护过往体积数字。
- 加载底图与空白按钮随主包提供。暖光大厅由 `outdoor-*` 分包提供，`dock-assets` 承载大厅字体及授权，`linked-assets` 提供登船机台图。手记和旅程素材由 `journal-assets` 与 `journey-assets` 分包提供。运行时按实际图片宽高映射裁剪坐标，避免缩图取整造成边缘漂移。
- 旧环形大厅的画面、脚本和动效由独立构建 `node spikes/working-dock-static/build.mjs` 输出到 `spikes/working-dock-static/preview/`。默认构建提取设置图标后清理旧图册，Spine 运行库继续服务暖光大厅。

正式微信大厅在 `working-dock.journey.v1` 保存各线进度与最近游玩顺序。首次启动读取 `packabunchas.packing.slow.v1`，首次确认写入后从船坞记录恢复。船舱来源键缺失时，从 `packabunchas.rescue.wechat.v1` 只读迁移，保留旧字节与成果，写入及读回确认后才显示完成；损坏记录阻止覆盖。旧单题导入仅在旧主档为空时适用。本机 `project.private.config.json` 不提交。浏览器宿主验证不能替代微信实体手机检查；项目不保存开发者工具本机补丁、诊断或回退记录。

当前 packing 生产UI通过 `PACKING_CAMPAIGN → controller → packing-view/packing-draw` 接入，40个共享模块随构建导出；三级提示、原槽分页、舱角按下预览／松手提交使用同一规则内核。`journal-assets` 承载6张新图，`journey-assets` 加载实际 Packing Journal 字体与OFL。详见[本轮验收](../../docs/review/gameplay/packing/development-handoff.md)。本页此前1.0.1的上传与iPhone确认属于旧构建，不能代表本轮packing界面已经上传、提审或实体机验收。
