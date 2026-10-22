# 星际拼客

当前维护版本：30关，薄荷星／回声星／星环星三个章节，含倒计时与限步挑战、六位伙伴和三张章节明信片。用户于2026-10-22确认已提交微信小游戏审核，尚未记录审核通过或发布。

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

旧样板、旧候选及历史资料备份已按用户要求删除；仅保留当前30关工作文件及其快照，恢复位置见当前版本基线。Git历史保留，未进行清理或重写。
