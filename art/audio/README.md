# 声音制作与授权

[项目音频许可](LICENSES.md) · [MuseScore_General 版权原文](../motion/starport-convoy/audio/LICENSE-MuseScore-General.md) · [画面与触发](../motion/README.md)

[正式构建器](build_storybook_audio.py)渲染项目原创配器和声音设计，输入含 MuseScore_General.sf3 v0.2（MIT）、Kenney Interface Sounds（CC0 1.0）及项目原布料采样。精确文件、响度、字节与 SHA-256 见各清单。

| 清单 | 制作与声画同步 |
| --- | --- |
| [音乐](manifest.json) | star-voyage 大厅／航线 67.9 秒，quiet-orbit 盘面 77.8 秒，level-complete 过关短奏约 3.6 秒。 |
| [船舱 2 项](packing/sources.json) | 布料与起飞。起飞设计预留欢呼、落锁、蓄力、升空和破云点，分别 0.05、0.70、0.78、1.15、2.50 秒。 |
| [星讯 4 项](../motion/star-letter-weaving/audio/manifest.json) | F8 铜片琴、1.05 秒聚气、F35 铜钟和弦、F48 纸张。 |
| [星图 9 项](../motion/star-chart-puzzle/audio/manifest.json) | 星盘锁定 1.05 秒，重玩 0.52 秒。翻页、开原图、关原图、速览松手分别用音高／增益 1.00／0、1.00／−2、0.88／−5.5、0.84／−8.5 dB。 |
| [星港 11 项](../motion/starport-convoy/audio/manifest.json) | 开场 D5 到 A5，间隔 95 ms。按真实归队顺序连挂，铜章落点与卡片接触同步。 |
| [立交 10 项](../motion/bridge-workshop/audio/manifest.json) | 交汇 A/B 为 2.05 秒、C 为 0.62 秒，落印 A/B/C 为 2.93／3.38／1.33 秒。[触发计算](../../godot/scenes/bridge-workshop/bridge_ceremony.gd)按实际停点排程。 |

## 单项重建

- `python3 art/audio/build_storybook_audio.py --chart-page-only` 只更新翻纸声和对应清单。共用[配方](../motion/star-chart-puzzle/audio/build_chart_cues.py)强校验仓内 [Kenney scratch_001](../motion/star-chart-puzzle/audio/sources/kenney-scratch_001.wav)，SHA-256 为 `8db53f023af3410573861dc7b434a052965b6282573b999af17e31d23557d7d2`。Python 3、NumPy、FFmpeg 即可。44.1 kHz 输入按 41544.23 Hz 重解释，重采样到 48 kHz，220–2600 Hz，134 ms 滑擦拉至 160 ms，30 ms 正弦平方起音后余弦平方衰减。7680 帧、峰值 −9.80、RMS −23.80 dBFS，无第二擦纸与末端卡扣。
- `python3 -B art/motion/starport-convoy/audio/build_convoy_cues.py --level-start-only` 单独重建开场，省略参数重建该站 11 项。需 NumPy、FluidSynth、FFmpeg 与 `/tmp/soundfonts/MuseScore_General.sf3`，SHA-256 为 `5b85b6c2c61d10b2b91cddd41efcce7b25cd31c8271d511c73afafbef20b6fa3`。开场无需 Kenney，音源缺失或校验失败即停止。马林巴与颤音琴低通 5200 Hz，尾部淡出 55 ms。FluidSynth 2.6.3、FFmpeg 8.1.2、NumPy 2.5.3 下两次重建哈希一致，原十项字节不变。开场 13440 帧、26924 字节、峰值 −6.00、RMS −15.68 dBFS。

旧星图、立交程序合成器直接执行会覆盖当前音色，仅供历史复现。生产用共用构建器。五站共 36 项，SFX 总线按用户偏好播放。逐项触发查 [cues.json](../motion/cues.json) 的 sounds。PCM16 检查首尾归零、无削波，峰值和 RMS 以整段计入静默，不能代替实体扬声器试听和同步验收。
