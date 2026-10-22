# 原始现场观察

2026-10-22，在重新构建前通过微信开发工具 Network 过滤 worker，CUA 返回：

- `worker.js?libName=WAAccelerateWorker.js`
- 请求路径 `/game/s0/_sessionId/simulator-app-session-s0/__WORKER__`
- 状态 `(pending)`，类型 `script`，Initiator `Other`，0 B。
- 双击进入 Sources，Worker 源码为空，线程名 `worker.js`。

这是 UI 实际观察，不是声称 Network 展示了 JS 调用堆栈。查询参数丢失的具体位置由本机工具源码及 reproduce.mjs 证明。

原报错保存于 ../challenges/devtools-compile.txt。后续构建后保存的 network.txt / network.png 是构建后的面板状态，不是原始请求截图。没有把重编译后报错消失作为修复证据。
