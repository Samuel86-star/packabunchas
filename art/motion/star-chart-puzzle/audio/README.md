# 拼合星图 · 手作音效

对应 [SCP-M-05](../j04-motion.md#五声画同步与-sfx-清单)。九个音效均为本项目原创的确定性程序合成：带限噪声模拟纸纤维摩擦，衰减共振模拟木质与黄铜触点，谐波拨弦模拟铜片琴、竖琴与轻风铃，没有使用外部录音或采样。不把合成声标注为实录。源码为 [build_chart_cues.py](build_chart_cues.py)，逐文件哈希、帧数、峰值及来源见 [manifest.json](manifest.json)。

运行 `python3 art/motion/star-chart-puzzle/audio/build_chart_cues.py` 可重新导出。全部使用 48 kHz、单声道、16-bit PCM，首尾归零；不含循环及长尾混响。

| 文件 | 实际时长 | 规格上限 |
| --- | --- | --- |
| `chart_select.wav` | 75 ms | 80 ms |
| `chart_rotate.wav` | 105 ms | 110 ms |
| `chart_lift.wav` | 85 ms | 90 ms |
| `chart_snap.wav` | 135 ms | 140 ms |
| `chart_reject.wav` | 115 ms | 120 ms |
| `chart_page.wav` | 145 ms | 150 ms |
| `chart_astrolabe_spin.wav` | 650 ms | 约 650 ms |
| `chart_illuminate.wav` | 1100 ms | 1000–1200 ms |
| `chart_stamp_settle.wav` | 250 ms | 260 ms |

通关声音分四段：F0 播放原有 `chart_snap`，由客户端叠加现有 `chart_rotate` 的轻量变调机关短音，不另烘焙末片音轨，保留普通片音色。A/B 档 `0.42 s` 播放 `chart_astrolabe_spin`：渐密黄铜齿触配 C 大调上行拨弦，650 ms 原音以 `pitch_scale = 0.65 / 0.63` 压至 630 ms，精准衔接 `1.05 s` 锁死爆点。C 档 `0.24 s` 起以 `pitch_scale = 0.65 / 0.28` 压至 280 ms，于 `0.52 s` 锁死；锁死事件停止星盘声，避免尾音越界。

`chart_illuminate` 保持 1100 ms 原音，A/B `1.05 s`、C `0.52 s` 触发。C/E/G 双八度和弦在首 18 ms 内进入，随后少量竖琴与高音风铃点缀，避免把主爆点延后到琶音末尾。

`chart_stamp_settle` 跟随**实体火漆星章触卡瞬间**：A `2.23 s` / B `2.73 s` / C `1.13 s`。完成卡开始入场分别为 `2.15 / 2.65 / 1.05 s`，落印延后 80 ms，不能把卡片入场当作落印触发。声音由 132 Hz 低沉冲击、264 Hz 可辨纸蜡共鸣、短促纸纤维接触和接触后 `16 / 37 / 63 ms` 的轻量金粉微响组成；峰值为约 −5.04 dBFS，总长 250 ms，首尾归零，无持续低频或混响尾声。

`node godot/tools/sync_assets.mjs` 校验源哈希并复制至 `res://assets/chart-play/`。客户端应走 `SFX` 总线并遵循音效开关；跳过、切后台或减动效时立即停止，不能依赖 WAV 自行结束。音效物理文件验证不代替实机声画同步和听感验收。

本轮重制保留六段编辑音效（含 `chart_snap`）与 `chart_illuminate` 原始字节，仅更新星盘蓄势与火漆落印两段。校验范围为 PCM 格式、时长、首尾归零、无削波、源文件/音轨哈希与重复生成一致性。听感及实体设备声画同步仍待实际试听验收；程序指标不能证明“温暖”或“喜悦”主观感受。
