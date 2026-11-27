# 陨石立交 · 手作音效

对应 [BW-M-05](../b04-motion.md#五声画同步与-sfx-清单)。十个音效均为本项目原创确定性程序合成：带限噪声模拟木石摩擦、水波和蒸汽，衰减共振模拟砂岩与黄铜触点，谐波拨弦和短音模拟汽笛、铜铃及竖琴。没有使用外部录音或采样，不将合成声标注为实录。源码见 [build_bridge_cues.py](build_bridge_cues.py)，逐文件来源、时长、峰值与 SHA-256 见 [manifest.json](manifest.json)。

运行 `python3 art/motion/bridge-workshop/audio/build_bridge_cues.py` 重新导出。全部为 48 kHz、单声道、16-bit PCM，首尾归零，无循环及长尾混响。

| 文件 | 时长 | 批准上限 |
| --- | --- | --- |
| `bridge_pickup.wav` | 85 ms | 90 ms |
| `bridge_rotate.wav` | 105 ms | 110 ms |
| `bridge_place.wav` | 135 ms | 140 ms |
| `bridge_reject.wav` | 115 ms | 120 ms |
| `bridge_layer.wav` | 70 ms | 75 ms |
| `bridge_truck_go.wav` | 600 ms | 约 600 ms |
| `bridge_skiff_go.wav` | 580 ms | 约 580 ms |
| `bridge_trial_fail.wav` | 210 ms | 220 ms |
| `bridge_cross_climax.wav` | 1200 ms | 1100–1300 ms |
| `bridge_seal_stamp.wav` | 250 ms | 260 ms |

交汇声在 A/B 档 `2.05 s`、C 档 `0.62 s` 开始，C 大三和弦的两个八度在首 12 ms 内齐鸣。落印声仅在实体章触纸瞬间（A `2.93 s`、B `3.38 s`、C `1.33 s`）触发。车辆启程与失败刹停声消费同一时间轴和真实诊断停点；离线录屏可通过 `BridgeCeremony.cue_schedule()` 获取精确时点。

资源经 `node godot/tools/sync_assets.mjs` 同步至 `res://assets/bridge-play/`，运行声音归 `SFX` 总线。跳过、切后台、关闭音效或开启减动效时立即止音。已验证 PCM 格式、时长、端点、无削波、哈希和重复生成一致性；主观听感与实体设备声画同步仍待实际试听，物理文件检查不代替这两项验收。
