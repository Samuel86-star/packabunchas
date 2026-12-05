# 拼合星图 · 手作音效

对应 [SCP-M-05](../j04-motion.md#五声画同步与-sfx-清单)。当前九轨生产入口为 [build_storybook_audio.py](../../../audio/build_storybook_audio.py)，使用项目声音设计、Kenney Interface Sounds CC0 素材及 MuseScore_General MIT 音色；授权见 [LICENSES.md](../../../audio/LICENSES.md)。逐文件时长、峰值、RMS、字节与哈希以 [manifest.json](manifest.json) 为准。全部为 48 kHz、单声道、16-bit PCM。

## 翻页声：单次厚纸滑擦

`chart_page.wav` 为 160 ms、7680 帧，峰值约 −9.80 dBFS、整段 RMS 约 −23.80 dBFS。单次擦纸以 30 ms 平滑起音进入主峰，再平滑衰减至零，不叠加第二次擦纸或末端卡扣。

- 单项生产命令：`python3 art/audio/build_storybook_audio.py --chart-page-only`，只更新此 WAV 和其 manifest 条目、配方哈希。
- 共享配方：[build_chart_cues.py](build_chart_cues.py) 中 `render_chart_page()` / `write_chart_page()`；正式全量与单项生成均调用它，旧合成器也使用同一翻页配方。
- 唯一输入：[Kenney scratch_001.wav](sources/kenney-scratch_001.wav)，来自 Kenney Interface Sounds 1.0 的 Calinou/kenney-interface-sounds WAV 包，CC0 1.0。源 SHA-256 为 `8db53f023af3410573861dc7b434a052965b6282573b999af17e31d23557d7d2`，生成前强制核对；不依赖临时目录。该原始输入保留 44.1 kHz，输出统一 48 kHz。
- 处理：以 41544.23 Hz 重解释输入并重采样到 48 kHz，220 Hz 高通、2600 Hz 低通；取 134 ms 有效擦纸段，线性重采样为 160 ms。施加 30 ms `sin²` 起音与余段 `cos²` 衰减，峰值归一化后量化为 PCM16，首尾样本均为零。
- 不用整体静音伪造触感调整：原 45 ms 第二擦纸及 110 ms 卡扣已从生产配方移除；不保留旧 220 ms 运行副本。

指标口径：PCM16 / 32768，整段峰值与 RMS 均包含静音；20 ms 非重叠窗用于检查包络。过零率先去除恰为零的样本，计算相邻正负号变化数，再除以原始帧数减一；高频能量为整段未加窗实数 FFT 中大于 3.5 kHz 的功率占比（单边谱中间频点乘二）。程序指标不代表主观听感通过。

## 生成关系与历史配方

manifest 顶层 `source` 与 `sourceSha256` 对应本目录共享翻页配方文件；`provenance` 指向当前整套音效生产入口。其余八轨的当前字节保持不变，不应把旧合成器参数当作当前声音。

直接运行 `python3 art/motion/star-chart-puzzle/audio/build_chart_cues.py` 会导出八个历史程序合成音及当前翻页声，覆盖该目录文件与清单；它用于历史音色复现，不用于重建当前整套九轨。生产全量入口仍为 `art/audio/build_storybook_audio.py`。

`node godot/tools/sync_assets.mjs` 校验源哈希并复制至 `res://assets/chart-play/`。客户端走 `SFX` 总线并遵循音效开关；中断或离开时停止播放。物理文件验证不代替实际设备听感及声画同步验收。
