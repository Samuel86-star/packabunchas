# 微信音频去重与 38 轨复核

最新点击反馈正式包为 `e74dcf9cd7b0`，总量 27,288,945 B；本页以下数字对应各自注明的历史构建。[当前逐控件审计与正式包核验](ui-click-audio.md)

方案 A 正式包 `724a308e8733` 的 38 个宿主 MP3 与下表解码测量输入逐字节一致，总计 **1,286,442 B**。资源复用正式包 `535913892b6f` 再次核对同一批 38 个 MP3 的逐文件 SHA-256，且经本地 Chromium 解码播放，36 个音效自然结束、两首 BGM 跨过循环点。桌面音轨与原生播放器未改。本附录属于[包体收口验收](wechat-package-optimization.md)。

## 调用链与去重

原导出虽然由 `wx.createInnerAudioContext` 播放，但 Godot 的 `preload/load(AudioStream)` 仍读取 `.mp3str` 以取得路径与循环属性，不能直接删除二进制。现在由 `audio-export.mjs` 将大厅、船舱、星讯、星图、立交、编队六个已审计脚本中的音频引用变为路径字符串。动态音效表和音量、音高、暂停、循环语义保留。改写只作用于已知音频播放器变量，不改其他对象的 `.stream`。未知脚本出现音频调用时准备阶段拒绝继续，已知动态加载锚点变化也会失败。

`WechatAudioPlayer` 直接转交 `audio_path` 与 `loop`。准备项目排除 MP3/WAV/OGG 的引擎导出，并删除复制来的音频 `.import` 元数据。正式构建对 PCK 中任何残留音频负载或音频导入表执行失败门禁。38 个宿主音轨路径与内容哈希都参与 buildId。六个分包仍按现有分站加载规则提供本地音频，无 CDN。

## 音频资产净节省

对本轮同源 48 kbit/s 基线包的六个 PCK 文件表逐项删除 38 份引擎音频负载及 38 份导入表，再按原 PCK 写入器重排，以下包含目录项与 16 字节对齐开销。不是把文件大小简单相加。

| 分包 | 移除条目数 | 负载字节 | PCK 精确减量 |
|---|---:|---:|---:|
| core | 6 | 878,548 | 879,200 |
| pack-packing | 6 | 35,814 | 36,464 |
| pack-signal | 8 | 14,407 | 15,284 |
| pack-chart | 16 | 24,327 | 26,136 |
| pack-bridge | 20 | 30,464 | 32,740 |
| pack-convoy | 20 | 29,938 | 32,276 |
| **合计** | **76** | **1,013,498** | **1,022,100** |

宿主 BGM 升至 64 kbit/s 增加 291,888 B，因此音频资产项净节省 **730,212 B**。该数字不把播放器/脚本改写导致的编译字节变化混入资源节省，整包变化以主报告为准。

## 参数、指标与边界

FFmpeg 8.1.2 / libmp3lame，全部单声道 32,000 Hz：两首 BGM 为 64 kbit/s，其余 36 轨为 40 kbit/s。两首 BGM 相比 48 kbit/s 合计增加 291,888 B。仅 BGM 导出端执行 `afade=t=in:d=0.008,areverse,afade=t=in:d=0.008,areverse`，对原始首尾 8 ms 平滑，不裁剪样本。

38 轨解码样本数均与各自源音轨的 32 kHz 解码样本数相同。削波样本（绝对值 ≥ 1）总数为 0。最大样本峰值 −0.311 dBFS，4× 重采样峰值估算为 −0.296 dBFS，均来自过关短曲。以 −60 dBFS 为有效起音阈值，新增起音延迟最大 0.219 ms。过关短曲 23.813 ms 的起音来自原曲已有的起音包络（源为 26.813 ms），未裁掉开头。

| BGM | 单声道能量变化 | 原始左右相关系数 | 原始首尾跳变 | 导出首尾跳变 |
|---|---:|---:|---:|---:|
| quiet-orbit.mp3 | -0.517 dB | 0.793 | -34.721 dBFS | -65.154 dBFS |
| star-voyage.mp3 | -0.381 dB | 0.863 | -31.267 dBFS | -57.352 dBFS |

20–16,000 Hz 分为八个频段，单声道能量下降最大的频段分别为 voyage 的 1,600–3,200 Hz（−1.036 dB）与 orbit 的 800–1,600 Hz（−1.856 dB）。未见整体或频段严重抵消。首尾跳变取最后一个与第一个解码样本之差。它只描述数字边界，不代表微信设备解码器的无缝循环保证。

从正式包另用 Chromium 媒体解码器和包内 audio.js 播放全部 38 轨。以 HTMLAudioElement 适配宿主节点，36 轨收到真实播毕事件，两首 BGM 在隐藏暂停并恢复后均从末端跨回起点，音频错误为 0。浏览器输出静音。

本轮完成解码与宿主自动化，**未进行人工盲听或实体微信扬声器/耳机听测**。不能据数字指标宣称主观音质、设备循环无间隙或系统中断恢复已实听通过。真机仍须检查两首 BGM 连续三圈、首触解锁、系统静音键、后台往返、游戏暂停、音量交叉渐变，以及五站密集 SFX 叠加。产品宣言受影响的是低压氛围与动作因果反馈：沿用原曲和事件对应，不改变规则、节奏或提示。来源登记见[音频授权说明](../../art/audio/LICENSES.md)，本轮未重新审计上游授权。

## 自动化范围

`node --test godot/export/wechat/tests/audio-export.test.mjs`：2/2 通过，覆盖当前生产脚本、动态音效加载、保留纹理加载、未知音频调用拒绝与非音频 `.stream` 保留。

`TEST_PACKAGE=<正式包目录> node --test godot/export/wechat/tests/host.test.cjs` 在正式目录复跑 14/14 通过（含星图尺寸回归）。音频相关用例覆盖首次触摸与 200 ms 淡入、音量更新、暂停/隐藏/偏好门控、SFX 上下文复用。从真实正式 manifest 读取全部 38 路径，核对本地文件，逐个交给模拟 wx 播放节点并观察播放回调。同时核对 core 与五站 PCK 音频负载及导入表均为 0。这里的播放回调是宿主 mock 行为，不能充作真实设备听感证据。Godot 恢复与 WASM 五站回归见主报告。

## 正式包逐轨数据

表中峰值与 RMS 单位为 dBFS，时长为去除 MP3 编码延迟后的解码时长。SHA-256 对正式包内文件计算。全部轨道样本削波计数均为 0。

| 宿主源键（`res://assets/` 后缀） | 字节 | 时长/s | 峰值 | RMS | 4× 峰值 | SHA-256 |
|---|---:|---:|---:|---:|---:|---|
| `bridge-play/bridge_cross_climax.mp3` | 6,525 | 1.200000 | -2.054 | -15.681 | -2.035 | `104dbebac89203d10013c42b1ab5b8d9f55e6208699620c224f5d7ddd6825d32` |
| `bridge-play/bridge_layer.mp3` | 1,125 | 0.140000 | -3.844 | -18.173 | -3.802 | `3ba7284b8fb8762eda7de0a45a6b907cf4e09bd531dfdbf9e431aca4ad97c42b` |
| `bridge-play/bridge_pickup.mp3` | 1,305 | 0.150000 | -4.390 | -16.308 | -4.363 | `08568af7998653a19f83b51d2e42db3afef38f88cb5a1dbc51a2156e427787a5` |
| `bridge-play/bridge_place.mp3` | 1,665 | 0.240000 | -3.113 | -18.634 | -3.107 | `c7c84b1766ef08bad2036067be0571d85f90f1d4819c895d3ce36fe424f63482` |
| `bridge-play/bridge_reject.mp3` | 1,665 | 0.240000 | -4.484 | -15.303 | -4.477 | `4255409139835324c7660cf5cda11614969c6e548f94d1658cd93896262ced70` |
| `bridge-play/bridge_rotate.mp3` | 1,485 | 0.190000 | -3.468 | -17.589 | -3.404 | `e0421d89f6eb5d6d4d7114292c2c4974ffa6c775f6043489411431da3abcfc66` |
| `bridge-play/bridge_seal_stamp.mp3` | 2,745 | 0.450000 | -2.463 | -15.715 | -2.455 | `fd0fc971d8e931f2f26bfc155047df9094e503774bbdb01aa702a835262921c5` |
| `bridge-play/bridge_skiff_go.mp3` | 3,465 | 0.580000 | -4.605 | -15.615 | -4.598 | `8bde8a8a64243caaa2be4ddd9aafe1f9bd9d31c7e33ac972f70a4b8c22c2624f` |
| `bridge-play/bridge_trial_fail.mp3` | 2,025 | 0.320000 | -3.744 | -14.905 | -3.740 | `4ebd1781379324e809c296763dd0834de0840fac160219f88b6c4f21229f7a5a` |
| `bridge-play/bridge_truck_go.mp3` | 3,465 | 0.600000 | -5.435 | -16.290 | -5.434 | `412558dec495fe4e50ab6cf63b86d76afa15801e8217809bc811e2aaf744a6f5` |
| `chart-play/chart_astrolabe_spin.mp3` | 3,825 | 0.650000 | -5.595 | -19.901 | -5.212 | `478bbe170c1911a0baafbf5d6e01d5d3f976344b0bc4758044531e9f90a8bb51` |
| `chart-play/chart_illuminate.mp3` | 6,165 | 1.150000 | -2.673 | -17.442 | -2.673 | `f69e6b1d122c43fd49de5df936d7e60d247f1e1fe60af268c46250031d92faea` |
| `chart-play/chart_lift.mp3` | 1,305 | 0.150000 | -4.766 | -20.170 | -4.766 | `0b6e69963a4ee85ffef0d26dcaf933161322899a2f8d20e6b40d722f2c35ad64` |
| `chart-play/chart_page.mp3` | 1,665 | 0.220000 | -3.643 | -17.563 | -3.643 | `6c73de1bc914eba686b94542ef537708c2be273c75a9152e5c3ac5c3e1230b30` |
| `chart-play/chart_reject.mp3` | 1,665 | 0.230000 | -4.430 | -15.140 | -4.430 | `f176d63491fefd3bdc614559c44357a3877f664af7005f3955fdaeb6d7a82c85` |
| `chart-play/chart_rotate.mp3` | 1,305 | 0.180000 | -4.097 | -21.535 | -3.938 | `c8eeced713a8738f2720df401b6686639810215f12acdbecfb7e3d7675d9ced0` |
| `chart-play/chart_select.mp3` | 1,305 | 0.150000 | -4.708 | -18.647 | -4.708 | `a5aa55b993af3f16fab731e31b64928e6387f0359768e889c7a18deacb634a47` |
| `chart-play/chart_snap.mp3` | 1,665 | 0.230000 | -2.886 | -19.993 | -2.833 | `2b0f26cc2ca74ff2470ca580ce1292ef95561fa602d523533850381214a77e83` |
| `chart-play/chart_stamp_settle.mp3` | 2,745 | 0.450000 | -2.023 | -16.062 | -2.023 | `fad3d6ecf7d7c5d5fb97ce98e4fa6e5676b2eb99e0798d91e6ec04f2aa1f6f68` |
| `convoy-play/convoy_arrive_one.mp3` | 2,565 | 0.420000 | -3.923 | -14.573 | -3.834 | `a80f6af48f200eb73bd7f151139dddca69071538eab95889aa6d4d10fe457b6f` |
| `convoy-play/convoy_couple.mp3` | 2,745 | 0.460000 | -2.990 | -19.159 | -2.984 | `ddbf9276859828317118e9fe2402ef61ba463c294b9dfc09c798fa17a562f6a4` |
| `convoy-play/convoy_dispatch_whistle.mp3` | 6,525 | 1.220000 | -2.349 | -14.988 | -2.349 | `75a95184793cbd05204e6608105fdb74a42b7d5369045d58047b07613f231641` |
| `convoy-play/convoy_erase.mp3` | 1,125 | 0.140000 | -3.427 | -13.008 | -3.201 | `0b051db91bd4d8d58887ddf5d7cf3645013c24d883105a0e1df1cc86bdc6a464` |
| `convoy-play/convoy_lay_rail.mp3` | 1,125 | 0.110000 | -4.090 | -16.270 | -4.047 | `c9dbaf96aa242008afbe76d4ac88b593f5cae583cca23d6b3293a37cdb41db49` |
| `convoy-play/convoy_reject.mp3` | 1,665 | 0.230000 | -4.465 | -15.516 | -4.457 | `e61791b4d167da2412a82bf570b7e29bdd6529451960b8b249e38fe07c0f4e55` |
| `convoy-play/convoy_seal_stamp.mp3` | 2,745 | 0.450000 | -2.414 | -15.975 | -2.373 | `e34cd12914e6625cbc20cf5fe65c5a0b61b26c97a14f227ac0af2184fa73fd5f` |
| `convoy-play/convoy_signal_green.mp3` | 3,285 | 0.560000 | -3.129 | -15.926 | -3.122 | `b9cc45dabb6d25e2f26f4969097e8c5b7bd0a81fc0fd5b36add861e7bbdd1abf` |
| `convoy-play/convoy_tick_step.mp3` | 945 | 0.085000 | -6.543 | -23.163 | -6.456 | `cf02e773194420cd1f49d7f731ddfdd0cc9ce530e9418eb694ac408ce0b3bec7` |
| `convoy-play/convoy_trial_fail.mp3` | 2,205 | 0.340000 | -3.894 | -15.261 | -3.864 | `15d5e7ce5654a9059de5af215f3395fd77d035b9513ba6ee360660d5cee4240c` |
| `packing-play/cloth.mp3` | 1,665 | 0.220000 | -3.544 | -17.768 | -3.537 | `a2a84926ff0599e0f1a1a12c63faa1564d8c0ed2e3ece1bc498052ee76921572` |
| `packing-play/level-complete.mp3` | 18,405 | 3.600000 | -0.311 | -17.644 | -0.296 | `628f0fcfe0f0b0d27057829c519bf7a55b7f1f4aed2dd97c033164b61c9b844f` |
| `packing-play/quiet-orbit.mp3` | 623,565 | 77.837875 | -4.161 | -21.659 | -4.158 | `a512f28e08cf95fe0fff63bf37ef8cdca40d2988d2e251096e9f12dbd0b7f044` |
| `packing-play/star-voyage.mp3` | 544,077 | 67.924562 | -3.219 | -18.591 | -3.219 | `c4f8387bd8b2db3a8e2eea727552025c82f1a46728702b1a349b7af766cf2f32` |
| `packing-play/takeoff.mp3` | 14,265 | 2.750000 | -2.590 | -18.579 | -2.590 | `c1637491e3e47e36ba0d990e5f6b4b304df472f410048850b412ce1d9018d126` |
| `signal-play/gather_breath.mp3` | 1,125 | 0.140000 | -5.468 | -18.696 | -5.026 | `1cc8b5be2cb8be2da4e09feeabe908ab6a1b8f4e03c070b8b8de0c1a6add385e` |
| `signal-play/paper_foley.mp3` | 2,925 | 0.490000 | -3.692 | -18.812 | -3.608 | `6a1415f73e017b405377b79f5dbe8afde4a1695583d42a157ac97ab0b7b3e9c5` |
| `signal-play/seal_resonance.mp3` | 4,905 | 0.880000 | -2.470 | -16.072 | -2.446 | `a52893a7aec3baaa611995ce79bddaecfd5d4c09660de5599f75b7879e1a7e65` |
| `signal-play/seam_chime.mp3` | 3,465 | 0.580000 | -3.422 | -16.210 | -3.422 | `aa92502206855c9f89df06916ea9f45d978d30503c89977f071d8d18775952e0` |

测量中间产物与逐轨完整边界数据留在当次临时目录 `/private/tmp/pba-final-audio/`。此处为路径说明，不作为长期可用的附件链接。
