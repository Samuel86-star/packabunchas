# Worker 错误排查与手机预览证据

- reproduce.mjs / reproduction.json：只读实际安装源码的隔离机制复现，通过。
- source-index.json / source-excerpts.txt：取证模块、SHA256、原始行号和摘录。
- network-observation.md：原始 Network 请求观察；原报错见 ../challenges/devtools-compile.txt。network.txt/png 是后续构建后状态，不作为原始请求证据。
- build.log：资源预算通过。构建后挑战版 17 个指纹与 ../challenges/fingerprints.json 一致。
- phone-preview.png/txt、phone-qr.png：实际上传成功的预览，3979 KB，10/22 14:22 到期。
- preview-console.txt：预览后两条已定位的 SDK 公告语法错误。

验证限制：未连接真实手机；本轮未重新运行完整 147 项测试／24 条浏览器流程，版本指纹一致。git diff --check 返回 2，原因是既有 Readme.md 前 7 行 CRLF 被报告 trailing whitespace；该文件本轮未修改。新增／更新报告的本地链接均检查通过。
