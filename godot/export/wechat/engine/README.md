# 微信 WebGL 引擎补丁

小游戏使用原 r2 模板的 JS 工厂和 ABI。WebGL 先分配各个变体的记录，首次绑定时由 Godot 原有路径编译、链接、验证状态并缓存结果。导出器从固定的 r2 ZIP 和仓库中的二进制差量重建 WASM，首次构建需要 Git，后续使用本机导出缓存。原生 Godot 和独立 smoke 项目继续使用原有入口。

## 源码与复现

Godot 源码为 `4.7.2-stable`，提交 `ed1daf0bf001b61586d9930840f2f1394092c079`。本次构建使用 Emscripten 4.0.3 和 SCons 4.9.1。新旧配套 `godot.js` 逐字节相同，SHA-256 为 `83564c38145394327a3879eb1c05c5c777e5cb82c50a8f4995451e10e213eea1`。

在该提交的专用构建目录中，按 r2 模板的同一适配，把 `platform/web/detect.py` 编译与链接参数中的两处 `SUPPORT_LONGJMP='wasm'` 改为 `SUPPORT_LONGJMP='emscripten'`。应用[渲染器源码补丁](web-gles3.cpp.patch)，激活上述 SDK 后构建。[r2 的原始构建脚本](https://github.com/AnranS/godot_for_minigame/blob/v0.3.3/scripts/build_wasm_template.sh#L129)

```sh
scons platform=web target=template_release arch=wasm32 optimize=size \
  wasm_simd=no threads=no dlink_enabled=no javascript_eval=yes \
  module_webrtc_enabled=no module_webxr_enabled=no module_openxr_enabled=no -j10
unzip -p bin/godot.web.template_release.wasm32.nothreads.zip godot.wasm | shasum -a 256
```

目标 WASM 的 SHA-256 为 `131c6bf6ad752e33fed0061093f07cc96dd24151602c86466803b1bb442cfe79`。从已验证 r2 解压出的基线为 `e2903213d82ca289e2c7e8c2548196358b149b8f5ce8422c1d67426d1ec69d9a`。仓库差量是这两份原始 WASM 之间的正向 Git binary patch，经 gzip 压缩。导出器在 Brotli 压缩前核对目标摘要，运行时没有打补丁步骤。[导出实现](prepare-runtime.mjs)
