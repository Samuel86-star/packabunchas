# 星际拼客

当前开发版本：60关，薄荷星／回声星／星环星／转盘港／接力船坞／换班空间站六个章节，统一机台界面；前30关谜题、挑战和收藏保持原规则。用户已确认第一版30关通过微信审核。本次整合到 main 供开发者工具体验，未上传、提审或发布新版。

第31—40关加入转舱、重型伙伴、反向联动和固定船舱。第41—50关加入双重型同乘、分批调头与移交。第51—60关加入预固定开局、切换固定侧、恢复联动与临时停靠。旧存档保留，通关50关后可继续51关。[51—60关设计与试玩说明](docs/secondary-development/levels-51-60-design.md)。[41—50关设计与试玩说明](docs/secondary-development/levels-41-50-design.md)。此前整合与适配证据见 [40关验证记录](docs/secondary-development/production-40.md)。

## 项目入口

- [微信小游戏工程](spikes/wechat-minigame/README.md)：继续使用原工程路径导入开发者工具。
- [共享游戏源码与网页试玩](demo/README.md)：规则、关卡、UI、交互和存档。
- [当前文档索引](docs/secondary-development/index.html)：玩法、美术、故障诊断和提审材料。
- [最新提审材料](docs/secondary-development/submission-materials-20261022/index.html)。
- [当前版本指纹与恢复说明](releases/current-30/README.md)。
- [本轮整理记录](docs/secondary-development/cleanup-20261022.md)。

## 开发与检查

```sh
python3 -m http.server 8765
# 浏览器访问 http://127.0.0.1:8765/demo/
node --test demo/tests/*.test.js
node spikes/wechat-minigame/build.mjs
node --test spikes/wechat-minigame/tests/*.test.mjs
```

先修改 demo/ 中的共享源码，再构建微信工程；不要直接编辑 dist/。素材源图与制作记录保留在 assets/，不得以生成产物替代源图。测试脚本和旧存档兼容夹具仍保留，测试输出位于 demo/validation/。

## 来源与许可

本项目基于 Mattia Fortunati 于2021年为 js13kGames 制作的 PACKABUNCHAS 二次开发，采用 MIT 许可。完整原作者版权及许可声明保留于 [LICENSE](LICENSE)，构建时同步到微信包内 LICENSE.txt。

旧样板、旧候选及历史资料备份已按用户要求删除；已保留审核通过的30关快照及后续开发资料，恢复位置见当前版本基线。Git历史保留，未进行清理或重写。
