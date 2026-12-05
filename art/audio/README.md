# 背景音乐与五站音效来源说明

`star-voyage.mp3`（大厅/航线 67.9s 暖光手帐华尔兹）、`quiet-orbit.mp3`（五站局内 77.8s 留白毡锤钢琴与竖琴）、`level-complete.mp3`（3.6s 过关暖奏），以及船舱、拼合星图、陨石立交、星港编队、星讯编织全部 35 个局内 SFX 均由 [build_storybook_audio.py](build_storybook_audio.py) 确定性渲染与合成。

- **开源与公共领域授权登记**：见 [LICENSES.md](LICENSES.md)（`MuseScore_General.sf3` MIT License + `Kenney Interface Sounds` CC0 1.0 + 项目原有布料采样 `cloth.wav`）。
- **精确时长、响度、字节与哈希**：见 [manifest.json](manifest.json)、[packing/sources.json](packing/sources.json) 及 `art/motion/*/audio/manifest.json`。
- 旧程序合成配方已清理；重建正式音频统一使用上述构建器。共享迁移输入 `assets/audio/` 及其配方继续保留。

## 单独重建星图翻页声

运行 `python3 art/audio/build_storybook_audio.py --chart-page-only` 只更新 `chart_page.wav` 及其清单条目，不重建其他音轨。全量构建调用相同配方：[build_chart_cues.py](../motion/star-chart-puzzle/audio/build_chart_cues.py) 的 `write_chart_page()`。此旧星图合成器仍可复现其余八个历史合成音，但不是当前九轨整套音色的生产入口。

翻页声只使用仓库保留的 Kenney CC0 单次擦纸源，依赖 Python 3、NumPy（正式构建器）与 FFmpeg；单项重建不依赖 `/tmp` 素材、SoundFont 或 FluidSynth。来源、处理与指标见[星图音效说明](../motion/star-chart-puzzle/audio/README.md)。
