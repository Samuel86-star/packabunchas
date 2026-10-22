# `worker path empty` 原因与手机预览边界

2026-10-22；微信开发工具 Stable 2.02.2608070，基础库 3.17.4。

## 结论

**当前工具的模拟器请求转发丢失了 `libName` 查询参数，把基础库自身的 `WAAccelerateWorker.js` 当成项目 Worker 编译，随后因项目没有 `workers` 路径而报错。** 不是倒计时／限步实现漏放 Worker 文件。

这条具体异常产生于本机开发工具的 Node 编译服务，不属于随包游戏代码，手机不运行这段桌面模拟器 URL 转发逻辑。因此不会将同一异常带到手机；工具中 SDK 的该 Worker 加载受到影响，不能把模拟器所有 SDK 能力都当作已正常验证。当前游戏未使用 Worker，倒计时、限步、存档与触摸不依赖这条工具链路。

这不是“手机已测通过”或“保证提审通过”的结论：本轮未连接真实手机，仍交由用户扫码体验；未提审、未发布。未修改微信开发工具、未添加空 Worker 目录、未降级基础库或清理用户存档。

## 本地源码证据链

来源是已安装的 `/Applications/wechatwebdevtools.app/Contents/Resources/app.asar`，以只读 Python/Node ASAR 解析命令取得，不是 GitHub 或二手资料。以下路径均相对于该 archive，压缩模块原始源码位于第 2 行；摘录和 SHA256 见 [source-excerpts.txt](../../demo/validation/worker-diagnosis/source-excerpts.txt)、[source-index.json](../../demo/validation/worker-diagnosis/source-index.json)。

1. **现场请求**：Network 观察到 `worker.js?libName=WAAccelerateWorker.js`，不是游戏创建的业务 Worker。[现场记录](../../demo/validation/worker-diagnosis/network-observation.md)
2. **[Local] `js/7141d70a632001bdddb65e5d63d2ac25.js:2`**：`parsePath` 用 `split("?")` 将路径与参数分开；`parsedUrl` 返回 `{subPath, …, query:l.query}`。
3. **[Local] `js/384885f85e653c121a5b9fe96f0a3088.js:2`**：`onHandleContainerRequest` 将解析结果交给 `simulatorCodeService.serveGameAppservice(e,s,r)`。
4. **[Local] `js/8200c33fc6adfcc87f94ac822aa8ec4a.js:2`**：重建 URL 仅使用 `subPath`，没有带上 `query`：
   ```js
   async serveGameAppservice(e,r,t){
     const o=`${this.simulatorHttpService.address}/game/${r.subPath}`,
       s=await this.buildProxyContext(e,o,t);
     return this.goGameAppservice(s)
   }
   ```
   同文件 `getParsedUrl(e,t)` 直接 `new URL(t)`，此时 `libName` 已丢失。
5. **[Local] `js/a9cc11502efe0e26cce81894f7c858be.js:2`**：`__WORKER__/worker.js` 路由从重建后的 `searchParams` 读取 `libName`，传给 `getGameWorkerBundle` 的 `extraLibName` 因而为空。
6. **[Local] `js/8fd55709f2317870f49b21a86699363d.js:2`**：有 `extraLibName` 时生成基础库 Worker；没有时读取项目 `game.json.workers`，`if(!p)throw new Error("worker path empty")`，与实际异常堆栈一致。
7. **[Local] `js/2f24773d8968379364125e0c94dfcc35.js:2`**：外层捕获异常并显示到工具控制台，返回空字符串。该文件和 `js/cafcdfc85df6830dbb9348694ea8586f.js:2` 还显示，基础库 ≥2.21.1 自动启用 Worker 调试支持，不要求项目声明 Worker。

## 可重复验证

运行：`node demo/validation/worker-diagnosis/reproduce.mjs`

脚本只读已安装工具源码，在隔离 VM 执行实际 URL 解析函数、实际 `serveGameAppservice` 方法及实际 Worker 打包分支；编译器、缓存和内容生成依赖用桩替代，不启动或修改工具服务。

- 原请求带 `libName=WAAccelerateWorker.js`。
- 实际解析结果保留该参数，但工具转发方法生成的 URL 丢掉它。
- 将转发结果送入实际打包分支：复现 `worker path empty`。
- 对照保留原参数：进入 SDK Worker 分支，不读取项目 Worker 路径。

[结果与源码哈希](../../demo/validation/worker-diagnosis/reproduction.json)。这是机制复现，不冒充端到端手机测试。

重新构建后，17 个挑战版源码／运行模块／配置指纹与此前 147 项测试、24 条浏览器流程所验证的版本完全一致；本轮没有修改产品逻辑。随包脚本无 `createWorker`、`new Worker`、`WAAccelerateWorker` 或该报错文本。资源预算仍为 3,907,324 B。

## 手机预览

用户本轮明确授权后，使用开发工具「预览」上传成功，显示 **3979 KB**、`Upload Code Done`。新二维码有效期至 **10/22 14:22**，截图见 [手机预览](../../demo/validation/worker-diagnosis/phone-preview.png)。到期可通过小程序助手访问开发版或重新生成预览。

- 倒计时：第 7 关 120 秒、第 17／26 关 150 秒。
- 限步：第 11 关 6 步、第 22／29 关 7 步。
- 从航线进入对应已解锁关卡，重点验收后台／设置暂停、最后一步成功、失败重试和原有起飞节奏。

本次预览后再次出现两条 `missing ) after argument list`，与此前已定位的工具公告注入语法错误签名一致；保存于 [preview-console.txt](../../demo/validation/worker-diagnosis/preview-console.txt)，不以重新编译抹掉。[该独立问题的诊断](sdk-preview-diagnosis.md)。
