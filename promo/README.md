# Starlit Gift — 手势粒子宣传片

> 另有 **60 秒 H5 全流程动感版**（120 BPM、引导→创建→支付→开盒→手势→许愿），见 `H5-README.md` 与 `out/starlit-gift-h5-1080p.mp4`。

> 另有 **61 秒 9:16 手势版**（1080×1920、镜头在 3D 场景里：产品真实的 2100 颗螺旋粒子、拍立得照片绕树旋转；张开手掌散开、握拳聚拢、反复捏合切换照片、挥手召来流星许愿），见 `STORY-README.md` 与 `out/starlit-gift-story-1080p.mp4`。
>
> 以及它的前一版 **沉浸版**（手势与画面对应较弱），见 `FILM-README.md` 与 `out/starlit-gift-film-1080p.mp4`。
>
> 还有一版更早的 **61 秒竖屏手机端流程演示**（11 屏 UI + 大字卡），见 `VERTICAL-README.md` 与 `out/starlit-gift-vertical-1080p.mp4`。

> 53.6 秒 / 1920×1080 / 30 fps / H.264 + AAC
>
> 一支为「把祝福，点亮成一棵树」制作的演示片：用手势把星光变成树，从树上摘下照片，向星空挥手许愿，最后把整棵树的心意收进礼盒。

## 交付文件

| 文件 | 说明 |
| --- | --- |
| `out/starlit-gift-promo.mp4` | **1080p 成片（含配乐与音效，47 MB）** |
| `out/starlit-gift-promo-720p.mp4` | 720p 分享版（10 MB） |
| `out/poster.jpg` | 封面帧 |
| `out/contact-sheet.jpg` | 全片 1 fps 接触表 |
| `starlit.html` + `js/` | 逐帧动画源文件（Canvas 2D） |
| `assets/photos/` | 演示用图库照片（Pexels / Unsplash） |
| `assets/fonts/` | Cormorant Garamond / Inter 本地字体 |
| `render.mjs` | Playwright 逐帧渲染 → FFmpeg |
| `audio.py` | 以项目钢琴曲为底，合成音效并混音 |
| `CREDITS.md` | 照片、音乐、字体来源与许可 |

## 时间结构

| 时间 | 段落 | 手势 / 画面 |
| --- | --- | --- |
| 0–7 s | 序 | 一颗星亮起，星光手升起，标题「STARLIT GIFT / 把祝福，点亮成一棵树」 |
| 7–16 s | 01 张掌 · 绽放 | 张开手掌，光流从掌心汇入树根，粒子树生长；树上依次出现照片 |
| 16–23 s | 02 握拳 · 聚拢 | 握拳，整棵树被收进掌心，变成一颗可以被握住的星 |
| 23–33 s | 03 捏合 · 摘取 | 捏合摘下三张回忆：圣诞灯下的手、雨夜街头、第一个圣诞；照片展开成相纸，收进相册 |
| 33–43 s | 04 挥手 · 许愿 | 挥手带出流星雨，星尘汇聚成「愿你被温柔拥抱」；给小丽，—— 啊峰 |
| 43–49.5 s | 05 收下 · 珍藏 | 大字与流星雨达到高潮，握拳把光收进礼盒，缎带系好，标签「给小丽」 |
| 49.5–53.6 s | 尾 | 礼盒与四角星；品牌与 CTA：「做一份会发光的圣诞礼物」 |

## 重新渲染

环境：macOS，Node 22+，FFmpeg，Python 3 + numpy/scipy。

```bash
cd promo
npm install          # 安装 Playwright；本机已缓存 Chromium

# 1) 渲染无声画面（约 9 分钟）
node render.mjs --out out/starlit-promo-silent.mp4

# 2) 合成 53.6 s 配乐 + 音效
python3 audio.py

# 3) 混流 + loudnorm
ffmpeg -y -i out/starlit-promo-silent.mp4 -i out/soundtrack.wav \
  -c:v copy -c:a aac -b:a 192k -ar 48000 \
  -af "loudnorm=I=-14:TP=-1.0:LRA=9" \
  -shortest -movflags +faststart out/starlit-gift-promo.mp4
```

### 只渲染某一段 / 抽静帧

```bash
# 7–16 秒
node render.mjs --out out/part-bloom.mp4 --start 7 --end 16

# 抽关键帧
node render.mjs --still 2,8.5,15,18.5,24.8,27.5,43.5,47,52.5 --outdir out/stills
```

## 设计说明

- **手势即叙事**：每个章节只用一个手势，手掌的 21 个关节点由代码绘制成星座；张掌时粒子从掌心流向树根，握拳时树被收进掌心，捏合时照片被从树上摘下，挥手时流星雨落下。
- **照片是情感锚点**：三张照片以奶油色相纸、胶带、手写体说明出现；树上还挂着五张小照片，像圣诞挂饰。
- **品牌色**：深绿 `#071c18` / `#0d2b26`，旧金 `#f2cf87`，奶油 `#f7edd5`；与项目页面一致。
- **确定性**：所有随机数使用固定种子；`window.renderFrame(t)` 是时间 `t` 的纯函数，可重复渲染同一帧。
- **配乐**：直接使用项目自己的《平安夜 · 炉边钢琴》，所以画面与音乐的情绪是同一个项目的气质；额外音效是合成的，不依赖任何音乐生成模型。

## 备注

- 片中的照片是公开图库素材，用于演示「照片 + 配文」的产品形态；不是用户上传的样张。
- 片中没有修改项目原有代码；所有宣传片文件都在 `promo/` 内。
- 若要把演示照片替换成真实照片，编辑 `js/assets.js` 的 `FILES` 映射，保持文件名或改路径即可。
