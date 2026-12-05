# 星港音效生产

`build_convoy_cues.py` 默认重建星港的 11 枚音效。配器与混音复用[共用音频构建器](../../../audio/build_storybook_audio.py)，采样来源见[许可清单](../../../audio/LICENSES.md)。

## 开场双音

只更新 `convoy_level_start.wav` 与清单，保留其他音效：

```sh
python3 -B art/motion/starport-convoy/audio/build_convoy_cues.py --level-start-only
```

入口转交共享生产构建器。依赖 NumPy、FluidSynth、FFmpeg，以及本机 `/tmp/soundfonts/MuseScore_General.sf3` v0.2；构建前验证源文件 SHA-256，缺失或不匹配时停止，不替换采样。该开场音不需要 Kenney 素材。

- 设计：D5 → A5，第二击延后 95 ms；Marimba 为主体，低力度 Vibraphone 提供轻铜铃余音。低通 5200 Hz、低混响、55 ms 收尾淡出。没有节拍推进、倒计时或通关庆祝语义。
- 规格：0.280 s，13440 帧，48 kHz / 单声道 / PCM16，26924 字节。
- 实测峰值 −6.00 dBFS，RMS −15.68 dBFS；到站音为 −3.00 / −14.10 dBFS，开场保持较轻的提示层级。RMS 用于同组能量比较，不冒充主观响度或 LUFS。
- 音频 SHA-256：`acc73531c7ac7865a7f0271c4420f5784ff4d542ffe79700c03d1b115bc9fe61`。
- SoundFont SHA-256：`5b85b6c2c61d10b2b91cddd41efcce7b25cd31c8271d511c73afafbef20b6fa3`。许可与版权原文保留于 [LICENSE-MuseScore-General.md](LICENSE-MuseScore-General.md)。

验证环境为 FluidSynth 2.6.3、FFmpeg 8.1.2、NumPy 2.5.3。两次构建哈希一致；原十枚 WAV 字节哈希不变；清单的字节数、帧数、格式与文件哈希匹配；首尾样本均为 0，无削波。构建器及其共享依赖哈希由 Godot 同步入口验证。

手机扬声器的音量与听感留待真机试听。
