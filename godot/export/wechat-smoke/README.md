# Godot 4.7.2 微信小游戏冒烟

冒烟包复用现行 Loading、Home、设置和一条音乐。保留五个站点槽位与原始索引，其中四个开放站点热区触发隔离广告 Mock；陨石立交暂时隐藏，石桥及原牌匾位置点击不弹出 notice。正式玩法与冒烟工程使用各自的资源入口和存档。

## 构建和导入

1. 从 [Godot 4.7.2 官方归档](https://godotengine.org/download/archive/4.7.2-stable/) 获取标准 Export Templates。可以在 Godot 的导出模板管理器安装 `.tpz`，或从中提取 `templates/web_nothreads_release.zip` 并传入其绝对路径。
2. 在仓库根运行 `node godot/tools/sync_assets.mjs`（已有同步资源时可直接构建），然后运行下列命令。单独修改宿主可用 `node godot/export/wechat-smoke/build.mjs pack` 复用已导出的 Web 产物。

```sh
node godot/export/wechat-smoke/build.mjs build /absolute/path/web_nothreads_release.zip
node --test godot/export/wechat-smoke/host/tests/*.test.cjs
```

3. 用微信开发者工具的「小游戏 → 导入」打开 `generated/wechat/`。首次构建可用环境变量 `WECHAT_SMOKE_APPID` 填入你有权预览的小游戏 AppID。已生成的工程在开发者工具里切换 AppID。游客 AppID 供本机尝试，真机预览需要有效 AppID 与账号权限。
4. 如遇黑屏，保存故障弹窗与 vConsole 最后一个启动事件。可用「真机调试」采集实时日志。
5. 「编译」检查 `godot_scene_ready`，然后用「预览」在 iPhone 和 Android 微信扫码。记录机型、系统与微信版本、扫码到首帧和 Home 可点的耗时、帧率、iOS 峰值内存、音乐外放和切后台恢复。点齿轮切换偏好，退出小游戏后重进，确认偏好恢复。船舱拼装会显示「入口测试通过」。四个开放按钮按星讯、星图、船舱、星港顺序模拟完成、提前关闭、完成、完成。`scene_ready` 上报 `stationCount: 4` 和 `stationSlots: 5`。无填充与超时继续由独立 Mock 回调定向测试覆盖，包括终态回调去重；它们不需要隐藏的陨石立交入口。原生 headless 仅验证场景和独立回调，不代表真实广告成功或微信真机通过。日志分别记录 `host_startup_painted` 正式舷窗、`loading_frame_drawn` Godot 首帧、`godot_scene_ready` 大厅和逐项资源耗时。

`generated/web/` 是原样 Web 导出，需要由本机 HTTP 服务器提供（`game.html`）。`generated/wechat/` 使用微信分包。可选的 `node godot/export/wechat-smoke/build.mjs host` 生成只含 39 字节 WASM 探针和 2D 诊断画布的 `generated/wechat-probe/`。

### 纹理与舷窗底图

默认使用 WebP 0.84 导入大厅底图与舷窗。设置 `WECHAT_SMOKE_TEXTURE_PROFILE=etc2` 可用 ETC2 导入大厅底图、舷窗和六张动效图。水面、暖灯等柔边遮罩继续用原编码。设置 `WECHAT_SMOKE_TEXTURE_PROFILE=basis` 可单独对照大厅底图。导入设置与大厅场景的延后加载改动都写入临时 Godot 项目。

`host/startup.jpg` 由 `source/capture_startup_plate.gd` 从已导入的正式 Godot Loading、船坞底图和灯光渲染采集。用图形版 Godot 指定该脚本及 PNG 输出路径，再运行 `python3 godot/export/wechat-smoke/source/make_startup_plate.py <captured.png>`，缩放底图并附加百分比字形。宿主与 Godot 使用同一片段着色器，按分包和引擎阶段绘制进度。构建校验 JPEG ≤120,000 bytes。

## iPhone 微信兼容对照包

标准模板在 iPhone 微信的 WASM 实例化阶段被拒绝时，可用同一个 PCK 复测微信 r2 引擎。该命令校验发布 ZIP 的 SHA-256 后生成独立工程。先完成上面的标准 Web 导出，以提供基线 PCK。 [4.7.2 r2 发布 ZIP](https://github.com/AnranS/godot_for_minigame/releases/tag/template-4.7.2-stable-emsdk-4.0.3-2d-full-release-abi-1-r2)

```sh
web_template=/absolute/path/web_nothreads_release.zip
wechat_template=/absolute/path/godot_minigame_template_4.7.2-stable_emsdk-4.0.3_2d-full_release_abi-1_r2.zip
etc_project="$(mktemp -d /private/tmp/packabunchas-etc2.XXXXXX)"
WECHAT_SMOKE_TEXTURE_PROFILE=etc2 node godot/export/wechat-smoke/prepare-project.mjs "$etc_project" "$web_template"
godot --headless --path "$etc_project" --export-pack Web "$etc_project/etc2.pck"
node godot/export/wechat-smoke/build.mjs pack-compatible "$wechat_template" "$etc_project/etc2.pck"
```

将 `generated/wechat-compatible/` 导入开发者工具，设置有预览权限的 AppID 后出码。诊断日志的 `engineVariant` 应为 `wechat-4.7.2-r2`。双包模式按实际 RGB/RGBA 压缩纹理上传结果选择资源分包，查看 `texture_pack_selected` 和 `engine_etc2_uploads` 可核对。省去 ETC2 PCK 参数可生成单 WebP 包。

如需复现 iPhone 微信缺少浏览器时钟和设备标识的条件，构建兼容包后运行 `node godot/export/wechat-smoke/host/tests/verify-compatible-clock.cjs`。测试用实际 WASM 和 PCK 验证主函数与资源加载。

若本机 Godot 在冷导入字体时触发 `propagate_notification()` 崩溃，可用临时的 Godot 自包含副本。macOS 将 `._sc_` 放入副本的 `Contents/`，在 `Contents/editor_data/editor_settings-4.7.tres` 的 `[resource]` 设置 `editor/import/use_multiple_threads = false`，运行构建时把 `GODOT_BIN` 指向该副本的 `Contents/MacOS/Godot`。系统 Godot 设置可继续沿用。 [Godot 自包含模式](https://docs.godotengine.org/en/stable/tutorials/io/data_paths.html#self-contained-mode)

[实测报告](../../../docs/dev/wechat-godot-smoke-report.md)
