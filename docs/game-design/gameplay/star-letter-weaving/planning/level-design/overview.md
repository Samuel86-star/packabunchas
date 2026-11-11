# 星讯编织台 · 关卡设计总览

[返回策划索引](../README.md) · [玩法总 PRD](../PRD.md) · [22 关逐关蓝图](levels.md) · [一期航线表](../../../phase-one-route.md)

## 关卡编排与能力递进

一期规划 22 道星讯题，交错编入共用航线。六章题数为 **3／4／4／3／4／4**，D1–D4 是待试玩的难度假设。

学习顺序从双格对位、转向与全局连通，推进到候选竞争、九选七、意外侧缝与局部重组，最后比较不同的合法拓扑。预置的合法子结构帮助玩家从具体的接缝开始观察。预置卡可拆、可移动，所有合法解按同一套规则译读。逐关的梯度、复习任务和各题误区见[验收门槛](levels.md#逐关验收门槛)。

## 候选题与制作门槛

S01–S04 已有候选牌组、通关见证、错误例和恢复回放。S01、S02 的开场流程与 S03 的专项操作有[开发切片验证记录](../../../opening-development.md)，真人试玩尚待开展。独立原型使用原牌组，一期开发切片另用逐题候选配置。

S02 和 S04 的新开局采用新版牌组，已分别排除零转向和无分支终局。原通关见证及对应错误恢复仍可重放，已有存档按原牌组读取。[旁路与回归证据](levels.md#教学旁路与新版回归)。S05–S22 已按 A–E 五批出题交付，五批各自带通关见证、误例、恢复回放与提示验证例。

每道候选题交付版本化九卡、初始朝向与预置、可回放的合法终局、能触发预期反馈的错例、恢复回放与提示验证例。预期拓扑用于定义出题目标。必要性、唯一性和局部不可延伸等主张按[逐关证据要求](levels.md#逐关验收门槛)验收。

## 当前配置与回放入口

以下链接指向共用实现与自动化证据入口，不在策划文档中另存坐标。文件存在与测试通过分别记录；真人难度和实体微信表现仍按各自验收执行。

| 范围 | 版本化配置 | 回放与验证 |
| --- | --- | --- |
| S01–S04 | [基线及新版牌组](../../../../../../demo/phase-one/signal-levels.js) | [基础规则与恢复](../../../../../../demo/tests/phase-one-signal.test.js) · [教学旁路与新版枚举](../../../../../../demo/tests/phase-one-signal-teaching.test.js) |
| S05–S07 | [A 批配置](../../../../../../demo/phase-one/signal-levels/s05-s07.js) | [A 批回放](../../../../../../demo/tests/phase-one-signal-s05-s07.test.js) |
| S08–S11 | [B 批配置](../../../../../../demo/phase-one/signal-levels/s08-s11.js) | [B 批回放](../../../../../../demo/tests/phase-one-signal-s08-s11.test.js) |
| S12–S14 | [C 批配置](../../../../../../demo/phase-one/signal-levels/s12-s14.js) | [C 批回放](../../../../../../demo/tests/phase-one-signal-s12-s14.test.js) |
| S15–S18 | [D 批配置](../../../../../../demo/phase-one/signal-levels/s15-s18.js) | [D 批回放](../../../../../../demo/tests/phase-one-signal-s15-s18.test.js) |
| S19–S22 | [E 批配置](../../../../../../demo/phase-one/signal-levels/s19-s22.js) | [E 批回放](../../../../../../demo/tests/phase-one-signal-s19-s22.test.js) |

共用提示求证见[当前局面求解](../../../../../../demo/phase-one/signal-hint.js)与[提示回归](../../../../../../demo/tests/phase-one-signal-hint.test.js)。试玩验证摘要见[S01–S22 接入记录](../../../../../../docs/review/gameplay/star-letter-weaving/README.md)。
