# 当前30关版本基线

2026-10-22，用户已确认微信小游戏顺利提审。本目录记录当前本地代码与资源指纹，未下载或校验微信后台提交包。

files.json 中89个运行及生产资源文件与目录清理前一致。旧候选、旧实验及清理前历史备份已按用户明确要求删除，不能再通过旧备份恢复。

仅保留当前30关工作版本快照（不含.git与手机个人存档）：

/Users/maerun/Library/Application Support/CodexBackups/packabunchas-current-30-20261022-155414

该目录 current-source.tar.gz 已逐文件核对SHA-256，files.json为快照文件清单。请在新的空目录解压，勿直接覆盖工作目录。恢复后可运行：

```sh
node spikes/wechat-minigame/build.mjs
node --test demo/tests/*.test.js
node --test spikes/wechat-minigame/tests/*.test.mjs
```

Git历史与微信开发工具补丁的独立回退备份仍保留。
