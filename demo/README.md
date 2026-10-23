# 星际拼客 · 正式60关共享代码

本目录是网页端与微信小游戏共用代码的来源。使用原生 JavaScript 与 Canvas 2D，微信平台适配工程位于 [spikes/wechat-minigame](../spikes/wechat-minigame/README.md)。

在项目根目录运行 `python3 -m http.server 8765`，打开 http://127.0.0.1:8765/demo/ 。请通过HTTP访问，不直接以file://加载ES模块。

## 当前内容

最新独立试玩：[换班空间站51—60关](./?sample=transfer60)，独立存档，含换固定侧、恢复联动和临时停靠。

上一章节试玩：[接力船坞41—50关](./?sample=relay50)，可任选十关，独立存档。

此前的独立试玩：[转盘港31—40关](./?sample=linked40)。首次打开从31关开始，之后自动续玩；右上角「选关」可重玩任意一关。提示可以反复使用，会按当前局面给出实际下一步。此入口使用独立存档，正式旅程与六关样板存档独立，正式网页与微信目录现均为60关。

- 薄荷星1–12、回声星13–24、星环星25–30、转盘港31–40、接力船坞41–50、换班空间站51–60；接受所有合法拼法。
- 第7、17、26关倒计时；第11、22、29关限步；其余为普通拼图关。
- 拖动、旋转、撤销、原30关每关一次免费提示；联动关可反复询问实际下一步、本机自动存档。
- 普通过关合舱起飞后自动推进；章节末收集明信片并衔接下一星球；30关衔接转盘港，40关衔接接力船坞，50关衔接换班空间站，60关完成后可回看和重玩。
- 六位伙伴、三张明信片、碎片收集、背景音乐、声音开关与轻动效。
- 未接入商城、VIP、体力、排行榜、账号、云存档或广告。

## 代码与验证

`production-campaign.js`：正式60关与界面组合；`levels.js`：原30关与收藏；`linked-campaign-data.js`：31—40关；`relay-campaign-data.js`：41—50关；`transfer-campaign-data.js`：51—60关；`core.js`：规则与提示求解；`storage.js`：存档；`controller.js`：交互和流程；`render.js`／`canvas-path.js`：绘制；`main.js`：浏览器适配。

```sh
node --test demo/tests/*.test.js
node spikes/wechat-minigame/build.mjs
node --test spikes/wechat-minigame/tests/*.test.mjs
```

浏览器测试位于 tests/*.mjs，需要 Playwright、Chromium 和本地HTTP服务。保留全部回归脚本和旧档测试夹具；历史输出不作为运行依赖。

[30关与章节设计](../docs/secondary-development/campaign-30.md) · [挑战规则](../docs/secondary-development/challenges.md) · [当前基线](../releases/current-30/README.md) · [音乐来源](../assets/audio/README.md)

存档仅保存在当前浏览器／设备中；清理站点数据可能使进度丢失。本次目录清理不修改设备存档。原作版权与MIT声明见 [LICENSE](../LICENSE)。
