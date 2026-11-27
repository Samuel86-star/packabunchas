# 当前音乐与船舱声音来源

`star-voyage.mp3`、`quiet-orbit.mp3`、`level-complete.mp3` 从原生产文件逐字节复制。来源为项目原创音符序列与程序合成，没有第三方采样；精确 SHA、时长、码率和电平见 [manifest.json](manifest.json)。[compose.py](compose.py) 保留生成配方，需要 numpy 与 ffmpeg；本轮未运行生成器。

`packing/takeoff.wav` 是 [compose_takeoff.py](packing/compose_takeoff.py) 的 2.75 秒程序合成声音；原始配方无输入采样。`packing/cloth.wav` 保留自码头伙伴素材的原始布料声；来源记录见 [packing/sources.json](packing/sources.json)，本轮未补充未有依据的录音或许可声明。
