# 船舱拼装 P1/P2 静态回拼

此入口是独立、可编辑的分层验收器，未接入正式客户端，不读写用户存档。背景只读取 `art/backgrounds/route/packing/recompose-layers.json` 中的新生产层；P2 读取 `art/ui/route/packing/source.mjs`。素材缺失直接报错，不用概念截图替代。

共用 UI **仍为占位**：四态底盘、绿金勾、挂锁、动作签、返回与设置导航及模拟微信胶囊。底盘和文字来自已封板 Canvas 的可编辑几何；导航引用仓库已有独立素材（与旧原型同哈希），没有从整屏截图抠图。共享正式件到位后必须替换复验。

从仓库根启动 `python3 -m http.server 8765`，打开 `/demo/tools/packing-route-recompose/index.html?width=390`。`width=320` 为小屏，`action=depart` 为同位「出发」，`count=124` 为三位数。`stage=empty` 仅空场景；`stage=lights-off|hatch-off|ramp-off|frame-off` 分别隐藏指定源层。默认 `stage=full`，全部静止。

自动采集：`node demo/tools/packing-route-recompose/capture.mjs`。需可解析的 Playwright；也可设置 `PLAYWRIGHT_MODULE` 为已有 Playwright 包的绝对目录。`PACKING_EVIDENCE_DIR` 可覆盖输出目录。采集脚本以只读请求夹具读取仓库资源，无需服务，覆盖双尺寸继续、出发、三位数、空场景、灯/舱板/坡道/门框关闭及两处接缝；记录加载源的 SHA-256，断言原关位、52 px 热区和导航对位。此检查不证明材质还原或实体微信通过。

场景按固定逻辑周期 1731.5、比例 `width/720` 平铺，不累计逐块取整。仅最终图块相邻边缘对齐到设备像素。封板的关位间距保留原 Canvas 的视口几何（390 档 112.56 px、320 档 92.4 px），不因场景周期改写已锁定节点。两档当前关固定为 `(224.25,481)` / `(184,324)`。

参考：旧编辑源 `/private/tmp/packabunchas-packing-polish.InrMcz/route-preview.js`；封板仅用于 `docs/review/route/packing/` 的旁证比较，不进入绘制器资源依赖。
